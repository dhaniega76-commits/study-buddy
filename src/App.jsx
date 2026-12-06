import { Routes, Route, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import Sky from './components/Sky.jsx'
import Footer from './components/Footer.jsx'
import Protected from './components/Protected.jsx'
import Home from './pages/Home.jsx'
import Directory from './pages/Directory.jsx'
import BuddyProfile from './pages/BuddyProfile.jsx'
import Login from './pages/Login.jsx'
import BookingWizard from './pages/BookingWizard.jsx'
import ProductStore from './pages/ProductStore.jsx'
import StudentDashboard from './pages/dashboard/StudentDashboard.jsx'
import BuddyDashboard from './pages/dashboard/BuddyDashboard.jsx'
import AdminDashboard from './pages/dashboard/AdminDashboard.jsx'

// Peta semua halaman. Tambah halaman baru cukup 1 baris <Route>.
const DASH = ['/student', '/study-buddy', '/admin']

export default function App() {
  const { pathname } = useLocation()
  const inDash = DASH.some((p) => pathname.startsWith(p)) // dashboard punya navigasi sendiri
  return (
    <div className={`app ${inDash ? '' : pathname === '/' ? 'scene-full' : 'scene-compact'}`}>
      {!inDash && <Sky full={pathname === '/'} />}
      {!inDash && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cari" element={<Directory />} />
        <Route path="/booking" element={<BookingWizard />} />
        <Route path="/produk" element={<ProductStore />} />
        <Route path="/buddy/:id" element={<BuddyProfile />} />
        <Route path="/masuk" element={<Login />} />
        <Route path="/masuk/:peran" element={<Login />} />
        <Route path="/student" element={<Protected role="student"><StudentDashboard /></Protected>} />
        <Route path="/study-buddy" element={<Protected role="buddy"><BuddyDashboard /></Protected>} />
        <Route path="/admin" element={<Protected role="admin"><AdminDashboard /></Protected>} />
      </Routes>
      {!inDash && <Footer />}
    </div>
  )
}
