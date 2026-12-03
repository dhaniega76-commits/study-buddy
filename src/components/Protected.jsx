import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

const LOGIN = { student: '/masuk/student', buddy: '/masuk/study-buddy', admin: '/masuk/admin' }

// Bungkus halaman yang hanya boleh dibuka role tertentu
export default function Protected({ role, children }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="container section muted">Memuat…</p>
  if (!user || user.role !== role) return <Navigate to={LOGIN[role]} replace />
  return children
}
