-- ============================================================
-- AlgoPath — back to GitHub login + first-signup profile
-- Run once in Supabase Dashboard → SQL Editor
-- ============================================================

-- 1) Profiles table: name + IITM email entered on first signup
create table if not exists public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  email      text not null unique,
  created_at timestamptz not null default now(),
  constraint profiles_name_length check (char_length(btrim(name)) >= 2),
  constraint profiles_email_format check (
    email = lower(email)
    and email ~ '^[a-z0-9._%+-]+@(ds\.study\.iitm\.ac\.in|study\.iitm\.ac\.in)$'
  )
);

alter table public.profiles enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own"
  on public.profiles for select
  to authenticated
  using (user_id = auth.uid());

revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;

-- 2) First-signup RPC: validates name + IITM email server-side
create or replace function public.complete_signup(p_name text, p_email text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_name  text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_row   public.profiles;
begin
  if v_uid is null then
    raise exception 'You must be signed in to complete signup.';
  end if;

  if char_length(v_name) < 2 then
    raise exception 'Please enter your full name.';
  end if;

  if v_email !~ '^[a-z0-9._%+-]+@(ds\.study\.iitm\.ac\.in|study\.iitm\.ac\.in)$' then
    raise exception 'Use your IITM email: xxxxx@ds.study.iitm.ac.in (students) or xxxxx@study.iitm.ac.in (staff).';
  end if;

  if exists (select 1 from public.profiles where user_id = v_uid) then
    raise exception 'Your profile is already set up.';
  end if;

  begin
    insert into public.profiles (user_id, name, email)
    values (v_uid, v_name, v_email)
    returning * into v_row;
  exception
    when unique_violation then
      raise exception 'This email is already used by another account.';
  end;

  return v_row;
end;
$$;

grant execute on function public.complete_signup(text, text) to authenticated;

-- 3) Admin check: profile email (entered at signup) against app_admins
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_admins a
    join public.profiles p on lower(p.email) = lower(a.email)
    where p.user_id = auth.uid()
  );
$$;

-- 4) Drop the email-era RPCs (signatures may differ) and recreate them
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('create_course', 'set_course_instructor', 'admin_list_users')
  loop
    execute format('drop function %s', r.sig);
  end loop;
end
$$;

create function public.admin_list_users()
returns table (
  user_id    uuid,
  email      text,
  full_name  text,
  avatar_url text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  return query
    select
      p.user_id,
      p.email,
      p.name,
      coalesce(u.raw_user_meta_data ->> 'avatar_url', '')
    from public.profiles p
    left join auth.users u on u.id = p.user_id
    order by p.created_at;
end;
$$;

grant execute on function public.admin_list_users() to authenticated;

create function public.create_course(p_title text, p_description text, p_instructor_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email      text := nullif(lower(btrim(coalesce(p_instructor_email, ''))), '');
  v_instructor uuid;
  v_id         uuid;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  if p_title is null or btrim(p_title) = '' then
    raise exception 'Course title is required.';
  end if;

  if v_email is not null then
    select user_id into v_instructor from public.profiles where email = v_email;
    if v_instructor is null then
      raise exception 'No signed-up user with email %.', v_email;
    end if;
  end if;

  insert into public.courses (title, description, instructor_id, instructor_email)
  values (btrim(p_title), coalesce(p_description, ''), v_instructor, v_email)
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.create_course(text, text, text) to authenticated;

create function public.set_course_instructor(cid uuid, p_instructor_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email      text := nullif(lower(btrim(coalesce(p_instructor_email, ''))), '');
  v_instructor uuid;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  if v_email is not null then
    select user_id into v_instructor from public.profiles where email = v_email;
    if v_instructor is null then
      raise exception 'No signed-up user with email %.', v_email;
    end if;
  end if;

  update public.courses
     set instructor_id = v_instructor,
         instructor_email = v_email
   where id = cid;

  if not found then
    raise exception 'Course not found.';
  end if;
end;
$$;

grant execute on function public.set_course_instructor(uuid, text) to authenticated;

-- 5) Extra permissive RLS policies so instructors reach their own courses
--    (safe to run even if similar policies already exist)
drop policy if exists "courses instructor read own" on public.courses;
create policy "courses instructor read own"
  on public.courses for select
  to authenticated
  using (instructor_id = auth.uid());

drop policy if exists "course_files instructor write own" on public.course_files;
create policy "course_files instructor write own"
  on public.course_files for all
  to authenticated
  using (exists (
    select 1 from public.courses c
    where c.id = course_id and c.instructor_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.courses c
    where c.id = course_id and c.instructor_id = auth.uid()
  ));

-- 6) Old Google-era email-domain hook: turn it into a no-op so GitHub
--    accounts (whose GitHub email is not an IITM address) can sign up.
--    The signup form + profiles constraint enforce the IITM domain instead.
do $$
declare
  v_args text;
  v_ret  text;
begin
  select pg_get_function_arguments(p.oid), format_type(p.prorettype, null)
    into v_args, v_ret
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname = 'hook_restrict_email_domains'
   limit 1;

  if v_args is not null and v_ret = 'jsonb' then
    execute format(
      'create or replace function public.hook_restrict_email_domains(%s) returns jsonb language sql as $f$ select $1; $f$',
      v_args
    );
  end if;
end
$$;

