import { fmtDate, rupiah } from '../lib/constants'
import StatusBadge from './StatusBadge.jsx'

// Tabel pemesanan generik. `actions(booking)` mengembalikan tombol per baris.
export default function BookingTable({ rows = [], who = 'buddy', actions }) {
  if (!rows.length) return <p className="muted">Belum ada pemesanan.</p>
  return (
    <table>
      <thead><tr><th>Jadwal</th><th>{who === 'student' ? 'Study Buddy' : 'Student'}</th><th>Metode</th><th>Tarif</th><th>Status</th>{actions && <th />}</tr></thead>
      <tbody>
        {rows.map((b) => (
          <tr key={b.id}>
            <td>{fmtDate(b.slot?.starts_at)}</td>
            <td>{who === 'student' ? b.buddy?.profiles?.full_name : b.student?.full_name}</td>
            <td>{b.method}</td>
            <td>{rupiah(b.buddy?.price || 0)}</td>
            <td><StatusBadge status={b.status} /></td>
            {actions && <td className="row">{actions(b)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
