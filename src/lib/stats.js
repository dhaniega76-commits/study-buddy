// Hitung data grafik dari daftar pemesanan. Mudah diganti dengan query agregat Supabase nanti.
const WEEK = 7 * 864e5
export const WEEK_LABELS = ['M-5', 'M-4', 'M-3', 'M-2', 'M-1', 'Ini']

export function weekly(rows, valueFn = () => 1, weeks = 6) {
  const out = Array(weeks).fill(0)
  const now = Date.now()
  rows.forEach((b) => {
    const t = new Date(b.slot?.starts_at).getTime()
    const i = Math.min(weeks - 1, Math.max(0, weeks - 1 - Math.floor((now - t) / WEEK)))
    out[i] += valueFn(b)
  })
  return out
}
export const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0)
export const sameDay = (iso) => new Date(iso).toDateString() === new Date().toDateString()
