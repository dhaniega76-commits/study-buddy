// Semua komunikasi ke Supabase ada di SINI. Halaman tidak memanggil supabase langsung.
// Mode demo (tanpa .env) memakai data di memori supaya semua tombol tetap terasa hidup.
import { createClient } from '@supabase/supabase-js'
import { supabase, isDemo, supabaseUrl, supabaseKey } from './supabase'
import { DEMO_BUDDIES, DEMO_BOOKINGS, DEMO_NOTIFS, DEMO_REVIEWS, DEMO_PROFILES, makeDemoSlots } from '../data/demo'

const flat = (b) => ({ ...b, name: b.profiles?.full_name, avatar: b.profiles?.avatar_url, email: b.profiles?.email ?? b.email, created_at: b.profiles?.created_at ?? b.created_at })
const ok = ({ data, error }) => { if (error) throw error; return data }
const BUDDY_SELECT = '*, profiles(full_name, avatar_url)'
const BUDDY_SELECT_ADMIN = '*, profiles(full_name, avatar_url, email, created_at)'
const HOUR = 3600e3

/* ---------- Study Buddy ---------- */
// Publik: hanya Study Buddy yang sudah disetujui. all=true (admin): semua status.
export async function getBuddies(all = false) {
  if (isDemo) return DEMO_BUDDIES.filter((b) => all || b.approval === 'approved').map((b) => ({ ...b }))
  let q = supabase.from('buddy_profiles').select(all ? BUDDY_SELECT_ADMIN : BUDDY_SELECT)
  if (!all) q = q.eq('approval', 'approved')
  let res = await q
  if (res.error) { // skema lama (kolom approval/email belum ada): ambil tanpa filter
    res = await supabase.from('buddy_profiles').select(BUDDY_SELECT)
  }
  return ok(res).map(flat)
}
export async function setApproval(id, approval) {
  if (isDemo) { const b = DEMO_BUDDIES.find((x) => x.id === id); if (b) b.approval = approval; return }
  ok(await supabase.from('buddy_profiles').update({ approval }).eq('id', id))
}
export async function getBuddy(id) {
  if (isDemo) return { ...DEMO_BUDDIES.find((b) => b.id === id) }
  return flat(ok(await supabase.from('buddy_profiles').select(BUDDY_SELECT).eq('id', id).single()))
}
export async function setBuddyField(id, patch) {
  if (isDemo) return Object.assign(DEMO_BUDDIES.find((b) => b.id === id) || {}, patch)
  ok(await supabase.from('buddy_profiles').update(patch).eq('id', id))
}
// Admin menambah Study Buddy. Akun dibuat lewat klien sementara (tanpa sesi) agar admin tidak ikut logout.
export async function createBuddy(f) {
  if (isDemo) {
    DEMO_BUDDIES.push({ id: 'b' + Date.now(), name: f.name, education: f.education, bio: f.bio, subjects: f.subjects,
      levels: f.levels, methods: f.methods, price: f.price, rating: 0, sessions: 0, available: true, approval: 'approved' })
    return
  }
  const temp = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { data, error } = await temp.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name, role: 'buddy' } } })
  if (error) throw error
  if (!data.user || data.user.identities?.length === 0) throw new Error('Email sudah terdaftar.')
  const patch = { education: f.education, bio: f.bio, subjects: f.subjects, levels: f.levels, methods: f.methods, price: f.price }
  let res = await supabase.from('buddy_profiles').update({ ...patch, approval: 'approved' }).eq('id', data.user.id) // dibuat admin = langsung disetujui
  if (res.error) res = await supabase.from('buddy_profiles').update(patch).eq('id', data.user.id) // skema lama tanpa kolom approval
  ok(res)
}

/* ---------- Jadwal (slot) ---------- */
const demoSlots = {}
const slotsFor = (id) => (demoSlots[id] ||= makeDemoSlots(id))
const findDemoSlot = (id) => Object.values(demoSlots).flat().find((s) => s.id === id)

