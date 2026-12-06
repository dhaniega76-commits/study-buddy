import { rupiah } from '../lib/constants'
import { afterDiscount, discountOf, daysLeft, MODE_LABEL } from '../lib/services'

// Harga dengan harga coret bila ada diskon
export default function PriceTag({ price, pct = 0, unit }) {
  return (
    <span className="ptag">
      {pct > 0 && <s>{rupiah(price)}</s>}
      <b>{rupiah(afterDiscount(price, pct))}</b>
      {unit && <span className="muted">/{unit}</span>}
    </span>
  )
}

// Pita diskon: "-15% · Promo Akhir Tahun · 12 hari lagi"
export function Ribbon({ item, compact = false }) {
  const pct = discountOf(item)
  if (!pct) return null
  const d = daysLeft(item)
  return <span className="ribbon">-{pct}%{!compact && item.discount_label ? ` · ${item.discount_label}` : ''}{!compact && d != null ? ` · ${d} hari lagi` : ''}</span>
}

// Baris harga sebuah layanan (paket / opsi online-offline ikut ditampilkan)
export function ServicePrices({ s }) {
  const pct = discountOf(s)
  if (s.id === 'online') return (
    <span className="prices"><PriceTag price={s.price} pct={pct} unit="sesi" />
      <small className="muted">Paket 4 sesi <PriceTag price={s.packages?.[1]?.price ?? 0} pct={pct} /> · Paket 8 sesi <PriceTag price={s.packages?.[2]?.price ?? 0} pct={pct} /></small></span>)
  if (s.options?.length) return (
    <span className="prices">{s.options.map((o) => <span key={o.id}><small className="muted">{MODE_LABEL[o.id] || o.label}</small> <PriceTag price={o.price} pct={pct} unit="sesi" /></span>)}</span>)
  return <span className="prices"><PriceTag price={s.price} pct={pct} unit={s.unit} /></span>
}
