-- Jalankan di Supabase: SQL Editor > New query > paste > Run

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text, avatar_url text,
  role text not null default 'student' check (role in ('student','buddy','admin'))
);

create table buddy_profiles (
  id uuid primary key references profiles(id) on delete cascade,
  education text, bio text,
  subjects text[] default '{}', levels text[] default '{}', methods text[] default '{online}',
  price int not null default 50000,
  rating numeric(2,1) default 0, sessions int default 0,
  available boolean default true
);

create table availability_slots (
  id uuid primary key default gen_random_uuid(),
  buddy_id uuid not null references buddy_profiles(id) on delete cascade,
  starts_at timestamptz not null, ends_at timestamptz not null,
  status text not null default 'available' check (status in ('available','pending','booked')),
  unique (buddy_id, starts_at)
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id),
  buddy_id uuid not null references buddy_profiles(id),
  slot_id uuid not null references availability_slots(id),
  method text default 'online', note text,
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled','done')),
  created_at timestamptz default now()
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid unique references bookings(id), buddy_id uuid references buddy_profiles(id),
  rating int check (rating between 1 and 5), comment text, created_at timestamptz default now()
);
create table favorites (student_id uuid references profiles(id), buddy_id uuid references buddy_profiles(id), primary key (student_id, buddy_id));
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid references profiles(id), message text, created_at timestamptz default now());
create table ads (id serial primary key, title text, body text, active boolean default true);

-- Buat profil otomatis saat user mendaftar
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','student');
begin
  if r not in ('student','buddy') then r := 'student'; end if; -- admin hanya lewat SQL manual
  insert into profiles (id, full_name, role) values (new.id, new.raw_user_meta_data->>'full_name', r);
  if r = 'buddy' then insert into buddy_profiles (id) values (new.id); end if;
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();

-- Slot otomatis ikut status pemesanan (menutup slot setelah dikonfirmasi)
create function sync_slot() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update availability_slots set status = case
    when new.status = 'pending' then 'pending'
    when new.status in ('confirmed','done') then 'booked'
    else 'available' end
  where id = new.slot_id;
  return new;
end $$;
create trigger booking_sync after insert or update of status on bookings for each row execute function sync_slot();

-- Keamanan (RLS)
create function is_admin() returns boolean language sql security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

alter table profiles enable row level security;
alter table buddy_profiles enable row level security;
alter table availability_slots enable row level security;
alter table bookings enable row level security;
alter table reviews enable row level security;
alter table favorites enable row level security;
alter table notifications enable row level security;
alter table ads enable row level security;

create policy "profil dibaca semua" on profiles for select using (true);
create policy "ubah profil sendiri" on profiles for update using (id = auth.uid() or is_admin()) with check (role = (select role from profiles where id = auth.uid()) or is_admin());
create policy "buddy dibaca semua" on buddy_profiles for select using (true);
create policy "ubah buddy sendiri" on buddy_profiles for update using (id = auth.uid() or is_admin());
create policy "slot dibaca semua" on availability_slots for select using (true);
create policy "buddy kelola slot" on availability_slots for all using (buddy_id = auth.uid()) with check (buddy_id = auth.uid());
create policy "lihat booking sendiri" on bookings for select using (student_id = auth.uid() or buddy_id = auth.uid() or is_admin());
create policy "student buat booking" on bookings for insert with check (student_id = auth.uid());
create policy "ubah booking terkait" on bookings for update using (student_id = auth.uid() or buddy_id = auth.uid() or is_admin());
create policy "ulasan dibaca semua" on reviews for select using (true);
create policy "student beri ulasan" on reviews for insert with check (exists (select 1 from bookings b where b.id = booking_id and b.student_id = auth.uid() and b.status = 'done'));
create policy "favorit sendiri" on favorites for all using (student_id = auth.uid());
create policy "notifikasi sendiri" on notifications for select using (user_id = auth.uid());
create policy "iklan dibaca semua" on ads for select using (true);
create policy "admin kelola iklan" on ads for all using (is_admin());

