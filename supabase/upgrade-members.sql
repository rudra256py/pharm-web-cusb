-- =====================================================================
-- MEMBERS + GOOGLE DRIVE LIBRARY UPGRADE
-- Run ONCE in Supabase -> SQL Editor, AFTER upgrade-auth.sql. Safe to re-run.
-- =====================================================================

-- 1. Login is now by EMAIL + PASSWORD only. The enrollment -> email lookup is
--    no longer needed, so remove it (it let anyone on the internet turn an
--    enrollment number into an email address).
drop function if exists public.get_email_by_enrollment(text);

-- 2. DRIVE FILES: details only. The file itself stays private in Google Drive.
create table if not exists public.drive_files (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 150),
  subject text not null default '' check (char_length(subject) <= 100),
  discipline text not null
    check (discipline in ('all', 'dpharm', 'bpharm', 'mpharm', 'phd')),
  drive_file_id text not null unique,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint,
  uploader_id uuid references auth.users(id) on delete set null default auth.uid(),
  uploader_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists drive_files_created_idx on public.drive_files (created_at desc);

alter table public.drive_files enable row level security;

-- Logged-in users see files for their own programme (and 'all'); Admin / Vice Admin see everything.
drop policy if exists "drive_files: read own programme" on public.drive_files;
create policy "drive_files: read own programme" on public.drive_files
  for select to authenticated
  using (public.is_top() or discipline = 'all' or discipline = public.get_my_discipline());

drop policy if exists "drive_files: top insert" on public.drive_files;
create policy "drive_files: top insert" on public.drive_files
  for insert to authenticated with check (public.is_top() and uploader_id = auth.uid());

drop policy if exists "drive_files: top delete" on public.drive_files;
create policy "drive_files: top delete" on public.drive_files
  for delete to authenticated using (public.is_top());
