export const LEVELS = ['SD', 'SMP', 'SMA', 'Universitas']
export const SUBJECTS = ['Matematika', 'Fisika', 'Kimia', 'Biologi', 'Bahasa Inggris', 'Bahasa Indonesia', 'Kalkulus', 'Statistika', 'Pemrograman Dasar', 'Akuntansi', 'Ekonomi', 'Algoritma']
export const METHODS = ['online', 'offline']
export const SORTS = { rating: 'Rating tertinggi', price: 'Harga terendah', popular: 'Terpopuler' }
export const STATUS_LABEL = {
  available: 'Kosong', booked: 'Terisi', pending: 'Menunggu',
  confirmed: 'Dikonfirmasi', rejected: 'Ditolak', cancelled: 'Dibatalkan', done: 'Selesai',
}
export const rupiah = (n) => 'Rp' + Number(n).toLocaleString('id-ID')
export const fmtDate = (iso) =>
  new Date(iso).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const pad2 = (h) => String(h).padStart(2, '0') + '.00'
export const hourRange = (iso) => { const h = new Date(iso).getHours(); return `${pad2(h)}–${pad2(h + 1)}` }
