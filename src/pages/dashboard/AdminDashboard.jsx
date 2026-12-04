import { useState } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { getAdminStats, getBookings, setBookingStatus, getBuddies, setBuddyField, getAllAds, saveAd, setAdActive, deleteAd, getProfiles, setUserRole } from '../../lib/api'
import { downloadCsv } from '../../lib/csv'
import { weekly } from '../../lib/stats'
import { fmtDate } from '../../lib/constants'
import { rupiah } from '../../lib/constants'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, StatTile, BarChart, Ring, MiniList, statusRings } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'
import AddBuddyForm from '../../components/AddBuddyForm.jsx'
import ScheduleManager from '../../components/ScheduleManager.jsx'

const TABS = [
  { key: 'home', label: 'Ringkasan', icon: 'home' },
  { key: 'pesan', label: 'Pemesanan', icon: 'list' },
  { key: 'jadwal', label: 'Jadwal', icon: 'calendar' },
  { key: 'buddy', label: 'Study Buddy', icon: 'user' },
  { key: 'orang', label: 'Pengguna', icon: 'users' },
  { key: 'iklan', label: 'Iklan', icon: 'inbox' },
  { key: 'laporan', label: 'Laporan', icon: 'wallet' },
]

export default function AdminDashboard() {
  const [tab, setTab] = useState('home')
  const { data: s } = useAsync(getAdminStats)
  const { data, reload } = useAsync(() => getBookings('admin'))
  const { data: buddies, reload: reloadBuddies } = useAsync(getBuddies)
  const { data: ads, reload: reloadAds } = useAsync(getAllAds)
  const [ad, setAd] = useState({ title: '', body: '' })
  const { data: people, reload: reloadPeople } = useAsync(getProfiles)
  const [target, setTarget] = useState('')
  const rows = data || []
  const act = async (id, st) => { await setBookingStatus(id, st); reload() }
  const toggle = async (b) => { await setBuddyField(b.id, { available: !b.available }); reloadBuddies() }
  const editPrice = async (b) => {
    const v = Number(prompt('Tarif baru per sesi (Rp)?', b.price))
    if (v) { await setBuddyField(b.id, { price: v }); reloadBuddies() }
  }
  const addAd = async (e) => { e.preventDefault(); await saveAd(ad); setAd({ title: '', body: '' }); reloadAds() }
  const exportCsv = () => downloadCsv('laporan-pemesanan.csv', [
    ['Jadwal', 'Student', 'Study Buddy', 'Metode', 'Tarif', 'Status'],
    ...rows.map((b) => [fmtDate(b.slot?.starts_at), b.student?.full_name, b.buddy?.profiles?.full_name, b.method, b.buddy?.price, b.status]),
  ])
  const paid = rows.filter((b) => ['confirmed', 'done'].includes(b.status))
  const top = [...(buddies || [])].sort((a, b) => b.sessions - a.sessions).slice(0, 5)

  return (
    <DashboardShell role="admin" roleLabel="Admin" tabs={TABS} active={tab} onTab={setTab}>
      {tab === 'home' && s && <>
        <Greeting title="Ringkasan platform" text={`${s.pending} pemesanan menunggu konfirmasi.`}
          action={<button className="btn sm" onClick={() => setTab('pesan')}>Kelola pemesanan</button>} />
        <div className="tiles">
          <StatTile label="Pengguna" value={s.users} />
          <StatTile label="Study Buddy" value={s.buddies} />
          <StatTile label="Pemesanan" value={s.bookings} />
          <StatTile label="Total transaksi" value={rupiah(s.total)} />
        </div>
        <div className="dash-cols">
          <div className="stack">
            <div className="split">
              <Panel title="Transaksi per minggu"><BarChart values={weekly(paid, (b) => b.buddy?.price || 0)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
              <Panel title="Status pemesanan"><div className="rings">{statusRings(rows).map((r) => <Ring key={r.label} {...r} />)}</div></Panel>
            </div>
            <Panel title="Menunggu konfirmasi"><div className="table-wrap"><BookingTable rows={rows.filter((b) => b.status === 'pending')} /></div></Panel>
          </div>
          <Panel title="Study Buddy teratas">
            <MiniList items={top.map((b) => ({ id: b.id, title: b.name, sub: `${b.sessions} sesi`, right: <span>★ {b.rating}</span> }))} />
          </Panel>
        </div>
      </>}
      {tab === 'pesan' && <Panel><div className="table-wrap"><BookingTable rows={rows}
        actions={(b) => b.status === 'pending' && <button className="btn sm danger" onClick={() => act(b.id, 'cancelled')}>Batalkan</button>} /></div></Panel>}
      {tab === 'jadwal' && <>
        <Panel title="Atur jadwal kosong Study Buddy">
          <select className="input" style={{ maxWidth: 340 }} value={target || buddies?.[0]?.id || ''} onChange={(e) => setTarget(e.target.value)}>
            {(buddies || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Panel>
        {(target || buddies?.[0]?.id) && <ScheduleManager key={target || buddies[0].id} buddyId={target || buddies[0].id} isAdmin />}
      </>}
      {tab === 'orang' && <Panel title="Akun pengguna"><div className="table-wrap"><table>
        <thead><tr><th>Nama</th><th>Peran</th></tr></thead>
        <tbody>{(people || []).map((p) => <tr key={p.id}><td>{p.full_name || '(tanpa nama)'}</td>
          <td><select className="input" style={{ width: 'auto', padding: '6px 14px' }} value={p.role}
            onChange={async (e) => { await setUserRole(p.id, e.target.value); reloadPeople(); reloadBuddies() }}>
            <option value="student">Student</option><option value="buddy">Study Buddy</option><option value="admin">Admin</option></select></td></tr>)}</tbody>
      </table></div></Panel>}
      {tab === 'buddy' && <Panel title="Tambah Study Buddy"><AddBuddyForm onDone={reloadBuddies} /></Panel>}
      {tab === 'buddy' && <Panel title="Manajemen profil Study Buddy"><div className="table-wrap"><table>
        <thead><tr><th>Nama</th><th>Tarif</th><th>Rating</th><th>Status</th><th /></tr></thead>
        <tbody>{(buddies || []).map((b) => <tr key={b.id}><td>{b.name}</td><td>{rupiah(b.price)}</td><td>{b.rating}</td>
          <td>{b.available ? 'Aktif' : 'Nonaktif'}</td>
          <td className="row"><button className="btn sm ghost" onClick={() => editPrice(b)}>Ubah tarif</button>
            <button className="btn sm ghost" onClick={() => toggle(b)}>{b.available ? 'Nonaktifkan' : 'Aktifkan'}</button></td></tr>)}</tbody>
      </table></div></Panel>}
      {tab === 'iklan' && <>
        <Panel title="Tambah iklan / promosi">
          <form className="grid" style={{ maxWidth: 460 }} onSubmit={addAd}>
            <input className="input" placeholder="Judul" value={ad.title} onChange={(e) => setAd({ ...ad, title: e.target.value })} required />
            <input className="input" placeholder="Deskripsi singkat" value={ad.body} onChange={(e) => setAd({ ...ad, body: e.target.value })} />
            <button className="btn">Tambah iklan</button>
          </form>
        </Panel>
        <Panel title="Daftar iklan">
          <MiniList empty="Belum ada iklan." items={(ads || []).map((a) => ({ id: a.id, title: a.title, sub: a.body,
            right: <><button className="btn sm ghost" onClick={async () => { await setAdActive(a.id, !a.active); reloadAds() }}>{a.active ? 'Tampil' : 'Disembunyikan'}</button>
              <button className="btn sm danger" onClick={async () => { await deleteAd(a.id); reloadAds() }}>Hapus</button></> }))} />
        </Panel>
      </>}
      {tab === 'laporan' && <>
        <div className="tiles">
          <StatTile label="Total pemesanan" value={rows.length} />
          <StatTile label="Sesi berbayar" value={paid.length} />
          <StatTile label="Total transaksi" value={rupiah(paid.reduce((t, b) => t + (b.buddy?.price || 0), 0))} />
        </div>
        <Panel title="Unduh laporan" action={<button className="btn sm" onClick={exportCsv}>Unduh CSV</button>}>
          <p className="muted" style={{ margin: 0 }}>Berisi semua pemesanan beserta status dan tarifnya. Bisa dibuka di Excel atau Google Sheets.</p>
        </Panel>
      </>}
    </DashboardShell>
  )
}
