import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getBuddies, getSlots, createBooking } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../hooks/useAuth.jsx'
import { SUBJECTS, rupiah, pad2 } from '../lib/constants'
import { initials } from '../components/BuddyCard.jsx'

const METHOD_LABEL = { online: 'Online (Zoom/Meet)', offline: 'Tatap muka' }
const WA = /^(\+62|62|0)8[1-9][0-9]{6,10}$/
const midnight = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const dayLabel = (d) => d.toLocaleDateString('id-ID', { weekday: 'short' })
const dayShort = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

// Booking bertahap: mapel → mentor → hari → jam → cara belajar → data kontak. Ringkasan di kanan terisi otomatis.
export default function BookingWizard() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const { data: buddies } = useAsync(getBuddies)
  const [subject, setSubject] = useState(params.get('mapel') || '')
  const [buddyId, setBuddyId] = useState(params.get('mentor') || '')
  const [day, setDay] = useState(null)
  const [slot, setSlot] = useState(null)
  const [method, setMethod] = useState(params.get('metode') || 'online')
  const [name, setName] = useState('')
  const [wa, setWa] = useState('')
  const [note, setNote] = useState('')
  const [state, setState] = useState({ status: 'idle', msg: '' })
  const slotParam = useRef(params.get('slot'))
  const { data: slots, reload } = useAsync(() => (buddyId ? getSlots(buddyId) : Promise.resolve([])), [buddyId])

  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = midnight(new Date()); d.setDate(d.getDate() + i); return d }), [])
  const buddy = (buddies || []).find((b) => b.id === buddyId)
  const mentors = (buddies || []).filter((b) => b.available && b.subjects.includes(subject))

  // Prefill dari profil & dari tautan (?mentor=&slot=)
  useEffect(() => { if (user) { setName((n) => n || user.name || ''); setWa((w) => w || user.whatsapp || '') } }, [user])
  useEffect(() => { if (buddy && !subject) setSubject(buddy.subjects[0]) }, [buddy]) // eslint-disable-line
  useEffect(() => {
    if (!slotParam.current || !slots?.length) return
    const s = slots.find((x) => x.id === slotParam.current)
    slotParam.current = null
    if (s) { setDay(midnight(s.starts_at)); setSlot(s) }
  }, [slots])

  const future = (slots || []).filter((s) => s.status === 'available' && new Date(s.starts_at) > new Date())
  const perDay = (d) => future.filter((s) => midnight(s.starts_at).getTime() === d.getTime())
  const hourSlots = day ? perDay(day) : []

  const pickSubject = (s) => { setSubject(s); if (buddy && !buddy.subjects.includes(s)) { setBuddyId(''); setDay(null); setSlot(null) } }
  const pickBuddy = (b) => { setBuddyId(b.id); setDay(null); setSlot(null); if (!b.methods.includes(method)) setMethod(b.methods[0]) }

  const waClean = wa.replace(/[\s-]/g, '')
  const missing = [!subject && 'mapel', !buddy && 'mentor', !day && 'hari', !slot && 'jam', name.trim().length < 2 && 'nama', !WA.test(waClean) && 'nomor WhatsApp yang benar'].filter(Boolean)
  const ready = missing.length === 0

  async function submit() {
    if (!user) {
      sessionStorage.setItem('sb-return', `/booking?mapel=${encodeURIComponent(subject)}&mentor=${buddyId}&slot=${slot.id}&metode=${method}`)
      return nav('/masuk/student')
    }
    if (user.role !== 'student') return setState({ status: 'err', msg: 'Masuk sebagai Student untuk memesan sesi.' })
    setState({ status: 'busy', msg: '' })
    try {
      await createBooking({ studentId: user.id, buddyId, slotId: slot.id, method, note, contactName: name.trim(), whatsapp: waClean })
      setState({ status: 'ok', msg: '' }); reload()
    } catch (e) { setState({ status: 'err', msg: e.message }) }
  }

  const when = slot ? `${dayLabel(day)}, ${dayShort(day)} · ${pad2(new Date(slot.starts_at).getHours())}–${pad2(new Date(slot.starts_at).getHours() + 1)}` : ''

  if (state.status === 'ok') return (
    <main className="container section">
      <div className="card wiz" style={{ maxWidth: 560, margin: '0 auto' }}>
        <h2>Booking terkirim</h2>
        <p className="muted">Permintaanmu untuk <b>{subject}</b> bersama <b>{buddy.name}</b> ({when}) menunggu konfirmasi. Kamu akan mendapat notifikasi, dan Study Buddy bisa menghubungi {waClean}.</p>
        <div className="row"><Link className="btn" to="/student">Lihat di dashboard</Link><button className="btn ghost" onClick={() => { setState({ status: 'idle' }); setSlot(null); setDay(null) }}>Booking lagi</button></div>
      </div>
    </main>
  )

  return (
    <main className="container section">
      <div className="wizard">
        <div className="card wiz">
          <h2>Booking sesi belajar</h2>
          <p className="muted">Ikuti dari atas ke bawah. Ringkasan di sebelah kanan terisi otomatis.</p>

          <div className="step">
            <h3>Mata pelajaran / mata kuliah</h3>
            <div className="picks">{SUBJECTS.map((s) => <button key={s} className={`pick ${subject === s ? 'on' : ''}`} onClick={() => pickSubject(s)}>{s}</button>)}</div>
          </div>

          <div className="step">
            <h3>Pilih mentor</h3>
            {!subject ? <p className="hint">Pilih mapel dulu untuk melihat mentor yang mengajar topik itu.</p>
              : !mentors.length ? <p className="hint">Belum ada mentor tersedia untuk {subject}.</p>
              : <div className="mentors">{mentors.map((b) => (
                <button key={b.id} className={`mentor ${buddyId === b.id ? 'on' : ''}`} onClick={() => pickBuddy(b)}>
                  <span className="avatar">{b.avatar ? <img src={b.avatar} alt="" /> : initials(b.name)}</span>
                  <span><b>{b.name}</b><small className="muted">★ {b.rating} · {rupiah(b.price)}/sesi</small></span>
                </button>))}</div>}
          </div>

          <div className="step">
            <h3>Pilih hari</h3>
            {!buddy && <p className="hint">Pilih mentor dulu untuk melihat hari yang tersedia.</p>}
            <div className="picks">{dates.map((d, i) => {
              const n = buddy ? perDay(d).length : 0
              return (
                <button key={i} className={`pick day ${day?.getTime() === d.getTime() ? 'on' : ''}`} disabled={!buddy || !n}
                  onClick={() => { setDay(d); setSlot(null) }} title={buddy ? `${n} jam kosong` : ''}>
                  <span>{i === 0 ? 'Hari ini' : dayLabel(d)}</span><small>{dayShort(d)}</small>
                </button>)
            })}</div>
          </div>

          <div className="step">
            <h3>Pilih jam</h3>
            {!day ? <p className="hint">Pilih hari dulu untuk melihat jam yang tersedia.</p>
              : <div className="picks">{hourSlots.map((s) => {
                const h = new Date(s.starts_at).getHours()
                return <button key={s.id} className={`pick ${slot?.id === s.id ? 'on' : ''}`} onClick={() => setSlot(s)}>{pad2(h)}–{pad2(h + 1)}</button>
              })}</div>}
          </div>

          <div className="step">
            <h3>Cara belajar</h3>
            <div className="picks">{['online', 'offline'].map((m) => (
              <button key={m} className={`pick ${method === m ? 'on' : ''}`} disabled={buddy && !buddy.methods.includes(m)} onClick={() => setMethod(m)}>{METHOD_LABEL[m]}</button>))}</div>
          </div>

          <div className="step">
            <h3>Data kontak</h3>
            <div className="form2">
              <input className="input" placeholder="Nama lengkap" value={name} onChange={(e) => setName(e.target.value)} />
              <input className="input" inputMode="tel" placeholder="Nomor WhatsApp (08…)" value={wa} onChange={(e) => setWa(e.target.value)} />
            </div>
            <input className="input" style={{ marginTop: 12 }} placeholder="Catatan untuk mentor (opsional), mis. topik yang ingin dipelajari" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

        <aside className="summary" aria-live="polite">
          <h3>Ringkasan booking</h3>
          <dl>
            <div><dt>Mapel</dt><dd className={subject ? '' : 'empty'}>{subject || 'Belum dipilih'}</dd></div>
            <div><dt>Mentor</dt><dd className={buddy ? '' : 'empty'}>{buddy ? `${buddy.name} · ${rupiah(buddy.price)}` : 'Belum dipilih'}</dd></div>
            <div><dt>Waktu</dt><dd className={slot ? '' : 'empty'}>{when || 'Belum dipilih'}</dd></div>
            <div><dt>Cara belajar</dt><dd>{METHOD_LABEL[method]}</dd></div>
          </dl>
          <button className="btn" disabled={!ready || state.status === 'busy'} onClick={submit}>{state.status === 'busy' ? 'Mengirim…' : 'Konfirmasi booking'}</button>
          {!ready && <p className="hint" style={{ margin: 0 }}>Yang masih kurang: {missing.join(', ')}.</p>}
          {ready && !user && <p className="hint" style={{ margin: 0 }}>Kamu akan diminta masuk sebagai Student dulu; pilihanmu tetap tersimpan.</p>}
          {state.status === 'err' && <p style={{ margin: 0, color: 'var(--danger)' }}>{state.msg}</p>}
        </aside>
      </div>
    </main>
  )
}
