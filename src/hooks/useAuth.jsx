import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, isDemo } from '../lib/supabase'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

// user = { id, name, role }  — role: 'student' | 'buddy' | 'admin'
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!isDemo)

  async function loadProfile(session) {
    if (!session) { setUser(null); return setLoading(false) }
    const { data } = await supabase.from('profiles').select('full_name, role').eq('id', session.user.id).single()
    setUser({ id: session.user.id, name: data?.full_name, role: data?.role || 'student' })
    setLoading(false)
  }

  useEffect(() => {
    if (isDemo) return
    supabase.auth.getSession().then(({ data }) => loadProfile(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => loadProfile(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password })
  const signUp = (email, password, name, role) =>
    supabase.auth.signUp({ email, password, options: { data: { full_name: name, role } } })
  const signOut = () => (isDemo ? setUser(null) : supabase.auth.signOut())
  const demoLogin = (role) => setUser({ id: role === 'buddy' ? 'b1' : 'u1', name: 'Pengguna Demo', role })

  return <AuthCtx.Provider value={{ user, loading, signIn, signUp, signOut, demoLogin }}>{children}</AuthCtx.Provider>
}
