/**
 * LaporRT - Lapisan Data (Supabase)
 *
 * Seluruh halaman memanggil API sinkron yang sama seperti versi localStorage (DB.Reports.getAll(), dst).
 * Cara kerjanya "cache + write-through":
 *   - Saat login, semua data dimuat dari Supabase ke memori (DB.hydrate)  -> pembacaan instan & sinkron
 *   - Setiap perubahan langsung tampil (optimistic), lalu dikirim ke Supabase lewat antrean berurutan
 *   - Supabase Realtime memberi tahu perubahan dari perangkat lain -> data dimuat ulang otomatis
 * Gagal menyimpan? Pengguna diberi tahu & data dimuat ulang dari server agar tetap konsisten.
 */
const DB = (() => {
  const sb = () => window.sb;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const iso = () => new Date().toISOString();
  const isDataUrl = (v) => typeof v === 'string' && v.startsWith('data:');
  const BUCKET = 'report-photos';

  /* ---------- pemetaan kolom (camelCase aplikasi <-> snake_case database) ---------- */
  const MAP = {
    reports: { title: 'title', description: 'description', categoryId: 'category_id', categoryName: 'category_name', location: 'location', lat: 'lat', lng: 'lng', urgency: 'urgency', status: 'status', image: 'image_url', proofImage: 'proof_image_url', proofBy: 'proof_by', proofAt: 'proof_at', invalid: 'invalid', invalidReason: 'invalid_reason', reportedBy: 'reported_by', reporterName: 'reporter_name', createdAt: 'created_at', updatedAt: 'updated_at' },
    schedules: { title: 'title', description: 'description', date: 'date', time: 'time', endTime: 'end_time', location: 'location', pic: 'pic', notes: 'notes', quota: 'quota', createdBy: 'created_by', createdAt: 'created_at' },
    categories: { name: 'name', icon: 'icon', color: 'color', active: 'active' },
    announcements: { title: 'title', content: 'content', type: 'type', pinned: 'pinned', createdBy: 'created_by', creatorName: 'creator_name', createdAt: 'created_at', updatedAt: 'updated_at' },
    profiles: { name: 'name', phone: 'phone', address: 'address', rt: 'rt', rw: 'rw', avatar: 'avatar', role: 'role', active: 'active' },
    settings: { rtName: 'rt_name', rwName: 'rw_name', kelurahan: 'kelurahan', kecamatan: 'kecamatan', kota: 'kota', appName: 'app_name' },
  };
  const toRow = (map, obj) => { const o = {}; for (const [k, col] of Object.entries(map)) if (k in obj && obj[k] !== undefined) o[col] = obj[k]; return o; };
  const fromRow = (map, row) => { const o = {}; for (const [k, col] of Object.entries(map)) o[k] = row[col] ?? null; return o; };

  /* ---------- cache memori ---------- */
  const blank = () => ({ users: [], categories: [], reports: [], schedules: [], announcements: [], notifications: [], settings: {}, audit: [], flags: [] });
  let cache = blank();
  let me = null;      // uid pengguna login
  let myRole = null;

  /* ---------- antrean tulis berurutan ---------- */
  let chain = Promise.resolve(), pending = 0, idleWaiters = [];
  const flush = () => (pending === 0 ? Promise.resolve() : new Promise(r => idleWaiters.push(r)));
  const remote = (table, fn) => {
    pending++;
    chain = chain.then(fn).catch(err => {
      console.error('[DB] gagal menyimpan ke Supabase:', table, (err && (err.message || err.code)) || JSON.stringify(err));
      const msg = (err && (err.message || err.error_description)) || 'kesalahan tidak diketahui';
      if (window.Toast) Toast.error('Gagal menyimpan ke server: ' + msg);
      return refresh([table]);       // kembalikan ke kondisi server
    }).finally(() => { pending--; if (!pending) { idleWaiters.splice(0).forEach(r => r()); } });
  };
  const must = (res, what) => { if (res && res.error) { const e = res.error; e.message = `${what}: ${e.message}`; throw e; } return res; };
  const ignoreDup = (res) => { if (res.error && res.error.code !== '23505') throw res.error; };
  window.addEventListener('beforeunload', (e) => { if (pending > 0) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- penyimpanan foto ---------- */
  const uploadDataUrl = async (dataUrl, path) => {
    const blob = await (await fetch(dataUrl)).blob();
    const up = await sb().storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: blob.type || 'image/jpeg', cacheControl: '31536000' });
    must(up, 'unggah foto');
    return sb().storage.from(BUCKET).getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
  };

  /* ---------- memuat data ---------- */
  const q = async (table, build) => { const res = await (build ? build(sb().from(table).select('*')) : sb().from(table).select('*')).limit(5000); must(res, 'memuat ' + table); return res.data || []; };

  const loaders = {
    async users() {
      const pub = await q('public_profiles');
      const full = await q('profiles');   // RLS: warga hanya melihat dirinya, pimpinan/admin melihat semua
      const base = pub.map(p => ({ id: p.id, name: p.name, role: p.role, rt: p.rt, rw: p.rw, active: p.active, createdAt: p.created_at, email: '', phone: '', address: '', avatar: null }));
      full.forEach(f => {
        const o = { id: f.id, ...fromRow(MAP.profiles, f), email: f.email, createdAt: f.created_at };
        const i = base.findIndex(b => b.id === f.id);
        i >= 0 ? (base[i] = { ...base[i], ...o }) : base.push(o);
      });
      cache.users = base;
      const mine = base.find(u => u.id === me); myRole = mine ? mine.role : null;
    },
    async categories() { cache.categories = (await q('categories', s => s.order('created_at'))).map(r => ({ id: r.id, ...fromRow(MAP.categories, r) })); },
    async reports() {
      const [reps, likes, cmts, hist] = await Promise.all([q('reports'), q('report_likes'), q('report_comments', s => s.order('created_at')), q('report_history', s => s.order('created_at'))]);
      const by = (arr) => arr.reduce((m, x) => ((m[x.report_id] = m[x.report_id] || []).push(x), m), {});
      const L = by(likes), C = by(cmts), H = by(hist);
      cache.reports = reps.map(r => {
        const likedBy = (L[r.id] || []).map(l => l.user_id);
        return { id: r.id, ...fromRow(MAP.reports, r), likedBy, likes: likedBy.length,
          comments: (C[r.id] || []).map(c => ({ id: c.id, userId: c.user_id, userName: c.user_name, text: c.text, date: c.created_at })),
          history: (H[r.id] || []).map(h => ({ status: h.status, note: h.note, date: h.created_at, by: h.by_user })) };
      });
    },
    async schedules() {
      const [sch, parts] = await Promise.all([q('schedules'), q('schedule_participants', s => s.order('joined_at'))]);
      const P = parts.reduce((m, x) => ((m[x.schedule_id] = m[x.schedule_id] || []).push(x), m), {});
      cache.schedules = sch.map(s => ({ id: s.id, ...fromRow(MAP.schedules, s), quota: s.quota || 0,
        participants: (P[s.id] || []).map(p => p.user_id),
        attendance: (P[s.id] || []).reduce((m, p) => (p.attendance && (m[p.user_id] = p.attendance), m), {}) }));
    },
    async announcements() { cache.announcements = (await q('announcements')).map(r => ({ id: r.id, ...fromRow(MAP.announcements, r) })); },
    async notifications() { cache.notifications = (await q('notifications')).map(n => ({ id: n.id, userId: n.user_id || 'all', title: n.title, message: n.message, type: n.type, link: n.link, read: n.read, date: n.created_at })); },
    async settings() { const rows = await q('settings'); cache.settings = rows[0] ? fromRow(MAP.settings, rows[0]) : {}; },
    async audit() { cache.audit = myRole === 'admin' ? (await q('audit_log', s => s.order('created_at', { ascending: false }))).map(a => ({ id: a.id, date: a.created_at, userId: a.user_id, userName: a.user_name, role: a.role, action: a.action, detail: a.detail })) : []; },
    async flags() { cache.flags = myRole === 'admin' ? (await q('content_flags', s => s.order('created_at', { ascending: false }))).map(f => ({ id: f.id, reportId: f.report_id, reportTitle: f.report_title, by: f.reported_by, byName: f.by_name, reason: f.reason, status: f.status, date: f.created_at, handledAt: f.handled_at, handledBy: f.handled_by })) : []; },
  };
  const TABLE_TO_LOADER = { profiles: 'users', categories: 'categories', reports: 'reports', report_likes: 'reports', report_comments: 'reports', report_history: 'reports', schedules: 'schedules', schedule_participants: 'schedules', announcements: 'announcements', notifications: 'notifications', settings: 'settings', audit_log: 'audit', content_flags: 'flags' };

  const refresh = async (tables) => {
    const names = [...new Set(tables.map(t => TABLE_TO_LOADER[t]).filter(Boolean))];
    if (names.includes('users')) await loaders.users();          // peran harus dikenal lebih dulu
    await Promise.all(names.filter(n => n !== 'users').map(n => loaders[n]()));
  };

  const hydrate = async (userId) => {
    me = userId;
    await loaders.users();
    await Promise.all(['categories', 'reports', 'schedules', 'announcements', 'notifications', 'settings', 'audit', 'flags'].map(n => loaders[n]()));
  };

  /* ---------- realtime ---------- */
  let channel = null, dirty = new Set(), timer = null;
  const scheduleRefresh = (table) => {
    dirty.add(table); clearTimeout(timer);
    timer = setTimeout(async () => {
      await flush();                                   // jangan menimpa perubahan lokal yang belum terkirim
      const t = [...dirty]; dirty = new Set();
      try { await refresh(t); window.dispatchEvent(new CustomEvent('laporrt:data', { detail: t })); } catch (e) { console.warn('[DB] refresh gagal', e); }
    }, 500);
  };
  const startRealtime = () => {
    stopRealtime();
    channel = sb().channel('laporrt-live');
    Object.keys(TABLE_TO_LOADER).forEach(t => channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => scheduleRefresh(t)));
    channel.subscribe();
  };
  const stopRealtime = () => { if (channel) { sb().removeChannel(channel); channel = null; } };
  const reset = () => { stopRealtime(); cache = blank(); me = null; myRole = null; };

  /* =====================================================
     API (bentuk sama seperti versi localStorage)
     ===================================================== */
  const Users = {
    getAll: () => cache.users,
    getById: (id) => cache.users.find(u => u.id === id),
    getByEmail: (email) => cache.users.find(u => (u.email || '').toLowerCase() === String(email).toLowerCase()),
    create: () => { throw new Error('Pendaftaran akun dilakukan lewat Auth.register (Supabase Auth)'); },
    update: (id, data) => {
      const u = cache.users.find(x => x.id === id); if (!u) return null;
      Object.assign(u, data, { updatedAt: iso() });
      const row = toRow(MAP.profiles, data);
      if (Object.keys(row).length) remote('profiles', async () => {
        const res = must(await sb().from('profiles').update(row).eq('id', id).select(), 'ubah profil');
        // Server adalah sumber kebenaran: role/active bisa dikembalikan oleh trigger bila tidak berhak
        if (res.data && res.data[0]) Object.assign(u, fromRow(MAP.profiles, res.data[0]), { email: res.data[0].email || u.email });
        else await refresh(['profiles']);
      });
      return u;
    },
    delete: (id) => { cache.users = cache.users.filter(u => u.id !== id); remote('profiles', async () => must(await sb().from('profiles').delete().eq('id', id), 'hapus profil')); },
    count: () => cache.users.length,
  };

  const Reports = {
    getAll: (filters = {}) => {
      let list = [...cache.reports];
      if (filters.status) list = list.filter(r => r.status === filters.status);
      if (filters.categoryId) list = list.filter(r => r.categoryId === filters.categoryId);
      if (filters.userId) list = list.filter(r => r.reportedBy === filters.userId);
      if (filters.search) { const s = filters.search.toLowerCase(); list = list.filter(r => (r.title || '').toLowerCase().includes(s) || (r.description || '').toLowerCase().includes(s) || (r.location || '').toLowerCase().includes(s)); }
      return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    getById: (id) => cache.reports.find(r => r.id === id),
    create: (data) => {
      const id = 'rep_' + uid(), now = iso();
      const report = { id, status: 'menunggu', likes: 0, likedBy: [], comments: [], invalid: false, createdAt: now, updatedAt: now,
        history: [{ status: 'menunggu', note: 'Laporan dikirim oleh warga', date: now, by: data.reportedBy }], ...data };
      cache.reports.push(report);
      remote('reports', async () => {
        const row = { ...toRow(MAP.reports, report), id, created_at: now, updated_at: now };
        if (isDataUrl(report.image)) { row.image_url = await uploadDataUrl(report.image, `${me}/${id}.jpg`); const r = cache.reports.find(x => x.id === id); if (r) r.image = row.image_url; }
        must(await sb().from('reports').insert(row), 'simpan laporan');
        must(await sb().from('report_history').insert({ report_id: id, status: 'menunggu', note: 'Laporan dikirim oleh warga', by_user: data.reportedBy, created_at: now }), 'simpan riwayat');
      });
      return report;
    },
    update: (id, data) => {
      const r = cache.reports.find(x => x.id === id); if (!r) return null;
      Object.assign(r, data, { updatedAt: iso() });
      remote('reports', async () => {
        const row = toRow(MAP.reports, data);
        delete row.created_at; delete row.updated_at;
        if (isDataUrl(data.image)) { row.image_url = await uploadDataUrl(data.image, `${me}/${id}.jpg`); r.image = row.image_url; }
        if (isDataUrl(data.proofImage)) { row.proof_image_url = await uploadDataUrl(data.proofImage, `${me}/${id}-bukti.jpg`); r.proofImage = row.proof_image_url; }
        if (Object.keys(row).length) {
          const res = must(await sb().from('reports').update(row).eq('id', id).select(), 'ubah laporan');
          if (res.data && res.data[0]) { const srv = fromRow(MAP.reports, res.data[0]); ['status', 'invalid', 'invalidReason', 'proofImage', 'proofBy', 'proofAt'].forEach(k => { r[k] = srv[k]; }); if (data.image === undefined || !isDataUrl(data.image)) r.image = srv.image; }
          else await refresh(['reports']);
        }
      });
      return r;
    },
    updateStatus: (id, status, note, byUserId) => {
      const r = cache.reports.find(x => x.id === id); if (!r) return null;
      const entry = { status, note, date: iso(), by: byUserId };
      r.status = status; r.updatedAt = entry.date; r.history = [...(r.history || []), entry];
      remote('reports', async () => {
        const res = must(await sb().from('reports').update({ status }).eq('id', id).select(), 'ubah status');
        if (!res.data || !res.data[0] || res.data[0].status !== status) { await refresh(['reports']); throw new Error('Anda tidak berhak mengubah status laporan ini'); }
        must(await sb().from('report_history').insert({ report_id: id, status, note: note || null, by_user: byUserId || me, created_at: entry.date }), 'simpan riwayat');
      });
      return r;
    },
    toggleLike: (id, userId) => {
      const r = cache.reports.find(x => x.id === id); if (!r) return null;
      const had = (r.likedBy || []).includes(userId);
      r.likedBy = had ? r.likedBy.filter(u => u !== userId) : [...(r.likedBy || []), userId];
      r.likes = r.likedBy.length;
      remote('report_likes', async () => {
        if (had) must(await sb().from('report_likes').delete().eq('report_id', id).eq('user_id', userId), 'hapus dukungan');
        else ignoreDup(await sb().from('report_likes').insert({ report_id: id, user_id: userId }));
      });
      return r;
    },
    addComment: (id, userId, userName, text) => {
      const r = cache.reports.find(x => x.id === id); if (!r) return null;
      const c = { id: uid(), userId, userName, text, date: iso() };
      r.comments = [...(r.comments || []), c];
      remote('report_comments', async () => must(await sb().from('report_comments').insert({ id: c.id, report_id: id, user_id: userId, user_name: userName, text, created_at: c.date }), 'kirim komentar'));
      return r;
    },
    delete: (id) => { cache.reports = cache.reports.filter(r => r.id !== id); remote('reports', async () => must(await sb().from('reports').delete().eq('id', id), 'hapus laporan')); },
    countByStatus: () => cache.reports.reduce((a, r) => (a[r.status] = (a[r.status] || 0) + 1, a), {}),
  };

  const Schedules = {
    getAll: () => { const today = new Date(); return cache.schedules.map(s => ({ ...s, status: new Date(s.date) >= today ? 'upcoming' : 'done' })).sort((a, b) => new Date(a.date) - new Date(b.date)); },
    getById: (id) => cache.schedules.find(s => s.id === id),
    getUpcoming: () => { const t = new Date().toISOString().split('T')[0]; return cache.schedules.filter(s => s.date >= t).sort((a, b) => a.date.localeCompare(b.date)); },
    create: (data) => {
      const s = { id: 'sch_' + uid(), createdAt: iso(), participants: [], attendance: {}, quota: 0, ...data };
      cache.schedules.push(s);
      remote('schedules', async () => must(await sb().from('schedules').insert({ ...toRow(MAP.schedules, s), id: s.id }), 'simpan jadwal'));
      return s;
    },
    update: (id, data) => {
      const s = cache.schedules.find(x => x.id === id); if (!s) return null;
      const before = [...(s.participants || [])];
      Object.assign(s, data);
      remote('schedules', async () => {
        const row = toRow(MAP.schedules, data); delete row.created_at;
        if (Object.keys(row).length) must(await sb().from('schedules').update(row).eq('id', id), 'ubah jadwal');
        if ('participants' in data || 'attendance' in data) {
          const now = s.participants || [], att = s.attendance || {};
          if (now.length) must(await sb().from('schedule_participants').upsert(now.map(u => ({ schedule_id: id, user_id: u, attendance: att[u] || null })), { onConflict: 'schedule_id,user_id' }), 'simpan absensi');
          const removed = before.filter(u => !now.includes(u));
          if (removed.length) must(await sb().from('schedule_participants').delete().eq('schedule_id', id).in('user_id', removed), 'hapus peserta');
        }
      });
      return s;
    },
    delete: (id) => { cache.schedules = cache.schedules.filter(s => s.id !== id); remote('schedules', async () => must(await sb().from('schedules').delete().eq('id', id), 'hapus jadwal')); },
    joinSchedule: (id, userId) => {
      const s = cache.schedules.find(x => x.id === id); if (!s) return null;
      if (!(s.participants || []).includes(userId)) {
        s.participants = [...(s.participants || []), userId];
        remote('schedule_participants', async () => ignoreDup(await sb().from('schedule_participants').insert({ schedule_id: id, user_id: userId })));
      }
      return s;
    },
    leaveSchedule: (id, userId) => {
      const s = cache.schedules.find(x => x.id === id); if (!s) return null;
      s.participants = (s.participants || []).filter(u => u !== userId);
      if (s.attendance) delete s.attendance[userId];
      remote('schedule_participants', async () => must(await sb().from('schedule_participants').delete().eq('schedule_id', id).eq('user_id', userId), 'batal ikut'));
      return s;
    },
  };

  const Categories = {
    getAll: () => cache.categories,
    getActive: () => cache.categories.filter(c => c.active),
    getById: (id) => cache.categories.find(c => c.id === id),
    create: (data) => {
      const c = { id: 'cat_' + uid(), active: true, ...data }; cache.categories.push(c);
      remote('categories', async () => must(await sb().from('categories').insert({ ...toRow(MAP.categories, c), id: c.id }), 'simpan kategori'));
      return c;
    },
    update: (id, data) => {
      const c = cache.categories.find(x => x.id === id); if (!c) return null; Object.assign(c, data);
      remote('categories', async () => must(await sb().from('categories').update(toRow(MAP.categories, data)).eq('id', id), 'ubah kategori'));
      return c;
    },
    delete: (id) => { cache.categories = cache.categories.filter(c => c.id !== id); remote('categories', async () => must(await sb().from('categories').delete().eq('id', id), 'hapus kategori')); },
  };

  const Pengumuman = {
    getAll: () => [...cache.announcements].sort((a, b) => (b.pinned - a.pinned) || (new Date(b.createdAt) - new Date(a.createdAt))),
    getPinned: () => cache.announcements.filter(a => a.pinned),
    getById: (id) => cache.announcements.find(a => a.id === id),
    create: (data) => {
      const a = { id: 'ann_' + uid(), createdAt: iso(), pinned: false, type: 'info', ...data }; cache.announcements.unshift(a);
      remote('announcements', async () => must(await sb().from('announcements').insert({ ...toRow(MAP.announcements, a), id: a.id }), 'simpan pengumuman'));
      return a;
    },
    update: (id, data) => {
      const a = cache.announcements.find(x => x.id === id); if (!a) return null; Object.assign(a, data, { updatedAt: iso() });
      remote('announcements', async () => must(await sb().from('announcements').update({ ...toRow(MAP.announcements, data), updated_at: iso() }).eq('id', id), 'ubah pengumuman'));
      return a;
    },
    delete: (id) => { cache.announcements = cache.announcements.filter(a => a.id !== id); remote('announcements', async () => must(await sb().from('announcements').delete().eq('id', id), 'hapus pengumuman')); },
  };

  const Notifications = {
    getAll: (userId) => cache.notifications.filter(n => n.userId === userId || n.userId === 'all').sort((a, b) => new Date(b.date) - new Date(a.date)),
    getUnread: (userId) => Notifications.getAll(userId).filter(n => !n.read),
    add: (userId, title, message, type = 'info', link = null) => {
      const n = { id: uid(), userId, title, message, type, link, read: false, date: iso() };
      if (userId === me || userId === 'all') cache.notifications.push(n);
      remote('notifications', async () => must(await sb().from('notifications').insert({ id: n.id, user_id: userId === 'all' ? null : userId, title, message, type, link, read: false, created_at: n.date }), 'kirim notifikasi'));
    },
    markRead: (id) => {
      const n = cache.notifications.find(x => x.id === id); if (!n || n.read) return; n.read = true;
      if (n.userId !== 'all') remote('notifications', async () => must(await sb().from('notifications').update({ read: true }).eq('id', id), 'tandai dibaca'));
    },
    markAllRead: (userId) => {
      const mine = cache.notifications.filter(n => (n.userId === userId || n.userId === 'all') && !n.read);
      if (!mine.length) return; mine.forEach(n => { n.read = true; });
      remote('notifications', async () => must(await sb().from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false), 'tandai dibaca'));
    },
    clear: (userId) => {
      cache.notifications = cache.notifications.filter(n => n.userId !== userId && n.userId !== 'all');
      remote('notifications', async () => must(await sb().from('notifications').delete().eq('user_id', userId), 'hapus notifikasi'));
    },
  };

  const Settings = {
    get: () => cache.settings || {},
    update: (data) => {
      cache.settings = { ...cache.settings, ...data };
      remote('settings', async () => must(await sb().from('settings').upsert({ id: 1, ...toRow(MAP.settings, data), updated_at: iso() }), 'simpan pengaturan'));
    },
  };

  /* Jejak audit & moderasi konten (dipakai modul js/modules) */
  const Audit = {
    log: (action, detail) => {
      const u = me && Users.getById(me);
      const a = { id: uid(), date: iso(), userId: me, userName: u ? u.name : 'Sistem', role: u ? u.role : '-', action, detail };
      if (myRole === 'admin') cache.audit.unshift(a);
      if (!me) return;
      remote('audit_log', async () => must(await sb().from('audit_log').insert({ user_id: me, user_name: a.userName, role: a.role, action, detail, created_at: a.date }), 'catat audit'));
    },
    getAll: () => cache.audit,
  };
  const Flags = {
    getAll: () => cache.flags,
    add: (f) => {
      const flag = { id: uid(), date: iso(), status: 'open', ...f };
      if (myRole === 'admin') cache.flags.unshift(flag);
      remote('content_flags', async () => must(await sb().from('content_flags').insert({ id: flag.id, report_id: flag.reportId, report_title: flag.reportTitle, reported_by: flag.by, by_name: flag.byName, reason: flag.reason, status: 'open', created_at: flag.date }), 'laporkan konten'));
      return flag;
    },
    update: (id, patch) => {
      const f = cache.flags.find(x => x.id === id); if (!f) return null; Object.assign(f, patch);
      remote('content_flags', async () => must(await sb().from('content_flags').update({ status: f.status, handled_by: f.handledBy || me, handled_at: f.handledAt || iso() }).eq('id', id), 'ubah tanda'));
      return f;
    },
  };

  /* Penyimpanan lokal kecil (hanya preferensi perangkat, mis. penanda pengingat terkirim) */
  const Store = {
    get: (name, def = null) => { try { const v = JSON.parse(localStorage.getItem('laporrt_x_' + name)); return v === null ? def : v; } catch { return def; } },
    set: (name, val) => { try { localStorage.setItem('laporrt_x_' + name, JSON.stringify(val)); } catch { /* penuh */ } },
  };

  return { hydrate, refresh, flush, reset, startRealtime, stopRealtime, Users, Reports, Schedules, Categories, Pengumuman, Notifications, Settings, Audit, Flags, Store, uid, pending: () => pending };
})();
