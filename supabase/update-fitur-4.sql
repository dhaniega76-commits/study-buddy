-- Jalankan SEKALI di SQL Editor (aman diulang), SETELAH update-fitur-3.sql dan fix-grants.sql.
-- Untuk: jenis layanan & harga, paket, sesi Student↔Student, produk digital, info jadwal (tooltip), profil Student & Study Buddy.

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
