/**
 * Membuat 4 akun demo + beberapa laporan contoh di Supabase.   Jalankan:  npm run seed:demo
 * Butuh SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env (kunci RAHASIA — hanya untuk komputer Anda, JANGAN dimasukkan ke Vercel/GitHub).
 */
const path = require('path');
const { loadEnv } = require('./env');
const env = loadEnv(path.join(__dirname, '..'));
const URL_ = (env.SUPABASE_URL || '').replace(/\/$/, '');
const SVC = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY;
if (!URL_ || !SVC) { console.error('✖ Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di file .env terlebih dulu.'); process.exit(1); }

const H = { apikey: SVC, Authorization: 'Bearer ' + SVC, 'Content-Type': 'application/json' };
const api = async (method, p, body, extra = {}) => {
  const res = await fetch(URL_ + p, { method, headers: { ...H, ...extra }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
  return { ok: res.ok, status: res.status, json };
};

const USERS = [
  { email: 'admin@rt05.id', password: 'admin123', name: 'Admin Sistem',     role: 'admin' },
  { email: 'ketua@rt05.id', password: 'ketua123', name: 'Bapak Supriyadi',  role: 'pimpinan' },
  { email: 'ani@warga.id',  password: 'warga123', name: 'Ani Rahayu',       role: 'warga' },
  { email: 'budi@warga.id', password: 'warga123', name: 'Budi Santoso',     role: 'warga' },
];

(async () => {
  const ids = {};
  for (const u of USERS) {
    let r = await api('POST', '/auth/v1/admin/users', { email: u.email, password: u.password, email_confirm: true,
      user_metadata: { name: u.name, phone: '081234567890', address: 'Jl. Melati No. 1', rt: '05', rw: '02' } });
    if (r.ok) ids[u.email] = r.json.id;
    else {
      const list = await api('GET', '/auth/v1/admin/users?per_page=200');
      const found = (list.json.users || []).find(x => x.email === u.email);
      if (!found) { console.error('✖ Gagal membuat', u.email, r.json); process.exit(1); }
      ids[u.email] = found.id;
    }
    await api('PATCH', `/rest/v1/profiles?id=eq.${ids[u.email]}`, { role: u.role, name: u.name }, { Prefer: 'return=minimal' });
    console.log(`✔ ${u.role.padEnd(8)} ${u.email}`);
  }

  const ani = ids['ani@warga.id'], budi = ids['budi@warga.id'], ketua = ids['ketua@rt05.id'];
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const reports = [
    { id: 'rep_demo1', title: 'Jalan berlubang di depan Pos Ronda', description: 'Lubang cukup dalam dan berbahaya bagi pengendara motor, terutama saat malam hari.', category_id: 'cat_1', category_name: 'Jalan Rusak', location: 'Jl. Melati, depan Pos Ronda RT 05', urgency: 'tinggi', status: 'diproses', reported_by: ani, reporter_name: 'Ani Rahayu', created_at: day(5) },
    { id: 'rep_demo2', title: 'Lampu jalan padam di Gang Mawar', description: 'Sudah tiga hari lampu jalan mati sehingga gang sangat gelap.', category_id: 'cat_2', category_name: 'Lampu Padam', location: 'Gang Mawar RT 05', urgency: 'sedang', status: 'menunggu', reported_by: budi, reporter_name: 'Budi Santoso', created_at: day(2) },
    { id: 'rep_demo3', title: 'Saluran air tersumbat sampah', description: 'Saluran di sisi timur lapangan tersumbat dan menggenang saat hujan.', category_id: 'cat_3', category_name: 'Saluran Tersumbat', location: 'Lapangan RT 05 sisi timur', urgency: 'tinggi', status: 'diproses', reported_by: ani, reporter_name: 'Ani Rahayu', created_at: day(4) },
    { id: 'rep_demo4', title: 'Ayunan taman bermain rusak', description: 'Rantai ayunan putus, berbahaya untuk anak-anak.', category_id: 'cat_5', category_name: 'Taman Rusak', location: 'Taman Bermain RT 05', urgency: 'rendah', status: 'selesai', reported_by: budi, reporter_name: 'Budi Santoso', created_at: day(12) },
  ];
  let r = await api('POST', '/rest/v1/reports', reports, { Prefer: 'resolution=ignore-duplicates,return=minimal' });
  if (!r.ok) console.warn('⚠ laporan contoh:', r.json);
  const hist = [];
  reports.forEach(x => { hist.push({ report_id: x.id, status: 'menunggu', note: 'Laporan dikirim oleh warga', by_user: x.reported_by, created_at: x.created_at });
    if (x.status !== 'menunggu') hist.push({ report_id: x.id, status: 'ditinjau', note: 'Laporan sedang ditinjau pengurus', by_user: ketua, created_at: day(3) });
    if (x.status === 'diproses' || x.status === 'selesai') hist.push({ report_id: x.id, status: 'diproses', note: 'Sedang ditangani', by_user: ketua, created_at: day(2) });
    if (x.status === 'selesai') hist.push({ report_id: x.id, status: 'selesai', note: 'Perbaikan selesai', by_user: ketua, created_at: day(1) }); });
  const existing = await api('GET', '/rest/v1/report_history?report_id=like.rep_demo*&select=id&limit=1');
  if (existing.ok && existing.json.length === 0) await api('POST', '/rest/v1/report_history', hist, { Prefer: 'return=minimal' });
  console.log('✔ laporan contoh siap.\n\nSelesai. Login dengan admin@rt05.id / admin123');
})().catch(e => { console.error('✖', e.message); process.exit(1); });
