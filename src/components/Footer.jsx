import { VERSION } from '../lib/version'

export default function Footer() {
  return (
    <footer className="footer container">
      <span>© {new Date().getFullYear()} Study Buddy — proyek Pengantar Bisnis.</span>
      <span className="muted" style={{ display: 'block', fontSize: '.75rem', marginTop: 4 }}>{VERSION}</span>
    </footer>
  )
}
