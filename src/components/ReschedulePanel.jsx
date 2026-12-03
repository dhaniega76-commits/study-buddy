import { useState } from 'react'
import { getSlots, rescheduleBooking } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { fmtDate } from '../lib/constants'
import SlotCalendar from './SlotCalendar.jsx'

// Panel "Ubah jadwal": Student memilih slot kosong baru milik Study Buddy yang sama
export default function ReschedulePanel({ booking, onDone, onClose }) {
  const { data: slots } = useAsync(() => getSlots(booking.buddy_id), [booking.id])
  const [slot, setSlot] = useState(null)
  const [err, setErr] = useState('')

  async function save() {
    try { await rescheduleBooking(booking.id, slot.id); onDone() }
    catch (e) { setErr(e.message) }
  }
  return (
    <div className="panel">
      <div className="panel-head">
        <h3>Ubah jadwal — {booking.buddy?.profiles?.full_name}</h3>
        <button className="btn sm ghost" onClick={onClose}>Tutup</button>
      </div>
      <p className="muted">Jadwal saat ini: {fmtDate(booking.slot?.starts_at)}. Pilih jam kosong baru; pesanan akan menunggu konfirmasi lagi.</p>
      <SlotCalendar slots={slots || []} onPick={setSlot} selected={slot?.id} />
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn sm" disabled={!slot} onClick={save}>Ajukan jadwal baru</button>
        {slot && <span className="muted">{fmtDate(slot.starts_at)}</span>}
        {err && <span style={{ color: 'var(--danger)' }}>{err}</span>}
      </div>
    </div>
  )
}
