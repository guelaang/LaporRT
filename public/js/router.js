/**
 * LaporRT - Router & Page Manager
 * Hash-based SPA routing
 */

const Router = (() => {
  const routes = {};
  let currentRoute = null;
  let params = {};

  const register = (path, handler) => { routes[path] = handler; };

  const navigate = (path, replace = false) => {
    if (replace) history.replaceState(null, '', '#' + path);
    else history.pushState(null, '', '#' + path);
    resolve(path);
  };

  const resolve = (hash) => {
    const path = hash.startsWith('#') ? hash.slice(1) : hash;
    const [base, ...rest] = path.split('/');
    params = {};

    // Try exact match first
    let handler = routes['/' + base] || routes[path] || routes['/' + path];

    // Try parameterized routes
    if (!handler) {
      for (const [route, fn] of Object.entries(routes)) {
        const routeParts = route.split('/').filter(Boolean);
        const pathParts = path.split('/').filter(Boolean);
        if (routeParts.length === pathParts.length) {
          const matched = routeParts.every((part, i) => {
            if (part.startsWith(':')) { params[part.slice(1)] = pathParts[i]; return true; }
            return part === pathParts[i];
          });
          if (matched) { handler = fn; break; }
        }
      }
    }

    if (!handler) handler = routes['/404'] || (() => Pages.notFound());
    currentRoute = path;
    handler(params);
    updateActiveNav(path.split('?')[0].replace(/^\/+/, '') || 'beranda');
  };

  const getParams = () => params;
  const getCurrent = () => currentRoute;

  const updateActiveNav = (p) => {
    // Cocokkan rute menu yang paling spesifik: "admin/kategori" lebih diutamakan daripada "admin", "laporan/xyz" -> "laporan"
    const score = (route) => { const r = String(route).replace(/^\/+/, ''); return (p === r || p.startsWith(r + '/')) ? r.length : -1; };
    ['.nav-item[data-route]', '.sidebar-nav-item[data-route]'].forEach(sel => {
      const items = [...document.querySelectorAll(sel)];
      const best = Math.max(-1, ...items.map(i => score(i.dataset.route)));
      items.forEach(item => item.classList.toggle('active', best >= 0 && score(item.dataset.route) === best));
    });
  };

  const init = () => {
    window.addEventListener('popstate', () => resolve(location.hash));
    resolve(location.hash || '#beranda');
  };

  return { register, navigate, resolve, getParams, getCurrent, init };
})();

/* ============================================================
   PAGES
   ============================================================ */

