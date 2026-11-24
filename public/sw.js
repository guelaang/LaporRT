/**
 * LaporRT - Service Worker v3
 * - Aset statis    : cache-first (cepat + bisa dibuka offline)
 * - Halaman (HTML) : network-first, fallback ke cache / offline.html
 * - Supabase (API, Auth, Realtime, foto) : TIDAK disentuh service worker (selalu langsung ke jaringan)
 * - /js/config.js  : selalu network-first (agar perubahan environment variable langsung berlaku)
 * Naikkan CACHE_VERSION setiap kali ada perubahan file agar pengguna menerima pembaruan.
 */
const CACHE_VERSION = 'v3.0.0';
const STATIC_CACHE = 'laporrt-static-' + CACHE_VERSION;

const STATIC_ASSETS = [
  '/', '/index.html', '/offline.html', '/manifest.json',
  '/css/style.css', '/css/extra.css', '/css/modules.css', '/css/modern.css',
  '/fonts/plus-jakarta-sans-latin-wght-normal.woff2', '/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2',
  '/js/vendor/supabase.js', '/js/supabase-client.js',
  '/js/db.js', '/js/utils.js', '/js/auth.js', '/js/ui.js', '/js/router.js', '/js/pages-extra.js', '/js/app.js',
  '/js/modules/icons.js', '/js/modules/network.js', '/js/modules/audit.js', '/js/modules/lokasi.js',
  '/js/modules/duplikat.js', '/js/modules/moderasi.js', '/js/modules/absensi.js', '/js/modules/ekspor.js',
  '/js/modules/register-routes.js',
  '/icons/icon-192x192.png', '/icons/icon-512x512.png', '/icons/icon-72x72.png',
  '/icons/icon-maskable-192x192.png', '/icons/icon-maskable-512x512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((c) => c.addAll(STATIC_ASSETS)).catch((e) => console.warn('[SW] precache sebagian gagal', e)));
});

self.addEventListener('message', (event) => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Data & autentikasi Supabase: jangan pernah di-cache oleh service worker
  if (url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.in')) return;
  // Gambar peta (OpenStreetMap): biarkan browser yang menangani
  if (url.origin !== self.location.origin) return;

  // Konfigurasi: network-first
  if (url.pathname === '/js/config.js') {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // Navigasi halaman: network-first
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(STATIC_CACHE).then((c) => c.put('/index.html', copy)); return res; })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/offline.html')))
    );
    return;
  }

  // Aset statis: cache-first
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res && res.status === 200) { const copy = res.clone(); caches.open(STATIC_CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match('/offline.html')))
  );
});

/* Push notification (butuh server pengirim + VAPID; handler ini sudah siap) */
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || 'LaporRT', {
    body: data.body || 'Ada pembaruan baru', icon: '/icons/icon-192x192.png', badge: '/icons/icon-72x72.png', vibrate: [100, 50, 100], data: { url: data.url || '/' }
  }));
});
self.addEventListener('notificationclick', (event) => { event.notification.close(); event.waitUntil(clients.openWindow(event.notification.data.url || '/')); });
