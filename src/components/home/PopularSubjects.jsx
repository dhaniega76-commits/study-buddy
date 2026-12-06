import { Link } from 'react-router-dom'
import { useSubjects } from '../../hooks/useSubjects'

// Kategori = mapel yang sudah dikonfirmasi admin atau sudah punya Study Buddy
export default function PopularSubjects() {
  const { subjects, count } = useSubjects()
  const sorted = [...subjects].sort((a, b) => count(b) - count(a)).slice(0, 12)
  return (
    <section className="container section">
      <h2>Mata pelajaran populer</h2>
      <div className="subjects">
        {sorted.map((s) => <Link key={s} to={`/cari?subject=${encodeURIComponent(s)}`}>{s}{count(s) ? <small className="cnt">{count(s)} mentor</small> : null}</Link>)}
      </div>
    </section>
  )
}
