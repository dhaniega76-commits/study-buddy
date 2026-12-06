import { useEffect, useRef, useState } from 'react'
import { skyAt, celestial, useHour } from '../lib/timeTheme'
import Celestial from './Celestial.jsx'

const VB_W = 1440, VB_H = 540
// Gelombang bukit: y = base + jumlah sinus. Deterministik sehingga bentuknya selalu sama.
const curve = (x, base, comps) => base + comps.reduce((s, [a, f, ph]) => s + a * Math.sin(x * f + ph), 0)
const area = (base, comps, shift = 0, bottom = VB_H) => { let d = `M0,${bottom}`; for (let x = 0; x <= VB_W; x += 20) d += ` L${x},${curve(x, base, comps) + shift}`; return d + ` L${VB_W},${bottom} Z` }
const band = (base, comps, y0, y1) => { let d = `M0,${curve(0, base, comps) + y0}`; for (let x = 20; x <= VB_W; x += 20) d += ` L${x},${curve(x, base, comps) + y0}`; for (let x = VB_W; x >= 0; x -= 20) d += ` L${x},${curve(x, base, comps) + y1}`; return d + ' Z' }
const FAR = [[26, 0.0042, 0.6], [13, 0.011, 2.1]], MID = [[32, 0.0034, 2.4], [15, 0.0092, 0.4]], NEAR = [[26, 0.0029, 4.1], [11, 0.0078, 1.2]]
const STARS = Array.from({ length: 46 }, (_, i) => [(i * 317) % VB_W, 30 + ((i * 131) % 230), 0.8 + ((i * 7) % 5) * 0.35])
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function Palm({ x, y, s = 1, color }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <path d="M0,0 C4,-34 -2,-62 6,-92" stroke="#6b4a32" strokeWidth="5" fill="none" strokeLinecap="round" />
      {[-70, -35, 0, 35, 70, 110, -110].map((r) => <path key={r} d="M6,-92 Q30,-110 54,-94" transform={`rotate(${r} 6 -92)`} stroke={color} strokeWidth="6" fill="none" strokeLinecap="round" />)}
    </g>
  )
}
function House({ x, y, s = 1, sky, lit }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <rect x="0" y="-46" width="92" height="46" fill={sky.wall} />
      <polygon points="-10,-46 102,-46 80,-82 12,-82" fill={sky.roof} />
      <polygon points="-10,-46 102,-46 98,-40 -6,-40" fill="#000" opacity=".18" />
      <rect x="38" y="-30" width="16" height="30" rx="2" fill="#5b3a2a" />
      <rect x="10" y="-34" width="16" height="16" rx="2" fill={lit ? '#ffd86b' : '#9fd0ee'} />
      <rect x="66" y="-34" width="16" height="16" rx="2" fill={lit ? '#ffd86b' : '#9fd0ee'} />
      {lit && <rect x="-4" y="-40" width="100" height="40" fill="#ffd86b" opacity=".1" />}
    </g>
  )
}