-- Jadikan seseorang admin (ganti email):
-- update profiles set role='admin' where id = (select id from auth.users where email='kamu@email.com');

-- ===== Fitur tambahan (sama dengan update-fitur.sql) =====

-- 1) Ubah jadwal: pesanan pindah ke slot kosong lain dan kembali "pending"
create or replace function reschedule_booking(p_booking uuid, p_slot uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype;
begin
  select * into b from bookings where id = p_booking and student_id = auth.uid();
  if not found then raise exception 'Pemesanan tidak ditemukan'; end if;
  if b.status not in ('pending','confirmed') then raise exception 'Pemesanan ini tidak bisa diubah'; end if;
  perform 1 from availability_slots where id = p_slot and buddy_id = b.buddy_id and status = 'available';
  if not found then raise exception 'Slot tidak tersedia'; end if;
  update availability_slots set status = 'available' where id = b.slot_id;
  update bookings set slot_id = p_slot, status = 'pending' where id = p_booking; -- trigger menandai slot baru "pending"
end $$;

-- 2) Notifikasi otomatis
create or replace function notify_booking() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into notifications (user_id, message) values (new.buddy_id, 'Ada permintaan sesi baru.');
  elsif new.status is distinct from old.status then
    insert into notifications (user_id, message) values (new.student_id, 'Pemesananmu sekarang berstatus: ' || new.status || '.');
  end if;
  return new;
end $$;
drop trigger if exists booking_notify on bookings;
create trigger booking_notify after insert or update of status on bookings for each row execute function notify_booking();

-- 3) Rating rata-rata & jumlah sesi otomatis
create or replace function refresh_rating() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update buddy_profiles set rating = coalesce((select round(avg(rating)::numeric, 1) from reviews where buddy_id = new.buddy_id), 0)
  where id = new.buddy_id;
  return new;
end $$;
drop trigger if exists review_rating on reviews;
create trigger review_rating after insert on reviews for each row execute function refresh_rating();

create or replace function count_session() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    update buddy_profiles set sessions = sessions + 1 where id = new.buddy_id;
  end if;
  return new;
end $$;
drop trigger if exists booking_done on bookings;
create trigger booking_done after update of status on bookings for each row execute function count_session();

-- ===== Fitur tambahan 2 (sama dengan update-fitur-2.sql) =====
-- Kolom baru
alter table profiles add column if not exists whatsapp text;
alter table bookings add column if not exists whatsapp text;
alter table bookings add column if not exists contact_name text;

-- Admin boleh mengatur jadwal siapa pun & menambah profil Study Buddy
drop policy if exists "admin kelola slot" on availability_slots;
create policy "admin kelola slot" on availability_slots for all using (is_admin()) with check (is_admin());
drop policy if exists "admin tambah buddy" on buddy_profiles;
create policy "admin tambah buddy" on buddy_profiles for insert with check (is_admin());

-- ===== Login Google & persetujuan Study Buddy (sama dengan update-fitur-3.sql) =====
-- 1) Kolom persetujuan. Study Buddy yang SUDAH ADA otomatis disetujui (hanya saat kolom pertama kali dibuat).
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'buddy_profiles' and column_name = 'approval') then
    alter table buddy_profiles add column approval text not null default 'pending' check (approval in ('pending', 'approved', 'rejected'));
    update buddy_profiles set approval = 'approved';
  end if;
end $$;

-- 2) Email & tanggal daftar di profil (agar admin tahu siapa pendaftarnya)
alter table profiles add column if not exists email text;
alter table profiles add column if not exists created_at timestamptz default now();
update profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

-- 3) Pendaftar baru (email maupun Google): profil + foto Google tersimpan; Study Buddy baru = pending
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'student');
begin
  if r not in ('student', 'buddy') then r := 'student'; end if; -- admin hanya lewat SQL manual / tab Pengguna
  insert into profiles (id, full_name, role, email, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), r, new.email, new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  if r = 'buddy' then insert into buddy_profiles (id) values (new.id) on conflict do nothing; end if;
  return new;
