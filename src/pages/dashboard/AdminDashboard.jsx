import { useState } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { getAdminStats, getBookings, setBookingStatus, getBuddies, setBuddyField } from '../../lib/api'
import { weekly } from '../../lib/stats'
import { rupiah } from '../../lib/constants'
import DashboardShell from '../../components/dash/DashboardShell.jsx'
import { Panel, Greeting, StatTile, BarChart, Ring, MiniList, statusRings } from '../../components/dash/widgets.jsx'
import BookingTable from '../../components/BookingTable.jsx'

const TABS = [
  { key: 'home', label: 'Ringkasan', icon: 'home' },
  { key: 'pesan', label: 'Pemesanan', icon: 'list' },
  { key: 'buddy', label: 'Study Buddy', icon: 'users' },
]

export default function AdminDashboard() {
  const [tab, setTab] = useState('home')
  const { data: s } = useAsync(getAdminStats)
  const { data, reload } = useAsync(() => getBookings('admin'))
  const { data: buddies, reload: reloadBuddies } = useAsync(getBuddies)
  const rows = data || []
  const act = async (id, st) => { await setBookingStatus(id, st); reload() }
  const toggle = async (b) => { await setBuddyField(b.id, { available: !b.available }); reloadBuddies() }
  const paid = rows.filter((b) => ['confirmed', 'done'].includes(b.status))
  const top = [...(buddies || [])].sort((a, b) => b.sessions - a.sessions).slice(0, 5)

  return (
    <DashboardShell role="admin" roleLabel="Admin" tabs={TABS} active={tab} onTab={setTab}>
      {tab === 'home' && s && <>
        <Greeting title="Ringkasan platform" text={`${s.pending} pemesanan menunggu konfirmasi.`}
          action={<button className="btn sm" onClick={() => setTab('pesan')}>Kelola pemesanan</button>} />
        <div className="tiles">
          <StatTile label="Pengguna" value={s.users} />
          <StatTile label="Study Buddy" value={s.buddies} />
          <StatTile label="Pemesanan" value={s.bookings} />
          <StatTile label="Total transaksi" value={rupiah(s.total)} />
        </div>
        <div className="dash-cols">
          <div className="stack">
            <div className="split">
              <Panel title="Transaksi per minggu"><BarChart values={weekly(paid, (b) => b.buddy?.price || 0)} format={(v) => Math.round(v / 1000) + 'rb'} /></Panel>
              <Panel title="Status pemesanan"><div className="rings">{statusRings(rows).map((r) => <Ring key={r.label} {...r} />)}</div></Panel>
            </div>
            <Panel title="Menunggu konfirmasi"><div className="table-wrap"><BookingTable rows={rows.filter((b) => b.status === 'pending')} /></div></Panel>
          </div>
          <Panel title="Study Buddy teratas">
            <MiniList items={top.map((b) => ({ id: b.id, title: b.name, sub: `${b.sessions} sesi`, right: <span>★ {b.rating}</span> }))} />
          </Panel>
        </div>
      </>}
      {tab === 'pesan' && <Panel><div className="table-wrap"><BookingTable rows={rows}
        actions={(b) => b.status === 'pending' && <button className="btn sm danger" onClick={() => act(b.id, 'cancelled')}>Batalkan</button>} /></div></Panel>}
      {tab === 'buddy' && <Panel title="Manajemen profil Study Buddy"><div className="table-wrap"><table>
        <thead><tr><th>Nama</th><th>Tarif</th><th>Rating</th><th>Status</th><th /></tr></thead>
        <tbody>{(buddies || []).map((b) => <tr key={b.id}><td>{b.name}</td><td>{rupiah(b.price)}</td><td>{b.rating}</td>
          <td>{b.available ? 'Aktif' : 'Nonaktif'}</td>
          <td><button className="btn sm ghost" onClick={() => toggle(b)}>{b.available ? 'Nonaktifkan' : 'Aktifkan'}</button></td></tr>)}</tbody>
      </table></div></Panel>}
    </DashboardShell>
  )
}