// Pemandangan: langit, bintang, awan, bukit, sawah bertingkat, rumah, pohon kelapa, matahari/bulan.
// Benda langit bergeser sesuai jam; saat halaman di-scroll, ia melayang ke "penunjuk jam" di navbar.
export default function Sky({ full }) {
  const hour = useHour()
  const sky = skyAt(hour), cel = celestial(hour)
  const [W, setW] = useState(typeof window === 'undefined' ? 1280 : window.innerWidth)
  const H = full ? (W < 700 ? 470 : 600) : 210
  const flyRef = useRef(null), docRef = useRef(null)
  useEffect(() => { const f = () => setW(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])

  // posisi benda langit di halaman (px) menurut jam
  const hx = W * (0.08 + 0.84 * cel.p)
  const hy = H * (full ? 0.6 : 0.66) - cel.alt * H * (full ? 0.4 : 0.22)
  const size = full ? 92 : 64

  useEffect(() => {
    if (!full) return
    let raf = 0
    const update = () => {
      raf = 0
      const y = window.scrollY, range = H * 0.55, e = ease(clamp(y / range))
      const slot = document.getElementById('sb-clock-slot')?.getBoundingClientRect()
      const cx = slot ? slot.left + slot.width / 2 : window.innerWidth - 60, cy = slot ? slot.top + slot.height / 2 : 36
      const fly = flyRef.current, doc = docRef.current
      if (!fly || !doc) return
      fly.style.opacity = e > 0 ? 1 : 0
      doc.style.opacity = e > 0 ? 0 : 1
      const x = hx + (cx - hx) * e, yy = (hy - y) + (cy - (hy - y)) * e
      fly.style.transform = `translate(${x}px, ${yy}px) translate(-50%, -50%) scale(${1 - 0.72 * e})`
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf) }
  }, [hx, hy, H, hour, full])

  const night = sky.stars > 0.35
  return (
    <>
      <div className={`scene ${full ? 'full' : 'compact'}`} style={{ height: H }} aria-hidden="true">
        <svg className="layer" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMax slice">
          <defs><linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky.top} /><stop offset="0.85" stopColor={sky.bottom} /></linearGradient></defs>
          <rect width={VB_W} height={VB_H} fill="url(#skyg)" />
          <g fill="#fff" opacity={sky.stars}>{STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} className="star" style={{ animationDelay: `${(i % 7) * 0.4}s` }} />)}</g>
          {[[0, 120, 1, 90], [1, 190, 0.7, 140], [2, 80, 0.85, 110]].map(([i, cyy, sc, dur]) => (
            <g key={i} className="cloud" style={{ animationDuration: `${dur}s`, animationDelay: `-${i * 37}s` }} opacity={0.9 - sky.stars * 0.75}>
              <g transform={`translate(0,${cyy}) scale(${sc})`} fill="#fff"><ellipse cx="0" cy="0" rx="62" ry="17" /><ellipse cx="-30" cy="-10" rx="30" ry="18" /><ellipse cx="14" cy="-16" rx="36" ry="22" /></g>
            </g>))}
        </svg>
        {full && <div className="sun-dock" ref={docRef} style={{ left: hx, top: hy }}><Celestial isDay={cel.isDay} color={cel.color} size={size} uid="d" /></div>}
        <svg className="layer" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMax slice">
          <path d={area(318, FAR)} fill={sky.far} />
          <path d={area(366, MID)} fill={sky.mid} />
          {full && <>
            <Palm x={250} y={curve(250, 366, MID) + 4} s={0.85} color={sky.near} />
            <House x={322} y={curve(322, 366, MID) + 6} s={0.66} sky={sky} lit={night} />
            <Palm x={960} y={curve(960, 366, MID) + 4} s={0.9} color={sky.near} />
            <House x={1010} y={curve(1010, 366, MID) + 6} sky={sky} lit={night} />
            <House x={1150} y={curve(1150, 366, MID) + 6} s={0.62} sky={sky} lit={night} />
            <Palm x={1250} y={curve(1250, 366, MID) + 4} s={0.75} color={sky.near} />
            {W < 700 && <House x={640} y={curve(640, 366, MID) + 6} s={0.8} sky={sky} lit={night} />}
          </>}
          <path d={area(424, NEAR)} fill={sky.near} />
          {[0, 1, 2, 3, 4].map((i) => {
            const y0 = i * 20 + 6, y1 = y0 + 17
            return <g key={i}><path d={band(424, NEAR, y0, y1)} fill={i % 2 ? sky.f2 : sky.f1} /><path d={band(424, NEAR, y0 + 5, y1 - 3)} fill={sky.water} opacity={i % 2 ? 0 : 0.35} /></g>
          })}
          <path d={band(424, NEAR, 106, 200)} fill={sky.near} />
        </svg>
        <div className="scene-fade" />
      </div>
      {full && <div className="sun-fly" ref={flyRef} style={{ opacity: 0 }}><Celestial isDay={cel.isDay} color={cel.color} size={size} uid="f" /></div>}
    </>
  )
}
