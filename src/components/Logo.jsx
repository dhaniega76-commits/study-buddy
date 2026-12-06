// Logo imhere buddy. Versi terang/gelap berganti otomatis mengikuti tema waktu; `white` = satu warna putih untuk sidebar berwarna.
export default function Logo({ white = false, height = 32 }) {
  const style = { height }
  if (white) return <img className="logo-img" src="/logo-white.png" alt="imhere buddy" style={style} />
  return (
    <>
      <img className="logo-img logo-light" src="/logo.png" alt="imhere buddy" style={style} />
      <img className="logo-img logo-dark" src="/logo-dark.png" alt="" aria-hidden="true" style={style} />
    </>
  )
}
