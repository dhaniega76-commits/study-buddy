import { pct } from '../../lib/stats'
import { WEEK_LABELS } from '../../lib/stats'
import Icon from './Icon.jsx'
import MiniScene from './MiniScene.jsx'

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && <div className="panel-head"><h3>{title}</h3>{action}</div>}
      {children}
    </section>
  )
}

// Kartu angka dengan ikon
export function StatTile({ label, value, hint, icon = 'list' }) {
  return (
    <div className="panel tile">
      <span className="tile-ic"><Icon name={icon} size={20} /></span>
      <div className="tile-body">
        <span className="muted">{label}</span>
        <b>{value}</b>
        {hint && <small className="muted">{hint}</small>}
      </div>
    </div>
  )
}

// Salam di bagian atas dashboard, dengan pemandangan mini yang mengikuti jam
export function Greeting({ title, text, action }) {
  return (
    <section className="panel greet">
      <div className="greet-text">
        <h2>{title}</h2>
        <p className="muted">{text}</p>
        {action}
      </div>
      <MiniScene className="greet-art" />
    </section>
  )
}

// Cincin persentase (SVG) — ukurannya menyesuaikan lebar panel
export function Ring({ value, label }) {
  const r = 26, c = 2 * Math.PI * r
  return (
    <div className="ring">
      <svg viewBox="0 0 64 64" role="img" aria-label={`${label} ${value}%`}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--soft)" strokeWidth="7" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 32 32)" />
        <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ink)">{value}%</text>
      </svg>
      <span className="muted">{label}</span>
    </div>
  )
}

// Grafik batang 6 minggu. `format` mengubah angka jadi label.
export function BarChart({ values, format = (v) => v }) {
  const max = Math.max(...values, 1)
  return (
    <div className="bars">
      {values.map((v, i) => (
        <div className="bar-col" key={i}>
          <span className="bar-val">{v ? format(v) : ''}</span>
          <div className="bar-track"><div className={`bar ${v === max && v > 0 ? 'top' : ''}`} style={{ height: `${(v / max) * 100}%` }} /></div>
          <span className="muted">{WEEK_LABELS[i]}</span>
        </div>
      ))}
    </div>
  )
}

// Daftar baris ringkas: [{ id, title, sub, right }]
export function MiniList({ items = [], empty = 'Belum ada data.' }) {
  if (!items.length) return <div className="empty"><Icon name="inbox" size={26} /><span>{empty}</span></div>
  return (
    <ul className="mini">
      {items.map((it) => (
        <li key={it.id}>
          <div><b>{it.title}</b><small className="muted">{it.sub}</small></div>
          <div className="row">{it.right}</div>
        </li>
      ))}
    </ul>
  )
}

export const statusRings = (rows) => {
  const n = rows.length
  const c = (s) => rows.filter((b) => b.status === s).length
  return [
    { label: 'Selesai', value: pct(c('done'), n) },
    { label: 'Dikonfirmasi', value: pct(c('confirmed'), n) },
    { label: 'Menunggu', value: pct(c('pending'), n) },
  ]
}
