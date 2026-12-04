# Deploy ke Cloudflare Pages (dapat link, tanpa `npm run dev`)

Cloudflare yang menjalankan build di servernya, jadi kamu tidak perlu install apa pun di laptop.

## Cara 1 — Lewat GitHub (disarankan, otomatis update)
1. Ekstrak `study-buddy.zip`.
2. Buka github.com > **New repository** (nama bebas, mis. `study-buddy`) > **uploading an existing file**.
   Seret **isi folder** `study-buddy` (bukan zip-nya) lalu **Commit changes**.
3. Buka dash.cloudflare.com > **Workers & Pages** > **Create** > tab **Pages** > **Connect to Git**.
4. Pilih repo `study-buddy` > **Begin setup**, isi:
   | Kolom | Nilai |
   |---|---|
   | Framework preset | Vite (atau None) |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
5. (Opsional, kalau pakai Supabase) **Environment variables**:
   `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`. Kosong = mode demo.
6. **Save and Deploy**. Tunggu 1–2 menit, link muncul: `https://nama-proyek.pages.dev`.

Setiap kali kamu mengubah file di GitHub, Cloudflare membangun ulang otomatis.

## Cara 2 — Upload langsung (tanpa GitHub)
Perlu menjalankan build sekali di laptop: `npm install` lalu `npm run build`.
Di Cloudflare: **Workers & Pages** > **Create** > **Pages** > **Upload assets**, beri nama proyek, seret folder `dist`.

## Tiga link dashboard
Setelah deploy, tiga pintu masuk berbeda:
- `https://nama-proyek.pages.dev/masuk/student` → dashboard `/student`
- `https://nama-proyek.pages.dev/masuk/study-buddy` → dashboard `/study-buddy`
- `https://nama-proyek.pages.dev/masuk/admin` → dashboard `/admin`

Mode demo: satu klik masuk. Dengan Supabase: login memakai akun, dan peran diambil dari database
(akun Admin dibuat lewat SQL di akhir `supabase/schema.sql`).

## Setelah pakai Supabase
Di Supabase > Authentication > URL Configuration, isi **Site URL** dengan link `.pages.dev` kamu.

## Login dengan Google (sekali setup)
1. **Google Cloud Console** (console.cloud.google.com): buat/pilih project, atur **Google Auth Platform / OAuth consent screen** (User type: External).
2. **Credentials, Create credentials, OAuth client ID, Web application**.
   - *Authorized JavaScript origins*: link situsmu, mis. `https://study-buddy.xxx.workers.dev`
   - *Authorized redirect URIs*: `https://<ID-PROJECT-SUPABASE>.supabase.co/auth/v1/callback`
     (salin persis dari Supabase: Authentication, Sign In / Providers, Google).
   - Simpan **Client ID** dan **Client secret**.
3. **Supabase**: Authentication, Sign In / Providers, **Google**, aktifkan, tempel Client ID & Secret, Save.
4. **Supabase**: Authentication, **URL Configuration**:
   - *Site URL*: link situsmu
   - *Redirect URLs*: tambahkan `https://link-situsmu/**`
5. Jalankan `supabase/update-fitur-3.sql` di SQL Editor (persetujuan Study Buddy).
