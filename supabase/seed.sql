-- =====================================================================
-- LaporRT — Data awal (jalankan SETELAH schema.sql). Aman dijalankan ulang.
-- =====================================================================

insert into public.categories (id, name, icon, color, active) values
  ('cat_1', 'Jalan Rusak',        '🛣️', '#ef4444', true),
  ('cat_2', 'Lampu Padam',        '💡', '#f59e0b', true),
  ('cat_3', 'Saluran Tersumbat',  '🌊', '#3b82f6', true),
  ('cat_4', 'Sampah Menumpuk',    '🗑️', '#8b5cf6', true),
  ('cat_5', 'Taman Rusak',        '🌳', '#22c55e', true),
  ('cat_6', 'Fasilitas Umum',     '🏗️', '#06b6d4', true),
  ('cat_7', 'Lainnya',            '📋', '#6b7280', true)
on conflict (id) do nothing;

insert into public.settings (id, rt_name, rw_name, kelurahan, kecamatan, kota, app_name)
values (1, 'RT 05', 'RW 02', 'Kelurahan Sukamaju', 'Kecamatan Cilandak', 'Jakarta Selatan', 'LaporRT')
on conflict (id) do nothing;

insert into public.announcements (id, title, content, type, pinned, creator_name) values
  ('ann_001', 'Selamat Datang di LaporRT! 🎉',
   E'Halo warga RT 05!\n\nSelamat datang di aplikasi LaporRT — platform pelaporan kerusakan fasilitas umum dan jadwal gotong royong warga. Laporkan kerusakan di sekitar Anda dan pantau penanganannya secara transparan.',
   'info', true, 'Pengurus RT 05'),
  ('ann_002', '⚠️ Perhatian: Kerja Bakti Minggu Depan',
   E'Diberitahukan kepada seluruh warga RT 05 bahwa akan diadakan KERJA BAKTI BERSIH LINGKUNGAN. Mohon kehadiran dan partisipasi seluruh warga.',
   'penting', false, 'Pengurus RT 05')
on conflict (id) do nothing;

insert into public.schedules (id, title, description, date, time, end_time, location, pic, notes, quota) values
  ('sch_001', 'Kerja Bakti Bersih Lingkungan RT 05',
   'Kegiatan bersih-bersih lingkungan RT 05 meliputi membersihkan selokan, menyapu jalan, dan memotong rumput liar.',
   current_date + 7, '07:00', '10:00', 'Berkumpul di Pos Ronda RT 05', 'Bapak Supriyadi (Ketua RT)',
   'Bawa alat kebersihan masing-masing.', 0),
  ('sch_002', 'Perbaikan Saluran Air Gang Melati',
   'Gotong royong memperbaiki saluran air yang tersumbat di Gang Melati.',
   current_date + 14, '08:00', '11:00', 'Gang Melati RT 05', 'Bapak Hendra (Seksi Pembangunan)',
   'Material sudah disiapkan. Mohon bantu tenaga.', 20)
on conflict (id) do nothing;
