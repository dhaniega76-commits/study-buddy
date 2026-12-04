import { Fragment, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pad2 } from '../lib/constants'
import { SERVICE_NAME } from '../lib/services'

const ROW = 40
const range = (h) => `${pad2(h)}–${pad2(h + 1)}`
const key = (d, h) => `${d.toDateString()}-${h}`
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const LABEL = { available: 'Kosong', pending: 'Menunggu', booked: 'Terisi', mine: 'Sesi saya' }
const short = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

export const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }

// Kalender mingguan (Senin–Minggu) dengan semua jam + tampilan harian. Arahkan kursor ke slot untuk melihat detail.
// Props:
//  slots    : [{id, starts_at, status, subject?, service?, tutor?, students?, location?, peer?}]
//             status: available | pending | booked | mine
//  onPick   : (slot) => void   klik slot (bawaan: hanya slot "Kosong" di masa depan)     pickAny : semua slot boleh diklik
//  onEmpty  : (iso) => void    klik kotak kosong (mode membuka jadwal)                   selected : id slot terpilih
//  tutor    : nama tutor untuk tooltip slot terisi                                       legend : status yang ditampilkan di legenda
//  days / startToday / hourFrom / hourTo / showNav / maxHeight / compact (versi ringkas untuk beranda)
export default function SlotCalendar({ slots = [], onPick, pickAny = false, onEmpty, selected, tutor, legend = ['available', 'pending', 'booked'],
  days: N = 7, startToday = false, hourFrom = 0, hourTo = 24, showNav = true, maxHeight = 520, compact = false }) {
  const [view, setView] = useState('minggu')
  const [week, setWeek] = useState(0)
  const [dayShift, setDayShift] = useState(0)
  const [tip, setTip] = useState(null)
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

  const showTip = (e, slot, h, past) => {
    const r = e.currentTarget.getBoundingClientRect()
    setTip({ x: Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130), top: r.top, bottom: r.bottom, slot, h, past })
  }
  const tipProps = (slot, h, past) => ({
    onMouseEnter: (e) => showTip(e, slot, h, past), onMouseLeave: () => setTip(null), onFocus: (e) => showTip(e, slot, h, past), onBlur: () => setTip(null),
  })

  const cell = (d, h) => {
    const s = map[key(d, h)]
    const start = new Date(d); start.setHours(h, 0, 0, 0)
    const past = start < now
    if (!s) {
      return onEmpty && !past
        ? <button className="wk-cell open" onClick={() => onEmpty(start.toISOString())} aria-label={`Buka ${range(h)}`}>{view === 'hari' ? range(h) : ''}</button>
        : <span className={`wk-cell empty ${past ? 'past' : ''}`}>{view === 'hari' ? range(h) : ''}</span>
    }
    const clickable = onPick && (pickAny || (s.status === 'available' && !past))
    const text = view === 'hari' ? `${range(h)} · ${s.subject || LABEL[s.status]}` : s.subject || LABEL[s.status]
    return (
      <button className={`wk-cell ${s.status} ${selected === s.id ? 'selected' : ''} ${past ? 'past' : ''}`}
        aria-disabled={!clickable} onClick={() => clickable && onPick(s)} {...tipProps(s, h, past)}>{text}</button>
    )
  }

  const first = dates[0], last = dates[dates.length - 1]
  const prevDisabled = view === 'hari' ? dayShift <= 0 : week <= 0
  const go = (dir) => (view === 'hari' ? setDayShift(Math.max(0, dayShift + dir)) : setWeek(Math.max(0, week + dir)))
  const t = tip?.slot

  return (
    <div className={`cal ${compact ? 'compact' : ''}`}>
      <div className="row spread cal-bar">
        <div className="legend">{legend.map((k) => <span key={k} className={`lgd ${k}`}>{LABEL[k]}</span>)}</div>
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
        <div className="slots-day wk" ref={ref} style={{ maxHeight: compact ? undefined : maxHeight }}>
          {hours.map((h) => <div key={h} className="wk-slot day-view">{cell(dates[0], h)}</div>)}
        </div>
      ) : (
        <div className="wk" ref={ref} style={{ maxHeight: compact ? undefined : maxHeight }}>
          <div className="wk-grid" style={{ gridTemplateColumns: `${compact ? 52 : 88}px repeat(${dates.length}, minmax(${compact ? 58 : 84}px, 1fr))` }}>
            <div className="wk-corner" />
            {dates.map((d) => (
              <div key={d.toDateString()} className={`wk-day ${d.getTime() === today.getTime() ? 'today' : ''}`}>
                <b>{d.toLocaleDateString('id-ID', { weekday: 'short' })}</b><span>{short(d)}</span>
              </div>
            ))}
            {hours.map((h) => (
              <Fragment key={h}>
                <div className="wk-time">{compact ? pad2(h) : range(h)}</div>
                {dates.map((d) => <div key={d.toDateString() + h} className="wk-slot">{cell(d, h)}</div>)}
              </Fragment>
            ))}
          </div>
        </div>
      )}

      {tip && createPortal(
        <div className="tip" role="tooltip" style={{ left: tip.x, top: tip.top > 170 ? tip.top - 8 : tip.bottom + 8, transform: tip.top > 170 ? 'translate(-50%, -100%)' : 'translateX(-50%)' }}>
          <b>{range(tip.h)} · {LABEL[t.status]}{tip.past ? ' (lewat)' : ''}</b>
          {t.subject && <p><span>Mapel</span>{t.subject}</p>}
          {t.service && <p><span>Jenis</span>{SERVICE_NAME[t.service] || t.service}</p>}
          {t.peer ? <p><span>Tutor</span>Belajar bersama (tanpa tutor)</p> : (t.tutor || (tutor && t.subject)) && <p><span>Tutor</span>{t.tutor || tutor}</p>}
          {t.students?.length > 0 && <p><span>Student</span>{t.students.join(', ')}</p>}
          {t.location && <p><span>Tempat</span>{t.location}</p>}
          {!t.subject && t.status === 'available' && <p className="muted">Jam kosong, bisa dipesan.</p>}
          {!t.subject && t.status !== 'available' && <p className="muted">Slot sudah dipesan.</p>}
        </div>, document.body)}
    </div>
  )
}
