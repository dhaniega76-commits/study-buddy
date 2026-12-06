-- Jalankan SEKALI di SQL Editor (aman diulang), SETELAH update-fitur-4.sql.
-- Untuk: diskon, opsi online/offline accountability, mapel yang diatur admin, notifikasi admin untuk pendaftar baru.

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

-- 6) Jenjang hanya SMA dan Mahasiswa
update buddy_profiles set levels = array(select distinct case when l = 'Universitas' then 'Mahasiswa' else l end from unnest(levels) l where l in ('SMA', 'Universitas', 'Mahasiswa'));
update buddy_profiles set levels = '{SMA,Mahasiswa}' where coalesce(array_length(levels, 1), 0) = 0;
update profiles set level = case when level = 'Universitas' then 'Mahasiswa' when level in ('SD', 'SMP') then null else level end where level is not null;

grant select, insert, update, delete on all tables in schema public to authenticated;
