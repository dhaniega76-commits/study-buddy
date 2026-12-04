// Palet warna mengikuti jam: terang siang, gelap malam, hangat saat senja, lembut saat fajar.
// Ubah warna di tabel STOPS; sisanya otomatis (interpolasi halus antar jam).
import { useSyncExternalStore } from 'react'

const P = (bg, surface, ink, muted, line, accent, peach, peachInk, night) => ({ bg, surface, ink, muted, line, accent, peach, peachInk, night })
const NIGHT   = P('#0d1020', '#161a31', '#eceefb', '#98a0c6', '#2a3052', '#8f94ff', '#4a2f3a', '#ffc9b0', 1)
const PREDAWN = P('#121631', '#1b2040', '#eceefb', '#a0a7cd', '#2d3460', '#9aa0ff', '#4a3040', '#ffc9b0', 0.95)
const DAWN    = P('#e4dcef', '#f8f4fc', '#1d1b33', '#6d6888', '#d3c9e4', '#5a4fd6', '#fbd5d0', '#8a3b3b', 0.3)
const DAY     = P('#eef0f6', '#ffffff', '#14162b', '#666a86', '#d9dcee', '#3a3fd6', '#ffdfcf', '#8a3b14', 0)
const NOON    = P('#f5f8ff', '#ffffff', '#10122a', '#616684', '#d6dcf2', '#3a3fd6', '#ffdfcf', '#8a3b14', 0)
const SUNSET  = P('#f2dccd', '#fff4ec', '#2b1f33', '#7d6a78', '#e8cdbd', '#7a3fc4', '#ffd0b8', '#8a3b14', 0.25)
const SUBUH   = P('#4a3f73', '#574a82', '#fff4f0', '#d7c9ea', '#6f6296', '#ffb08a', '#7a4a63', '#ffd7c4', 0.6)
const TWILIGHT = P('#43365f', '#4f4070', '#f6efff', '#c9bde0', '#6a5a8c', '#ffb38a', '#6a4458', '#ffd2bd', 0.7)
const DUSK    = P('#1c1a35', '#25223f', '#efeafb', '#aaa3c9', '#3a3660', '#a08cff', '#4a3040', '#ffc9b0', 0.85)

// [jam desimal, palet]
// Subuh: gelap → ungu lembut (5.6) → terang pucat (6.3). Senja: hangat (17.75–18.25) → ungu (18.9) → gelap (19.6).
const STOPS = [[0, NIGHT], [5, PREDAWN], [5.6, SUBUH], [6.3, DAWN], [8, DAY], [12, NOON], [16.5, DAY], [17.75, SUNSET], [18.25, SUNSET],
  [18.9, TWILIGHT], [19.6, DUSK], [21, NIGHT], [24, NIGHT]]

export const MODES = ['auto', 'fajar', 'siang', 'senja', 'malam']
export const MODE_LABEL = { auto: 'Otomatis', fajar: 'Fajar', siang: 'Siang', senja: 'Senja', malam: 'Malam' }
const PREVIEW_HOUR = { fajar: 6.3, siang: 12.5, senja: 18, malam: 22 }

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')

export function paletteAt(hour) {
  let i = STOPS.findIndex((s, k) => hour >= s[0] && hour < STOPS[k + 1][0])
  if (i < 0) i = STOPS.length - 2
  const [h0, a] = STOPS[i], [h1, b] = STOPS[i + 1]
  const t = (hour - h0) / (h1 - h0)
  const snap = t < 0.5 ? a : b // teks berganti terang/gelap di tengah transisi
  return {
    bg: mix(a.bg, b.bg, t), surface: mix(a.surface, b.surface, t), line: mix(a.line, b.line, t),
    accent: mix(a.accent, b.accent, t), peach: mix(a.peach, b.peach, t),
    ink: snap.ink, muted: snap.muted, peachInk: snap.peachInk, night: a.night + (b.night - a.night) * t,
  }
}

export function phaseName(h) {
  if (h < 5) return 'Malam'
  if (h < 7) return 'Fajar'
  if (h < 11) return 'Pagi'
  if (h < 15) return 'Siang'
  if (h < 17.5) return 'Sore'
  if (h < 19) return 'Senja'
  return 'Malam'
}

const read = () => { try { return localStorage.getItem('sb-theme') || 'auto' } catch { return 'auto' } }
let mode = read()
const listeners = new Set()
export const currentHour = () => (mode === 'auto' ? new Date().getHours() + new Date().getMinutes() / 60 : PREVIEW_HOUR[mode])

export function applyTheme() {
  const h = currentHour(), p = paletteAt(h), r = document.documentElement.style
  r.setProperty('--bg', p.bg); r.setProperty('--surface', p.surface); r.setProperty('--ink', p.ink)
  r.setProperty('--muted', p.muted); r.setProperty('--line', p.line); r.setProperty('--accent', p.accent)
  r.setProperty('--peach', p.peach); r.setProperty('--peach-ink', p.peachInk); r.setProperty('--night', p.night.toFixed(3))
  r.setProperty('--on-accent', p.night > 0.5 ? '#0d1020' : '#ffffff')
  r.colorScheme = p.night > 0.5 ? 'dark' : 'light'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', p.bg)
}
export function setMode(m) {
  mode = m
  try { localStorage.setItem('sb-theme', m) } catch { /* abaikan */ }
  applyTheme(); listeners.forEach((l) => l())
}
export function startThemeClock() { applyTheme(); const id = setInterval(applyTheme, 30000); return () => clearInterval(id) }
export const useThemeMode = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => mode)
