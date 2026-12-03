import { useState } from 'react'

const HOURS = [8, 10, 13, 15, 17, 19]
const key = (d, h) => `${d.toDateString()}-${h}`

// Kalender mingguan. Props:
//  slots    : [{id, starts_at, status}]
//  onPick   : (slot) => void   (opsional — mode pesan)
//  onEmpty  : (isoDate) => void (opsional — mode Study Buddy: klik kotak kosong untuk membuka jadwal)
//  selected : id slot terpilih
//  days     : jumlah hari yang ditampilkan (default 7)
//  showNav  : tampilkan tombol pindah minggu (default true)
export default function SlotCalendar({ slots = [], onPick, onEmpty, selected, days: DAYS = 7, showNav = true }) {
  const [offset, setOffset] = useState(0)
  const map = Object.fromEntries(slots.map((s) => { const d = new Date(s.starts_at); return [key(d, d.getHours()), s] }))
  const dates = Array.from({ length: DAYS }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + offset * DAYS + i); return d })

  return (
    <div>
      <div className="row spread" style={{ marginBottom: 10 }}>
        <div className="legend">
          <span className="badge available">Kosong</span><span className="badge pending">Menunggu</span><span className="badge booked">Terisi</span>
        </div>
        {showNav && <div className="row">
          <button className="btn sm ghost" disabled={offset === 0} onClick={() => setOffset(offset - 1)}>‹ Minggu lalu</button>
          <button className="btn sm ghost" onClick={() => setOffset(offset + 1)}>Minggu depan ›</button>
        </div>}
      </div>
      <div className="slots" style={{ gridTemplateColumns: `repeat(${DAYS}, minmax(68px, 1fr))` }}>
        {dates.map((d) => (
          <div key={d.toDateString()}>
            <h4>{d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}</h4>
            {HOURS.map((h) => {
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
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
