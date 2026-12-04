-- Jalankan SEKALI di SQL Editor jika schema.sql sudah pernah dijalankan sebelumnya.
-- Isinya: ubah jadwal, notifikasi otomatis, rating & jumlah sesi otomatis.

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
