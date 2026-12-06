import { useState } from 'react'
import { updateProfile } from '../lib/api'
import { LEVELS } from '../lib/constants'
import { useSubjects } from '../hooks/useSubjects'
import { initials } from './BuddyCard.jsx'
import { Ring } from './dash/widgets.jsx'

const BADGES = [
  { id: 'first', label: 'Langkah pertama', hint: '1 sesi selesai', test: (s) => s.done >= 1 },
  { id: 'rajin', label: 'Pelajar rajin', hint: '5 sesi selesai', test: (s) => s.done >= 5 },
  { id: 'konsisten', label: 'Konsisten', hint: '10 sesi selesai', test: (s) => s.done >= 10 },
  { id: 'kolab', label: 'Kolaborator', hint: 'ikut sesi bersama Student lain', test: (s) => s.peers >= 1 },
  { id: 'kolektor', label: 'Kolektor template', hint: 'membeli produk digital', test: (s) => s.products >= 1 },
]

// Profil Student: ringkasan, kelengkapan, lencana, dan formulir (kampus/jenjang/target/minat)
export default function StudentProfile({ user, stats }) {
  const { subjects: SUBJECTS } = useSubjects()
  const [f, setF] = useState({
    full_name: user.name || '', whatsapp: user.whatsapp || '', school: user.school || '', level: user.level || '', major: user.major || '',
    bio: user.bio || '', goal: user.goal || '', interests: user.interests || [], avatar_url: user.avatar_url || '',
  })
  const [msg, setMsg] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const flip = (v) => setF({ ...f, interests: f.interests.includes(v) ? f.interests.filter((x) => x !== v) : [...f.interests, v] })
  const filled = [f.full_name, f.whatsapp, f.school, f.level, f.major, f.bio, f.goal, f.interests.length, f.avatar_url].filter(Boolean).length
  const complete = Math.round((filled / 9) * 100)

  async function save(e) {
    e.preventDefault()
    try { await updateProfile(user.id, f); setMsg('Profil tersimpan. Study Buddy yang menerima pesananmu akan melihat kampus, jenjang, dan targetmu.') } catch (err) { setMsg(err.message) }
  }

  return (
    <div className="dash-cols">
      <div className="stack">
        <form className="panel grid add-buddy" onSubmit={save}>
          <div className="panel-head" style={{ gridColumn: '1 / -1' }}><h3>Data diri</h3></div>
          <input className="input" value={f.full_name} onChange={set('full_name')} placeholder="Nama lengkap" required />
          <input className="input" value={f.whatsapp} onChange={set('whatsapp')} placeholder="Nomor WhatsApp (08…)" />
          <input className="input" value={f.school} onChange={set('school')} placeholder="Kampus / sekolah" />
          <select className="input" value={f.level} onChange={set('level')}><option value="">Jenjang</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
          <input className="input" value={f.major} onChange={set('major')} placeholder="Jurusan / kelas" />
          <input className="input" value={f.avatar_url} onChange={set('avatar_url')} placeholder="Tautan foto profil (opsional)" />
          <textarea className="input area" value={f.bio} onChange={set('bio')} placeholder="Tentang kamu: cara belajar, kebiasaan, dll." />
          <input className="input" style={{ gridColumn: '1 / -1' }} value={f.goal} onChange={set('goal')} placeholder="Target belajar, mis. IPK 3,7 semester ini / lolos UTBK" />
          <div className="row" style={{ gridColumn: '1 / -1' }}><span className="muted">Minat mapel:</span>
            {SUBJECTS.map((s) => <button type="button" key={s} className={`pick sm ${f.interests.includes(s) ? 'on' : ''}`} onClick={() => flip(s)}>{s}</button>)}</div>
          <button className="btn">Simpan profil</button>
          {msg && <p className="muted" style={{ margin: 0 }}>{msg}</p>}
        </form>
      </div>
      <div className="stack">
        <div className="panel profile-card">
          <div className="avatar lg">{f.avatar_url ? <img src={f.avatar_url} alt="" /> : initials(f.full_name || 'S')}</div>
          <h3 style={{ margin: 0 }}>{f.full_name || 'Student'}</h3>
          <span className="muted">{[f.level, f.school].filter(Boolean).join(' · ') || 'Lengkapi profilmu'}</span>
          <Ring value={complete} label="Profil lengkap" />
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Statistik belajar</h3></div>
          <div className="mini-stats">
            <div><b>{stats.done}</b><span className="muted">sesi selesai</span></div>
            <div><b>{stats.hours}</b><span className="muted">jam belajar</span></div>
            <div><b>{stats.upcoming}</b><span className="muted">sesi mendatang</span></div>
            <div><b>{stats.peers}</b><span className="muted">sesi bersama</span></div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Lencana</h3></div>
          <div className="badges">{BADGES.map((b) => <span key={b.id} className={`bdg ${b.test(stats) ? 'on' : ''}`} title={b.hint}>{b.label}</span>)}</div>
        </div>
      </div>
    </div>
  )
}
