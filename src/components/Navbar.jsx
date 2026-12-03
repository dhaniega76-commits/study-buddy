import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

const HOME = { student: '/student', buddy: '/study-buddy', admin: '/admin' }

export default function Navbar() {
  const { user, signOut } = useAuth()
  return (
    <header className="navbar">
      <Link to="/" className="logo">study<i>buddy</i></Link>
      <nav>
        <NavLink to="/">Beranda</NavLink>
        <NavLink to="/cari">Cari Teman Belajar</NavLink>
        <a href="/#cara-kerja">Cara kerja</a>
      </nav>
      <div className="row">
        {user ? (
          <>
            <Link className="btn sm" to={HOME[user.role]}>Dashboard</Link>
            <button className="btn sm ghost" onClick={signOut}>Keluar</button>
          </>
        ) : (
          <Link className="btn sm" to="/masuk/student">Masuk</Link>
        )}
      </div>
    </header>
  )
}
