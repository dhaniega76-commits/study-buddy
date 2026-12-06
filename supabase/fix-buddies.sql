-- Perbaiki Study Buddy yang "tidak muncul di Persetujuan" atau "tidak bisa masuk". Aman dijalankan berulang.

-- 1) Pastikan SETIAP akun berperan Study Buddy punya profil Study Buddy (status awal: menunggu)
insert into buddy_profiles (id) select id from profiles where role = 'buddy' on conflict (id) do nothing;

-- 2) Lihat semua Study Buddy dan status persetujuannya
select p.full_name, p.email, b.approval, p.created_at
from profiles p join buddy_profiles b on b.id = p.id
order by b.approval, p.created_at;

-- 3) Setujui SEMUA yang masih menunggu (hapus tanda -- di depan baris di bawah bila ingin dipakai)
-- update buddy_profiles set approval = 'approved' where approval = 'pending';

-- 4) Setujui satu akun berdasarkan email (ganti emailnya)
-- update buddy_profiles set approval = 'approved' where id = (select id from auth.users where email = 'GANTI@email.com');
