-- Diagnosa: siapa saja akun Study Buddy dan status persetujuannya.
-- Kolom approval = pending berarti akan muncul di Admin, tab Persetujuan. Kosong / student berarti akun itu belum berperan Study Buddy.
select u.email, p.role, b.approval, p.full_name, u.created_at
from auth.users u
left join profiles p on p.id = u.id
left join buddy_profiles b on b.id = u.id
order by u.created_at desc;
