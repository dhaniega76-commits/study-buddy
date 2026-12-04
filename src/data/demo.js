// Data contoh untuk mode demo (tanpa Supabase). Hapus jika sudah tidak dipakai.
export const DEMO_BUDDIES = [
  { id: 'b1', name: 'Raka Pratama', education: 'Teknik Informatika, Universitas Brawijaya', bio: 'Suka menjelaskan algoritma dengan contoh sehari-hari.', subjects: ['Pemrograman Dasar', 'Algoritma', 'Statistika', 'Kalkulus'], levels: ['SMA', 'Universitas'], price: 60000, methods: ['online', 'offline'], rating: 4.9, sessions: 142, available: true, approval: 'approved' },
  { id: 'b2', name: 'Salsa Nurhaliza', education: 'Pendidikan Matematika, Universitas Negeri Malang', bio: 'Sabar, runtut, dan fokus ke pemahaman konsep.', subjects: ['Matematika', 'Fisika', 'Kimia'], levels: ['SD', 'SMP', 'SMA'], price: 45000, methods: ['online'], rating: 4.8, sessions: 210, available: true, approval: 'approved' },
  { id: 'b3', name: 'Dimas Aditya', education: 'Akuntansi, Universitas Brawijaya', bio: 'Membantu persiapan ujian akuntansi dan ekonomi.', subjects: ['Akuntansi', 'Ekonomi', 'Statistika'], levels: ['Universitas'], price: 70000, methods: ['offline', 'online'], rating: 4.7, sessions: 64, available: true, approval: 'approved' },
  { id: 'b4', name: 'Maria Siregar', education: 'Sastra Inggris, Universitas Negeri Malang', bio: 'Latihan speaking dan writing untuk semua jenjang.', subjects: ['Bahasa Inggris', 'Bahasa Indonesia'], levels: ['SMP', 'SMA', 'Universitas'], price: 50000, methods: ['online'], rating: 4.9, sessions: 98, available: true, approval: 'approved' },
  { id: 'b5', name: 'Hana Putri', education: 'Biologi, Universitas Brawijaya', bio: 'Belajar biologi dan kimia lewat gambar dan cerita.', subjects: ['Biologi', 'Kimia', 'Matematika'], levels: ['SMP', 'SMA'], price: 40000, methods: ['online', 'offline'], rating: 4.6, sessions: 51, available: true, approval: 'approved' },
  { id: 'b6', name: 'Bagas Wicaksono', education: 'Teknik Elektro, Universitas Brawijaya', bio: 'Kalkulus dan fisika dasar tanpa bikin pusing.', subjects: ['Kalkulus', 'Fisika', 'Algoritma'], levels: ['SMA', 'Universitas'], price: 55000, methods: ['offline'], rating: 4.5, sessions: 37, available: false, approval: 'approved' },
  { id: 'b7', name: 'Nadia Rahma', email: 'nadia.rahma@gmail.com', created_at: new Date(Date.now() - 864e5).toISOString(), education: 'Psikologi, Universitas Brawijaya', bio: 'Mendampingi belajar statistik dan metodologi.', subjects: ['Statistika'], levels: ['Universitas'], price: 45000, methods: ['online'], rating: 0, sessions: 0, available: true, approval: 'pending' },
  { id: 'b8', name: 'Yoga Prasetyo', email: 'yoga.p@gmail.com', created_at: new Date(Date.now() - 2 * 864e5).toISOString(), education: 'Fisika, Universitas Negeri Malang', bio: 'Fisika SMA dan olimpiade.', subjects: ['Fisika', 'Matematika'], levels: ['SMA'], price: 50000, methods: ['online', 'offline'], rating: 0, sessions: 0, available: true, approval: 'pending' },
]

// Jadwal contoh: 3 minggu ke depan, jam 8–20, status bervariasi per Study Buddy
export function makeDemoSlots(seed = 'x') {
  const n = [...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0)
  const out = []
  for (let d = 0; d < 21; d++) {
    for (let h = 8; h <= 20; h++) {
      const k = (d * 3 + h + n) % 7
      if (k > 4) continue
      const t = new Date(); t.setDate(t.getDate() + d); t.setHours(h, 0, 0, 0)
      out.push({ id: `s-${seed}-${d}-${h}`, starts_at: t.toISOString(), status: k === 0 ? 'booked' : k === 1 ? 'pending' : 'available' })
    }
  }
  return out
}

const day = (n, h) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.toISOString() }
const bk = (id, status, n, h, price, who, buddy, buddyId, method = 'online', note = '') => ({
  id, status, method, note, slot: { starts_at: day(n, h) }, student: { full_name: who },
  buddy: { price, profiles: { full_name: buddy } }, buddy_id: buddyId,
})
export const DEMO_BOOKINGS = [
  bk('k1', 'pending', 1, 15, 60000, 'Ayu Lestari', 'Raka Pratama', 'b1', 'online', 'Persiapan UTS kalkulus'),
  bk('k2', 'confirmed', 3, 10, 45000, 'Budi Hartono', 'Salsa Nurhaliza', 'b2', 'offline'),
  bk('k3', 'done', -2, 17, 50000, 'Ayu Lestari', 'Maria Siregar', 'b4'),
  bk('k4', 'confirmed', 0, 19, 60000, 'Ayu Lestari', 'Raka Pratama', 'b1'),
  bk('k5', 'done', -9, 15, 60000, 'Budi Hartono', 'Raka Pratama', 'b1'),
  bk('k6', 'done', -12, 10, 45000, 'Citra Dewi', 'Salsa Nurhaliza', 'b2'),
  bk('k7', 'done', -17, 17, 50000, 'Ayu Lestari', 'Maria Siregar', 'b4'),
  bk('k8', 'done', -24, 13, 70000, 'Dina Putri', 'Dimas Aditya', 'b3'),
  bk('k9', 'done', -26, 15, 60000, 'Eko Saputra', 'Raka Pratama', 'b1'),
  bk('k10', 'cancelled', -31, 10, 45000, 'Fajar Nugroho', 'Salsa Nurhaliza', 'b2'),
]
export const DEMO_NOTIFS = [
  { id: 'n1', message: 'Raka menerima permintaan sesi kamu.', created_at: new Date().toISOString() },
  { id: 'n2', message: 'Ingat: sesi besok pukul 15.00.', created_at: new Date().toISOString() },
]
export const DEMO_REVIEWS = [
  { id: 'r1', rating: 5, comment: 'Penjelasannya runtut, jadi paham dalam satu sesi.', created_at: day(-4, 10) },
  { id: 'r2', rating: 5, comment: 'Sabar dan tepat waktu. Recommended!', created_at: day(-11, 10) },
  { id: 'r3', rating: 4, comment: 'Materinya jelas, semoga ada lebih banyak latihan soal.', created_at: day(-20, 10) },
]
export const DEMO_PROFILES = [
  { id: 'u1', full_name: 'Ayu Lestari', role: 'student' }, { id: 'u2', full_name: 'Budi Hartono', role: 'student' },
  { id: 'b1', full_name: 'Raka Pratama', role: 'buddy' }, { id: 'b2', full_name: 'Salsa Nurhaliza', role: 'buddy' },
  { id: 'a1', full_name: 'Admin', role: 'admin' },
]
