import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useAsync } from '../../hooks/useAsync'
import { getBookings, setBookingStatus, addReview, getFavorites, getNotifications, getMyPeerSessions, leavePeer, getMyOrders, getProductFile } from '../../lib/api'
import { weekly, sameDay } from '../../lib/stats'
import { fmtDate, rupiah } from '../../lib/constants'
import { SERVICE_NAME } from '../../lib/services'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, StatTile, BarChart, Ring, MiniList, statusRings } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'
import BuddyCard from '../../components/BuddyCard.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import ReschedulePanel from '../../components/ReschedulePanel.jsx'
import SlotCalendar from '../../components/SlotCalendar.jsx'
import StudentProfile from '../../components/StudentProfile.jsx'

const TABS = [
  { key: 'home', label: 'Dashboard', icon: 'home' },
  { key: 'kalender', label: 'Kalender saya', icon: 'calendar' },
  { key: 'jadwal', label: 'Jadwal mendatang', icon: 'clock' },
  { key: 'status', label: 'Status pemesanan', icon: 'list' },
  { key: 'riwayat', label: 'Riwayat', icon: 'clock' },
  { key: 'sesi', label: 'Sesi bersama', icon: 'users' },
  { key: 'produk', label: 'Produk saya', icon: 'wallet' },
  { key: 'favorit', label: 'Favorit', icon: 'heart' },
  { key: 'notif', label: 'Notifikasi', icon: 'bell' },
  { key: 'akun', label: 'Profil', icon: 'user' },
]