const Pages = (() => {
  const content = () => document.getElementById('page-content');
  const { el, html, show, hide, toggle, on, delegate, formatDate, formatDateTime, timeAgo, daysUntil,
          statusLabel, statusBadgeClass, statusIcon, roleLabel, roleBadgeClass, urgencyLabel,
          truncate, initials, formatNum, renderReportCard, renderScheduleCard,
          fileToBase64, resizeImage, debounce } = Utils;

  /* ---- guard: auth required ---- */
  const requireAuth = (fn) => () => {
    if (!Auth.isLoggedIn()) { Router.navigate('/login'); return; }
    fn();
  };

  /* ---- guard: role required ---- */
  const requireRole = (...roles) => (fn) => () => {
    if (!Auth.isLoggedIn()) { Router.navigate('/login'); return; }
    if (!Auth.hasRole(...roles)) { Toast.error('Anda tidak memiliki akses ke halaman ini'); Router.navigate('/beranda'); return; }
    fn();
  };

  /* =========================================================
     AUTH PAGES
     ========================================================= */
  const login = () => {
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');

    html('auth-screen', `
      <div class="auth-header">
        <div class="auth-logo">🏘️</div>
        <h1 class="auth-app-name">LaporRT</h1>
        <p class="auth-tagline">Sistem Pelaporan Fasilitas & Gotong Royong Warga</p>
      </div>
      <div class="auth-card">
        <div class="auth-tabs">
          <div class="auth-tab active" id="tab-login">Masuk</div>
          <div class="auth-tab" id="tab-register">Daftar</div>
        </div>
        <div id="auth-form-container">
          ${renderLoginForm()}
        </div>
      </div>
      <p style="margin-top:1.5rem;font-size:0.75rem;color:var(--color-text-muted);text-align:center">
        Demo: admin@rt05.id / admin123 | ketua@rt05.id / ketua123 | ani@warga.id / warga123
      </p>
    `);

    const authScreen = document.getElementById('auth-screen');
    authScreen.onclick = (e) => {
      if (e.target.id === 'tab-login') {
        authScreen.querySelector('#tab-login').classList.add('active');
        authScreen.querySelector('#tab-register').classList.remove('active');
        html('auth-form-container', renderLoginForm());
        bindLoginForm(authScreen);
      } else if (e.target.id === 'tab-register') {
        authScreen.querySelector('#tab-register').classList.add('active');
        authScreen.querySelector('#tab-login').classList.remove('active');
        html('auth-form-container', renderRegisterForm());
        bindRegisterForm(authScreen);
      }
    };
    bindLoginForm(authScreen);
  };

  const renderLoginForm = () => `
    <form id="login-form" novalidate>
      <div class="form-group">
        <label class="form-label">Email <span class="required">*</span></label>
        <div class="input-group">
          <span class="input-icon">📧</span>
          <input class="form-control" type="email" id="login-email" placeholder="email@contoh.com" autocomplete="email" required>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Password <span class="required">*</span></label>
        <div class="input-group">
          <span class="input-icon">🔒</span>
          <input class="form-control" type="password" id="login-password" placeholder="Masukkan password" autocomplete="current-password" required>
          <span class="input-icon-right" id="toggle-pass">👁️</span>
        </div>
      </div>
      <div id="login-error" class="alert alert-error mb-4" style="display:none"></div>
      <button type="submit" class="btn btn-primary btn-full btn-lg" id="login-btn">
        🚀 Masuk
      </button>
    </form>
  `;

  const renderRegisterForm = () => `
    <form id="register-form" novalidate>
      <div class="form-group">
        <label class="form-label">Nama Lengkap <span class="required">*</span></label>
        <div class="input-group">
          <span class="input-icon">👤</span>
          <input class="form-control" type="text" id="reg-name" placeholder="Nama lengkap Anda" required>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Email <span class="required">*</span></label>
        <div class="input-group">
          <span class="input-icon">📧</span>
          <input class="form-control" type="email" id="reg-email" placeholder="email@contoh.com" required>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Password <span class="required">*</span></label>
        <div class="input-group">
          <span class="input-icon">🔒</span>
          <input class="form-control" type="password" id="reg-password" placeholder="Min. 6 karakter" required>
        </div>
        <p class="form-hint">Minimal 6 karakter</p>
      </div>
      <div class="form-group">
        <label class="form-label">No. HP</label>
        <div class="input-group">
          <span class="input-icon">📱</span>
          <input class="form-control" type="tel" id="reg-phone" placeholder="08xxxxxxxxxx">
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
        <div class="form-group">
          <label class="form-label">RT</label>
          <input class="form-control" type="text" id="reg-rt" placeholder="RT 05">
        </div>
        <div class="form-group">
          <label class="form-label">RW</label>
          <input class="form-control" type="text" id="reg-rw" placeholder="RW 02">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Alamat</label>
        <input class="form-control" type="text" id="reg-address" placeholder="Jl. Contoh No. 1">
      </div>
      <div id="register-error" class="alert alert-error mb-4" style="display:none"></div>
      <button type="submit" class="btn btn-primary btn-full btn-lg" id="register-btn">
        ✨ Buat Akun
      </button>
    </form>
  `;

  const bindLoginForm = (scope) => {
    const form = scope.querySelector('#login-form');
    if (!form) return;
    const togglePass = scope.querySelector('#toggle-pass');
    const passInput = scope.querySelector('#login-password');
    if (togglePass) togglePass.onclick = () => {
      passInput.type = passInput.type === 'password' ? 'text' : 'password';
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const email = form.querySelector('#login-email').value.trim();
      const password = form.querySelector('#login-password').value;
      const errorEl = form.querySelector('#login-error');
      const btn = form.querySelector('#login-btn');

      errorEl.style.display = 'none';
      if (!email || !password) { errorEl.textContent = 'Email dan password wajib diisi'; errorEl.style.display = 'flex'; return; }

      btn.classList.add('is-loading');
      btn.disabled = true;

      setTimeout(async () => {
        const result = await Auth.login(email, password);
        btn.classList.remove('is-loading');
        btn.disabled = false;
        if (result.success) {
          document.getElementById('auth-screen').classList.add('hidden');
          document.getElementById('app-shell').classList.remove('hidden');
          App.init();
          Router.navigate('/beranda');
          Toast.success(`Selamat datang, ${Utils.esc(result.user.name)}! 👋`);
        } else {
          errorEl.textContent = result.error;
          errorEl.style.display = 'flex';
        }
      }, 600);
    };
  };

  const bindRegisterForm = (scope) => {
    const form = scope.querySelector('#register-form');
    if (!form) return;
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = form.querySelector('#reg-name').value.trim();
      const email = form.querySelector('#reg-email').value.trim();
      const password = form.querySelector('#reg-password').value;
      const phone = form.querySelector('#reg-phone').value.trim();
      const rt = form.querySelector('#reg-rt').value.trim();
      const rw = form.querySelector('#reg-rw').value.trim();
      const address = form.querySelector('#reg-address').value.trim();
      const errorEl = form.querySelector('#register-error');
      const btn = form.querySelector('#register-btn');

      errorEl.style.display = 'none';
      if (!name) { errorEl.textContent = 'Nama wajib diisi'; errorEl.style.display = 'flex'; return; }
      if (!Utils.validateEmail(email)) { errorEl.textContent = 'Format email tidak valid'; errorEl.style.display = 'flex'; return; }
      if (!Utils.validatePassword(password)) { errorEl.textContent = 'Password minimal 6 karakter'; errorEl.style.display = 'flex'; return; }

      btn.classList.add('is-loading');
      btn.disabled = true;

      setTimeout(async () => {
        const result = await Auth.register(name, email, password, phone, address, rt, rw);
        btn.classList.remove('is-loading');
        btn.disabled = false;
        if (result.success && result.needConfirm) {
          Toast.success(result.message);
          Pages.login();
          return;
        }
        if (result.success) {
          document.getElementById('auth-screen').classList.add('hidden');
          document.getElementById('app-shell').classList.remove('hidden');
          App.init();
          Router.navigate('/beranda');
          Toast.success('Akun berhasil dibuat! Selamat datang! 🎉');
        } else {
          errorEl.textContent = result.error;
          errorEl.style.display = 'flex';
        }
      }, 700);
    };
  };

  /* =========================================================
     HOME / BERANDA
     ========================================================= */
  const beranda = requireAuth(() => {
    const user = Auth.getUser();
    const stats = DB.Reports.countByStatus();
    const totalReports = Object.values(stats).reduce((a, b) => a + b, 0);
    const upcoming = DB.Schedules.getUpcoming().slice(0, 1)[0];
    const recentReports = DB.Reports.getAll().slice(0, 4);
    const settings = DB.Settings.get();
    const unreadCount = DB.Notifications.getUnread(user.id).length;
    const pinnedAnn = DB.Pengumuman.getPinned().slice(0, 2);
    const myReports = DB.Reports.getAll({ userId: user.id });

    // Update notification badge
    const badge = document.querySelector('.notif-badge');
    if (badge) badge.style.display = unreadCount > 0 ? 'block' : 'none';

    const annTypeMap = {
      info:    { bg: 'var(--color-info-light)', border: '#3b82f6', icon: 'ℹ️' },
      penting: { bg: 'var(--color-warning-light)', border: '#f59e0b', icon: '⚠️' },
      darurat: { bg: 'var(--color-danger-light)', border: '#ef4444', icon: '🚨' },
    };

    html(content(), `
      <!-- Hero -->
      <div class="home-hero">
        <p class="home-hero-greeting">Selamat datang,</p>
        <h1 class="home-hero-name">${user.name.split(' ')[0]} 👋</h1>
        <div class="home-hero-search">
          <span class="icon">🔍</span>
          <input type="text" id="hero-search" placeholder="Cari laporan kerusakan...">
        </div>
      </div>

      <!-- Pinned Announcements -->
      ${pinnedAnn.length ? `
        <div class="page-section" style="padding-bottom:0.5rem">
          ${pinnedAnn.map(a => {
            const tc = annTypeMap[a.type] || annTypeMap.info;
            return `
              <div style="background:${tc.bg};border-left:4px solid ${tc.border};border-radius:var(--radius-md);padding:0.75rem 1rem;margin-bottom:0.5rem;cursor:pointer"
                   onclick="Router.navigate('/pengumuman')">
                <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.3rem">
                  <span>${tc.icon}</span>
                  <span style="font-size:0.8rem;font-weight:700;color:${tc.border}">Pengumuman</span>
                  <span style="font-size:0.7rem;color:var(--color-text-muted);margin-left:auto">${timeAgo(a.createdAt)}</span>
                </div>
                <p style="font-size:0.875rem;font-weight:600;margin-bottom:0.1rem">${Utils.esc(a.title)}</p>
                <p style="font-size:0.8rem;color:var(--color-text-secondary)">${truncate(a.content, 70)}</p>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      <!-- Stats -->
      <div class="page-section" ${pinnedAnn.length ? 'style="padding-top:0"' : ''}>
        <p style="font-size:0.75rem;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:var(--color-text-muted);margin-bottom:0.75rem">
          📊 Rekap ${settings.rtName || 'RT'}
        </p>
        <div class="stats-grid">
          <div class="stat-card" onclick="Router.navigate('/laporan')" style="cursor:pointer">
            <div class="stat-icon stat-icon-blue">${Icons.get('clipboard')}</div>
            <div class="stat-value">${totalReports}</div>
            <div class="stat-label">Total Laporan</div>
          </div>
          <div class="stat-card" onclick="Router.navigate('/laporan')" style="cursor:pointer">
            <div class="stat-icon stat-icon-orange">${Icons.get('clock')}</div>
            <div class="stat-value">${stats.menunggu || 0}</div>
            <div class="stat-label">Menunggu</div>
          </div>
          <div class="stat-card" onclick="Router.navigate('/laporan')" style="cursor:pointer">
            <div class="stat-icon stat-icon-orange">${Icons.get('wrench')}</div>
            <div class="stat-value">${(stats.ditinjau || 0) + (stats.diproses || 0)}</div>
            <div class="stat-label">Diproses</div>
          </div>
          <div class="stat-card" onclick="Router.navigate('/laporan')" style="cursor:pointer">
            <div class="stat-icon stat-icon-green">${Icons.get('check')}</div>
            <div class="stat-value">${stats.selesai || 0}</div>
            <div class="stat-label">Selesai</div>
          </div>
        </div>
      </div>

      <!-- My Activity strip -->
      ${myReports.length ? `
        <div style="margin:0 1rem 0.75rem;background:var(--gradient-soft);border-radius:var(--radius-lg);padding:0.875rem 1rem;border:1px solid var(--color-primary-light);display:flex;align-items:center;justify-content:space-between;cursor:pointer"
             onclick="Router.navigate('/laporan-saya')">
          <div>
            <p style="font-size:0.75rem;font-weight:600;color:var(--color-primary);text-transform:uppercase;letter-spacing:0.4px">Laporan Saya</p>
            <p style="font-size:1.25rem;font-weight:800;color:var(--color-primary-dark)">${myReports.length} laporan</p>
          </div>
          <div style="text-align:right">
            <p style="font-size:0.75rem;color:var(--color-text-secondary)">${stats.selesai||0} selesai · ${stats.menunggu||0} menunggu</p>
            <span style="font-size:0.8rem;color:var(--color-primary);font-weight:600">Lihat Semua →</span>
          </div>
        </div>
      ` : ''}

      <!-- Quick Actions -->
      <div class="page-section" style="padding-top:0.25rem">
        <p class="section-title mb-3">🚀 Aksi Cepat</p>
        <div class="quick-actions">
          <button class="quick-action-btn" onclick="Router.navigate('/buat-laporan')">
            <div class="qa-icon" style="background:var(--color-danger-light)">${Icons.get('megaphone')}</div>
            <span class="qa-label">Buat Laporan</span>
          </button>
          <button class="quick-action-btn" onclick="Router.navigate('/laporan')">
            <div class="qa-icon" style="background:var(--color-info-light)">${Icons.get('newspaper')}</div>
            <span class="qa-label">Lini Masa</span>
          </button>
          <button class="quick-action-btn" onclick="Router.navigate('/jadwal')">
            <div class="qa-icon" style="background:var(--color-success-light)">${Icons.get('calendar')}</div>
            <span class="qa-label">Gotong Royong</span>
          </button>
          <button class="quick-action-btn" onclick="Router.navigate('/pengumuman')">
            <div class="qa-icon" style="background:var(--color-warning-light)">${Icons.get('megaphone')}</div>
            <span class="qa-label">Pengumuman</span>
          </button>
        </div>
      </div>

      <!-- Upcoming schedule -->
      ${upcoming ? `
      <div class="page-section" style="padding-top:0">
        <div class="section-header">
          <h2 class="section-title">📅 Jadwal Mendatang</h2>
          <button class="btn btn-ghost btn-sm" onclick="Router.navigate('/jadwal')">Lihat Semua →</button>
        </div>
        ${renderScheduleCard(upcoming, user.id)}
      </div>
      ` : ''}

      <!-- Recent Reports -->
      <div class="page-section" style="padding-top:0">
        <div class="section-header">
          <h2 class="section-title">📰 Laporan Terbaru</h2>
          <button class="btn btn-ghost btn-sm" onclick="Router.navigate('/laporan')">Lihat Semua →</button>
        </div>
        ${recentReports.length ? `
          <div style="display:flex;flex-direction:column;gap:0.75rem">
            ${recentReports.map(r => renderReportCard(r)).join('')}
          </div>
        ` : `<div class="empty-state"><div class="empty-icon">📭</div><p class="empty-title">Belum ada laporan</p></div>`}
      </div>

      ${Auth.isPimpinan() ? `
      <!-- Pimpinan Panel -->
      <div class="page-section" style="padding-top:0">
        <div class="card" style="border-left:4px solid var(--color-warning)">
          <div class="card-body">
            <h3 style="font-size:0.9375rem;font-weight:700;margin-bottom:0.5rem">🛡️ Panel Pimpinan</h3>
            <p style="font-size:0.8125rem;color:var(--color-text-secondary);margin-bottom:0.875rem">
              ${stats.menunggu || 0} laporan menunggu tindak lanjut Anda.
            </p>
            <button class="btn btn-primary btn-sm" onclick="Router.navigate('/kelola-laporan')">
              Kelola Laporan →
            </button>
          </div>
        </div>
      </div>
      ` : ''}

      ${Auth.isAdmin() ? `
      <!-- Admin Panel -->
      <div class="page-section" style="padding-top:0">
        <div class="card" style="border-left:4px solid var(--color-purple)">
          <div class="card-body">
            <h3 style="font-size:0.9375rem;font-weight:700;margin-bottom:0.5rem">⚙️ Panel Admin</h3>
            <p style="font-size:0.8125rem;color:var(--color-text-secondary);margin-bottom:0.875rem">
              Kelola pengguna, kategori, dan pantau sistem.
            </p>
            <div class="flex gap-2">
              <button class="btn btn-primary btn-sm" onclick="Router.navigate('/admin/pengguna')">Kelola Pengguna</button>
              <button class="btn btn-secondary btn-sm" onclick="Router.navigate('/admin/rekap')">Rekap Aktivitas</button>
            </div>
          </div>
        </div>
      </div>
      ` : ''}

      <div style="height:1rem"></div>
    `);

    // Hero search
    const heroSearch = document.getElementById('hero-search');
    if (heroSearch) {
      heroSearch.onkeydown = (e) => {
        if (e.key === 'Enter') Router.navigate('/laporan?search=' + encodeURIComponent(heroSearch.value));
      };
    }

    // Report card clicks
    delegate(content(), '.report-card', 'click', (e, card) => {
      Router.navigate('/laporan/' + card.dataset.id);
    });

    // Schedule join buttons
    delegate(content(), '.btn-join-schedule', 'click', (e, btn) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const schedule = DB.Schedules.getById(id);
      const userId = Auth.getUser().id;
      const isJoined = (schedule.participants || []).includes(userId);
      if (isJoined) {
        DB.Schedules.leaveSchedule(id, userId);
        Toast.info('Anda telah membatalkan keikutsertaan');
      } else {
        if (!Absensi.guardJoin(id)) return;
        DB.Schedules.joinSchedule(id, userId);
        Toast.success('Anda berhasil mendaftar gotong royong!');
      }
      beranda();
    });
  });

  /* =========================================================
     LAPORAN - PUBLIC TIMELINE
     ========================================================= */
  const laporan = requireAuth(() => {
    const urlParams = new URLSearchParams(location.hash.split('?')[1]);
    const initStatus = urlParams.get('status') || 'semua';
    const initSearch = urlParams.get('search') || '';
    const categories = DB.Categories.getActive();

    const renderList = (statusFilter, catFilter, searchTerm) => {
      const filters = {};
      if (statusFilter && statusFilter !== 'semua') filters.status = statusFilter;
      if (catFilter && catFilter !== 'semua') filters.categoryId = catFilter;
      if (searchTerm) filters.search = searchTerm;
      const reports = DB.Reports.getAll(filters);

      const listEl = document.getElementById('report-list');
      if (!listEl) return;

      if (!reports.length) {
        listEl.innerHTML = `<div class="empty-state"><div class="empty-icon">🔎</div><h3 class="empty-title">Tidak ada laporan</h3><p class="empty-desc">Belum ada laporan yang sesuai dengan filter yang dipilih.</p></div>`;
        return;
      }
      listEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:0.75rem">${reports.map(r => renderReportCard(r)).join('')}</div>`;
    };

    html(content(), `
      <div class="page-section" style="padding-bottom:0.5rem">
        <h2 style="font-size:1.125rem;font-weight:800;margin-bottom:0.875rem">📰 Lini Masa Laporan</h2>
        <!-- Search -->
        <div class="search-bar mb-3">
          <span class="search-icon">🔍</span>
          <input type="text" id="report-search" placeholder="Cari laporan..." value="${initSearch}">
        </div>
        <!-- Status Filter Chips -->
        <div class="chip-row mb-2">
          <div class="chip ${initStatus === 'semua' ? 'active' : ''}" data-status="semua">🗂️ Semua</div>
          <div class="chip ${initStatus === 'menunggu' ? 'active' : ''}" data-status="menunggu">⏳ Menunggu</div>
          <div class="chip ${initStatus === 'ditinjau' ? 'active' : ''}" data-status="ditinjau">🔍 Ditinjau</div>
          <div class="chip ${initStatus === 'diproses' ? 'active' : ''}" data-status="diproses">🔧 Diproses</div>
          <div class="chip ${initStatus === 'selesai' ? 'active' : ''}" data-status="selesai">✅ Selesai</div>
        </div>
        <!-- Category Filter -->
        <div class="chip-row">
          <div class="chip active" data-cat="semua">📋 Semua Kategori</div>
          ${categories.map(c => `<div class="chip" data-cat="${c.id}">${c.icon} ${Utils.esc(c.name)}</div>`).join('')}
        </div>
      </div>
      <div class="page-section" id="report-list" style="padding-top:0.75rem">
        <div class="loading-screen"><div class="spinner"></div></div>
      </div>
    `);

    let currentStatus = initStatus;
    let currentCat = 'semua';
    let currentSearch = initSearch;

    // Render initial
    setTimeout(() => renderList(currentStatus, currentCat, currentSearch), 100);

    // Status filter chips
    delegate(content(), '.chip[data-status]', 'click', (e, chip) => {
      content().querySelectorAll('.chip[data-status]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentStatus = chip.dataset.status;
      renderList(currentStatus, currentCat, currentSearch);
    });

    // Category filter chips
    delegate(content(), '.chip[data-cat]', 'click', (e, chip) => {
      content().querySelectorAll('.chip[data-cat]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentCat = chip.dataset.cat;
      renderList(currentStatus, currentCat, currentSearch);
    });

    // Search
    const searchInput = document.getElementById('report-search');
    if (searchInput) {
      const debouncedSearch = debounce((val) => {
        currentSearch = val;
        renderList(currentStatus, currentCat, currentSearch);
      }, 350);
      searchInput.oninput = (e) => debouncedSearch(e.target.value);
    }

    // Report card clicks
    delegate(content(), '.report-card', 'click', (e, card) => {
      Router.navigate('/laporan/' + card.dataset.id);
    });
  });

  /* =========================================================
     LAPORAN DETAIL
     ========================================================= */
  const laporanDetail = requireAuth(() => {
    const id = Router.getParams().id;
    const report = DB.Reports.getById(id);
    const user = Auth.getUser();

    if (!report) {
      html(content(), `<div class="empty-state" style="min-height:60vh"><div class="empty-icon">❌</div><h3 class="empty-title">Laporan tidak ditemukan</h3><button class="btn btn-primary mt-4" onclick="Router.navigate('/laporan')">← Kembali</button></div>`);
      return;
    }

    const catInfo = DB.Categories.getById(report.categoryId) || {};
    const reporter = DB.Users.getById(report.reportedBy) || {};
    const isLiked = (report.likedBy || []).includes(user.id);
    const isOwner = report.reportedBy === user.id;

    const statusSteps = [
      { key: 'menunggu', label: 'Menunggu Tinjauan' },
      { key: 'ditinjau', label: 'Sedang Ditinjau' },
      { key: 'diproses', label: 'Sedang Diproses' },
      { key: 'selesai', label: 'Selesai' },
    ];

    const currentStepIdx = statusSteps.findIndex(s => s.key === report.status);

    html(content(), `
      <div class="detail-page">
        <!-- Back + Actions (Consistent with Linimasa & Jadwal) -->
        <div class="page-section" style="padding-bottom:0.5rem">
          <div class="section-header" style="margin-bottom:0">
            <h2 style="font-size:1.125rem;font-weight:800;margin:0">Detail Laporan</h2>
            ${(isOwner && report.status === 'menunggu') || Auth.isAdmin() ? `
              <div class="relative">
                <button class="btn btn-ghost btn-icon" id="report-menu-btn">⋮</button>
                <div class="dropdown-menu hidden" id="report-dropdown">
                  ${isOwner && report.status === 'menunggu' ? `<div class="dropdown-item" id="edit-report-btn">✏️ Edit Laporan</div>` : ''}
                  ${Auth.isAdmin() ? `<div class="dropdown-item danger" id="delete-report-btn">🗑️ Hapus Laporan</div>` : ''}
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Image -->
        ${report.image
          ? `<img class="detail-image" src="${report.image}" alt="${Utils.esc(report.title)}">`
          : `<div class="detail-no-image">${catInfo.icon || '📋'}</div>`
        }

        <div class="detail-body">
          <!-- Badges -->
          <div class="detail-meta-row">
            <span class="badge ${Utils.statusBadgeClass(report.status)}">${Utils.statusIcon(report.status)} ${Utils.statusLabel(report.status)}</span>
            ${report.urgency === 'tinggi' ? '<span class="badge" style="background:var(--color-danger-light);color:var(--color-danger-text)">🔥 Mendesak</span>' : report.urgency === 'sedang' ? '<span class="badge badge-menunggu">⚡ Sedang</span>' : '<span class="badge badge-gray">🌿 Rendah</span>'}
            <span class="badge badge-gray">${catInfo.icon || '📋'} ${Utils.esc(report.categoryName || '-')}</span>
          </div>

          <h1 class="detail-title">${Utils.esc(report.title)}</h1>
          <p class="detail-desc">${Utils.esc(report.description)}</p>

          <!-- Info block -->
          <div class="detail-info-block">
            <div class="detail-info-row">
              <span class="detail-info-icon">📍</span>
              <div>
                <div class="detail-info-label">Lokasi</div>
                <div class="detail-info-value">${Utils.esc(report.location || '-')}</div>
              </div>
            </div>
            <div class="detail-info-row">
              <span class="detail-info-icon">👤</span>
              <div>
                <div class="detail-info-label">Dilaporkan Oleh</div>
                <div class="detail-info-value">${Utils.esc(report.reporterName)}</div>
              </div>
            </div>
            <div class="detail-info-row">
              <span class="detail-info-icon">📅</span>
              <div>
                <div class="detail-info-label">Tanggal Laporan</div>
                <div class="detail-info-value">${Utils.formatDateTime(report.createdAt)}</div>
              </div>
            </div>
            <div class="detail-info-row">
              <span class="detail-info-icon">🔄</span>
              <div>
                <div class="detail-info-label">Terakhir Diperbarui</div>
                <div class="detail-info-value">${Utils.formatDateTime(report.updatedAt)}</div>
              </div>
            </div>
          </div>

          ${report.lat != null ? '<div id="detail-map"></div>' : ''}
          <div id="bukti-slot"></div>

          <!-- Progress tracker -->
          <h3 style="font-size:0.9375rem;font-weight:700;margin-bottom:0.875rem">📊 Status Penanganan</h3>
          <div class="status-timeline mb-4">
            ${statusSteps.filter(s => s.key !== 'ditolak').map((step, idx) => {
              const isDone = idx < currentStepIdx || report.status === 'selesai';
              const isActive = step.key === report.status;
              const histEntry = (report.history || []).filter(h => h.status === step.key).slice(-1)[0];
              return `
                <div class="timeline-item ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}">
                  <div class="timeline-title">${step.label}</div>
                  ${histEntry ? `<div class="timeline-time">🕐 ${Utils.formatDateTime(histEntry.date)}</div>` : ''}
                  ${histEntry && histEntry.note ? `<div style="font-size:0.8rem;color:var(--color-text-secondary);margin-top:0.2rem">${Utils.esc(histEntry.note)}</div>` : ''}
                </div>
              `;
            }).join('')}
            ${report.status === 'ditolak' ? `
              <div class="timeline-item" style="--dot-color:var(--color-danger)">
                <div class="timeline-title" style="color:var(--color-danger)">❌ Ditolak</div>
                ${(report.history || []).slice(-1)[0] ? `<div style="font-size:0.8rem;color:var(--color-text-secondary)">${(report.history || []).slice(-1)[0].note || ''}</div>` : ''}
              </div>
            ` : ''}
          </div>

          <!-- Pimpinan: Update Status -->
          ${Auth.isPimpinan() && report.status !== 'selesai' && report.status !== 'ditolak' ? `
            <div class="card mb-4" style="border-left:4px solid var(--color-warning)">
              <div class="card-body">
                <h3 style="font-size:0.875rem;font-weight:700;margin-bottom:0.75rem">🛡️ Perbarui Status (Pimpinan)</h3>
                <div class="form-group">
                  <label class="form-label">Status Baru</label>
                  <select class="form-control" id="status-select">
                    ${['ditinjau','diproses','selesai','ditolak']
                        .filter(s => s !== report.status)
                        .map(s => `<option value="${s}">${Utils.statusIcon(s)} ${Utils.statusLabel(s)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Catatan Tindak Lanjut</label>
                  <textarea class="form-control" id="status-note" rows="2" placeholder="Tambahkan catatan..."></textarea>
                </div>
                <button class="btn btn-primary btn-sm" id="update-status-btn">💾 Simpan Status</button>
              </div>
            </div>
          ` : ''}

          <!-- Like & engagement -->
          <div class="flex items-center gap-3 mb-4" style="padding:0.875rem;background:var(--color-bg-gray);border-radius:var(--radius-md)">
            <button class="btn btn-sm ${isLiked ? 'btn-primary' : 'btn-secondary'}" id="like-btn">
              ${isLiked ? '❤️' : '🤍'} ${Utils.formatNum(report.likes || 0)} Dukungan
            </button>
            <span style="font-size:0.8125rem;color:var(--color-text-muted)">
              💬 ${(report.comments || []).length} komentar
            </span>
            <button class="btn btn-secondary btn-sm" id="share-btn" title="Bagikan" style="margin-left:auto">
              🔗 Bagikan
            </button>
          </div>

          <!-- Comments -->
          <h3 style="font-size:0.9375rem;font-weight:700;margin-bottom:0.875rem">💬 Komentar Warga</h3>
          <div id="comments-list">
            ${(report.comments || []).length ? report.comments.map(c => `
              <div style="display:flex;gap:0.75rem;margin-bottom:0.875rem">
                <div class="mini-avatar" style="width:32px;height:32px;border-radius:50%;background:var(--color-primary-gradient);color:white;display:flex;align-items:center;justify-content:center;font-size:0.75rem;font-weight:700;flex-shrink:0">
                  ${Utils.initials(c.userName)}
                </div>
                <div style="flex:1;background:var(--color-bg-gray);border-radius:var(--radius-md);padding:0.625rem 0.875rem">
                  <div style="font-size:0.8125rem;font-weight:700">${Utils.esc(c.userName)}</div>
                  <div style="font-size:0.875rem;margin-top:0.125rem">${Utils.esc(c.text)}</div>
                  <div style="font-size:0.7rem;color:var(--color-text-muted);margin-top:0.25rem">${Utils.timeAgo(c.date)}</div>
                </div>
              </div>
            `).join('') : `<p style="font-size:0.875rem;color:var(--color-text-muted)">Belum ada komentar</p>`}
          </div>

          <!-- Add comment -->
          <div class="flex gap-2 mt-3">
            <input type="text" id="comment-input" class="form-control" placeholder="Tulis komentar..." style="border-radius:var(--radius-full)">
            <button class="btn btn-primary btn-icon" id="comment-btn">➤</button>
          </div>
        </div>
      </div>
    `);

    if (window.Lokasi && report.lat != null) Lokasi.renderStatic(document.getElementById('detail-map'), report.lat, report.lng);
    if (window.Moderasi) Moderasi.mountDetail(document.getElementById('bukti-slot'), report, laporanDetail);

    // Like button
    on('#like-btn', 'click', () => {
      DB.Reports.toggleLike(id, user.id);
      laporanDetail();
    });

    // Share button
    on('#share-btn', 'click', () => PagesExtra.shareLaporan(id));

    // Comment
    const commentBtn = document.getElementById('comment-btn');
    const commentInput = document.getElementById('comment-input');
    if (commentBtn) {
      const submitComment = () => {
        const text = commentInput.value.trim();
        if (!text) return;
        DB.Reports.addComment(id, user.id, user.name, text);
        commentInput.value = '';
        laporanDetail();
        Toast.success('Komentar berhasil ditambahkan');
      };
      commentBtn.onclick = submitComment;
      commentInput.onkeydown = (e) => { if (e.key === 'Enter') submitComment(); };
    }

    // Update status (pimpinan)
    on('#update-status-btn', 'click', async () => {
      const newStatus = document.getElementById('status-select')?.value;
      const note = document.getElementById('status-note')?.value?.trim() || '';
      if (!newStatus) return;
      const confirmed = await Modal.confirm(`Ubah status laporan menjadi "${Utils.statusLabel(newStatus)}"?`, 'Konfirmasi Status');
      if (!confirmed) return;
      DB.Reports.updateStatus(id, newStatus, note, user.id);
      DB.Notifications.add(report.reportedBy, 'Status Laporan Diperbarui', `Laporan "${Utils.esc(report.title)}" kini berstatus: ${Utils.statusLabel(newStatus)}`, 'info', '/laporan/' + id);
      Toast.success('Status laporan berhasil diperbarui!');
      laporanDetail();
    });

    // Dropdown menu
    const menuBtn = document.getElementById('report-menu-btn');
    const dropdown = document.getElementById('report-dropdown');
    if (menuBtn && dropdown) {
      menuBtn.onclick = (e) => { e.stopPropagation(); dropdown.classList.toggle('hidden'); };
      document.addEventListener('click', () => dropdown.classList.add('hidden'), { once: true });
    }

    // Delete
    on('#delete-report-btn', 'click', async () => {
      const confirmed = await Modal.confirm('Hapus laporan ini secara permanen?', 'Hapus Laporan');
      if (!confirmed) return;
      DB.Reports.delete(id);
      Toast.success('Laporan berhasil dihapus');
      Router.navigate('/laporan');
    });
  });

  /* =========================================================
     BUAT LAPORAN
     ========================================================= */
  const buatLaporan = requireAuth(() => {
    const user = Auth.getUser();
    const categories = DB.Categories.getActive();
    let imageData = null;

    html(content(), `
      <div class="page-section">
        <h2 style="margin:0 0 1rem">📢 Buat Laporan Baru</h2>
        <form id="report-form" novalidate>
          <div class="form-group">
            <label class="form-label">Judul Laporan <span class="required">*</span></label>
            <input class="form-control" type="text" id="r-title" placeholder="Contoh: Jalan berlubang di depan Pos Ronda" maxlength="100" required>
            <p class="form-hint"><span id="title-counter">0</span>/100 karakter</p>
          </div>

          <div class="form-group">
            <label class="form-label">Kategori Kerusakan <span class="required">*</span></label>
            <select class="form-control" id="r-category" required>
              <option value="">— Pilih Kategori —</option>
              ${categories.map(c => `<option value="${c.id}" data-name="${Utils.esc(c.name)}">${c.icon} ${Utils.esc(c.name)}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Tingkat Urgensi <span class="required">*</span></label>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem" id="urgency-group">
              <label style="cursor:pointer">
                <input type="radio" name="urgency" value="rendah" style="display:none" class="urgency-radio">
                <div class="urgency-btn" data-val="rendah" style="border:2px solid var(--color-border);border-radius:var(--radius-md);padding:0.5rem;text-align:center;font-size:0.8125rem;font-weight:600;transition:all 0.15s">
                  🌿 Rendah
                </div>
              </label>
              <label style="cursor:pointer">
                <input type="radio" name="urgency" value="sedang" style="display:none" class="urgency-radio">
                <div class="urgency-btn" data-val="sedang" style="border:2px solid var(--color-border);border-radius:var(--radius-md);padding:0.5rem;text-align:center;font-size:0.8125rem;font-weight:600;transition:all 0.15s">
                  ⚡ Sedang
                </div>
              </label>
              <label style="cursor:pointer">
                <input type="radio" name="urgency" value="tinggi" style="display:none" class="urgency-radio">
                <div class="urgency-btn" data-val="tinggi" style="border:2px solid var(--color-border);border-radius:var(--radius-md);padding:0.5rem;text-align:center;font-size:0.8125rem;font-weight:600;transition:all 0.15s">
                  🔥 Tinggi
                </div>
              </label>
            </div>
          </div>

          <div id="dup-warning"></div>
          <div class="form-group">
            <label class="form-label">Lokasi Kerusakan <span class="required">*</span></label>
            <div class="input-group">
              <span class="input-icon">📍</span>
              <input class="form-control" type="text" id="r-location" placeholder="Contoh: Jl. Melati No. 5, RT 05" required>
            </div>
          </div>

          <div id="lokasi-picker"></div>
          <div class="form-group">
            <label class="form-label">Deskripsi Kerusakan <span class="required">*</span></label>
            <textarea class="form-control" id="r-desc" rows="4" placeholder="Jelaskan kondisi kerusakan secara detail..." maxlength="500" required></textarea>
            <p class="form-hint"><span id="desc-counter">0</span>/500 karakter</p>
          </div>

          <div class="form-group">
            <label class="form-label">Foto Kerusakan (Opsional)</label>
            <div class="upload-area" id="upload-area">
              <div class="upload-icon">📷</div>
              <p class="upload-text">Klik atau seret foto ke sini</p>
              <p class="upload-hint">JPG, PNG, max 5MB</p>
              <input type="file" id="photo-input" accept="image/*" style="display:none" capture="environment">
            </div>
            <div id="photo-preview" style="display:none" class="mt-2">
              <img id="preview-img" style="width:100%;border-radius:var(--radius-md);max-height:200px;object-fit:cover" alt="Preview">
              <button class="btn btn-secondary btn-sm mt-2" id="remove-photo">✕ Hapus Foto</button>
            </div>
          </div>

          <div id="form-error" class="alert alert-error mb-4" style="display:none"></div>

          <div class="flex gap-3">
            <button type="button" class="btn btn-secondary flex-1" onclick="history.back()">Batal</button>
            <button type="submit" class="btn btn-primary flex-1" id="submit-btn">📤 Kirim Laporan</button>
          </div>
        </form>
      </div>
    `);

    // Character counters
    on('#r-title', 'input', (e) => { document.getElementById('title-counter').textContent = e.target.value.length; });
    on('#r-desc', 'input', (e) => { document.getElementById('desc-counter').textContent = e.target.value.length; });

    // Urgency buttons
    delegate(content(), '.urgency-btn', 'click', (e, btn) => {
      content().querySelectorAll('.urgency-btn').forEach(b => {
        b.style.borderColor = 'var(--color-border)';
        b.style.background = 'white';
        b.style.color = 'var(--color-text-primary)';
      });
      const colors = { rendah: '#22c55e', sedang: '#f59e0b', tinggi: '#ef4444' };
      const val = btn.dataset.val;
      btn.style.borderColor = colors[val];
      btn.style.background = colors[val] + '22';
      btn.style.color = colors[val];
      const radio = btn.previousElementSibling;
      if (radio) radio.checked = true;
    });

    // Photo upload
    const uploadArea = document.getElementById('upload-area');
    const photoInput = document.getElementById('photo-input');

    uploadArea.onclick = () => photoInput.click();
    uploadArea.ondragover = (e) => { e.preventDefault(); uploadArea.style.borderColor = 'var(--color-primary)'; };
    uploadArea.ondragleave = () => { uploadArea.style.borderColor = ''; };
    uploadArea.ondrop = async (e) => {
      e.preventDefault();
      uploadArea.style.borderColor = '';
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) await processImage(file);
    };

    photoInput.onchange = async (e) => {
      const file = e.target.files[0];
      if (file) await processImage(file);
    };

    if (window.Lokasi) Lokasi.mountPicker(document.getElementById('lokasi-picker'));
    if (window.Duplikat) Duplikat.attach(document.getElementById('r-title'), document.getElementById('r-category'), document.getElementById('r-location'), document.getElementById('dup-warning'));

    const processImage = async (file) => {
      if (file.size > 5 * 1024 * 1024) { Toast.error('Ukuran foto maksimal 5MB'); return; }
      const base64 = await Utils.fileToBase64(file);
      imageData = await Utils.resizeImage(base64);
      document.getElementById('preview-img').src = imageData;
      document.getElementById('photo-preview').style.display = 'block';
      uploadArea.style.display = 'none';
    };

    on('#remove-photo', 'click', () => {
      imageData = null;
      photoInput.value = '';
      document.getElementById('photo-preview').style.display = 'none';
      uploadArea.style.display = 'block';
    });

    // Form submit
    document.getElementById('report-form').onsubmit = (e) => {
      e.preventDefault();
      const title = document.getElementById('r-title').value.trim();
      const catEl = document.getElementById('r-category');
      const categoryId = catEl.value;
      const categoryName = catEl.options[catEl.selectedIndex]?.dataset?.name || '';
      const urgencyInput = document.querySelector('input[name="urgency"]:checked');
      const urgency = urgencyInput?.value;
      const location = document.getElementById('r-location').value.trim();
      const description = document.getElementById('r-desc').value.trim();
      const errorEl = document.getElementById('form-error');
      const submitBtn = document.getElementById('submit-btn');

      errorEl.style.display = 'none';
      if (!title) { errorEl.textContent = 'Judul laporan wajib diisi'; errorEl.style.display = 'flex'; return; }
      if (!categoryId) { errorEl.textContent = 'Pilih kategori kerusakan'; errorEl.style.display = 'flex'; return; }
      if (!urgency) { errorEl.textContent = 'Pilih tingkat urgensi'; errorEl.style.display = 'flex'; return; }
      if (!location) { errorEl.textContent = 'Lokasi kerusakan wajib diisi'; errorEl.style.display = 'flex'; return; }
      if (description.length < 20) { errorEl.textContent = 'Deskripsi minimal 20 karakter'; errorEl.style.display = 'flex'; return; }

      submitBtn.classList.add('is-loading');
      submitBtn.disabled = true;

      setTimeout(() => {
        const report = DB.Reports.create({
          title, categoryId, categoryName, urgency, location, description,
          image: imageData,
          lat: window.Lokasi ? Lokasi.getLat() : null,
          lng: window.Lokasi ? Lokasi.getLng() : null,
          reportedBy: user.id,
          reporterName: user.name,
        });

        // Notify pimpinan
        const pimpinan = DB.Users.getAll().filter(u => u.role === 'pimpinan' || u.role === 'admin');
        pimpinan.forEach(p => {
          DB.Notifications.add(p.id, 'Laporan Baru Masuk 📢', `${Utils.esc(user.name)} melaporkan: "${title}"`, 'info', '/laporan/' + report.id);
        });

        submitBtn.classList.remove('is-loading');
        submitBtn.disabled = false;
        Toast.success('Laporan berhasil dikirim! 🎉');
        Router.navigate('/laporan/' + report.id);
      }, 800);
    };
  });

  /* =========================================================
     JADWAL GOTONG ROYONG
     ========================================================= */
  const jadwal = requireAuth(() => {
    const user = Auth.getUser();
    const schedules = DB.Schedules.getAll();
    const upcoming = schedules.filter(s => s.status === 'upcoming');
    const done = schedules.filter(s => s.status === 'done');

    html(content(), `
      <div class="page-section" style="padding-bottom:0.5rem">
        <div class="section-header">
          <h2 style="font-size:1.125rem;font-weight:800">📅 Jadwal Gotong Royong</h2>
          ${Auth.isPimpinan() ? `<button class="btn btn-primary btn-sm" id="add-schedule-btn">+ Buat Jadwal</button>` : ''}
        </div>
      </div>

      ${upcoming.length ? `
        <div class="page-section" style="padding-top:0">
          <p class="section-title mb-3">🔜 Jadwal Mendatang</p>
          <div style="display:flex;flex-direction:column;gap:0.75rem" id="upcoming-list">
            ${upcoming.map(s => renderScheduleCard(s, user.id)).join('')}
          </div>
        </div>
      ` : `
        <div class="page-section" style="padding-top:0">
          <div class="empty-state">
            <div class="empty-icon">📅</div>
            <h3 class="empty-title">Belum ada jadwal</h3>
            <p class="empty-desc">Belum ada jadwal gotong royong yang akan datang</p>
            ${Auth.isPimpinan() ? `<button class="btn btn-primary mt-4" id="add-schedule-btn-empty">+ Buat Jadwal Baru</button>` : ''}
          </div>
        </div>
      `}

      ${done.length ? `
        <div class="divider"></div>
        <div class="page-section">
          <p class="section-title mb-3" style="color:var(--color-text-muted)">✅ Riwayat Kegiatan</p>
          <div style="display:flex;flex-direction:column;gap:0.75rem" id="done-list">
            ${done.map(s => renderScheduleCard(s, null)).join('')}
          </div>
        </div>
      ` : ''}
    `);

    // Join buttons
    delegate(content(), '.btn-join-schedule', 'click', (e, btn) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const schedule = DB.Schedules.getById(id);
      const userId = user.id;
      const isJoined = (schedule.participants || []).includes(userId);
      if (isJoined) {
        DB.Schedules.leaveSchedule(id, userId);
        Toast.info('Dibatalkan');
      } else {
        if (!Absensi.guardJoin(id)) return;
        DB.Schedules.joinSchedule(id, userId);
        Toast.success('Berhasil mendaftar! 🎉');
      }
      jadwal();
    });

    // Add schedule button
    const openScheduleForm = () => showScheduleModal(null, jadwal);
    on('#add-schedule-btn', 'click', openScheduleForm);
    on('#add-schedule-btn-empty', 'click', openScheduleForm);

    // Schedule card management (pimpinan)
    if (Auth.isPimpinan()) {
      delegate(content(), '.schedule-card', 'click', (e, card) => {
        const id = card.dataset.id;
        showScheduleDetailModal(id, jadwal);
      });
    }
  });

  const showScheduleModal = (scheduleId, onDone) => {
    const existing = scheduleId ? DB.Schedules.getById(scheduleId) : null;
    const { overlay, close } = Modal.open(`
      <form id="schedule-form" novalidate>
        <div class="form-group">
          <label class="form-label">Judul Kegiatan <span class="required">*</span></label>
          <input class="form-control" id="s-title" type="text" placeholder="Contoh: Kerja Bakti Bersih Lingkungan" value="${Utils.esc(existing?.title || '')}">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group">
            <label class="form-label">Tanggal <span class="required">*</span></label>
            <input class="form-control" id="s-date" type="date" value="${existing?.date || ''}" min="${new Date().toISOString().split('T')[0]}">
          </div>
          <div class="form-group">
            <label class="form-label">Jam Mulai <span class="required">*</span></label>
            <input class="form-control" id="s-time" type="time" value="${existing?.time || '07:00'}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Jam Selesai</label>
          <input class="form-control" id="s-endtime" type="time" value="${existing?.endTime || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Lokasi / Titik Kumpul <span class="required">*</span></label>
          <input class="form-control" id="s-location" type="text" placeholder="Contoh: Pos Ronda RT 05" value="${Utils.esc(existing?.location || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Penanggung Jawab</label>
          <input class="form-control" id="s-pic" type="text" placeholder="Nama PIC" value="${Utils.esc(existing?.pic || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Deskripsi Kegiatan</label>
          <textarea class="form-control" id="s-desc" rows="3" placeholder="Jelaskan kegiatan...">${Utils.esc(existing?.description || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Kuota Peserta (0 = tanpa batas)</label>
          <input class="form-control" id="s-quota" type="number" min="0" max="500" value="${existing?.quota || 0}">
        </div>
        <div class="form-group">
          <label class="form-label">Catatan Tambahan</label>
          <textarea class="form-control" id="s-notes" rows="2" placeholder="Contoh: Bawa peralatan sendiri">${Utils.esc(existing?.notes || '')}</textarea>
        </div>
        <div id="schedule-error" class="alert alert-error mb-3" style="display:none"></div>
      </form>
    `, {
      title: existing ? '✏️ Edit Jadwal' : '📅 Buat Jadwal Baru',
      footer: `<button class="btn btn-secondary flex-1" id="s-cancel">Batal</button>
               <button class="btn btn-primary flex-1" id="s-save">💾 Simpan</button>`
    });

    overlay.querySelector('#s-cancel').onclick = close;
    overlay.querySelector('#s-save').onclick = () => {
      const title = overlay.querySelector('#s-title').value.trim();
      const date = overlay.querySelector('#s-date').value;
      const time = overlay.querySelector('#s-time').value;
      const endTime = overlay.querySelector('#s-endtime').value;
      const location = overlay.querySelector('#s-location').value.trim();
      const pic = overlay.querySelector('#s-pic').value.trim();
      const description = overlay.querySelector('#s-desc').value.trim();
      const notes = overlay.querySelector('#s-notes').value.trim();
      const quota = Math.max(0, parseInt(overlay.querySelector('#s-quota').value, 10) || 0);
      const errorEl = overlay.querySelector('#schedule-error');

      errorEl.style.display = 'none';
      if (!title) { errorEl.textContent = 'Judul wajib diisi'; errorEl.style.display = 'flex'; return; }
      if (!date) { errorEl.textContent = 'Tanggal wajib diisi'; errorEl.style.display = 'flex'; return; }
      if (!time) { errorEl.textContent = 'Jam mulai wajib diisi'; errorEl.style.display = 'flex'; return; }
      if (!location) { errorEl.textContent = 'Lokasi wajib diisi'; errorEl.style.display = 'flex'; return; }

      const data = { title, date, time, endTime, location, pic, description, notes, quota, createdBy: Auth.getUser().id };

      if (existing) {
        DB.Schedules.update(scheduleId, data);
        Toast.success('Jadwal berhasil diperbarui!');
      } else {
        DB.Schedules.create(data);
        // Notify all users
        DB.Users.getAll().forEach(u => {
          DB.Notifications.add(u.id, '📅 Jadwal Gotong Royong Baru', `${title} - ${Utils.formatDate(date)}`, 'info', '/jadwal');
        });
        Toast.success('Jadwal berhasil dibuat dan warga diberitahu!');
      }
      close();
      if (onDone) onDone();
    };
  };

  const showScheduleDetailModal = (id, onDone) => {
    const schedule = DB.Schedules.getById(id);
    if (!schedule) return;
    const upcoming = Utils.daysUntil(schedule.date) >= 0;

    const { overlay, close } = Modal.open(`
      <div class="mb-3">
        <h3 style="font-size:1rem;font-weight:700;margin-bottom:0.5rem">${Utils.esc(schedule.title)}</h3>
        <p style="font-size:0.875rem;color:var(--color-text-secondary)">${schedule.description || ''}</p>
      </div>
      <div class="detail-info-block">
        <div class="detail-info-row"><span class="detail-info-icon">📅</span><div><div class="detail-info-label">Tanggal</div><div class="detail-info-value">${Utils.formatDate(schedule.date)}</div></div></div>
        <div class="detail-info-row"><span class="detail-info-icon">⏰</span><div><div class="detail-info-label">Waktu</div><div class="detail-info-value">${schedule.time}${schedule.endTime ? ' – ' + schedule.endTime : ''}</div></div></div>
        <div class="detail-info-row"><span class="detail-info-icon">📍</span><div><div class="detail-info-label">Lokasi</div><div class="detail-info-value">${Utils.esc(schedule.location)}</div></div></div>
        <div class="detail-info-row"><span class="detail-info-icon">👥</span><div><div class="detail-info-label">Peserta Terdaftar</div><div class="detail-info-value">${(schedule.participants || []).length} warga</div></div></div>
        ${schedule.notes ? `<div class="detail-info-row"><span class="detail-info-icon">📝</span><div><div class="detail-info-label">Catatan</div><div class="detail-info-value">${Utils.esc(schedule.notes)}</div></div></div>` : ''}
      </div>
    `, {
      title: '📅 Detail Jadwal',
      footer: `
        <button class="btn btn-danger btn-sm" id="del-sched">🗑️ Hapus</button>
        <button class="btn btn-secondary btn-sm" id="absen-sched">✅ Absensi</button>
        ${upcoming ? `<button class="btn btn-secondary flex-1" id="edit-sched">✏️ Edit</button>` : ''}
        <button class="btn btn-ghost" id="close-sched">Tutup</button>
      `
    });

    overlay.querySelector('#close-sched').onclick = close;
    overlay.querySelector('#absen-sched').onclick = () => { close(); Router.navigate('/absensi/' + id); };

    const editBtn = overlay.querySelector('#edit-sched');
    if (editBtn) editBtn.onclick = () => { close(); showScheduleModal(id, onDone); };

    overlay.querySelector('#del-sched').onclick = async () => {
      const confirmed = await Modal.confirm('Hapus jadwal ini?', 'Hapus Jadwal');
      if (!confirmed) return;
      DB.Schedules.delete(id);
      Toast.success('Jadwal berhasil dihapus');
      close();
      if (onDone) onDone();
    };
  };

  /* =========================================================
     KELOLA LAPORAN (Pimpinan)
     ========================================================= */
  const kelolaLaporan = (requireRole('pimpinan', 'admin'))(() => {
    const statuses = ['semua', 'menunggu', 'ditinjau', 'diproses', 'selesai', 'ditolak'];
    let currentStatus = 'semua';
    let currentSearch = '';

    const renderTable = () => {
      const filters = {};
      if (currentStatus !== 'semua') filters.status = currentStatus;
      if (currentSearch) filters.search = currentSearch;
      const reports = DB.Reports.getAll(filters);
      const tbody = document.getElementById('kelola-tbody');
      if (!tbody) return;
      if (!reports.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--color-text-muted)">Tidak ada laporan</td></tr>`;
        return;
      }
      tbody.innerHTML = reports.map(r => `
        <tr>
          <td style="max-width:200px">
            <div style="font-weight:600;font-size:0.875rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${Utils.esc(r.title)}">${Utils.esc(r.title)}</div>
            <div style="font-size:0.75rem;color:var(--color-text-muted)">${Utils.esc(r.categoryName)}</div>
          </td>
          <td><span class="badge ${Utils.statusBadgeClass(r.status)}">${Utils.statusIcon(r.status)} ${Utils.statusLabel(r.status)}</span></td>
          <td style="font-size:0.8125rem">${Utils.esc(r.reporterName)}</td>
          <td style="font-size:0.8125rem">${Utils.timeAgo(r.createdAt)}</td>
          <td>
            <span class="badge" style="background:${Utils.urgencyColor(r.urgency)}22;color:${Utils.urgencyColor(r.urgency)}">${Utils.urgencyLabel(r.urgency)}</span>
          </td>
          <td>
            <button class="btn btn-primary btn-sm" onclick="Router.navigate('/laporan/${r.id}')">Lihat →</button>
          </td>
        </tr>
      `).join('');
    };

    html(content(), `
      <div class="page-section" style="padding-bottom:0.5rem">
        <h2 style="font-size:1.125rem;font-weight:800;margin:0">🛡️ Kelola Laporan</h2>
      </div>
      <div class="page-section" style="padding-top:0.5rem">
        <div class="search-bar mb-3">
          <span class="search-icon">🔍</span>
          <input type="text" id="kelola-search" placeholder="Cari laporan...">
        </div>
        <div class="chip-row mb-3">
          ${statuses.map(s => `<div class="chip ${s === 'semua' ? 'active' : ''}" data-ks="${s}">${s === 'semua' ? '🗂️ Semua' : Utils.statusIcon(s) + ' ' + Utils.statusLabel(s)}</div>`).join('')}
        </div>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Laporan</th>
                <th>Status</th>
                <th>Pelapor</th>
                <th>Waktu</th>
                <th>Urgensi</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody id="kelola-tbody">
              <tr><td colspan="6" style="text-align:center;padding:2rem"><div class="spinner spinner-sm" style="margin:0 auto"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `);

    setTimeout(renderTable, 100);

    delegate(content(), '.chip[data-ks]', 'click', (e, chip) => {
      content().querySelectorAll('.chip[data-ks]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentStatus = chip.dataset.ks;
      renderTable();
    });

    const searchInput = document.getElementById('kelola-search');
    if (searchInput) {
      searchInput.oninput = debounce((e) => { currentSearch = e.target.value; renderTable(); }, 350);
    }
  });

  /* =========================================================
     PROFIL
     ========================================================= */
  const profil = requireAuth(() => {
    const user = Auth.getUser();
    const myReports = DB.Reports.getAll({ userId: user.id });
    const stats = myReports.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
    const settings = DB.Settings.get();

    html(content(), `
      <div class="page-section" style="padding-bottom:0.5rem">
        <h2 style="font-size:1.125rem;font-weight:800;margin-bottom:0.875rem">👤 Profil Saya</h2>
        <div class="profile-hero" style="border-radius:var(--radius-lg);padding:1.25rem 1rem">
          <div class="profile-avatar">${Utils.initials(user.name)}</div>
          <h2 class="profile-name">${Utils.esc(user.name)}</h2>
          <div class="profile-role-badge"><span>${Utils.roleLabel(user.role)}</span></div>
          <p style="font-size:0.8125rem;opacity:0.85;margin-top:0.5rem">${Utils.esc(user.email)}</p>
          ${user.jabatan ? `<p style="font-size:0.8125rem;opacity:0.75">${Utils.esc(user.jabatan)}</p>` : ''}
        </div>
      </div>

      <div class="page-section" style="padding-top:0">
        <!-- Stats -->
        <div class="card mb-4">
          <div class="card-header"><h3 style="font-size:0.9375rem;font-weight:700">📊 Laporan Saya</h3></div>
          <div class="card-body">
            <div class="stats-grid">
              <div class="stat-card"><div class="stat-value">${myReports.length}</div><div class="stat-label">Total</div></div>
              <div class="stat-card"><div class="stat-value">${stats.menunggu || 0}</div><div class="stat-label">Menunggu</div></div>
              <div class="stat-card"><div class="stat-value">${(stats.ditinjau || 0) + (stats.diproses || 0)}</div><div class="stat-label">Proses</div></div>
              <div class="stat-card"><div class="stat-value">${stats.selesai || 0}</div><div class="stat-label">Selesai</div></div>
            </div>
          </div>
        </div>

        <!-- Info Card -->
        <div class="card mb-4">
          <div class="card-header">
            <h3 style="font-size:0.9375rem;font-weight:700">👤 Informasi Akun</h3>
            <button class="btn btn-outline btn-sm" id="edit-profile-btn">✏️ Edit</button>
          </div>
          <div class="card-body">
            ${[
              ['📱 No. HP', user.phone || '-'],
              ['🏠 Alamat', user.address || '-'],
              ['🏘️ RT/RW', `${user.rt || '-'} / ${user.rw || '-'}`],
              ['🗓️ Bergabung', Utils.formatDate(user.createdAt)],
            ].map(([label, val]) => `
              <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid var(--color-border)">
                <span style="font-size:0.8125rem;color:var(--color-text-secondary)">${label}</span>
                <span style="font-size:0.8125rem;font-weight:600">${val}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Theme & Appearance -->
        <div class="card mb-4">
          <div class="card-header">
            <h3 style="font-size:0.9375rem;font-weight:700">🎨 Tema Tampilan</h3>
          </div>
          <div class="card-body">
            <p style="font-size:0.8125rem;color:var(--color-text-secondary);margin-bottom:0.75rem">
              Pilih mode tampilan sesuai preferensi Anda atau sinkronkan otomatis dengan tema perangkat.
            </p>
            ${Theme.renderSelectorHTML()}
          </div>
        </div>

        <!-- Settings area -->
        <div class="card mb-4">
          <div class="card-header"><h3 style="font-size:0.9375rem;font-weight:700">⚙️ Menu & Pengaturan</h3></div>
          <div class="">
            <div class="list-item" onclick="Router.navigate('/laporan-saya')">
              <div class="list-item-icon" style="background:var(--color-primary-light)">📋</div>
              <div class="list-item-content">
                <div class="list-item-title">Laporan Saya</div>
                <div class="list-item-subtitle">${myReports.length} laporan telah dikirim</div>
              </div>
              <div class="list-item-action">›</div>
            </div>
            <div class="list-item" onclick="Router.navigate('/pengumuman')">
              <div class="list-item-icon" style="background:var(--color-warning-light)">📢</div>
              <div class="list-item-content">
                <div class="list-item-title">Pengumuman RT</div>
                <div class="list-item-subtitle">Informasi & pengumuman warga</div>
              </div>
              <div class="list-item-action">›</div>
            </div>
            <div class="list-item" onclick="Router.navigate('/notifikasi')">
              <div class="list-item-icon" style="background:var(--color-info-light)">🔔</div>
              <div class="list-item-content">
                <div class="list-item-title">Notifikasi</div>
                <div class="list-item-subtitle">Lihat semua pemberitahuan</div>
              </div>
              <div class="list-item-action">›</div>
            </div>
            <div class="list-item" onclick="showChangePassword()">
              <div class="list-item-icon" style="background:var(--color-purple-light)">🔒</div>
              <div class="list-item-content">
                <div class="list-item-title">Ganti Password</div>
                <div class="list-item-subtitle">Perbarui keamanan akun</div>
              </div>
              <div class="list-item-action">›</div>
            </div>
          </div>
        </div>

        <!-- Org info -->
        <div class="card mb-4" style="border-left:4px solid var(--color-primary)">
          <div class="card-body">
            <p style="font-size:0.75rem;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:var(--color-text-muted);margin-bottom:0.5rem">🏘️ Wilayah</p>
            <p style="font-weight:700">${settings.rtName || 'RT 05'} / ${settings.rwName || 'RW 02'}</p>
            <p style="font-size:0.8125rem;color:var(--color-text-secondary)">${settings.kelurahan || '-'}, ${settings.kecamatan || '-'}</p>
            <p style="font-size:0.8125rem;color:var(--color-text-secondary)">${settings.kota || '-'}</p>
          </div>
        </div>

        <!-- Logout -->
        <button class="btn btn-danger btn-full" id="logout-btn">🚪 Keluar dari Akun</button>
        <div style="height:1.5rem"></div>
      </div>
    `);

    on('#logout-btn', 'click', async () => {
      const confirmed = await Modal.confirm('Apakah Anda yakin ingin keluar?', 'Konfirmasi Keluar');
      if (!confirmed) return;
      await Auth.logout();
      document.getElementById('app-shell').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      Pages.login();
      Toast.info('Anda telah keluar dari akun');
    });

    on('#edit-profile-btn', 'click', () => showEditProfile());

    // Expose globally for inline onclick
    window.showChangePassword = showChangePasswordModal;
  });

  const showEditProfile = () => {
    const user = Auth.getUser();
    const { overlay, close } = Modal.open(`
      <form id="edit-profile-form" novalidate>
        <div class="form-group">
          <label class="form-label">Nama Lengkap</label>
          <input class="form-control" id="ep-name" value="${Utils.esc(user.name)}">
        </div>
        <div class="form-group">
          <label class="form-label">No. HP</label>
          <input class="form-control" id="ep-phone" value="${user.phone || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Alamat</label>
          <input class="form-control" id="ep-address" value="${Utils.esc(user.address || '')}">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">RT</label><input class="form-control" id="ep-rt" value="${user.rt || ''}"></div>
          <div class="form-group"><label class="form-label">RW</label><input class="form-control" id="ep-rw" value="${user.rw || ''}"></div>
        </div>
      </form>
    `, {
      title: '✏️ Edit Profil',
      footer: `<button class="btn btn-secondary flex-1" id="ep-cancel">Batal</button>
               <button class="btn btn-primary flex-1" id="ep-save">💾 Simpan</button>`
    });
    overlay.querySelector('#ep-cancel').onclick = close;
    overlay.querySelector('#ep-save').onclick = async () => {
      const name = overlay.querySelector('#ep-name').value.trim();
      if (!name) { Toast.error('Nama wajib diisi'); return; }
      await Auth.updateProfile({
        name, phone: overlay.querySelector('#ep-phone').value.trim(),
        address: overlay.querySelector('#ep-address').value.trim(),
        rt: overlay.querySelector('#ep-rt').value.trim(),
        rw: overlay.querySelector('#ep-rw').value.trim(),
      });
      close(); profil();
      Toast.success('Profil berhasil diperbarui!');
    };
  };

  const showChangePasswordModal = () => {
    const { overlay, close } = Modal.open(`
      <form id="cp-form" novalidate>
        <div class="form-group">
          <label class="form-label">Password Lama</label>
          <input class="form-control" id="cp-old" type="password" placeholder="Password saat ini">
        </div>
        <div class="form-group">
          <label class="form-label">Password Baru</label>
          <input class="form-control" id="cp-new" type="password" placeholder="Min. 6 karakter">
        </div>
        <div class="form-group">
          <label class="form-label">Konfirmasi Password Baru</label>
          <input class="form-control" id="cp-confirm" type="password" placeholder="Ulangi password baru">
        </div>
        <div id="cp-error" class="alert alert-error" style="display:none"></div>
      </form>
    `, {
      title: '🔒 Ganti Password',
      footer: `<button class="btn btn-secondary flex-1" id="cp-cancel">Batal</button>
               <button class="btn btn-primary flex-1" id="cp-save">💾 Simpan</button>`
    });
    overlay.querySelector('#cp-cancel').onclick = close;
    overlay.querySelector('#cp-save').onclick = async () => {
      const oldP = overlay.querySelector('#cp-old').value;
      const newP = overlay.querySelector('#cp-new').value;
      const confirm = overlay.querySelector('#cp-confirm').value;
      const errorEl = overlay.querySelector('#cp-error');
      errorEl.style.display = 'none';
      if (!oldP || !newP) { errorEl.textContent = 'Semua field wajib diisi'; errorEl.style.display = 'flex'; return; }
      if (newP.length < 6) { errorEl.textContent = 'Password baru minimal 6 karakter'; errorEl.style.display = 'flex'; return; }
      if (newP !== confirm) { errorEl.textContent = 'Konfirmasi password tidak cocok'; errorEl.style.display = 'flex'; return; }
      const result = await Auth.changePassword(oldP, newP);
      if (!result.success) { errorEl.textContent = result.error; errorEl.style.display = 'flex'; return; }
      close();
      Toast.success('Password berhasil diubah!');
    };
  };

  /* =========================================================
     NOTIFIKASI
     ========================================================= */
  const notifikasi = requireAuth(() => {
    const user = Auth.getUser();
    const notifs = DB.Notifications.getAll(user.id);

    DB.Notifications.markAllRead(user.id);

    // Clear notification badge
    const badge = document.querySelector('.notif-badge');
    if (badge) badge.style.display = 'none';

    html(content(), `
      <div class="page-section" style="padding-bottom:0.5rem">
        <div class="section-header" style="margin-bottom:0">
          <h2 style="font-size:1.125rem;font-weight:800;margin:0">🔔 Notifikasi</h2>
          ${notifs.length ? `<button class="btn btn-ghost btn-sm" id="clear-notif-btn">Hapus Semua</button>` : ''}
        </div>
      </div>
      <div class="page-section" style="padding-top:0.5rem" id="notif-list">
        ${notifs.length ? notifs.map(n => `
          <div class="list-item" style="${!n.read ? 'background:var(--color-primary-pale)' : ''}">
            <div class="list-item-icon" style="background:${
              n.type === 'success' ? 'var(--color-success-light)' :
              n.type === 'error' ? 'var(--color-danger-light)' :
              n.type === 'warning' ? 'var(--color-warning-light)' : 'var(--color-info-light)'}">
              ${n.type === 'success' ? '✅' : n.type === 'error' ? '❌' : n.type === 'warning' ? '⚠️' : 'ℹ️'}
            </div>
            <div class="list-item-content">
              <div class="list-item-title">${Utils.esc(n.title)}</div>
              <div class="list-item-subtitle">${Utils.esc(n.message)}</div>
              <div style="font-size:0.7rem;color:var(--color-text-muted);margin-top:0.2rem">${Utils.timeAgo(n.date)}</div>
            </div>
            ${!n.read ? '<div style="width:8px;height:8px;border-radius:50%;background:var(--color-primary);flex-shrink:0"></div>' : ''}
          </div>
        `).join('') : `
          <div class="empty-state">
            <div class="empty-icon">🔔</div>
            <h3 class="empty-title">Belum ada notifikasi</h3>
            <p class="empty-desc">Notifikasi akan muncul di sini saat ada pembaruan</p>
          </div>
        `}
      </div>
    `);

    on('#clear-notif-btn', 'click', async () => {
      const confirmed = await Modal.confirm('Hapus semua notifikasi?', 'Hapus Notifikasi');
      if (!confirmed) return;
      DB.Notifications.clear(user.id);
      notifikasi();
      Toast.success('Notifikasi dihapus');
    });
  });

  /* =========================================================
     ADMIN: KELOLA PENGGUNA
     ========================================================= */
  const adminPengguna = (requireRole('admin'))(() => {
    const renderUsers = (search = '') => {
      let users = DB.Users.getAll();
      if (search) users = users.filter(u => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search));
      const tbody = document.getElementById('users-tbody');
      if (!tbody) return;
      tbody.innerHTML = users.map(u => `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:0.625rem">
              <div style="width:32px;height:32px;border-radius:50%;background:var(--color-primary-gradient);color:white;display:flex;align-items:center;justify-content:center;font-size:0.7rem;font-weight:700;flex-shrink:0">${Utils.initials(u.name)}</div>
              <div>
                <div style="font-weight:600;font-size:0.875rem">${Utils.esc(u.name)}</div>
                <div style="font-size:0.75rem;color:var(--color-text-muted)">${Utils.esc(u.email)}</div>
              </div>
            </div>
          </td>
          <td><span class="badge ${Utils.roleBadgeClass(u.role)}">${Utils.roleLabel(u.role)}</span></td>
          <td style="font-size:0.8125rem">${u.rt || '-'} / ${u.rw || '-'}</td>
          <td><span class="badge" style="${u.active ? 'background:var(--color-success-light);color:var(--color-success-text)' : 'background:var(--color-danger-light);color:var(--color-danger-text)'}">${u.active ? '✅ Aktif' : '❌ Nonaktif'}</span></td>
          <td>
            <div style="display:flex;gap:0.4rem">
              <button class="btn btn-sm btn-secondary" onclick="showChangeRoleModal('${u.id}', '${u.role}', '${Utils.esc(u.name)}')">Peran</button>
              <button class="btn btn-sm ${u.active ? 'btn-danger' : 'btn-primary'}" onclick="toggleUser('${u.id}', ${u.active})">${u.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
            </div>
          </td>
        </tr>
      `).join('');
    };

    html(content(), `
      <div class="page-section" style="padding-bottom:0.5rem">
        <h2 style="font-size:1.125rem;font-weight:800;margin:0">👥 Kelola Pengguna</h2>
      </div>
      <div class="page-section" style="padding-top:0.5rem">
        <div class="search-bar mb-3">
          <span class="search-icon">🔍</span>
          <input type="text" id="user-search" placeholder="Cari pengguna...">
        </div>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Pengguna</th><th>Peran</th><th>RT/RW</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody id="users-tbody"></tbody>
          </table>
        </div>
      </div>
    `);

    setTimeout(() => renderUsers(), 100);

    on('#user-search', 'input', debounce((e) => renderUsers(e.target.value.toLowerCase()), 300));

    window.showChangeRoleModal = (userId, currentRole, userName) => {
      const { overlay, close } = Modal.open(`
        <p style="margin-bottom:1rem;color:var(--color-text-secondary);font-size:0.875rem">Pengguna: <strong>${userName}</strong></p>
        <div class="form-group">
          <label class="form-label">Peran Baru</label>
          <select class="form-control" id="new-role-select">
            ${['warga','pimpinan','admin'].map(r => `<option value="${r}" ${r === currentRole ? 'selected' : ''}>${Utils.roleLabel(r)}</option>`).join('')}
          </select>
        </div>
      `, {
        title: '🔑 Ubah Peran Akun',
        center: true,
        footer: `<button class="btn btn-secondary flex-1" id="role-cancel">Batal</button>
                 <button class="btn btn-primary flex-1" id="role-save">💾 Simpan</button>`
      });
      overlay.querySelector('#role-cancel').onclick = close;
      overlay.querySelector('#role-save').onclick = () => {
        const newRole = overlay.querySelector('#new-role-select').value;
        Auth.changeRole(userId, newRole);
        close(); adminPengguna();
        Toast.success('Peran pengguna berhasil diperbarui!');
      };
    };

    window.toggleUser = async (userId, currentActive) => {
      const confirmed = await Modal.confirm(
        currentActive ? 'Nonaktifkan akun ini? Pengguna tidak bisa login.' : 'Aktifkan kembali akun ini?',
        currentActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'
      );
      if (!confirmed) return;
      Auth.toggleUserActive(userId);
      adminPengguna();
      Toast.success(currentActive ? 'Akun berhasil dinonaktifkan' : 'Akun berhasil diaktifkan');
    };
  });

  /* =========================================================
     ADMIN: KELOLA KATEGORI
     ========================================================= */
  const adminKategori = (requireRole('admin'))(() => {
    const renderCats = () => {
      const cats = DB.Categories.getAll();
      html('cat-list', cats.map(c => `
        <div class="list-item">
          <div class="list-item-icon" style="background:${c.color}22;font-size:1.25rem">${c.icon}</div>
          <div class="list-item-content">
            <div class="list-item-title">${Utils.esc(c.name)}</div>
            <div class="list-item-subtitle">${c.active ? 'Aktif' : 'Tidak Aktif'}</div>
          </div>
          <div style="display:flex;gap:0.4rem">
            <button class="btn btn-sm btn-secondary" onclick="editCat('${c.id}')">✏️</button>
            <button class="btn btn-sm btn-danger" onclick="deleteCat('${c.id}')">🗑️</button>
          </div>
        </div>
      `).join(''));
    };

    html(content(), `
      <div class="page-section" style="padding-bottom:0.5rem">
        <div class="section-header" style="margin-bottom:0">
          <h2 style="font-size:1.125rem;font-weight:800;margin:0">🏷️ Kelola Kategori</h2>
          <button class="btn btn-primary btn-sm" id="add-cat-btn">+ Tambah</button>
        </div>
      </div>
      <div class="page-section">
        <div class="card">
          <div id="cat-list"></div>
        </div>
      </div>
    `);

    renderCats();

    const openCatModal = (id) => {
      const existing = id ? DB.Categories.getById(id) : null;
      const { overlay, close } = Modal.open(`
        <form id="cat-form">
          <div class="form-group"><label class="form-label">Nama Kategori</label><input class="form-control" id="cat-name" value="${Utils.esc(existing?.name || '')}"></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
            <div class="form-group"><label class="form-label">Icon (Emoji)</label><input class="form-control" id="cat-icon" value="${existing?.icon || '📋'}" style="font-size:1.25rem;text-align:center"></div>
            <div class="form-group"><label class="form-label">Warna</label><input class="form-control" id="cat-color" type="color" value="${existing?.color || '#16a34a'}"></div>
          </div>
        </form>
      `, {
        title: existing ? '✏️ Edit Kategori' : '➕ Tambah Kategori',
        center: true,
        footer: `<button class="btn btn-secondary flex-1" id="cc">Batal</button><button class="btn btn-primary flex-1" id="cs">Simpan</button>`
      });
      overlay.querySelector('#cc').onclick = close;
      overlay.querySelector('#cs').onclick = () => {
        const name = overlay.querySelector('#cat-name').value.trim();
        const icon = overlay.querySelector('#cat-icon').value.trim();
        const color = overlay.querySelector('#cat-color').value;
        if (!name) { Toast.error('Nama wajib diisi'); return; }
        if (existing) DB.Categories.update(id, { name, icon, color });
        else DB.Categories.create({ name, icon, color });
        close(); renderCats();
        Toast.success(existing ? 'Kategori diperbarui' : 'Kategori ditambahkan');
      };
    };

    on('#add-cat-btn', 'click', () => openCatModal(null));
    window.editCat = (id) => openCatModal(id);
    window.deleteCat = async (id) => {
      const confirmed = await Modal.confirm('Hapus kategori ini?', 'Hapus Kategori');
      if (!confirmed) return;
      DB.Categories.delete(id);
      renderCats();
      Toast.success('Kategori dihapus');
    };
  });

  /* =========================================================
     ADMIN: REKAP AKTIVITAS
     ========================================================= */
  const adminRekap = (requireRole('admin'))(() => {
    const reports = DB.Reports.getAll();
    const users = DB.Users.getAll();
    const schedules = DB.Schedules.getAll();
    const stats = DB.Reports.countByStatus();
    const cats = DB.Categories.getAll();

    // Category stats
    const catStats = cats.map(c => ({
      ...c,
      count: reports.filter(r => r.categoryId === c.id).length
    })).sort((a, b) => b.count - a.count);

    // Top reporters
    const reporterMap = {};
    reports.forEach(r => { reporterMap[r.reportedBy] = (reporterMap[r.reportedBy] || { name: r.reporterName, count: 0 }); reporterMap[r.reportedBy].count++; });
    const topReporters = Object.values(reporterMap).sort((a, b) => b.count - a.count).slice(0, 5);

    const totalParticipants = schedules.reduce((acc, s) => acc + (s.participants || []).length, 0);

    html(content(), `
      <div class="page-section" style="padding-bottom:0">
        <h2 style="font-size:1.125rem;font-weight:800;margin:0">📊 Rekap Aktivitas</h2>
      </div>

      <div class="page-section">
        <p class="section-title mb-3">🏘️ Ringkasan Umum</p>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-icon stat-icon-blue">👥</div><div class="stat-value">${users.length}</div><div class="stat-label">Total Pengguna</div></div>
          <div class="stat-card"><div class="stat-icon stat-icon-orange">${Icons.get('clipboard')}</div><div class="stat-value">${reports.length}</div><div class="stat-label">Total Laporan</div></div>
          <div class="stat-card"><div class="stat-icon stat-icon-green">${Icons.get('check')}</div><div class="stat-value">${stats.selesai || 0}</div><div class="stat-label">Laporan Selesai</div></div>
          <div class="stat-card"><div class="stat-icon stat-icon-purple">📅</div><div class="stat-value">${schedules.length}</div><div class="stat-label">Total Jadwal</div></div>
        </div>
      </div>

      <div class="page-section" style="padding-top:0">
        <div class="card mb-4">
          <div class="card-header"><h3 style="font-size:0.9375rem;font-weight:700">📊 Status Laporan</h3></div>
          <div class="card-body">
            ${['menunggu','ditinjau','diproses','selesai','ditolak'].map(s => {
              const count = stats[s] || 0;
              const pct = reports.length ? Math.round(count / reports.length * 100) : 0;
              return `
                <div style="margin-bottom:0.875rem">
                  <div style="display:flex;justify-content:space-between;margin-bottom:0.25rem">
                    <span style="font-size:0.8125rem;font-weight:600">${Utils.statusIcon(s)} ${Utils.statusLabel(s)}</span>
                    <span style="font-size:0.8125rem;color:var(--color-text-secondary)">${count} (${pct}%)</span>
                  </div>
                  <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card mb-4">
          <div class="card-header"><h3 style="font-size:0.9375rem;font-weight:700">🏷️ Laporan per Kategori</h3></div>
          <div class="card-body">
            ${catStats.map(c => `
              <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.75rem">
                <span style="font-size:1.25rem">${c.icon}</span>
                <div style="flex:1">
                  <div style="display:flex;justify-content:space-between;margin-bottom:0.2rem">
                    <span style="font-size:0.8125rem;font-weight:600">${Utils.esc(c.name)}</span>
                    <span style="font-size:0.8125rem;color:var(--color-text-secondary)">${Utils.esc(c.count)}</span>
                  </div>
                  <div class="progress-bar"><div class="progress-fill" style="width:${reports.length ? Math.round(c.count / reports.length * 100) : 0}%;background:${c.color}"></div></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card mb-4">
          <div class="card-header"><h3 style="font-size:0.9375rem;font-weight:700">🏆 Pelapor Terbanyak</h3></div>
          <div class="">
            ${topReporters.map((r, i) => `
              <div class="list-item">
                <div style="width:28px;height:28px;border-radius:50%;background:var(--color-primary-gradient);color:white;display:flex;align-items:center;justify-content:center;font-size:0.75rem;font-weight:800">${i + 1}</div>
                <div class="list-item-content"><div class="list-item-title">${Utils.esc(r.name)}</div></div>
                <span class="badge badge-primary">${Utils.esc(r.count)} laporan</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card mb-4">
          <div class="card-header"><h3 style="font-size:0.9375rem;font-weight:700">👥 Peran Pengguna</h3></div>
          <div class="card-body">
            ${['warga','pimpinan','admin'].map(role => {
              const count = users.filter(u => u.role === role).length;
              return `
                <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid var(--color-border)">
                  <span class="badge ${Utils.roleBadgeClass(role)}">${Utils.roleLabel(role)}</span>
                  <span style="font-weight:700">${count} akun</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 style="font-size:0.9375rem;font-weight:700">📅 Gotong Royong</h3></div>
          <div class="card-body">
            <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid var(--color-border)">
              <span style="font-size:0.875rem">Total Jadwal</span><strong>${schedules.length}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid var(--color-border)">
              <span style="font-size:0.875rem">Jadwal Mendatang</span><strong>${schedules.filter(s => s.status === 'upcoming').length}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;padding:0.5rem 0">
              <span style="font-size:0.875rem">Total Partisipasi</span><strong>${totalParticipants} warga</strong>
            </div>
          </div>
        </div>
      </div>
    `);
  });

  /* =========================================================
     ADMIN: KELOLA LAPORAN (moderasi)
     ========================================================= */

  /* =========================================================
     404 NOT FOUND
     ========================================================= */
  const notFound = () => {
    html(content(), `
      <div class="empty-state" style="min-height:70vh">
        <div class="empty-icon">🗺️</div>
        <h3 class="empty-title">Halaman Tidak Ditemukan</h3>
        <p class="empty-desc">Halaman yang Anda cari tidak ada atau telah dipindahkan.</p>
        <button class="btn btn-primary mt-4" onclick="Router.navigate('/beranda')">🏠 Ke Beranda</button>
      </div>
    `);
  };

  return {
    login, beranda, laporan, laporanDetail, buatLaporan,
    jadwal, profil, notifikasi,
    kelolaLaporan,
    adminPengguna, adminKategori, adminRekap,
    notFound,
  };
})();
