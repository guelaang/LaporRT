# LaporRT — Pelaporan Kerusakan Fasilitas Umum & Jadwal Gotong Royong (PWA + Supabase)

Aplikasi web progresif untuk RT/RW dengan tiga peran (Warga, Pimpinan, Admin). Data & login di **Supabase**, hosting di **Vercel**.

## Mulai cepat
```bash
cp .env.example .env     # isi SUPABASE_URL & SUPABASE_ANON_KEY  (Windows: copy .env.example .env)
npm run dev              # http://localhost:3000
npm run seed:demo        # opsional: akun & data contoh (butuh SUPABASE_SERVICE_ROLE_KEY di .env)
```
Panduan lengkap (Supabase → GitHub → Vercel): **`docs/PANDUAN_SUPABASE_VERCEL.md`**

## Struktur
```
public/                 seluruh frontend (folder yang di-deploy Vercel)
  index.html  sw.js  manifest.json  offline.html
  css/    style.css extra.css modules.css modern.css   (modern.css = desain & tema terang/gelap)
  js/     supabase-client.js db.js auth.js router.js app.js ui.js utils.js pages-extra.js
          modules/  icons network audit lokasi duplikat moderasi absensi ekspor register-routes
          vendor/   supabase.js, leaflet/   (berkas lokal, tanpa CDN)
  fonts/  icons/
supabase/   schema.sql (tabel + RLS + storage + realtime)   seed.sql
scripts/    build-config.js (env → config.js)   seed-demo.js   env.js
server.js   server dev lokal      vercel.json   konfigurasi deploy + header keamanan
```

## Fitur
Lini masa laporan publik · status bertahap (menunggu→ditinjau→diproses→selesai/ditolak) · foto, GPS & peta · deteksi laporan duplikat ·
dukungan & komentar · jadwal gotong royong + kuota + absensi + rekap partisipasi · pengumuman · notifikasi · moderasi konten ·
jejak audit · ekspor CSV/PDF + rekap per periode · kelola pengguna/peran/kategori · PWA (instal, offline) · tema terang/gelap/otomatis.
