import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getProducts, orderProduct } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../hooks/useAuth.jsx'
import { discountOf } from '../lib/services'
import PriceTag, { Ribbon } from '../components/PriceTag.jsx'

const COVERS = ['M3 5h18v14H3z M3 10h18 M9 5v14', 'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3', 'M3 17l5-6 4 4 6-9 3 4 M3 21h18']

// Toko produk digital: template jadwal belajar, planner, tracker produktivitas
export default function ProductStore() {
  const { user } = useAuth()
  const nav = useNavigate()
  const { data: products } = useAsync(getProducts)
  const [msg, setMsg] = useState('')

  async function buy(p) {
    if (!user) { sessionStorage.setItem('sb-return', '/produk'); return nav('/masuk/student') }
    if (user.role !== 'student') return setMsg('Masuk sebagai Student untuk membeli.')
    try { await orderProduct(user.id, p); setMsg(`Pesanan "${p.name}" dibuat. Admin akan mengonfirmasi pembayaran, lalu tombol Unduh muncul di dashboard (tab Produk saya).`) }
    catch (e) { setMsg(e.message) }
  }

  return (
    <main className="container section">
      <h2>Produk digital</h2>
      <p className="muted">Template jadwal belajar, planner, dan tracker produktivitas. Sekali beli, bisa dipakai berulang.</p>
      {msg && <div className="card" style={{ marginBottom: 16 }}><p style={{ margin: 0 }}>{msg} {user && <Link to="/student" style={{ color: 'var(--accent)' }}>Buka dashboard</Link>}</p></div>}
      <div className="grid grid-3">
        {(products || []).map((p, i) => (
          <div className="card product" key={p.id}>
            <div className="cover"><span style={{ position: 'absolute', top: 10, left: 10 }}><Ribbon item={p} /></span><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={COVERS[i % 3]} /></svg></div>
            <h3 style={{ margin: 0 }}>{p.name}</h3>
            <p className="muted" style={{ margin: 0, flex: 1 }}>{p.description}</p>
            <div className="row spread"><PriceTag price={p.price} pct={discountOf(p)} /><button className="btn sm" onClick={() => buy(p)}>Beli</button></div>
          </div>
        ))}
        {products && !products.length && <p className="muted">Belum ada produk.</p>}
      </div>
    </main>
  )
}
