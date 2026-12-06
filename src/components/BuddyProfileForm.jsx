import { useState } from 'react'
import { setBuddyField, updateProfile } from '../lib/api'
import { LEVELS, METHODS } from '../lib/constants'
import { initials } from './BuddyCard.jsx'
import { Ring } from './dash/widgets.jsx'

// Profil Study Buddy: tampil di halaman publik (foto, headline, pengalaman, bahasa, gaya mengajar, prestasi)
export default function BuddyProfileForm({ user, me }) {
  const [f, setF] = useState({
    avatar_url: me.avatar || '', headline: me.headline || '', education: me.education || '', experience_years: me.experience_years || 0,
    languages: (me.languages || ['Indonesia']).join(', '), teaching_style: me.teaching_style || '', achievements: me.achievements || '', bio: me.bio || '',
    subjects: (me.subjects || []).join(', '), levels: me.levels || [], methods: me.methods || [],
  })
  const [msg, setMsg] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const flip = (k, v) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] })
  const list = (s) => s.split(',').map((x) => x.trim().replace(/^./, (c) => c.toUpperCase())).filter(Boolean)
  const filled = [f.avatar_url, f.headline, f.education, f.experience_years, f.teaching_style, f.achievements, f.bio, f.subjects, f.levels.length, f.methods.length].filter(Boolean).length
  const complete = Math.round((filled / 10) * 100)

  async function save(e) {
    e.preventDefault()
    try {
      await setBuddyField(user.id, { headline: f.headline, education: f.education, experience_years: Number(f.experience_years) || 0, languages: list(f.languages),
        teaching_style: f.teaching_style, achievements: f.achievements, bio: f.bio, subjects: list(f.subjects), levels: f.levels, methods: f.methods })
      await updateProfile(user.id, { avatar_url: f.avatar_url })
      setMsg('Profil tersimpan dan tampil di halaman publikmu.')
    } catch (err) { setMsg(err.message) }
  }

  return (
    <div className="dash-cols">
      <form className="panel grid add-buddy" onSubmit={save}>
        <div className="panel-head" style={{ gridColumn: '1 / -1' }}><h3>Profil publik</h3></div>
        <input className="input" value={f.headline} onChange={set('headline')} placeholder="Headline, mis. Mahasiswa Informatika yang suka algoritma" style={{ gridColumn: '1 / -1' }} />
        <input className="input" value={f.education} onChange={set('education')} placeholder="Pendidikan" />
        <input className="input" type="number" min="0" value={f.experience_years} onChange={set('experience_years')} placeholder="Pengalaman mengajar (tahun)" />
        <input className="input" value={f.languages} onChange={set('languages')} placeholder="Bahasa, pisahkan koma" />
        <input className="input" value={f.avatar_url} onChange={set('avatar_url')} placeholder="Tautan foto profil" />
        <input className="input" style={{ gridColumn: '1 / -1' }} value={f.subjects} onChange={set('subjects')} placeholder="Mata pelajaran, pisahkan koma" />
        <textarea className="input area" value={f.bio} onChange={set('bio')} placeholder="Tentang kamu" />
        <textarea className="input area" value={f.teaching_style} onChange={set('teaching_style')} placeholder="Gaya mengajar, mis. banyak contoh soal, langkah demi langkah" />
        <textarea className="input area" value={f.achievements} onChange={set('achievements')} placeholder="Prestasi / sertifikat" />
        <div className="row"><span className="muted">Jenjang:</span>{LEVELS.map((l) => <label key={l} className="row"><input type="checkbox" checked={f.levels.includes(l)} onChange={() => flip('levels', l)} /> {l}</label>)}</div>
        <div className="row"><span className="muted">Layanan:</span>{METHODS.map((m) => <label key={m} className="row"><input type="checkbox" checked={f.methods.includes(m)} onChange={() => flip('methods', m)} /> {m === 'online' ? 'Online service' : 'Offline service'}</label>)}
          <span className="muted">(One-on-one accountability selalu tersedia)</span></div>
        <button className="btn">Simpan profil</button>
        {msg && <p className="muted" style={{ margin: 0 }}>{msg}</p>}
      </form>
      <div className="stack">
        <div className="panel profile-card">
          <div className="avatar lg">{f.avatar_url ? <img src={f.avatar_url} alt="" /> : initials(user.name || 'S')}</div>
          <h3 style={{ margin: 0 }}>{user.name}</h3>
          <span className="muted">{f.headline || 'Tulis headline singkat'}</span>
          <Ring value={complete} label="Profil lengkap" />
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Statistik</h3></div>
          <div className="mini-stats">
            <div><b>{me.sessions ?? 0}</b><span className="muted">sesi</span></div>
            <div><b>{me.rating ?? 0}</b><span className="muted">rating</span></div>
            <div><b>{f.experience_years || 0}</b><span className="muted">th pengalaman</span></div>
          </div>
        </div>
      </div>
    </div>
  )
}
