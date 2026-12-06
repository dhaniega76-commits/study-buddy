import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import Logo from './Logo.jsx'

const HOME = { student: '/student', buddy: '/study-buddy', admin: '/admin' }

export default function Navbar() {
  const { user, signOut } = useAuth()
  return (
    <header className="navbar">
      <Link to="/" className="logo" aria-label="imhere buddy — beranda"><Logo /></Link>
      <nav>
        <NavLink to="/">Beranda</NavLink>
        <NavLink to="/booking">Booking</NavLink>
        <NavLink to="/cari">Cari Teman Belajar</NavLink>
        <NavLink to="/produk">Produk</NavLink>
        <a href="/#cara-kerja">Cara kerja</a>
      </nav>
      <div className="row">
        <ThemeToggle />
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
