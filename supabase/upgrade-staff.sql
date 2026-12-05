-- =====================================================================
-- STAFF UPGRADE: Admin / Vice Admin / Sub-admin, photo notices,
-- video links, fast-loading indexes.
--
-- Run ONCE in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again (it never deletes your data).
-- Run it AFTER supabase/schema.sql.
--
-- Role names in the database  ->  what people see on the website
--   admin        ->  Admin
--   vice_admin   ->  Vice Admin
--   uploader     ->  Sub-admin   (same old value, so nothing else breaks)
--   student, alumni -> unchanged
-- =====================================================================

-- 1. ROLES --------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student', 'uploader', 'alumni', 'vice_admin', 'admin'));

-- Helper checks used by every rule below.
-- is_top()   = Admin or Vice Admin  (can manage everything)
-- is_staff() = Admin, Vice Admin or Sub-admin (can upload)
create or replace function public.is_top()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.get_my_role() in ('admin', 'vice_admin'), false)
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.get_my_role() in ('admin', 'vice_admin', 'uploader'), false)
$$;

-- 2. WHO CAN CHANGE ROLES ----------------------------------------------
-- Admin: anyone, any role.
-- Vice Admin: can only make people Student / Alumni / Sub-admin, and can
--             never touch an Admin or another Vice Admin account.
drop policy if exists "profiles: read own or admin" on public.profiles;
drop policy if exists "profiles: read own or top" on public.profiles;
create policy "profiles: read own or top" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_top());

drop policy if exists "profiles: admin update" on public.profiles;
create policy "profiles: admin update" on public.profiles
  for update to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

drop policy if exists "profiles: vice admin update" on public.profiles;
create policy "profiles: vice admin update" on public.profiles
  for update to authenticated
  using (public.get_my_role() = 'vice_admin' and role in ('student', 'alumni', 'uploader'))
  with check (public.get_my_role() = 'vice_admin' and role in ('student', 'alumni', 'uploader'));

-- 3. NOTICES: photo + highlight (pin) -----------------------------------
alter table public.notices add column if not exists image_path text;
alter table public.notices add column if not exists pinned boolean not null default false;
create index if not exists notices_pinned_created_idx
  on public.notices (pinned desc, created_at desc);

drop policy if exists "notices: uploader or admin insert" on public.notices;
drop policy if exists "notices: staff insert" on public.notices;
create policy "notices: staff insert" on public.notices
  for insert to authenticated
  with check (
    author_id = auth.uid() and (
      public.is_top()
      or (public.get_my_role() = 'uploader' and discipline = public.get_my_discipline())
    )
  );

-- Sub-admins can edit (e.g. pin/unpin) only their own notices.
drop policy if exists "notices: staff update" on public.notices;
create policy "notices: staff update" on public.notices
  for update to authenticated
  using ((author_id = auth.uid() and public.is_staff()) or public.is_top())
  with check (
    public.is_top()
    or (public.get_my_role() = 'uploader' and author_id = auth.uid()
        and discipline = public.get_my_discipline())
  );

-- Sub-admins delete only their own. Admin / Vice Admin delete anything.
drop policy if exists "notices: owner or admin delete" on public.notices;
drop policy if exists "notices: staff delete" on public.notices;
create policy "notices: staff delete" on public.notices
  for delete to authenticated
  using ((author_id = auth.uid() and public.is_staff()) or public.is_top());

-- 4. LECTURE NOTES: PDFs and video links --------------------------------
alter table public.lecture_notes add column if not exists kind text not null default 'pdf';
alter table public.lecture_notes drop constraint if exists lecture_notes_kind_check;
alter table public.lecture_notes add constraint lecture_notes_kind_check
  check (kind in ('pdf', 'video'));

alter table public.lecture_notes add column if not exists video_url text;
alter table public.lecture_notes alter column file_path drop not null;
alter table public.lecture_notes alter column file_name drop not null;

-- A video must be a real https:// link (blocks javascript: and other tricks).
alter table public.lecture_notes drop constraint if exists lecture_notes_content_check;
alter table public.lecture_notes add constraint lecture_notes_content_check
  check (
    (kind = 'pdf' and file_path is not null)
    or (kind = 'video' and video_url ~* '^https://[^[:space:]]+$')
  );

create index if not exists lecture_notes_disc_created_idx
  on public.lecture_notes (discipline, created_at desc);

