/**
 * LaporRT - Toast Notification System
 */

const Toast = (() => {
  let container;

  const init = () => {
    container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
  };

  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const titles = { success: 'Berhasil', error: 'Gagal', warning: 'Perhatian', info: 'Info' };

  const show = (message, type = 'info', title = null, duration = 3500) => {
    if (!container) init();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
      <div class="toast-content">
        <div class="toast-title">${title || titles[type]}</div>
        <div class="toast-msg">${message}</div>
      </div>
      <span class="toast-dismiss">✕</span>
    `;
    container.appendChild(toast);

    const dismiss = () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s';
      setTimeout(() => toast.remove(), 300);
    };

    toast.querySelector('.toast-dismiss').onclick = dismiss;
    setTimeout(dismiss, duration);
    return toast;
  };

  const success = (msg, title) => show(msg, 'success', title);
  const error = (msg, title) => show(msg, 'error', title);
  const warning = (msg, title) => show(msg, 'warning', title);
  const info = (msg, title) => show(msg, 'info', title);

  return { init, show, success, error, warning, info };
})();

/**
 * LaporRT - Modal Manager
 */

const Modal = (() => {
  const open = (content, opts = {}) => {
    const overlay = document.createElement('div');
    overlay.className = `modal-overlay${opts.center ? ' center' : ''}`;
    overlay.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        ${!opts.center ? '<div class="modal-drag-handle"></div>' : ''}
        <div class="modal-header">
          <h2 class="modal-title">${opts.title || ''}</h2>
          <button class="modal-close" aria-label="Tutup">✕</button>
        </div>
        <div class="modal-body">${content}</div>
        ${opts.footer ? `<div class="modal-footer">${opts.footer}</div>` : ''}
      </div>
    `;
    document.body.appendChild(overlay);

    const close = () => {
      overlay.style.opacity = '0';
      overlay.style.transition = 'opacity 0.2s';
      setTimeout(() => overlay.remove(), 200);
      if (opts.onClose) opts.onClose();
    };

    overlay.querySelector('.modal-close').onclick = close;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

    if (opts.onOpen) opts.onOpen(overlay);
    return { overlay, close };
  };

  const confirm = (message, title = 'Konfirmasi') => new Promise((res) => {
    const { overlay, close } = open(`<p style="font-size:0.9375rem;line-height:1.6;color:var(--color-text-secondary)">${message}</p>`, {
      title,
      center: true,
      footer: `<button class="btn btn-secondary flex-1" id="confirm-no">Batal</button>
               <button class="btn btn-danger flex-1" id="confirm-yes">Ya, Lanjutkan</button>`
    });
    overlay.querySelector('#confirm-no').onclick = () => { close(); res(false); };
    overlay.querySelector('#confirm-yes').onclick = () => { close(); res(true); };
  });

  return { open, confirm };
})();
