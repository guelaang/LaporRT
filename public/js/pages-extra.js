/**
 * LaporRT - Extra Pages Module
 * Halaman tambahan: Pengumuman, Laporan Saya, Admin Settings, Print Report
 */

const PagesExtra = (() => {
  const content = () => document.getElementById('page-content');

  const { el, html, show, hide, on, delegate, formatDate, formatDateTime, timeAgo,
          statusLabel, statusBadgeClass, statusIcon, roleLabel, roleBadgeClass,
          truncate, initials, formatNum, renderReportCard, renderScheduleCard,
          fileToBase64, resizeImage, debounce, daysUntil } = Utils;

  /* Guards */
  const requireAuth = (fn) => () => {
    if (!Auth.isLoggedIn()) { Router.navigate('/login'); return; }
    fn();
  };
  const requireRole = (...roles) => (fn) => () => {
    if (!Auth.isLoggedIn()) { Router.navigate('/login'); return; }
    if (!Auth.hasRole(...roles)) { Toast.error('Akses ditolak'); Router.navigate('/beranda'); return; }
    fn();
  };

  /* =================================================================
     PENGUMUMAN — daftar pengumuman RT
     ================================================================= */
  const pengumuman = requireAuth(() => {
    const user = Auth.getUser();
    const list = DB.Pengumuman.getAll();

    const typeMap = {
      info:    { bg: 'var(--color-info-light)', border: '#3b82f6', label: 'Informasi', icon: 'ℹ️' },
      penting: { bg: 'var(--color-warning-light)', border: '#f59e0b', label: 'Penting',   icon: '⚠️' },
      darurat: { bg: 'var(--color-danger-light)', border: '#ef4444', label: 'Darurat',   icon: '🚨' },
    };

    html(content(), `
      <div class="page-section page-title-section">
        <div class="section-header" style="margin-bottom:0">
          <h2 class="page-title">📢 Pengumuman RT</h2>
          ${Auth.isPimpinan()
          ? `<button class="btn btn-primary btn-sm" id="add-ann-btn">+ Buat</button>`
          : ''}
        </div>
      </div>

      <div class="page-section">
        ${list.length ? `<div class="cards-grid-2">${list.map(a => {
          const tc = typeMap[a.type] || typeMap.info;
          const updated = a.updatedAt ? `· Diedit ${timeAgo(a.updatedAt)}` : '';
          return `
            <div class="card ann-card" data-id="${a.id}"
                 style="border-left:4px solid ${tc.border}; cursor:default">
              <div class="card-body">
                <div class="flex items-center justify-between mb-2">
                  <div class="flex items-center gap-2" style="flex-wrap:wrap">
                    <span class="badge" style="background:${tc.bg};color:${tc.border};font-size:0.7rem">
                      ${tc.icon} ${tc.label}
                    </span>
                    ${a.pinned
                      ? `<span class="badge badge-primary" style="font-size:0.68rem">📌 Disematkan</span>`
                      : ''}
                  </div>
                  ${Auth.isPimpinan() ? `
                    <div class="flex gap-1">
                      <button class="btn btn-ghost btn-sm text-secondary ann-edit" data-id="${a.id}"
                              style="padding:0.3rem 0.5rem;font-size:0.85rem" title="Edit">✏️</button>
                      <button class="btn btn-ghost btn-sm ann-del" data-id="${a.id}"
                              style="padding:0.3rem 0.5rem;font-size:0.85rem;color:var(--color-danger)" title="Hapus">🗑️</button>
                    </div>
                  ` : ''}
                </div>
                <h3 style="font-size:1rem;font-weight:700;margin-bottom:0.5rem;line-height:1.4">${Utils.esc(a.title)}</h3>
                <p style="font-size:0.875rem;color:var(--color-text-secondary);line-height:1.7;white-space:pre-wrap">${Utils.esc(a.content)}</p>
                <div style="font-size:0.72rem;color:var(--color-text-muted);margin-top:auto;padding-top:0.75rem;border-top:1px solid var(--color-border);display:flex;gap:0.75rem">
                  <span>🕐 ${timeAgo(a.createdAt)} ${updated}</span>
                  <span>✍️ ${a.creatorName || 'Pimpinan RT'}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}</div>` : `
          <div class="empty-state">
            <div class="empty-icon">📢</div>
            <h3 class="empty-title">Belum ada pengumuman</h3>
            <p class="empty-desc">Pengumuman dari Pimpinan RT akan tampil di sini</p>
            ${Auth.isPimpinan()
              ? `<button class="btn btn-primary mt-4" id="add-ann-empty">+ Buat Pengumuman</button>`
              : ''}
          </div>
        `}
      </div>
    `);

    on('#add-ann-btn', 'click', () => _annModal(null, pengumuman));
    on('#add-ann-empty', 'click', () => _annModal(null, pengumuman));
    delegate(content(), '.ann-edit', 'click', (e, btn) => { e.stopPropagation(); _annModal(btn.dataset.id, pengumuman); });
    delegate(content(), '.ann-del', 'click', async (e, btn) => {
      e.stopPropagation();
      if (await Modal.confirm('Hapus pengumuman ini secara permanen?', 'Hapus Pengumuman')) {
        DB.Pengumuman.delete(btn.dataset.id);
        Toast.success('Pengumuman dihapus');
        pengumuman();
      }
    });
  });

  /* ---- Announcement modal (create / edit) ---- */
  const _annModal = (id, onDone) => {
    const ex = id ? DB.Pengumuman.getById(id) : null;
    const { overlay, close } = Modal.open(`
      <form id="ann-form" novalidate>
        <div class="form-group">
          <label class="form-label">Judul <span class="required">*</span></label>
          <input class="form-control" id="ann-title" placeholder="Judul pengumuman" value="${ex?.title || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Tipe Pengumuman</label>
          <select class="form-control" id="ann-type">
            <option value="info"    ${ex?.type === 'info'    ? 'selected' : ''}>ℹ️ Informasi</option>
            <option value="penting" ${ex?.type === 'penting' ? 'selected' : ''}>⚠️ Penting</option>
            <option value="darurat" ${ex?.type === 'darurat' ? 'selected' : ''}>🚨 Darurat</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Isi Pengumuman <span class="required">*</span></label>
          <textarea class="form-control" id="ann-content" rows="6"
                    placeholder="Tulis isi pengumuman secara lengkap...">${ex?.content || ''}</textarea>
        </div>
        <div class="form-group">
          <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer">
            <input type="checkbox" id="ann-pinned" ${ex?.pinned ? 'checked' : ''}>
            <span style="font-size:0.875rem;font-weight:600">📌 Sematkan di Beranda</span>
          </label>
          <p class="form-hint">Pengumuman yang disematkan akan muncul di halaman utama</p>
        </div>
        <div id="ann-err" class="alert alert-error" style="display:none"></div>
      </form>
    `, {
      title: ex ? '✏️ Edit Pengumuman' : '📢 Buat Pengumuman Baru',
      footer: `<button class="btn btn-secondary flex-1" id="ann-cancel">Batal</button>
               <button class="btn btn-primary flex-1" id="ann-save">📤 Publikasikan</button>`
    });

    overlay.querySelector('#ann-cancel').onclick = close;
    overlay.querySelector('#ann-save').onclick = () => {
      const title   = overlay.querySelector('#ann-title').value.trim();
      const content = overlay.querySelector('#ann-content').value.trim();
      const type    = overlay.querySelector('#ann-type').value;
      const pinned  = overlay.querySelector('#ann-pinned').checked;
      const errEl   = overlay.querySelector('#ann-err');
      errEl.style.display = 'none';

      if (!title)   { errEl.textContent = 'Judul wajib diisi';          errEl.style.display = 'flex'; return; }
      if (!content) { errEl.textContent = 'Isi pengumuman wajib diisi'; errEl.style.display = 'flex'; return; }

      const user = Auth.getUser();
      const data = { title, content, type, pinned, createdBy: user.id, creatorName: user.name };

      if (ex) {
        DB.Pengumuman.update(id, data);
        Toast.success('Pengumuman berhasil diperbarui!');
      } else {
        DB.Pengumuman.create(data);
        // Notify all warga
        DB.Users.getAll().filter(u => u.id !== user.id).forEach(u => {
          const nType = type === 'darurat' ? 'error' : type === 'penting' ? 'warning' : 'info';
          DB.Notifications.add(u.id, `📢 ${title}`, content.slice(0, 80) + (content.length > 80 ? '…' : ''), nType, '/pengumuman');
        });
        Toast.success('Pengumuman berhasil dipublikasikan ke semua warga!');
      }
      close();
      if (onDone) onDone();
    };
  };

  /* =================================================================
     LAPORAN SAYA — daftar laporan milik user yang login
     ================================================================= */
  const laporanSaya = requireAuth(() => {
    const user = Auth.getUser();
    const all  = DB.Reports.getAll({ userId: user.id });
    const stats = all.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
    let filter = 'semua';

    const renderList = (f) => {
      const list = f === 'semua' ? all : all.filter(r => r.status === f);
      const listEl = document.getElementById('my-report-list');
      if (!listEl) return;

      if (!list.length) {
        listEl.innerHTML = `
          <div class="empty-state" style="padding:2rem 1rem">
            <div class="empty-icon">${f === 'semua' ? '📭' : '🔍'}</div>
            <h3 class="empty-title">${f === 'semua' ? 'Belum ada laporan' : 'Tidak ada laporan'}</h3>
            <p class="empty-desc">${f === 'semua' ? 'Belum ada laporan yang Anda kirimkan' : 'Tidak ada laporan dengan status ini'}</p>
            ${f === 'semua'
              ? `<button class="btn btn-primary mt-4" onclick="Router.navigate('/buat-laporan')">📢 Buat Laporan Baru</button>`
              : ''}
          </div>`;
        return;
      }

      listEl.innerHTML = `<div class="cards-grid">` +
        list.map(r => `
          <div class="card" style="overflow:hidden;display:flex;flex-direction:column">
            ${r.image
              ? `<img src="${r.image}" style="width:100%;height:150px;object-fit:cover">`
              : ''
            }
            <div class="card-body" style="padding:1rem;flex:1;display:flex;flex-direction:column">
              <div class="flex items-center justify-between mb-2" style="flex-wrap:wrap;gap:0.4rem">
                <div class="flex gap-2" style="flex-wrap:wrap">
                  <span class="badge ${statusBadgeClass(r.status)}">${statusIcon(r.status)} ${statusLabel(r.status)}</span>
                  <span class="badge badge-gray" style="font-size:0.68rem">${Utils.esc(r.categoryName)}</span>
                </div>
                <span style="font-size:0.72rem;color:var(--color-text-muted)">${timeAgo(r.createdAt)}</span>
              </div>
              <h3 style="font-size:0.9375rem;font-weight:700;margin-bottom:0.35rem;line-height:1.4">${Utils.esc(r.title)}</h3>
              <p style="font-size:0.8125rem;color:var(--color-text-secondary);margin-bottom:0.875rem">
                📍 ${Utils.esc(r.location)}
              </p>
              <div class="flex gap-2" style="margin-top:auto">
                <button class="btn btn-primary btn-sm" style="flex:1" onclick="Router.navigate('/laporan/${r.id}')">
                  👁️ Lihat Detail
                </button>
                ${r.status === 'menunggu' ? `
                  <button class="btn btn-secondary btn-sm" onclick="PagesExtra.editLaporanSaya('${r.id}')" title="Edit">✏️</button>
                  <button class="btn btn-danger btn-sm" onclick="PagesExtra.hapusLaporanSaya('${r.id}')" title="Hapus">🗑️</button>
                ` : ''}
              </div>
            </div>
            <!-- Progress bar -->
            <div style="height:4px;background:var(--color-border)">
              <div style="height:100%;width:${
                r.status==='menunggu'?'15':r.status==='ditinjau'?'40':r.status==='diproses'?'70':r.status==='selesai'?'100':'0'
              }%;background:${
                r.status==='selesai'?'var(--color-success)':r.status==='ditolak'?'var(--color-danger)':'var(--color-primary)'
              };transition:width 0.6s ease"></div>
            </div>
          </div>
        `).join('') + `</div>`;
    };

    html(content(), `
      <div class="page-section page-title-section">
        <div class="section-header" style="margin-bottom:0">
          <h2 class="page-title">📋 Laporan Saya</h2>
          <button class="btn btn-primary btn-sm" onclick="Router.navigate('/buat-laporan')">+ Buat</button>
        </div>
      </div>

      <!-- Stat cards -->
      <div class="page-section">
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-icon stat-icon-blue">📋</div><div class="stat-value">${all.length}</div><div class="stat-label">Total</div></div>
          <div class="stat-card"><div class="stat-icon stat-icon-orange">⏳</div><div class="stat-value">${stats.menunggu||0}</div><div class="stat-label">Menunggu</div></div>
          <div class="stat-card"><div class="stat-icon stat-icon-orange">🔧</div><div class="stat-value">${(stats.ditinjau||0)+(stats.diproses||0)}</div><div class="stat-label">Diproses</div></div>
          <div class="stat-card"><div class="stat-icon stat-icon-green">✅</div><div class="stat-value">${stats.selesai||0}</div><div class="stat-label">Selesai</div></div>
        </div>
      </div>

      <!-- Filter chips -->
      <div class="page-section">
        <div class="chip-row">
          <div class="chip active" data-mf="semua">🗂️ Semua</div>
          <div class="chip" data-mf="menunggu">⏳ Menunggu</div>
          <div class="chip" data-mf="ditinjau">🔍 Ditinjau</div>
          <div class="chip" data-mf="diproses">🔧 Diproses</div>
          <div class="chip" data-mf="selesai">✅ Selesai</div>
          <div class="chip" data-mf="ditolak">❌ Ditolak</div>
        </div>
      </div>

      <!-- List -->
      <div class="page-section" id="my-report-list"></div>
    `);

    renderList('semua');

    delegate(content(), '.chip[data-mf]', 'click', (e, chip) => {
      content().querySelectorAll('.chip[data-mf]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      filter = chip.dataset.mf;
      renderList(filter);
    });
  });

  /* Edit laporan milik sendiri (hanya status=menunggu) */
  const editLaporanSaya = (id) => {
    const report = DB.Reports.getById(id);
    if (!report || report.status !== 'menunggu') { Toast.error('Laporan tidak dapat diedit'); return; }

    const categories = DB.Categories.getActive();
    const { overlay, close } = Modal.open(`
      <form id="edit-rep-form" novalidate>
        <div class="form-group">
          <label class="form-label">Judul <span class="required">*</span></label>
          <input class="form-control" id="er-title" value="${Utils.esc(report.title)}" maxlength="100">
        </div>
        <div class="form-group">
          <label class="form-label">Kategori</label>
          <select class="form-control" id="er-cat">
            ${categories.map(c =>
              `<option value="${c.id}" data-name="${Utils.esc(c.name)}" ${c.id === report.categoryId ? 'selected' : ''}>${c.icon} ${Utils.esc(c.name)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Lokasi <span class="required">*</span></label>
          <input class="form-control" id="er-location" value="${Utils.esc(report.location)}">
        </div>
        <div class="form-group">
          <label class="form-label">Deskripsi <span class="required">*</span></label>
          <textarea class="form-control" id="er-desc" rows="4">${Utils.esc(report.description)}</textarea>
        </div>
        <div id="er-err" class="alert alert-error" style="display:none"></div>
      </form>
    `, {
      title: '✏️ Edit Laporan',
      footer: `<button class="btn btn-secondary flex-1" id="er-cancel">Batal</button>
               <button class="btn btn-primary flex-1" id="er-save">💾 Simpan</button>`
    });

    overlay.querySelector('#er-cancel').onclick = close;
    overlay.querySelector('#er-save').onclick = () => {
      const title       = overlay.querySelector('#er-title').value.trim();
      const catEl       = overlay.querySelector('#er-cat');
      const categoryId  = catEl.value;
      const categoryName = catEl.options[catEl.selectedIndex]?.dataset?.name || '';
      const location    = overlay.querySelector('#er-location').value.trim();
      const description = overlay.querySelector('#er-desc').value.trim();
      const errEl       = overlay.querySelector('#er-err');
      errEl.style.display = 'none';

      if (!title)       { errEl.textContent = 'Judul wajib diisi';       errEl.style.display = 'flex'; return; }
      if (!location)    { errEl.textContent = 'Lokasi wajib diisi';      errEl.style.display = 'flex'; return; }
      if (description.length < 20) { errEl.textContent = 'Deskripsi minimal 20 karakter'; errEl.style.display = 'flex'; return; }

      DB.Reports.update(id, { title, categoryId, categoryName, location, description });
      Toast.success('Laporan berhasil diperbarui!');
      close();
      laporanSaya();
    };
  };

  /* Hapus laporan milik sendiri */
  const hapusLaporanSaya = async (id) => {
    if (await Modal.confirm('Hapus laporan ini? Tindakan ini tidak dapat dibatalkan.', 'Hapus Laporan')) {
      DB.Reports.delete(id);
      Toast.success('Laporan berhasil dihapus');
      laporanSaya();
    }
  };

  /* =================================================================
     ADMIN SETTINGS — pengaturan sistem
     ================================================================= */
  const adminSettings = (requireRole('admin'))(() => {
    const settings = DB.Settings.get();
    const totalUsers    = DB.Users.count();
    const totalReports  = DB.Reports.getAll().length;
    const totalSchedules = DB.Schedules.getAll().length;
    const totalCats     = DB.Categories.getAll().length;
    const totalAnns     = DB.Pengumuman.getAll().length;

    html(content(), `
      <div class="page-section page-title-section">
        <h2 class="page-title">⚙️ Pengaturan Sistem</h2>
      </div>

      <div class="page-section">
        <div class="cards-grid-2">

          <!-- Theme Selection Card -->
          <div class="card">
            <div class="card-header">
              <h3 style="font-size:0.9375rem;font-weight:700">🎨 Tema & Tampilan Antarmuka</h3>
            </div>
            <div class="card-body">
              <p style="font-size:0.8125rem;color:var(--color-text-secondary);margin-bottom:0.75rem">
                Atur preferensi warna antarmuka sistem. Mode Otomatis akan menyesuaikan tema gelap atau terang secara dinamis mengikuti sistem OS perangkat Anda.
              </p>
              ${Theme.renderSelectorHTML()}
            </div>
          </div>

          <!-- RT Info Card -->
          <div class="card">
            <div class="card-header">
              <h3 style="font-size:0.9375rem;font-weight:700">🏘️ Informasi Wilayah</h3>
            </div>
            <div class="card-body">
              <form id="settings-form">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
                  <div class="form-group">
                    <label class="form-label">Nama RT</label>
                    <input class="form-control" id="set-rt" value="${settings.rtName || 'RT 05'}">
                  </div>
                  <div class="form-group">
                    <label class="form-label">Nama RW</label>
                    <input class="form-control" id="set-rw" value="${settings.rwName || 'RW 02'}">
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label">Kelurahan</label>
                  <input class="form-control" id="set-kelurahan" value="${settings.kelurahan || ''}">
                </div>
                <div class="form-group">
                  <label class="form-label">Kecamatan</label>
                  <input class="form-control" id="set-kecamatan" value="${settings.kecamatan || ''}">
                </div>
                <div class="form-group">
                  <label class="form-label">Kota / Kabupaten</label>
                  <input class="form-control" id="set-kota" value="${settings.kota || ''}">
                </div>
                <button type="submit" class="btn btn-primary">💾 Simpan Pengaturan</button>
              </form>
            </div>
          </div>

          <!-- System Stats -->
          <div class="card">
            <div class="card-header">
              <h3 style="font-size:0.9375rem;font-weight:700">📊 Statistik Sistem</h3>
            </div>
            <div class="card-body" style="padding:0">
              ${[
                ['👥 Total Pengguna',    totalUsers,     '/admin/pengguna'],
                ['📋 Total Laporan',     totalReports,   '/laporan'],
                ['📅 Total Jadwal',      totalSchedules, '/jadwal'],
                ['🏷️ Total Kategori',    totalCats,      '/admin/kategori'],
                ['📢 Total Pengumuman',  totalAnns,      '/pengumuman'],
              ].map(([label, val, route]) => `
                <div class="list-item" onclick="Router.navigate('${route}')">
                  <div class="list-item-content">
                    <div class="list-item-title">${label}</div>
                  </div>
                  <div class="flex items-center gap-2">
                    <strong style="font-size:1.1rem">${val}</strong>
                    <span style="color:var(--color-text-muted)">›</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- User Role Overview -->
          <div class="card">
            <div class="card-header">
              <h3 style="font-size:0.9375rem;font-weight:700">🎭 Distribusi Peran</h3>
              <button class="btn btn-outline btn-sm" onclick="Router.navigate('/admin/pengguna')">Kelola →</button>
            </div>
            <div class="card-body">
              ${['warga','pimpinan','admin'].map(role => {
                const count = DB.Users.getAll().filter(u => u.role === role).length;
                const pct   = totalUsers ? Math.round(count / totalUsers * 100) : 0;
                return `
                  <div style="margin-bottom:0.875rem">
                    <div class="flex items-center justify-between mb-1">
                      <span class="badge ${roleBadgeClass(role)}">${roleLabel(role)}</span>
                      <span style="font-size:0.8125rem;color:var(--color-text-secondary)">${count} akun (${pct}%)</span>
                    </div>
                    <div class="progress-bar">
                      <div class="progress-fill" style="width:${pct}%"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- Report Status Overview -->
          <div class="card">
            <div class="card-header">
              <h3 style="font-size:0.9375rem;font-weight:700">📋 Status Laporan</h3>
              <button class="btn btn-outline btn-sm" onclick="Router.navigate('/admin/rekap')">Rekap →</button>
            </div>
            <div class="card-body">
              ${(() => {
                const statusData = DB.Reports.countByStatus();
                return ['menunggu','ditinjau','diproses','selesai','ditolak'].map(s => {
                  const count = statusData[s] || 0;
                  const pct   = totalReports ? Math.round(count / totalReports * 100) : 0;
                  return `
                    <div style="margin-bottom:0.75rem">
                      <div class="flex items-center justify-between mb-1">
                        <span style="font-size:0.8125rem;font-weight:600">${statusIcon(s)} ${statusLabel(s)}</span>
                        <span style="font-size:0.8125rem;color:var(--color-text-secondary)">${count} (${pct}%)</span>
                      </div>
                      <div class="progress-bar">
                        <div class="progress-fill" style="width:${pct}%;background:${
                          s==='selesai'?'var(--color-success)':s==='ditolak'?'var(--color-danger)':'var(--color-primary)'
                        }"></div>
                      </div>
                    </div>
                  `;
                }).join('');
              })()}
            </div>
          </div>

          <!-- Danger Zone -->
          <div class="card" style="border:1.5px solid var(--color-danger)">
            <div class="card-header" style="background:var(--color-danger-light)">
              <h3 style="font-size:0.9375rem;font-weight:700;color:var(--color-danger)">⚠️ Zona Berbahaya</h3>
            </div>
            <div class="card-body">
              <p style="font-size:0.875rem;color:var(--color-text-secondary);margin-bottom:1rem">
                Tindakan di bawah ini tidak dapat dibatalkan. Gunakan dengan sangat hati-hati.
              </p>
              <div class="flex gap-2" style="flex-wrap:wrap">
                <button class="btn btn-danger btn-sm" id="reset-reports-btn">🗑️ Hapus Semua Laporan</button>
                <button class="btn btn-danger btn-sm" id="reset-notif-btn">🔔 Hapus Semua Notifikasi</button>
              </div>
            </div>
          </div>

        </div>
      </div>
    `);

    /* Save settings */
    on('#settings-form', 'submit', (e) => {
      e.preventDefault();
      DB.Settings.update({
        rtName:     document.getElementById('set-rt').value.trim(),
        rwName:     document.getElementById('set-rw').value.trim(),
        kelurahan:  document.getElementById('set-kelurahan').value.trim(),
        kecamatan:  document.getElementById('set-kecamatan').value.trim(),
        kota:       document.getElementById('set-kota').value.trim(),
      });
      App.renderShell();
      Toast.success('Pengaturan berhasil disimpan! Navbar diperbarui.');
    });

    /* Reset reports */
    on('#reset-reports-btn', 'click', async () => {
      if (await Modal.confirm(
        'Hapus SEMUA data laporan warga? Tindakan ini tidak dapat dibatalkan!',
        '⚠️ Konfirmasi Hapus Semua Laporan'
      )) {
        localStorage.removeItem('laporrt_reports');
        Toast.success('Semua laporan telah dihapus');
        adminSettings();
      }
    });

    /* Reset notifications */
    on('#reset-notif-btn', 'click', async () => {
      if (await Modal.confirm('Hapus semua notifikasi sistem?', 'Konfirmasi')) {
        localStorage.removeItem('laporrt_notifications');
        Toast.success('Semua notifikasi dihapus');
        adminSettings();
      }
    });
  });

  /* =================================================================
     CETAK / PRINT LAPORAN
     ================================================================= */
  const cetakLaporan = () => {
    const reports = DB.Reports.getAll();
    const settings = DB.Settings.get();
    const stats  = DB.Reports.countByStatus();
    const now    = new Date();

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Rekap Laporan — ${settings.rtName || 'RT 05'}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Arial', sans-serif; color: #111; padding: 24px; font-size: 12px; }
    h1 { font-size: 18px; font-weight: bold; margin-bottom: 4px; }
    .sub { font-size: 12px; color: #555; margin-bottom: 20px; }
    .meta { display: flex; gap: 24px; margin-bottom: 20px; padding: 12px; background: #f9fafb; border-radius: 8px; }
    .meta-item { text-align: center; }
    .meta-val { font-size: 24px; font-weight: bold; color: #16a34a; }
    .meta-lbl { font-size: 11px; color: #666; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #16a34a; color: white; padding: 8px 10px; text-align: left; }
    td { padding: 7px 10px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    tr:nth-child(even) td { background: #f9fafb; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: bold; }
    .b-menunggu { background: #fef9c3; color: #854d0e; }
    .b-ditinjau { background: #dbeafe; color: #1e40af; }
    .b-diproses { background: #fef3c7; color: #92400e; }
    .b-selesai  { background: #dcfce7; color: #15803d; }
    .b-ditolak  { background: #fee2e2; color: #991b1b; }
    .footer { margin-top: 20px; font-size: 10px; color: #999; text-align: center; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <h1>Rekapitulasi Laporan Kerusakan Fasilitas</h1>
  <p class="sub">${settings.rtName || 'RT 05'} / ${settings.rwName || 'RW 02'} · ${settings.kelurahan || ''} · Dicetak: ${now.toLocaleString('id-ID')}</p>

  <div class="meta">
    <div class="meta-item"><div class="meta-val">${reports.length}</div><div class="meta-lbl">Total</div></div>
    <div class="meta-item"><div class="meta-val">${stats.menunggu||0}</div><div class="meta-lbl">Menunggu</div></div>
    <div class="meta-item"><div class="meta-val">${(stats.ditinjau||0)+(stats.diproses||0)}</div><div class="meta-lbl">Diproses</div></div>
    <div class="meta-item"><div class="meta-val">${stats.selesai||0}</div><div class="meta-lbl">Selesai</div></div>
    <div class="meta-item"><div class="meta-val">${stats.ditolak||0}</div><div class="meta-lbl">Ditolak</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Judul Laporan</th>
        <th>Kategori</th>
        <th>Lokasi</th>
        <th>Pelapor</th>
        <th>Status</th>
        <th>Urgensi</th>
        <th>Tanggal</th>
      </tr>
    </thead>
    <tbody>
      ${reports.map((r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${Utils.esc(r.title)}</td>
          <td>${Utils.esc(r.categoryName)}</td>
          <td>${Utils.esc(r.location)}</td>
          <td>${Utils.esc(r.reporterName)}</td>
          <td><span class="badge b-${r.status}">${Utils.statusLabel(r.status)}</span></td>
          <td>${Utils.urgencyLabel(r.urgency)}</td>
          <td>${Utils.formatDate(r.createdAt)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="footer">LaporRT — ${settings.appName || 'Sistem Pelaporan Fasilitas RT/RW'} · Dicetak oleh: ${Auth.getUser()?.name || '-'}</div>

  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
    printWindow.document.close();
  };

  /* =================================================================
     SHARE LAPORAN (Web Share API)
     ================================================================= */
  const shareLaporan = async (reportId) => {
    const report  = DB.Reports.getById(reportId);
    if (!report) return;
    const settings = DB.Settings.get();
    const shareData = {
      title: `[LaporRT] ${Utils.esc(report.title)}`,
      text: `Laporan warga ${settings.rtName||'RT'}: "${Utils.esc(report.title)}" di ${Utils.esc(report.location)}. Status: ${Utils.statusLabel(report.status)}. Mari dukung penanganannya!`,
      url: location.href,
    };
    if (navigator.share) {
      try { await navigator.share(shareData); }
      catch (e) { if (e.name !== 'AbortError') Toast.info('Gagal berbagi'); }
    } else {
      // Fallback: copy to clipboard
      try {
        await navigator.clipboard.writeText(`${Utils.esc(shareData.title)}\n${Utils.esc(shareData.text)}`);
        Toast.success('Teks laporan disalin ke clipboard!');
      } catch {
        Toast.info('Fitur berbagi tidak didukung di browser ini');
      }
    }
  };

  /* Public API */
  return {
    pengumuman, laporanSaya, adminSettings, cetakLaporan, shareLaporan,
    editLaporanSaya, hapusLaporanSaya,
  };
})();
