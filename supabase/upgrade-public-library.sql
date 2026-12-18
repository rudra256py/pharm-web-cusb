-- PUBLIC LIBRARY. Run once in Supabase -> SQL Editor (after upgrade-teacher.sql). Safe to re-run.
-- Anyone, even without logging in, can read and download Library items.
-- Uploading, editing and deleting still need a staff login.
drop policy if exists "lecture_notes: public read" on public.lecture_notes;
create policy "lecture_notes: public read" on public.lecture_notes
  for select to anon, authenticated using (true);

drop policy if exists "drive_files: public read" on public.drive_files;
create policy "drive_files: public read" on public.drive_files
  for select to anon, authenticated using (true);

drop policy if exists "lecture-notes files: public read" on storage.objects;
create policy "lecture-notes files: public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'lecture-notes');
