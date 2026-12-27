-- =====================================================================
-- Zoomology update, 27 Dec 2026
-- Paste ALL of this into Supabase -> SQL Editor -> New query -> Run.
-- Keeps every question, score and party you already have. Safe to run twice.
--   1. Blue points for the question of the day, and an email to you at every 10
--   2. The Students tab in /admin: who is online now, everyone's points, and an edit button for them
-- =====================================================================

-- =====================================================================
-- Blue points: 1 for every question of the day answered right on its own day
-- =====================================================================
alter table public.qotd_answers add column if not exists live boolean;
update public.qotd_answers set live = ((created_at at time zone (select tz from public.settings where id = 1))::date = d) where live is null;
alter table public.qotd_answers alter column live set default false;
alter table public.qotd_answers alter column live set not null;

-- What the teacher adds or takes away by hand, e.g. points from before the website.
create table if not exists public.point_extra (
  user_id uuid primary key references auth.users on delete cascade,
  extra int not null
);
alter table public.point_extra enable row level security;
revoke all on public.point_extra from public, anon, authenticated;

create or replace function public.blue_points(p_uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, (select count(*)::int from public.qotd_answers where user_id = p_uid and correct and live)
                     + coalesce((select extra from public.point_extra where user_id = p_uid), 0))
$$;

-- One row per "10 more points" email, so the teacher is never told twice about the same milestone.
create table if not exists public.point_log (
  user_id uuid not null references auth.users on delete cascade,
  points int not null check (points > 0 and points % 10 = 0),
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  tries int not null default 1,
  error text,
  at timestamptz not null default now(),
  primary key (user_id, points)
);
-- 'skipped' = points typed in by the teacher, so there is nothing to email about
alter table public.point_log drop constraint if exists point_log_status_check;
alter table public.point_log add constraint point_log_status_check check (status in ('sending', 'sent', 'failed', 'skipped'));
alter table public.point_log enable row level security;
revoke all on public.point_log from public, anon, authenticated;

-- Milestones the teacher hasn't been emailed about yet. Google accounts only: a guest has no name.
create or replace function public.points_pending() returns table (user_id uuid, name text, email text, points int, total int)
language sql stable security definer set search_path = public as $$
  select u.id, coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(btrim(u.raw_user_meta_data ->> 'name'), ''), nullif(p.display_name, ''), split_part(u.email, '@', 1)),
         u.email::text, m, t.n
    from auth.users u
    cross join lateral (select public.blue_points(u.id) as n) t
    left join public.profiles p on p.id = u.id
    cross join lateral generate_series(10, t.n, 10) m
    left join public.point_log l on l.user_id = u.id and l.points = m
   where not coalesce(u.is_anonymous, false) and u.email is not null
     and (l.user_id is null or (l.status = 'failed' and l.tries < 5)
          or (l.status = 'sending' and l.tries < 5 and l.at < now() - interval '10 minutes'))
   order by u.id, m
$$;

