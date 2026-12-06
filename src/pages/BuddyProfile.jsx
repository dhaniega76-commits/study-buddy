import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBuddy, getSlots, getReviews, isFavorite, toggleFavorite } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../hooks/useAuth.jsx'
import { useServices } from '../hooks/useServices'
import { fmtDate } from '../lib/constants'
import { ServicePrices, Ribbon } from '../components/PriceTag.jsx'
import { initials } from '../components/BuddyCard.jsx'
import SlotCalendar from '../components/SlotCalendar.jsx'

export default function BuddyProfile() {
  const { id } = useParams()
  const { user } = useAuth()
  const services = useServices()
  const { data: buddy } = useAsync(() => getBuddy(id), [id])
  const { data: slots } = useAsync(() => getSlots(id), [id])
  const { data: reviews } = useAsync(() => getReviews(id), [id])
  const { data: fav, reload: reloadFav } = useAsync(() => (user?.role === 'student' ? isFavorite(user.id, id) : Promise.resolve(false)), [id, user?.id])
  const [slot, setSlot] = useState(null)

  if (!buddy) return <p className="container section muted">Memuat…</p>
  const toggle = async () => { await toggleFavorite(user.id, id, fav); reloadFav() }
  const offered = services.filter((s) => s.partner !== 'none' && s.active !== false && (s.id === 'accountability' ? s.options?.some((o) => (buddy.methods || []).includes(o.id)) ?? true : (buddy.methods || []).includes(s.id)))

  return (
    <main className="container section">
      <div className="profile-head">
        <div className="avatar lg">{buddy.avatar ? <img src={buddy.avatar} alt="" /> : initials(buddy.name)}</div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="row"><h1 style={{ fontSize: '2rem', margin: 0 }}>{buddy.name}</h1><span className="badge available">Terverifikasi</span></div>
          {buddy.headline && <p style={{ margin: '4px 0' }}>{buddy.headline}</p>}
          <p className="muted" style={{ margin: 0 }}>{buddy.education}</p>
          <p className="muted">★ {buddy.rating} · {buddy.sessions} sesi{buddy.experience_years ? ` · ${buddy.experience_years} th pengalaman` : ''}</p>
        </div>
        {user?.role === 'student' && <button className={`fav ${fav ? 'on' : ''}`} onClick={toggle}>{fav ? '♥ Favorit' : '♡ Simpan favorit'}</button>}
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h3>Jadwal mingguan</h3>
        <p className="muted" style={{ marginTop: 0 }}>Arahkan kursor ke slot untuk detail. Klik jam hijau untuk memilih, lalu lanjut ke booking.</p>
        <SlotCalendar slots={slots || []} onPick={setSlot} selected={slot?.id} tutor={buddy.name} />
        <div className="row" style={{ marginTop: 14 }}>
          <Link className={`btn ${slot ? '' : 'ghost'}`} to={`/booking?mentor=${id}${slot ? `&slot=${slot.id}` : ''}`}>{slot ? `Booking ${fmtDate(slot.starts_at)}` : 'Booking sesi'}</Link>
        </div>
      </div>

      <div className="split" style={{ marginTop: 18, gap: 18 }}>
        <div className="grid" style={{ alignContent: 'start' }}>
          <div className="card">
            <h3>Tentang</h3>
            <p>{buddy.bio}</p>
            <div className="row">{buddy.subjects.map((s) => <span key={s} className="chip">{s}</span>)}</div>
            <dl className="facts">
              <div><dt>Jenjang</dt><dd>{buddy.levels.join(', ')}</dd></div>
              {buddy.languages?.length > 0 && <div><dt>Bahasa</dt><dd>{buddy.languages.join(', ')}</dd></div>}
              {buddy.teaching_style && <div><dt>Gaya mengajar</dt><dd>{buddy.teaching_style}</dd></div>}
              {buddy.achievements && <div><dt>Prestasi</dt><dd>{buddy.achievements}</dd></div>}
            </dl>
          </div>
          <div className="card">
            <h3>Layanan & harga</h3>
            {offered.map((s) => (
              <div className="svc-row" key={s.id}><div><b>{s.name}</b><small className="muted" style={{ display: 'block' }}>{s.id === 'online' ? 'Paket 4 sesi & 8 sesi tersedia' : s.id === 'offline' ? 'Tempat disepakati bersama' : 'Pendampingan target personal, online atau offline'}</small></div>
                <div style={{ textAlign: 'right' }}><Ribbon item={s} compact /><ServicePrices s={s} /></div></div>))}
          </div>
        </div>
        <div className="card" style={{ alignSelf: 'start' }}>
          <h3>Ulasan</h3>
          {!(reviews || []).length && <p className="muted">Belum ada ulasan.</p>}
          {(reviews || []).slice(0, 5).map((r) => (
            <div className="review" key={r.id}><span className="stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span><p style={{ margin: '4px 0 0' }}>{r.comment}</p></div>
          ))}
        </div>
      </div>
    </main>
  )
}
