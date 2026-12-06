import { skyAt, celestial, useHour } from '../../lib/timeTheme'
import Celestial from '../Celestial.jsx'

const W = 400, H = 160
const wave = (base, comps) => { let d = `M0,${H}`; for (let x = 0; x <= W; x += 10) d += ` L${x},${base + comps.reduce((s, [a, f, ph]) => s + a * Math.sin(x * f + ph), 0)}`; return d + ` L${W},${H} Z` }
const STARS = Array.from({ length: 16 }, (_, i) => [(i * 97) % W, 8 + ((i * 53) % 60), 0.9 + (i % 3) * 0.3])

// Pemandangan mini (langit + bukit + sawah) untuk kartu sapaan dashboard; ikut jam seperti header
export default function MiniScene({ className = '' }) {
  const hour = useHour()
  const sky = skyAt(hour), cel = celestial(hour)
  return (
    <div className={`mini-scene ${className}`} aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <defs><linearGradient id="msk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky.top} /><stop offset="1" stopColor={sky.bottom} /></linearGradient></defs>
        <rect width={W} height={H} fill="url(#msk)" />
        <g fill="#fff" opacity={sky.stars}>{STARS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>
      </svg>
      <div className="mini-sun" style={{ left: `${8 + 84 * cel.p}%`, top: `${64 - cel.alt * 44}%` }}><Celestial isDay={cel.isDay} color={cel.color} size={46} uid="ms" /></div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="mini-land">
        <path d={wave(98, [[10, 0.018, 0.6], [5, 0.05, 2]])} fill={sky.far} />
        <path d={wave(116, [[11, 0.015, 2.4], [5, 0.04, 0.4]])} fill={sky.mid} />
        <g transform="translate(292,104)"><rect width="30" height="16" fill={sky.wall} /><polygon points="-4,0 34,0 26,-13 4,-13" fill={sky.roof} /><rect x="12" y="6" width="6" height="10" fill="#5b3a2a" /></g>
        <path d={wave(134, [[8, 0.016, 4.1], [4, 0.045, 1.2]])} fill={sky.near} />
        {[0, 1, 2].map((i) => <path key={i} d={wave(139 + i * 8, [[8, 0.016, 4.1], [4, 0.045, 1.2]])} fill={i % 2 ? sky.f2 : sky.f1} opacity=".95" />)}
      </svg>
    </div>
  )
}
