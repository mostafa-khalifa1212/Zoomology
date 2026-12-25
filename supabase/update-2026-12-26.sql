-- =====================================================================
-- Zoomology update, 26 Dec 2026
-- Paste ALL of this into Supabase -> SQL Editor -> New query -> Run.
-- Keeps every question, score and party you already have. Safe to run twice.
--   1. Fixes "function gen_random_bytes(integer) does not exist" when starting a party
--   2. Makes sure the teacher area can save questions
--   3. Adds the daily question-of-the-day emails (OFF until you switch them on in /admin -> Settings)
-- =====================================================================

-- 1. Parties
create or replace function public.create_party(p_name text, p_display text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.parties; v_code text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  p_name := btrim(p_name); p_display := btrim(p_display);
  if char_length(p_name) not between 1 and 40 then raise exception 'Party names must be 1–40 characters'; end if;
  if char_length(p_display) not between 1 and 24 then raise exception 'Your name must be 1–24 characters'; end if;
  if (select count(*) from public.parties where created_by = auth.uid()) >= 25 then
    raise exception 'You have created the maximum number of parties';
  end if;
  loop
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    exit when not exists (select 1 from public.parties where code = v_code);
  end loop;
  insert into public.parties (code, name, created_by) values (v_code, p_name, auth.uid()) returning * into v;
  insert into public.party_members (party_id, user_id, display_name) values (v.id, auth.uid(), p_display);
  return jsonb_build_object('id', v.id, 'code', v.code, 'name', v.name);
end $$;

revoke all on function public.create_party(text, text) from public, anon;
grant execute on function public.create_party(text, text) to authenticated;

-- 2. Teacher area
-- Newer Supabase projects don't give signed-in users table access by default, so the teacher area
-- fails with "permission denied for table …". The row level security above still decides who may do what.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.qotd, public.questions to authenticated;
grant select on public.settings, public.profiles, public.daily_sets, public.attempts, public.results,
                public.qotd_answers, public.parties, public.party_members to authenticated;
grant update on public.settings to authenticated;

-- 3. Emails
-- =====================================================================
-- Daily "new question of the day" emails
--   The database decides who is due an email; the website (/api/qotd-email) sends them.
-- =====================================================================
alter table public.settings add column if not exists email_on boolean not null default false;
alter table public.settings add column if not exists email_hour int not null default 8;

-- One private row. The key lets only this database start the sender. Nobody can read it from the website.
create table if not exists public.email_config (
  id int primary key default 1 check (id = 1),
  key text not null default (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')),
  site_url text not null default 'https://zoomology.vercel.app'
);
insert into public.email_config (id) values (1) on conflict do nothing;

create table if not exists public.email_prefs (
  user_id uuid primary key references auth.users on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  off boolean not null default false
);
create table if not exists public.email_log (
  user_id uuid not null references auth.users on delete cascade,
  d date not null,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  tries int not null default 1,
  error text,
  at timestamptz not null default now(),
  primary key (user_id, d)
);
create index if not exists email_log_d on public.email_log (d);
alter table public.email_config enable row level security;
alter table public.email_prefs enable row level security;
alter table public.email_log enable row level security;
revoke all on public.email_config, public.email_prefs, public.email_log from public, anon, authenticated;

-- Everyone still owed today's email. Signed-in (Google) accounts only; skips anyone who
-- switched emails off or has already answered today's question.
create or replace function public.email_pending() returns table (user_id uuid, email text, name text)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, coalesce(nullif(p.display_name, ''), split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1))
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.email_prefs e on e.user_id = u.id
    left join public.email_log l on l.user_id = u.id and l.d = public.today_local()
   where not coalesce(u.is_anonymous, false) and u.email is not null and not coalesce(e.off, false)
     and exists (select 1 from public.qotd q where q.d = public.today_local())
     and not exists (select 1 from public.qotd_answers a where a.user_id = u.id and a.d = public.today_local())
     and (l.user_id is null or (l.status = 'failed' and l.tries < 3)
          or (l.status = 'sending' and l.tries < 3 and l.at < now() - interval '15 minutes'))
   order by u.created_at
$$;

-- Sending window: from the chosen hour until 3 hours later, so switching it on late at night doesn't email everyone.
create or replace function public.email_due() returns boolean
language sql stable security definer set search_path = public as $$
  select email_on and extract(hour from now() at time zone tz)::int between email_hour and email_hour + 2
    from public.settings where id = 1
$$;

-- The website claims a small batch at a time, so nobody is ever emailed twice.
create or replace function public.email_claim(p_key text, p_limit int default 25) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_q public.qotd; v_out jsonb; v_t date := public.today_local();
begin
  if p_key is null or p_key is distinct from (select key from public.email_config where id = 1) then raise exception 'not allowed'; end if;
  if not public.email_due() then return jsonb_build_object('to', '[]'::jsonb); end if;
  select * into v_q from public.qotd where d = v_t;
  if not found then return jsonb_build_object('to', '[]'::jsonb); end if;
  perform pg_advisory_xact_lock(711001);
  with pick as (select * from public.email_pending() limit least(greatest(p_limit, 1), 50)),
       prefs as (insert into public.email_prefs (user_id) select user_id from pick on conflict (user_id) do update set off = email_prefs.off returning user_id, token),
       logged as (insert into public.email_log as l (user_id, d) select user_id, v_t from pick
                  on conflict (user_id, d) do update set status = 'sending', tries = l.tries + 1, at = now() returning user_id)
  select coalesce(jsonb_agg(jsonb_build_object('id', pick.user_id, 'email', pick.email, 'name', pick.name, 'token', prefs.token)), '[]')
    into v_out from pick join prefs using (user_id) join logged using (user_id);
  return jsonb_build_object('d', v_t, 'stem', v_q.stem, 'source', v_q.source, 'has_image', v_q.image_url is not null,
    'site', (select site_url from public.email_config where id = 1), 'to', v_out);
end $$;

create or replace function public.email_done(p_key text, p_d date, p_results jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_key is null or p_key is distinct from (select key from public.email_config where id = 1) then raise exception 'not allowed'; end if;
  update public.email_log l set status = case when (r ->> 'ok')::boolean then 'sent' else 'failed' end,
         error = left(r ->> 'error', 300), at = now()
    from jsonb_array_elements(p_results) r where l.user_id = (r ->> 'id')::uuid and l.d = p_d;
end $$;

-- Runs every 5 minutes (see the schedule below). Only calls the website when somebody is due an email.
create or replace function public.email_tick() returns void
language plpgsql security definer set search_path = public as $$
declare c public.email_config;
begin
  if not public.email_due() or not exists (select 1 from public.email_pending()) then return; end if;
  select * into c from public.email_config where id = 1;
  perform net.http_post(url := rtrim(c.site_url, '/') || '/api/qotd-email', body := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json', 'x-email-key', c.key), timeout_milliseconds := 60000);
end $$;

-- Unsubscribe link in every email (works without signing in; the token is unguessable)
create or replace function public.email_unsubscribe(p_token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.email_prefs set off = true where token = p_token;
  return found;
end $$;

-- A student's own on/off switch
create or replace function public.my_email_pref() returns boolean
language sql stable security definer set search_path = public as $$
  select not coalesce((select off from public.email_prefs where user_id = auth.uid()), false)
$$;
create or replace function public.set_my_email_pref(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'Sign in first'; end if;
  insert into public.email_prefs (user_id, off) values (auth.uid(), not p_on)
  on conflict (user_id) do update set off = excluded.off;
end $$;

-- Teacher settings
create or replace function public.admin_email_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_sched boolean := false; v_t date := public.today_local();
begin
  if not public.is_admin() then raise exception 'Teachers only'; end if;
  begin
    execute 'select exists (select 1 from cron.job where jobname = ''zoomology-qotd-email'' and active)' into v_sched;
  exception when others then v_sched := false; end;
  return jsonb_build_object(
    'on', (select email_on from public.settings where id = 1),
    'hour', (select email_hour from public.settings where id = 1),
    'tz', (select tz from public.settings where id = 1),
    'site', (select site_url from public.email_config where id = 1),
    'scheduler', v_sched,
    'students', (select count(*) from auth.users u where not coalesce(u.is_anonymous, false) and u.email is not null),
    'off', (select count(*) from public.email_prefs where off),
    'sent', (select count(*) from public.email_log where d = v_t and status = 'sent'),
    'failed', (select count(*) from public.email_log where d = v_t and status = 'failed'),
    'error', (select error from public.email_log where status = 'failed' and d >= v_t - 1 order by at desc limit 1),
    'has_qotd', exists (select 1 from public.qotd where d = v_t));
end $$;
create or replace function public.save_email_settings(p_on boolean, p_hour int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Teachers only'; end if;
  if p_hour not between 0 and 21 then raise exception 'Pick an hour between 0 and 21'; end if;
  update public.settings set email_on = p_on, email_hour = p_hour where id = 1;
end $$;

do $$
declare f text;
begin
  foreach f in array array['email_pending()', 'email_due()', 'email_tick()', 'email_claim(text,integer)', 'email_done(text,date,jsonb)',
    'email_unsubscribe(uuid)', 'my_email_pref()', 'set_my_email_pref(boolean)', 'admin_email_status()', 'save_email_settings(boolean,integer)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.email_claim(text, int), public.email_done(text, date, jsonb), public.email_unsubscribe(uuid) to anon, authenticated;
grant execute on function public.my_email_pref(), public.set_my_email_pref(boolean), public.admin_email_status(), public.save_email_settings(boolean, int) to authenticated;

-- Schedule: check every 5 minutes. Harmless while emails are switched off.
-- (If this step can't run, everything above still installs, and /admin -> Settings says the timer is off.)
do $$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('zoomology-qotd-email', '*/5 * * * *', 'select public.email_tick()');
exception when others then
  raise warning 'Email timer not started: %. Turn on pg_cron and pg_net under Database -> Extensions, then run this file again.', sqlerrm;
end $$;
