import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useAsync } from '../../hooks/useAsync'
import { getAdminStats, getBookings, setBookingStatus, getBuddies, setApproval, setBuddyField, getAllAds, saveAd, setAdActive, deleteAd,
  getProfiles, setUserRole, getServices, getProducts, saveProduct, getAllOrders, setOrderStatus, getNotifications } from '../../lib/api'
import { weekly } from '../../lib/stats'
import { fmtDate, rupiah } from '../../lib/constants'
import { priceOf, SERVICE_NAME } from '../../lib/services'
import { downloadCsv } from '../../lib/csv'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, StatTile, BarChart, Ring, MiniList, statusRings } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'
import AddBuddyForm from '../../components/AddBuddyForm.jsx'
import ScheduleManager from '../../components/ScheduleManager.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import ServiceForm from '../../components/ServiceForm.jsx'
import ProductRow from '../../components/ProductRow.jsx'
import SubjectManager from '../../components/SubjectManager.jsx'

const TABS = [
  { key: 'home', label: 'Ringkasan', icon: 'home' },
  { key: 'setuju', label: 'Persetujuan', icon: 'inbox' },
  { key: 'pesan', label: 'Pemesanan', icon: 'list' },
  { key: 'jadwal', label: 'Jadwal', icon: 'calendar' },
  { key: 'mapel', label: 'Mapel & matkul', icon: 'list' },
  { key: 'layanan', label: 'Layanan & harga', icon: 'wallet' },
  { key: 'produk', label: 'Produk digital', icon: 'inbox' },
  { key: 'buddy', label: 'Study Buddy', icon: 'user' },
  { key: 'orang', label: 'Pengguna', icon: 'users' },
  { key: 'iklan', label: 'Iklan', icon: 'inbox' },
  { key: 'laporan', label: 'Laporan', icon: 'wallet' },
  { key: 'notif', label: 'Notifikasi', icon: 'bell' },
]

