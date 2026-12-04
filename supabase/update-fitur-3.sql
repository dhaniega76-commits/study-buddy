-- Jalankan SEKALI di SQL Editor (aman diulang). Untuk: login Google + persetujuan Study Buddy oleh admin.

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
