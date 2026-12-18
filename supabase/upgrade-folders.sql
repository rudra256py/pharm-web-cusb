-- =====================================================================
-- LIBRARY FOLDERS (Notes / Practical Notes / Syllabus)
-- Run ONCE in Supabase -> SQL Editor, AFTER upgrade-members.sql. Safe to re-run.
-- Existing files keep working: they are placed in the "notes" folder.
-- =====================================================================

-- A short folder id such as notes, practical, syllabus. Any new folder only
-- needs adding in lib/constants.ts (FOLDERS), no new SQL.
alter table public.lecture_notes add column if not exists category text not null default 'notes';
alter table public.lecture_notes drop constraint if exists lecture_notes_category_check;
alter table public.lecture_notes add constraint lecture_notes_category_check
  check (category ~ '^[a-z][a-z0-9_]{1,29}$');

alter table public.drive_files add column if not exists category text not null default 'notes';
alter table public.drive_files drop constraint if exists drive_files_category_check;
alter table public.drive_files add constraint drive_files_category_check
  check (category ~ '^[a-z][a-z0-9_]{1,29}$');

create index if not exists lecture_notes_cat_idx on public.lecture_notes (category, created_at desc);
create index if not exists drive_files_cat_idx on public.drive_files (category, created_at desc);
