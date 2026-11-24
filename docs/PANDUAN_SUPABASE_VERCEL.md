# Panduan: Database Supabase + Deploy Vercel

Alur singkat: **(A) Supabase** → **(B) jalankan di komputer** → **(C) GitHub** → **(D) Vercel**.
Tampilan menu Supabase/Vercel bisa sedikit berubah dari waktu ke waktu; nama fitur yang dicari tetap sama.

---

## A. Menyiapkan Supabase (database)

### A1. Buat proyek
1. Daftar/masuk di https://supabase.com → **New project**.
2. Isi **Name** (mis. `laporrt`), **Database Password** (simpan!), **Region** pilih yang terdekat (mis. *Southeast Asia (Singapore)*), lalu **Create new project**. Tunggu ±2 menit.

### A2. Buat tabel (jalankan SQL)
1. Menu kiri **SQL Editor** → **New query**.
2. Buka file `supabase/schema.sql` di proyek ini, **salin seluruh isinya**, tempel, klik **Run**.
   Hasil yang benar: *Success. No rows returned*. (Aman dijalankan ulang.)
3. **New query** lagi → tempel isi `supabase/seed.sql` → **Run** (mengisi kategori, pengaturan RT, pengumuman, jadwal contoh).

Yang dibuat otomatis oleh `schema.sql`: 13 tabel, aturan keamanan per peran (Row Level Security), trigger pembuat profil saat daftar,
bucket foto `report-photos`, dan Realtime.

### A3. Atur login email
Menu **Authentication → Sign In / Providers → Email**:
- Untuk **demo/TA**: matikan **Confirm email** supaya pengguna langsung bisa masuk setelah daftar.
- Jika dibiarkan aktif: pengguna wajib klik tautan di email (layanan email bawaan Supabase dibatasi jumlah kirimnya; untuk produksi pasang SMTP sendiri).

### A4. Ambil kunci API
Menu **Project Settings → API** (atau tombol **Connect** di atas):
| Nilai | Dipakai untuk | Rahasia? |
|---|---|---|
| **Project URL** (`https://xxxx.supabase.co`) | `SUPABASE_URL` | Tidak |
| **anon public** key (`eyJ...`) atau **publishable** key (`sb_publishable_...`) | `SUPABASE_ANON_KEY` | Tidak — aman di browser karena data dijaga RLS |
| **service_role** / secret key | hanya `npm run seed:demo` di komputer Anda | **YA — jangan pernah di-commit, jangan masuk Vercel/browser** |

---

## B. Menjalankan di komputer (localhost)

```powershell
cd "C:\Users\Public\TA CLAUDE BOSS\TA Gilang v3"
copy .env.example .env          # lalu buka .env dan isi SUPABASE_URL + SUPABASE_ANON_KEY
npm run dev                     # membuat public/js/config.js dari .env lalu menjalankan server
```
Buka **http://localhost:3000**. (Port bentrok? `set PORT=4000` di CMD / `$env:PORT=4000` di PowerShell, lalu `npm run dev`.)
Tidak perlu `npm install` — proyek ini tanpa dependensi.

### Membuat akun demo (opsional, cara cepat)
1. Di `.env` isi juga `SUPABASE_SERVICE_ROLE_KEY` (dari A4).
2. Jalankan `npm run seed:demo`. Ini membuat 4 akun + 4 laporan contoh:

| Peran | Email | Password |
|---|---|---|
| Admin | admin@rt05.id | admin123 |
| Pimpinan | ketua@rt05.id | ketua123 |
| Warga | ani@warga.id / budi@warga.id | warga123 |

3. **Setelah demo selesai, ganti/hapus akun-akun ini** (passwordnya diketahui publik di repositori).

### Cara manual (tanpa service key)
**Authentication → Users → Add user → Create new user** (centang *Auto Confirm User*), lalu di SQL Editor:
```sql
update public.profiles set role = 'admin'    where email = 'emailanda@contoh.com';
update public.profiles set role = 'pimpinan' where email = 'ketua@contoh.com';
```
Akun yang mendaftar lewat aplikasi otomatis berperan **warga**; hanya admin (atau SQL ini) yang bisa menaikkan peran.

> Pastikan **satu admin** dibuat lebih dulu, karena admin yang mengelola peran akun lain lewat menu *Kelola Pengguna*.

---

## C. Mengunggah ke GitHub

```bash
git init
git add .
git commit -m "LaporRT v3"
git branch -M main
git remote add origin https://github.com/USERNAME/laporrt.git     # buat repo kosong dulu di github.com (Private disarankan)
git push -u origin main
```
`.gitignore` sudah mengecualikan `.env` dan `public/js/config.js` — periksa dengan `git status` bahwa **tidak ada `.env`** yang ikut.

---

## D. Deploy ke Vercel

1. https://vercel.com → **Add New… → Project** → **Import** repo `laporrt` dari GitHub.
2. Pengaturan (sudah otomatis dari `vercel.json`, cukup periksa):
   - **Framework Preset:** Other
   - **Build Command:** `node scripts/build-config.js`
   - **Output Directory:** `public`
   - **Install Command:** biarkan kosong/default
3. Buka **Environment Variables**, tambahkan (centang Production, Preview, Development):
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_ANON_KEY` = anon / publishable key
   **Jangan** menambahkan service_role key.
4. Klik **Deploy**. Selesai dalam ±1 menit → Anda mendapat alamat `https://laporrt-xxxx.vercel.app`.
5. **Wajib:** kembali ke Supabase → **Authentication → URL Configuration**:
   - **Site URL** = alamat Vercel Anda
   - **Redirect URLs** tambahkan `https://laporrt-xxxx.vercel.app/**` dan `http://localhost:3000/**`
