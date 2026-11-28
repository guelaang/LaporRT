/**
 * LaporRT - Ekspor data (CSV untuk Excel), rekap per periode, cetak
 * CSV memakai pemisah ';' + BOM UTF-8 agar langsung rapi di Excel dengan pengaturan regional Indonesia.
 */
const Ekspor = (() => {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s;               // cegah formula injection di Excel
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const download = (name, headers, rows) => {
    const csv = '\uFEFFsep=;\r\n' + [headers, ...rows].map(r => r.map(cell).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    Toast.success('File CSV diunduh');
  };

  const inRange = (iso, from, to) => { const d = iso.slice(0, 10); return (!from || d >= from) && (!to || d <= to); };
  const daysToFinish = (r) => {
    const fin = (r.history || []).find(h => h.status === 'selesai'); if (!fin) return null;
    return Math.max(0, (new Date(fin.date) - new Date(r.createdAt)) / 86400000);
  };

  const analyze = (reports) => {
    const byStatus = {}, byCat = {}, byMonth = {}; const fin = [];
    reports.forEach(r => {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      byCat[r.categoryName || '-'] = (byCat[r.categoryName || '-'] || 0) + 1;
      const m = r.createdAt.slice(0, 7); byMonth[m] = (byMonth[m] || 0) + 1;
      const d = daysToFinish(r); if (d != null) fin.push(d);
    });
    return { total: reports.length, byStatus, byCat, byMonth, avgDays: fin.length ? (fin.reduce((a, b) => a + b, 0) / fin.length) : null };
  };

  const page = () => {
    const today = new Date(), start = new Date(today - 90 * 86400000);
    const iso = (d) => d.toISOString().slice(0, 10);
    document.getElementById('page-content').innerHTML = `
      <div class="page-section">
        <h2 class="page-title" style="margin-bottom:0.875rem">📤 Ekspor & Rekap Musyawarah</h2>
        <div class="card" style="margin-bottom:var(--grid-gap)"><div class="card-body" style="display:flex;gap:.75rem;flex-wrap:wrap;align-items:end">
          <div><label class="form-label">Dari</label><input type="date" class="form-control" id="ex-from" value="${iso(start)}"></div>
          <div><label class="form-label">Sampai</label><input type="date" class="form-control" id="ex-to" value="${iso(today)}"></div>
          <button class="btn btn-primary" id="ex-apply">Terapkan</button>
        </div></div>
        <div id="ex-result"></div>
      </div>`;

    const render = () => {
      const from = document.getElementById('ex-from').value, to = document.getElementById('ex-to').value;
      const reports = DB.Reports.getAll().filter(r => inRange(r.createdAt, from, to));
      const a = analyze(reports);
      const done = a.byStatus.selesai || 0;
      const sch = DB.Schedules.getAll().filter(s => inRange(s.date + 'T00', from, to));
      const bars = (obj) => Object.entries(obj).sort((x, y) => y[1] - x[1]).map(([k, v]) =>
        `<tr><td>${Utils.esc(k)}</td><td style="width:55%"><div class="bar"><div style="width:${a.total ? v / a.total * 100 : 0}%"></div></div></td><td>${v}</td></tr>`).join('');

      document.getElementById('ex-result').innerHTML = `
        <div class="ex-stats">
          <div><b>${a.total}</b><span>Laporan</span></div>
          <div><b>${done}</b><span>Selesai (${a.total ? Math.round(done / a.total * 100) : 0}%)</span></div>
          <div><b>${a.avgDays == null ? '-' : a.avgDays.toFixed(1)}</b><span>Rata-rata hari selesai</span></div>
          <div><b>${sch.length}</b><span>Kegiatan gotong royong</span></div>
        </div>
        <div class="cards-grid-2" style="margin:var(--grid-gap) 0">
          <div class="card"><div class="card-body"><p class="section-title mb-3">Per Kategori</p><table class="mod-table"><tbody>${bars(a.byCat) || '<tr><td>Tidak ada data</td></tr>'}</tbody></table></div></div>
          <div class="card"><div class="card-body"><p class="section-title mb-3">Tren Bulanan</p><table class="mod-table"><tbody>${bars(Object.fromEntries(Object.entries(a.byMonth).sort()))}</tbody></table></div></div>
        </div>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button class="btn btn-secondary" id="ex-rep">⬇️ CSV Laporan</button>
          <button class="btn btn-secondary" id="ex-sch">⬇️ CSV Kehadiran Gotong Royong</button>
          ${Auth.isAdmin() ? '<button class="btn btn-secondary" id="ex-aud">⬇️ CSV Jejak Audit</button>' : ''}
          <button class="btn btn-primary" id="ex-print">🖨️ Cetak / Simpan PDF</button>
        </div>`;

      document.getElementById('ex-rep').onclick = () => download('laporan',
        ['ID', 'Tanggal', 'Judul', 'Kategori', 'Urgensi', 'Status', 'Lokasi', 'Latitude', 'Longitude', 'Pelapor', 'Dukungan', 'Hari Selesai'],
        reports.map(r => [r.id, r.createdAt.slice(0, 10), r.title, r.categoryName, r.urgency, Utils.statusLabel(r.status), r.location, r.lat ?? '', r.lng ?? '', r.reporterName, r.likes || 0, daysToFinish(r) == null ? '' : daysToFinish(r).toFixed(1)]));
      document.getElementById('ex-sch').onclick = () => {
        const users = DB.Users.getAll(), rows = [];
        sch.forEach(s => (s.participants || []).forEach(uid => rows.push([s.title, s.date, users.find(u => u.id === uid)?.name || uid, (s.attendance || {})[uid] || 'belum diabsen'])));
        download('kehadiran-gotong-royong', ['Kegiatan', 'Tanggal', 'Warga', 'Kehadiran'], rows);
      };
      const au = document.getElementById('ex-aud');
      if (au) au.onclick = () => download('audit', ['Waktu', 'Pelaku', 'Peran', 'Aksi', 'Keterangan'], Audit.getAll().map(r => [r.date, r.userName, r.role, r.action, r.detail]));
      document.getElementById('ex-print').onclick = () => print(reports, a, from, to);
    };
    document.getElementById('ex-apply').onclick = render; render();
  };

  const print = (reports, a, from, to) => {
    const st = DB.Settings.get(), w = window.open('', '_blank');
    if (!w) return Toast.warning('Izinkan pop-up untuk mencetak');
    w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Rekap ${Utils.esc(st.rtName)}</title>
      <style>body{font:12px Arial;padding:24px;color:#111}h1{font-size:18px;margin:0}table{width:100%;border-collapse:collapse;margin-top:12px}th{background:#16a34a;color:#fff;text-align:left}th,td{padding:6px 8px;border-bottom:1px solid #ddd;vertical-align:top}.sum span{margin-right:18px}</style></head><body>
      <h1>Rekapitulasi Laporan — ${Utils.esc(st.rtName)} / ${Utils.esc(st.rwName)}</h1>
      <p>${Utils.esc(st.kelurahan || '')} · Periode ${Utils.esc(from || '-')} s.d. ${Utils.esc(to || '-')} · Dicetak ${new Date().toLocaleString('id-ID')}</p>
      <p class="sum"><span>Total: <b>${a.total}</b></span><span>Selesai: <b>${a.byStatus.selesai || 0}</b></span><span>Rata-rata penyelesaian: <b>${a.avgDays == null ? '-' : a.avgDays.toFixed(1) + ' hari'}</b></span></p>
      <table><thead><tr><th>Tanggal</th><th>Judul</th><th>Kategori</th><th>Lokasi</th><th>Status</th></tr></thead><tbody>
      ${reports.map(r => `<tr><td>${r.createdAt.slice(0, 10)}</td><td>${Utils.esc(r.title)}</td><td>${Utils.esc(r.categoryName)}</td><td>${Utils.esc(r.location)}</td><td>${Utils.statusLabel(r.status)}</td></tr>`).join('')}
      </tbody></table><script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();
  };
  return { page, download, analyze };
})();
