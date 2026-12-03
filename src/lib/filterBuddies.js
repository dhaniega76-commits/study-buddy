// Fungsi murni: mudah dites dan mudah diubah.
export function filterBuddies(list, f) {
  const q = (f.q || '').toLowerCase()
  const out = list.filter((b) =>
    (!q || b.name.toLowerCase().includes(q) || b.subjects.some((s) => s.toLowerCase().includes(q))) &&
    (!f.subject || b.subjects.includes(f.subject)) &&
    (!f.level || b.levels.includes(f.level)) &&
    (!f.method || b.methods.includes(f.method)) &&
    (!f.maxPrice || b.price <= Number(f.maxPrice)) &&
    (!f.minRating || b.rating >= Number(f.minRating)) &&
    (!f.onlyAvailable || b.available)
  )
  const sorters = {
    rating: (a, b) => b.rating - a.rating,
    price: (a, b) => a.price - b.price,
    popular: (a, b) => b.sessions - a.sessions,
  }
  return out.sort(sorters[f.sort] || sorters.rating)
}
