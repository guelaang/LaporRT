/**
 * LaporRT - Autentikasi (Supabase Auth)
 * Password dikelola Supabase (di-hash bcrypt di server) — tidak pernah disimpan di aplikasi.
 * Peran (warga/pimpinan/admin) tersimpan di tabel profiles dan DIPAKSA oleh Row Level Security di database.
 */
const Auth = (() => {
  let currentUser = null;
  const sb = () => window.sb;

  const friendly = (err) => {
    const m = (err && err.message) || '';
    if (/invalid login credentials/i.test(m)) return 'Email atau password salah';
    if (/email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Periksa kotak masuk Anda.';
    if (/already registered|already been registered/i.test(m)) return 'Email sudah terdaftar';
    if (/password should be at least/i.test(m)) return 'Password minimal 6 karakter';
    if (/rate limit|too many/i.test(m)) return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
    if (/failed to fetch|network/i.test(m)) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
    return m || 'Terjadi kesalahan';
  };

  const finishLogin = async (userId) => {
    await DB.hydrate(userId);
    const profile = DB.Users.getById(userId);
    if (!profile) { await sb().auth.signOut(); DB.reset(); return { success: false, error: 'Profil tidak ditemukan. Hubungi admin.' }; }
    if (!profile.active) { await sb().auth.signOut(); DB.reset(); return { success: false, error: 'Akun tidak aktif. Hubungi admin.' }; }
    currentUser = profile;
    DB.startRealtime();
    return { success: true, user: profile };
  };

  const init = async () => {
    if (!window.LAPORRT_CONFIGURED || !sb()) return null;
    try {
      const { data } = await sb().auth.getSession();
      if (data && data.session) { const r = await finishLogin(data.session.user.id); if (!r.success) currentUser = null; }
    } catch (e) { console.warn('[Auth] init gagal', e); currentUser = null; }
    sb().auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT' && currentUser) { currentUser = null; DB.reset(); location.reload(); } });
    return currentUser;
  };

  const login = async (email, password) => {
    try {
      const { data, error } = await sb().auth.signInWithPassword({ email, password });
      if (error) return { success: false, error: friendly(error) };
      return await finishLogin(data.user.id);
    } catch (e) { return { success: false, error: friendly(e) }; }
  };

  const register = async (name, email, password, phone, address, rt, rw) => {
    try {
      const { data, error } = await sb().auth.signUp({ email, password, options: { data: { name, phone, address, rt, rw }, emailRedirectTo: location.origin } });
      if (error) return { success: false, error: friendly(error) };
      if (!data.session) return { success: true, needConfirm: true, message: 'Pendaftaran berhasil. Silakan konfirmasi email Anda lalu masuk.' };
      const r = await finishLogin(data.user.id);
      if (r.success) DB.Notifications.add(r.user.id, 'Selamat Datang! 🎉', `Halo ${name}, akun Anda berhasil dibuat. Silakan mulai melaporkan kerusakan fasilitas di sekitar Anda.`, 'success');
      return r;
    } catch (e) { return { success: false, error: friendly(e) }; }
  };

  const logout = async () => {
    try { await DB.flush(); await sb().auth.signOut(); } catch { /* tetap keluar */ }
    currentUser = null; DB.reset();
  };

  const updateProfile = async (data) => {
    if (!currentUser) return { success: false, error: 'Tidak terautentikasi' };
    const updated = DB.Users.update(currentUser.id, data);
    if (!updated) return { success: false, error: 'Gagal memperbarui profil' };
    currentUser = updated;
    await DB.flush();
    return { success: true, user: updated };
  };

  const changePassword = async (oldPass, newPass) => {
    if (!currentUser) return { success: false, error: 'Tidak terautentikasi' };
    const { error: e1 } = await sb().auth.signInWithPassword({ email: currentUser.email, password: oldPass });
    if (e1) return { success: false, error: 'Password lama salah' };
    const { error } = await sb().auth.updateUser({ password: newPass });
    return error ? { success: false, error: friendly(error) } : { success: true };
  };

  const getUser = () => currentUser;
  const isLoggedIn = () => !!currentUser;
  const hasRole = (...roles) => currentUser && roles.includes(currentUser.role);
  const isAdmin = () => hasRole('admin');
  const isPimpinan = () => hasRole('pimpinan', 'admin');
  const isWarga = () => hasRole('warga');

  const changeRole = (userId, newRole) => {
    if (!isAdmin()) return { success: false, error: 'Tidak ada izin' };
    const updated = DB.Users.update(userId, { role: newRole });
    if (!updated) return { success: false, error: 'User tidak ditemukan' };
    DB.Notifications.add(userId, 'Peran Akun Diperbarui', `Peran akun Anda telah diubah menjadi: ${Utils.roleLabel(newRole)}`, 'info');
    return { success: true, user: updated };
  };

  const toggleUserActive = (userId) => {
    if (!isAdmin()) return { success: false, error: 'Tidak ada izin' };
    const user = DB.Users.getById(userId);
    if (!user) return { success: false, error: 'User tidak ditemukan' };
    return { success: true, user: DB.Users.update(userId, { active: !user.active }) };
  };

  return { init, login, register, logout, getUser, isLoggedIn, hasRole, isAdmin, isPimpinan, isWarga, updateProfile, changePassword, changeRole, toggleUserActive };
})();
