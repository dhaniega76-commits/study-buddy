import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useAsync } from '../../hooks/useAsync'
import { getBookings, setBookingStatus, addReview, getFavorites, getNotifications, updateProfile } from '../../lib/api'
import { weekly, sameDay } from '../../lib/stats'
import { fmtDate, rupiah } from '../../lib/constants'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, BarChart, Ring, MiniList, statusRings } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'
import BuddyCard from '../../components/BuddyCard.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import ReschedulePanel from '../../components/ReschedulePanel.jsx'

const TABS = [
  { key: 'home', label: 'Dashboard', icon: 'home' },
  { key: 'jadwal', label: 'Jadwal mendatang', icon: 'calendar' },
  { key: 'status', label: 'Status pemesanan', icon: 'list' },
  { key: 'riwayat', label: 'Riwayat', icon: 'clock' },
  { key: 'favorit', label: 'Favorit', icon: 'heart' },
  { key: 'notif', label: 'Notifikasi', icon: 'bell' },
  { key: 'akun', label: 'Pengaturan', icon: 'settings' },
]

export default function StudentDashboard() {
  const { user } = useAuth()
  const [tab, setTab] = useState('home')
  const [name, setName] = useState(user.name || '')
  const [wa, setWa] = useState(user.whatsapp || '')
  const [saved, setSaved] = useState('')
  const [resched, setResched] = useState(null)
  const { data, reload } = useAsync(() => getBookings('student', user.id))
  const { data: favs } = useAsync(() => getFavorites(user.id))
  const { data: notifs } = useAsync(() => getNotifications(user.id))
  const rows = data || []
  const upcoming = rows.filter((b) => b.status === 'confirmed' && new Date(b.slot?.starts_at) > new Date())
  const manage = (b) => <>
    <button className="btn sm ghost" onClick={() => setResched(b)}>Ubah jadwal</button>
    <button className="btn sm ghost" onClick={() => cancel(b.id)}>Batalkan</button></>
  const cancel = async (id) => { await setBookingStatus(id, 'cancelled'); reload() }
  const review = async (b) => {
    const rating = Number(prompt('Rating 1–5?'))
    if (rating) { await addReview(b.id, b.buddy_id, rating, prompt('Ulasan singkat (opsional)') || ''); reload() }
  }
  const asItems = (list) => list.map((b) => ({
    id: b.id, title: b.buddy?.profiles?.full_name, sub: fmtDate(b.slot?.starts_at), right: <StatusBadge status={b.status} />,
  }))

  return (
    <DashboardShell role="student" roleLabel="Student" tabs={TABS} active={tab} onTab={setTab}>
      {tab === 'home' && (
        <div className="dash-cols">
          <div className="stack">
            <Greeting title={`Halo, ${(user.name || 'Student').split(' ')[0]}!`}
              text={upcoming.length ? `Kamu punya ${upcoming.length} sesi yang sudah dikonfirmasi.` : 'Belum ada sesi terjadwal. Cari teman belajar yuk.'}
              action={<Link to="/booking" className="btn sm">Booking sesi</Link>} />
            <div className="split">
              <Panel title="Sesi per minggu"><BarChart values={weekly(rows)} /></Panel>
              <Panel title="Status pemesanan">
                <div className="rings">{statusRings(rows).map((r) => <Ring key={r.label} {...r} />)}</div>
              </Panel>
            </div>
            <Panel title="Study Buddy favorit" action={<button className="btn sm ghost" onClick={() => setTab('favorit')}>Lihat semua</button>}>
              <MiniList items={(favs || []).slice(0, 3).map((b) => ({ id: b.id, title: b.name, sub: `${b.subjects.join(', ')} · ${rupiah(b.price)}`, right: <span>★ {b.rating}</span> }))} />
            </Panel>
          </div>
          <div className="stack">
            <Panel title="Sesi mendatang"><MiniList items={asItems(upcoming)} empty="Belum ada sesi." /></Panel>
            <Panel title="Hari ini"><MiniList items={asItems(rows.filter((b) => sameDay(b.slot?.starts_at)))} empty="Tidak ada sesi hari ini." /></Panel>
          </div>
        </div>
      )}

      {resched && ['jadwal', 'status'].includes(tab) && (
        <ReschedulePanel booking={resched} onClose={() => setResched(null)} onDone={() => { setResched(null); reload() }} />
      )}
      {tab === 'jadwal' && <Panel><div className="table-wrap"><BookingTable who="student" rows={upcoming} actions={manage} /></div></Panel>}
      {tab === 'status' && <Panel><div className="table-wrap"><BookingTable who="student" rows={rows}
        actions={(b) => ['pending', 'confirmed'].includes(b.status) && manage(b)} /></div></Panel>}
      {tab === 'riwayat' && <Panel><div className="table-wrap"><BookingTable who="student" rows={rows.filter((b) => b.status === 'done')}
        actions={(b) => <button className="btn sm" onClick={() => review(b)}>Beri ulasan</button>} /></div></Panel>}
      {tab === 'favorit' && <div className="grid grid-3">{(favs || []).map((b) => <BuddyCard key={b.id} buddy={b} />)}</div>}
      {tab === 'notif' && <Panel><MiniList items={(notifs || []).map((n) => ({ id: n.id, title: n.message, sub: fmtDate(n.created_at) }))} empty="Belum ada notifikasi." /></Panel>}
      {tab === 'akun' && (
        <Panel title="Pengaturan akun">
          <form className="grid" style={{ maxWidth: 380 }} onSubmit={async (e) => {
            e.preventDefault()
            try { await updateProfile(user.id, { full_name: name, whatsapp: wa }); setSaved('Tersimpan.') } catch (err) { setSaved(err.message) }
          }}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap" />
            <input className="input" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="Nomor WhatsApp (untuk booking)" />
            <button className="btn">Simpan</button>
            {saved && <p className="muted" style={{ margin: 0 }}>{saved}</p>}
          </form>
        </Panel>
      )}
    </DashboardShell>
  )
}
