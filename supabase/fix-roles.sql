-- 1) Lihat peran tiap akun saat ini (kolom role harus admin / buddy / student)
select u.email, p.role, p.full_name from auth.users u left join profiles p on p.id = u.id order by u.created_at;

-- 2) Jadikan ADMIN (ganti email)
insert into profiles (id, full_name, role)
select id, 'Admin', 'admin' from auth.users where email = 'dhaniegavalenzea@gmail.com'
on conflict (id) do update set role = 'admin';

-- 3) Jadikan STUDY BUDDY (ganti email) — buddy_profiles ikut dibuat
insert into profiles (id, full_name, role)
select id, coalesce(raw_user_meta_data->>'full_name', 'Study Buddy'), 'buddy' from auth.users where email = 'dhaniega76@gmail.com'
on conflict (id) do update set role = 'buddy';
insert into buddy_profiles (id) select id from auth.users where email = 'dhaniega76@gmail.com' on conflict do nothing;
