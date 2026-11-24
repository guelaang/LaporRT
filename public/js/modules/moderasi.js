/**
 * LaporRT - Moderasi konten & Foto bukti penyelesaian
 *  - Warga dapat melaporkan konten yang tidak valid/spam
 *  - Admin meninjau antrean: tandai tidak valid / abaikan / hapus
 *  - Pimpinan dapat mengunggah foto "sesudah perbaikan" sebagai bukti
 */
const Moderasi = (() => {
  const REASONS = ['Spam / iklan', 'Bukan kerusakan fasilitas umum', 'Laporan duplikat', 'Informasi palsu / hoaks', 'Konten tidak pantas'];
  const getAll = () => DB.Flags.getAll();                 // hanya admin yang dapat membaca (RLS)
  const openFor = (rid) => getAll().filter(f => f.reportId === rid && f.status === 'open');

  const flag = (report, reason) => {
    const u = Auth.getUser();
    if (getAll().some(f => f.reportId === report.id && f.by === u.id && f.status === 'open')) return false;
    DB.Flags.add({ reportId: report.id, reportTitle: report.title, by: u.id, byName: u.name, reason });
    DB.Users.getAll().filter(x => x.role === 'admin').forEach(a =>
      DB.Notifications.add(a.id, '🚩 Laporan ditandai warga', `"${report.title}" — ${reason}`, 'warning', '/admin/moderasi'));
    Audit.log('LAPORKAN_KONTEN', `"${report.title}" oleh ${u.name}: ${reason}`);
    return true;
  };

  /* ---------- Slot di halaman detail laporan ---------- */
  const mountDetail = (box, report, rerender) => {
    if (!box) return;
    const u = Auth.getUser();
    const canProof = Auth.isPimpinan() && ['diproses', 'selesai'].includes(report.status);
    const canFlag = u.id !== report.reportedBy && !report.invalid;
    box.innerHTML = `
      ${report.proofImage ? `<div class="proof-box"><div class="proof-title">✅ Bukti Penyelesaian</div>
        <img src="${report.proofImage}" alt="Bukti penyelesaian" class="detail-image" style="border-radius:var(--radius-md)">
        <small>Diunggah ${Utils.esc(report.proofBy || '')} · ${Utils.formatDateTime(report.proofAt)}</small></div>` : ''}
      ${report.invalid ? `<div class="alert alert-error">⛔ Ditandai tidak valid oleh admin: ${Utils.esc(report.invalidReason || '-')}</div>` : ''}
      <div class="mod-actions">
        ${canProof ? `<label class="btn btn-secondary btn-sm" style="cursor:pointer">📷 ${report.proofImage ? 'Ganti' : 'Unggah'} foto bukti
          <input type="file" accept="image/*" id="proof-input" style="display:none"></label>` : ''}
        ${canFlag ? `<button class="btn btn-ghost btn-sm" id="flag-btn">🚩 Laporkan konten</button>` : ''}
        ${Auth.isAdmin() && openFor(report.id).length ? `<a class="badge badge-menunggu" href="#/admin/moderasi">${openFor(report.id).length} tanda terbuka</a>` : ''}
      </div>`;

    const pi = box.querySelector('#proof-input');
    if (pi) pi.onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 5 * 1024 * 1024) return Toast.error('Ukuran foto maksimal 5MB');
      const data = await Utils.resizeImage(await Utils.fileToBase64(f));
      DB.Reports.update(report.id, { proofImage: data, proofBy: u.name, proofAt: new Date().toISOString() });
      DB.Notifications.add(report.reportedBy, 'Foto bukti penyelesaian ditambahkan', `Laporan "${report.title}" kini memiliki foto bukti.`, 'success', '/laporan/' + report.id);
      Audit.log('UNGGAH_BUKTI', `Laporan "${report.title}"`);
      Toast.success('Foto bukti tersimpan'); rerender();
    };

    const fb = box.querySelector('#flag-btn');
    if (fb) fb.onclick = () => {
      const { overlay, close } = Modal.open(`
        <div class="form-group"><label class="form-label">Alasan</label>
          <select class="form-control" id="flag-reason">${REASONS.map(r => `<option>${r}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Keterangan (opsional)</label>
          <textarea class="form-control" id="flag-note" rows="2" maxlength="200"></textarea></div>`,
        { title: '🚩 Laporkan Konten', center: true,
          footer: '<button class="btn btn-secondary flex-1" id="flag-no">Batal</button><button class="btn btn-danger flex-1" id="flag-yes">Kirim</button>' });
      overlay.querySelector('#flag-no').onclick = close;
      overlay.querySelector('#flag-yes').onclick = () => {
        const note = overlay.querySelector('#flag-note').value.trim();
        const ok = flag(report, overlay.querySelector('#flag-reason').value + (note ? ' — ' + note : ''));
        close(); ok ? Toast.success('Terima kasih, laporan Anda diteruskan ke admin') : Toast.info('Anda sudah melaporkan konten ini');
      };
    };
  };

  /* ---------- Halaman antrean moderasi (admin) ---------- */
  const page = () => {
    const flags = getAll(), open = flags.filter(f => f.status === 'open'), done = flags.filter(f => f.status !== 'open').slice(0, 20);
    const row = (f, actions) => {
      const r = DB.Reports.getById(f.reportId);
      return `<tr><td>${r ? `<a href="#/laporan/${r.id}">${Utils.esc(r.title)}</a>` : `<em>${Utils.esc(f.reportTitle)} (terhapus)</em>`}</td>
        <td>${Utils.esc(f.byName)}</td><td>${Utils.esc(f.reason)}</td><td>${Utils.timeAgo(f.date)}</td><td>${actions(f, r)}</td></tr>`;
    };
    document.getElementById('page-content').innerHTML = `
      <div class="page-section">
        <div class="section-header"><h2 style="font-size:1.125rem;font-weight:800">🚩 Moderasi Laporan</h2><span class="badge badge-menunggu">${open.length} menunggu</span></div>
        <div class="card" style="margin-bottom:1rem"><div class="card-body" style="overflow-x:auto"><table class="mod-table">
          <thead><tr><th>Laporan</th><th>Dilaporkan oleh</th><th>Alasan</th><th>Waktu</th><th>Tindakan</th></tr></thead><tbody>
          ${open.length ? open.map(f => row(f, (ff, r) => r ? `
            <button class="btn btn-danger btn-sm" data-act="invalid" data-id="${ff.id}">Tidak valid</button>
            <button class="btn btn-secondary btn-sm" data-act="dismiss" data-id="${ff.id}">Abaikan</button>
            <button class="btn btn-ghost btn-sm" data-act="delete" data-id="${ff.id}">Hapus</button>` :
            `<button class="btn btn-secondary btn-sm" data-act="dismiss" data-id="${ff.id}">Tutup</button>`)).join('')
            : '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--color-text-muted)">Tidak ada laporan yang menunggu moderasi 🎉</td></tr>'}
          </tbody></table></div></div>
        ${done.length ? `<p class="section-title mb-3">Riwayat terakhir</p><div class="card"><div class="card-body" style="overflow-x:auto"><table class="mod-table"><tbody>
          ${done.map(f => `<tr><td>${Utils.esc(f.reportTitle)}</td><td>${Utils.esc(f.reason)}</td><td><span class="badge badge-gray">${f.status === 'invalid' ? 'Dinyatakan tidak valid' : f.status === 'deleted' ? 'Dihapus' : 'Diabaikan'}</span></td><td>${Utils.timeAgo(f.handledAt)}</td></tr>`).join('')}
          </tbody></table></div></div>` : ''}
      </div>`;

    document.getElementById('page-content').onclick = async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const f = getAll().find(x => x.id === b.dataset.id); if (!f) return;
      const r = DB.Reports.getById(f.reportId), me = Auth.getUser();
      const close = (st) => { DB.Flags.update(f.id, { status: st, handledAt: new Date().toISOString(), handledBy: me.id }); page(); };
      if (b.dataset.act === 'dismiss') { close('dismissed'); Toast.info('Tanda diabaikan'); }
      if (b.dataset.act === 'invalid' && await Modal.confirm('Tandai laporan ini TIDAK VALID? Status akan menjadi Ditolak dan pelapor diberi tahu.', 'Tandai Tidak Valid')) {
        DB.Reports.update(r.id, { invalid: true, invalidReason: f.reason });
        DB.Reports.updateStatus(r.id, 'ditolak', 'Dinyatakan tidak valid oleh admin: ' + f.reason, me.id);
        DB.Notifications.add(r.reportedBy, 'Laporan Anda ditolak', `"${r.title}" dinyatakan tidak valid: ${f.reason}`, 'warning', '/laporan/' + r.id);
        close('invalid'); Toast.success('Laporan ditandai tidak valid');
      }
      if (b.dataset.act === 'delete' && await Modal.confirm('Hapus laporan ini secara permanen?', 'Hapus Laporan')) {
        DB.Reports.delete(r.id); close('deleted'); Toast.success('Laporan dihapus');
      }
    };
  };
  return { flag, mountDetail, page, getAll };
})();
