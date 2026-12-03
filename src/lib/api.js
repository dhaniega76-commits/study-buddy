// Semua komunikasi ke Supabase ada di SINI. Halaman tidak memanggil supabase langsung.
import { createClient } from '@supabase/supabase-js'
import { supabase, isDemo, supabaseUrl, supabaseKey } from './supabase'
import { DEMO_BUDDIES, DEMO_BOOKINGS, DEMO_NOTIFS, makeDemoSlots } from '../data/demo'

const flat = (b) => ({ ...b, name: b.profiles?.full_name, avatar: b.profiles?.avatar_url })
const ok = ({ data, error }) => { if (error) throw error; return data }
const BUDDY_SELECT = '*, profiles(full_name, avatar_url)'

export async function getBuddies() {
  if (isDemo) return DEMO_BUDDIES
  return ok(await supabase.from('buddy_profiles').select(BUDDY_SELECT)).map(flat)
}
export async function getBuddy(id) {
  if (isDemo) return DEMO_BUDDIES.find((b) => b.id === id)
  return flat(ok(await supabase.from('buddy_profiles').select(BUDDY_SELECT).eq('id', id).single()))
}
export async function getSlots(buddyId) {
  if (isDemo) return makeDemoSlots()
  return ok(await supabase.from('availability_slots').select('*').eq('buddy_id', buddyId)
    .gte('starts_at', new Date().toISOString()).order('starts_at'))
}
export async function addSlot(buddyId, startsAt) {
  if (isDemo) return
  const end = new Date(new Date(startsAt).getTime() + 60 * 60 * 1000).toISOString()
  ok(await supabase.from('availability_slots').insert({ buddy_id: buddyId, starts_at: startsAt, ends_at: end }))
}
export async function removeSlot(id) {
  if (!isDemo) ok(await supabase.from('availability_slots').delete().eq('id', id))
}

// Status slot diatur otomatis oleh trigger di supabase/schema.sql
export async function createBooking(b) {
  if (isDemo) return
  ok(await supabase.from('bookings').insert({
    student_id: b.studentId, buddy_id: b.buddyId, slot_id: b.slotId, method: b.method, note: b.note,
  }))
}
export async function getBookings(role, userId) {
  if (isDemo) return DEMO_BOOKINGS
  let q = supabase.from('bookings').select(
    '*, slot:availability_slots(starts_at), student:profiles!student_id(full_name), buddy:buddy_profiles!buddy_id(price, profiles(full_name))'
  ).order('created_at', { ascending: false })
  if (role === 'student') q = q.eq('student_id', userId)
  if (role === 'buddy') q = q.eq('buddy_id', userId)
  return ok(await q)
}
export async function setBookingStatus(id, status) {
  if (!isDemo) ok(await supabase.from('bookings').update({ status }).eq('id', id))
}
export async function addReview(bookingId, buddyId, rating, comment) {
  if (!isDemo) ok(await supabase.from('reviews').insert({ booking_id: bookingId, buddy_id: buddyId, rating, comment }))
}
export async function getFavorites(userId) {
  if (isDemo) return DEMO_BUDDIES.slice(0, 2)
  const rows = ok(await supabase.from('favorites').select(`buddy:buddy_profiles(${BUDDY_SELECT})`).eq('student_id', userId))
  return rows.map((r) => flat(r.buddy))
}
export async function getNotifications(userId) {
  if (isDemo) return DEMO_NOTIFS
  return ok(await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(20))
}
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
export async function getAdminStats() {
  if (isDemo) return { users: 128, buddies: 24, bookings: 312, pending: 9, total: 18750000 }
  const count = async (t, f) => { let q = supabase.from(t).select('*', { count: 'exact', head: true }); if (f) q = f(q); return (await q).count || 0 }
  const [users, buddies, bookings, pending] = await Promise.all([
    count('profiles'), count('buddy_profiles'), count('bookings'), count('bookings', (q) => q.eq('status', 'pending')),
  ])
  const rows = ok(await supabase.from('bookings').select('buddy:buddy_profiles!buddy_id(price)').in('status', ['confirmed', 'done']))
  return { users, buddies, bookings, pending, total: rows.reduce((s, r) => s + (r.buddy?.price || 0), 0) }
}
export async function updateName(userId, fullName) {
  if (!isDemo) ok(await supabase.from('profiles').update({ full_name: fullName }).eq('id', userId))
}
export async function setBuddyField(id, patch) {
  if (!isDemo) ok(await supabase.from('buddy_profiles').update(patch).eq('id', id))
}

// Ajukan perubahan jadwal: pesanan pindah ke slot lain dan kembali "Menunggu" (fungsi SQL reschedule_booking)
export async function rescheduleBooking(bookingId, slotId) {
  if (isDemo) return
  const { error } = await supabase.rpc('reschedule_booking', { p_booking: bookingId, p_slot: slotId })
  if (error) throw error
}

// Admin menambah Study Buddy baru.
// Akun dibuat lewat klien Supabase sementara (tanpa menyimpan sesi) supaya admin tidak ikut logout.
// Trigger handle_new_user di database otomatis membuat profil + buddy_profiles; lalu datanya dilengkapi di sini.
export async function createBuddy(f) {
  if (isDemo) {
    DEMO_BUDDIES.push({ id: 'b' + Date.now(), name: f.name, education: f.education, bio: f.bio, subjects: f.subjects,
      levels: f.levels, methods: f.methods, price: f.price, rating: 0, sessions: 0, available: true })
    return
  }
  const temp = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { data, error } = await temp.auth.signUp({
    email: f.email, password: f.password, options: { data: { full_name: f.name, role: 'buddy' } },
  })
  if (error) throw error
  if (!data.user || data.user.identities?.length === 0) throw new Error('Email sudah terdaftar.')
  ok(await supabase.from('buddy_profiles').update({
    education: f.education, bio: f.bio, subjects: f.subjects, levels: f.levels, methods: f.methods, price: f.price,
  }).eq('id', data.user.id))
}