export default function AdminDashboard() {
  const { user } = useAuth()
  const [tab, setTab] = useState('home')
  const { data: s } = useAsync(getAdminStats)
  const { data, reload } = useAsync(() => getBookings('admin'))
  const { data: buddies, error: buddiesErr, reload: reloadBuddies } = useAsync(() => getBuddies(true))
  const { data: ads, reload: reloadAds } = useAsync(getAllAds)
  const { data: people, error: peopleErr, reload: reloadPeople } = useAsync(getProfiles)
  const { data: svcs, reload: reloadSvcs } = useAsync(getServices)
  const { data: prods, reload: reloadProds } = useAsync(() => getProducts(true))
  const { data: orders, reload: reloadOrders } = useAsync(getAllOrders)
  const { data: notifs, reload: reloadNotifs } = useAsync(() => getNotifications(user.id))
  const [ad, setAd] = useState({ title: '', body: '' })
  const [np, setNp] = useState({ name: '', description: '', price: 15000, file_url: '' })
  const [target, setTarget] = useState('')

  // Muat ulang pendaftar tiap 15 detik agar Study Buddy baru langsung muncul (tanpa email)
  useEffect(() => { const id = setInterval(() => { reloadBuddies(); reloadNotifs() }, 15000); return () => clearInterval(id) }, []) // eslint-disable-line

  const rows = data || []
  const waiting = (buddies || []).filter((b) => b.approval === 'pending')
  const approved = (buddies || []).filter((b) => b.approval === 'approved')
  const paid = rows.filter((b) => ['confirmed', 'done'].includes(b.status))
  const top = [...approved].sort((a, b) => b.sessions - a.sessions).slice(0, 5)
  const noProfile = (people || []).filter((p) => p.role === 'buddy' && p.approval === 'none')
  const rejected = (buddies || []).filter((b) => b.approval === 'rejected')
  const pendingTotal = waiting.length + noProfile.length
  const tabs = TABS.map((t) => (t.key === 'setuju' ? { ...t, badge: pendingTotal || '' } : t))
  const decide = async (id, st) => { try { await setApproval(id, st) } catch (e) { alert('Gagal menyimpan: ' + e.message) } reloadBuddies(); reloadPeople(); reloadNotifs() }
  const act = async (id, st) => { await setBookingStatus(id, st); reload() }
  const toggle = async (b) => { await setBuddyField(b.id, { available: !b.available }); reloadBuddies() }
  const addAd = async (e) => { e.preventDefault(); await saveAd(ad); setAd({ title: '', body: '' }); reloadAds() }
  const exportCsv = () => downloadCsv('laporan-pemesanan.csv', [
    ['Jadwal', 'Student', 'Study Buddy', 'Layanan', 'Mapel', 'Biaya', 'Status'],
    ...rows.map((b) => [fmtDate(b.slot?.starts_at), b.student?.full_name, b.buddy?.profiles?.full_name, SERVICE_NAME[b.service] || b.method, b.subject, priceOf(b), b.status]),
  ])
  const targetId = target || approved[0]?.id

  return (
    <DashboardShell role="admin" roleLabel="Admin" tabs={tabs} active={tab} onTab={setTab}>
      {(buddiesErr || peopleErr) && <div className="alert"><span><b>Data gagal dimuat:</b> {(buddiesErr || peopleErr).message}. Jalankan supabase/fix-grants.sql dan update-fitur-3.sql lalu muat ulang.</span></div>}
      {tab === 'home' && s && <>
        {pendingTotal > 0 && (
          <div className="alert">
            <span><b>{pendingTotal} Study Buddy menunggu persetujuanmu.</b> Persetujuan dilakukan di sini, di dashboard ini (tidak ada email).</span>
            <button className="btn sm" onClick={() => setTab('setuju')}>Tinjau sekarang</button>
          </div>
        )}
        <Greeting title="Ringkasan platform" text={`${s.pending} pemesanan menunggu konfirmasi Study Buddy.`}
          action={<button className="btn sm" onClick={() => setTab('pesan')}>Kelola pemesanan</button>} />
        <div className="tiles">
          <StatTile icon="users" label="Pengguna" value={s.users} />
          <StatTile icon="user" label="Study Buddy" value={s.buddies} hint={pendingTotal ? `${pendingTotal} menunggu persetujuan` : 'semua sudah diputuskan'} />
          <StatTile icon="list" label="Pemesanan" value={s.bookings} />
          <StatTile icon="wallet" label="Total transaksi" value={rupiah(s.total)} />
        </div>
        <div className="dash-cols">
          <div className="stack">
            <div className="split">
              <Panel title="Transaksi per minggu"><BarChart values={weekly(paid, priceOf)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
              <Panel title="Status pemesanan"><div className="rings">{statusRings(rows).map((r) => <Ring key={r.label} {...r} />)}</div></Panel>
            </div>
            <Panel title="Menunggu konfirmasi"><div className="table-wrap"><BookingTable rows={rows.filter((b) => b.status === 'pending')} /></div></Panel>
          </div>
          <Panel title="Study Buddy teratas">
            <MiniList items={top.map((b) => ({ id: b.id, title: b.name, sub: `${b.sessions} sesi`, right: <span>★ {b.rating}</span> }))} />
          </Panel>
        </div>
      </>}

      {tab === 'setuju' && <>
        <p className="muted" style={{ margin: 0 }}>Total Study Buddy: {(buddies || []).length} · disetujui {approved.length} · menunggu {waiting.length} · ditolak {rejected.length}{noProfile.length ? ` · belum punya profil ${noProfile.length}` : ''}</p>
        {noProfile.length > 0 && <Panel title="Akun berperan Study Buddy tanpa profil">
          <MiniList items={noProfile.map((p) => ({ id: p.id, title: p.full_name || '(tanpa nama)', sub: `${p.email || ''} · akun ini berperan Study Buddy tetapi belum punya profil Study Buddy, jadi tidak bisa masuk`,
            right: <><button className="btn sm" onClick={() => decide(p.id, 'approved')}>Setujui sekarang</button><button className="btn sm danger" onClick={() => decide(p.id, 'rejected')}>Tolak</button></> }))} />
        </Panel>}
        <Panel title="Menunggu persetujuan" action={<button className="btn sm ghost" onClick={() => { reloadBuddies(); reloadPeople() }}>Muat ulang</button>}>
          <MiniList empty="Tidak ada pendaftar baru. Daftar terbaru muncul di sini otomatis." items={waiting.map((b) => ({ id: b.id, title: b.name || '(tanpa nama)',
            sub: `${b.email || 'tanpa email'} · ${b.subjects?.join(', ') || 'belum ada mapel'}${b.created_at ? ' · daftar ' + fmtDate(b.created_at) : ''}`,
            right: <><button className="btn sm" onClick={() => decide(b.id, 'approved')}>Setujui</button>
              <button className="btn sm danger" onClick={() => decide(b.id, 'rejected')}>Tolak</button></> }))} />
        </Panel>
        <Panel title="Sudah diputuskan">
          <MiniList empty="Belum ada keputusan." items={(buddies || []).filter((b) => b.approval !== 'pending').map((b) => ({ id: b.id, title: b.name, sub: b.email || b.education,
            right: <><StatusBadge status={b.approval === 'approved' ? 'confirmed' : 'rejected'} />
              {b.approval === 'approved' ? <button className="btn sm ghost" onClick={() => decide(b.id, 'rejected')}>Cabut</button>
                : <button className="btn sm" onClick={() => decide(b.id, 'approved')}>Setujui</button>}</> }))} />
        </Panel>
      </>}

      {tab === 'pesan' && <Panel><div className="table-wrap"><BookingTable rows={rows}
        actions={(b) => b.status === 'pending' && <button className="btn sm danger" onClick={() => act(b.id, 'cancelled')}>Batalkan</button>} /></div></Panel>}

      {tab === 'jadwal' && <>
        <Panel title="Atur jadwal kosong Study Buddy">
          <select className="input" style={{ maxWidth: 340 }} value={targetId || ''} onChange={(e) => setTarget(e.target.value)}>
            {approved.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Panel>
        {targetId && <ScheduleManager key={targetId} buddyId={targetId} tutor={approved.find((b) => b.id === targetId)?.name} isAdmin />}
      </>}

      {tab === 'mapel' && <SubjectManager />}

      {tab === 'layanan' && <div className="stack">
        <p className="muted" style={{ margin: 0 }}>Harga, paket, opsi online/offline, dan diskon di sini dipakai di halaman booking, profil Study Buddy, dan promo beranda. Diskon tampil ke Student dengan harga coret dan pita promo.</p>
        {(svcs || []).map((sv) => <ServiceForm key={sv.id + (sv.discount_percent || '')} s={sv} onSaved={reloadSvcs} />)}
      </div>}

      {tab === 'produk' && <div className="stack">
        <Panel title="Tambah produk digital">
          <form className="grid add-buddy" onSubmit={async (e) => { e.preventDefault(); await saveProduct({ ...np, price: Number(np.price) }); setNp({ name: '', description: '', price: 15000, file_url: '' }); reloadProds() }}>
            <input className="input" placeholder="Nama produk" value={np.name} onChange={(e) => setNp({ ...np, name: e.target.value })} required />
            <input className="input" type="number" placeholder="Harga" value={np.price} onChange={(e) => setNp({ ...np, price: e.target.value })} required />
            <input className="input" style={{ gridColumn: '1 / -1' }} placeholder="Tautan file (Google Drive dll.)" value={np.file_url} onChange={(e) => setNp({ ...np, file_url: e.target.value })} />
            <textarea className="input area" placeholder="Deskripsi" value={np.description} onChange={(e) => setNp({ ...np, description: e.target.value })} />
            <button className="btn">Tambah produk</button>
          </form>
        </Panel>
        {(prods || []).map((p) => <ProductRow key={p.id + (p.discount_percent || '')} p={p} onSaved={reloadProds} />)}
        <Panel title="Pesanan produk"><MiniList empty="Belum ada pesanan." items={(orders || []).map((o) => ({ id: o.id, title: `${o.product?.name} — ${o.student?.full_name}`, sub: `${rupiah(o.price)} · ${fmtDate(o.created_at)}`,
          right: o.status === 'pending' ? <><button className="btn sm" onClick={async () => { await setOrderStatus(o.id, 'paid'); reloadOrders() }}>Tandai dibayar</button>
            <button className="btn sm danger" onClick={async () => { await setOrderStatus(o.id, 'cancelled'); reloadOrders() }}>Batalkan</button></>
            : <span className={`badge ${o.status === 'paid' ? 'confirmed' : 'booked'}`}>{o.status === 'paid' ? 'Dibayar' : 'Dibatalkan'}</span> }))} /></Panel>
      </div>}

      {tab === 'buddy' && <>
        <Panel title="Tambah Study Buddy"><AddBuddyForm onDone={reloadBuddies} /></Panel>
        <Panel title="Manajemen profil Study Buddy"><div className="table-wrap"><table>
          <thead><tr><th>Nama</th><th>Rating</th><th>Persetujuan</th><th>Status</th><th /></tr></thead>
          <tbody>{(buddies || []).map((b) => <tr key={b.id}><td>{b.name}</td><td>{b.rating}</td>
            <td>{b.approval === 'approved' ? 'Disetujui' : b.approval === 'rejected' ? 'Ditolak' : 'Menunggu'}</td>
            <td>{b.available ? 'Aktif' : 'Nonaktif'}</td>
            <td className="row"><button className="btn sm ghost" onClick={() => toggle(b)}>{b.available ? 'Nonaktifkan' : 'Aktifkan'}</button></td></tr>)}</tbody>
        </table></div></Panel>
      </>}

      {tab === 'orang' && <Panel title="Akun pengguna"><div className="table-wrap"><table>
        <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Persetujuan Study Buddy</th></tr></thead>
        <tbody>{(people || []).map((p) => <tr key={p.id}><td>{p.full_name || '(tanpa nama)'}</td><td className="muted">{p.email || '—'}</td>
          <td><select className="input" style={{ width: 'auto', padding: '6px 14px' }} value={p.role}
            onChange={async (e) => { try { await setUserRole(p.id, e.target.value) } catch (err) { alert('Gagal: ' + err.message) } reloadPeople(); reloadBuddies() }}>
            <option value="student">Student</option><option value="buddy">Study Buddy</option><option value="admin">Admin</option></select></td>
          <td>{p.role !== 'buddy' ? <span className="muted">—</span> : (
            <div className="row">
              <span className={`badge ${p.approval === 'approved' ? 'available' : p.approval === 'rejected' ? 'booked' : 'pending'}`}>{{ approved: 'Disetujui', rejected: 'Ditolak', pending: 'Menunggu', none: 'Belum ada profil' }[p.approval]}</span>
              {p.approval !== 'approved' && <button className="btn sm" onClick={() => decide(p.id, 'approved')}>Setujui</button>}
              {p.approval === 'approved' ? <button className="btn sm ghost" onClick={() => decide(p.id, 'rejected')}>Cabut</button> : p.approval !== 'rejected' && <button className="btn sm danger" onClick={() => decide(p.id, 'rejected')}>Tolak</button>}
            </div>)}</td></tr>)}</tbody>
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
          <StatTile icon="list" label="Total pemesanan" value={rows.length} />
          <StatTile icon="calendar" label="Sesi berbayar" value={paid.length} />
          <StatTile icon="wallet" label="Total transaksi" value={rupiah(paid.reduce((t, b) => t + priceOf(b), 0))} />
        </div>
        <Panel title="Unduh laporan" action={<button className="btn sm" onClick={exportCsv}>Unduh CSV</button>}>
          <p className="muted" style={{ margin: 0 }}>Semua pemesanan beserta layanan, mapel, biaya, dan status. Bisa dibuka di Excel atau Google Sheets.</p>
        </Panel>
      </>}

      {tab === 'notif' && <Panel title="Notifikasi"><MiniList empty="Belum ada notifikasi." items={(notifs || []).map((n) => ({ id: n.id, title: n.message, sub: fmtDate(n.created_at) }))} /></Panel>}
    </DashboardShell>
  )
}