create or replace function public.points_claim(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if p_key is null or p_key is distinct from (select key from public.email_config where id = 1) then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(711002);
  if not exists (select 1 from public.admins) then return jsonb_build_object('teachers', '[]'::jsonb, 'items', '[]'::jsonb); end if;
  with pick as (select * from public.points_pending() limit 20),
       logged as (insert into public.point_log as l (user_id, points) select pick.user_id, pick.points from pick
                  on conflict (user_id, points) do update set status = 'sending', tries = l.tries + 1, at = now() returning 1)
  select coalesce(jsonb_agg(jsonb_build_object('id', pick.user_id, 'name', pick.name, 'email', pick.email, 'points', pick.points, 'total', pick.total)), '[]') into v from pick;
  return jsonb_build_object('teachers', (select jsonb_agg(email) from public.admins), 'items', v, 'site', (select site_url from public.email_config where id = 1));
end $$;

create or replace function public.points_done(p_key text, p_results jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_key is null or p_key is distinct from (select key from public.email_config where id = 1) then raise exception 'not allowed'; end if;
  update public.point_log l set status = case when (r ->> 'ok')::boolean then 'sent' else 'failed' end, error = left(r ->> 'error', 300), at = now()
    from jsonb_array_elements(p_results) r where l.user_id = (r ->> 'id')::uuid and l.points = (r ->> 'points')::int;
end $$;

-- Asks the website to send the email. Runs the moment someone reaches a milestone, and every 5 minutes as a safety net.
create or replace function public.points_tick() returns void
language plpgsql security definer set search_path = public as $$
declare c public.email_config;
begin
  if not exists (select 1 from public.points_pending()) then return; end if;
  select * into c from public.email_config where id = 1;
  perform net.http_post(url := rtrim(c.site_url, '/') || '/api/points-email', body := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json', 'x-email-key', c.key), timeout_milliseconds := 60000);
end $$;

create or replace function public.get_qotd(p_d date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_d date := coalesce(p_d, public.today_local()); v_q public.qotd; v_a public.qotd_answers;
begin
  if v_d > public.today_local() then return null; end if;
  select * into v_q from public.qotd where d = v_d;
  if not found then return null; end if;
  select * into v_a from public.qotd_answers where user_id = auth.uid() and d = v_d;
  return jsonb_build_object('d', v_d, 'stem', v_q.stem, 'image_url', v_q.image_url, 'source', v_q.source,
    'options', (select jsonb_agg(jsonb_build_object('key', o ->> 'key', 'text', o ->> 'text') order by o ->> 'key')
                  from jsonb_array_elements(v_q.options) o),
    'answered', case when v_a.choice is null then null
                else public.qotd_reveal(v_d, v_a.choice) || jsonb_build_object('point', v_a.correct and v_a.live) end);
end $$;

create or replace function public.answer_qotd(p_d date, p_choice text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_q public.qotd; v_a public.qotd_answers; v_new boolean;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_d > public.today_local() then raise exception 'Not out yet'; end if;
  select * into v_q from public.qotd where d = p_d;
  if not found then raise exception 'No question for that day'; end if;
  if p_choice not in ('A', 'B', 'C', 'D') then raise exception 'Pick A, B, C or D'; end if;
  insert into public.qotd_answers (user_id, d, choice, correct, live)
  values (auth.uid(), p_d, p_choice, p_choice = v_q.correct, p_d = public.today_local()) on conflict do nothing;
  v_new := found;
  select * into v_a from public.qotd_answers where user_id = auth.uid() and d = p_d;
  if v_new and v_a.correct and v_a.live and public.blue_points(auth.uid()) % 10 = 0 then
    begin perform public.points_tick(); exception when others then null; end;  -- an email problem must never stop an answer
  end if;
  return public.qotd_reveal(p_d, v_a.choice) || jsonb_build_object('point', v_a.correct and v_a.live);
end $$;

create or replace function public.my_points() returns int
language sql stable security definer set search_path = public as $$ select public.blue_points(auth.uid()) $$;

-- =====================================================================
-- Who's on the site right now (Google accounts only, visible to teachers only)
-- =====================================================================
create table if not exists public.presence (
  user_id uuid primary key references auth.users on delete cascade,
  at timestamptz not null default now()
);
alter table public.presence enable row level security;
revoke all on public.presence from public, anon, authenticated;

-- The site calls this every 45 seconds while a signed-in student has it open on screen.
create or replace function public.ping() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return; end if;
  insert into public.presence (user_id) values (auth.uid()) on conflict (user_id) do update set at = now();
end $$;

create or replace function public.admin_students() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Teachers only'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('email', s.email, 'name', s.name, 'avatar', s.avatar, 'online', s.online, 'seen', s.seen,
                     'points', s.points, 'teacher', s.teacher, 'emailed', s.emailed) order by s.online desc, s.points desc, s.seen desc nulls last)
      from (select u.email,
                   coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(btrim(u.raw_user_meta_data ->> 'name'), ''), nullif(p.display_name, ''), split_part(u.email, '@', 1)) as name,
                   coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture') as avatar,
                   coalesce(r.at > now() - interval '100 seconds', false) as online,
                   greatest(r.at, u.last_sign_in_at) as seen,
                   public.blue_points(u.id) as points,
                   exists (select 1 from public.admins a where lower(a.email) = lower(u.email)) as teacher,
                   (select coalesce(max(l.points), 0) from public.point_log l where l.user_id = u.id and l.status = 'sent') as emailed
              from auth.users u
              left join public.profiles p on p.id = u.id
              left join public.presence r on r.user_id = u.id
             where not coalesce(u.is_anonymous, false) and u.email is not null) s), '[]');
end $$;

-- The teacher types a student's new total. Never sends an email: milestones up to the new total are
-- marked as skipped, and any above it are cleared so they count again when the student really gets there.
create or replace function public.admin_set_points(p_email text, p_total int) returns int
language plpgsql security definer set search_path = public as $$
declare v_uid uuid; v_got int;
begin
  if not public.is_admin() then raise exception 'Teachers only'; end if;
  if p_total is null or p_total not between 0 and 9999 then raise exception 'Type a number from 0 to 9999'; end if;
  select id into v_uid from auth.users where lower(email) = lower(p_email) and not coalesce(is_anonymous, false) limit 1;
  if v_uid is null then raise exception 'No account with that email'; end if;
  perform pg_advisory_xact_lock(711002);
  select count(*) into v_got from public.qotd_answers where user_id = v_uid and correct and live;
  insert into public.point_extra (user_id, extra) values (v_uid, p_total - v_got) on conflict (user_id) do update set extra = excluded.extra;
  delete from public.point_log where user_id = v_uid and points > p_total;
  insert into public.point_log (user_id, points, status) select v_uid, m, 'skipped' from generate_series(10, p_total, 10) m on conflict do nothing;
  return public.blue_points(v_uid);
end $$;

do $$
declare f text;
begin
  foreach f in array array['admin_set_points(text,integer)', 'blue_points(uuid)', 'points_pending()', 'points_tick()', 'points_claim(text)', 'points_done(text,jsonb)',
    'my_points()', 'ping()', 'admin_students()', 'get_qotd(date)', 'answer_qotd(date,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.points_claim(text), public.points_done(text, jsonb) to anon, authenticated;
grant execute on function public.my_points(), public.ping(), public.admin_students(), public.admin_set_points(text, int), public.get_qotd(date), public.answer_qotd(date, text) to authenticated;

do $$
begin
  perform cron.schedule('zoomology-points-email', '*/5 * * * *', 'select public.points_tick()');
exception when others then
  raise warning 'Points email timer not started: %. Emails still go out the moment a milestone is reached.', sqlerrm;
end $$;
