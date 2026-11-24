/**
 * LaporRT - Auth Module
 * Handles login, register, role management
 */

const Auth = (() => {
  let currentUser = null;

  const init = () => {
    currentUser = DB.Session.get();
    return currentUser;
  };

  const login = (email, password) => {
    const user = DB.Users.getByEmail(email);
    if (!user) return { success: false, error: 'Email tidak terdaftar' };
    if (user.password !== password) return { success: false, error: 'Password salah' };
    if (!user.active) return { success: false, error: 'Akun tidak aktif. Hubungi admin.' };
    // Don't store password in session
    const session = { ...user };
    delete session.password;
    currentUser = session;
    DB.Session.set(session);
    return { success: true, user: session };
  };

  const register = (name, email, password, phone, address, rt, rw) => {
    const existing = DB.Users.getByEmail(email);
    if (existing) return { success: false, error: 'Email sudah terdaftar' };
    const user = DB.Users.create({ name, email, password, phone, address, rt, rw, role: 'warga' });
    const session = { ...user };
    delete session.password;
    currentUser = session;
    DB.Session.set(session);
    DB.Notifications.add(user.id, 'Selamat Datang! 🎉', `Halo ${name}, akun Anda berhasil dibuat. Silakan mulai melaporkan kerusakan fasilitas di sekitar Anda.`, 'success');
    return { success: true, user: session };
  };

  const logout = () => {
    currentUser = null;
    DB.Session.clear();
  };

  const updateProfile = (data) => {
    if (!currentUser) return { success: false, error: 'Tidak terautentikasi' };
    const updated = DB.Users.update(currentUser.id, data);
    if (!updated) return { success: false, error: 'Gagal memperbarui profil' };
    const session = { ...updated };
    delete session.password;
    currentUser = session;
    DB.Session.set(session);
    return { success: true, user: session };
  };

  const changePassword = (oldPass, newPass) => {
    if (!currentUser) return { success: false, error: 'Tidak terautentikasi' };
    const user = DB.Users.getById(currentUser.id);
    if (user.password !== oldPass) return { success: false, error: 'Password lama salah' };
    DB.Users.update(currentUser.id, { password: newPass });
    return { success: true };
  };

  const getUser = () => currentUser;
  const isLoggedIn = () => !!currentUser;
  const hasRole = (...roles) => currentUser && roles.includes(currentUser.role);
  const isAdmin = () => hasRole('admin');
  const isPimpinan = () => hasRole('pimpinan', 'admin');
  const isWarga = () => hasRole('warga');

  // Admin: change user role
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
    const updated = DB.Users.update(userId, { active: !user.active });
    return { success: true, user: updated };
  };

  return { init, login, register, logout, getUser, isLoggedIn, hasRole, isAdmin, isPimpinan, isWarga, updateProfile, changePassword, changeRole, toggleUserActive };
})();
