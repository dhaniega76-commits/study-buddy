import { useState } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { getAdminStats, getBookings, setBookingStatus, getBuddies, setApproval, setBuddyField, getAllAds, saveAd, setAdActive, deleteAd, getProfiles, setUserRole, getServices, updateService, getProducts, saveProduct, setProductActive, setProductFile, getAllOrders, setOrderStatus } from '../../lib/api'
import { downloadCsv } from '../../lib/csv'
import { weekly } from '../../lib/stats'
import { fmtDate, rupiah } from '../../lib/constants'
import { priceOf, SERVICE_NAME } from '../../lib/services'
import { resetServices } from '../../hooks/useServices'
import StatusBadge from '../../components/StatusBadge.jsx'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, StatTile, BarChart, Ring, MiniList, statusRings } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'
import AddBuddyForm from '../../components/AddBuddyForm.jsx'
import ScheduleManager from '../../components/ScheduleManager.jsx'

const TABS = [
  { key: 'home', label: 'Ringkasan', icon: 'home' },
  { key: 'pesan', label: 'Pemesanan', icon: 'list' },
  { key: 'layanan', label: 'Layanan & harga', icon: 'wallet' },
  { key: 'produk', label: 'Produk digital', icon: 'inbox' },
  { key: 'setuju', label: 'Persetujuan', icon: 'inbox' },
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
  const { data: buddies, reload: reloadBuddies } = useAsync(() => getBuddies(true))
  const { data: ads, reload: reloadAds } = useAsync(getAllAds)
  const [ad, setAd] = useState({ title: '', body: '' })
  const { data: people, reload: reloadPeople } = useAsync(getProfiles)
  const [target, setTarget] = useState('')
  const { data: svcs, reload: reloadSvcs } = useAsync(getServices)
  const { data: prods, reload: reloadProds } = useAsync(() => getProducts(true))
  const { data: orders, reload: reloadOrders } = useAsync(getAllOrders)
  const [np, setNp] = useState({ name: '', description: '', price: 15000, file_url: '' })
  const [edit, setEdit] = useState({})
  const rows = data || []
  const waiting = (buddies || []).filter((b) => b.approval === 'pending')
  const approved = (buddies || []).filter((b) => b.approval === 'approved')
  const tabs = TABS.map((t) => (t.key === 'setuju' ? { ...t, badge: waiting.length || '' } : t))
  const decide = async (id, st) => { await setApproval(id, st); reloadBuddies() }
  const act = async (id, st) => { await setBookingStatus(id, st); reload() }
  const toggle = async (b) => { await setBuddyField(b.id, { available: !b.available }); reloadBuddies() }
  const editPrice = async (b) => {
    const v = Number(prompt('Tarif baru per sesi (Rp)?', b.price))
    if (v) { await setBuddyField(b.id, { price: v }); reloadBuddies() }
  }
  const addAd = async (e) => { e.preventDefault(); await saveAd(ad); setAd({ title: '', body: '' }); reloadAds() }
  const exportCsv = () => downloadCsv('laporan-pemesanan.csv', [
    ['Jadwal', 'Student', 'Study Buddy', 'Layanan', 'Mapel', 'Biaya', 'Status'],
    ...rows.map((b) => [fmtDate(b.slot?.starts_at), b.student?.full_name, b.buddy?.profiles?.full_name, SERVICE_NAME[b.service] || b.method, b.subject, priceOf(b), b.status]),
  ])
  const paid = rows.filter((b) => ['confirmed', 'done'].includes(b.status))
  const top = [...(buddies || [])].sort((a, b) => b.sessions - a.sessions).slice(0, 5)

  return (
    <DashboardShell role="admin" roleLabel="Admin" tabs={tabs} active={tab} onTab={setTab}>
      {tab === 'home' && s && <>
        <Greeting title="Ringkasan platform" text={`${waiting.length} Study Buddy menunggu persetujuan · ${s.pending} pemesanan menunggu konfirmasi.`}
          action={<button className="btn sm" onClick={() => setTab(waiting.length ? 'setuju' : 'pesan')}>{waiting.length ? 'Tinjau pendaftar' : 'Kelola pemesanan'}</button>} />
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
      {tab === 'layanan' && <Panel title="Daftar layanan & harga">
        <p className="muted" style={{ marginTop: 0 }}>Harga di sini dipakai di halaman booking dan profil Study Buddy.</p>
        <div className="table-wrap"><table>
          <thead><tr><th>Layanan</th><th>Harga ({'{unit}'})</th><th>Paket 4 sesi</th><th>Paket 8 sesi</th><th>Aktif</th><th /></tr></thead>
          <tbody>{(svcs || []).map((s) => { const e = edit[s.id] || {}; const val = (k, d) => (e[k] ?? d)
            const setE = (k, v) => setEdit({ ...edit, [s.id]: { ...e, [k]: v } })
            return <tr key={s.id}><td><b>{s.name}</b><small className="muted" style={{ display: 'block' }}>per {s.unit}</small></td>
              <td><input className="input" type="number" style={{ width: 120 }} value={val('price', s.price)} onChange={(ev) => setE('price', ev.target.value)} /></td>
              <td>{s.id === 'online' ? <input className="input" type="number" style={{ width: 120 }} value={val('p4', s.packages?.[1]?.price ?? 0)} onChange={(ev) => setE('p4', ev.target.value)} /> : '—'}</td>
              <td>{s.id === 'online' ? <input className="input" type="number" style={{ width: 120 }} value={val('p8', s.packages?.[2]?.price ?? 0)} onChange={(ev) => setE('p8', ev.target.value)} /> : '—'}</td>
              <td><input type="checkbox" checked={val('active', s.active !== false)} onChange={(ev) => setE('active', ev.target.checked)} /></td>
              <td><button className="btn sm" onClick={async () => {
                const price = Number(val('price', s.price))
                const patch = { price, active: val('active', s.active !== false) }
                if (s.id === 'online') patch.packages = [{ sessions: 1, price }, { sessions: 4, price: Number(val('p4', s.packages?.[1]?.price)) }, { sessions: 8, price: Number(val('p8', s.packages?.[2]?.price)) }]
                await updateService(s.id, patch); resetServices(); setEdit({}); reloadSvcs() }}>Simpan</button></td></tr> })}</tbody>
        </table></div>
      </Panel>}
      {tab === 'produk' && <>
        <Panel title="Tambah produk digital">
          <form className="grid add-buddy" onSubmit={async (e) => { e.preventDefault(); await saveProduct({ ...np, price: Number(np.price) }); setNp({ name: '', description: '', price: 15000, file_url: '' }); reloadProds() }}>
            <input className="input" placeholder="Nama produk" value={np.name} onChange={(e) => setNp({ ...np, name: e.target.value })} required />
            <input className="input" type="number" placeholder="Harga" value={np.price} onChange={(e) => setNp({ ...np, price: e.target.value })} required />
            <input className="input" style={{ gridColumn: '1 / -1' }} placeholder="Tautan file (Google Drive dll.) — hanya dibuka setelah pembayaran dikonfirmasi" value={np.file_url} onChange={(e) => setNp({ ...np, file_url: e.target.value })} />
            <textarea className="input area" placeholder="Deskripsi" value={np.description} onChange={(e) => setNp({ ...np, description: e.target.value })} />
            <button className="btn">Tambah produk</button>
          </form>
        </Panel>
        <Panel title="Daftar produk"><MiniList empty="Belum ada produk." items={(prods || []).map((p) => ({ id: p.id, title: p.name, sub: `${rupiah(p.price)}${p.file_url ? ' · file tersedia' : ''}`,
          right: <><button className="btn sm ghost" onClick={async () => { const u = prompt('Tautan file produk:', p.file_url || ''); if (u !== null) { await setProductFile(p.id, u); reloadProds() } }}>Tautan file</button>
            <button className="btn sm ghost" onClick={async () => { await setProductActive(p.id, !p.active); reloadProds() }}>{p.active ? 'Tampil' : 'Disembunyikan'}</button></> }))} /></Panel>
        <Panel title="Pesanan produk"><MiniList empty="Belum ada pesanan." items={(orders || []).map((o) => ({ id: o.id, title: `${o.product?.name} — ${o.student?.full_name}`, sub: `${rupiah(o.price)} · ${fmtDate(o.created_at)}`,
          right: o.status === 'pending' ? <><button className="btn sm" onClick={async () => { await setOrderStatus(o.id, 'paid'); reloadOrders() }}>Tandai dibayar</button>
            <button className="btn sm danger" onClick={async () => { await setOrderStatus(o.id, 'cancelled'); reloadOrders() }}>Batalkan</button></>
            : <span className={`badge ${o.status === 'paid' ? 'confirmed' : 'booked'}`}>{o.status === 'paid' ? 'Dibayar' : 'Dibatalkan'}</span> }))} /></Panel>
      </>}
      {tab === 'setuju' && <>
        <Panel title="Menunggu persetujuan">
          <MiniList empty="Tidak ada pendaftar baru." items={waiting.map((b) => ({ id: b.id, title: b.name || '(tanpa nama)',
            sub: `${b.email || 'tanpa email'} · ${b.subjects?.join(', ') || 'belum ada mapel'}${b.created_at ? ' · daftar ' + fmtDate(b.created_at) : ''}`,
            right: <><button className="btn sm" onClick={() => decide(b.id, 'approved')}>Setujui</button>
              <button className="btn sm danger" onClick={() => decide(b.id, 'rejected')}>Tolak</button></> }))} />
        </Panel>
        <Panel title="Sudah diputuskan">
          <MiniList empty="Belum ada keputusan." items={(buddies || []).filter((b) => b.approval !== 'pending').map((b) => ({ id: b.id, title: b.name, sub: b.email || b.education,
            right: <><StatusBadge status={b.approval === 'approved' ? 'confirmed' : 'rejected'} />
              {b.approval === 'approved'
                ? <button className="btn sm ghost" onClick={() => decide(b.id, 'rejected')}>Cabut</button>
                : <button className="btn sm" onClick={() => decide(b.id, 'approved')}>Setujui</button>}</> }))} />
        </Panel>
      </>}
      {tab === 'jadwal' && <>
        <Panel title="Atur jadwal kosong Study Buddy">
          <select className="input" style={{ maxWidth: 340 }} value={target || approved[0]?.id || ''} onChange={(e) => setTarget(e.target.value)}>
            {approved.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Panel>
        {(target || approved[0]?.id) && <ScheduleManager key={target || approved[0].id} buddyId={target || approved[0].id} tutor={approved.find((b) => b.id === (target || approved[0].id))?.name} isAdmin />}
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
        <thead><tr><th>Nama</th><th>Tarif</th><th>Rating</th><th>Persetujuan</th><th>Status</th><th /></tr></thead>
        <tbody>{(buddies || []).map((b) => <tr key={b.id}><td>{b.name}</td><td>{rupiah(b.price)}</td><td>{b.rating}</td>
          <td>{b.approval === 'approved' ? 'Disetujui' : b.approval === 'rejected' ? 'Ditolak' : 'Menunggu'}</td>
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
          <StatTile label="Total transaksi" value={rupiah(paid.reduce((t, b) => t + priceOf(b), 0))} />
        </div>
        <Panel title="Unduh laporan" action={<button className="btn sm" onClick={exportCsv}>Unduh CSV</button>}>
          <p className="muted" style={{ margin: 0 }}>Berisi semua pemesanan beserta status dan tarifnya. Bisa dibuka di Excel atau Google Sheets.</p>
        </Panel>
      </>}
    </DashboardShell>
  )
}
