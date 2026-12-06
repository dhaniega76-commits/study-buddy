import { useState } from 'react'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useAsync } from '../../hooks/useAsync'
import { getBookings, setBookingStatus, getBuddy } from '../../lib/api'
import { SERVICE_NAME, priceOf } from '../../lib/services'
import BuddyProfileForm from '../../components/BuddyProfileForm.jsx'
import { weekly, sameDay } from '../../lib/stats'
import { fmtDate, rupiah } from '../../lib/constants'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, StatTile, BarChart, MiniList } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'
import ScheduleManager from '../../components/ScheduleManager.jsx'

const TABS = [
  { key: 'home', label: 'Ringkasan', icon: 'home' },
  { key: 'minta', label: 'Permintaan baru', icon: 'inbox' },
  { key: 'semua', label: 'Semua pesanan', icon: 'list' },
  { key: 'jadwal', label: 'Jadwal saya', icon: 'calendar' },
  { key: 'uang', label: 'Pendapatan', icon: 'wallet' },
  { key: 'tarif', label: 'Profil saya', icon: 'user' },
]

export default function BuddyDashboard() {
  const { user } = useAuth()
  const [tab, setTab] = useState('home')
  const { data: me } = useAsync(() => getBuddy(user.id), [user.id])
  const { data, reload } = useAsync(() => getBookings('buddy', user.id))
  const rows = data || []
  const pending = rows.filter((b) => b.status === 'pending')
  const today = rows.filter((b) => b.status === 'confirmed' && sameDay(b.slot?.starts_at))
  const paid = rows.filter((b) => ['confirmed', 'done'].includes(b.status))
  const earned = paid.reduce((s, b) => s + priceOf(b), 0)
  const decide = async (id, st) => { await setBookingStatus(id, st); reload() }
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
          <StatTile icon="list" label="Total pemesanan" value={rows.length} />
          <StatTile icon="calendar" label="Sesi hari ini" value={today.length} />
          <StatTile icon="inbox" label="Permintaan baru" value={pending.length} />
          <StatTile icon="wallet" label="Estimasi pendapatan" value={rupiah(earned)} />
        </div>
        <div className="dash-cols">
          <div className="stack">
            <Panel title="Pendapatan per minggu"><BarChart values={weekly(paid, (b) => b.buddy?.price || 0)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
            <Panel title="Permintaan baru">
              <MiniList items={pending.map((b) => ({ id: b.id, title: b.student?.full_name, sub: `${fmtDate(b.slot?.starts_at)} · ${SERVICE_NAME[b.service] || b.method}${b.subject ? ' · ' + b.subject : ''}${b.student?.level ? ' · ' + b.student.level : ''}${b.goal ? ' · target: ' + b.goal : ''}`, right: buttons(b) }))} empty="Tidak ada permintaan." />
            </Panel>
          </div>
          <div className="stack">
            <Panel title="Jadwal hari ini">
              <MiniList items={today.map((b) => ({ id: b.id, title: b.student?.full_name, sub: fmtDate(b.slot?.starts_at), right: <span className="chip">{SERVICE_NAME[b.service] || b.method}</span> }))} empty="Tidak ada sesi hari ini." />
            </Panel>
          </div>
        </div>
      </>}

      {tab === 'minta' && <Panel><div className="table-wrap"><BookingTable rows={pending} actions={buttons} /></div></Panel>}
      {tab === 'semua' && <Panel><div className="table-wrap"><BookingTable rows={rows} actions={(b) =>
        b.status === 'pending' ? buttons(b)
          : b.status === 'confirmed' && <button className="btn sm" onClick={() => decide(b.id, 'done')}>Tandai selesai</button>} /></div></Panel>}
      {tab === 'jadwal' && <ScheduleManager buddyId={user.id} tutor={user.name} />}
      {tab === 'uang' && <>
        <div className="tiles"><StatTile icon="wallet" label="Estimasi pendapatan" value={rupiah(earned)} hint="Dari sesi dikonfirmasi & selesai" /><StatTile icon="calendar" label="Sesi berbayar" value={paid.length} /></div>
        <Panel title="Per minggu"><BarChart values={weekly(paid, (b) => b.buddy?.price || 0)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
      </>}
      {tab === 'tarif' && me && <BuddyProfileForm user={user} me={me} />}
    </DashboardShell>
  )
}