end $$;

-- 4) Login Google di tab Study Buddy: ajukan peran Study Buddy (tetap pending sampai admin setuju)
create or replace function request_buddy() returns void language plpgsql security definer set search_path = public as $$
begin
  update profiles set role = 'buddy' where id = auth.uid() and role = 'student';
  if found then insert into buddy_profiles (id) values (auth.uid()) on conflict do nothing; end if;
end $$;

-- 5) Keamanan: hanya admin yang boleh mengubah status persetujuan; yang belum disetujui tidak tampil publik
create or replace function guard_approval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.approval is distinct from old.approval and auth.uid() is not null and not is_admin() then new.approval := old.approval; end if;
  return new;
end $$;
drop trigger if exists buddy_guard on buddy_profiles;
create trigger buddy_guard before update on buddy_profiles for each row execute function guard_approval();

drop policy if exists "buddy dibaca semua" on buddy_profiles;
drop policy if exists "buddy dibaca" on buddy_profiles;
create policy "buddy dibaca" on buddy_profiles for select using (approval = 'approved' or id = auth.uid() or is_admin());

-- 6) Notifikasi ke Study Buddy saat statusnya berubah
create or replace function notify_approval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.approval is distinct from old.approval then
    insert into notifications (user_id, message) values (new.id, case new.approval
      when 'approved' then 'Akun Study Buddy kamu disetujui. Selamat bergabung!'
      when 'rejected' then 'Pendaftaran Study Buddy belum disetujui admin.'
      else 'Status akun Study Buddy kamu: menunggu persetujuan.' end);
  end if;
  return new;
end $$;
drop trigger if exists buddy_approval_notify on buddy_profiles;
create trigger buddy_approval_notify after update on buddy_profiles for each row execute function notify_approval();

-- ===== Izin tabel & privasi profil (sama dengan fix-grants.sql) =====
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

-- ===== Layanan, peer, produk, profil (sama dengan update-fitur-4.sql) =====
-- 1) Layanan & harga (bisa diubah admin)
create table if not exists services (
  id text primary key, name text not null, description text, partner text not null default 'both' check (partner in ('both', 'buddy', 'none')),
  unit text not null default 'sesi', price int not null, packages jsonb not null default '[]'::jsonb, active boolean not null default true, sort int not null default 0
);
insert into services (id, name, description, partner, unit, price, packages, sort) values
 ('online', 'Online service', 'Pendampingan belajar melalui Google Meet atau platform konferensi video. Bisa dengan Student lain atau Study Buddy.', 'both', 'sesi', 29000,
   '[{"sessions":1,"price":29000},{"sessions":4,"price":108000},{"sessions":8,"price":208000}]'::jsonb, 1),
 ('offline', 'Offline service', 'Sesi belajar bersama di tempat yang disepakati, seperti kafe atau ruang belajar. Bisa dengan Student lain atau Study Buddy.', 'both', 'orang/sesi', 75000, '[]'::jsonb, 2),
 ('accountability', 'One-on-one accountability', 'Pendampingan personal untuk membantu kamu menyelesaikan target. Khusus dengan Study Buddy.', 'buddy', 'sesi', 59000, '[]'::jsonb, 3),
 ('digital', 'Digital products', 'Template jadwal belajar, planner, dan tracker produktivitas.', 'none', 'template', 15000, '[]'::jsonb, 4)
on conflict (id) do nothing;
alter table services enable row level security;
drop policy if exists "layanan dibaca" on services;
create policy "layanan dibaca" on services for select using (true);
drop policy if exists "admin kelola layanan" on services;
create policy "admin kelola layanan" on services for all using (is_admin()) with check (is_admin());

