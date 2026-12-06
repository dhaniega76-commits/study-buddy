import { useState } from 'react'
import { updateService } from '../lib/api'
import { resetServices } from '../hooks/useServices'
import { rupiah } from '../lib/constants'
import { afterDiscount } from '../lib/services'

// Formulir admin untuk satu layanan: harga, paket / opsi online-offline, diskon, aktif
export default function ServiceForm({ s, onSaved }) {
  const opt = (id) => s.options?.find((o) => o.id === id)?.price ?? s.price
  const [f, setF] = useState({ price: s.price, p4: s.packages?.[1]?.price ?? 0, p8: s.packages?.[2]?.price ?? 0, oOn: opt('online'), oOff: opt('offline'),
    pct: s.discount_percent || 0, label: s.discount_label || '', until: (s.discount_until || '').slice(0, 10), active: s.active !== false })
  const [msg, setMsg] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const num = (v) => Math.max(0, Number(v) || 0)
  const pct = Math.min(90, num(f.pct))
  const base = s.id === 'accountability' ? num(f.oOn) : num(f.price)

  async function save() {
    const patch = { price: base, active: f.active, discount_percent: pct, discount_label: f.label.trim() || null, discount_until: f.until || null }
    if (s.id === 'online') patch.packages = [{ sessions: 1, price: base }, { sessions: 4, price: num(f.p4) }, { sessions: 8, price: num(f.p8) }]
    if (s.id === 'accountability') patch.options = [{ id: 'online', label: 'Online', price: num(f.oOn) }, { id: 'offline', label: 'Offline (tatap muka)', price: num(f.oOff) }]
    try { await updateService(s.id, patch); resetServices(); setMsg('Tersimpan.'); onSaved?.() } catch (e) { setMsg(e.message) }
  }

  return (
    <div className="panel svc-form">
      <div className="panel-head"><h3>{s.name}</h3><label className="row"><input type="checkbox" checked={f.active} onChange={set('active')} /> Aktif</label></div>
      <div className="form3">
        {s.id === 'accountability' ? <>
          <label>Harga Online / sesi<input className="input" type="number" value={f.oOn} onChange={set('oOn')} /></label>
          <label>Harga Offline / sesi<input className="input" type="number" value={f.oOff} onChange={set('oOff')} /></label>
        </> : <label>Harga per {s.unit}<input className="input" type="number" value={f.price} onChange={set('price')} /></label>}
        {s.id === 'online' && <>
          <label>Paket 4 sesi<input className="input" type="number" value={f.p4} onChange={set('p4')} /></label>
          <label>Paket 8 sesi<input className="input" type="number" value={f.p8} onChange={set('p8')} /></label>
        </>}
        <label>Diskon (%)<input className="input" type="number" min="0" max="90" value={f.pct} onChange={set('pct')} /></label>
        <label>Label promo<input className="input" placeholder="mis. Promo Akhir Tahun" value={f.label} onChange={set('label')} /></label>
        <label>Berlaku sampai<input className="input" type="date" value={f.until} onChange={set('until')} /></label>
      </div>
      <div className="row spread" style={{ marginTop: 12 }}>
        <span className="muted">{pct > 0 ? `Setelah diskon: ${rupiah(afterDiscount(base, pct))} (dari ${rupiah(base)})` : 'Tanpa diskon'}</span>
        <div className="row">{msg && <span className="muted">{msg}</span>}<button className="btn sm" onClick={save}>Simpan</button></div>
      </div>
    </div>
  )
}
