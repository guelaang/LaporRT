/**
 * LaporRT - Main App Entry Point
 * Handles app shell, navigation, routing bootstrap
 */

const App = (() => {
  const renderShell = () => {
    const user = Auth.getUser();
    if (!user) return;

    const unreadCount  = DB.Notifications.getUnread(user.id).length;
    const isAdmin      = Auth.isAdmin();
    const isPimpinan   = Auth.isPimpinan();
    const settings     = DB.Settings.get();

    /* ---- Top Navbar ---- */
    document.getElementById('navbar').innerHTML = `
      <div class="navbar-brand">
        <div class="navbar-logo">${Icons.get('logo')}</div>
        <div>
          <div class="navbar-title">${settings.appName || 'LaporRT'}</div>
          <div class="navbar-subtitle">${settings.rtName || 'RT 05'} · ${settings.rwName || 'RW 02'}</div>
        </div>
      </div>
      <div class="navbar-actions">
        <button class="icon-btn theme-toggle-btn" onclick="Theme.cycle()" aria-label="Ganti Mode Tema" title="Ganti Tema (Otomatis/Terang/Gelap)">
          <span>${Icons.get('monitor')}</span>
        </button>
        <button class="icon-btn" onclick="Router.navigate('/pengumuman')" aria-label="Pengumuman" title="Pengumuman">${Icons.get('megaphone')}</button>
        <button class="icon-btn" onclick="Router.navigate('/notifikasi')" aria-label="Notifikasi" title="Notifikasi" style="position:relative">
          ${Icons.get('bell')}
          <span class="badge-dot notif-badge" style="display:${unreadCount > 0 ? 'block' : 'none'}"></span>
        </button>
        <div class="avatar-btn" onclick="Router.navigate('/profil')" aria-label="Profil" title="Profil saya">
          <div class="avatar-initials">${Utils.initials(user.name)}</div>
        </div>
      </div>
    `;

    /* ---- Bottom Navigation (mobile) ---- */
    document.getElementById('bottom-nav').innerHTML = `
      <div class="bottom-nav-items">
        <div class="nav-item" data-route="beranda" onclick="Router.navigate('/beranda')">
          <div class="nav-icon">${Icons.get('home')}</div>
          <span class="nav-label">Beranda</span>
        </div>
        <div class="nav-item" data-route="laporan" onclick="Router.navigate('/laporan')">
          <div class="nav-icon">${Icons.get('newspaper')}</div>
          <span class="nav-label">Laporan</span>
        </div>
        <div class="nav-fab-wrap">
          <div class="nav-fab" onclick="Router.navigate('/buat-laporan')" title="Buat Laporan" role="button" tabindex="0" aria-label="Buat laporan">${Icons.get('plus')}</div>
        </div>
        <div class="nav-item" data-route="jadwal" onclick="Router.navigate('/jadwal')">
          <div class="nav-icon">${Icons.get('calendar')}</div>
          <span class="nav-label">Jadwal</span>
        </div>
        ${isPimpinan
          ? `<div class="nav-item" data-route="kelola-laporan" onclick="Router.navigate('/kelola-laporan')">
               <div class="nav-icon">${Icons.get('shield')}</div>
               <span class="nav-label">Kelola</span>
             </div>`
          : `<div class="nav-item" data-route="profil" onclick="Router.navigate('/profil')">
               <div class="nav-icon">${Icons.get('user')}</div>
               <span class="nav-label">Profil</span>
             </div>`
        }
      </div>
    `;

    /* ---- Desktop Sidebar ---- */
    document.getElementById('desktop-sidebar').innerHTML = `
      <div class="sidebar-section-label">Menu Utama</div>
      ${_sidebarItem(Icons.get('home'), 'Beranda',           'beranda')}
      ${_sidebarItem(Icons.get('newspaper'), 'Lini Masa Laporan', 'laporan')}
      ${_sidebarItem(Icons.get('megaphone'), 'Buat Laporan',      'buat-laporan')}
      ${_sidebarItem(Icons.get('calendar'), 'Gotong Royong',     'jadwal')}
      ${_sidebarItem(Icons.get('clipboard'), 'Laporan Saya',      'laporan-saya')}
      ${_sidebarItem(Icons.get('megaphone'), 'Pengumuman',        'pengumuman')}
      ${_sidebarItem(Icons.get('bell'), 'Notifikasi',        'notifikasi')}
      ${_sidebarItem(Icons.get('user'), 'Profil Saya',       'profil')}

      ${isPimpinan ? `
        <div class="sidebar-divider"></div>
        <div class="sidebar-section-label">Panel Pimpinan</div>
        ${_sidebarItem(Icons.get('shield'), 'Kelola Laporan',    'kelola-laporan')}
        ${_sidebarItem(Icons.get('calendar'), 'Kelola Jadwal',      'jadwal')}
        ${_sidebarItem(Icons.get('users'), 'Rekap Partisipasi',  'rekap-partisipasi')}
        ${_sidebarItem(Icons.get('upload'), 'Ekspor & Rekap',     'ekspor')}
      ` : ''}

      ${isAdmin ? `
        <div class="sidebar-divider"></div>
        <div class="sidebar-section-label">Panel Admin</div>
        ${_sidebarItem(Icons.get('users'), 'Kelola Pengguna',  'admin/pengguna')}
        ${_sidebarItem(Icons.get('tag'), 'Kelola Kategori',  'admin/kategori')}
        ${_sidebarItem(Icons.get('chart'), 'Rekap Aktivitas',  'admin/rekap')}
        ${_sidebarItem(Icons.get('settings'), 'Pengaturan',       'admin/settings')}
        ${_sidebarItem(Icons.get('printer'), 'Cetak Laporan',    'admin/cetak')}
        ${_sidebarItem(Icons.get('flag'), 'Moderasi',         'admin/moderasi')}
        ${_sidebarItem(Icons.get('receipt'), 'Jejak Audit',      'admin/audit')}
      ` : ''}
    `;
  };

  const _sidebarItem = (icon, label, route) => `
    <div class="sidebar-nav-item" data-route="${route}" onclick="Router.navigate('/${route}')">
      <span class="nav-icon">${icon}</span>
      <span>${label}</span>
    </div>
  `;

  const registerRoutes = () => {
    /* ---- Core pages (defined in router.js > Pages) ---- */
    Router.register('/beranda',         Pages.beranda);
    Router.register('/laporan',         Pages.laporan);
    Router.register('/laporan/:id',     Pages.laporanDetail);
    Router.register('/buat-laporan',    Pages.buatLaporan);
    Router.register('/jadwal',          Pages.jadwal);
    Router.register('/profil',          Pages.profil);
    Router.register('/notifikasi',      Pages.notifikasi);
    Router.register('/kelola-laporan',  Pages.kelolaLaporan);
    Router.register('/admin/pengguna',  Pages.adminPengguna);
    Router.register('/admin/kategori',  Pages.adminKategori);
    Router.register('/admin/rekap',     Pages.adminRekap);
    Router.register('/login',           Pages.login);

    /* ---- Extra pages (defined in pages-extra.js > PagesExtra) ---- */
    Router.register('/pengumuman',      PagesExtra.pengumuman);
    Router.register('/laporan-saya',    PagesExtra.laporanSaya);
    Router.register('/admin/settings',  PagesExtra.adminSettings);
    Router.register('/admin/cetak',     () => {
      PagesExtra.cetakLaporan();
      Router.navigate('/admin/rekap');   // go back after print
    });

    /* ---- 404 ---- */
    Router.register('/404', Pages.notFound);
  };

  const init = () => {
    if (!Auth.isLoggedIn()) return;
    renderShell();
  };

  const showConfigError = () => {
    const splash = document.getElementById('boot-splash'); if (splash) splash.remove();
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('auth-screen').innerHTML = `
      <div class="config-error">
        <div class="config-error-icon">⚙️</div>
        <h1>Supabase belum dikonfigurasi</h1>
        <p>Aplikasi belum tahu alamat database. Isi <code>SUPABASE_URL</code> dan <code>SUPABASE_ANON_KEY</code>
        (lihat <code>docs/PANDUAN_SUPABASE_VERCEL.md</code>), lalu muat ulang halaman.</p>
        <ul>
          <li><b>Lokal:</b> salin <code>.env.example</code> menjadi <code>.env</code>, isi nilainya, jalankan <code>npm run dev</code></li>
          <li><b>Vercel:</b> Project → Settings → Environment Variables, lalu Redeploy</li>
        </ul>
      </div>`;
  };

  /* Data berubah dari perangkat lain (Supabase Realtime) -> segarkan tampilan dengan aman */
  const bindRealtime = () => {
    window.addEventListener('laporrt:data', () => {
      if (!Auth.isLoggedIn()) return;
      renderShell();
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement || {}).tagName);
      const route = (Router.getCurrent() || '');
      const isForm = /^\/?(buat-laporan|login|absensi)/.test(route);
      if (typing || isForm || document.querySelector('.modal-overlay')) return;
      Router.resolve(location.hash || '#/beranda');
    });
  };

  const start = async () => {
    Theme.init();
    Toast.init();
    if (!window.LAPORRT_CONFIGURED) { showConfigError(); return; }
    await Auth.init();
    registerRoutes();
    bindRealtime();
    const splash = document.getElementById('boot-splash'); if (splash) splash.remove();

    if (!Auth.isLoggedIn()) {
      document.getElementById('app-shell').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      Pages.login();
    } else {
      document.getElementById('auth-screen').classList.add('hidden');
      document.getElementById('app-shell').classList.remove('hidden');
      init();
      Router.init();
    }

    /* PWA Service Worker */
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
          .then(r  => console.log('[PWA] SW registered:', r.scope))
          .catch(e => console.warn('[PWA] SW failed:', e));
      });
    }

    /* PWA install prompt */
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      _showInstallBanner(deferredPrompt);
    });
  };

  const _showInstallBanner = (prompt) => {
    if (localStorage.getItem('pwa_install_dismissed')) return;
    setTimeout(() => {
      if (document.getElementById('install-banner')) return;
      const banner = document.createElement('div');
      banner.className = 'install-banner';
      banner.id = 'install-banner';
      banner.innerHTML = `
        <div class="install-banner-icon">🏘️</div>
        <div class="install-banner-text">
          <div class="install-banner-title">Pasang LaporRT</div>
          <div class="install-banner-desc">Akses lebih cepat tanpa buka browser</div>
        </div>
        <div style="display:flex;gap:0.4rem">
          <button class="btn btn-primary btn-sm" id="pwa-install-btn">Pasang</button>
          <button class="btn btn-ghost btn-sm" id="pwa-dismiss-btn">✕</button>
        </div>
      `;
      document.body.appendChild(banner);

      document.getElementById('pwa-install-btn').onclick = () => {
        prompt.prompt();
        prompt.userChoice.then(() => banner.remove());
      };
      document.getElementById('pwa-dismiss-btn').onclick = () => {
        banner.remove();
        localStorage.setItem('pwa_install_dismissed', '1');
      };
    }, 4000);
  };

  return { start, init, renderShell };
})();

/* =====================================================
   BOOT
   ===================================================== */
document.addEventListener('DOMContentLoaded', App.start);
