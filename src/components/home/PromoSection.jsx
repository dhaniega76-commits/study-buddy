import { Link } from 'react-router-dom'
import { getProducts } from '../../lib/api'
import { useAsync } from '../../hooks/useAsync'
import { useServices } from '../../hooks/useServices'
import { discountOf, daysLeft } from '../../lib/services'
import PriceTag, { ServicePrices } from '../PriceTag.jsx'

// Promo aktif (diatur admin): layanan & produk yang sedang diskon
export default function PromoSection() {
  const services = useServices()
  const { data: products } = useAsync(getProducts)
  const promos = [
    ...services.filter((s) => s.active !== false && discountOf(s)).map((s) => ({ key: s.id, item: s, title: s.name, desc: s.desc, to: s.id === 'digital' ? '/produk' : `/booking?layanan=${s.id}`, price: <ServicePrices s={s} /> })),
    ...(products || []).filter((p) => discountOf(p)).map((p) => ({ key: p.id, item: p, title: p.name, desc: p.description, to: '/produk', price: <PriceTag price={p.price} pct={discountOf(p)} /> })),
  ]
  if (!promos.length) return null
  return (
    <section className="container section">
      <h2>Promo spesial</h2>
      <div className="grid promos">
        {promos.map(({ key, item, title, desc, to, price }) => {
          const d = daysLeft(item)
          return (
            <Link key={key} to={to} className="promo">
              <span className="promo-pct">-{discountOf(item)}%</span>
              <div>
                {item.discount_label && <small className="promo-label">{item.discount_label}</small>}
                <h3>{title}</h3>
                <p className="muted">{desc}</p>
                {price}
                {d != null && <small className="promo-left">{d === 0 ? 'Berakhir hari ini' : `${d} hari lagi`}</small>}
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
