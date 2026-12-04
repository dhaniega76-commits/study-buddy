-- Jalankan SEKALI di SQL Editor (aman diulang). Untuk fitur: booking WhatsApp, admin atur jadwal, kelola peran.

-- Kolom baru
alter table profiles add column if not exists whatsapp text;
alter table bookings add column if not exists whatsapp text;
alter table bookings add column if not exists contact_name text;

-- Admin boleh mengatur jadwal siapa pun & menambah profil Study Buddy
drop policy if exists "admin kelola slot" on availability_slots;
create policy "admin kelola slot" on availability_slots for all using (is_admin()) with check (is_admin());
drop policy if exists "admin tambah buddy" on buddy_profiles;
create policy "admin tambah buddy" on buddy_profiles for insert with check (is_admin());
