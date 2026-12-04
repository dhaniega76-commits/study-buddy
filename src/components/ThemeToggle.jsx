import { useEffect, useState } from 'react'
import { MODES, MODE_LABEL, setMode, useThemeMode, currentHour, phaseName } from '../lib/timeTheme'

// Tombol kecil: Otomatis → Fajar → Siang → Senja → Malam (untuk pratinjau tema)
export default function ThemeToggle() {
  const mode = useThemeMode()
  const [, tick] = useState(0)
  useEffect(() => { const id = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(id) }, [])
  const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length]
  const label = mode === 'auto' ? `Otomatis · ${phaseName(currentHour())}` : MODE_LABEL[mode]
  return (
    <button className="theme-btn" onClick={() => setMode(next)} title="Ganti tema waktu">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
      </svg>
      {label}
    </button>
  )
}