6. Uji di alamat Vercel: login, buat laporan + foto, buka di HP (instal PWA lewat menu browser "Tambahkan ke layar utama"). HTTPS membuat GPS & instal PWA berfungsi.

**Memperbarui aplikasi:** cukup `git push` — Vercel otomatis build ulang.
**Mengubah environment variable:** setelah disimpan, lakukan **Deployments → … → Redeploy** (nilainya ditanam saat build).
**Domain sendiri:** Project → Settings → Domains.

---

## E. Cara kerjanya

```
Browser (PWA) ──supabase-js──▶ Supabase
   │  DB.* (cache memori, instan)      ├─ Auth      : login/daftar, password di-hash di server
   │  tulis → antrean → Supabase       ├─ Postgres  : 13 tabel + RLS (hak akses per peran)
   └◀── Realtime: perubahan perangkat  ├─ Storage   : foto laporan (bucket report-photos)
        lain memuat ulang otomatis     └─ Realtime  : sinkron antar pengguna
```
- Halaman tetap memanggil `DB.Reports.getAll()` dsb. seperti sebelumnya; `js/db.js` yang berbicara dengan Supabase.
- **Keamanan dijaga di database**, bukan di JavaScript: walau seseorang mengutak-atik kode di browser, warga tetap tidak bisa menaikkan peran, mengubah status laporan, atau membaca audit (sudah diuji — lihat bagian F).

| Aksi | Warga | Pimpinan | Admin |
|---|:--:|:--:|:--:|
| Baca laporan, jadwal, pengumuman | ✅ | ✅ | ✅ |
| Buat laporan, dukung, komentar, ikut gotong royong | ✅ | ✅ | ✅ |
| Ubah status laporan, buat jadwal/pengumuman, absensi, foto bukti | ❌ | ✅ | ✅ |
| Lihat data kontak warga lain (email, telepon) | ❌ | ✅ | ✅ |
| Ubah peran/nonaktifkan akun, kategori, pengaturan, hapus laporan, baca audit & moderasi | ❌ | ❌ | ✅ |

---

## F. Pengujian yang sudah dilakukan
- `schema.sql` dijalankan di **PostgreSQL asli** (termasuk dijalankan ulang) dan **41 skenario hak akses** lolos
  (mis. anon terkunci, warga tidak bisa naik role / mengubah status / memalsukan riwayat, akun nonaktif ditolak).
- Aplikasi dijalankan di **Chromium** melawan database tersebut: **52 skenario** lolos
  (login, registrasi, buat laporan, like/komentar, gotong royong + kuota, absensi, moderasi, audit, ekspor, semua halaman peran).
- Belum diuji: koneksi ke proyek Supabase **Anda** (butuh akun Anda), Realtime lintas perangkat, dan unggah foto ke Storage sungguhan.
  Lakukan uji cepat di akhir panduan ini setelah deploy.

### Uji cepat setelah deploy (5 menit)
1. Daftar akun baru → di Supabase *Table Editor → profiles* muncul baris baru (role `warga`).
2. Masuk sebagai warga → buat laporan **dengan foto** → cek *Storage → report-photos* dan tabel `reports`.
3. Buka aplikasi yang sama di dua perangkat (warga & pimpinan) → pimpinan ubah status → di perangkat warga status berubah sendiri (Realtime).
4. Warga buka `/admin/audit` → harus ditolak.

---

## G. Masalah yang sering muncul

| Gejala | Penyebab & solusi |
|---|---|
| Halaman "**Supabase belum dikonfigurasi**" | `SUPABASE_URL`/`SUPABASE_ANON_KEY` kosong. Lokal: isi `.env` lalu `npm run dev`. Vercel: isi Environment Variables → **Redeploy** |
| Build Vercel gagal "SUPABASE_URL ... belum diisi" | Variabel belum ditambahkan / salah nama |
| Build gagal "Itu service_role key" | Anda memasukkan kunci rahasia. Pakai **anon/publishable** key |
| Login: "Email belum dikonfirmasi" | Matikan *Confirm email* (A3) atau klik tautan di email |
| `permission denied` / `row-level security` | `schema.sql` belum dijalankan penuh, atau akun berperan warga mencoba aksi pimpinan |
| Foto gagal diunggah | Bucket `report-photos` belum ada (jalankan ulang `schema.sql`); ukuran maks 5 MB; format JPG/PNG/WebP |
| Perubahan dari perangkat lain tidak muncul | Jalankan ulang bagian 8 `schema.sql` (Realtime) atau cek *Database → Publications → supabase_realtime* |
| Tampilan lama / menu tidak berubah | Cache service worker: F12 → Application → Service Workers → **Unregister** → Clear site data |
| Proyek tidak bisa diakses setelah lama tidak dipakai | Proyek gratis Supabase **di-pause** otomatis bila tidak aktif ±1 minggu; buka dashboard → **Restore project** |
| Daftar lebih dari 1000 laporan tidak termuat semua | Batas bawaan 1000 baris/permintaan (*Project Settings → API → Max rows*). Untuk skala RT/RW tidak masalah |

## H. Catatan keamanan
- URL dan anon key terlihat di browser — memang begitu rancangannya. **Yang melindungi data adalah RLS** di `schema.sql`.
- Jangan pernah mengunggah `.env`; jangan masukkan service_role key ke Vercel.
- Notifikasi dapat dikirim ke pengguna lain oleh pengguna login mana pun (diperlukan agar status laporan bisa memberi tahu pelapor). Di produksi sebaiknya dipindah ke trigger database.
- Ganti semua akun/password demo sebelum dipakai warga sungguhan.
- Foto lama tidak otomatis dihapus dari Storage saat laporan dihapus.
