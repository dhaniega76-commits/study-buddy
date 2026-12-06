import { useState } from 'react'
import { updateProduct, setProductFile } from '../lib/api'
import { rupiah } from '../lib/constants'
import { afterDiscount } from '../lib/services'

// Satu baris produk digital di admin: harga, diskon, tautan file, tampil/sembunyi
export default function ProductRow({ p, onSaved }) {
  const [f, setF] = useState({ price: p.price, pct: p.discount_percent || 0, label: p.discount_label || '', until: (p.discount_until || '').slice(0, 10), file: p.file_url || '', active: p.active })
  const [msg, setMsg] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  async function save() {
    try {
      await updateProduct(p.id, { price: Number(f.price) || 0, active: f.active, discount_percent: Math.min(90, Number(f.pct) || 0), discount_label: f.label.trim() || null, discount_until: f.until || null })
      if (f.file !== (p.file_url || '')) await setProductFile(p.id, f.file)
      setMsg('Tersimpan.'); onSaved?.()
    } catch (e) { setMsg(e.message) }
  }
  const pct = Math.min(90, Number(f.pct) || 0)
  return (
    <div className="panel svc-form">
      <div className="panel-head"><h3>{p.name}</h3><label className="row"><input type="checkbox" checked={f.active} onChange={set('active')} /> Tampil</label></div>
      <div className="form3">
        <label>Harga<input className="input" type="number" value={f.price} onChange={set('price')} /></label>
        <label>Diskon (%)<input className="input" type="number" min="0" max="90" value={f.pct} onChange={set('pct')} /></label>
        <label>Berlaku sampai<input className="input" type="date" value={f.until} onChange={set('until')} /></label>
        <label>Label promo<input className="input" value={f.label} onChange={set('label')} placeholder="mis. Flash sale" /></label>
        <label style={{ gridColumn: 'span 2' }}>Tautan file (dibuka setelah dibayar)<input className="input" value={f.file} onChange={set('file')} placeholder="https://drive.google.com/…" /></label>
      </div>
      <div className="row spread" style={{ marginTop: 12 }}>
        <span className="muted">{pct > 0 ? `Setelah diskon: ${rupiah(afterDiscount(Number(f.price) || 0, pct))}` : 'Tanpa diskon'}</span>
        <div className="row">{msg && <span className="muted">{msg}</span>}<button className="btn sm" onClick={save}>Simpan</button></div>
      </div>
    </div>
  )
}
