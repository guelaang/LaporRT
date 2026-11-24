/**
 * LaporRT - Absensi gotong royong, kuota peserta, rekap partisipasi, pengingat H-1
 * Data kehadiran disimpan di schedule.attendance = { userId: 'hadir' | 'izin' | 'alpa' }
 */
const Absensi = (() => {
  const guardJoin = (id) => {
    const s = DB.Schedules.getById(id);
    if (s && s.quota > 0 && (s.participants || []).length >= s.quota) { Toast.error('Kuota peserta sudah penuh'); return false; }
    return true;
  };

  const page = () => {
    const id = Router.getParams().id, s = DB.Schedules.getById(id);
    if (!s) return Router.navigate('/jadwal');
    const att = { ...(s.attendance || {}) };
    const parts = s.participants || [];
    const users = DB.Users.getAll();
    const walkIn = users.filter(u => u.active && !parts.includes(u.id));
    const opt = (uid, v, label) => `<label class="att-opt att-${v}"><input type="radio" name="att-${uid}" value="${v}" ${att[uid] === v ? 'checked' : ''}><span>${label}</span></label>`;

    document.getElementById('page-content').innerHTML = `
      <div class="page-section">
        <a href="#/jadwal" class="btn btn-ghost btn-sm" style="margin-bottom:.5rem">← Kembali</a>
        <h2 style="font-size:1.125rem;font-weight:800">✅ Absensi: ${Utils.esc(s.title)}</h2>
        <p style="color:var(--color-text-secondary);font-size:.875rem">${Utils.formatDate(s.date)} · ${Utils.esc(s.time)} · ${Utils.esc(s.location)}${s.quota ? ` · Kuota ${parts.length}/${s.quota}` : ''}</p>
        <div class="card" style="margin-top:1rem"><div class="card-body">
          <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.75rem">
            <button class="btn btn-secondary btn-sm" id="att-all">Tandai semua hadir</button>
            <span id="att-sum" class="badge badge-gray"></span>
          </div>
          <div id="att-list">
          ${parts.length ? parts.map(uid => { const u = users.find(x => x.id === uid); return `
            <div class="att-row"><div><strong>${Utils.esc(u?.name || 'Warga terhapus')}</strong><br><small>${Utils.esc(u?.address || '')}</small></div>
            <div class="att-opts">${opt(uid, 'hadir', 'Hadir')}${opt(uid, 'izin', 'Izin')}${opt(uid, 'alpa', 'Alpa')}</div></div>`; }).join('')
            : '<p style="color:var(--color-text-muted)">Belum ada warga yang mendaftar.</p>'}
          </div>
          ${walkIn.length ? `<div class="form-group" style="margin-top:1rem"><label class="form-label">Tambah peserta yang hadir tanpa mendaftar</label>
            <div style="display:flex;gap:.5rem"><select class="form-control" id="att-walkin"><option value="">— pilih warga —</option>${walkIn.map(u => `<option value="${u.id}">${Utils.esc(u.name)}</option>`).join('')}</select>
            <button class="btn btn-secondary btn-sm" id="att-walkin-add">Tambah</button></div></div>` : ''}
        </div>
        <div class="card-footer" style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button class="btn btn-primary" id="att-save">💾 Simpan Absensi</button>
          ${s.status !== 'done' ? '<button class="btn btn-secondary" id="att-done">Tandai kegiatan selesai</button>' : '<span class="badge badge-selesai">Kegiatan selesai</span>'}
        </div></div>
      </div>`;

    const root = document.getElementById('page-content');
    const collect = () => { parts.forEach(uid => { const c = root.querySelector(`input[name="att-${uid}"]:checked`); if (c) att[uid] = c.value; else delete att[uid]; }); };
    const sum = () => { collect(); const v = Object.values(att); root.querySelector('#att-sum').textContent = `Hadir ${v.filter(x => x === 'hadir').length} · Izin ${v.filter(x => x === 'izin').length} · Alpa ${v.filter(x => x === 'alpa').length}`; };
    root.onchange = sum; sum();
    root.querySelector('#att-all') && (root.querySelector('#att-all').onclick = () => { root.querySelectorAll('input[value="hadir"]').forEach(i => i.checked = true); sum(); });
    root.querySelector('#att-save').onclick = () => { collect(); DB.Schedules.update(id, { attendance: att }); Audit.log('ABSENSI', `Absensi "${s.title}" disimpan`); Toast.success('Absensi tersimpan'); };
    const wa = root.querySelector('#att-walkin-add');
    if (wa) wa.onclick = () => { const uid = root.querySelector('#att-walkin').value; if (!uid) return; collect(); att[uid] = 'hadir'; DB.Schedules.update(id, { participants: [...parts, uid], attendance: att }); page(); };
    const dn = root.querySelector('#att-done');
    if (dn) dn.onclick = () => { collect(); DB.Schedules.update(id, { attendance: att, status: 'done' }); Toast.success('Kegiatan ditandai selesai'); page(); };
  };

  /* ---------- Rekap partisipasi per warga ---------- */
  const rekap = () => {
    const sch = DB.Schedules.getAll().filter(s => s.status === 'done' || Utils.daysUntil(s.date) < 0);
    return DB.Users.getAll().filter(u => u.role === 'warga').map(u => {
      const ikut = sch.filter(s => (s.participants || []).includes(u.id));
      const hadir = sch.filter(s => (s.attendance || {})[u.id] === 'hadir').length;
      return { nama: u.name, alamat: u.address || '', kegiatan: sch.length, terdaftar: ikut.length, hadir, persen: sch.length ? Math.round(hadir / sch.length * 100) : 0 };
    }).sort((a, b) => b.hadir - a.hadir);
  };

  const rekapPage = () => {
    const rows = rekap();
    document.getElementById('page-content').innerHTML = `
      <div class="page-section">
        <div class="section-header"><h2 style="font-size:1.125rem;font-weight:800">👥 Rekap Partisipasi Warga</h2>
          <button class="btn btn-secondary btn-sm" id="rk-csv">⬇️ Unduh CSV</button></div>
        <div class="card"><div class="card-body" style="overflow-x:auto"><table class="mod-table">
          <thead><tr><th>Warga</th><th>Terdaftar</th><th>Hadir</th><th>Kehadiran</th></tr></thead><tbody>
          ${rows.map(r => `<tr><td>${Utils.esc(r.nama)}</td><td>${r.terdaftar}</td><td>${r.hadir}</td>
            <td><div class="bar"><div style="width:${r.persen}%"></div></div> ${r.persen}%</td></tr>`).join('')}
          </tbody></table></div></div>
        <p class="form-hint">Dihitung dari kegiatan yang sudah berlalu/selesai (${rows[0]?.kegiatan || 0} kegiatan).</p>
      </div>`;
    document.getElementById('rk-csv').onclick = () => Ekspor.download('rekap-partisipasi',
      ['Nama', 'Alamat', 'Total Kegiatan', 'Terdaftar', 'Hadir', 'Persen Hadir'], rows.map(r => [r.nama, r.alamat, r.kegiatan, r.terdaftar, r.hadir, r.persen + '%']));
  };

  /* ---------- Pengingat H-1: dibuat untuk pengguna yang sedang login saja (sekali per kegiatan) ---------- */
  const sendReminders = () => {
    const me = Auth.getUser(); if (!me) return;
    const sent = DB.Store.get('reminders_' + me.id, {});
    let changed = false;
    DB.Schedules.getAll().forEach(s => {
      if (s.status === 'upcoming' && Utils.daysUntil(s.date) === 1 && (s.participants || []).includes(me.id) && !sent[s.id]) {
        DB.Notifications.add(me.id, '⏰ Besok gotong royong', `${s.title} — ${s.time}, ${s.location}`, 'info', '/jadwal');
        sent[s.id] = true; changed = true;
      }
    });
    if (changed) DB.Store.set('reminders_' + me.id, sent);
  };

  return { guardJoin, page, rekapPage, rekap, sendReminders };
})();
