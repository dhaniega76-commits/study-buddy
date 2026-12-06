import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import SlotCalendar from '../SlotCalendar.jsx'
import { makeDemoSlots } from '../../data/demo'

// Hero di atas pemandangan (bukit, sawah, rumah, matahari mengikuti jam), lalu pratinjau jadwal
export default function Hero() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const slots = useMemo(() => makeDemoSlots('hero'), [])
  return (
    <>
      <section className="container hero-sky">
        <div className="hero-copy">
          <h1>Belajar bareng teman yang <span className="mark">paham</span>.</h1>
          <p>Pilih Study Buddy, lihat jadwal kosong, lalu booking dalam hitungan menit.</p>
          <form className="search-bar" onSubmit={(e) => { e.preventDefault(); nav(`/cari?q=${encodeURIComponent(q)}`) }}>
            <input placeholder="Mata pelajaran atau mata kuliah" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn">Cari Teman Belajar</button>
          </form>
        </div>
      </section>
      <section className="container hero-cal">
        <div>
          <h2>Jadwal yang transparan</h2>
          <p className="muted">Arahkan kursor ke jam yang terisi untuk melihat mapel, jenis layanan, dan tutornya. Jam hijau masih kosong dan siap dipesan.</p>
          <div className="row"><Link className="btn" to="/cari">Lihat semua Study Buddy</Link><Link className="btn ghost" to="/booking">Booking layanan</Link></div>
        </div>
        <div className="card hero-panel"><SlotCalendar slots={slots} days={5} startToday hourFrom={9} hourTo={17} showNav={false} compact /></div>
      </section>
    </>
  )
}
