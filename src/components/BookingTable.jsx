import { fmtDate, rupiah } from '../lib/constants'
import { SERVICE_NAME, priceOf } from '../lib/services'
import StatusBadge from './StatusBadge.jsx'

// Tabel pemesanan generik. `actions(booking)` mengembalikan tombol per baris.
export default function BookingTable({ rows = [], who = 'buddy', actions }) {
  if (!rows.length) return <p className="muted">Belum ada pemesanan.</p>
  return (
    <table>
      <thead><tr><th>Jadwal</th><th>{who === 'student' ? 'Study Buddy' : 'Student'}</th><th>Layanan</th><th>Biaya</th><th>Status</th>{actions && <th />}</tr></thead>
      <tbody>
        {rows.map((b) => (
          <tr key={b.id}>
            <td>{fmtDate(b.slot?.starts_at)}</td>
            <td>{who === 'student' ? b.buddy?.profiles?.full_name : b.student?.full_name}</td>
            <td>{SERVICE_NAME[b.service] || b.method}{b.subject ? <small className="muted" style={{ display: 'block' }}>{b.subject}</small> : null}</td>
            <td>{rupiah(priceOf(b))}</td>
            <td><StatusBadge status={b.status} /></td>
            {actions && <td className="row">{actions(b)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
