import { useState } from 'react'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useAsync } from '../../hooks/useAsync'
import { getBookings, setBookingStatus, getBuddy, setBuddyField } from '../../lib/api'
import { LEVELS, METHODS } from '../../lib/constants'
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
  { key: 'tarif', label: 'Tarif & mapel', icon: 'settings' },
]

export default function BuddyDashboard() {
  const { user } = useAuth()
  const [tab, setTab] = useState('home')
  const { data: me } = useAsync(() => getBuddy(user.id), [user.id])
  const [f, setF] = useState(null)
  const [saved, setSaved] = useState('')
  const form = f || (me && { price: me.price, subjects: (me.subjects || []).join(', '), education: me.education || '', bio: me.bio || '', levels: me.levels || [], methods: me.methods || [] })
  const setField = (k, v) => setF({ ...form, [k]: v })
  const flip = (k, v) => setField(k, form[k].includes(v) ? form[k].filter((x) => x !== v) : [...form[k], v])
  const { data, reload } = useAsync(() => getBookings('buddy', user.id))
  const rows = data || []
  const pending = rows.filter((b) => b.status === 'pending')
  const today = rows.filter((b) => b.status === 'confirmed' && sameDay(b.slot?.starts_at))
  const paid = rows.filter((b) => ['confirmed', 'done'].includes(b.status))
  const earned = paid.reduce((s, b) => s + (b.buddy?.price || 0), 0)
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
      {tab === 'jadwal' && <ScheduleManager buddyId={user.id} />}
      {tab === 'uang' && <>
        <div className="tiles"><StatTile label="Estimasi pendapatan" value={rupiah(earned)} hint="Dari sesi dikonfirmasi & selesai" /><StatTile label="Sesi berbayar" value={paid.length} /></div>
        <Panel title="Per minggu"><BarChart values={weekly(paid, (b) => b.buddy?.price || 0)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
      </>}
      {tab === 'tarif' && form && (
        <Panel title="Profil, tarif & mata pelajaran">
          <form className="grid add-buddy" onSubmit={async (e) => {
            e.preventDefault()
            try { await setBuddyField(user.id, { price: Number(form.price), subjects: form.subjects.split(',').map((x) => x.trim()).filter(Boolean),
              education: form.education, bio: form.bio, levels: form.levels, methods: form.methods }); setSaved('Tersimpan.') } catch (err) { setSaved(err.message) }
          }}>
            <input className="input" type="number" min="0" step="1000" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="Tarif per sesi" />
            <input className="input" value={form.education} onChange={(e) => setField('education', e.target.value)} placeholder="Pendidikan" />
            <input className="input" style={{ gridColumn: '1 / -1' }} value={form.subjects} onChange={(e) => setField('subjects', e.target.value)} placeholder="Mapel, pisahkan dengan koma" />
            <textarea className="input area" value={form.bio} onChange={(e) => setField('bio', e.target.value)} placeholder="Deskripsi singkat" />
            <div className="row"><span className="muted">Jenjang:</span>{LEVELS.map((l) => <label key={l} className="row"><input type="checkbox" checked={form.levels.includes(l)} onChange={() => flip('levels', l)} /> {l}</label>)}</div>
            <div className="row"><span className="muted">Metode:</span>{METHODS.map((m) => <label key={m} className="row"><input type="checkbox" checked={form.methods.includes(m)} onChange={() => flip('methods', m)} /> {m}</label>)}</div>
            <button className="btn">Simpan</button>
            {saved && <p className="muted" style={{ margin: 0 }}>{saved}</p>}
          </form>
        </Panel>
      )}
    </DashboardShell>
  )
}
