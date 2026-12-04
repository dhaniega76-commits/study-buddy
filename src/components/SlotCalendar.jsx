import { Fragment, useEffect, useRef, useState } from 'react'
import { pad2 } from '../lib/constants'

const ROW = 38
const range = (h) => `${pad2(h)}–${pad2(h + 1)}`
const key = (d, h) => `${d.toDateString()}-${h}`
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const LABEL = { available: 'Kosong', pending: 'Menunggu', booked: 'Terisi' }
const short = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

export const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }

// Kalender mingguan (Senin–Minggu) dengan semua jam, plus tampilan harian. Props:
//  slots    : [{id, starts_at, status}]
//  onPick   : (slot) => void     klik slot (secara bawaan hanya slot "Kosong" di masa depan)
//  pickAny  : true = semua slot boleh diklik (dipakai pengelola jadwal)
//  onEmpty  : (iso) => void      klik kotak kosong (mode membuka jadwal)
//  selected : id slot terpilih
//  days     : jumlah hari (default 7)   startToday : mulai dari hari ini, bukan Senin
//  hourFrom / hourTo : rentang jam yang ditampilkan (default 0–24)
//  showNav  : tombol Hari/Minggu & panah   maxHeight : tinggi area gulir
export default function SlotCalendar({ slots = [], onPick, pickAny = false, onEmpty, selected, days: N = 7, startToday = false,
  hourFrom = 0, hourTo = 24, showNav = true, maxHeight = 520 }) {
  const [view, setView] = useState('minggu')
  const [week, setWeek] = useState(0)
  const [dayShift, setDayShift] = useState(0)
  const ref = useRef(null)
  const now = new Date()
  const today = new Date(now); today.setHours(0, 0, 0, 0)
  const map = Object.fromEntries(slots.map((s) => { const d = new Date(s.starts_at); return [key(d, d.getHours()), s] }))
  const base = startToday ? today : mondayOf(today)
  const dates = view === 'hari' ? [addDays(today, dayShift)] : Array.from({ length: N }, (_, i) => addDays(base, week * 7 + i))
  const hours = Array.from({ length: hourTo - hourFrom }, (_, i) => hourFrom + i)

  useEffect(() => { // gulir otomatis ke jam 07.00
    if (ref.current && hours.length > 12) ref.current.scrollTop = Math.max(0, (7 - hourFrom) * ROW - 4)
  }, [view, week, dayShift]) // eslint-disable-line

  const cell = (d, h) => {
    const s = map[key(d, h)]
    const start = new Date(d); start.setHours(h, 0, 0, 0)
    const past = start < now
    const text = view === 'hari' ? range(h) : s ? LABEL[s.status] : ''
    if (!s) {
      return onEmpty && !past
        ? <button className="wk-cell open" onClick={() => onEmpty(start.toISOString())} aria-label={`Buka ${range(h)}`}>{text}</button>
        : <span className={`wk-cell empty ${past ? 'past' : ''}`}>{text}</span>
    }
    const clickable = onPick && (pickAny || (s.status === 'available' && !past))
    return (
      <button className={`wk-cell ${s.status} ${selected === s.id ? 'selected' : ''} ${past ? 'past' : ''}`}
        disabled={!clickable} onClick={() => onPick(s)} title={`${range(h)} · ${LABEL[s.status]}`}>{text}</button>
    )
  }

  const first = dates[0], last = dates[dates.length - 1]
  const prevDisabled = view === 'hari' ? dayShift <= 0 : week <= 0
  const go = (dir) => (view === 'hari' ? setDayShift(Math.max(0, dayShift + dir)) : setWeek(Math.max(0, week + dir)))

  return (
    <div className="cal">
      <div className="row spread cal-bar">
        <div className="legend">
          <span className="badge available">Kosong</span><span className="badge pending">Menunggu</span><span className="badge booked">Terisi</span>
        </div>
        {showNav && (
          <div className="row">
            <span className="muted cal-range">{view === 'hari' ? first.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) : `${short(first)} – ${short(last)} ${last.getFullYear()}`}</span>
            <div className="seg" role="group" aria-label="Tampilan kalender">
              <button className={view === 'hari' ? 'on' : ''} onClick={() => setView('hari')}>Harian</button>
              <button className={view === 'minggu' ? 'on' : ''} onClick={() => setView('minggu')}>Mingguan</button>
            </div>
            <button className="btn sm ghost" disabled={prevDisabled} onClick={() => go(-1)} aria-label="Sebelumnya">‹</button>
            <button className="btn sm ghost" onClick={() => { setWeek(0); setDayShift(0) }}>Hari ini</button>
            <button className="btn sm ghost" onClick={() => go(1)} aria-label="Berikutnya">›</button>
          </div>
        )}
      </div>

      {view === 'hari' ? (
        <div className="slots-day wk" ref={ref} style={{ maxHeight }}>
          {hours.map((h) => <div key={h} className="wk-slot day-view">{cell(dates[0], h)}</div>)}
        </div>
      ) : (
        <div className="wk" ref={ref} style={{ maxHeight }}>
          <div className="wk-grid" style={{ gridTemplateColumns: `92px repeat(${dates.length}, minmax(76px, 1fr))` }}>
            <div className="wk-corner" />
            {dates.map((d) => (
              <div key={d.toDateString()} className={`wk-day ${d.getTime() === today.getTime() ? 'today' : ''}`}>
                <b>{d.toLocaleDateString('id-ID', { weekday: 'short' })}</b><span>{short(d)}</span>
              </div>
            ))}
            {hours.map((h) => (
              <Fragment key={h}>
                <div className="wk-time">{range(h)}</div>
                {dates.map((d) => <div key={d.toDateString() + h} className="wk-slot">{cell(d, h)}</div>)}
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
