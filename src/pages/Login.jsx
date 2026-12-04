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
  const { user, authError, signIn, signUp, signInGoogle, demoLogin } = useAuth()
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

  async function google() {
    const { error } = await signInGoogle(role)
    if (error) setErr(error.message)
  }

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
            {role === 'study-buddy' && <button className="btn ghost" onClick={() => demoLogin('buddy', 'pending')}>Lihat tampilan "menunggu persetujuan"</button>}
          </>
        ) : (
          <>
          <div className="grid">
            <button type="button" className="btn google-btn" onClick={google}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
              Lanjutkan dengan Google
            </button>
            {role === 'study-buddy' && <p className="hint" style={{ margin: 0 }}>Akun Study Buddy baru perlu disetujui admin sebelum bisa dipakai.</p>}
            <div className="divider"><span>atau pakai email</span></div>
          </div>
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
          </>
        )}
      </div>
    </main>
  )
}
