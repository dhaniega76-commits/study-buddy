import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import Logo from './Logo.jsx'

// Ditampilkan kepada Study Buddy yang belum disetujui admin (atau ditolak)
export default function PendingApproval({ status }) {
  const { user, signOut, refresh } = useAuth()
  const [checked, setChecked] = useState(false)
  const rejected = status === 'rejected'
  // Periksa status otomatis tiap 15 detik; begitu admin menyetujui, dashboard terbuka sendiri
  useEffect(() => { const id = setInterval(refresh, 15000); return () => clearInterval(id) }, []) // eslint-disable-line
  return (
    <main className="container pending-page">
      <div className="row spread" style={{ marginBottom: 24 }}>
        <Link to="/" className="logo" aria-label="imhere buddy — beranda"><Logo /></Link>
        <ThemeToggle />
      </div>
      <div className="card pending-box">
        <span className={`badge ${rejected ? 'booked' : 'pending'}`}>{rejected ? 'Ditolak' : 'Menunggu persetujuan'}</span>
        <h2>{rejected ? 'Pendaftaran Study Buddy belum disetujui' : 'Akunmu sedang ditinjau admin'}</h2>
        <p className="muted">
          {rejected
            ? 'Admin belum dapat menyetujui akun ini. Hubungi admin Study Buddy bila ada kekeliruan.'
            : `Halo ${user?.name || ''}! Study Buddy baru perlu disetujui admin sebelum dapat membuka jadwal dan menerima pesanan. Admin menyetujui langsung di dashboard webnya (tidak ada email persetujuan). Halaman ini memeriksa statusmu otomatis, jadi tidak perlu muat ulang.`}
        </p>
        <div className="row">
          <button className="btn" onClick={async () => { await refresh(); setChecked(true) }}>Cek status</button>
          <button className="btn ghost" onClick={signOut}>Keluar</button>
        </div>
        {checked && <p className="muted" style={{ margin: 0 }}>Status terbaru: belum ada perubahan.</p>}
      </div>
    </main>
  )
}
