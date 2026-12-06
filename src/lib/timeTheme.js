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
  document.documentElement.dataset.theme = p.night > 0.5 ? 'dark' : 'light'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', p.bg)
}
export function setMode(m) {
  mode = m
  try { localStorage.setItem('sb-theme', m) } catch { /* abaikan */ }
  applyTheme(); listeners.forEach((l) => l())
}
export function startThemeClock() { applyTheme(); const id = setInterval(applyTheme, 30000); return () => clearInterval(id) }
export const useThemeMode = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => mode)

/* ---------- Pemandangan (langit, bukit, sawah) mengikuti jam ---------- */
import { useEffect, useState } from 'react'
const SK = (top, bottom, far, mid, near, f1, f2, water, wall, roof, stars) => ({ top, bottom, far, mid, near, f1, f2, water, wall, roof, stars })
const SK_NIGHT = SK('#060918', '#1a2150', '#1b2347', '#141b38', '#0e1429', '#17302a', '#1c3a30', '#25356a', '#3b3a55', '#2b2438', 1)
const SKY_STOPS = [
  [0, SK_NIGHT],
  [5, SK('#121a45', '#3b3f7a', '#2b3260', '#212850', '#181e3e', '#1f3b36', '#28483c', '#3a4a86', '#4a4a6a', '#382f4a', 0.6)],
  [6.3, SK('#7b88d6', '#ffb996', '#b89bb8', '#7d9a78', '#4f7a55', '#78a35c', '#9bbf68', '#ffc9a8', '#f3e2d0', '#b4553c', 0)],
  [8, SK('#5fb0ff', '#d8f1ff', '#8fb7d6', '#6fb06a', '#3f9150', '#62b85a', '#9ad060', '#a9d8f5', '#fff2e0', '#c0583b', 0)],
  [12, SK('#3d9bff', '#cfeeff', '#86b4de', '#5fae63', '#35934a', '#55b94f', '#8ed153', '#9dd5f6', '#ffffff', '#c4553a', 0)],
  [16.5, SK('#5aa9ff', '#ffefc2', '#94b3cf', '#6aa95d', '#3c8c45', '#68b152', '#a4c957', '#ffe2a8', '#fff0d8', '#bd5236', 0)],
  [18, SK('#5a4a9c', '#ff8a5c', '#8b5f93', '#5f6a56', '#3e5a45', '#5d8a4a', '#8fa84c', '#ff9d6a', '#f2d3bd', '#9d4333', 0.1)],
  [19.2, SK('#2b2a6b', '#8a4a7f', '#4a3f78', '#2f3a5a', '#22304a', '#34573e', '#3f6648', '#6a4a8a', '#8a7a9a', '#5b3550', 0.5)],
  [20.7, SK_NIGHT], [24, SK_NIGHT],
]
export function skyAt(hour) {
  let i = SKY_STOPS.findIndex((s, k) => hour >= s[0] && hour < SKY_STOPS[k + 1][0])
  if (i < 0) i = SKY_STOPS.length - 2
  const [h0, a] = SKY_STOPS[i], [h1, b] = SKY_STOPS[i + 1], t = (hour - h0) / (h1 - h0), o = {}
  Object.keys(a).forEach((k) => { o[k] = k === 'stars' ? a.stars + (b.stars - a.stars) * t : mix(a[k], b[k], t) })
  return o
}
// Posisi benda langit: matahari 06–18 (kiri → kanan), bulan 18–06. alt = ketinggian 0..1
export function celestial(hour) {
  const isDay = hour >= 6 && hour < 18
  const p = isDay ? (hour - 6) / 12 : (((hour - 18) + 24) % 24) / 12
  const alt = Math.sin(Math.PI * p)
  return { isDay, p, alt, color: isDay ? mix('#ff8a4d', '#ffe27a', Math.min(1, alt * 2.2)) : '#eef1ff' }
}
export const clockText = (h) => { const m = Math.round((h % 1) * 60); const hh = Math.floor(h) + (m === 60 ? 1 : 0); return `${String(hh % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
// Jam desimal yang selalu segar (diperbarui tiap 15 detik & saat mode tema berubah)
export function useHour() {
  useThemeMode()
  const [, tick] = useState(0)
  useEffect(() => { const id = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(id) }, [])
  return currentHour()
}
