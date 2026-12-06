// Semua komunikasi ke Supabase ada di SINI. Halaman tidak memanggil supabase langsung.
// Mode demo (tanpa .env) memakai data di memori supaya semua tombol tetap terasa hidup.
import { createClient } from '@supabase/supabase-js'
import { supabase, isDemo, supabaseUrl, supabaseKey } from './supabase'
import { DEMO_BUDDIES, DEMO_BOOKINGS, DEMO_NOTIFS, DEMO_REVIEWS, DEMO_PROFILES, DEMO_PRODUCTS, DEMO_ORDERS, DEMO_PEERS, DEMO_SUBJECTS, makeDemoSlots } from '../data/demo'
import { DEFAULT_SERVICES, discountOf, afterDiscount } from './services'

const flat = (b) => ({ ...b, name: b.profiles?.full_name, avatar: b.profiles?.avatar_url, email: b.profiles?.email ?? b.email, created_at: b.profiles?.created_at ?? b.created_at })
const ok = ({ data, error }) => { if (error) throw error; return data }
// Coba query lengkap; bila kolom baru belum ada di database (SQL belum dijalankan) pakai query lama.
const tryQ = async (primary, fallback) => { const r = await primary(); if (!r.error || !fallback) return ok(r); return ok(await fallback()) }
const BUDDY_SELECT = '*, profiles(full_name, avatar_url)'
const BUDDY_SELECT_ADMIN = '*, profiles(full_name, avatar_url, email, created_at)'
const HOUR = 3600e3
const uid = () => 'n' + Date.now() + Math.random().toString(36).slice(2, 6)

/* ---------- Layanan & harga ---------- */
const demoServices = DEFAULT_SERVICES.map((s) => ({ ...s, ...(s.id === 'online' ? { discount_percent: 15, discount_label: 'Promo Akhir Tahun', discount_until: new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10) } : {}) }))
export async function getServices() {
  if (isDemo) return demoServices.map((s) => ({ ...s }))
  const r = await supabase.from('services').select('*').order('sort')
  return r.error || !r.data?.length ? DEFAULT_SERVICES : r.data.map((x) => ({ ...x, options: x.options?.length || x.id !== 'accountability' ? x.options || [] : DEFAULT_SERVICES[2].options }))
}
export async function updateService(id, patch) {
  if (isDemo) return Object.assign(demoServices.find((s) => s.id === id) || {}, patch)
  ok(await supabase.from('services').update(patch).eq('id', id))
}

/* ---------- Study Buddy ---------- */
// Gabungkan data profil ke baris buddy_profiles lewat query terpisah (lebih tahan banting daripada embedding)
async function withProfiles(rows, admin) {
  if (!rows.length) return rows
  const ids = rows.map((r) => r.id)
  let r = await supabase.from('profiles').select(admin ? 'id, full_name, avatar_url, email, created_at' : 'id, full_name, avatar_url').in('id', ids)
  if (r.error) r = await supabase.from('profiles').select('id, full_name, avatar_url').in('id', ids)
  const by = Object.fromEntries((r.data || []).map((p) => [p.id, p]))
  return rows.map((x) => ({ ...x, profiles: by[x.id] || null }))
}
// Publik: hanya Study Buddy yang sudah disetujui. all=true (admin): semua status.
export async function getBuddies(all = false) {
  if (isDemo) return DEMO_BUDDIES.filter((b) => all || b.approval === 'approved').map((b) => ({ ...b }))
  let q = supabase.from('buddy_profiles').select('*')
  if (!all) q = q.eq('approval', 'approved')
  let res = await q
  if (res.error) res = await supabase.from('buddy_profiles').select('*') // skema lama tanpa kolom approval
  return (await withProfiles(ok(res), all)).map(flat)
}
export async function setApproval(id, approval) {
  if (isDemo) {
    const b = DEMO_BUDDIES.find((x) => x.id === id)
    if (b) b.approval = approval
    else { const p = DEMO_PROFILES.find((x) => x.id === id); DEMO_BUDDIES.push({ id, name: p?.full_name, email: p?.email, education: '', bio: '', subjects: [], levels: ['SMA', 'Mahasiswa'], methods: ['online'], price: 0, rating: 0, sessions: 0, available: true, approval }) }
    return
  }
  ok(await supabase.from('buddy_profiles').upsert({ id, approval }, { onConflict: 'id' })) // upsert: membuat profil Study Buddy bila belum ada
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
  let res = await supabase.from('buddy_profiles').update({ ...patch, approval: 'approved' }).eq('id', data.user.id)
  if (res.error) res = await supabase.from('buddy_profiles').update(patch).eq('id', data.user.id)
  ok(res)
}

