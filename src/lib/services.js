// Katalog layanan & harga bawaan. Admin bisa mengubah harga lewat tab "Layanan" (tabel `services`);
// nilai di bawah dipakai sebagai cadangan bila tabel belum ada.
export const DEFAULT_SERVICES = [
  { id: 'online', name: 'Online service', partner: 'both', unit: 'sesi', price: 29000, active: true,
    desc: 'Pendampingan belajar melalui Google Meet atau platform konferensi video. Bisa dengan Student lain atau Study Buddy.',
    packages: [{ sessions: 1, price: 29000 }, { sessions: 4, price: 108000 }, { sessions: 8, price: 208000 }] },
  { id: 'offline', name: 'Offline service', partner: 'both', unit: 'orang/sesi', price: 75000, active: true,
    desc: 'Sesi belajar bersama di tempat yang disepakati, seperti kafe atau ruang belajar. Bisa dengan Student lain atau Study Buddy.', packages: [] },
  { id: 'accountability', name: 'One-on-one accountability', partner: 'buddy', unit: 'sesi', price: 59000, active: true,
    desc: 'Pendampingan personal untuk membantu kamu menyelesaikan target. Khusus dengan Study Buddy.', packages: [] },
  { id: 'digital', name: 'Digital products', partner: 'none', unit: 'template', price: 15000, active: true,
    desc: 'Template jadwal belajar, planner, dan tracker produktivitas.', packages: [] },
]
export const SERVICE_NAME = Object.fromEntries(DEFAULT_SERVICES.map((s) => [s.id, s.name]))
export const SESSION_SERVICES = ['online', 'offline', 'accountability']

// Total biaya sebuah pemesanan sesi
export function totalFor(service, { sessions = 1, participants = 1 } = {}) {
  if (!service) return 0
  if (service.id === 'online') return service.packages?.find((p) => p.sessions === sessions)?.price ?? service.price * sessions
  if (service.id === 'offline') return service.price * participants * sessions
  return service.price * sessions
}
// Harga per sesi yang disimpan di tiap baris pemesanan (paket dibagi rata)
export const unitPrice = (service, opts) => Math.round(totalFor(service, opts) / (opts?.sessions || 1))
// Pendapatan/biaya sebuah pemesanan (cadangan ke tarif lama Study Buddy)
export const priceOf = (b) => b?.total_price ?? b?.buddy?.price ?? 0
// Harga "mulai dari" Study Buddy berdasarkan layanan yang ia tawarkan
export function startingPrice(buddy, services) {
  const offered = (services || DEFAULT_SERVICES).filter((s) => s.active !== false && s.partner !== 'none' && (s.id === 'accountability' || (buddy.methods || []).includes(s.id)))
  return offered.length ? Math.min(...offered.map((s) => s.price)) : buddy.price || 0
}
