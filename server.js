/**
 * LaporRT — server pengembangan lokal (hanya file statis; database ada di Supabase).
 *   npm run dev   -> membuat public/js/config.js dari .env lalu menjalankan server ini
 * Header keamanan dibaca dari vercel.json agar perilaku lokal = produksi (termasuk CSP).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'public');
const PORT = process.env.PORT || require('./scripts/env').loadEnv(__dirname).PORT || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

let globalHeaders = {};
try {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'vercel.json'), 'utf8'));
  const g = (cfg.headers || []).find(h => h.source === '/(.*)');
  if (g) g.headers.forEach(h => { globalHeaders[h.key] = h.value; });
} catch { /* tanpa header tambahan */ }

http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  let filePath = path.join(ROOT, urlPath);
  if (!path.resolve(filePath).startsWith(path.resolve(ROOT))) { res.writeHead(403); return res.end('Forbidden'); }
  const ext = path.extname(filePath).toLowerCase();

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (ext && ext !== '.html') { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not Found'); }
      return fs.readFile(path.join(ROOT, 'index.html'), (e2, idx) => {
        if (e2) { res.writeHead(500); return res.end('index.html tidak ditemukan'); }
        res.writeHead(200, { ...globalHeaders, 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' }); res.end(idx);
      });
    }
    res.writeHead(200, { ...globalHeaders, 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log('\n  LaporRT (dev)  ->  http://localhost:' + PORT);
  console.log('  Konfigurasi    ->  ' + (fs.existsSync(path.join(ROOT, 'js', 'config.js')) ? 'public/js/config.js ada' : 'config.js belum ada (jalankan: npm run build)'));
  console.log('  Tekan Ctrl+C untuk berhenti\n');
});
