/**
 * LaporRT - Klien Supabase
 * URL & anon key dibaca dari js/config.js (dibuat otomatis oleh scripts/build-config.js dari environment variable).
 * Anon key AMAN berada di browser, karena akses data dijaga Row Level Security (supabase/schema.sql).
 * JANGAN PERNAH menaruh service_role key di sini.
 */
(function () {
  const cfg = window.LAPORRT_CONFIG || {};
  const valid = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.SUPABASE_URL || '') && (cfg.SUPABASE_ANON_KEY || '').length > 30;
  window.LAPORRT_CONFIGURED = valid;
  if (valid && window.supabase) {
    window.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'laporrt-auth' },
      realtime: { params: { eventsPerSecond: 10 } },
    });
  }
})();
