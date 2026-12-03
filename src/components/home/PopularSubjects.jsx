import { Link } from 'react-router-dom'
import { SUBJECTS } from '../../lib/constants'

export default function PopularSubjects() {
  return (
    <section className="container section">
      <h2>Mata pelajaran populer</h2>
      <div className="subjects">
        {SUBJECTS.map((s) => <Link key={s} to={`/cari?subject=${encodeURIComponent(s)}`}>{s}</Link>)}
      </div>
    </section>
  )
}
