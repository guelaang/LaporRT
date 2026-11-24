/**
 * LaporRT - Modul Jaringan & Pembaruan PWA
 * - Banner "Anda sedang offline" / "Kembali online"
 * - Banner "Pembaruan tersedia" ketika service worker baru siap
 */
const Network = (() => {
  let bar;
  const ensureBar = () => {
    if (bar) return bar;
    bar = document.createElement('div');
    bar.className = 'net-bar';
    bar.setAttribute('role', 'status');
    document.body.appendChild(bar);
    return bar;
  };
  const show = (text, cls, ms) => {
    const b = ensureBar();
    b.textContent = text; b.className = 'net-bar show ' + cls;
    if (ms) setTimeout(() => b.classList.remove('show'), ms);
  };

  const watchUpdates = async () => {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    const promptUpdate = (worker) => {
      if (document.getElementById('update-banner')) return;
      const el = document.createElement('div');
      el.id = 'update-banner'; el.className = 'update-banner';
      el.innerHTML = '<span>🔄 Pembaruan aplikasi tersedia</span><button class="btn btn-primary btn-sm">Muat Ulang</button>';
      el.querySelector('button').onclick = () => worker.postMessage('SKIP_WAITING');
      document.body.appendChild(el);
    };
    if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) promptUpdate(nw);
      });
    });
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  };

  const init = () => {
    window.addEventListener('offline', () => show('📡 Anda sedang offline — data tersimpan di perangkat', 'off'));
    window.addEventListener('online',  () => show('✅ Kembali online', 'on', 2500));
    if (!navigator.onLine) show('📡 Anda sedang offline — data tersimpan di perangkat', 'off');
    window.addEventListener('load', () => setTimeout(watchUpdates, 1500));
  };
  return { init };
})();
Network.init();