-- 2) Kolom baru: pemesanan, slot (untuk tooltip publik), profil
alter table bookings add column if not exists service text not null default 'online';
alter table bookings add column if not exists package_sessions int not null default 1;
alter table bookings add column if not exists participants int not null default 1;
alter table bookings add column if not exists total_price int;
alter table bookings add column if not exists subject text;
alter table bookings add column if not exists location text;
alter table bookings add column if not exists goal text;
alter table availability_slots add column if not exists subject text;
alter table availability_slots add column if not exists service text;
alter table profiles add column if not exists school text;
alter table profiles add column if not exists level text;
alter table profiles add column if not exists major text;
alter table profiles add column if not exists bio text;
alter table profiles add column if not exists goal text;
alter table profiles add column if not exists interests text[] default '{}';
alter table buddy_profiles add column if not exists headline text;
alter table buddy_profiles add column if not exists experience_years int default 0;
alter table buddy_profiles add column if not exists languages text[] default '{Indonesia}';
alter table buddy_profiles add column if not exists teaching_style text;
alter table buddy_profiles add column if not exists achievements text;

-- 3) Slot ikut membawa mapel & jenis layanan (nama student tetap hanya terbaca Study Buddy/Admin lewat tabel bookings)
create or replace function sync_slot() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update availability_slots set
    status = case when new.status = 'pending' then 'pending' when new.status in ('confirmed', 'done') then 'booked' else 'available' end,
    subject = case when new.status in ('pending', 'confirmed', 'done') then new.subject else null end,
    service = case when new.status in ('pending', 'confirmed', 'done') then new.service else null end
  where id = new.slot_id;
  return new;
end $$;

create or replace function reschedule_booking(p_booking uuid, p_slot uuid) returns void language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype;
begin
  select * into b from bookings where id = p_booking and student_id = auth.uid();
  if not found then raise exception 'Pemesanan tidak ditemukan'; end if;
  if b.status not in ('pending', 'confirmed') then raise exception 'Pemesanan ini tidak bisa diubah'; end if;
  perform 1 from availability_slots where id = p_slot and buddy_id = b.buddy_id and status = 'available';
  if not found then raise exception 'Slot tidak tersedia'; end if;
  update availability_slots set status = 'available', subject = null, service = null where id = b.slot_id;
  update bookings set slot_id = p_slot, status = 'pending' where id = p_booking; -- trigger menandai slot baru
end $$;

-- 4) Sesi Student dengan Student (peer)
create table if not exists peer_sessions (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade, creator_name text,
  service text not null default 'online' check (service in ('online', 'offline')),
  subject text not null, starts_at timestamptz not null,
  capacity int not null default 2 check (capacity between 2 and 6), member_count int not null default 1,
  location text, note text, status text not null default 'open' check (status in ('open', 'full', 'cancelled')),
  created_at timestamptz default now()
);
create table if not exists peer_members (
  session_id uuid references peer_sessions(id) on delete cascade, student_id uuid references profiles(id) on delete cascade,
  name text, whatsapp text, joined_at timestamptz default now(), primary key (session_id, student_id)
);
alter table peer_sessions enable row level security;
alter table peer_members enable row level security;

create or replace function is_peer_member(p_session uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from peer_members where session_id = p_session and student_id = auth.uid()) $$;

drop policy if exists "sesi peer dibaca" on peer_sessions;
create policy "sesi peer dibaca" on peer_sessions for select to authenticated using (true);
drop policy if exists "admin kelola sesi peer" on peer_sessions;
create policy "admin kelola sesi peer" on peer_sessions for all using (is_admin()) with check (is_admin());
drop policy if exists "anggota peer dibaca" on peer_members;
create policy "anggota peer dibaca" on peer_members for select using (student_id = auth.uid() or is_admin() or is_peer_member(session_id));

