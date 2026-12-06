# Study Buddy

React + Vite + Supabase, siap deploy ke Cloudflare Pages.

## Menjalankan
```bash
npm install
npm run dev        # tanpa .env = mode demo (data contoh)
```

## Hubungkan Supabase
1. Buat project di supabase.com, jalankan `supabase/schema.sql` di SQL Editor. (Sudah pernah menjalankannya? Jalankan berurutan: `update-fitur.sql`, `update-fitur-2.sql`, `update-fitur-3.sql`, `fix-grants.sql`, `update-fitur-4.sql` (layanan, sesi Student↔Student, produk digital, profil), `update-fitur-5.sql` (diskon, opsi accountability, mapel admin, jenjang SMA/Mahasiswa), lalu `fix-search-path.sql`. Peran akun salah? Pakai `fix-roles.sql`. Study Buddy tidak muncul di Persetujuan? Pakai `fix-buddies.sql`. Jangan jalankan `schema.sql` lagi di proyek yang sudah ada.), lalu `supabase/update-fitur-3.sql` (login Google & persetujuan Study Buddy), lalu `supabase/fix-grants.sql` (izin tabel; wajib jika muncul "permission denied for table"), lalu `supabase/fix-search-path.sql`. Peran akun salah? Pakai `supabase/fix-roles.sql`.)
2. Salin `.env.example` jadi `.env`, isi URL dan anon key.
3. Daftar akun lewat halaman Masuk; jadikan admin lewat SQL (lihat akhir schema.sql).

## Deploy
Langkah lengkap ada di `DEPLOY.md` (via GitHub atau upload langsung).

## Peta folder
| Folder | Isi |
|---|---|
| `src/pages` | satu file = satu halaman (`dashboard/` untuk 3 peran) |
| `src/components` | potongan UI (`home/` = section landing page, `dash/` = kerangka & grafik dashboard) |
| `src/lib/api.js` | semua query Supabase |
| `src/lib/filterBuddies.js` | logika filter & urutan direktori |
| `src/hooks` | login (`useAuth`) dan ambil data (`useAsync`) |
| `src/styles` | `tokens.css` (warna/ukuran), base, layout, components, pages, `dashboard.css` (tema 3 peran di bagian atas file) |
| `src/data/demo.js` | data contoh mode demo |

Ubah tampilan: mulai dari `tokens.css`. Tambah halaman: buat file di `pages/` lalu 1 baris `<Route>` di `App.jsx`.
