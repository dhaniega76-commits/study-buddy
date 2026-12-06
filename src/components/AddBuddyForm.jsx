import { useState } from 'react'
import { createBuddy } from '../lib/api'
import { LEVELS, METHODS } from '../lib/constants'

const EMPTY = { name: '', email: '', password: '', education: '', bio: '', subjects: '', levels: ['Mahasiswa'], methods: ['online'], price: 50000 }

// Form admin: tambah Study Buddy baru (akun + profil sekaligus)
export default function AddBuddyForm({ onDone }) {
  const [f, setF] = useState(EMPTY)
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const toggle = (k, v) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] })

  async function submit(e) {
    e.preventDefault()
    if (!f.levels.length || !f.methods.length) return setMsg({ type: 'err', text: 'Pilih minimal satu jenjang dan satu metode.' })
    setBusy(true)
    try {
      await createBuddy({ ...f, price: Number(f.price), subjects: f.subjects.split(',').map((s) => s.trim().replace(/^./, (c) => c.toUpperCase())).filter(Boolean) })
      setMsg({ type: 'ok', text: `Study Buddy ${f.name} ditambahkan. Berikan email dan kata sandi ini kepadanya.` })
      setF(EMPTY); onDone?.()
    } catch (err) { setMsg({ type: 'err', text: err.message }) }
    setBusy(false)
  }

  return (
    <form className="grid add-buddy" onSubmit={submit}>
      <input className="input" placeholder="Nama lengkap" value={f.name} onChange={set('name')} required />
      <input className="input" type="email" placeholder="Email (untuk login)" value={f.email} onChange={set('email')} required />
      <input className="input" type="text" placeholder="Kata sandi awal (min. 6 karakter)" value={f.password} onChange={set('password')} required minLength={6} />
      <input className="input" placeholder="Pendidikan, mis. Teknik Informatika, UB" value={f.education} onChange={set('education')} />
      <input className="input" placeholder="Mata pelajaran, pisahkan dengan koma" value={f.subjects} onChange={set('subjects')} required />
      <input className="input" type="number" min="0" step="1000" placeholder="Tarif per sesi (Rp)" value={f.price} onChange={set('price')} required />
      <textarea className="input area" placeholder="Deskripsi singkat" value={f.bio} onChange={set('bio')} />
      <div className="row"><span className="muted">Jenjang:</span>
        {LEVELS.map((l) => <label key={l} className="row"><input type="checkbox" checked={f.levels.includes(l)} onChange={() => toggle('levels', l)} /> {l}</label>)}</div>
      <div className="row"><span className="muted">Metode:</span>
        {METHODS.map((m) => <label key={m} className="row"><input type="checkbox" checked={f.methods.includes(m)} onChange={() => toggle('methods', m)} /> {m}</label>)}</div>
      <button className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Tambah Study Buddy'}</button>
      {msg.text && <p style={{ margin: 0, color: msg.type === 'err' ? 'var(--danger)' : 'var(--ok)' }}>{msg.text}</p>}
    </form>
  )
}
