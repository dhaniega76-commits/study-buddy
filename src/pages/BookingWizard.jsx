import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getBuddies, getSlots, createBooking, getPeerSessions, createPeer, joinPeer } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../hooks/useAuth.jsx'
import { useServices } from '../hooks/useServices'
import { rupiah, pad2, fmtDate } from '../lib/constants'
import { totalFor, baseFor, unitPrice, discountOf, afterDiscount, MODE_LABEL } from '../lib/services'
import { useSubjects } from '../hooks/useSubjects'
import PriceTag, { Ribbon, ServicePrices } from '../components/PriceTag.jsx'
import { initials } from '../components/BuddyCard.jsx'

const WA = /^(\+62|62|0)8[1-9][0-9]{6,10}$/
const midnight = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const dayLabel = (d) => d.toLocaleDateString('id-ID', { weekday: 'short' })
const dayShort = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const TAGS = { online: 'Student ↔ Student · Student ↔ Study Buddy', offline: 'Student ↔ Student · Student ↔ Study Buddy', accountability: 'Student ↔ Study Buddy', digital: 'Template siap pakai' }
// Booking bertahap menurut jenis layanan. Ringkasan di kanan terisi otomatis.
export default function BookingWizard() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const services = useServices()
  const { subjects: SUBJECTS, count } = useSubjects()
  const { data: buddies } = useAsync(getBuddies)
  const [service, setService] = useState(params.get('layanan') || (params.get('mentor') ? 'online' : ''))
  const [partner, setPartner] = useState('buddy')
  const [subject, setSubject] = useState(params.get('mapel') || '')
  const [buddyId, setBuddyId] = useState(params.get('mentor') || '')
  const [day, setDay] = useState(null)
  const [picked, setPicked] = useState([])
  const [pkg, setPkg] = useState(1)
  const [mode, setMode] = useState('online')
  const [people, setPeople] = useState(1)
  const [location, setLocation] = useState('')
  const [goal, setGoal] = useState('')
  const [note, setNote] = useState('')
  const [name, setName] = useState('')
  const [wa, setWa] = useState('')
  const [peerMode, setPeerMode] = useState('join')
  const [peerId, setPeerId] = useState('')
  const [pDay, setPDay] = useState(null)
  const [pHour, setPHour] = useState(19)
  const [cap, setCap] = useState(2)
  const [state, setState] = useState({ status: 'idle', msg: '' })
  const slotParam = useRef(params.get('slot'))
  const sv = services.find((s) => s.id === service)
  const isPeer = partner === 'peer' && service !== 'accountability'
  const { data: slots, reload } = useAsync(() => (buddyId && !isPeer ? getSlots(buddyId) : Promise.resolve([])), [buddyId, isPeer])
  const { data: peers, reload: reloadPeers } = useAsync(() => (isPeer ? getPeerSessions() : Promise.resolve([])), [isPeer])

  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = midnight(new Date()); d.setDate(d.getDate() + i); return d }), [])
  const buddy = (buddies || []).find((b) => b.id === buddyId)
  const modeNow = service === 'accountability' ? mode : service
  const mentors = (buddies || []).filter((b) => b.available && b.subjects.includes(subject) && b.methods.includes(modeNow))
  const offlineLike = modeNow === 'offline'
  const sessions = service === 'online' && !isPeer ? pkg : 1
  const opts = { sessions, participants: service === 'offline' ? people : 1, mode }
  const pct = discountOf(sv)
  const baseMoney = !sv ? 0 : isPeer ? sv.price : baseFor(sv, opts)
  const money = !sv ? 0 : isPeer ? afterDiscount(sv.price, pct) : totalFor(sv, opts)

  useEffect(() => { if (user) { setName((n) => n || user.name || ''); setWa((w) => w || user.whatsapp || '') } }, [user])
  useEffect(() => { if (buddy && !subject) setSubject(buddy.subjects[0]) }, [buddy]) // eslint-disable-line
  useEffect(() => {
    if (!slotParam.current || !slots?.length) return
    const s = slots.find((x) => x.id === slotParam.current); slotParam.current = null
    if (s) { setDay(midnight(s.starts_at)); setPicked([s]) }
  }, [slots])

  const future = (slots || []).filter((s) => s.status === 'available' && new Date(s.starts_at) > new Date())
  const perDay = (d) => future.filter((s) => midnight(s.starts_at).getTime() === d.getTime())
  const hourSlots = day ? perDay(day) : []

  const resetPick = () => { setBuddyId(''); setDay(null); setPicked([]) }
  const pickService = (s) => { setService(s); if (s === 'accountability') setPartner('buddy'); resetPick(); setPkg(1) }
  const pickMode = (m) => { setMode(m); resetPick() }
  const pickSubject = (s) => { setSubject(s); if (buddy && !buddy.subjects.includes(s)) resetPick(); setPeerId('') }
  const pickBuddy = (b) => { setBuddyId(b.id); setDay(null); setPicked([]) }
  const toggleHour = (s) => setPicked((p) => (p.some((x) => x.id === s.id) ? p.filter((x) => x.id !== s.id) : pkg === 1 ? [s] : p.length < pkg ? [...p, s] : p))
  const changePkg = (n) => { setPkg(n); setPicked((p) => p.slice(0, n)) }

  const waClean = wa.replace(/[\s-]/g, '')
  const myPeer = (peers || []).find((p) => p.id === peerId)
  const missing = [
    !service && 'layanan', !subject && 'mapel',
    ...(isPeer
      ? (peerMode === 'join' ? [!peerId && 'sesi yang dipilih'] : [!pDay && 'hari', offlineLike && location.trim().length < 3 && 'tempat'])
      : [!buddy && 'mentor', !day && 'hari', picked.length < sessions && (sessions > 1 ? `jam (${picked.length}/${sessions})` : 'jam'), service === 'accountability' && goal.trim().length < 5 && 'target yang ingin dicapai']),
    name.trim().length < 2 && 'nama', !WA.test(waClean) && 'nomor WhatsApp yang benar',
  ].filter(Boolean)
  const ready = missing.length === 0

  async function submit() {
    if (!user) {
      sessionStorage.setItem('sb-return', `/booking?layanan=${service}&mapel=${encodeURIComponent(subject)}${buddyId ? `&mentor=${buddyId}` : ''}${picked[0] ? `&slot=${picked[0].id}` : ''}`)
      return nav('/masuk/student')
    }
    if (user.role !== 'student') return setState({ status: 'err', msg: 'Masuk sebagai Student untuk memesan.' })
    setState({ status: 'busy', msg: '' })
    try {
      if (isPeer && peerMode === 'join') await joinPeer(peerId, user, waClean)
      else if (isPeer) {
        const startsAt = new Date(pDay); startsAt.setHours(pHour, 0, 0, 0)
        await createPeer({ service, subject, startsAt: startsAt.toISOString(), capacity: cap, whatsapp: waClean, name: name.trim(), userId: user.id, note,
          location: service === 'offline' ? location.trim() : 'Google Meet (tautan dibagikan ke peserta)' })
      } else {
        const up = unitPrice(sv, opts)
        for (const s of picked) {
          await createBooking({ studentId: user.id, buddyId, slotId: s.id, service, mode: service === 'accountability' ? mode : null, subject, packageSessions: sessions, participants: service === 'offline' ? people : 1,
            location: offlineLike ? location.trim() || 'Disepakati bersama' : null, goal: service === 'accountability' ? goal.trim() : null, unitPrice: up, note, contactName: name.trim(), whatsapp: waClean })
        }
      }
      setState({ status: 'ok', msg: '' }); reload(); reloadPeers()
    } catch (e) { setState({ status: 'err', msg: e.message }) }
  }

  const when = isPeer
    ? (peerMode === 'join' ? (myPeer ? fmtDate(myPeer.starts_at) : '') : pDay ? `${dayLabel(pDay)}, ${dayShort(pDay)} · ${pad2(pHour)}` : '')
    : picked.map((s) => { const d = new Date(s.starts_at); return `${dayLabel(d)}, ${dayShort(d)} · ${pad2(d.getHours())}–${pad2(d.getHours() + 1)}` }).join('\n')
  const withWho = isPeer ? (peerMode === 'join' ? myPeer && `Sesi ${myPeer.creator}` : 'Sesi baru (Student lain bergabung)') : buddy ? `${buddy.name}` : ''

  if (state.status === 'ok') return (
    <main className="container section">
      <div className="card wiz" style={{ maxWidth: 580, margin: '0 auto' }}>
        <h2>{isPeer ? (peerMode === 'join' ? 'Kamu bergabung!' : 'Sesi dibuat!') : 'Booking terkirim'}</h2>
        <p className="muted">
          {isPeer ? `Sesi ${sv?.name} ${subject} sudah masuk ke kalender kamu. Peserta lain bisa menghubungi lewat WhatsApp ${waClean}.`
            : `Permintaan ${sv?.name} untuk ${subject} bersama ${buddy?.name} (${picked.length} jam) menunggu konfirmasi Study Buddy. Total ${rupiah(money)}.`}
        </p>
        <div className="row"><Link className="btn" to="/student">Lihat di dashboard</Link><button className="btn ghost" onClick={() => { setState({ status: 'idle' }); setPicked([]); setDay(null); setPeerId('') }}>Booking lagi</button></div>
      </div>
    </main>
  )

  return (
    <main className="container section">
      <div className="wizard">
        <div className="card wiz">
          <h2>Booking layanan</h2>
          <p className="muted">Ikuti dari atas ke bawah. Ringkasan di sebelah kanan terisi otomatis.</p>

          <div className="step">
            <h3>Pilih layanan</h3>
            <div className="svc-grid">{services.filter((s) => s.active !== false).map((s) => {
              const body = <><Ribbon item={s} /><b>{s.name}</b><ServicePrices s={s} /><small>{s.desc}</small><em>{TAGS[s.id]}</em></>
              return s.id === 'digital'
                ? <Link key={s.id} to="/produk" className="svc">{body}</Link>
                : <button key={s.id} className={`svc ${service === s.id ? 'on' : ''}`} onClick={() => pickService(s.id)}>{body}</button>
            })}</div>
          </div>

          {(service === 'online' || service === 'offline') && (
            <div className="step">
              <h3>Belajar dengan siapa?</h3>
              <div className="picks">
                <button className={`pick ${partner === 'buddy' ? 'on' : ''}`} onClick={() => { setPartner('buddy'); resetPick() }}>Study Buddy</button>
                <button className={`pick ${partner === 'peer' ? 'on' : ''}`} onClick={() => setPartner('peer')}>Student lain</button>
              </div>
              <p className="hint" style={{ marginTop: 8 }}>{partner === 'peer' ? 'Gabung sesi belajar bersama Student lain, atau buat sesi baru dan ajak teman.' : 'Didampingi tutor yang sudah diverifikasi admin.'}</p>
            </div>
          )}

          {service && (
            <div className="step">
              <h3>Mata pelajaran / mata kuliah</h3>
              <div className="picks">{SUBJECTS.map((s) => <button key={s} className={`pick ${subject === s ? 'on' : ''}`} onClick={() => pickSubject(s)}>{s}<small className="cnt">{count(s) || '–'}</small></button>)}</div>
            </div>
          )}

          {service === 'accountability' && (
            <div className="step">
              <h3>Online atau offline?</h3>
              <div className="picks">{(sv?.options?.length ? sv.options : [{ id: 'online', price: sv?.price }, { id: 'offline', price: sv?.price }]).map((o) => (
                <button key={o.id} className={`pick ${mode === o.id ? 'on' : ''}`} onClick={() => pickMode(o.id)}>{MODE_LABEL[o.id]} · {rupiah(afterDiscount(o.price, pct))}</button>))}</div>
            </div>
          )}

          {service && !isPeer && <>
            <div className="step">
              <h3>Pilih mentor</h3>
              {!subject ? <p className="hint">Pilih mapel dulu untuk melihat mentor yang mengajar topik itu.</p>
                : !mentors.length ? <p className="hint">Belum ada mentor tersedia untuk {subject} pada layanan ini.</p>
                : <div className="mentors">{mentors.map((b) => (
                  <button key={b.id} className={`mentor ${buddyId === b.id ? 'on' : ''}`} onClick={() => pickBuddy(b)}>
                    <span className="avatar">{b.avatar ? <img src={b.avatar} alt="" /> : initials(b.name)}</span>
                    <span><b>{b.name}</b><small className="muted">★ {b.rating} · {b.sessions} sesi{b.headline ? ` · ${b.headline}` : ''}</small></span>
                  </button>))}</div>}
            </div>

            {service === 'online' && (
              <div className="step">
                <h3>Pilih paket</h3>
                <div className="picks">{(sv?.packages?.length ? sv.packages : [{ sessions: 1, price: sv?.price }]).map((p) => (
                  <button key={p.sessions} className={`pick ${pkg === p.sessions ? 'on' : ''}`} onClick={() => changePkg(p.sessions)}>{p.sessions === 1 ? 'Satu sesi' : `Paket ${p.sessions} sesi`} · {rupiah(p.price)}</button>))}</div>
                {pkg > 1 && <p className="hint" style={{ marginTop: 8 }}>Pilih {pkg} jam di bawah (boleh beda hari). Hemat {rupiah(sv.price * pkg - totalFor(sv, { sessions: pkg }))} dibanding satuan.</p>}
              </div>
            )}

            <div className="step">
              <h3>Pilih hari</h3>
              {!buddy && <p className="hint">Pilih mentor dulu untuk melihat hari yang tersedia.</p>}
              <div className="picks">{dates.map((d, i) => {
                const n = buddy ? perDay(d).length : 0
                return (
                  <button key={i} className={`pick day ${day?.getTime() === d.getTime() ? 'on' : ''}`} disabled={!buddy || !n} onClick={() => setDay(d)} title={buddy ? `${n} jam kosong` : ''}>
                    <span>{i === 0 ? 'Hari ini' : dayLabel(d)}</span><small>{dayShort(d)}</small>
                  </button>)
              })}</div>
            </div>

            <div className="step">
              <h3>Pilih jam{sessions > 1 ? ` (${picked.length}/${sessions})` : ''}</h3>
              {!day ? <p className="hint">Pilih hari dulu untuk melihat jam yang tersedia.</p>
                : <div className="picks">{hourSlots.map((s) => {
                  const h = new Date(s.starts_at).getHours()
                  return <button key={s.id} className={`pick ${picked.some((x) => x.id === s.id) ? 'on' : ''}`} onClick={() => toggleHour(s)}>{pad2(h)}–{pad2(h + 1)}</button>
                })}</div>}
            </div>

            {service === 'offline' && (
              <div className="step">
                <h3>Peserta & tempat</h3>
                <div className="form2">
                  <select className="input" value={people} onChange={(e) => setPeople(+e.target.value)}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} orang · {rupiah(sv.price * n)}</option>)}</select>
                  <input className="input" placeholder="Tempat (kafe / ruang belajar), disepakati dengan mentor" value={location} onChange={(e) => setLocation(e.target.value)} />
                </div>
              </div>
            )}
            {service === 'accountability' && offlineLike && (
              <div className="step">
                <h3>Tempat bertemu</h3>
                <input className="input" placeholder="Kafe / ruang belajar, disepakati dengan mentor" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
            )}
            {service === 'accountability' && (
              <div className="step">
                <h3>Target yang ingin dicapai</h3>
                <input className="input" placeholder="Mis. menyelesaikan bab 3 skripsi sebelum Jumat" value={goal} onChange={(e) => setGoal(e.target.value)} />
              </div>
            )}
          </>}

          {service && isPeer && subject && (
            <div className="step">
              <h3>Sesi bersama Student lain</h3>
              <div className="picks" style={{ marginBottom: 12 }}>
                <button className={`pick ${peerMode === 'join' ? 'on' : ''}`} onClick={() => setPeerMode('join')}>Gabung sesi yang ada</button>
                <button className={`pick ${peerMode === 'create' ? 'on' : ''}`} onClick={() => setPeerMode('create')}>Buat sesi baru</button>
              </div>
              {peerMode === 'join' ? (
                <div className="peers">{(peers || []).filter((p) => p.subject === subject && p.service === service && p.count < p.capacity && new Date(p.starts_at) > new Date()).map((p) => (
                  <button key={p.id} className={`peer ${peerId === p.id ? 'on' : ''}`} onClick={() => setPeerId(p.id)}>
                    <b>{p.subject} · {fmtDate(p.starts_at)}</b>
                    <span className="muted">{p.location} · {p.count}/{p.capacity} peserta · dibuat {p.creator}</span>
                    {p.note && <small className="muted">{p.note}</small>}
                  </button>))}
                  {!(peers || []).some((p) => p.subject === subject && p.service === service && p.count < p.capacity && new Date(p.starts_at) > new Date()) && <p className="hint">Belum ada sesi {subject} yang terbuka. Coba buat sesi baru.</p>}
                </div>
              ) : (
                <div className="grid">
                  <div className="picks">{dates.map((d, i) => <button key={i} className={`pick day ${pDay?.getTime() === d.getTime() ? 'on' : ''}`} onClick={() => setPDay(d)}><span>{i === 0 ? 'Hari ini' : dayLabel(d)}</span><small>{dayShort(d)}</small></button>)}</div>
                  <div className="form2">
                    <select className="input" value={pHour} onChange={(e) => setPHour(+e.target.value)}>{Array.from({ length: 17 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>Mulai {pad2(h)}</option>)}</select>
                    <select className="input" value={cap} onChange={(e) => setCap(+e.target.value)}>{[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>Maks. {n} peserta</option>)}</select>
                  </div>
                  {service === 'offline' && <input className="input" placeholder="Tempat (kafe / ruang belajar)" value={location} onChange={(e) => setLocation(e.target.value)} />}
                  <input className="input" placeholder="Topik yang akan dipelajari (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
              )}
            </div>
          )}

          {service && (
            <div className="step">
              <h3>Data kontak</h3>
              <div className="form2">
                <input className="input" placeholder="Nama lengkap" value={name} onChange={(e) => setName(e.target.value)} />
                <input className="input" inputMode="tel" placeholder="Nomor WhatsApp (08…)" value={wa} onChange={(e) => setWa(e.target.value)} />
              </div>
              {!isPeer && <input className="input" style={{ marginTop: 12 }} placeholder="Catatan untuk mentor (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />}
            </div>
          )}
        </div>

        <aside className="summary" aria-live="polite">
          <h3>Ringkasan booking</h3>
          <dl>
            <div><dt>Layanan</dt><dd className={sv ? '' : 'empty'}>{sv?.name || 'Belum dipilih'}</dd></div>
            <div><dt>Mapel</dt><dd className={subject ? '' : 'empty'}>{subject || 'Belum dipilih'}</dd></div>
            <div><dt>{isPeer ? 'Dengan' : 'Mentor'}</dt><dd className={withWho ? '' : 'empty'}>{withWho || 'Belum dipilih'}</dd></div>
            <div><dt>Waktu</dt><dd className={when ? 'pre' : 'empty'}>{when || 'Belum dipilih'}</dd></div>
            {service === 'accountability' && <div><dt>Mode</dt><dd>{MODE_LABEL[mode]}</dd></div>}
            {service === 'online' && !isPeer && <div><dt>Paket</dt><dd>{pkg === 1 ? 'Satu sesi' : `${pkg} sesi`}</dd></div>}
            {service === 'offline' && !isPeer && <div><dt>Peserta</dt><dd>{people} orang</dd></div>}
            {pct > 0 && sv && <div><dt>Diskon {pct}%{sv.discount_label ? ` · ${sv.discount_label}` : ''}</dt><dd className="save"><s>{rupiah(baseMoney)}</s> hemat {rupiah(baseMoney - money)}</dd></div>}
            <div><dt>{isPeer ? 'Biaya per orang' : 'Total biaya'}</dt><dd>{sv ? rupiah(money) : '—'}</dd></div>
          </dl>
          <button className="btn" disabled={!ready || state.status === 'busy'} onClick={submit}>
            {state.status === 'busy' ? 'Mengirim…' : isPeer ? (peerMode === 'join' ? 'Gabung sesi' : 'Buat sesi') : 'Konfirmasi booking'}</button>
          {!ready && <p className="hint" style={{ margin: 0 }}>Yang masih kurang: {missing.join(', ')}.</p>}
          {ready && !user && <p className="hint" style={{ margin: 0 }}>Kamu akan diminta masuk sebagai Student dulu; pilihanmu tetap tersimpan.</p>}
          {state.status === 'err' && <p style={{ margin: 0, color: 'var(--danger)' }}>{state.msg}</p>}
        </aside>
      </div>
    </main>
  )
}
