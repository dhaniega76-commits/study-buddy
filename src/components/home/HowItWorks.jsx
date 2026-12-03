const STEPS = [
  ['Cari', 'Ketik mata pelajaran atau mata kuliah yang kamu butuhkan.'],
  ['Pilih jadwal', 'Lihat profil dan tarif, lalu pilih jam yang masih kosong.'],
  ['Ajukan sesi', 'Study Buddy menerima atau menolak. Kamu dapat konfirmasi.'],
  ['Belajar', 'Sesi berjalan online atau offline sesuai kesepakatan.'],
  ['Beri ulasan', 'Nilai sesi supaya Study Buddy lain ikut terbantu.'],
]
// Nomor dibuat otomatis oleh CSS (.steps) karena isinya memang berurutan
export default function HowItWorks() {
  return (
    <section id="cara-kerja" className="container section">
      <h2>Cara kerja</h2>
      <div className="grid cols-5 steps">
        {STEPS.map(([t, d]) => <div className="card" key={t}><h3>{t}</h3><p className="muted">{d}</p></div>)}
      </div>
    </section>
  )
}
