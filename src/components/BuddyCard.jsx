import { Link } from 'react-router-dom'
import { rupiah } from '../lib/constants'

export const initials = (name = '?') => name.split(' ').map((w) => w[0]).slice(0, 2).join('')

export default function BuddyCard({ buddy }) {
  return (
    <Link to={`/buddy/${buddy.id}`} className="card buddy-card">
      <div className="row">
        <div className="avatar">{buddy.avatar ? <img src={buddy.avatar} alt="" /> : initials(buddy.name)}</div>
        <div>
          <h3 style={{ margin: 0 }}>{buddy.name}</h3>
          <span className="muted">★ {buddy.rating} · {buddy.sessions} sesi</span>
        </div>
      </div>
      <div className="row">{buddy.subjects.map((s) => <span className="chip" key={s}>{s}</span>)}</div>
      <div className="row spread">
        <span className="price">{rupiah(buddy.price)}<span className="muted"> /sesi</span></span>
        <span className={`badge ${buddy.available ? 'available' : 'booked'}`}>{buddy.available ? 'Tersedia' : 'Penuh'}</span>
      </div>
    </Link>
  )
}
