// Pembaca .env sederhana (tanpa dependensi). Environment variable sistem selalu menang atas isi .env.
const fs = require('fs');
const path = require('path');
function loadEnv(root) {
  const file = path.join(root, '.env');
  const out = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m || line.trim().startsWith('#')) continue;
      out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return { ...out, ...process.env };
}
module.exports = { loadEnv };
