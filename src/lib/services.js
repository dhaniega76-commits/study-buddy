// Katalog layanan & harga bawaan. Admin mengubah harga, opsi, dan diskon lewat tab "Layanan & harga" (tabel `services`);
// nilai di bawah dipakai sebagai cadangan bila tabel belum ada.
export const DEFAULT_SERVICES = [
  { id: 'online', name: 'Online service', partner: 'both', unit: 'sesi', price: 29000, active: true,
    desc: 'Pendampingan belajar melalui Google Meet atau platform konferensi video. Bisa dengan Student lain atau Study Buddy.',
    packages: [{ sessions: 1, price: 29000 }, { sessions: 4, price: 108000 }, { sessions: 8, price: 208000 }], options: [] },
  { id: 'offline', name: 'Offline service', partner: 'both', unit: 'orang/sesi', price: 75000, active: true,
    desc: 'Sesi belajar bersama di tempat yang disepakati, seperti kafe atau ruang belajar. Bisa dengan Student lain atau Study Buddy.', packages: [], options: [] },
  { id: 'accountability', name: 'One-on-one accountability', partner: 'buddy', unit: 'sesi', price: 59000, active: true,
    desc: 'Pendampingan personal untuk membantu kamu menyelesaikan target. Khusus dengan Study Buddy, secara online atau offline.', packages: [],
    options: [{ id: 'online', label: 'Online', price: 59000 }, { id: 'offline', label: 'Offline (tatap muka)', price: 59000 }] },
  { id: 'digital', name: 'Digital products', partner: 'none', unit: 'template', price: 15000, active: true,
    desc: 'Template jadwal belajar, planner, dan tracker produktivitas.', packages: [], options: [] },
]
export const SERVICE_NAME = Object.fromEntries(DEFAULT_SERVICES.map((s) => [s.id, s.name]))
export const SESSION_SERVICES = ['online', 'offline', 'accountability']
export const MODE_LABEL = { online: 'Online', offline: 'Offline (tatap muka)' }

/* ---------- Diskon (berlaku untuk layanan maupun produk) ---------- */
// Tanggal berakhir dianggap berlaku sampai akhir hari itu
const endOf = (d) => (String(d).length <= 10 ? new Date(`${d}T23:59:59`) : new Date(d))
// Persen diskon yang sedang aktif (0 jika kosong / sudah lewat tanggalnya)
export const discountOf = (x) => {
  const p = Number(x?.discount_percent) || 0
  if (p <= 0) return 0
  if (x.discount_until && endOf(x.discount_until) < new Date()) return 0
  return Math.min(p, 90)
}
export const afterDiscount = (price, pct) => (pct ? Math.round((price * (100 - pct)) / 100 / 100) * 100 : price)
export const daysLeft = (x) => (x?.discount_until ? Math.max(0, Math.ceil((endOf(x.discount_until) - Date.now()) / 864e5)) : null)

/* ---------- Harga ---------- */
const optionPrice = (service, mode) => service.options?.find((o) => o.id === mode)?.price ?? service.options?.[0]?.price ?? service.price
// Harga sebelum diskon
export function baseFor(service, { sessions = 1, participants = 1, mode } = {}) {
  if (!service) return 0
  if (service.id === 'online') return service.packages?.find((p) => p.sessions === sessions)?.price ?? service.price * sessions
  if (service.id === 'offline') return service.price * participants * sessions
  if (service.id === 'accountability') return optionPrice(service, mode) * sessions
  return service.price * sessions
}
// Total yang dibayar (sudah dipotong diskon)
export const totalFor = (service, opts) => afterDiscount(baseFor(service, opts), discountOf(service))
// Harga per sesi yang disimpan di tiap baris pemesanan (paket dibagi rata)
export const unitPrice = (service, opts) => Math.round(totalFor(service, opts) / (opts?.sessions || 1))
// Pendapatan/biaya sebuah pemesanan (cadangan ke tarif lama Study Buddy)
export const priceOf = (b) => b?.total_price ?? b?.buddy?.price ?? 0
// Harga "mulai dari" Study Buddy (sudah diskon) berdasarkan layanan yang ia tawarkan
export function startingPrice(buddy, services) {
  const offered = (services || DEFAULT_SERVICES).filter((s) => s.active !== false && s.partner !== 'none' && (s.id === 'accountability' ? (s.options?.some((o) => (buddy.methods || []).includes(o.id)) ?? true) : (buddy.methods || []).includes(s.id)))
  if (!offered.length) return buddy.price || 0
  return Math.min(...offered.map((s) => afterDiscount(s.id === 'accountability' ? Math.min(...(s.options?.length ? s.options.filter((o) => (buddy.methods || []).includes(o.id)).map((o) => o.price) : [s.price])) : s.price, discountOf(s))))
}