/* ---------- Jadwal (slot) ---------- */
const demoSlots = {}
const slotsFor = (id) => (demoSlots[id] ||= makeDemoSlots(id, DEMO_BUDDIES.find((b) => b.id === id)?.subjects))
const findDemoSlot = (id) => Object.values(demoSlots).flat().find((s) => s.id === id)

// withStudents (Study Buddy/Admin): sertakan nama student tiap slot untuk tooltip. Publik hanya melihat mapel & jenis layanan.
export async function getSlots(buddyId, { withStudents = false } = {}) {
  if (isDemo) return slotsFor(buddyId).map((s) => { const c = { ...s }; if (!withStudents) delete c.students; return c })
  const slots = ok(await supabase.from('availability_slots').select('*').eq('buddy_id', buddyId)
    .gte('starts_at', new Date(Date.now() - 24 * HOUR).toISOString()).order('starts_at'))
  if (withStudents) {
    const r = await supabase.from('bookings').select('slot_id, student:profiles!student_id(full_name)').eq('buddy_id', buddyId).in('status', ['pending', 'confirmed', 'done'])
    if (!r.error) {
      const by = {}
      r.data.forEach((x) => { (by[x.slot_id] ||= []).push(x.student?.full_name || 'Student') })
      slots.forEach((s) => { if (by[s.id]) s.students = by[s.id] })
    }
  }
  return slots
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

/* ---------- Pemesanan sesi dengan Study Buddy ---------- */
const SLOT_OF = { pending: 'pending', confirmed: 'booked', done: 'booked', rejected: 'available', cancelled: 'available' }

// b: { studentId, buddyId, slotId, service, subject, packageSessions, participants, location, goal, unitPrice, note, contactName, whatsapp }
// Status slot di mode Supabase diatur trigger (supabase/schema.sql)
export async function createBooking(b) {
  if (isDemo) {
    const slot = findDemoSlot(b.slotId), buddy = DEMO_BUDDIES.find((x) => x.id === b.buddyId)
    if (slot) Object.assign(slot, { status: 'pending', subject: b.subject, service: b.service, students: [b.contactName || 'Student'] })
    DEMO_BOOKINGS.unshift({ id: 'k' + Date.now() + Math.random(), status: 'pending', method: (b.mode || (b.service === 'offline' ? 'offline' : 'online')), note: b.note || '', slot_id: b.slotId,
      slot: { starts_at: slot?.starts_at }, student: { full_name: b.contactName || 'Student' }, whatsapp: b.whatsapp, service: b.service, mode: b.mode, subject: b.subject,
      participants: b.participants, package_sessions: b.packageSessions, total_price: b.unitPrice, location: b.location, goal: b.goal,
      buddy: { price: buddy?.price, profiles: { full_name: buddy?.name } }, buddy_id: b.buddyId })
    return
  }
  const legacy = { student_id: b.studentId, buddy_id: b.buddyId, slot_id: b.slotId, method: b.mode || (b.service === 'offline' ? 'offline' : 'online'), note: b.note, contact_name: b.contactName, whatsapp: b.whatsapp }
  const full = { ...legacy, service: b.service, mode: b.mode, subject: b.subject, package_sessions: b.packageSessions, participants: b.participants, location: b.location, goal: b.goal, total_price: b.unitPrice }
  const r = await supabase.from('bookings').insert(full)
  if (r.error) ok(await supabase.from('bookings').insert(legacy)) // skema lama tanpa kolom layanan
}
export async function getBookings(role, userId) {
  if (isDemo) return DEMO_BOOKINGS.filter((b) => role !== 'buddy' || b.buddy_id === userId).map((b) => ({ ...b }))
  const build = (studentCols) => {
    let q = supabase.from('bookings').select(`*, slot:availability_slots(starts_at), student:profiles!student_id(${studentCols}), buddy:buddy_profiles!buddy_id(price, profiles(full_name))`).order('created_at', { ascending: false })
    if (role === 'student') q = q.eq('student_id', userId)
    if (role === 'buddy') q = q.eq('buddy_id', userId)
    return q
  }
  return tryQ(() => build('full_name, school, level, goal'), () => build('full_name'))
}
export async function setBookingStatus(id, status) {
  if (isDemo) {
    const b = DEMO_BOOKINGS.find((x) => x.id === id)
    if (b) { b.status = status; const s = b.slot_id && findDemoSlot(b.slot_id); if (s) { s.status = SLOT_OF[status]; if (s.status === 'available') { delete s.subject; delete s.service; delete s.students } } }
    return
  }
  ok(await supabase.from('bookings').update({ status }).eq('id', id))
}
// Ubah jadwal: pesanan pindah ke slot lain dan kembali "Menunggu" (fungsi SQL reschedule_booking)
export async function rescheduleBooking(bookingId, slotId) {
  if (isDemo) {
    const b = DEMO_BOOKINGS.find((x) => x.id === bookingId), n = findDemoSlot(slotId)
    if (b && n) { const o = b.slot_id && findDemoSlot(b.slot_id); if (o) o.status = 'available'; Object.assign(n, { status: 'pending', subject: b.subject, service: b.service, students: [b.student?.full_name] }); b.slot_id = slotId; b.slot = { starts_at: n.starts_at }; b.status = 'pending' }
    return
  }
  const { error } = await supabase.rpc('reschedule_booking', { p_booking: bookingId, p_slot: slotId })
  if (error) throw error
}

/* ---------- Sesi Student dengan Student (peer) ---------- */
const demoPeers = DEMO_PEERS.map((p) => ({ ...p, members: [...p.members] }))
const peerShape = (p) => ({ id: p.id, service: p.service, subject: p.subject, starts_at: p.starts_at, capacity: p.capacity, location: p.location, note: p.note, status: p.status,
  creator: p.creator_name ?? p.creator?.full_name, count: p.member_count ?? p.members?.length ?? 1,
  members: (p.members || []).map((m) => ({ id: m.student_id, name: m.name })).filter((m) => m.name) })
export async function getPeerSessions() {
  if (isDemo) return demoPeers.map((p) => peerShape({ ...p, creator: p.creator, status: p.members.length >= p.capacity ? 'full' : 'open' }))
  const sel = (m) => supabase.from('peer_sessions').select(`*, members:peer_members(student_id, name)`).gte('starts_at', new Date().toISOString()).neq('status', 'cancelled').order('starts_at')
  return ok(await sel()).map(peerShape)
}
export async function createPeer(f) {
  if (isDemo) { demoPeers.push({ id: uid(), service: f.service, subject: f.subject, starts_at: f.startsAt, capacity: f.capacity, location: f.location, note: f.note, creator: { full_name: f.name }, members: [{ student_id: f.userId, name: f.name }] }); return }
  const { error } = await supabase.rpc('create_peer', { p_subject: f.subject, p_service: f.service, p_starts_at: f.startsAt, p_capacity: f.capacity, p_location: f.location, p_note: f.note, p_whatsapp: f.whatsapp })
  if (error) throw error
}
export async function joinPeer(id, user, whatsapp) {
  if (isDemo) { const p = demoPeers.find((x) => x.id === id); if (p && !p.members.some((m) => m.student_id === user.id)) p.members.push({ student_id: user.id, name: user.name }); return }
  const { error } = await supabase.rpc('join_peer', { p_session: id, p_whatsapp: whatsapp })
  if (error) throw error
}
export async function leavePeer(id, userId) {
  if (isDemo) { const p = demoPeers.find((x) => x.id === id); if (p) p.members = p.members.filter((m) => m.student_id !== userId); return }
  const { error } = await supabase.rpc('leave_peer', { p_session: id })
  if (error) throw error
}
export async function getMyPeerSessions(userId) {
  if (isDemo) return demoPeers.filter((p) => p.members.some((m) => m.student_id === userId) || p.id === 'ps1').map((p) => peerShape({ ...p }))
  const all = await getPeerSessions()
  return all.filter((p) => p.members.some((m) => m.id === userId))
}

/* ---------- Produk digital ---------- */
const demoProducts = DEMO_PRODUCTS.map((p) => ({ ...p }))
const demoOrders = DEMO_ORDERS.map((o) => ({ ...o }))
export async function getProducts(all = false) {
  if (isDemo) return demoProducts.filter((p) => all || p.active).map((p) => ({ ...p }))
  let q = supabase.from('products').select('*').order('created_at')
  if (!all) q = q.eq('active', true)
  return ok(await q)
}
export async function saveProduct(p) {
  if (isDemo) { demoProducts.push({ id: uid(), active: true, ...p }); return }
  const row = ok(await supabase.from('products').insert({ name: p.name, description: p.description, price: p.price }).select().single())
  if (p.file_url) ok(await supabase.from('product_files').upsert({ product_id: row.id, url: p.file_url }))
}
export async function setProductActive(id, active) {
  if (isDemo) return demoProducts.forEach((p) => p.id === id && (p.active = active))
  ok(await supabase.from('products').update({ active }).eq('id', id))
}
export async function updateProduct(id, patch) {
  if (isDemo) return Object.assign(demoProducts.find((p) => p.id === id) || {}, patch)
  ok(await supabase.from('products').update(patch).eq('id', id))
}
export async function setProductFile(id, url) {
  if (isDemo) return demoProducts.forEach((p) => p.id === id && (p.file_url = url))
  ok(await supabase.from('product_files').upsert({ product_id: id, url }))
}
export async function orderProduct(userId, product) {
  if (isDemo) { demoOrders.unshift({ id: uid(), status: 'pending', price: afterDiscount(product.price, discountOf(product)), created_at: new Date().toISOString(), product: { id: product.id, name: product.name }, student: { full_name: 'Kamu' } }); return }
  ok(await supabase.from('product_orders').insert({ student_id: userId, product_id: product.id, price: product.price }))
}
export async function getMyOrders(userId) {
  if (isDemo) return demoOrders.filter((o) => o.student.full_name !== 'Budi Hartono').map((o) => ({ ...o }))
  return ok(await supabase.from('product_orders').select('*, product:products(id, name)').eq('student_id', userId).order('created_at', { ascending: false }))
}
export async function getAllOrders() {
  if (isDemo) return demoOrders.map((o) => ({ ...o }))
  return ok(await supabase.from('product_orders').select('*, product:products(id, name), student:profiles!student_id(full_name)').order('created_at', { ascending: false }))
}
export async function setOrderStatus(id, status) {
  if (isDemo) return demoOrders.forEach((o) => o.id === id && (o.status = status))
  ok(await supabase.from('product_orders').update({ status }).eq('id', id))
}
// Tautan unduhan: hanya terbaca jika pesanan sudah berstatus paid (diatur RLS)
export async function getProductFile(productId) {
  if (isDemo) return demoProducts.find((p) => p.id === productId)?.file_url || ''
  const r = await supabase.from('product_files').select('url').eq('product_id', productId).maybeSingle()
  return r.data?.url || ''
}

/* ---------- Mapel / mata kuliah ---------- */
const demoSubjects = DEMO_SUBJECTS.map((x) => ({ ...x }))
export async function getSubjectCatalog() {
  if (isDemo) return demoSubjects.map((x) => ({ ...x }))
  const r = await supabase.from('subjects').select('*').order('name')
  return r.error || !r.data?.length ? DEMO_SUBJECTS : r.data // skema lama: pakai daftar bawaan
}
export async function addSubject(name) {
  if (isDemo) { const x = demoSubjects.find((s) => s.name === name); if (x) x.status = 'active'; else demoSubjects.push({ name, status: 'active' }); return }
  ok(await supabase.from('subjects').upsert({ name, status: 'active' }, { onConflict: 'name' }))
}
export async function setSubjectStatus(name, status) {
  if (isDemo) { const x = demoSubjects.find((s) => s.name === name); if (x) x.status = status; else demoSubjects.push({ name, status }); return }
  ok(await supabase.from('subjects').upsert({ name, status }, { onConflict: 'name' }))
}
export async function removeSubject(name) {
  if (isDemo) { const i = demoSubjects.findIndex((s) => s.name === name); if (i >= 0) demoSubjects.splice(i, 1); return }
  ok(await supabase.from('subjects').delete().eq('name', name))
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
    total: DEMO_BOOKINGS.filter((b) => ['confirmed', 'done'].includes(b.status)).reduce((s, b) => s + (b.total_price ?? b.buddy?.price ?? 0), 0)
      + demoOrders.filter((o) => o.status === 'paid').reduce((s, o) => s + o.price, 0) }
  const count = async (t, f) => { let q = supabase.from(t).select('*', { count: 'exact', head: true }); if (f) q = f(q); return (await q).count || 0 }
  const [users, buddies, bookings, pending] = await Promise.all([
    count('profiles'), count('buddy_profiles'), count('bookings'), count('bookings', (q) => q.eq('status', 'pending')),
  ])
  const rows = await tryQ(
    () => supabase.from('bookings').select('total_price, buddy:buddy_profiles!buddy_id(price)').in('status', ['confirmed', 'done']),
    () => supabase.from('bookings').select('buddy:buddy_profiles!buddy_id(price)').in('status', ['confirmed', 'done']))
  const orders = await supabase.from('product_orders').select('price').eq('status', 'paid')
  return { users, buddies, bookings, pending, total: rows.reduce((s, r) => s + (r.total_price ?? r.buddy?.price ?? 0), 0) + (orders.data || []).reduce((s, o) => s + o.price, 0) }
}
// Daftar akun + status persetujuan Study Buddy (approval: 'none' = peran Study Buddy tetapi belum punya profil Study Buddy)
export async function getProfiles() {
  if (isDemo) return DEMO_PROFILES.map((p) => ({ ...p, approval: p.role === 'buddy' ? DEMO_BUDDIES.find((b) => b.id === p.id)?.approval || 'none' : null }))
  let r = await supabase.from('profiles').select('id, full_name, role, email, created_at').order('created_at')
  if (r.error) r = await supabase.from('profiles').select('id, full_name, role').order('role')
  const people = ok(r)
  const bp = await supabase.from('buddy_profiles').select('id, approval')
  const map = Object.fromEntries((bp.data || []).map((x) => [x.id, x.approval]))
  return people.map((p) => ({ ...p, approval: p.role === 'buddy' ? map[p.id] || 'none' : null }))
}
export async function setUserRole(id, role) {
  if (isDemo) { const p = DEMO_PROFILES.find((x) => x.id === id); if (p) p.role = role; return }
  ok(await supabase.from('profiles').update({ role }).eq('id', id))
  if (role === 'buddy') { // admin yang memilih = langsung disetujui
    let r = await supabase.from('buddy_profiles').upsert({ id, approval: 'approved' }, { onConflict: 'id' })
    if (r.error) r = await supabase.from('buddy_profiles').upsert({ id }, { onConflict: 'id', ignoreDuplicates: true })
    ok(r)
  }
}
export async function updateProfile(userId, patch) {
  if (!isDemo) ok(await supabase.from('profiles').update(patch).eq('id', userId))
}
