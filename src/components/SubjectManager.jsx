import { useState } from 'react'
import { getSubjectCatalog, getBuddies, addSubject, setSubjectStatus, removeSubject } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { resetSubjects, countMentors } from '../hooks/useSubjects'
import { Panel } from './dash/widgets.jsx'

const tidy = (s) => s.trim().replace(/\s+/g, ' ').replace(/^./, (c) => c.toUpperCase())

// Admin mengatur mapel / mata kuliah yang tampil untuk Student.
// Tampil = dikonfirmasi admin (aktif) ATAU sudah diajar Study Buddy yang disetujui — kecuali disembunyikan.
export default function SubjectManager() {
  const { data: catalog, reload: reloadC } = useAsync(getSubjectCatalog)
  const { data: buddies } = useAsync(() => getBuddies(false))
  const [name, setName] = useState('')
  const cat = catalog || []
  const names = [...new Set([...cat.map((c) => c.name), ...(buddies || []).flatMap((b) => b.subjects || [])])].sort((a, b) => a.localeCompare(b, 'id'))
  const row = (n) => { const c = cat.find((x) => x.name === n); return { n, c, mentors: countMentors(buddies || [], n), hidden: c?.status === 'hidden' } }
  const act = async (fn) => { await fn(); resetSubjects(); reloadC() }

  return (
    <div className="stack">
      <Panel title="Tambah mapel / mata kuliah">
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (tidy(name)) act(() => addSubject(tidy(name))).then(() => setName('')) }}>
          <input className="input" style={{ maxWidth: 320 }} placeholder="mis. Manajemen Keuangan" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn">Tambah</button>
        </form>
        <p className="muted" style={{ marginBottom: 0 }}>Yang tampil untuk Student: mapel yang kamu konfirmasi di sini, atau yang sudah diajar Study Buddy. Sembunyikan untuk menghilangkannya.</p>
      </Panel>
      <Panel title={`Daftar mapel (${names.length})`}>
        <div className="table-wrap"><table>
          <thead><tr><th>Mapel / mata kuliah</th><th>Sumber</th><th>Mentor</th><th>Tampil ke Student</th><th /></tr></thead>
          <tbody>{names.map((n) => { const r = row(n); return (
            <tr key={n}><td><b>{n}</b></td>
              <td>{r.c ? 'Dikonfirmasi admin' : 'Otomatis (ada Study Buddy)'}</td>
              <td>{r.mentors}</td>
              <td>{r.hidden ? <span className="badge booked">Disembunyikan</span> : <span className="badge available">Tampil</span>}</td>
              <td className="row">
                {r.hidden ? <button className="btn sm" onClick={() => act(() => setSubjectStatus(n, 'active'))}>Tampilkan</button>
                  : <button className="btn sm ghost" onClick={() => act(() => setSubjectStatus(n, 'hidden'))}>Sembunyikan</button>}
                {r.c && <button className="btn sm danger" onClick={() => act(() => removeSubject(n))}>Hapus</button>}
              </td></tr>) })}</tbody>
        </table></div>
      </Panel>
    </div>
  )
}
