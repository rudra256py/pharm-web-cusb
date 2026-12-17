-- TEACHER UPGRADE. Run ONCE in Supabase -> SQL Editor, AFTER all other files. Safe to re-run.
-- Adds: Teacher role, student approval, assignments.

-- 1. Teacher role (the Admin assigns it on the Admin page)
do $$ declare c text; begin
  for c in select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%role%'
  loop execute format('alter table public.profiles drop constraint %I', c); end loop;
end $$;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student','uploader','alumni','teacher','vice_admin','admin'));

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.get_my_role() in ('admin','vice_admin','uploader','teacher'), false)
$$;
create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.get_my_role() = 'teacher', false)
$$;

-- 2. Student approval. Existing users become approved; NEW sign-ups start unapproved.
alter table public.profiles add column if not exists approved boolean not null default true;
alter table public.profiles alter column approved set default false;

-- Unapproved students/alumni get no programme, so they cannot read programme notes or notices.
create or replace function public.get_my_discipline()
returns text language sql stable security definer set search_path = public as $$
  select case when role not in ('student','alumni') or approved then discipline end
  from public.profiles where id = auth.uid()
$$;

-- People cannot approve themselves.
create or replace function public.profiles_self_update_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and auth.uid() = old.id and not public.is_top() then
    new.id := old.id; new.role := old.role; new.email := old.email;
    new.discipline := old.discipline; new.approved := old.approved;
    new.enrollment_number := coalesce(old.enrollment_number, new.enrollment_number);
  end if;
  return new;
end $$;

create or replace function public.pending_students()
returns table (id uuid, full_name text, email text, enrollment_number text, discipline text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.email, p.enrollment_number, p.discipline from public.profiles p
  where not p.approved and p.role in ('student','alumni') and (public.is_top() or public.is_teacher())
  order by p.full_name
$$;
create or replace function public.approve_student(student uuid)
returns void language sql security definer set search_path = public as $$
  update public.profiles set approved = true
  where id = student and role in ('student','alumni') and (public.is_top() or public.is_teacher())
$$;
grant execute on function public.pending_students(), public.approve_student(uuid) to authenticated;

-- 3. What teachers may do: post notices and notes for ANY programme, edit/delete their own.
drop policy if exists "notices: teacher insert" on public.notices;
create policy "notices: teacher insert" on public.notices for insert to authenticated
  with check (public.is_teacher() and author_id = auth.uid());
drop policy if exists "notices: teacher update" on public.notices;
create policy "notices: teacher update" on public.notices for update to authenticated
  using (public.is_teacher() and author_id = auth.uid()) with check (public.is_teacher() and author_id = auth.uid());
drop policy if exists "lecture_notes: teacher insert" on public.lecture_notes;
create policy "lecture_notes: teacher insert" on public.lecture_notes for insert to authenticated
  with check (public.is_teacher() and uploader_id = auth.uid());
drop policy if exists "lecture_notes: teacher read" on public.lecture_notes;
create policy "lecture_notes: teacher read" on public.lecture_notes for select to authenticated
  using (public.is_teacher());
drop policy if exists "drive_files: teacher read" on public.drive_files;
create policy "drive_files: teacher read" on public.drive_files for select to authenticated
  using (public.is_teacher());
drop policy if exists "drive_files: read own programme" on public.drive_files;
create policy "drive_files: read own programme" on public.drive_files for select to authenticated
  using (public.is_top() or (public.get_my_discipline() is not null and (discipline = 'all' or discipline = public.get_my_discipline())));

drop policy if exists "teacher notes files" on storage.objects;
create policy "teacher notes files" on storage.objects for select to authenticated
  using (bucket_id = 'lecture-notes' and public.is_teacher());
drop policy if exists "teacher notes upload" on storage.objects;
create policy "teacher notes upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'lecture-notes' and public.is_teacher());
drop policy if exists "teacher notes delete own" on storage.objects;
create policy "teacher notes delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'lecture-notes' and public.is_teacher() and owner_id = auth.uid()::text);

-- 4. Assignments: teachers post work with a deadline; students see their programme's.
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  discipline text not null,
  subject text,
  title text not null,
  details text,
  due_date date,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text,
  created_at timestamptz not null default now()
);
alter table public.assignments enable row level security;
drop policy if exists "assignments: read" on public.assignments;
create policy "assignments: read" on public.assignments for select to authenticated
  using (public.is_top() or public.is_teacher() or discipline = public.get_my_discipline());
drop policy if exists "assignments: teacher write" on public.assignments;
create policy "assignments: teacher write" on public.assignments for insert to authenticated
  with check ((public.is_teacher() or public.is_top()) and created_by = auth.uid());
drop policy if exists "assignments: owner delete" on public.assignments;
create policy "assignments: owner delete" on public.assignments for delete to authenticated
  using (created_by = auth.uid() or public.is_top());
