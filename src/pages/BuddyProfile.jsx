import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBuddy, getSlots, getReviews, isFavorite, toggleFavorite } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../hooks/useAuth.jsx'
import { rupiah, fmtDate } from '../lib/constants'
import { initials } from '../components/BuddyCard.jsx'
import SlotCalendar from '../components/SlotCalendar.jsx'

export default function BuddyProfile() {
  const { id } = useParams()
  const { user } = useAuth()
  const { data: buddy } = useAsync(() => getBuddy(id), [id])
  const { data: slots } = useAsync(() => getSlots(id), [id])
  const { data: reviews } = useAsync(() => getReviews(id), [id])
  const { data: fav, reload: reloadFav } = useAsync(() => (user?.role === 'student' ? isFavorite(user.id, id) : Promise.resolve(false)), [id, user?.id])
  const [slot, setSlot] = useState(null)

  if (!buddy) return <p className="container section muted">Memuat…</p>
  const toggle = async () => { await toggleFavorite(user.id, id, fav); reloadFav() }

  return (
    <main className="container section">
      <div className="profile-head">
        <div className="avatar lg">{buddy.avatar ? <img src={buddy.avatar} alt="" /> : initials(buddy.name)}</div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 style={{ fontSize: '2rem' }}>{buddy.name}</h1>
          <p className="muted" style={{ margin: 0 }}>{buddy.education}</p>
          <p className="muted">★ {buddy.rating} · {buddy.sessions} sesi · <b className="price">{rupiah(buddy.price)}</b>/sesi · {buddy.methods.join(' & ')}</p>
        </div>
        {user?.role === 'student' && <button className={`fav ${fav ? 'on' : ''}`} onClick={toggle}>{fav ? '♥ Favorit' : '♡ Simpan favorit'}</button>}
      </div>

      <div className="profile-cols" style={{ marginTop: 24 }}>
        <div className="card">
          <h3>Jadwal mingguan</h3>
          <p className="muted" style={{ marginTop: 0 }}>Klik jam hijau untuk memilih, lalu lanjut ke booking.</p>
          <SlotCalendar slots={slots || []} onPick={setSlot} selected={slot?.id} />
          <div className="row" style={{ marginTop: 14 }}>
            <Link className={`btn ${slot ? '' : 'ghost'}`} to={`/booking?mentor=${id}${slot ? `&slot=${slot.id}` : ''}`}>{slot ? `Booking ${fmtDate(slot.starts_at)}` : 'Booking sesi'}</Link>
          </div>
        </div>
        <div className="grid" style={{ alignContent: 'start' }}>
          <div className="card">
            <h3>Tentang</h3>
            <p>{buddy.bio}</p>
            <div className="row">{buddy.subjects.map((s) => <span key={s} className="chip">{s}</span>)}</div>
            <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>Jenjang: {buddy.levels.join(', ')}</p>
          </div>
          <div className="card">
            <h3>Ulasan</h3>
            {!(reviews || []).length && <p className="muted">Belum ada ulasan.</p>}
            {(reviews || []).slice(0, 4).map((r) => (
              <div className="review" key={r.id}><span className="stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span><p style={{ margin: '4px 0 0' }}>{r.comment}</p></div>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
