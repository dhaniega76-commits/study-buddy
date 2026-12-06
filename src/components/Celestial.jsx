// Matahari (bersinar, sinar berputar) atau bulan sabit. uid harus unik per pemakaian agar gradien SVG tidak bentrok.
export default function Celestial({ isDay, color, size = 90, uid = 'c' }) {
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" className="celestial">
      <defs>
        <radialGradient id={`g${uid}`}><stop offset="0" stopColor={color} stopOpacity=".55" /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>
        <mask id={`m${uid}`}><rect x="-50" y="-50" width="100" height="100" fill="#fff" /><circle cx="9" cy="-5" r="17" fill="#000" /></mask>
      </defs>
      <circle r="49" fill={`url(#g${uid})`} />
      {isDay ? (
        <>
          <g className="rays" stroke={color} strokeWidth="3" strokeLinecap="round" opacity=".85">
            {Array.from({ length: 12 }, (_, i) => <line key={i} x1="0" y1="-27" x2="0" y2="-36" transform={`rotate(${i * 30})`} />)}
          </g>
          <circle r="21" fill={color} />
          <circle r="21" fill="#fff" opacity=".18" cx="-5" cy="-6" />
        </>
      ) : <circle r="21" fill={color} mask={`url(#m${uid})`} />}
    </svg>
  )
}
