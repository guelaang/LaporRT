/**
 * LaporRT - Utility Functions
 */

const Utils = (() => {

  /* ---- Date formatting ---- */
  const formatDate = (dateStr, opts = {}) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d)) return '-';
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      ...opts
    });
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d)) return '-';
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) +
      ', ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  const timeAgo = (dateStr) => {
    if (!dateStr) return '';
    const now = new Date();
    const d = new Date(dateStr);
    const diff = now - d;
    if (diff < 60000) return 'Baru saja';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' menit lalu';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' jam lalu';
    if (diff < 604800000) return Math.floor(diff / 86400000) + ' hari lalu';
    return formatDate(dateStr);
  };

  const isUpcoming = (dateStr) => {
    if (!dateStr) return false;
    return new Date(dateStr) >= new Date();
  };

  const daysUntil = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((d - today) / 86400000);
    return diff;
  };

  /* ---- Text helpers ---- */
  const truncate = (str, len = 80) => {
    if (!str) return '';
    return str.length > len ? str.slice(0, len) + '...' : str;
  };

  const initials = (name) => {
    if (!name) return '?';
    return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  };

  /* ---- Status / Role labels ---- */
  const statusLabel = (status) => ({
    menunggu: 'Menunggu',
    ditinjau: 'Ditinjau',
    diproses: 'Diproses',
    selesai: 'Selesai',
    ditolak: 'Ditolak',
  }[status] || status);

  const statusBadgeClass = (status) => ({
    menunggu: 'badge-menunggu',
    ditinjau: 'badge-ditinjau',
    diproses: 'badge-diproses',
    selesai: 'badge-selesai',
    ditolak: 'badge-ditolak',
  }[status] || 'badge-gray');

  const statusIcon = (status) => ({
    menunggu: '⏳',
    ditinjau: '🔍',
    diproses: '🔧',
    selesai: '✅',
    ditolak: '❌',
  }[status] || '•');

  const roleLabel = (role) => ({
    warga: 'Warga',
    pimpinan: 'Pimpinan RT/RW',
    admin: 'Administrator',
  }[role] || role);

  const roleBadgeClass = (role) => ({
    warga: 'badge-warga',
    pimpinan: 'badge-pimpinan',
    admin: 'badge-admin',
  }[role] || 'badge-gray');

  const urgencyLabel = (u) => ({ rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' }[u] || u);
  const urgencyColor = (u) => ({ rendah: '#22c55e', sedang: '#f59e0b', tinggi: '#ef4444' }[u] || '#6b7280');

  /* ---- DOM helpers ---- */
  const el = (selector) => document.querySelector(selector);
  const els = (selector) => document.querySelectorAll(selector);

  const _delegated = new WeakMap();

  const html = (parent, content) => {
    if (typeof parent === 'string') {
      // Smart selector: if no prefix, treat as ID
      if (parent.startsWith('#') || parent.startsWith('.') || parent.includes('[')) {
        parent = document.querySelector(parent);
      } else {
        parent = document.getElementById(parent);
      }
    }
    if (parent) {
      // Buang listener delegasi lama milik halaman sebelumnya supaya tidak menumpuk
      const regs = _delegated.get(parent);
      if (regs) { regs.forEach(r => parent.removeEventListener(r.event, r.fn)); _delegated.delete(parent); }
      parent.innerHTML = content;
    }
  };

  const show = (sel) => { const e = typeof sel === 'string' ? el(sel) : sel; if (e) e.classList.remove('hidden'); };
  const hide = (sel) => { const e = typeof sel === 'string' ? el(sel) : sel; if (e) e.classList.add('hidden'); };
  const toggle = (sel, force) => { const e = typeof sel === 'string' ? el(sel) : sel; if (e) e.classList.toggle('hidden', force !== undefined ? !force : undefined); };

  const on = (sel, event, handler, opts = {}) => {
    const e = typeof sel === 'string' ? el(sel) : sel;
    if (e) e.addEventListener(event, handler, opts);
  };

  const delegate = (parent, childSel, event, handler) => {
    const p = typeof parent === 'string' ? el(parent) : parent;
    if (!p) return;
    const fn = (e) => {
      const target = e.target.closest(childSel);
      if (target && p.contains(target)) handler(e, target);
    };
    p.addEventListener(event, fn);
    if (!_delegated.has(p)) _delegated.set(p, []);
    _delegated.get(p).push({ event, fn });
  };

  /* ---- Validation ---- */
  const validateEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const validatePhone = (p) => /^(\+62|62|0)[0-9]{8,12}$/.test(p.replace(/\s/g, ''));
  const validatePassword = (p) => p.length >= 6;

  /* ---- Image helpers ---- */
  const fileToBase64 = (file) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = (e) => res(e.target.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });

  const resizeImage = (base64, maxW = 800, quality = 0.75) => new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      res(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = base64;
  });

  /* ---- Color from string (for avatars) ---- */
  const stringToColor = (str) => {
    const colors = ['#16a34a', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#14b8a6'];
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  };

  /* ---- Format number ---- */
  const formatNum = (n) => n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);

  /* ---- Debounce ---- */
  const debounce = (fn, delay = 300) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
  };

  /* ---- Render helpers ---- */
  const renderReportCard = (report, onClick) => {
    const catInfo = DB.Categories.getById(report.categoryId) || {};
    const days = daysUntil(report.createdAt);
    const timeStr = timeAgo(report.createdAt);
    const isLiked = report.likedBy && Auth.getUser() && report.likedBy.includes(Auth.getUser().id);

    return `
      <div class="report-card" data-id="${report.id}" role="button" tabindex="0">
        ${report.image
          ? `<div class="report-card-image"><img src="${report.image}" alt="${Utils.esc(report.title)}" loading="lazy"/></div>`
          : `<div class="report-card-no-image">${catInfo.icon || '📋'}<span style="font-size:0.75rem;margin-top:0.25rem;color:var(--color-text-muted)">${Utils.esc(report.categoryName || 'Fasilitas')}</span></div>`
        }
        <div class="report-card-body">
          <div class="report-card-meta">
            <span class="badge ${statusBadgeClass(report.status)}">${statusIcon(report.status)} ${statusLabel(report.status)}</span>
            ${report.urgency === 'tinggi' ? '<span class="badge" style="background:var(--color-danger-light);color:var(--color-danger-text)">🔥 Mendesak</span>' : ''}
            <span class="badge badge-gray">${catInfo.icon || '📋'} ${Utils.esc(report.categoryName || '-')}</span>
          </div>
          <h3 class="report-card-title">${Utils.esc(report.title)}</h3>
          <p class="report-card-desc">${Utils.esc(report.description)}</p>
          <div class="report-card-footer">
            <div class="report-card-author">
              <div class="mini-avatar">${initials(report.reporterName)}</div>
              <span>${truncate(report.reporterName, 20)}</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="report-card-time" style="display:flex;align-items:center;gap:3px">
                <span>❤️</span> ${formatNum(report.likes || 0)}
              </span>
              <span class="report-card-time">🕐 ${timeStr}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  const renderScheduleCard = (schedule, userId) => {
    const d = daysUntil(schedule.date);
    const isJoined = (schedule.participants || []).includes(userId);
    const upcoming = d >= 0;
    const countParticipants = (schedule.participants || []).length;

    let daysLabel = '';
    if (d === 0) daysLabel = '<span class="badge badge-primary">Hari ini! 🎉</span>';
    else if (d === 1) daysLabel = '<span class="badge badge-primary">Besok ⏰</span>';
    else if (d > 1) daysLabel = `<span class="badge badge-primary">${d} hari lagi</span>`;
    else daysLabel = '<span class="badge badge-gray">Sudah selesai</span>';

    return `
      <div class="schedule-card" data-id="${schedule.id}">
        <div class="schedule-card-banner" style="${!upcoming ? 'background:var(--color-border)' : ''}"></div>
        <div class="schedule-card-body">
          <div class="flex items-center justify-between mb-2">
            <h3 class="schedule-card-title">${Utils.esc(schedule.title)}</h3>
            ${daysLabel}
          </div>
          <div class="schedule-info-grid">
            <div class="schedule-info-item">
              <span class="schedule-info-label">📅 Tanggal</span>
              <span class="schedule-info-value">${formatDate(schedule.date)}</span>
            </div>
            <div class="schedule-info-item">
              <span class="schedule-info-label">⏰ Waktu</span>
              <span class="schedule-info-value">${schedule.time}${schedule.endTime ? ' – ' + schedule.endTime : ''}</span>
            </div>
            <div class="schedule-info-item">
              <span class="schedule-info-label">📍 Lokasi</span>
              <span class="schedule-info-value">${truncate(schedule.location, 30)}</span>
            </div>
            <div class="schedule-info-item">
              <span class="schedule-info-label">👥 Peserta</span>
              <span class="schedule-info-value">${countParticipants} warga</span>
            </div>
          </div>
          ${schedule.description ? `<p class="schedule-card-desc">${truncate(schedule.description, 100)}</p>` : ''}
          ${upcoming && userId ? `
            <div class="mt-3">
              <button class="btn btn-sm ${isJoined ? 'btn-secondary' : 'btn-primary'} btn-join-schedule" data-id="${schedule.id}">
                ${isJoined ? '✅ Sudah Daftar' : '+ Daftar Ikut'}
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  };

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  return {
    esc,
    formatDate, formatDateTime, timeAgo, isUpcoming, daysUntil,
    truncate, initials,
    statusLabel, statusBadgeClass, statusIcon,
    roleLabel, roleBadgeClass,
    urgencyLabel, urgencyColor,
    el, els, html, show, hide, toggle, on, delegate,
    validateEmail, validatePhone, validatePassword,
    fileToBase64, resizeImage,
    stringToColor, formatNum, debounce,
    renderReportCard, renderScheduleCard,
  };
})();

/**
 * LaporRT - Progressive Theme Manager
 * Supports: 'auto' (syncs with device OS theme), 'light', and 'dark'
 */
const Theme = (() => {
  const STORAGE_KEY = 'laporrt_theme_mode';

  const getSavedMode = () => localStorage.getItem(STORAGE_KEY) || 'auto';

  const getSystemTheme = () => {
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  };

  const getEffectiveTheme = () => {
    const saved = getSavedMode();
    return saved === 'auto' ? getSystemTheme() : saved;
  };

  const updateUI = (mode) => {
    const effective = getEffectiveTheme();
    // Update navbar button
    const navBtn = document.querySelector('.theme-toggle-btn');
    if (navBtn) {
      const icon = window.Icons ? Icons.get(mode === 'auto' ? 'monitor' : (mode === 'dark' ? 'moon' : 'sun')) : (mode === 'auto' ? '🌓' : (mode === 'dark' ? '🌙' : '☀️'));
      const text = mode === 'auto' ? 'Otomatis (Device)' : (mode === 'dark' ? 'Gelap' : 'Terang');
      navBtn.innerHTML = `<span>${icon}</span><span class="sr-only">Tema: ${text}</span>`;
      navBtn.title = `Tema saat ini: ${text}. Klik untuk beralih mode.`;
    }

    // Update segmented controls across active pages
    document.querySelectorAll('[data-theme-btn]').forEach(btn => {
      const val = btn.getAttribute('data-theme-btn');
      if (val === mode) {
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
      } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-pressed', 'false');
      }
    });
  };

  const apply = (mode = getSavedMode()) => {
    const root = document.documentElement;
    root.setAttribute('data-theme', mode);
    const effective = mode === 'auto' ? getSystemTheme() : mode;
    root.setAttribute('data-effective-theme', effective);

    const meta = document.getElementById('meta-theme-color') || document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', effective === 'dark' ? '#090d16' : '#0d9488');
    }

    updateUI(mode);
  };

  const setMode = (mode, notify = true) => {
    localStorage.setItem(STORAGE_KEY, mode);
    apply(mode);
    if (notify && typeof Toast !== 'undefined' && Toast.info) {
      const labels = {
        auto: '🌓 Tema mengikuti sistem perangkat Anda (Otomatis)',
        light: '☀️ Tema Terang (Light Mode) aktif',
        dark: '🌙 Tema Gelap (Dark Mode) aktif'
      };
      Toast.info(labels[mode] || 'Tema diperbarui');
    }
  };

  const cycle = () => {
    const current = getSavedMode();
    const next = current === 'auto' ? 'light' : current === 'light' ? 'dark' : 'auto';
    setMode(next, true);
  };

  const init = () => {
    apply(getSavedMode());
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (getSavedMode() === 'auto') {
          apply('auto');
        }
      });
    }
  };

  const renderSelectorHTML = () => {
    const current = getSavedMode();
    return `
      <div class="theme-segmented-group" role="group" aria-label="Pilihan Tema">
        <button type="button" class="theme-choice-btn ${current === 'auto' ? 'active' : ''}" data-theme-btn="auto" onclick="Theme.setMode('auto')">
          <span class="theme-choice-icon">🌓</span>
          <span class="theme-choice-text">Otomatis</span>
          <span class="theme-choice-hint">Ikuti Device</span>
        </button>
        <button type="button" class="theme-choice-btn ${current === 'light' ? 'active' : ''}" data-theme-btn="light" onclick="Theme.setMode('light')">
          <span class="theme-choice-icon">☀️</span>
          <span class="theme-choice-text">Terang</span>
          <span class="theme-choice-hint">Light Mode</span>
        </button>
        <button type="button" class="theme-choice-btn ${current === 'dark' ? 'active' : ''}" data-theme-btn="dark" onclick="Theme.setMode('dark')">
          <span class="theme-choice-icon">🌙</span>
          <span class="theme-choice-text">Gelap</span>
          <span class="theme-choice-hint">Dark Mode</span>
        </button>
      </div>
    `;
  };

  return {
    init,
    apply,
    setMode,
    cycle,
    getSavedMode,
    getEffectiveTheme,
    renderSelectorHTML
  };
})();
