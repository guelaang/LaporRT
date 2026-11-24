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
        <div class="navbar-logo">🏘️</div>
        <div>
          <div class="navbar-title">${settings.appName || 'LaporRT'}</div>
          <div class="navbar-subtitle">${settings.rtName || 'RT 05'} · ${settings.rwName || 'RW 02'}</div>
        </div>
      </div>
      <div class="navbar-actions">
        <button class="icon-btn theme-toggle-btn" onclick="Theme.cycle()" aria-label="Ganti Mode Tema" title="Ganti Tema (Otomatis/Terang/Gelap)">
          <span>🌓</span>
        </button>
        <button class="icon-btn" onclick="Router.navigate('/pengumuman')" aria-label="Pengumuman" title="Pengumuman">📢</button>
        <button class="icon-btn" onclick="Router.navigate('/notifikasi')" aria-label="Notifikasi" title="Notifikasi" style="position:relative">
          🔔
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
          <div class="nav-icon">🏠</div>
          <span class="nav-label">Beranda</span>
        </div>
        <div class="nav-item" data-route="laporan" onclick="Router.navigate('/laporan')">
          <div class="nav-icon">📰</div>
          <span class="nav-label">Laporan</span>
        </div>
        <div class="nav-fab-wrap">
          <div class="nav-fab" onclick="Router.navigate('/buat-laporan')" title="Buat Laporan" role="button" tabindex="0">➕</div>
        </div>
        <div class="nav-item" data-route="jadwal" onclick="Router.navigate('/jadwal')">
          <div class="nav-icon">📅</div>
          <span class="nav-label">Jadwal</span>
        </div>
        ${isPimpinan
          ? `<div class="nav-item" data-route="kelola-laporan" onclick="Router.navigate('/kelola-laporan')">
               <div class="nav-icon">🛡️</div>
               <span class="nav-label">Kelola</span>
             </div>`
          : `<div class="nav-item" data-route="profil" onclick="Router.navigate('/profil')">
               <div class="nav-icon">👤</div>
               <span class="nav-label">Profil</span>
             </div>`
        }
      </div>
    `;

    /* ---- Desktop Sidebar ---- */
    document.getElementById('desktop-sidebar').innerHTML = `
      <div class="sidebar-section-label">Menu Utama</div>
      ${_sidebarItem('🏠', 'Beranda',           'beranda')}
      ${_sidebarItem('📰', 'Lini Masa Laporan', 'laporan')}
      ${_sidebarItem('📢', 'Buat Laporan',      'buat-laporan')}
      ${_sidebarItem('📅', 'Gotong Royong',     'jadwal')}
      ${_sidebarItem('📋', 'Laporan Saya',      'laporan-saya')}
      ${_sidebarItem('📢', 'Pengumuman',        'pengumuman')}
      ${_sidebarItem('🔔', 'Notifikasi',        'notifikasi')}
      ${_sidebarItem('👤', 'Profil Saya',       'profil')}

      ${isPimpinan ? `
        <div class="sidebar-divider"></div>
        <div class="sidebar-section-label">Panel Pimpinan</div>
        ${_sidebarItem('🛡️', 'Kelola Laporan',    'kelola-laporan')}
        ${_sidebarItem('📅', 'Kelola Jadwal',      'jadwal')}
      ` : ''}

      ${isAdmin ? `
        <div class="sidebar-divider"></div>
        <div class="sidebar-section-label">Panel Admin</div>
        ${_sidebarItem('👥', 'Kelola Pengguna',  'admin/pengguna')}
        ${_sidebarItem('🏷️', 'Kelola Kategori',  'admin/kategori')}
        ${_sidebarItem('📊', 'Rekap Aktivitas',  'admin/rekap')}
        ${_sidebarItem('⚙️', 'Pengaturan',       'admin/settings')}
        ${_sidebarItem('🖨️', 'Cetak Laporan',    'admin/cetak')}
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

  const start = () => {
    Theme.init();
    Auth.init();
    Toast.init();
    registerRoutes();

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