create or replace function create_peer(p_subject text, p_service text, p_starts_at timestamptz, p_capacity int, p_location text, p_note text, p_whatsapp text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid; nm text;
begin
  select full_name into nm from profiles where id = auth.uid() and role = 'student';
  if not found then raise exception 'Hanya Student yang dapat membuat sesi'; end if;
  insert into peer_sessions (creator_id, creator_name, service, subject, starts_at, capacity, location, note)
  values (auth.uid(), nm, p_service, p_subject, p_starts_at, greatest(2, least(coalesce(p_capacity, 2), 6)), p_location, p_note) returning id into sid;
  insert into peer_members (session_id, student_id, name, whatsapp) values (sid, auth.uid(), nm, p_whatsapp);
  return sid;
end $$;

create or replace function join_peer(p_session uuid, p_whatsapp text) returns void language plpgsql security definer set search_path = public as $$
declare s peer_sessions%rowtype; nm text; n int;
begin
  select full_name into nm from profiles where id = auth.uid() and role = 'student';
  if not found then raise exception 'Hanya Student yang dapat bergabung'; end if;
  select * into s from peer_sessions where id = p_session for update;
  if not found or s.status = 'cancelled' then raise exception 'Sesi tidak ditemukan'; end if;
  if s.starts_at < now() then raise exception 'Sesi sudah lewat'; end if;
  if s.member_count >= s.capacity then raise exception 'Sesi sudah penuh'; end if;
  insert into peer_members (session_id, student_id, name, whatsapp) values (p_session, auth.uid(), nm, p_whatsapp) on conflict do nothing;
  select count(*) into n from peer_members where session_id = p_session;
  update peer_sessions set member_count = n, status = case when n >= capacity then 'full' else 'open' end where id = p_session;
end $$;

create or replace function leave_peer(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from peer_members where session_id = p_session and student_id = auth.uid();
  select count(*) into n from peer_members where session_id = p_session;
  update peer_sessions set member_count = n, status = case when n = 0 then 'cancelled' when n >= capacity then 'full' else 'open' end where id = p_session;
end $$;

-- 5) Produk digital: file hanya terbuka untuk pembeli yang pembayarannya sudah dikonfirmasi admin
create table if not exists products (
  id uuid primary key default gen_random_uuid(), name text not null, description text, price int not null default 15000,
  active boolean not null default true, created_at timestamptz default now()
);
create table if not exists product_files (product_id uuid primary key references products(id) on delete cascade, url text not null);
create table if not exists product_orders (
  id uuid primary key default gen_random_uuid(), student_id uuid not null references profiles(id), product_id uuid not null references products(id),
  price int, status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')), created_at timestamptz default now()
);
alter table products enable row level security;
alter table product_files enable row level security;
alter table product_orders enable row level security;
drop policy if exists "produk dibaca" on products;
create policy "produk dibaca" on products for select using (active or is_admin());
drop policy if exists "admin kelola produk" on products;
create policy "admin kelola produk" on products for all using (is_admin()) with check (is_admin());
drop policy if exists "file produk" on product_files;
create policy "file produk" on product_files for select using (
  is_admin() or exists (select 1 from product_orders o where o.product_id = product_files.product_id and o.student_id = auth.uid() and o.status = 'paid'));
drop policy if exists "admin kelola file" on product_files;
create policy "admin kelola file" on product_files for all using (is_admin()) with check (is_admin());
drop policy if exists "pesanan produk dibaca" on product_orders;
create policy "pesanan produk dibaca" on product_orders for select using (student_id = auth.uid() or is_admin());
drop policy if exists "student pesan produk" on product_orders;
create policy "student pesan produk" on product_orders for insert with check (student_id = auth.uid() and status = 'pending');
drop policy if exists "admin ubah pesanan" on product_orders;
create policy "admin ubah pesanan" on product_orders for update using (is_admin());

create or replace function set_order_price() returns trigger language plpgsql security definer set search_path = public as $$
begin new.price := (select price from products where id = new.product_id); return new; end $$;
drop trigger if exists order_price on product_orders;
create trigger order_price before insert on product_orders for each row execute function set_order_price();

insert into products (name, description, price)
select * from (values
  ('Template Jadwal Belajar Mingguan', 'Jadwal 7 hari dengan blok waktu fokus, istirahat, dan evaluasi. Siap cetak A4.', 15000),
  ('Planner Semester', 'Perencana satu semester: target mata kuliah, deadline tugas, dan jadwal ujian.', 15000),
  ('Tracker Produktivitas Harian', 'Lacak jam belajar, mood, dan kebiasaan harian dalam satu lembar.', 15000)) v(n, d, p)
where not exists (select 1 from products);

-- 6) Izin API
grant select on services, products to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- ===== Diskon, opsi accountability, mapel admin (sama dengan update-fitur-5.sql) =====
-- 1) Layanan: opsi (accountability online/offline) + diskon
alter table services add column if not exists options jsonb not null default '[]'::jsonb;
alter table services add column if not exists discount_percent int not null default 0 check (discount_percent between 0 and 90);
alter table services add column if not exists discount_label text;
alter table services add column if not exists discount_until date;
update services set options = '[{"id":"online","label":"Online","price":59000},{"id":"offline","label":"Offline (tatap muka)","price":59000}]'::jsonb,
  description = 'Pendampingan personal untuk membantu kamu menyelesaikan target. Khusus dengan Study Buddy, secara online atau offline.'
 where id = 'accountability' and options = '[]'::jsonb;

