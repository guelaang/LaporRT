/**
 * LaporRT - Database (IndexedDB + LocalStorage)
 * Handles all data persistence using localStorage as primary store
 */

const DB = (() => {
  const KEYS = {
    USERS: 'laporrt_users',
    REPORTS: 'laporrt_reports',
    SCHEDULES: 'laporrt_schedules',
    CATEGORIES: 'laporrt_categories',
    NOTIFICATIONS: 'laporrt_notifications',
    SETTINGS: 'laporrt_settings',
    CURRENT_USER: 'laporrt_current_user',
    PENGUMUMAN: 'laporrt_pengumuman',
  };

  /* ---- helpers ---- */
  const read = (key) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };

  const write = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('[DB] write failed', key, e);
      return false;
    }
  };

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---- SEED DATA ---- */
  const seed = () => {
    // Categories
    if (!read(KEYS.CATEGORIES)) {
      write(KEYS.CATEGORIES, [
        { id: 'cat_1', name: 'Jalan Rusak', icon: '🛣️', color: '#ef4444', active: true },
        { id: 'cat_2', name: 'Lampu Padam', icon: '💡', color: '#f59e0b', active: true },
        { id: 'cat_3', name: 'Saluran Tersumbat', icon: '🌊', color: '#3b82f6', active: true },
        { id: 'cat_4', name: 'Sampah Menumpuk', icon: '🗑️', color: '#8b5cf6', active: true },
        { id: 'cat_5', name: 'Taman Rusak', icon: '🌳', color: '#22c55e', active: true },
        { id: 'cat_6', name: 'Fasilitas Umum', icon: '🏗️', color: '#06b6d4', active: true },
        { id: 'cat_7', name: 'Lainnya', icon: '📋', color: '#6b7280', active: true },
      ]);
    }

    // Default users
    if (!read(KEYS.USERS)) {
      write(KEYS.USERS, [
        {
          id: 'user_admin',
          name: 'Admin Sistem',
          email: 'admin@rt05.id',
          password: 'admin123',
          role: 'admin',
          phone: '081234567890',
          address: 'RT 05 / RW 02',
          rt: 'RT 05',
          rw: 'RW 02',
          avatar: null,
          active: true,
          createdAt: new Date('2024-01-01').toISOString(),
        },
        {
          id: 'user_pimpinan',
          name: 'Bapak Supriyadi',
          email: 'ketua@rt05.id',
          password: 'ketua123',
          role: 'pimpinan',
          phone: '085678901234',
          address: 'Jl. Melati No. 12, RT 05',
          rt: 'RT 05',
          rw: 'RW 02',
          avatar: null,
          active: true,
          jabatan: 'Ketua RT 05',
          createdAt: new Date('2024-01-01').toISOString(),
        },
        {
          id: 'user_warga1',
          name: 'Ani Rahayu',
          email: 'ani@warga.id',
          password: 'warga123',
          role: 'warga',
          phone: '082345678901',
          address: 'Jl. Mawar No. 5, RT 05',
          rt: 'RT 05',
          rw: 'RW 02',
          avatar: null,
          active: true,
          createdAt: new Date('2024-02-15').toISOString(),
        },
        {
          id: 'user_warga2',
          name: 'Budi Santoso',
          email: 'budi@warga.id',
          password: 'warga123',
          role: 'warga',
          phone: '087654321098',
          address: 'Jl. Flamboyan No. 8, RT 05',
          rt: 'RT 05',
          rw: 'RW 02',
          avatar: null,
          active: true,
          createdAt: new Date('2024-03-10').toISOString(),
        },
      ]);
    }

    // Sample reports
    if (!read(KEYS.REPORTS)) {
      const now = new Date();
      write(KEYS.REPORTS, [
        {
          id: 'rep_001',
          title: 'Jalan berlubang di depan Pos Ronda',
          description: 'Jalan aspal mengalami kerusakan cukup parah di depan pos ronda RT 05. Lubang berdiameter sekitar 50cm berpotensi membahayakan pengendara motor, terutama saat malam hari.',
          categoryId: 'cat_1',
          categoryName: 'Jalan Rusak',
          location: 'Jl. Melati, depan Pos Ronda RT 05',
          status: 'diproses',
          urgency: 'tinggi',
          image: null,
          reportedBy: 'user_warga1',
          reporterName: 'Ani Rahayu',
          createdAt: new Date(now - 5 * 24 * 3600000).toISOString(),
          updatedAt: new Date(now - 2 * 24 * 3600000).toISOString(),
          history: [
            { status: 'menunggu', note: 'Laporan dikirim', date: new Date(now - 5 * 24 * 3600000).toISOString(), by: 'user_warga1' },
            { status: 'ditinjau', note: 'Laporan sedang ditinjau oleh pimpinan RT', date: new Date(now - 4 * 24 * 3600000).toISOString(), by: 'user_pimpinan' },
            { status: 'diproses', note: 'Perbaikan jalan dijadwalkan minggu ini', date: new Date(now - 2 * 24 * 3600000).toISOString(), by: 'user_pimpinan' },
          ],
          likes: 12, likedBy: [], comments: [],
        },
        {
          id: 'rep_002',
          title: 'Lampu penerangan jalan mati di Jl. Flamboyan',
          description: 'Sudah 3 hari lampu penerangan jalan di Jl. Flamboyan tidak menyala. Warga merasa tidak aman saat melewati jalan tersebut pada malam hari karena sangat gelap.',
          categoryId: 'cat_2',
          categoryName: 'Lampu Padam',
          location: 'Jl. Flamboyan RT 05 (dekat tikungan)',
          status: 'selesai',
          urgency: 'sedang',
          image: null,
          reportedBy: 'user_warga2',
          reporterName: 'Budi Santoso',
          createdAt: new Date(now - 10 * 24 * 3600000).toISOString(),
          updatedAt: new Date(now - 1 * 24 * 3600000).toISOString(),
          history: [
            { status: 'menunggu', note: 'Laporan dikirim', date: new Date(now - 10 * 24 * 3600000).toISOString(), by: 'user_warga2' },
            { status: 'ditinjau', note: 'Laporan sedang ditinjau', date: new Date(now - 9 * 24 * 3600000).toISOString(), by: 'user_pimpinan' },
            { status: 'diproses', note: 'Koordinasi dengan PLN sudah dilakukan', date: new Date(now - 7 * 24 * 3600000).toISOString(), by: 'user_pimpinan' },
            { status: 'selesai', note: 'Lampu sudah diperbaiki oleh PLN', date: new Date(now - 1 * 24 * 3600000).toISOString(), by: 'user_pimpinan' },
          ],
          likes: 8, likedBy: [], comments: [
            { id: 'cmt_1', userId: 'user_warga1', userName: 'Ani Rahayu', text: 'Alhamdulillah sudah diperbaiki! Terima kasih Pak Ketua 🙏', date: new Date(now - 1 * 24 * 3600000).toISOString() }
          ],
        },
        {
          id: 'rep_003',
          title: 'Saluran air tersumbat menyebabkan banjir kecil',
          description: 'Saluran drainase di ujung gang mengalami penyumbatan akibat sampah. Ketika hujan deras, air meluap ke jalan dan masuk ke halaman warga sekitar.',
          categoryId: 'cat_3',
          categoryName: 'Saluran Tersumbat',
          location: 'Gang Melati No. 3, RT 05',
          status: 'menunggu',
          urgency: 'tinggi',
          image: null,
          reportedBy: 'user_warga1',
          reporterName: 'Ani Rahayu',
          createdAt: new Date(now - 1 * 24 * 3600000).toISOString(),
          updatedAt: new Date(now - 1 * 24 * 3600000).toISOString(),
          history: [{ status: 'menunggu', note: 'Laporan dikirim', date: new Date(now - 1 * 24 * 3600000).toISOString(), by: 'user_warga1' }],
          likes: 5, likedBy: [], comments: [],
        },
        {
          id: 'rep_004',
          title: 'Tumpukan sampah liar di dekat lapangan',
          description: 'Warga membuang sampah sembarangan di area kosong dekat lapangan RT 05. Sudah beberapa minggu tidak diangkut sehingga menimbulkan bau tidak sedap dan menjadi sarang nyamuk.',
          categoryId: 'cat_4',
          categoryName: 'Sampah Menumpuk',
          location: 'Area kosong dekat lapangan RT 05',
          status: 'ditinjau',
          urgency: 'sedang',
          image: null,
          reportedBy: 'user_warga2',
          reporterName: 'Budi Santoso',
          createdAt: new Date(now - 3 * 24 * 3600000).toISOString(),
          updatedAt: new Date(now - 2 * 24 * 3600000).toISOString(),
          history: [
            { status: 'menunggu', note: 'Laporan dikirim', date: new Date(now - 3 * 24 * 3600000).toISOString(), by: 'user_warga2' },
            { status: 'ditinjau', note: 'Laporan sedang dikaji', date: new Date(now - 2 * 24 * 3600000).toISOString(), by: 'user_pimpinan' },
          ],
          likes: 15, likedBy: [], comments: [],
        },
      ]);
    }

    // Sample schedules
    if (!read(KEYS.SCHEDULES)) {
      const now = new Date();
      write(KEYS.SCHEDULES, [
        {
          id: 'sch_001',
          title: 'Kerja Bakti Bersih Lingkungan RT 05',
          description: 'Kegiatan bersih-bersih lingkungan RT 05 meliputi membersihkan selokan, menyapu jalan, dan memotong rumput liar di taman RT. Mohon seluruh warga berpartisipasi.',
          date: new Date(now.getTime() + 7 * 24 * 3600000).toISOString().split('T')[0],
          time: '07:00', endTime: '10:00',
          location: 'Berkumpul di Pos Ronda RT 05',
          pic: 'Bapak Supriyadi (Ketua RT)',
          createdBy: 'user_pimpinan',
          createdAt: new Date(now - 2 * 24 * 3600000).toISOString(),
          participants: [],
          notes: 'Harap membawa peralatan kebersihan sendiri (sapu, cangkul, dll). Konsumsi disediakan.',
          status: 'upcoming',
        },
        {
          id: 'sch_002',
          title: 'Perbaikan Pagar Batas RT',
          description: 'Gotong royong perbaikan pagar pembatas wilayah RT 05 yang sudah mulai rusak. Warga yang bisa membantu dimohon hadir.',
          date: new Date(now.getTime() + 14 * 24 * 3600000).toISOString().split('T')[0],
          time: '08:00', endTime: '12:00',
          location: 'Pagar timur RT 05 (dekat jalan raya)',
          pic: 'Pak Hendra (Wakil Ketua RT)',
          createdBy: 'user_pimpinan',
          createdAt: new Date(now - 1 * 24 * 3600000).toISOString(),
          participants: [],
          notes: 'Material sudah disiapkan. Mohon bantu tenaga.',
          status: 'upcoming',
        },
        {
          id: 'sch_003',
          title: 'Kerja Bakti Penanaman Pohon',
          description: 'Penanaman 20 bibit pohon di sepanjang jalan utama RT 05 dalam rangka penghijauan lingkungan.',
          date: new Date(now - 7 * 24 * 3600000).toISOString().split('T')[0],
          time: '06:30', endTime: '09:00',
          location: 'Jl. Melati RT 05 (sepanjang jalan)',
          pic: 'Ibu Sari (Pokja Lingkungan)',
          createdBy: 'user_pimpinan',
          createdAt: new Date(now - 14 * 24 * 3600000).toISOString(),
          participants: ['user_warga1', 'user_warga2'],
          notes: 'Bibit pohon disediakan oleh Kelurahan.',
          status: 'done',
        },
      ]);
    }

    // Settings
    if (!read(KEYS.SETTINGS)) {
      write(KEYS.SETTINGS, {
        rtName: 'RT 05',
        rwName: 'RW 02',
        kelurahan: 'Kelurahan Sukamaju',
        kecamatan: 'Kecamatan Cilandak',
        kota: 'Jakarta Selatan',
        appName: 'LaporRT',
      });
    }

    // Pengumuman seed
    if (!read(KEYS.PENGUMUMAN)) {
      const now = new Date();
      write(KEYS.PENGUMUMAN, [
        {
          id: 'ann_001',
          title: 'Selamat Datang di LaporRT! 🎉',
          content: 'Halo warga RT 05!\n\nSelamat datang di aplikasi LaporRT — platform pelaporan kerusakan fasilitas umum dan jadwal gotong royong lingkungan RT 05.\n\nMelalui aplikasi ini, Anda dapat:\n• Melaporkan kerusakan fasilitas secara cepat\n• Memantau status penanganan laporan\n• Mendaftar kegiatan gotong royong\n\nMari bersama menjaga lingkungan kita! 💚',
          type: 'info',
          pinned: true,
          createdBy: 'user_pimpinan',
          creatorName: 'Bapak Supriyadi',
          createdAt: new Date(now - 7 * 24 * 3600000).toISOString(),
        },
        {
          id: 'ann_002',
          title: '⚠️ Perhatian: Kerja Bakti Minggu Depan',
          content: 'Diberitahukan kepada seluruh warga RT 05 bahwa akan diadakan KERJA BAKTI BERSIH LINGKUNGAN pada minggu depan.\n\nWaktu: Pukul 07.00 - 10.00 WIB\nTempat: Berkumpul di Pos Ronda RT 05\n\nMohon partisipasi aktif seluruh warga. Demi kebersihan dan kenyamanan bersama.\n\nTerima kasih.',
          type: 'penting',
          pinned: false,
          createdBy: 'user_pimpinan',
          creatorName: 'Bapak Supriyadi',
          createdAt: new Date(now - 2 * 24 * 3600000).toISOString(),
        },
      ]);
    }
  };

  /* ---- USERS ---- */
  const Users = {
    getAll: () => read(KEYS.USERS) || [],
    getById: (id) => (read(KEYS.USERS) || []).find(u => u.id === id),
    getByEmail: (email) => (read(KEYS.USERS) || []).find(u => u.email.toLowerCase() === email.toLowerCase()),
    create: (data) => {
      const users = read(KEYS.USERS) || [];
      const user = { id: 'user_' + uid(), createdAt: new Date().toISOString(), active: true, role: 'warga', ...data };
      users.push(user);
      write(KEYS.USERS, users);
      return user;
    },
    update: (id, data) => {
      const users = read(KEYS.USERS) || [];
      const idx = users.findIndex(u => u.id === id);
      if (idx < 0) return null;
      users[idx] = { ...users[idx], ...data, updatedAt: new Date().toISOString() };
      write(KEYS.USERS, users);
      return users[idx];
    },
    delete: (id) => {
      const users = read(KEYS.USERS) || [];
      write(KEYS.USERS, users.filter(u => u.id !== id));
    },
    count: () => (read(KEYS.USERS) || []).length,
  };

  /* ---- REPORTS ---- */
  const Reports = {
    getAll: (filters = {}) => {
      let list = read(KEYS.REPORTS) || [];
      if (filters.status) list = list.filter(r => r.status === filters.status);
      if (filters.categoryId) list = list.filter(r => r.categoryId === filters.categoryId);
      if (filters.userId) list = list.filter(r => r.reportedBy === filters.userId);
      if (filters.search) {
        const q = filters.search.toLowerCase();
        list = list.filter(r =>
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q)
        );
      }
      return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    getById: (id) => (read(KEYS.REPORTS) || []).find(r => r.id === id),
    create: (data) => {
      const reports = read(KEYS.REPORTS) || [];
      const report = {
        id: 'rep_' + uid(),
        status: 'menunggu',
        likes: 0,
        likedBy: [],
        comments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        history: [{ status: 'menunggu', note: 'Laporan dikirim oleh warga', date: new Date().toISOString(), by: data.reportedBy }],
        ...data
      };
      reports.push(report);
      write(KEYS.REPORTS, reports);
      return report;
    },
    update: (id, data) => {
      const reports = read(KEYS.REPORTS) || [];
      const idx = reports.findIndex(r => r.id === id);
      if (idx < 0) return null;
      reports[idx] = { ...reports[idx], ...data, updatedAt: new Date().toISOString() };
      write(KEYS.REPORTS, reports);
      return reports[idx];
    },
    updateStatus: (id, status, note, byUserId) => {
      const reports = read(KEYS.REPORTS) || [];
      const idx = reports.findIndex(r => r.id === id);
      if (idx < 0) return null;
      const entry = { status, note, date: new Date().toISOString(), by: byUserId };
      reports[idx].status = status;
      reports[idx].updatedAt = new Date().toISOString();
      reports[idx].history = [...(reports[idx].history || []), entry];
      write(KEYS.REPORTS, reports);
      return reports[idx];
    },
    toggleLike: (id, userId) => {
      const reports = read(KEYS.REPORTS) || [];
      const idx = reports.findIndex(r => r.id === id);
      if (idx < 0) return null;
      const likedBy = reports[idx].likedBy || [];
      if (likedBy.includes(userId)) {
        reports[idx].likedBy = likedBy.filter(u => u !== userId);
        reports[idx].likes = Math.max(0, (reports[idx].likes || 0) - 1);
      } else {
        reports[idx].likedBy = [...likedBy, userId];
        reports[idx].likes = (reports[idx].likes || 0) + 1;
      }
      write(KEYS.REPORTS, reports);
      return reports[idx];
    },
    addComment: (id, userId, userName, text) => {
      const reports = read(KEYS.REPORTS) || [];
      const idx = reports.findIndex(r => r.id === id);
      if (idx < 0) return null;
      const comment = { id: uid(), userId, userName, text, date: new Date().toISOString() };
      reports[idx].comments = [...(reports[idx].comments || []), comment];
      write(KEYS.REPORTS, reports);
      return reports[idx];
    },
    delete: (id) => {
      const reports = read(KEYS.REPORTS) || [];
      write(KEYS.REPORTS, reports.filter(r => r.id !== id));
    },
    countByStatus: () => {
      const list = read(KEYS.REPORTS) || [];
      return list.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
    },
  };

  /* ---- SCHEDULES ---- */
  const Schedules = {
    getAll: () => {
      const list = read(KEYS.SCHEDULES) || [];
      const today = new Date();
      return list
        .map(s => ({ ...s, status: new Date(s.date) >= today ? 'upcoming' : 'done' }))
        .sort((a, b) => new Date(a.date) - new Date(b.date));
    },
    getById: (id) => (read(KEYS.SCHEDULES) || []).find(s => s.id === id),
    getUpcoming: () => {
      const today = new Date().toISOString().split('T')[0];
      return (read(KEYS.SCHEDULES) || []).filter(s => s.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    },
    create: (data) => {
      const schedules = read(KEYS.SCHEDULES) || [];
      const schedule = { id: 'sch_' + uid(), createdAt: new Date().toISOString(), participants: [], ...data };
      schedules.push(schedule);
      write(KEYS.SCHEDULES, schedules);
      return schedule;
    },
    update: (id, data) => {
      const schedules = read(KEYS.SCHEDULES) || [];
      const idx = schedules.findIndex(s => s.id === id);
      if (idx < 0) return null;
      schedules[idx] = { ...schedules[idx], ...data };
      write(KEYS.SCHEDULES, schedules);
      return schedules[idx];
    },
    delete: (id) => {
      const schedules = read(KEYS.SCHEDULES) || [];
      write(KEYS.SCHEDULES, schedules.filter(s => s.id !== id));
    },
    joinSchedule: (id, userId) => {
      const schedules = read(KEYS.SCHEDULES) || [];
      const idx = schedules.findIndex(s => s.id === id);
      if (idx < 0) return null;
      const participants = schedules[idx].participants || [];
      if (!participants.includes(userId)) {
        schedules[idx].participants = [...participants, userId];
        write(KEYS.SCHEDULES, schedules);
      }
      return schedules[idx];
    },
    leaveSchedule: (id, userId) => {
      const schedules = read(KEYS.SCHEDULES) || [];
      const idx = schedules.findIndex(s => s.id === id);
      if (idx < 0) return null;
      schedules[idx].participants = (schedules[idx].participants || []).filter(u => u !== userId);
      write(KEYS.SCHEDULES, schedules);
      return schedules[idx];
    },
  };

  /* ---- CATEGORIES ---- */
  const Categories = {
    getAll: () => read(KEYS.CATEGORIES) || [],
    getActive: () => (read(KEYS.CATEGORIES) || []).filter(c => c.active),
    getById: (id) => (read(KEYS.CATEGORIES) || []).find(c => c.id === id),
    create: (data) => {
      const cats = read(KEYS.CATEGORIES) || [];
      const cat = { id: 'cat_' + uid(), active: true, ...data };
      cats.push(cat);
      write(KEYS.CATEGORIES, cats);
      return cat;
    },
    update: (id, data) => {
      const cats = read(KEYS.CATEGORIES) || [];
      const idx = cats.findIndex(c => c.id === id);
      if (idx < 0) return null;
      cats[idx] = { ...cats[idx], ...data };
      write(KEYS.CATEGORIES, cats);
      return cats[idx];
    },
    delete: (id) => {
      const cats = read(KEYS.CATEGORIES) || [];
      write(KEYS.CATEGORIES, cats.filter(c => c.id !== id));
    },
  };

  /* ---- PENGUMUMAN ---- */
  const Pengumuman = {
    getAll: () => (read(KEYS.PENGUMUMAN) || []).sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    }),
    getPinned: () => (read(KEYS.PENGUMUMAN) || []).filter(a => a.pinned),
    getById: (id) => (read(KEYS.PENGUMUMAN) || []).find(a => a.id === id),
    create: (data) => {
      const all = read(KEYS.PENGUMUMAN) || [];
      const ann = { id: 'ann_' + uid(), createdAt: new Date().toISOString(), ...data };
      all.unshift(ann);
      write(KEYS.PENGUMUMAN, all);
      return ann;
    },
    update: (id, data) => {
      const all = read(KEYS.PENGUMUMAN) || [];
      const idx = all.findIndex(a => a.id === id);
      if (idx < 0) return null;
      all[idx] = { ...all[idx], ...data, updatedAt: new Date().toISOString() };
      write(KEYS.PENGUMUMAN, all);
      return all[idx];
    },
    delete: (id) => {
      const all = read(KEYS.PENGUMUMAN) || [];
      write(KEYS.PENGUMUMAN, all.filter(a => a.id !== id));
    },
  };

  /* ---- NOTIFICATIONS ---- */
  const Notifications = {
    getAll: (userId) => {
      const all = read(KEYS.NOTIFICATIONS) || [];
      return all.filter(n => n.userId === userId || n.userId === 'all').sort((a, b) => new Date(b.date) - new Date(a.date));
    },
    getUnread: (userId) => Notifications.getAll(userId).filter(n => !n.read),
    add: (userId, title, message, type = 'info', link = null) => {
      const all = read(KEYS.NOTIFICATIONS) || [];
      all.push({ id: uid(), userId, title, message, type, link, read: false, date: new Date().toISOString() });
      write(KEYS.NOTIFICATIONS, all);
    },
    markRead: (id) => {
      const all = read(KEYS.NOTIFICATIONS) || [];
      const idx = all.findIndex(n => n.id === id);
      if (idx >= 0) { all[idx].read = true; write(KEYS.NOTIFICATIONS, all); }
    },
    markAllRead: (userId) => {
      const all = read(KEYS.NOTIFICATIONS) || [];
      write(KEYS.NOTIFICATIONS, all.map(n =>
        (n.userId === userId || n.userId === 'all') ? { ...n, read: true } : n
      ));
    },
    clear: (userId) => {
      const all = read(KEYS.NOTIFICATIONS) || [];
      write(KEYS.NOTIFICATIONS, all.filter(n => n.userId !== userId && n.userId !== 'all'));
    },
  };

  /* ---- SETTINGS ---- */
  const Settings = {
    get: () => read(KEYS.SETTINGS) || {},
    update: (data) => {
      const s = read(KEYS.SETTINGS) || {};
      write(KEYS.SETTINGS, { ...s, ...data });
    },
  };

  /* ---- AUTH SESSION ---- */
  const Session = {
    get: () => read(KEYS.CURRENT_USER),
    set: (user) => { write(KEYS.CURRENT_USER, user); },
    clear: () => { localStorage.removeItem(KEYS.CURRENT_USER); },
  };

  /* Init */
  seed();

  return { Users, Reports, Schedules, Categories, Pengumuman, Notifications, Settings, Session, uid };
})();
