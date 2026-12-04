import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { isDemo } from '../lib/supabase'

export const ROLES = {
  student: { label: 'Student', home: '/student', desc: 'Cari dan pesan teman belajar.' },
  'study-buddy': { label: 'Study Buddy', home: '/study-buddy', desc: 'Buka jadwal dan terima pesanan.' },
  admin: { label: 'Admin', home: '/admin', desc: 'Kelola akun, layanan, dan laporan.' },
}
const ROLE_KEY = { student: 'student', 'study-buddy': 'buddy', admin: 'admin' }
const HOME_BY_ROLE = { student: '/student', buddy: '/study-buddy', admin: '/admin' }

// Tiga pintu masuk: /masuk/student, /masuk/study-buddy, /masuk/admin
export default function Login() {
  const { peran = 'student' } = useParams()
  const role = ROLES[peran] ? peran : 'student'
  const { user, authError, signIn, signUp, demoLogin } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState('masuk')
  const [f, setF] = useState({ email: '', password: '', name: '' })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    if (!user) return
    const back = sessionStorage.getItem('sb-return')
    if (back && user.role === 'student') { sessionStorage.removeItem('sb-return'); nav(back, { replace: true }) }
    else nav(HOME_BY_ROLE[user.role], { replace: true })
  }, [user])

  async function submit(e) {
    e.preventDefault()
    const { error } = mode === 'masuk' ? await signIn(f.email, f.password) : await signUp(f.email, f.password, f.name, ROLE_KEY[role])
    if (error) setErr(error.message)
  }

  return (
    <main className="container auth">
      <div className="auth-tabs">
        {Object.entries(ROLES).map(([k, r]) => <Link key={k} to={`/masuk/${k}`} className={k === role ? 'active' : ''}>{r.label}</Link>)}
      </div>
      <div className="card auth-box">
        <h2>{ROLES[role].label}</h2>
        <p className="muted">{ROLES[role].desc}</p>
        {isDemo ? (
          <>
            <p className="muted">Mode demo: Supabase belum diatur.</p>
            <button className="btn" onClick={() => { demoLogin(ROLE_KEY[role]) }}>Buka dashboard {ROLES[role].label}</button>
          </>
        ) : (
          <form className="grid" onSubmit={submit}>
            {mode === 'daftar' && role !== 'admin' && <input className="input" placeholder="Nama lengkap" value={f.name} onChange={set('name')} required />}
            <input className="input" type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
            <input className="input" type="password" placeholder="Kata sandi" value={f.password} onChange={set('password')} required minLength={6} />
            {(err || authError) && <p style={{ color: 'var(--danger)', margin: 0 }}>{err || authError}</p>}
            <button className="btn">{mode === 'masuk' ? 'Masuk' : 'Buat akun'}</button>
            {role !== 'admin' && (
              <button type="button" className="btn ghost" onClick={() => setMode(mode === 'masuk' ? 'daftar' : 'masuk')}>
                {mode === 'masuk' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
              </button>
            )}
          </form>
        )}
      </div>
    </main>
  )
}