drop policy if exists "lecture_notes: read own programme" on public.lecture_notes;
create policy "lecture_notes: read own programme" on public.lecture_notes
  for select to authenticated
  using (public.is_top() or discipline = public.get_my_discipline());

drop policy if exists "lecture_notes: uploader or admin insert" on public.lecture_notes;
drop policy if exists "lecture_notes: staff insert" on public.lecture_notes;
create policy "lecture_notes: staff insert" on public.lecture_notes
  for insert to authenticated
  with check (
    uploader_id = auth.uid() and (
      public.is_top()
      or (public.get_my_role() = 'uploader' and discipline = public.get_my_discipline())
    )
  );

drop policy if exists "lecture_notes: owner or admin delete" on public.lecture_notes;
drop policy if exists "lecture_notes: staff delete" on public.lecture_notes;
create policy "lecture_notes: staff delete" on public.lecture_notes
  for delete to authenticated
  using ((uploader_id = auth.uid() and public.is_staff()) or public.is_top());

-- 5. GALLERY: Admin + Vice Admin ----------------------------------------
create index if not exists gallery_created_idx on public.gallery (created_at desc);

drop policy if exists "gallery: admin insert" on public.gallery;
create policy "gallery: admin insert" on public.gallery
  for insert to authenticated with check (public.is_top());

drop policy if exists "gallery: admin delete" on public.gallery;
create policy "gallery: admin delete" on public.gallery
  for delete to authenticated using (public.is_top());

-- 6. FILE STORAGE -------------------------------------------------------
-- 6a. Notice photos: public bucket (fast CDN), max 3 MB, images only.
--     Each staff member can only write inside their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notice-images', 'notice-images', true, 3145728,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "notice images: public read" on storage.objects;
create policy "notice images: public read" on storage.objects
  for select using (bucket_id = 'notice-images');

drop policy if exists "notice images: staff upload" on storage.objects;
create policy "notice images: staff upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'notice-images'
    and public.is_staff()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "notice images: owner or top delete" on storage.objects;
create policy "notice images: owner or top delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'notice-images'
    and (public.is_top()
         or (public.is_staff() and (storage.foldername(name))[1] = auth.uid()::text))
  );

-- 6b. Lecture-note PDFs: PDFs only, max 25 MB (Supabase free plan allows up to 50 MB).
update storage.buckets
   set file_size_limit = 26214400,
       allowed_mime_types = array['application/pdf']
 where id = 'lecture-notes';

drop policy if exists "notes files: read own programme" on storage.objects;
create policy "notes files: read own programme" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lecture-notes'
    and (public.is_top() or (storage.foldername(name))[1] = public.get_my_discipline())
  );

drop policy if exists "notes files: uploader upload" on storage.objects;
create policy "notes files: uploader upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lecture-notes'
    and (public.is_top()
         or (public.get_my_role() = 'uploader'
             and (storage.foldername(name))[1] = public.get_my_discipline()))
  );

drop policy if exists "notes files: uploader delete" on storage.objects;
create policy "notes files: uploader delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'lecture-notes'
    and (public.is_top()
         or (public.get_my_role() = 'uploader'
             and (storage.foldername(name))[1] = public.get_my_discipline()))
  );

-- 6c. Gallery photos: Admin + Vice Admin, images only, max 3 MB.
update storage.buckets
   set file_size_limit = 3145728,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'gallery';

drop policy if exists "gallery files: admin upload" on storage.objects;
create policy "gallery files: admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'gallery' and public.is_top());

drop policy if exists "gallery files: admin delete" on storage.objects;
create policy "gallery files: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'gallery' and public.is_top());

-- =====================================================================
-- OPTIONAL, RECOMMENDED LATER: force two-step login (authenticator app)
-- for ALL staff powers, enforced by the database itself.
--
-- Do NOT run this until every Admin / Vice Admin / Sub-admin has set up
-- their authenticator app (the Upload page shows a "Secure your account"
-- box for that). After running it, a staff member who logged in without
-- the 6-digit code is treated as a plain student by the database.
--
-- To switch it on, remove the two "/*" and "*/" lines and Run.
-- =====================================================================
/*
create or replace function public.get_my_role()
returns text language sql stable security definer set search_path = public as $$
  select case
    when role in ('admin', 'vice_admin', 'uploader')
         and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2'
      then 'student'
    else role
  end
  from public.profiles where id = auth.uid()
$$;
*/
