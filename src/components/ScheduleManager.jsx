import { useState } from 'react'
import { getSlots, addSlots, removeSlot, setSlotStatus } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { fmtDate } from '../lib/constants'
import { SERVICE_NAME } from '../lib/services'
import SlotCalendar, { mondayOf } from './SlotCalendar.jsx'
import StatusBadge from './StatusBadge.jsx'

const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const hoursOpt = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

// Pengelola jadwal kosong untuk satu Study Buddy (dipakai Study Buddy dan Admin).
// - Klik kotak kosong = buka 1 jam.  - Klik slot = lihat/ubah.  - "Buka cepat" = buka banyak jam sekaligus.
export default function ScheduleManager({ buddyId, tutor, isAdmin = false }) {
  const { data: slots, reload } = useAsync(() => getSlots(buddyId, { withStudents: true }), [buddyId])
  const [selId, setSelId] = useState(null)
  const [days, setDays] = useState([0, 1, 2, 3, 4])
  const [from, setFrom] = useState(9)
  const [to, setTo] = useState(17)
  const [weeks, setWeeks] = useState(1)
  const [msg, setMsg] = useState('')
  const sel = (slots || []).find((s) => s.id === selId)
  const toggleDay = (i) => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])

  async function openRange() {
    if (from >= to || !days.length) return setMsg('Pilih minimal satu hari dan jam mulai yang lebih awal dari jam selesai.')
    const mon = mondayOf(new Date()), list = []
    for (let w = 0; w < weeks; w++) for (const d of days) for (let h = from; h < to; h++) {
      const t = new Date(mon); t.setDate(t.getDate() + w * 7 + d); t.setHours(h, 0, 0, 0)
      if (t > new Date()) list.push(t.toISOString())
    }
    if (!list.length) return setMsg('Semua jam di rentang itu sudah lewat.')
    try { await addSlots(buddyId, list); setMsg(`${list.length} jam dibuka (yang sudah ada dilewati).`); reload() } catch (e) { setMsg(e.message) }
  }
  const act = async (fn) => { try { await fn(); setSelId(null); reload() } catch (e) { setMsg(e.message) } }

  return (
    <div className="stack">
      <div className="panel">
        <div className="panel-head"><h3>Kalender jadwal</h3></div>
        <p className="muted" style={{ marginTop: 0 }}>Klik kotak kosong (muncul tanda +) untuk membuka satu jam. Arahkan kursor ke slot terisi untuk melihat mapel, jenis layanan, dan nama student.</p>
        <SlotCalendar slots={slots || []} pickAny tutor={tutor} selected={selId} onPick={(s) => setSelId(s.id)}
          onEmpty={(iso) => act(() => addSlots(buddyId, [iso]))} />
      </div>
      <div className="split">
        <div className="panel">
          <div className="panel-head"><h3>Buka jadwal cepat</h3></div>
          <div className="row" style={{ marginBottom: 12 }}>
            {DAYS.map((d, i) => <button key={d} className={`pick sm ${days.includes(i) ? 'on' : ''}`} onClick={() => toggleDay(i)}>{d}</button>)}
          </div>
          <div className="row" style={{ marginBottom: 12 }}>
            <select className="input" style={{ width: 'auto' }} value={from} onChange={(e) => setFrom(+e.target.value)}>{hoursOpt(0, 23).map((h) => <option key={h} value={h}>Mulai {String(h).padStart(2, '0')}.00</option>)}</select>
            <select className="input" style={{ width: 'auto' }} value={to} onChange={(e) => setTo(+e.target.value)}>{hoursOpt(1, 24).map((h) => <option key={h} value={h}>Selesai {String(h).padStart(2, '0')}.00</option>)}</select>
            <select className="input" style={{ width: 'auto' }} value={weeks} onChange={(e) => setWeeks(+e.target.value)}>{[1, 2, 4, 8].map((w) => <option key={w} value={w}>{w} minggu</option>)}</select>
          </div>
          <button className="btn" onClick={openRange}>Buka jadwal</button>
          {msg && <p className="muted" style={{ margin: '10px 0 0' }}>{msg}</p>}
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Slot terpilih</h3></div>
          {!sel ? <p className="muted">Belum ada slot dipilih.</p> : (
            <div className="grid">
              <div className="row"><b>{fmtDate(sel.starts_at)}</b><StatusBadge status={sel.status} /></div>
              {sel.subject && <p className="muted" style={{ margin: 0 }}>{sel.subject} · {SERVICE_NAME[sel.service] || sel.service}{sel.students?.length ? ` · ${sel.students.join(', ')}` : ''}</p>}
              {sel.status === 'available' && <div className="row">
                <button className="btn sm danger" onClick={() => act(() => removeSlot(sel.id))}>Tutup jam ini</button>
                <button className="btn sm ghost" onClick={() => act(() => setSlotStatus(sel.id, 'booked'))}>Tandai terisi</button></div>}
              {sel.status === 'booked' && (isAdmin
                ? <button className="btn sm" onClick={() => act(() => setSlotStatus(sel.id, 'available'))}>Buka kembali</button>
                : <p className="muted" style={{ margin: 0 }}>Jam ini sudah dikonfirmasi untuk seorang Student.</p>)}
              {sel.status === 'pending' && <p className="muted" style={{ margin: 0 }}>Menunggu jawabanmu di tab Permintaan baru.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
