import { getBuddies } from '../../lib/api'
import { useAsync } from '../../hooks/useAsync'
import BuddyCard from '../BuddyCard.jsx'

export default function FeaturedBuddies() {
  const { data } = useAsync(getBuddies)
  const top = [...(data || [])].sort((a, b) => b.rating - a.rating).slice(0, 3)
  return (
    <section className="container section">
      <h2>Study Buddy unggulan</h2>
      <div className="grid cols-3">{top.map((b) => <BuddyCard key={b.id} buddy={b} />)}</div>
    </section>
  )
}
