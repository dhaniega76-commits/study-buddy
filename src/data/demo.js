// Data contoh untuk mode demo (tanpa Supabase). Hapus jika sudah tidak dipakai.
export const DEMO_BUDDIES = [
  { id: 'b1', name: 'Raka Pratama', education: 'Teknik Informatika, Universitas Brawijaya', bio: 'Suka menjelaskan algoritma dengan contoh sehari-hari.', subjects: ['Pemrograman', 'Statistika'], levels: ['SMA', 'Universitas'], price: 60000, methods: ['online', 'offline'], rating: 4.9, sessions: 142, available: true },
  { id: 'b2', name: 'Salsa Nurhaliza', education: 'Pendidikan Matematika, Universitas Negeri Malang', bio: 'Sabar, runtut, dan fokus ke pemahaman konsep.', subjects: ['Matematika', 'Fisika'], levels: ['SD', 'SMP', 'SMA'], price: 45000, methods: ['online'], rating: 4.8, sessions: 210, available: true },
  { id: 'b3', name: 'Dimas Aditya', education: 'Akuntansi, Universitas Brawijaya', bio: 'Membantu persiapan ujian akuntansi dan statistika.', subjects: ['Akuntansi', 'Statistika'], levels: ['Universitas'], price: 70000, methods: ['offline', 'online'], rating: 4.7, sessions: 64, available: false },
  { id: 'b4', name: 'Maria Siregar', education: 'Sastra Inggris, Universitas Negeri Malang', bio: 'Latihan speaking dan writing untuk semua jenjang.', subjects: ['Bahasa Inggris'], levels: ['SMP', 'SMA', 'Universitas'], price: 50000, methods: ['online'], rating: 4.9, sessions: 98, available: true },
]
const day = (n, h) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.toISOString() }
export const makeDemoSlots = () => [
  { id: 's1', starts_at: day(0, 15), status: 'available' }, { id: 's2', starts_at: day(0, 17), status: 'booked' },
  { id: 's3', starts_at: day(1, 10), status: 'available' }, { id: 's4', starts_at: day(1, 15), status: 'pending' },
  { id: 's5', starts_at: day(2, 13), status: 'available' }, { id: 's6', starts_at: day(3, 19), status: 'available' },
  { id: 's7', starts_at: day(4, 10), status: 'booked' }, { id: 's8', starts_at: day(5, 15), status: 'available' },
]
export const DEMO_BOOKINGS = [
  { id: 'k1', status: 'pending', method: 'online', note: 'Persiapan UTS kalkulus', slot: { starts_at: day(1, 15) }, student: { full_name: 'Ayu Lestari' }, buddy: { price: 60000, profiles: { full_name: 'Raka Pratama' } }, buddy_id: 'b1' },
  { id: 'k2', status: 'confirmed', method: 'offline', note: '', slot: { starts_at: day(3, 10) }, student: { full_name: 'Budi Hartono' }, buddy: { price: 45000, profiles: { full_name: 'Salsa Nurhaliza' } }, buddy_id: 'b2' },
  { id: 'k3', status: 'done', method: 'online', note: '', slot: { starts_at: day(-2, 17) }, student: { full_name: 'Ayu Lestari' }, buddy: { price: 50000, profiles: { full_name: 'Maria Siregar' } }, buddy_id: 'b4' },
]
export const DEMO_NOTIFS = [
  { id: 'n1', message: 'Raka menerima permintaan sesi kamu.', created_at: new Date().toISOString() },
  { id: 'n2', message: 'Ingat: sesi besok pukul 15.00.', created_at: new Date().toISOString() },
]

// Data tambahan agar grafik di dashboard terlihat hidup
const extra = (id, n, h, status, price, who, buddy) => ({
  id, status, method: 'online', note: '', slot: { starts_at: day(n, h) },
  student: { full_name: who }, buddy: { price, profiles: { full_name: buddy } }, buddy_id: 'b1',
})
DEMO_BOOKINGS.push(
  extra('k4', 0, 19, 'confirmed', 60000, 'Ayu Lestari', 'Raka Pratama'),
  extra('k5', -9, 15, 'done', 60000, 'Budi Hartono', 'Raka Pratama'),
  extra('k6', -12, 10, 'done', 45000, 'Citra Dewi', 'Salsa Nurhaliza'),
  extra('k7', -17, 17, 'done', 50000, 'Ayu Lestari', 'Maria Siregar'),
  extra('k8', -24, 13, 'done', 70000, 'Dina Putri', 'Dimas Aditya'),
  extra('k9', -26, 15, 'done', 60000, 'Eko Saputra', 'Raka Pratama'),
  extra('k10', -31, 10, 'cancelled', 45000, 'Fajar Nugroho', 'Salsa Nurhaliza'),
)
