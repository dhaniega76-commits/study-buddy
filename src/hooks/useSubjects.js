import { useEffect, useState } from 'react'
import { getSubjectCatalog, getBuddies } from '../lib/api'
import { DEMO_SUBJECTS } from '../data/demo'

// Mapel yang tampil untuk Student = yang dikonfirmasi admin (aktif) ATAU sudah diajar Study Buddy yang disetujui, kecuali yang disembunyikan admin.
export function visibleSubjects(catalog, buddies) {
  const hidden = new Set(catalog.filter((c) => c.status === 'hidden').map((c) => c.name))
  const names = new Set([...catalog.filter((c) => c.status === 'active').map((c) => c.name), ...buddies.flatMap((b) => b.subjects || [])])
  return [...names].filter((n) => !hidden.has(n)).sort((a, b) => a.localeCompare(b, 'id'))
}
export const countMentors = (buddies, name) => buddies.filter((b) => b.available && (b.subjects || []).includes(name)).length

let cache = null
export const resetSubjects = () => { cache = null }

export function useSubjects() {
  const [state, setState] = useState(cache || { subjects: DEMO_SUBJECTS.map((s) => s.name), buddies: [] })
  useEffect(() => {
    if (cache) return
    Promise.all([getSubjectCatalog(), getBuddies()]).then(([catalog, buddies]) => { cache = { subjects: visibleSubjects(catalog, buddies), buddies }; setState(cache) })
  }, [])
  return { subjects: state.subjects, count: (n) => countMentors(state.buddies, n) }
}