export default function StudentDashboard() {
  const { user } = useAuth()
  const [tab, setTab] = useState('home')
  const [resched, setResched] = useState(null)
  const { data, reload } = useAsync(() => getBookings('student', user.id))
  const { data: favs } = useAsync(() => getFavorites(user.id))
  const { data: notifs } = useAsync(() => getNotifications(user.id))
  const { data: peers, reload: reloadPeers } = useAsync(() => getMyPeerSessions(user.id))
  const { data: orders } = useAsync(() => getMyOrders(user.id))
  const rows = data || []
  const upcoming = rows.filter((b) => b.status === 'confirmed' && new Date(b.slot?.starts_at) > new Date())
  const cancel = async (id) => { await setBookingStatus(id, 'cancelled'); reload() }
  const review = async (b) => {
    const rating = Number(prompt('Rating 1–5?'))
    if (rating) { await addReview(b.id, b.buddy_id, rating, prompt('Ulasan singkat (opsional)') || ''); reload() }
  }
  const manage = (b) => <>
    <button className="btn sm ghost" onClick={() => setResched(b)}>Ubah jadwal</button>
    <button className="btn sm ghost" onClick={() => cancel(b.id)}>Batalkan</button></>
  const asItems = (list) => list.map((b) => ({ id: b.id, title: b.buddy?.profiles?.full_name, sub: `${fmtDate(b.slot?.starts_at)} · ${SERVICE_NAME[b.service] || ''}`, right: <StatusBadge status={b.status} /> }))

  // Semua sesi saya (bersama Study Buddy + bersama Student lain) sebagai peristiwa kalender
  const events = useMemo(() => [
    ...rows.filter((b) => ['pending', 'confirmed', 'done'].includes(b.status) && b.slot?.starts_at).map((b) => ({
      id: b.id, starts_at: b.slot.starts_at, status: b.status === 'pending' ? 'pending' : 'mine', subject: b.subject, service: b.service,
      tutor: b.buddy?.profiles?.full_name, students: [user.name], location: b.location })),
    ...(peers || []).map((p) => ({ id: 'p' + p.id, starts_at: p.starts_at, status: 'mine', subject: p.subject, service: p.service, peer: true,
      students: p.members.map((m) => m.name), location: p.location })),
  ], [rows, peers, user.name])

  const done = rows.filter((b) => b.status === 'done')
  const stats = { done: done.length, hours: done.length + (peers || []).filter((p) => new Date(p.starts_at) < new Date()).length, upcoming: upcoming.length + (peers || []).filter((p) => new Date(p.starts_at) > new Date()).length,
    peers: (peers || []).length, products: (orders || []).filter((o) => o.status === 'paid').length }

  async function download(o) {
    const url = await getProductFile(o.product?.id)
    if (url) window.open(url, '_blank', 'noopener'); else alert('Tautan unduhan belum diisi admin. Hubungi admin.')
  }

  return (
    <DashboardShell role="student" roleLabel="Student" tabs={TABS} active={tab} onTab={setTab}>
      {tab === 'home' && (
        <div className="dash-cols">
          <div className="stack">
            <Greeting title={`Halo, ${(user.name || 'Student').split(' ')[0]}!`}
              text={upcoming.length ? `Kamu punya ${upcoming.length} sesi yang sudah dikonfirmasi.` : 'Belum ada sesi terjadwal. Pilih layanan dan mulai belajar.'}
              action={<Link to="/booking" className="btn sm">Booking layanan</Link>} />
            <div className="tiles">
              <StatTile icon="calendar" label="Sesi mendatang" value={stats.upcoming} />
              <StatTile icon="clock" label="Sesi selesai" value={stats.done} />
              <StatTile icon="users" label="Sesi bersama" value={stats.peers} />
              <StatTile icon="wallet" label="Produk dibeli" value={stats.products} />
            </div>
            <div className="split">
              <Panel title="Sesi per minggu"><BarChart values={weekly(rows)} /></Panel>
              <Panel title="Status pemesanan"><div className="rings">{statusRings(rows).map((r) => <Ring key={r.label} {...r} />)}</div></Panel>
            </div>
            <Panel title="Study Buddy favorit" action={<button className="btn sm ghost" onClick={() => setTab('favorit')}>Lihat semua</button>}>
              <MiniList items={(favs || []).slice(0, 3).map((b) => ({ id: b.id, title: b.name, sub: b.subjects.slice(0, 3).join(', '), right: <span>★ {b.rating}</span> }))} />
            </Panel>
          </div>
          <div className="stack">
            <Panel title="Sesi mendatang"><MiniList items={asItems(upcoming)} empty="Belum ada sesi." /></Panel>
            <Panel title="Hari ini"><MiniList items={asItems(rows.filter((b) => sameDay(b.slot?.starts_at)))} empty="Tidak ada sesi hari ini." /></Panel>
          </div>
        </div>
      )}

      {tab === 'kalender' && <Panel title="Semua sesi belajarku">
        <p className="muted" style={{ marginTop: 0 }}>Arahkan kursor ke sesi untuk melihat mapel, jenis layanan, tutor, dan teman belajar.</p>
        <SlotCalendar slots={events} legend={['mine', 'pending']} />
      </Panel>}

      {resched && ['jadwal', 'status'].includes(tab) && (
        <ReschedulePanel booking={resched} onClose={() => setResched(null)} onDone={() => { setResched(null); reload() }} />
      )}
      {tab === 'jadwal' && <Panel><div className="table-wrap"><BookingTable who="student" rows={upcoming} actions={manage} /></div></Panel>}
      {tab === 'status' && <Panel><div className="table-wrap"><BookingTable who="student" rows={rows}
        actions={(b) => ['pending', 'confirmed'].includes(b.status) && manage(b)} /></div></Panel>}
      {tab === 'riwayat' && <Panel><div className="table-wrap"><BookingTable who="student" rows={done}
        actions={(b) => <button className="btn sm" onClick={() => review(b)}>Beri ulasan</button>} /></div></Panel>}

      {tab === 'sesi' && <Panel title="Sesi bersama Student lain" action={<Link to="/booking?layanan=online" className="btn sm">Cari / buat sesi</Link>}>
        <MiniList empty="Kamu belum ikut sesi bersama." items={(peers || []).map((p) => ({ id: p.id, title: `${p.subject} · ${SERVICE_NAME[p.service]}`,
          sub: `${fmtDate(p.starts_at)} · ${p.location} · ${p.members.map((m) => m.name).join(', ')}`,
          right: <button className="btn sm ghost" onClick={async () => { await leavePeer(p.id, user.id); reloadPeers() }}>Keluar</button> }))} />
      </Panel>}

      {tab === 'produk' && <Panel title="Produk digital saya" action={<Link to="/produk" className="btn sm">Beli template</Link>}>
        <MiniList empty="Belum ada pesanan produk." items={(orders || []).map((o) => ({ id: o.id, title: o.product?.name, sub: `${rupiah(o.price)} · ${fmtDate(o.created_at)}`,
          right: o.status === 'paid' ? <button className="btn sm" onClick={() => download(o)}>Unduh</button>
            : <span className={`badge ${o.status === 'pending' ? 'pending' : 'booked'}`}>{o.status === 'pending' ? 'Menunggu pembayaran' : 'Dibatalkan'}</span> }))} />
      </Panel>}

      {tab === 'favorit' && <div className="grid grid-3">{(favs || []).map((b) => <BuddyCard key={b.id} buddy={b} />)}</div>}
      {tab === 'notif' && <Panel><MiniList items={(notifs || []).map((n) => ({ id: n.id, title: n.message, sub: fmtDate(n.created_at) }))} empty="Belum ada notifikasi." /></Panel>}
      {tab === 'akun' && <StudentProfile user={user} stats={stats} />}
    </DashboardShell>
  )
}
