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
