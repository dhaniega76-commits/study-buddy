-- Perbaikan error "permission denied for table profiles" (dan tabel lain).
-- Penyebab: peran API Supabase (anon / authenticated) belum diberi izin dasar atas tabel di schema public.
-- Keamanan data tetap dijaga RLS (policy) di tiap tabel. Aman dijalankan berulang.
-- Jalankan SETELAH update-fitur-3.sql.

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- Pengunjung belum login: hanya data publik, dan di tabel profiles hanya kolom non-sensitif (tanpa email/WhatsApp)
revoke all on profiles from anon;
grant select on buddy_profiles, availability_slots, reviews, ads to anon;
grant select (id, full_name, avatar_url, role) on profiles to anon;

-- Privasi: profil (berisi email & WhatsApp) tidak lagi terbaca semua orang.
-- Terbaca oleh: pemilik, admin, Study Buddy yang sudah disetujui (untuk tampilan nama/foto), dan Student yang memesan ke Study Buddy tsb.
drop policy if exists "profil dibaca semua" on profiles;
drop policy if exists "profil dibaca" on profiles;
create policy "profil dibaca" on profiles for select using (
  id = auth.uid()
  or is_admin()
  or id in (select id from buddy_profiles where approval = 'approved')
  or id in (select student_id from bookings where buddy_id = auth.uid())
);
