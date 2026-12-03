import { SUBJECTS, LEVELS, METHODS, SORTS } from '../lib/constants'

// Semua filter direktori. `value` = objek filter, `onChange` menerima objek baru.
export default function FilterBar({ value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const opt = (arr) => arr.map((x) => <option key={x}>{x}</option>)
  return (
    <aside className="card filters">
      <input className="input" placeholder="Cari nama…" value={value.q} onChange={set('q')} />
      <select className="input" value={value.subject} onChange={set('subject')}><option value="">Semua mata pelajaran</option>{opt(SUBJECTS)}</select>
      <select className="input" value={value.level} onChange={set('level')}><option value="">Semua jenjang</option>{opt(LEVELS)}</select>
      <select className="input" value={value.method} onChange={set('method')}><option value="">Online / offline</option>{opt(METHODS)}</select>
      <select className="input" value={value.maxPrice} onChange={set('maxPrice')}>
        <option value="">Harga berapa saja</option><option value="50000">Maks Rp50.000</option><option value="75000">Maks Rp75.000</option><option value="100000">Maks Rp100.000</option>
      </select>
      <select className="input" value={value.minRating} onChange={set('minRating')}>
        <option value="">Rating berapa saja</option><option value="4">4.0+</option><option value="4.5">4.5+</option><option value="4.8">4.8+</option>
      </select>
      <select className="input" value={value.sort} onChange={set('sort')}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <label className="row"><input type="checkbox" checked={value.onlyAvailable} onChange={set('onlyAvailable')} /> Hanya yang tersedia</label>
    </aside>
  )
}
