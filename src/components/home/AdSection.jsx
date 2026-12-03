import { getAds } from '../../lib/api'
import { useAsync } from '../../hooks/useAsync'

// Iklan dikelola admin lewat tabel `ads` di Supabase
export default function AdSection() {
  const { data } = useAsync(getAds)
  if (!data?.length) return null
  return (
    <section className="container section">
      {data.map((ad) => (
        <div className="card ad" key={ad.id}>
          <div><h3>{ad.title}</h3><p className="muted" style={{ margin: 0 }}>{ad.body}</p></div>
          <span className="chip">Iklan</span>
        </div>
      ))}
    </section>
  )
}
