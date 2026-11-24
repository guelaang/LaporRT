/**
 * LaporRT - Pendaftaran rute & inisialisasi modul tambahan.
 * Dimuat SEBELUM app.js; berjalan pada DOMContentLoaded (listener ini terdaftar lebih dulu daripada App.start).
 */
(() => {
  const guard = (roles, fn) => () => {
    if (!Auth.isLoggedIn()) { Router.navigate('/login'); return; }
    if (!Auth.hasRole(...roles)) { Toast.error('Anda tidak memiliki akses ke halaman ini'); Router.navigate('/beranda'); return; }
    fn();
  };
  document.addEventListener('DOMContentLoaded', () => {
    Audit.install();
    const PIM = ['pimpinan', 'admin'];
    Router.register('/absensi/:id',        guard(PIM, Absensi.page));
    Router.register('/rekap-partisipasi',  guard(PIM, Absensi.rekapPage));
    Router.register('/ekspor',             guard(PIM, Ekspor.page));
    Router.register('/admin/moderasi',     guard(['admin'], Moderasi.page));
    Router.register('/admin/audit',        guard(['admin'], Audit.page));
    setTimeout(Absensi.sendReminders, 2000);
    window.addEventListener('hashchange', Absensi.sendReminders);
  });
})();
