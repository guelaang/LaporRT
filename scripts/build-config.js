/**
 * Membuat public/js/config.js dari environment variable.
 *   Lokal  : isi .env  (SUPABASE_URL, SUPABASE_ANON_KEY)
 *   Vercel : Project → Settings → Environment Variables  (Build Command: node scripts/build-config.js)
 * Hanya nilai PUBLIK (URL + anon/publishable key) yang ditulis ke browser.
 */
const fs = require('fs');
const path = require('path');
const { loadEnv } = require('./env');

const root = path.join(__dirname, '..');
const env = loadEnv(root);
const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
const key = (env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();
const onVercel = !!env.VERCEL;

const fail = (msg) => { console.error('\n✖ ' + msg + '\n'); process.exit(1); };

if (!url || !key) {
  const msg = 'SUPABASE_URL dan/atau SUPABASE_ANON_KEY belum diisi.';
  if (onVercel) fail(msg + ' Isi di Vercel → Settings → Environment Variables, lalu Redeploy.');
  console.warn('⚠ ' + msg + ' Aplikasi akan menampilkan halaman petunjuk konfigurasi.');
}
if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) {
  fail('SUPABASE_URL tidak valid. Contoh: https://abcdefghijklmnop.supabase.co');
}
// Pengaman: jangan pernah mengirim service_role key ke browser
if (key.split('.').length === 3) {
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
    if (payload.role === 'service_role') fail('Itu service_role key (RAHASIA). Pakai "anon" / "publishable" key di SUPABASE_ANON_KEY.');
  } catch { /* bukan JWT standar */ }
}
if (/^sb_secret_/.test(key)) fail('Itu secret key (RAHASIA). Pakai "publishable" key.');

const out = path.join(root, 'public', 'js', 'config.js');
const body = `/* Dibuat otomatis oleh scripts/build-config.js — jangan diedit / di-commit. */
window.LAPORRT_CONFIG = ${JSON.stringify({ SUPABASE_URL: url, SUPABASE_ANON_KEY: key }, null, 2)};
`;
fs.writeFileSync(out, body);
console.log(`✔ config.js dibuat (${url ? url.replace(/^https:\/\//, '') : 'kosong'})`);
