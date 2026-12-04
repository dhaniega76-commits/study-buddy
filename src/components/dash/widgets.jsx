import { pct } from '../../lib/stats'
import { WEEK_LABELS } from '../../lib/stats'

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && <div className="panel-head"><h3>{title}</h3>{action}</div>}
      {children}
    </section>
  )
}

export function StatTile({ label, value, hint }) {
  return (
    <div className="panel tile">
      <span className="muted">{label}</span>
      <b>{value}</b>
      {hint && <small className="muted">{hint}</small>}
    </div>
  )
}

// Salam di bagian atas dashboard
export function Greeting({ title, text, action }) {
  return (
    <section className="panel greet">
      <div>
        <h2>{title}</h2>
        <p className="muted">{text}</p>
        {action}
      </div>
      <svg viewBox="0 0 220 120" aria-hidden="true" className="greet-art">
        <rect x="20" y="14" width="150" height="92" rx="14" fill="var(--soft)" />
        {[0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((r) => (
          <rect key={c + '-' + r} x={34 + c * 26} y={30 + r * 24} width="18" height="14" rx="5"
            fill={(c + r) % 3 === 0 ? 'var(--accent)' : 'var(--surface)'} />
        )))}
        <circle cx="188" cy="34" r="16" fill="var(--accent)" opacity=".18" />
        <circle cx="188" cy="34" r="6" fill="var(--accent)" />
      </svg>
    </section>
  )
}

// Cincin persentase (SVG)
export function Ring({ value, label }) {
  const r = 26, c = 2 * Math.PI * r
  return (
    <div className="ring">
      <svg viewBox="0 0 64 64" width="72" height="72" role="img" aria-label={`${label} ${value}%`}>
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
          <div className="bar-track"><div className={`bar ${v === max ? 'top' : ''}`} style={{ height: `${(v / max) * 100}%` }} /></div>
          <span className="muted">{WEEK_LABELS[i]}</span>
        </div>
      ))}
    </div>
  )
}

// Daftar baris ringkas: [{ id, title, sub, right }]
export function MiniList({ items = [], empty = 'Belum ada data.' }) {
  if (!items.length) return <p className="muted">{empty}</p>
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
