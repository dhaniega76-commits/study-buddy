import { useState } from 'react'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useAsync } from '../../hooks/useAsync'
import { getBookings, setBookingStatus, getSlots, addSlot, removeSlot, setBuddyField } from '../../lib/api'
import { weekly, sameDay } from '../../lib/stats'
import { fmtDate, rupiah } from '../../lib/constants'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, StatTile, BarChart, MiniList } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'
import SlotCalendar from '../../components/SlotCalendar.jsx'

const TABS = [
  { key: 'home', label: 'Ringkasan', icon: 'home' },
  { key: 'minta', label: 'Permintaan baru', icon: 'inbox' },
  { key: 'semua', label: 'Semua pesanan', icon: 'list' },
  { key: 'jadwal', label: 'Jadwal saya', icon: 'calendar' },
  { key: 'uang', label: 'Pendapatan', icon: 'wallet' },
  { key: 'tarif', label: 'Tarif & mapel', icon: 'settings' },
]

export default function BuddyDashboard() {
  const { user } = useAuth()
  const [tab, setTab] = useState('home')
  const [price, setPrice] = useState(60000)
  const [subjects, setSubjects] = useState('')
  const { data, reload } = useAsync(() => getBookings('buddy', user.id))
  const { data: slots, reload: reloadSlots } = useAsync(() => getSlots(user.id))
  const rows = data || []
  const pending = rows.filter((b) => b.status === 'pending')
  const today = rows.filter((b) => b.status === 'confirmed' && sameDay(b.slot?.starts_at))
  const paid = rows.filter((b) => ['confirmed', 'done'].includes(b.status))
  const earned = paid.reduce((s, b) => s + (b.buddy?.price || 0), 0)
  const decide = async (id, st) => { await setBookingStatus(id, st); reload(); reloadSlots() }
  const buttons = (b) => <>
    <button className="btn sm" onClick={() => decide(b.id, 'confirmed')}>Terima</button>
    <button className="btn sm danger" onClick={() => decide(b.id, 'rejected')}>Tolak</button></>

  return (
    <DashboardShell role="buddy" roleLabel="Study Buddy" tabs={TABS} active={tab} onTab={setTab}>
      {tab === 'home' && <>
        <Greeting title={`Halo, ${(user.name || 'Study Buddy').split(' ')[0]}!`}
          text={pending.length ? `${pending.length} permintaan sesi menunggu jawabanmu.` : 'Tidak ada permintaan baru. Buka lebih banyak jadwal agar lebih mudah dipesan.'}
          action={<button className="btn sm" onClick={() => setTab(pending.length ? 'minta' : 'jadwal')}>{pending.length ? 'Lihat permintaan' : 'Atur jadwal'}</button>} />
        <div className="tiles">
          <StatTile label="Total pemesanan" value={rows.length} />
          <StatTile label="Sesi hari ini" value={today.length} />
          <StatTile label="Permintaan baru" value={pending.length} />
          <StatTile label="Estimasi pendapatan" value={rupiah(earned)} />
        </div>
        <div className="dash-cols">
          <div className="stack">
            <Panel title="Pendapatan per minggu"><BarChart values={weekly(paid, (b) => b.buddy?.price || 0)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
            <Panel title="Permintaan baru">
              <MiniList items={pending.map((b) => ({ id: b.id, title: b.student?.full_name, sub: fmtDate(b.slot?.starts_at) + ' · ' + b.method, right: buttons(b) }))} empty="Tidak ada permintaan." />
            </Panel>
          </div>
          <div className="stack">
            <Panel title="Jadwal hari ini">
              <MiniList items={today.map((b) => ({ id: b.id, title: b.student?.full_name, sub: fmtDate(b.slot?.starts_at), right: <span className="chip">{b.method}</span> }))} empty="Tidak ada sesi hari ini." />
            </Panel>
          </div>
        </div>
      </>}

      {tab === 'minta' && <Panel><div className="table-wrap"><BookingTable rows={pending} actions={buttons} /></div></Panel>}
      {tab === 'semua' && <Panel><div className="table-wrap"><BookingTable rows={rows} actions={(b) =>
        b.status === 'pending' ? buttons(b)
          : b.status === 'confirmed' && <button className="btn sm" onClick={() => decide(b.id, 'done')}>Tandai selesai</button>} /></div></Panel>}
      {tab === 'jadwal' && <Panel title="Atur jadwal kosong">
        <p className="muted">Klik jam kosong untuk membukanya. Klik jam hijau untuk menutupnya.</p>
        <SlotCalendar slots={slots || []} onEmpty={async (iso) => { await addSlot(user.id, iso); reloadSlots() }}
          onPick={async (s) => { await removeSlot(s.id); reloadSlots() }} />
      </Panel>}
      {tab === 'uang' && <>
        <div className="tiles"><StatTile label="Estimasi pendapatan" value={rupiah(earned)} hint="Dari sesi dikonfirmasi & selesai" /><StatTile label="Sesi berbayar" value={paid.length} /></div>
        <Panel title="Per minggu"><BarChart values={weekly(paid, (b) => b.buddy?.price || 0)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
      </>}
      {tab === 'tarif' && (
        <Panel title="Tarif & mata pelajaran">
          <form className="grid" style={{ maxWidth: 420 }} onSubmit={(e) => { e.preventDefault()
            setBuddyField(user.id, { price: Number(price), subjects: subjects.split(',').map((s) => s.trim()).filter(Boolean) }) }}>
            <input className="input" type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Tarif per sesi" />
            <input className="input" value={subjects} onChange={(e) => setSubjects(e.target.value)} placeholder="Mapel, pisahkan dengan koma" />
            <button className="btn">Simpan</button>
          </form>
        </Panel>
      )}
    </DashboardShell>
  )
}
