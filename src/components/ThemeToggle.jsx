import { MODES, MODE_LABEL, setMode, useThemeMode, phaseName, clockText, celestial, useHour } from '../lib/timeTheme'
import Celestial from './Celestial.jsx'

// Penunjuk jam: jam sekarang + fase hari. Di halaman publik, matahari dari pemandangan mendarat di sini saat di-scroll.
// Klik untuk mengganti tema pratinjau (Otomatis → Fajar → Siang → Senja → Malam).
export default function ThemeToggle({ inline = false }) {
  const mode = useThemeMode()
  const hour = useHour()
  const cel = celestial(hour)
  const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length]
  return (
    <button className="clock-pill" onClick={() => setMode(next)} title={`Tema: ${MODE_LABEL[mode]} — klik untuk mengganti`}>
      <span className="clock-slot" id={inline ? undefined : 'sb-clock-slot'}>{inline && <Celestial isDay={cel.isDay} color={cel.color} size={30} uid="i" />}</span>
      <b>{clockText(hour)}</b>
      <small>{mode === 'auto' ? phaseName(hour) : `${MODE_LABEL[mode]} · pratinjau`}</small>
    </button>
  )
}
