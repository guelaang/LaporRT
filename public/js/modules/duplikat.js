/**
 * LaporRT - Deteksi laporan duplikat (kategori + kemiripan teks + jarak GPS)
 */
const Duplikat = (() => {
  const STOP = new Set(['di','ke','dan','yang','dengan','dekat','depan','jalan','jl','rt','rw','no','nomor','ada','sudah','sangat','untuk','dari','pada','ini','itu']);
  const tok = (s) => new Set(String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)));
  const jaccard = (a, b) => { if (!a.size || !b.size) return 0; let i = 0; a.forEach(x => b.has(x) && i++); return i / (a.size + b.size - i); };
  const meters = (la1, ln1, la2, ln2) => {
    const R = 6371000, r = (d) => d * Math.PI / 180, dLa = r(la2 - la1), dLn = r(ln2 - ln1);
    const a = Math.sin(dLa / 2) ** 2 + Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(dLn / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  };

  const find = ({ title, categoryId, location, lat, lng }) => {
    const t = tok(title), l = tok(location);
    return DB.Reports.getAll()
      .filter(r => ['menunggu', 'ditinjau', 'diproses'].includes(r.status))
      .map(r => {
        let score = jaccard(t, tok(r.title)) * 2 + jaccard(l, tok(r.location)) * 1.5;
        if (categoryId && r.categoryId === categoryId) score += 0.6;
        if (lat != null && r.lat != null && meters(lat, lng, r.lat, r.lng) < 75) score += 1.5;
        return { r, score };
      })
      .filter(x => x.score >= 1.2).sort((a, b) => b.score - a.score).slice(0, 3).map(x => x.r);
  };

  const attach = (titleEl, catEl, locEl, warnEl) => {
    if (!titleEl || !warnEl) return;
    const run = Utils.debounce(() => {
      const found = find({ title: titleEl.value, categoryId: catEl?.value, location: locEl?.value, lat: window.Lokasi?.getLat(), lng: window.Lokasi?.getLng() });
      warnEl.innerHTML = found.length ? `
        <div class="dup-box"><strong>⚠️ Mungkin sudah pernah dilaporkan:</strong>
          ${found.map(r => `<a href="#/laporan/${r.id}" target="_blank" class="dup-item">• ${Utils.esc(r.title)} <small>(${Utils.statusLabel(r.status)} · 👍 ${r.likes || 0})</small></a>`).join('')}
          <small>Jika sama, cukup beri dukungan 👍 pada laporan tersebut agar tidak dobel.</small></div>` : '';
    }, 400);
    [titleEl, catEl, locEl].forEach(el => el && el.addEventListener('input', run));
    catEl && catEl.addEventListener('change', run);
  };
  return { find, attach };
})();
