import { useState } from 'react'

const HOURS = [8, 10, 13, 15, 17, 19]
const key = (d, h) => `${d.toDateString()}-${h}`

// Kalender slot dengan tampilan Mingguan & Harian. Props:
//  slots    : [{id, starts_at, status}]
//  onPick   : (slot) => void    (opsional — mode pesan)
//  onEmpty  : (isoDate) => void (opsional — mode Study Buddy: klik kotak kosong untuk membuka jadwal)
//  selected : id slot terpilih
//  days     : jumlah hari pada tampilan mingguan (default 7)
//  showNav  : tampilkan tombol Hari/Minggu & panah (default true)
export default function SlotCalendar({ slots = [], onPick, onEmpty, selected, days: DAYS = 7, showNav = true }) {
  const [view, setView] = useState('minggu')
  const [shift, setShift] = useState(0) // geser dalam hari dari hari ini
  const step = view === 'hari' ? 1 : DAYS
  const map = Object.fromEntries(slots.map((s) => { const d = new Date(s.starts_at); return [key(d, d.getHours()), s] }))
  const count = view === 'hari' ? 1 : DAYS
  const dates = Array.from({ length: count }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + shift + i); return d })

  const cell = (d, h) => {
    const s = map[key(d, h)]
    const label = String(h).padStart(2, '0') + '.00'
    if (!s) {
      const iso = new Date(new Date(d).setHours(h, 0, 0, 0)).toISOString()
      return onEmpty
        ? <button key={h} className="slot" onClick={() => onEmpty(iso)}>{label}</button>
        : <span key={h} className="slot empty">{label}</span>
    }
    return (
      <button key={h} className={`slot ${s.status} ${selected === s.id ? 'selected' : ''}`}
        disabled={s.status !== 'available' || !onPick} onClick={() => onPick?.(s)}>{label}</button>
    )
  }

  return (
    <div>
      <div className="row spread" style={{ marginBottom: 10 }}>
        <div className="legend">
          <span className="badge available">Kosong</span><span className="badge pending">Menunggu</span><span className="badge booked">Terisi</span>
        </div>
        {showNav && (
          <div className="row">
            <div className="seg" role="group" aria-label="Tampilan kalender">
              <button className={view === 'hari' ? 'on' : ''} onClick={() => setView('hari')}>Harian</button>
              <button className={view === 'minggu' ? 'on' : ''} onClick={() => setView('minggu')}>Mingguan</button>
            </div>
            <button className="btn sm ghost" disabled={shift <= 0} onClick={() => setShift(Math.max(0, shift - step))} aria-label="Sebelumnya">‹</button>
            <button className="btn sm ghost" onClick={() => setShift(shift + step)} aria-label="Berikutnya">›</button>
          </div>
        )}
      </div>

      {view === 'hari' ? (
        <div>
          <h4 className="slot-day">{dates[0].toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>
          <div className="slots-day">{HOURS.map((h) => cell(dates[0], h))}</div>
        </div>
      ) : (
        <div className="slots" style={{ gridTemplateColumns: `repeat(${DAYS}, minmax(68px, 1fr))` }}>
          {dates.map((d) => (
            <div key={d.toDateString()}>
              <h4>{d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}</h4>
              {HOURS.map((h) => cell(d, h))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
