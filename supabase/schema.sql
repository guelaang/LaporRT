-- =====================================================================
-- LaporRT — Skema Database Supabase (PostgreSQL)
-- Cara pakai: Supabase Dashboard → SQL Editor → New query → tempel SEMUA isi file ini → Run.
-- Aman dijalankan ulang (idempotent). Jalankan seed.sql SETELAH file ini.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABEL
-- ---------------------------------------------------------------------

-- Profil pengguna (1 baris per akun Supabase Auth). Password TIDAK disimpan di sini.
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null,
  email       text not null,
  phone       text,
  address     text,
  rt          text,
  rw          text,
  role        text not null default 'warga' check (role in ('warga', 'pimpinan', 'admin')),
  active      boolean not null default true,
  avatar      text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

create table if not exists public.categories (
  id          text primary key,
  name        text not null,
  icon        text,
  color       text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.reports (
  id                text primary key,
  title             text not null,
  description       text not null,
  category_id       text references public.categories(id) on delete set null,
  category_name     text,
  location          text not null,
  lat               double precision,
  lng               double precision,
  urgency           text not null default 'sedang' check (urgency in ('rendah', 'sedang', 'tinggi')),
  status            text not null default 'menunggu' check (status in ('menunggu', 'ditinjau', 'diproses', 'selesai', 'ditolak')),
  image_url         text,
  proof_image_url   text,
  proof_by          text,
  proof_at          timestamptz,
  invalid           boolean not null default false,
  invalid_reason    text,
  reported_by       uuid references public.profiles(id) on delete set null,
  reporter_name     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.report_likes (
  report_id   text not null references public.reports(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (report_id, user_id)
);

create table if not exists public.report_comments (
  id          text primary key,
  report_id   text not null references public.reports(id) on delete cascade,
  user_id     uuid references public.profiles(id) on delete set null,
  user_name   text,
  text        text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.report_history (
  id          bigint generated always as identity primary key,
  report_id   text not null references public.reports(id) on delete cascade,
  status      text not null,
  note        text,
  by_user     uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.schedules (
  id           text primary key,
  title        text not null,
  description  text,
  date         date not null,
  time         text,
  end_time     text,
  location     text,
  pic          text,
  notes        text,
  quota        integer not null default 0 check (quota >= 0),
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table if not exists public.schedule_participants (
  schedule_id  text not null references public.schedules(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  attendance   text check (attendance in ('hadir', 'izin', 'alpa')),
  joined_at    timestamptz not null default now(),
  primary key (schedule_id, user_id)
);

create table if not exists public.announcements (
  id            text primary key,
  title         text not null,
  content       text not null,
  type          text not null default 'info',
  pinned        boolean not null default false,
  created_by    uuid references public.profiles(id) on delete set null,
  creator_name  text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz
);

-- user_id NULL = notifikasi untuk semua pengguna
create table if not exists public.notifications (
  id          text primary key,
  user_id     uuid references public.profiles(id) on delete cascade,
  title       text not null,
  message     text,
  type        text not null default 'info',
  link        text,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Pengaturan RT/RW: selalu tepat satu baris (id = 1)
create table if not exists public.settings (
  id          integer primary key default 1 check (id = 1),
  rt_name     text default 'RT 05',
  rw_name     text default 'RW 02',
  kelurahan   text,
  kecamatan   text,
  kota        text,
  app_name    text default 'LaporRT',
  updated_at  timestamptz
);

create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  user_id     uuid,
  user_name   text,
  role        text,
  action      text not null,
  detail      text,
  created_at  timestamptz not null default now()
);

create table if not exists public.content_flags (
  id            text primary key,
  report_id     text,
  report_title  text,
  reported_by   uuid references public.profiles(id) on delete set null,
  by_name       text,
  reason        text not null,
  status        text not null default 'open' check (status in ('open', 'dismissed', 'invalid', 'deleted')),
  handled_by    uuid references public.profiles(id) on delete set null,
  handled_at    timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists idx_reports_status     on public.reports(status);
create index if not exists idx_reports_created    on public.reports(created_at desc);
create index if not exists idx_reports_reporter   on public.reports(reported_by);
create index if not exists idx_likes_report       on public.report_likes(report_id);
create index if not exists idx_comments_report    on public.report_comments(report_id);
create index if not exists idx_history_report     on public.report_history(report_id);
create index if not exists idx_part_user          on public.schedule_participants(user_id);
create index if not exists idx_notif_user         on public.notifications(user_id, created_at desc);
create index if not exists idx_flags_status       on public.content_flags(status);

-- ---------------------------------------------------------------------
-- 2. FUNGSI BANTU PERAN (dipakai oleh kebijakan RLS)
-- ---------------------------------------------------------------------
create or replace function public.app_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active = true
$$;

create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active = true)
$$;

create or replace function public.is_pimpinan()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() in ('pimpinan', 'admin'), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'admin', false)
$$;

-- ---------------------------------------------------------------------
-- 3. TRIGGER
-- ---------------------------------------------------------------------

-- Saat akun baru terdaftar di Supabase Auth → otomatis buat profil (peran: warga)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, phone, address, rt, rw)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data ->> 'phone',
    new.raw_user_meta_data ->> 'address',
    new.raw_user_meta_data ->> 'rt',
    new.raw_user_meta_data ->> 'rw'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Pengguna biasa TIDAK boleh mengubah role / status aktif / email miliknya.
-- (Jika dijalankan dari SQL Editor/service role, auth.uid() NULL → tidak dibatasi.)
create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role   := old.role;
    new.active := old.active;
    new.email  := old.email;
  end if;
  new.id := old.id;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- Pelapor hanya boleh mengedit isi laporan; status/validasi/bukti hanya Pimpinan & Admin.
create or replace function public.protect_report_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_pimpinan() then
    new.status          := old.status;
    new.invalid         := old.invalid;
    new.invalid_reason  := old.invalid_reason;
    new.proof_image_url := old.proof_image_url;
    new.proof_by        := old.proof_by;
    new.proof_at        := old.proof_at;
    new.reported_by     := old.reported_by;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_protect_report on public.reports;
create trigger trg_protect_report
  before update on public.reports
  for each row execute function public.protect_report_columns();

-- ---------------------------------------------------------------------
-- 4. VIEW PROFIL PUBLIK (tanpa email/telepon/alamat)
--    Warga hanya bisa membaca profil sendiri; nama warga lain diambil dari view ini.
-- ---------------------------------------------------------------------
create or replace view public.public_profiles as
  select id, name, role, rt, rw, active, created_at from public.profiles;

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.categories            enable row level security;
alter table public.reports               enable row level security;
alter table public.report_likes          enable row level security;
alter table public.report_comments       enable row level security;
alter table public.report_history        enable row level security;
alter table public.schedules             enable row level security;
alter table public.schedule_participants enable row level security;
alter table public.announcements         enable row level security;
alter table public.notifications         enable row level security;
alter table public.settings              enable row level security;
alter table public.audit_log             enable row level security;
alter table public.content_flags         enable row level security;

-- Hapus kebijakan lama (agar skrip bisa dijalankan ulang)
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and tablename in (
             'profiles','categories','reports','report_likes','report_comments','report_history',
             'schedules','schedule_participants','announcements','notifications','settings','audit_log','content_flags')
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_pimpinan());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.is_admin());

-- categories
create policy categories_select on public.categories for select to authenticated using (true);
create policy categories_write  on public.categories for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reports
create policy reports_select on public.reports for select to authenticated using (true);
create policy reports_insert on public.reports for insert to authenticated
  with check (reported_by = auth.uid() and public.is_active());
create policy reports_update on public.reports for update to authenticated
  using (public.is_pimpinan() or (reported_by = auth.uid() and status = 'menunggu'))
  with check (public.is_pimpinan() or reported_by = auth.uid());
create policy reports_delete on public.reports for delete to authenticated
  using (public.is_admin());

-- report_likes
create policy likes_select on public.report_likes for select to authenticated using (true);
create policy likes_insert on public.report_likes for insert to authenticated
  with check (user_id = auth.uid() and public.is_active());
create policy likes_delete on public.report_likes for delete to authenticated
  using (user_id = auth.uid());

-- report_comments
create policy comments_select on public.report_comments for select to authenticated using (true);
create policy comments_insert on public.report_comments for insert to authenticated
  with check (user_id = auth.uid() and public.is_active());
create policy comments_delete on public.report_comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- report_history
create policy history_select on public.report_history for select to authenticated using (true);
-- Pimpinan/Admin boleh mencatat status apa pun; pelapor HANYA boleh mencatat riwayat awal 'menunggu'
-- (mencegah pelapor memalsukan riwayat "selesai").
create policy history_insert on public.report_history for insert to authenticated
  with check (
    public.is_pimpinan()
    or (status = 'menunggu'
        and exists (select 1 from public.reports r where r.id = report_id and r.reported_by = auth.uid()))
  );

-- schedules
create policy schedules_select on public.schedules for select to authenticated using (true);
create policy schedules_write  on public.schedules for all    to authenticated
  using (public.is_pimpinan()) with check (public.is_pimpinan());

-- schedule_participants
create policy part_select on public.schedule_participants for select to authenticated using (true);
create policy part_insert on public.schedule_participants for insert to authenticated
  with check ((user_id = auth.uid() and public.is_active()) or public.is_pimpinan());
create policy part_update on public.schedule_participants for update to authenticated
  using (public.is_pimpinan()) with check (public.is_pimpinan());
create policy part_delete on public.schedule_participants for delete to authenticated
  using (user_id = auth.uid() or public.is_pimpinan());

-- announcements
create policy ann_select on public.announcements for select to authenticated using (true);
create policy ann_write  on public.announcements for all    to authenticated
  using (public.is_pimpinan()) with check (public.is_pimpinan());

-- notifications (setiap orang hanya melihat miliknya + siaran umum user_id NULL)
create policy notif_select on public.notifications for select to authenticated
  using (user_id = auth.uid() or user_id is null);
create policy notif_insert on public.notifications for insert to authenticated
  with check (auth.uid() is not null);
create policy notif_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- settings
create policy settings_select on public.settings for select to authenticated using (true);
create policy settings_write  on public.settings for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- audit_log: siapa pun yang login boleh mencatat aksinya sendiri; hanya admin yang boleh membaca
create policy audit_insert on public.audit_log for insert to authenticated
  with check (user_id = auth.uid());
create policy audit_select on public.audit_log for select to authenticated
  using (public.is_admin());

-- content_flags: warga melaporkan konten, admin yang meninjau
create policy flags_insert on public.content_flags for insert to authenticated
  with check (reported_by = auth.uid() and public.is_active());
create policy flags_select on public.content_flags for select to authenticated
  using (public.is_admin());
create policy flags_update on public.content_flags for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 6. HAK AKSES TABEL (anon dikunci total; hanya pengguna login yang boleh)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;
grant execute on function public.app_role(), public.is_active(), public.is_pimpinan(), public.is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 7. STORAGE: bucket foto laporan (publik dibaca, hanya login yang boleh unggah)
--    Foto disimpan di folder bernama UID pengguna: <uid>/<nama-file>.jpg
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists photos_read   on storage.objects;
drop policy if exists photos_insert on storage.objects;
drop policy if exists photos_update on storage.objects;
drop policy if exists photos_delete on storage.objects;

create policy photos_read on storage.objects for select
  using (bucket_id = 'report-photos');
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'report-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'report-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------------------------------------------------------------------
-- 8. REALTIME: perubahan data muncul langsung di perangkat lain
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['reports','report_likes','report_comments','report_history',
                           'schedules','schedule_participants','announcements','notifications',
                           'categories','settings','profiles']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;   -- sudah terdaftar
      when undefined_object then null;   -- publikasi belum ada (proyek lokal)
    end;
  end loop;
end $$;
