-- =====================================================================
-- AUTH UPGRADE: enrollment-number login, last-admin safeguard,
-- admin-only alumni management, YouTube videos table.
--
-- Run ONCE in Supabase -> SQL Editor, AFTER schema.sql and upgrade-staff.sql.
-- Safe to run again. It never deletes your data.
--
-- Why some things differ from a "fresh project" design:
--  * Your site already has users, so enrollment_number is optional at the
--    DATABASE level (old accounts have none) but REQUIRED on the sign-up form.
--  * We keep the extra roles 'uploader' (Sub-admin) and 'alumni' and the
--    'discipline' (programme) column, because notes/notices depend on them.
-- =====================================================================

-- 1. PROFILES: enrollment number + unique email -------------------------
alter table public.profiles add column if not exists enrollment_number text;

-- Stored in UPPER CASE; format = letters, digits, / _ - (3 to 30 characters).
alter table public.profiles drop constraint if exists profiles_enrollment_format;
alter table public.profiles add constraint profiles_enrollment_format
  check (enrollment_number is null or enrollment_number ~ '^[A-Z0-9/_-]{3,30}$');

create unique index if not exists profiles_enrollment_unique
  on public.profiles (lower(enrollment_number)) where enrollment_number is not null;

update public.profiles p set email = u.email
  from auth.users u where u.id = p.id and p.email is null;
alter table public.profiles alter column email set not null;
create unique index if not exists profiles_email_unique on public.profiles (lower(email));

-- 2. SIGN-UP TRIGGER: saves name, enrollment number, email, programme ----
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  req_role text;
  disc text;
  enr text;
begin
  req_role := case when new.raw_user_meta_data->>'requested_role' = 'alumni'
                   then 'alumni' else 'student' end;
  disc := coalesce(nullif(new.raw_user_meta_data->>'discipline', ''), 'dpharm');
  if disc not in ('dpharm', 'bpharm', 'mpharm', 'phd') then
    disc := 'dpharm';
  end if;
  enr := nullif(upper(trim(coalesce(new.raw_user_meta_data->>'enrollment_number', ''))), '');
  insert into public.profiles (id, email, full_name, role, discipline, enrollment_number)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), req_role, disc, enr);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. LOGIN HELPERS (callable before login, return almost nothing) -------
-- Returns ONLY the email that belongs to an enrollment number (any letter case).
create or replace function public.get_email_by_enrollment(p_enrollment text)
returns text language sql stable security definer set search_path = public as $$
  select email from public.profiles
  where lower(enrollment_number) = lower(trim(p_enrollment))
  limit 1
$$;
revoke all on function public.get_email_by_enrollment(text) from public;
grant execute on function public.get_email_by_enrollment(text) to anon, authenticated;

-- Lets the sign-up page say "already registered" before trying. Returns true/false only.
create or replace function public.enrollment_taken(p_enrollment text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where lower(enrollment_number) = lower(trim(p_enrollment))
  )
$$;
revoke all on function public.enrollment_taken(text) from public;
grant execute on function public.enrollment_taken(text) to anon, authenticated;

-- 4. PROFILES SECURITY ---------------------------------------------------
-- Everyone may update THEIR OWN row, but never their own role.
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.get_my_role());

-- Second lock: even if a policy is changed by mistake, ordinary users can
-- never change their own role, email or programme. (They may fill in a missing
-- enrollment number once.) Admin / Vice Admin are not affected here; their
-- limits are handled by the policies from upgrade-staff.sql.
create or replace function public.profiles_self_update_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and auth.uid() = old.id and not public.is_top() then
    new.id := old.id;
    new.role := old.role;
    new.email := old.email;
    new.discipline := old.discipline;
    new.enrollment_number := coalesce(old.enrollment_number, new.enrollment_number);
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_self_update_guard on public.profiles;
create trigger profiles_self_update_guard
  before update on public.profiles
  for each row execute function public.profiles_self_update_guard();

-- LAST-ADMIN SAFEGUARD: the database refuses to demote or delete the last Admin.
create or replace function public.protect_last_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    if not exists (select 1 from public.profiles where role = 'admin' and id <> old.id) then
      raise exception 'Blocked: this is the last Admin. Make another person Admin first.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
drop trigger if exists profiles_protect_last_admin on public.profiles;
create trigger profiles_protect_last_admin
  before update of role or delete on public.profiles
  for each row execute function public.protect_last_admin();

-- 5. ALUMNI: logged-in users read; ONLY Admin adds / edits / deletes ----
-- (Vice Admin, Sub-admin, Student and Alumni are all blocked by the database.)
drop policy if exists "alumni: anyone can read" on public.alumni;
drop policy if exists "alumni: authenticated read" on public.alumni;
create policy "alumni: authenticated read" on public.alumni
  for select to authenticated using (true);

drop policy if exists "alumni: own insert" on public.alumni;
drop policy if exists "alumni: own update" on public.alumni;
drop policy if exists "alumni: admin insert" on public.alumni;
create policy "alumni: admin insert" on public.alumni
  for insert to authenticated with check (public.get_my_role() = 'admin');

drop policy if exists "alumni: admin update" on public.alumni;
create policy "alumni: admin update" on public.alumni
  for update to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

drop policy if exists "alumni: admin delete" on public.alumni;
create policy "alumni: admin delete" on public.alumni
  for delete to authenticated using (public.get_my_role() = 'admin');

-- LinkedIn links must be https:// (checks new/changed rows only).
alter table public.alumni drop constraint if exists alumni_linkedin_https;
alter table public.alumni add constraint alumni_linkedin_https
  check (linkedin is null or linkedin = '' or linkedin ~* '^https://') not valid;

-- 6. VIDEOS: YouTube "Unlisted" links only (no video files stored) ------
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 150),
  youtube_url text not null
    check (youtube_url ~* '^https://(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)/'),
  description text not null default '' check (char_length(description) <= 1000),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists videos_created_idx on public.videos (created_at desc);

alter table public.videos enable row level security;

drop policy if exists "videos: authenticated read" on public.videos;
create policy "videos: authenticated read" on public.videos
  for select to authenticated using (true);

drop policy if exists "videos: admin vice insert" on public.videos;
create policy "videos: admin vice insert" on public.videos
  for insert to authenticated with check (public.is_top());

drop policy if exists "videos: admin vice update" on public.videos;
create policy "videos: admin vice update" on public.videos
  for update to authenticated using (public.is_top()) with check (public.is_top());

drop policy if exists "videos: admin vice delete" on public.videos;
create policy "videos: admin vice delete" on public.videos
  for delete to authenticated using (public.is_top());

-- =====================================================================
-- TWO ADMINS (so losing one account never locks you out)
--
-- 1) Both people sign up normally on the website (/signup).
-- 2) Put their two emails below, remove the "--" at the start of the
--    update lines, and Run just that part.
--
-- update public.profiles set role = 'admin'
--  where lower(email) in (lower('first-admin@example.com'),
--                         lower('second-admin@example.com'));
--
-- Check:  select email, role from public.profiles where role = 'admin';
--
-- From now on, trying to demote or delete the LAST admin fails with a
-- clear message, so you can never lock yourself out by accident.
--
-- To set an old user's enrollment number by hand (UPPER CASE!):
-- update public.profiles set enrollment_number = 'ENR12345'
--  where lower(email) = lower('student@example.com');
-- =====================================================================
