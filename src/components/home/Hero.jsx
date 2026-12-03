import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import SlotCalendar from '../SlotCalendar.jsx'
import { makeDemoSlots } from '../../data/demo'

// Hero: slogan + pencarian + pratinjau kalender (elemen khas Study Buddy)
export default function Hero() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  return (
    <section className="container hero">
      <div>
        <h1>Belajar bareng teman yang <span className="mark">paham</span>.</h1>
        <p className="muted">Pilih Study Buddy, lihat jadwal kosongnya, lalu booking sesi online atau offline dalam hitungan menit.</p>
        <form className="search-bar" onSubmit={(e) => { e.preventDefault(); nav(`/cari?q=${encodeURIComponent(q)}`) }}>
          <input placeholder="Mata pelajaran atau mata kuliah" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn">Cari Teman Belajar</button>
        </form>
      </div>
      <div className="card hero-panel" aria-label="Contoh jadwal">
        <SlotCalendar slots={makeDemoSlots()} days={5} showNav={false} />
      </div>
    </section>
  )
}
