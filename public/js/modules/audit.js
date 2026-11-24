/**
 * LaporRT - Jejak Audit (siapa melakukan apa & kapan) — disimpan di tabel audit_log
 * Membungkus (wrap) fungsi DB/Auth yang sensitif tanpa mengubah kode lama.
 */
const Audit = (() => {
  const log = (action, detail) => DB.Audit.log(action, detail);   // tersimpan di tabel audit_log (Supabase)
  const getAll = () => DB.Audit.getAll();

  const wrap = (obj, fn, label, describe) => {
    if (!obj || typeof obj[fn] !== 'function') return;
    const orig = obj[fn].bind(obj);
    obj[fn] = (...args) => {
      let desc = '';
      try { desc = describe(...args); } catch { /* abaikan */ }   // ambil data sebelum dihapus/diubah
      const res = orig(...args);
      log(label, desc);
      return res;
    };
  };

  const install = () => {
    wrap(DB.Reports, 'delete', 'HAPUS_LAPORAN', (id) => `Laporan "${DB.Reports.getById(id)?.title || id}" dihapus`);
    wrap(DB.Reports, 'updateStatus', 'UBAH_STATUS', (id, st, note) => `Laporan "${DB.Reports.getById(id)?.title || id}" → ${st}${note ? ' (' + note + ')' : ''}`);
    wrap(DB.Categories, 'delete', 'HAPUS_KATEGORI', (id) => `Kategori "${DB.Categories.getById(id)?.name || id}" dihapus`);
    wrap(DB.Schedules, 'delete', 'HAPUS_JADWAL', (id) => `Jadwal "${DB.Schedules.getById(id)?.title || id}" dihapus`);
    wrap(DB.Schedules, 'create', 'BUAT_JADWAL', (d) => `Jadwal "${d.title}" pada ${d.date}`);
    wrap(Auth, 'changeRole', 'UBAH_ROLE', (uid, role) => `${DB.Users.getById(uid)?.name || uid} → ${role}`);
    wrap(Auth, 'toggleUserActive', 'TOGGLE_AKUN', (uid) => `${DB.Users.getById(uid)?.name || uid}: ${DB.Users.getById(uid)?.active ? 'dinonaktifkan' : 'diaktifkan'}`);
  };

  const page = () => {
    const rows = getAll();
    document.getElementById('page-content').innerHTML = `
      <div class="page-section">
        <div class="section-header"><h2 style="font-size:1.125rem;font-weight:800">🧾 Jejak Audit</h2>
          <span class="badge badge-gray">${rows.length} catatan</span></div>
        <div class="card"><div class="card-body" style="overflow-x:auto">
          <table class="mod-table"><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Keterangan</th></tr></thead><tbody>
          ${rows.length ? rows.map(r => `<tr><td>${Utils.formatDateTime(r.date)}</td><td>${Utils.esc(r.userName)}<br><small>${Utils.esc(r.role)}</small></td>
            <td><span class="badge badge-gray">${Utils.esc(r.action)}</span></td><td>${Utils.esc(r.detail)}</td></tr>`).join('')
            : '<tr><td colspan="4" style="text-align:center;padding:2rem;color:var(--color-text-muted)">Belum ada aktivitas tercatat</td></tr>'}
          </tbody></table></div></div>
      </div>`;
  };
  return { install, log, getAll, page };
})();