export async function getSlots(buddyId) {
  if (isDemo) return [...slotsFor(buddyId)]
  return ok(await supabase.from('availability_slots').select('*').eq('buddy_id', buddyId)
    .gte('starts_at', new Date(Date.now() - 24 * HOUR).toISOString()).order('starts_at'))
}
// Buka banyak jam sekaligus: list = array ISO string awal jam
export async function addSlots(buddyId, list) {
  if (isDemo) {
    const arr = slotsFor(buddyId)
    list.forEach((iso, i) => { if (!arr.some((s) => new Date(s.starts_at).getTime() === new Date(iso).getTime())) arr.push({ id: `n-${Date.now()}-${i}`, starts_at: iso, status: 'available' }) })
    return
  }
  const rows = list.map((s) => ({ buddy_id: buddyId, starts_at: s, ends_at: new Date(new Date(s).getTime() + HOUR).toISOString() }))
  ok(await supabase.from('availability_slots').upsert(rows, { onConflict: 'buddy_id,starts_at', ignoreDuplicates: true }))
}
export async function removeSlot(id) {
  if (isDemo) { Object.values(demoSlots).forEach((a) => { const i = a.findIndex((s) => s.id === id); if (i >= 0) a.splice(i, 1) }); return }
  ok(await supabase.from('availability_slots').delete().eq('id', id))
}
export async function setSlotStatus(id, status) {
  if (isDemo) { const s = findDemoSlot(id); if (s) s.status = status; return }
  ok(await supabase.from('availability_slots').update({ status }).eq('id', id))
}

/* ---------- Pemesanan ---------- */
const SLOT_OF = { pending: 'pending', confirmed: 'booked', done: 'booked', rejected: 'available', cancelled: 'available' }

// Status slot di mode Supabase diatur trigger (supabase/schema.sql)
export async function createBooking(b) {
  if (isDemo) {
    const slot = findDemoSlot(b.slotId), buddy = DEMO_BUDDIES.find((x) => x.id === b.buddyId)
    if (slot) slot.status = 'pending'
    DEMO_BOOKINGS.unshift({ id: 'k' + Date.now(), status: 'pending', method: b.method, note: b.note || '', slot_id: b.slotId,
      slot: { starts_at: slot?.starts_at }, student: { full_name: b.contactName || 'Student' }, whatsapp: b.whatsapp,
      buddy: { price: buddy?.price, profiles: { full_name: buddy?.name } }, buddy_id: b.buddyId })
    return
  }
  ok(await supabase.from('bookings').insert({
    student_id: b.studentId, buddy_id: b.buddyId, slot_id: b.slotId, method: b.method, note: b.note,
    contact_name: b.contactName, whatsapp: b.whatsapp,
  }))
}
export async function getBookings(role, userId) {
  if (isDemo) return DEMO_BOOKINGS.filter((b) => role !== 'buddy' || b.buddy_id === userId).map((b) => ({ ...b }))
  let q = supabase.from('bookings').select(
    '*, slot:availability_slots(starts_at), student:profiles!student_id(full_name), buddy:buddy_profiles!buddy_id(price, profiles(full_name))'
  ).order('created_at', { ascending: false })
  if (role === 'student') q = q.eq('student_id', userId)
  if (role === 'buddy') q = q.eq('buddy_id', userId)
  return ok(await q)
}
export async function setBookingStatus(id, status) {
  if (isDemo) {
    const b = DEMO_BOOKINGS.find((x) => x.id === id)
    if (b) { b.status = status; const s = b.slot_id && findDemoSlot(b.slot_id); if (s) s.status = SLOT_OF[status] }
    return
  }
  ok(await supabase.from('bookings').update({ status }).eq('id', id))
}
// Ubah jadwal: pesanan pindah ke slot lain dan kembali "Menunggu" (fungsi SQL reschedule_booking)
export async function rescheduleBooking(bookingId, slotId) {
  if (isDemo) {
    const b = DEMO_BOOKINGS.find((x) => x.id === bookingId), n = findDemoSlot(slotId)
    if (b && n) { const o = b.slot_id && findDemoSlot(b.slot_id); if (o) o.status = 'available'; n.status = 'pending'; b.slot_id = slotId; b.slot = { starts_at: n.starts_at }; b.status = 'pending' }
    return
  }
  const { error } = await supabase.rpc('reschedule_booking', { p_booking: bookingId, p_slot: slotId })
  if (error) throw error
}

