import { Link, useNavigate } from 'react-router-dom'
import Icon from './Icon.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'
import { initials } from '../BuddyCard.jsx'
import ThemeToggle from '../ThemeToggle.jsx'
import Logo from '../Logo.jsx'

// Kerangka semua dashboard. `role` mengatur tema warna lewat data-role (lihat dashboard.css).
// tabs = [{ key, label, icon }]
export default function DashboardShell({ role, roleLabel, tabs, active, onTab, children }) {
  const { user, signOut } = useAuth()
  const nav = useNavigate()
  const current = tabs.find((t) => t.key === active)
  return (
    <div className="dash" data-role={role}>
      <aside className="dash-side">
        <Link to="/" className="dash-logo" aria-label="imhere buddy — beranda"><Logo white height={30} /></Link>
        <span className="dash-role">{roleLabel}</span>
        <nav>
          {tabs.map((t) => (
            <button key={t.key} className={t.key === active ? 'active' : ''} onClick={() => onTab(t.key)}>
              <Icon name={t.icon} /> {t.label}{t.badge ? <span className="nav-badge">{t.badge}</span> : null}
            </button>
          ))}
        </nav>
        <button className="dash-out" onClick={() => { signOut(); nav('/') }}><Icon name="logout" /> Keluar</button>
      </aside>

      <div className="dash-body">
        <header className="dash-top">
          <h1>{current?.label}<small className="muted">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</small></h1>
          <div className="row">
          <ThemeToggle inline />
          <div className="dash-user">
            <button className="icon-btn" aria-label="Notifikasi" onClick={() => onTab(tabs.find((t) => t.icon === 'bell')?.key || active)}><Icon name="bell" /></button>
            <div className="avatar sm">{initials(user?.name || 'P')}</div>
            <span>{user?.name || 'Pengguna'}</span>
          </div>
          </div>
        </header>
        <div className="dash-content">{children}</div>
      </div>
    </div>
  )
}
