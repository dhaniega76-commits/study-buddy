import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getBuddies } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { filterBuddies } from '../lib/filterBuddies'
import FilterBar from '../components/FilterBar.jsx'
import BuddyCard from '../components/BuddyCard.jsx'
import { useServices } from '../hooks/useServices'

export default function Directory() {
  const [params] = useSearchParams()
  const [filters, setFilters] = useState({
    q: params.get('q') || '', subject: params.get('subject') || '', level: '', method: '',
    maxPrice: '', minRating: '', sort: 'rating', onlyAvailable: false,
  })
  const { data, loading } = useAsync(getBuddies)
  const services = useServices()
  const list = filterBuddies(data || [], filters, services)

  return (
    <main className="container section">
      <h2>Cari teman belajar</h2>
      <div className="directory">
        <FilterBar value={filters} onChange={setFilters} />
        <div>
          {loading && <p className="muted">Memuat…</p>}
          {!loading && !list.length && <p className="muted">Tidak ada hasil. Coba longgarkan filter.</p>}
          <div className="grid grid-3">{list.map((b) => <BuddyCard key={b.id} buddy={b} />)}</div>
        </div>
      </div>
    </main>
  )
}