/* ---------- Ulasan, favorit, notifikasi ---------- */
export async function addReview(bookingId, buddyId, rating, comment) {
  if (isDemo) return DEMO_REVIEWS.unshift({ id: 'r' + Date.now(), rating, comment, created_at: new Date().toISOString() })
  ok(await supabase.from('reviews').insert({ booking_id: bookingId, buddy_id: buddyId, rating, comment }))
}
export async function getReviews(buddyId) {
  if (isDemo) return [...DEMO_REVIEWS]
  return ok(await supabase.from('reviews').select('id, rating, comment, created_at').eq('buddy_id', buddyId).order('created_at', { ascending: false }).limit(10))
}
const demoFav = new Set(['b1', 'b2'])
export async function getFavorites(userId) {
  if (isDemo) return DEMO_BUDDIES.filter((b) => demoFav.has(b.id))
  const rows = ok(await supabase.from('favorites').select(`buddy:buddy_profiles(${BUDDY_SELECT})`).eq('student_id', userId))
  return rows.map((r) => flat(r.buddy))
}
export async function isFavorite(userId, buddyId) {
  if (isDemo) return demoFav.has(buddyId)
  return !!ok(await supabase.from('favorites').select('buddy_id').eq('student_id', userId).eq('buddy_id', buddyId).maybeSingle())
}
export async function toggleFavorite(userId, buddyId, on) {
  if (isDemo) return on ? demoFav.delete(buddyId) : demoFav.add(buddyId)
  if (on) ok(await supabase.from('favorites').delete().eq('student_id', userId).eq('buddy_id', buddyId))
  else ok(await supabase.from('favorites').insert({ student_id: userId, buddy_id: buddyId }))
}
export async function getNotifications(userId) {
  if (isDemo) return DEMO_NOTIFS
  return ok(await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(20))
}

/* ---------- Iklan ---------- */
const demoAds = [{ id: 1, title: 'Paket 5 sesi hemat 15%', body: 'Berlaku sampai akhir bulan.', active: true }]
export async function getAds() {
  if (isDemo) return demoAds.filter((a) => a.active)
  return ok(await supabase.from('ads').select('*').eq('active', true).limit(3))
}
export async function getAllAds() {
  if (isDemo) return [...demoAds]
  return ok(await supabase.from('ads').select('*').order('id'))
}
export async function saveAd(ad) {
  if (isDemo) return demoAds.push({ id: Date.now(), active: true, ...ad })
  ok(await supabase.from('ads').insert({ title: ad.title, body: ad.body }))
}
export async function setAdActive(id, active) {
  if (isDemo) return demoAds.forEach((a) => a.id === id && (a.active = active))
  ok(await supabase.from('ads').update({ active }).eq('id', id))
}
export async function deleteAd(id) {
  if (isDemo) return demoAds.splice(demoAds.findIndex((a) => a.id === id), 1)
  ok(await supabase.from('ads').delete().eq('id', id))
}

/* ---------- Admin ---------- */
export async function getAdminStats() {
  if (isDemo) return { users: DEMO_PROFILES.length, buddies: DEMO_BUDDIES.length, bookings: DEMO_BOOKINGS.length,
    pending: DEMO_BOOKINGS.filter((b) => b.status === 'pending').length,
    total: DEMO_BOOKINGS.filter((b) => ['confirmed', 'done'].includes(b.status)).reduce((s, b) => s + (b.buddy?.price || 0), 0) }
  const count = async (t, f) => { let q = supabase.from(t).select('*', { count: 'exact', head: true }); if (f) q = f(q); return (await q).count || 0 }
  const [users, buddies, bookings, pending] = await Promise.all([
    count('profiles'), count('buddy_profiles'), count('bookings'), count('bookings', (q) => q.eq('status', 'pending')),
  ])
  const rows = ok(await supabase.from('bookings').select('buddy:buddy_profiles!buddy_id(price)').in('status', ['confirmed', 'done']))
  return { users, buddies, bookings, pending, total: rows.reduce((s, r) => s + (r.buddy?.price || 0), 0) }
}
export async function getProfiles() {
  if (isDemo) return DEMO_PROFILES.map((p) => ({ ...p }))
  return ok(await supabase.from('profiles').select('id, full_name, role').order('role'))
}
export async function setUserRole(id, role) {
  if (isDemo) { const p = DEMO_PROFILES.find((x) => x.id === id); if (p) p.role = role; return }
  ok(await supabase.from('profiles').update({ role }).eq('id', id))
  if (role === 'buddy') ok(await supabase.from('buddy_profiles').upsert({ id }, { onConflict: 'id', ignoreDuplicates: true }))
}
export async function updateProfile(userId, patch) {
  if (!isDemo) ok(await supabase.from('profiles').update(patch).eq('id', userId))
}
