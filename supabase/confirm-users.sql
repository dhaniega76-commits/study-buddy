-- Atasi "Email not confirmed": tandai semua akun yang sudah terdaftar sebagai terkonfirmasi.
-- Aman diulang. Setelah ini akun langsung bisa login dengan email & kata sandi.
update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where email_confirmed_at is null;

-- (Opsional) Cek hasilnya:
select email, email_confirmed_at is not null as terkonfirmasi, created_at from auth.users order by created_at;
