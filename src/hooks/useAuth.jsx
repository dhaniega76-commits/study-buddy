import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, isDemo } from '../lib/supabase'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

// user = { id, name, role, approval, whatsapp }
//  role     : 'student' | 'buddy' | 'admin'   (dari tabel profiles)
//  approval : 'approved' | 'pending' | 'rejected'  (hanya relevan untuk Study Buddy; lainnya selalu 'approved')
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!isDemo)
  const [authError, setAuthError] = useState('')

  const readProfile = (id) => supabase.from('profiles').select('*').eq('id', id).maybeSingle()

  async function loadProfile(session) {
    if (!session) { setUser(null); return setLoading(false) }
    const id = session.user.id
    let { data, error } = await readProfile(id)

    // Daftar lewat Google di tab "Study Buddy": ajukan peran Study Buddy (status menunggu persetujuan)
    if (!error && data?.role === 'student' && sessionStorage.getItem('sb-want') === 'buddy') {
      await supabase.rpc('request_buddy')
      ;({ data, error } = await readProfile(id))
    }
    sessionStorage.removeItem('sb-want')

    if (error || !data?.role) {
      setUser(null)
      setAuthError(error ? (error.code === '42501' ? 'Izin tabel belum diberikan di Supabase. Jalankan supabase/fix-grants.sql di SQL Editor.' : `Profil gagal dibaca: ${error.message}`) : 'Akun ini belum punya baris di tabel profiles (lihat supabase/fix-roles.sql).')
      return setLoading(false)
    }
    let approval = 'approved'
    if (data.role === 'buddy') {
      const r = await supabase.from('buddy_profiles').select('approval').eq('id', id).maybeSingle()
      approval = r.error ? 'approved' : r.data?.approval || 'pending' // kolom belum ada = skema lama, anggap disetujui
    }
    setAuthError('')
    setUser({ id, name: data.full_name || session.user.email, role: data.role, approval, whatsapp: data.whatsapp || '', school: data.school || '', level: data.level || '', major: data.major || '', bio: data.bio || '', goal: data.goal || '', interests: data.interests || [], avatar_url: data.avatar_url || '' })
    setLoading(false)
  }

  useEffect(() => {
    if (isDemo) return
    supabase.auth.getSession().then(({ data }) => loadProfile(data.session))
    // setTimeout: jangan memanggil query Supabase langsung di dalam callback ini (bisa macet)
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setTimeout(() => loadProfile(s), 0))
    return () => sub.subscription.unsubscribe()
  }, [])

  const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password })
  const signUp = (email, password, name, role) =>
    supabase.auth.signUp({ email, password, options: { data: { full_name: name, role } } })
  const resend = (email) => supabase.auth.resend({ type: 'signup', email })
  // Masuk dengan Google. peran = 'student' | 'study-buddy' | 'admin' (halaman login yang dipakai)
  const signInGoogle = (peran) => {
    sessionStorage.setItem('sb-want', peran === 'study-buddy' ? 'buddy' : '')
    return supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/masuk/${peran}` } })
  }
  const signOut = () => (isDemo ? setUser(null) : supabase.auth.signOut())
  const refresh = async () => { if (!isDemo) { const { data } = await supabase.auth.getSession(); await loadProfile(data.session) } }
  const demoLogin = (role, approval = 'approved') => setUser({ id: role === 'buddy' ? 'b1' : 'u1', name: role === 'admin' ? 'Admin Demo' : 'Pengguna Demo', role, approval, whatsapp: '081234567890' })

  return <AuthCtx.Provider value={{ user, loading, authError, signIn, signUp, signInGoogle, resend, signOut, refresh, demoLogin }}>{children}</AuthCtx.Provider>
}
