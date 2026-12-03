import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getBuddy, getSlots, createBooking } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../hooks/useAuth.jsx'
import { rupiah, fmtDate } from '../lib/constants'
import { initials } from '../components/BuddyCard.jsx'
import SlotCalendar from '../components/SlotCalendar.jsx'

export default function BuddyProfile() {
  const { id } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const { data: buddy } = useAsync(() => getBuddy(id), [id])
  const { data: slots, reload } = useAsync(() => getSlots(id), [id])
  const [slot, setSlot] = useState(null)
  const [method, setMethod] = useState('online')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')

  if (!buddy) return <p className="container section muted">Memuat…</p>

  async function book() {
    if (!user) return nav('/masuk')
    try {
      await createBooking({ studentId: user.id, buddyId: id, slotId: slot.id, method, note })
      setMsg('Permintaan terkirim. Tunggu konfirmasi Study Buddy.')
      setSlot(null); reload()
    } catch (e) { setMsg('Gagal memesan: ' + e.message) }
  }

  return (
    <main className="container section">
      <div className="profile-head">
        <div className="avatar lg">{buddy.avatar ? <img src={buddy.avatar} alt="" /> : initials(buddy.name)}</div>
        <div>
          <h1 style={{ fontSize: '2.2rem' }}>{buddy.name}</h1>
          <p className="muted" style={{ margin: 0 }}>{buddy.education}</p>
          <p className="muted">★ {buddy.rating} · {buddy.sessions} sesi · <b className="price">{rupiah(buddy.price)}</b>/sesi</p>
        </div>
      </div>

      <div className="profile-cols" style={{ marginTop: 24 }}>
        <div className="card">
          <h3>Pilih jadwal</h3>
          <SlotCalendar slots={slots || []} onPick={setSlot} selected={slot?.id} />
        </div>
        <div className="grid" style={{ alignContent: 'start' }}>
          <div className="card">
            <h3>Tentang</h3>
            <p>{buddy.bio}</p>
            <div className="row">{buddy.subjects.map((s) => <span key={s} className="chip">{s}</span>)}</div>
            <p className="muted" style={{ marginTop: 12 }}>Jenjang: {buddy.levels.join(', ')}</p>
          </div>
          <div className="card grid">
            <h3>Ajukan sesi</h3>
            <p className="muted" style={{ margin: 0 }}>{slot ? fmtDate(slot.starts_at) : 'Pilih jam kosong di kalender.'}</p>
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
              {buddy.methods.map((m) => <option key={m}>{m}</option>)}
            </select>
            <input className="input" placeholder="Catatan (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn" disabled={!slot} onClick={book}>Ajukan sesi</button>
            {msg && <p className="muted" style={{ margin: 0 }}>{msg}</p>}
          </div>
        </div>
      </div>
    </main>
  )
}