-- 2) Pemesanan: mode online/offline untuk accountability
alter table bookings add column if not exists mode text;

-- 3) Produk: diskon, dan harga pesanan dihitung server (tidak bisa dimanipulasi dari browser)
alter table products add column if not exists discount_percent int not null default 0 check (discount_percent between 0 and 90);
alter table products add column if not exists discount_label text;
alter table products add column if not exists discount_until date;
create or replace function set_order_price() returns trigger language plpgsql security definer set search_path = public as $$
declare p products%rowtype; pct int;
begin
  select * into p from products where id = new.product_id;
  pct := case when p.discount_percent > 0 and (p.discount_until is null or p.discount_until >= current_date) then least(p.discount_percent, 90) else 0 end;
  new.price := round(p.price * (100 - pct) / 100.0 / 100) * 100;
  return new;
end $$;

-- 4) Mapel / mata kuliah yang dikonfirmasi admin (selain yang otomatis muncul dari Study Buddy)
create table if not exists subjects (name text primary key, status text not null default 'active' check (status in ('active', 'hidden')), created_at timestamptz default now());
insert into subjects (name) values ('Matematika'), ('Fisika'), ('Kimia'), ('Biologi'), ('Bahasa Inggris'), ('Bahasa Indonesia'),
  ('Kalkulus'), ('Statistika'), ('Pemrograman Dasar'), ('Akuntansi'), ('Ekonomi'), ('Algoritma') on conflict do nothing;
alter table subjects enable row level security;
drop policy if exists "mapel dibaca" on subjects;
create policy "mapel dibaca" on subjects for select using (true);
drop policy if exists "admin kelola mapel" on subjects;
create policy "admin kelola mapel" on subjects for all using (is_admin()) with check (is_admin());
grant select on subjects to anon;

-- 5) Pendaftar Study Buddy baru = notifikasi untuk semua admin (muncul di dashboard Admin, tab Notifikasi)
create or replace function notify_admins_new_buddy() returns trigger language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if new.approval = 'pending' then
    select coalesce(full_name, email, 'Pendaftar baru') into nm from profiles where id = new.id;
    insert into notifications (user_id, message) select id, 'Study Buddy baru menunggu persetujuan: ' || nm from profiles where role = 'admin';
  end if;
  return new;
end $$;
drop trigger if exists buddy_new_notify on buddy_profiles;
create trigger buddy_new_notify after insert on buddy_profiles for each row execute function notify_admins_new_buddy();

grant select, insert, update, delete on all tables in schema public to authenticated;

-- 6) Jenjang hanya SMA dan Mahasiswa
update buddy_profiles set levels = array(select distinct case when l = 'Universitas' then 'Mahasiswa' else l end from unnest(levels) l where l in ('SMA', 'Universitas', 'Mahasiswa'));
update buddy_profiles set levels = '{SMA,Mahasiswa}' where coalesce(array_length(levels, 1), 0) = 0;
update profiles set level = case when level = 'Universitas' then 'Mahasiswa' when level in ('SD', 'SMP') then null else level end where level is not null;
