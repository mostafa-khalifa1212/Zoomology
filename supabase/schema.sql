-- =====================================================================
-- Zoomology — database schema for Supabase
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Then run seed.sql, then add your teacher email (bottom of README).
-- Safe to re-run: functions and policies are replaced.
-- =====================================================================

-- ---------- settings (one row) ----------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  per_day int not null default 7 check (per_day in (5, 7)),
  secs int not null default 25 check (secs between 10 and 90),
  tz text not null default 'Africa/Cairo',
  epoch date not null default '2026-12-21'
);
insert into public.settings (id) values (1) on conflict do nothing;

-- ---------- teachers ----------
create table if not exists public.admins (email text primary key);

-- ---------- player profile ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(display_name) between 1 and 24),
  created_at timestamptz not null default now()
);

-- ---------- daily number questions ----------
create table if not exists public.questions (
  id text primary key default ('q' || substr(md5(random()::text || clock_timestamp()::text), 1, 10)),
  prompt text not null check (char_length(prompt) between 3 and 400),
  answer double precision not null,
  unit text not null default '',
  scale text not null default 'rel' check (scale in ('log', 'rel', 'abs')),
  tol double precision not null check (tol > 0),
  explanation text not null default '',
  category text not null default 'General',
  pin_date date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_sets (
  d date primary key,
  question_ids text[] not null,
  secs int not null,
  created_at timestamptz not null default now()
);

create table if not exists public.attempts (
  user_id uuid not null references auth.users on delete cascade,
  d date not null,
  idx int not null,
  question_id text not null,
  guess double precision,
  points int not null,
  ms int,
  created_at timestamptz not null default now(),
  primary key (user_id, d, idx)
);

create table if not exists public.results (
  user_id uuid not null references auth.users on delete cascade,
  d date not null,
  total int not null,
  max int not null,
  squares int[] not null,
  live boolean not null,           -- true when played on the day itself (counts for streaks)
  finished_at timestamptz not null default now(),
  primary key (user_id, d)
);

-- ---------- question of the day (MCQ) ----------
create table if not exists public.qotd (
  d date primary key,
  stem text not null,
  image_url text,
  options jsonb not null,          -- [{"key":"A","text":"…","why":"why it's wrong"}, …]
  correct text not null check (correct in ('A', 'B', 'C', 'D')),
  explanation text not null default '',
  source text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.qotd_answers (
  user_id uuid not null references auth.users on delete cascade,
  d date not null references public.qotd (d) on delete cascade,
  choice text not null check (choice in ('A', 'B', 'C', 'D')),
  correct boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, d)
);

-- ---------- parties ----------
create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.party_members (
  party_id uuid not null references public.parties on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  joined_at timestamptz not null default now(),
  primary key (party_id, user_id)
);
create index if not exists party_members_user on public.party_members (user_id);

-- ---------- guest → Google account hand-over ----------
create table if not exists public.merge_tokens (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Helpers
-- =====================================================================
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     and exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'))
$$;

create or replace function public.today_local() returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone (select tz from public.settings where id = 1))::date
$$;

create or replace function public.zscore(p_scale text, p_tol float8, p_ans float8, p_g float8) returns int
language plpgsql immutable as $$
declare x float8;
begin
  if p_g is null or p_g = 'NaN'::float8 or p_g in ('Infinity'::float8, '-Infinity'::float8) then return 0; end if;
  if p_scale = 'log' then
    if p_g <= 0 or p_ans <= 0 then return 0; end if;
    x := abs(log(p_g / p_ans)) / log(greatest(1.01, p_tol));
  elsif p_scale = 'abs' then
    x := abs(p_g - p_ans) / p_tol;
  else
    x := abs(p_g - p_ans) / greatest(abs(p_ans), 1e-12) / p_tol;
  end if;
  return round(100 * power(greatest(0, 1 - x), 1.4))::int;
end $$;

create or replace function public.is_member(p_party uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.party_members where party_id = p_party and user_id = auth.uid())
$$;

create or replace function public.user_streak(p_uid uuid) returns int
language sql stable security definer set search_path = public as $$
  with r as (select d from public.results where user_id = p_uid and live),
       g as (select d, d - (row_number() over (order by d))::int as grp from r),
       s as (select max(d) as e, count(*)::int as n from g group by grp)
  select coalesce((select n from s where e >= public.today_local() - 1 order by e desc limit 1), 0)
$$;

-- Never hard-delete a question that has been used in a slide
create or replace function public.guard_question_delete() returns trigger
language plpgsql as $$
begin
  if exists (select 1 from public.daily_sets where old.id = any (question_ids)) then
    raise exception 'This question was already used in a daily slide. Switch it off instead of deleting it.';
  end if;
  return old;
end $$;
drop trigger if exists guard_question_delete on public.questions;
create trigger guard_question_delete before delete on public.questions
  for each row execute function public.guard_question_delete();

-- =====================================================================
-- Daily slide
-- =====================================================================
create or replace function public.compute_set(p_d date) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare s public.settings; v_out text[] := '{}'; v_free text[]; v_cnt int; v_k int;
begin
  select * into s from public.settings where id = 1;
  select coalesce(array_agg(id order by created_at, id), '{}') into v_out
    from (select id, created_at from public.questions where active and pin_date = p_d order by created_at, id limit s.per_day) p;
  select coalesce(array_agg(id order by md5(id || 'zoomology'), id), '{}') into v_free
    from public.questions where active and pin_date is null;
  v_cnt := coalesce(array_length(v_free, 1), 0);
  if v_cnt > 0 then
    v_k := (((p_d - s.epoch) * s.per_day) % v_cnt + v_cnt) % v_cnt;
    for i in 0 .. v_cnt - 1 loop
      exit when coalesce(array_length(v_out, 1), 0) >= s.per_day;
      v_out := v_out || v_free[((v_k + i) % v_cnt) + 1];
    end loop;
  end if;
  return v_out;
end $$;

create or replace function public.get_daily(p_d date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t date := public.today_local(); v_d date := coalesce(p_d, v_t); s public.settings;
        v_ids text[]; v_secs int; v_qs jsonb; v_att jsonb; v_res jsonb;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into s from public.settings where id = 1;
  if v_d > v_t then raise exception 'That slide is not out yet'; end if;
  if v_d < s.epoch then raise exception 'There was no slide on that day'; end if;

  select ds.question_ids, ds.secs into v_ids, v_secs from public.daily_sets ds where ds.d = v_d;
  if v_ids is null then
    v_ids := public.compute_set(v_d);
    if coalesce(array_length(v_ids, 1), 0) = 0 then raise exception 'No questions are switched on yet'; end if;
    insert into public.daily_sets (d, question_ids, secs) values (v_d, v_ids, s.secs) on conflict (d) do nothing;
    select ds.question_ids, ds.secs into v_ids, v_secs from public.daily_sets ds where ds.d = v_d;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('idx', x.n - 1, 'prompt', q.prompt, 'unit', q.unit,
           'scale', q.scale, 'category', q.category) order by x.n), '[]')
    into v_qs
    from unnest(v_ids) with ordinality as x(id, n) join public.questions q on q.id = x.id;

  select coalesce(jsonb_agg(jsonb_build_object('idx', a.idx, 'guess', a.guess, 'points', a.points, 'ms', a.ms,
           'answer', q.answer, 'explanation', q.explanation, 'tol', q.tol, 'scale', q.scale) order by a.idx), '[]')
    into v_att
    from public.attempts a join public.questions q on q.id = a.question_id
   where a.user_id = auth.uid() and a.d = v_d;

  select to_jsonb(r) - 'user_id' into v_res from public.results r where r.user_id = auth.uid() and r.d = v_d;

  return jsonb_build_object('d', v_d, 'today', v_t, 'num', (v_d - s.epoch) + 1, 'secs', v_secs,
                            'questions', v_qs, 'attempts', v_att, 'result', v_res);
end $$;

create or replace function public.submit_guess(p_d date, p_idx int, p_guess double precision, p_ms int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_ids text[]; v_q public.questions; v_n int; v_done int; v_res jsonb; v_a public.attempts;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  select question_ids into v_ids from public.daily_sets where d = p_d;
  if v_ids is null then raise exception 'Unknown slide'; end if;
  v_n := array_length(v_ids, 1);
  if p_idx < 0 or p_idx >= v_n then raise exception 'Unknown question'; end if;
  select * into v_q from public.questions where id = v_ids[p_idx + 1];

  if p_guess is not null and (p_guess = 'NaN'::float8 or p_guess in ('Infinity'::float8, '-Infinity'::float8)) then
    p_guess := null;
  end if;
  insert into public.attempts (user_id, d, idx, question_id, guess, points, ms)
  values (v_uid, p_d, p_idx, v_q.id, p_guess, public.zscore(v_q.scale, v_q.tol, v_q.answer, p_guess),
          least(greatest(coalesce(p_ms, 0), 0), 600000))
  on conflict do nothing;
  select * into v_a from public.attempts where user_id = v_uid and d = p_d and idx = p_idx;

  select count(*) into v_done from public.attempts where user_id = v_uid and d = p_d;
  if v_done >= v_n then
    insert into public.results (user_id, d, total, max, squares, live)
    select v_uid, p_d, sum(points), v_n * 100, array_agg(points order by idx), p_d = public.today_local()
      from public.attempts where user_id = v_uid and d = p_d
    on conflict (user_id, d) do nothing;
  end if;
  select to_jsonb(r) - 'user_id' into v_res from public.results r where r.user_id = v_uid and r.d = p_d;

  return jsonb_build_object('idx', p_idx, 'guess', v_a.guess, 'points', v_a.points, 'ms', v_a.ms,
                            'answer', v_q.answer, 'explanation', v_q.explanation, 'tol', v_q.tol,
                            'scale', v_q.scale, 'result', v_res);
end $$;

create or replace function public.my_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  with r as (select d from public.results where user_id = auth.uid() and live),
       g as (select d, d - (row_number() over (order by d))::int as grp from r),
       s as (select max(d) as e, count(*)::int as n from g group by grp)
  select jsonb_build_object(
    'today', public.today_local(),
    'epoch', (select epoch from public.settings where id = 1),
    'name', (select display_name from public.profiles where id = auth.uid()),
    'streak', coalesce((select n from s where e >= public.today_local() - 1 order by e desc limit 1), 0),
    'best', coalesce((select max(n) from s), 0),
    'played', (select count(*) from public.results where user_id = auth.uid()),
    'live_days', (select count(*) from r),
    'bull', exists (select 1 from public.attempts where user_id = auth.uid() and points >= 95),
    'fast', exists (select 1 from public.attempts where user_id = auth.uid() and points >= 80 and ms < 5000),
    'sharp', exists (select 1 from public.results where user_id = auth.uid() and 50 <= all (squares)),
    'club', exists (select 1 from public.results where user_id = auth.uid() and total >= 0.857 * max),
    'qotd_right', (select count(*) from public.qotd_answers where user_id = auth.uid() and correct),
    'history', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'total', total, 'max', max, 'squares', squares, 'live', live) order by d desc)
                           from public.results where user_id = auth.uid()), '[]'),
    'qotd_history', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'correct', correct))
                                from public.qotd_answers where user_id = auth.uid()), '[]'),
    'qotd_dates', coalesce((select jsonb_agg(d order by d desc) from public.qotd where d <= public.today_local()), '[]')
  )
$$;

create or replace function public.set_my_name(p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  p_name := btrim(p_name);
  if char_length(p_name) not between 1 and 24 then raise exception 'Names must be 1–24 characters'; end if;
  insert into public.profiles (id, display_name) values (auth.uid(), p_name)
  on conflict (id) do update set display_name = excluded.display_name;
end $$;

-- =====================================================================
-- Question of the day
-- =====================================================================
create or replace function public.qotd_reveal(p_d date, p_choice text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'choice', p_choice,
    'correct', p_choice = q.correct,
    'correct_key', q.correct,
    'explanation', q.explanation,
    'whys', (select jsonb_object_agg(o ->> 'key', coalesce(o ->> 'why', '')) from jsonb_array_elements(q.options) o),
    'stats', (select jsonb_build_object('n', count(*), 'right', count(*) filter (where correct),
                       'by', coalesce(jsonb_object_agg(choice, c) filter (where choice is not null), '{}'))
                from (select choice, correct, count(*) over (partition by choice) as c from public.qotd_answers where d = p_d) z))
  from public.qotd q where q.d = p_d
$$;

-- =====================================================================
-- Parties
-- =====================================================================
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

create or replace function public.party_info(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'code', p.code, 'name', p.name,
           'members', (select count(*) from public.party_members m where m.party_id = p.id),
           'is_member', public.is_member(p.id),
           'my_name', (select display_name from public.party_members m where m.party_id = p.id and m.user_id = auth.uid()),
           'is_owner', p.created_by = auth.uid())
  from public.parties p where p.code = lower(btrim(p_code))
$$;

create or replace function public.join_party(p_code text, p_display text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.parties;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  p_display := btrim(p_display);
  if char_length(p_display) not between 1 and 24 then raise exception 'Your name must be 1–24 characters'; end if;
  select * into v from public.parties where code = lower(btrim(p_code));
  if not found then raise exception 'That party link does not exist'; end if;
  if not public.is_member(v.id) and (select count(*) from public.party_members where party_id = v.id) >= 300 then
    raise exception 'This party is full';
  end if;
  insert into public.party_members (party_id, user_id, display_name) values (v.id, auth.uid(), p_display)
  on conflict (party_id, user_id) do update set display_name = excluded.display_name;
  return jsonb_build_object('id', v.id, 'code', v.code, 'name', v.name);
end $$;

create or replace function public.leave_party(p_party uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.party_members where party_id = p_party and user_id = auth.uid()
$$;

create or replace function public.kick_member(p_party uuid, p_member text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.parties where id = p_party and (created_by = auth.uid() or public.is_admin())) then
    raise exception 'Only the party creator can remove people';
  end if;
  delete from public.party_members where party_id = p_party and md5(user_id::text || party_id::text) = p_member;
end $$;

-- Members' results for a day + 7-day totals. Member ids are hashed so real user ids never leave the server.
create or replace function public.party_board(p_party uuid, p_d date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_t date := public.today_local(); v_d date := coalesce(p_d, public.today_local()); v public.parties;
begin
  if not public.is_member(p_party) and not public.is_admin() then raise exception 'Join this party to see its board'; end if;
  select * into v from public.parties where id = p_party;
  return jsonb_build_object(
    'id', v.id, 'code', v.code, 'name', v.name, 'd', v_d, 'today', v_t, 'is_owner', v.created_by = auth.uid(),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'mid', md5(m.user_id::text || m.party_id::text),
               'name', m.display_name,
               'me', m.user_id = auth.uid(),
               'total', r.total, 'max', r.max, 'squares', r.squares,
               'qotd', qa.correct,
               'streak', public.user_streak(m.user_id),
               'week', (select coalesce(sum(total), 0) from public.results w
                         where w.user_id = m.user_id and w.d between v_t - 6 and v_t and w.live))
             order by r.total desc nulls last, m.display_name)
        from public.party_members m
        left join public.results r on r.user_id = m.user_id and r.d = v_d
        left join public.qotd_answers qa on qa.user_id = m.user_id and qa.d = v_d
       where m.party_id = p_party), '[]'));
end $$;

create or replace function public.my_parties_today() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.party_board(m.party_id, null) order by m.joined_at desc), '[]')
    from public.party_members m where m.user_id = auth.uid()
$$;

-- =====================================================================
-- Guest → Google account: move a guest's progress into the account
-- =====================================================================
create or replace function public.create_merge_token() returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null or not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return null; end if;
  delete from public.merge_tokens where user_id = auth.uid() or created_at < now() - interval '1 day';
  insert into public.merge_tokens (user_id) values (auth.uid()) returning token into v;
  return v;
end $$;

create or replace function public.redeem_merge_token(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_old uuid; v_new uuid := auth.uid();
begin
  if v_new is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'Sign in first'; end if;
  delete from public.merge_tokens where token = p_token and created_at > now() - interval '1 hour' returning user_id into v_old;
  if v_old is null or v_old = v_new then return jsonb_build_object('merged', false); end if;
  if not exists (select 1 from auth.users where id = v_old and is_anonymous) then return jsonb_build_object('merged', false); end if;

  update public.attempts a set user_id = v_new
   where a.user_id = v_old and not exists (select 1 from public.attempts b where b.user_id = v_new and b.d = a.d);
  update public.results a set user_id = v_new
   where a.user_id = v_old and not exists (select 1 from public.results b where b.user_id = v_new and b.d = a.d);
  update public.qotd_answers a set user_id = v_new
   where a.user_id = v_old and not exists (select 1 from public.qotd_answers b where b.user_id = v_new and b.d = a.d);
  update public.party_members a set user_id = v_new
   where a.user_id = v_old and not exists (select 1 from public.party_members b where b.user_id = v_new and b.party_id = a.party_id);
  update public.parties set created_by = v_new where created_by = v_old;
  insert into public.profiles (id, display_name)
    select v_new, display_name from public.profiles where id = v_old and display_name is not null
  on conflict (id) do update set display_name = coalesce(public.profiles.display_name, excluded.display_name);

  delete from public.attempts where user_id = v_old;
  delete from public.results where user_id = v_old;
  delete from public.qotd_answers where user_id = v_old;
  delete from public.party_members where user_id = v_old;
  delete from public.profiles where id = v_old;
  return jsonb_build_object('merged', true);
end $$;

-- =====================================================================
-- Teacher-only helpers
-- =====================================================================
create or replace function public.admin_preview(p_d date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_ids text[]; v_frozen boolean := false; v_played int := 0;
begin
  if not public.is_admin() then raise exception 'Teachers only'; end if;
  select question_ids into v_ids from public.daily_sets where d = p_d;
  if v_ids is not null then
    v_frozen := true;
    select count(distinct user_id) into v_played from public.attempts where d = p_d;
  else
    v_ids := public.compute_set(p_d);
  end if;
  return jsonb_build_object('d', p_d, 'frozen', v_frozen, 'players', v_played,
    'questions', coalesce((select jsonb_agg(to_jsonb(q) order by x.n)
                             from unnest(v_ids) with ordinality x(id, n) join public.questions q on q.id = x.id), '[]'));
end $$;

create or replace function public.admin_reset_day(p_d date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Teachers only'; end if;
  if exists (select 1 from public.attempts where d = p_d) then
    raise exception 'Someone has already played this day, so its set is locked';
  end if;
  delete from public.daily_sets where d = p_d;
end $$;

create or replace function public.admin_overview() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_admin() then null else jsonb_build_object(
    'today', public.today_local(),
    'started_today', (select count(distinct user_id) from public.attempts where d = public.today_local()),
    'finished_today', (select count(*) from public.results where d = public.today_local()),
    'avg_today', (select round(avg(total)) from public.results where d = public.today_local()),
    'qotd_today', (select count(*) from public.qotd_answers where d = public.today_local()),
    'qotd_right_today', (select count(*) from public.qotd_answers where d = public.today_local() and correct),
    'players_7d', (select count(distinct user_id) from public.attempts where d > public.today_local() - 7),
    'signed_in_players', (select count(*) from auth.users u where not u.is_anonymous and exists (select 1 from public.attempts a where a.user_id = u.id)),
    'parties', (select count(*) from public.parties),
    'questions_on', (select count(*) from public.questions where active),
    'qotd_scheduled_ahead', (select count(*) from public.qotd where d > public.today_local()),
    'next_empty_qotd', (select min(g)::date from generate_series(public.today_local(), public.today_local() + 400, interval '1 day') g
                          where not exists (select 1 from public.qotd q where q.d = g::date))
  ) end
$$;

create or replace function public.admin_qotd_stats(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_admin() then null else coalesce(jsonb_object_agg(d, jsonb_build_object('n', n, 'right', r)), '{}') end
  from (select d, count(*) n, count(*) filter (where correct) r from public.qotd_answers where d between p_from and p_to group by d) z
$$;

-- =====================================================================
-- Row level security
-- =====================================================================
alter table public.settings enable row level security;
alter table public.admins enable row level security;
alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.daily_sets enable row level security;
alter table public.attempts enable row level security;
alter table public.results enable row level security;
alter table public.qotd enable row level security;
alter table public.qotd_answers enable row level security;
alter table public.parties enable row level security;
alter table public.party_members enable row level security;
alter table public.merge_tokens enable row level security;

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles for select using (id = auth.uid() or public.is_admin());

drop policy if exists questions_admin on public.questions;
create policy questions_admin on public.questions for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists daily_sets_admin on public.daily_sets;
create policy daily_sets_admin on public.daily_sets for select using (public.is_admin());

drop policy if exists attempts_own on public.attempts;
create policy attempts_own on public.attempts for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists results_own on public.results;
create policy results_own on public.results for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists qotd_admin on public.qotd;
create policy qotd_admin on public.qotd for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists qotd_answers_own on public.qotd_answers;
create policy qotd_answers_own on public.qotd_answers for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists parties_admin on public.parties;
create policy parties_admin on public.parties for select using (public.is_admin() or public.is_member(id));

drop policy if exists party_members_admin on public.party_members;
create policy party_members_admin on public.party_members for select using (public.is_admin() or user_id = auth.uid());

-- =====================================================================
-- Function permissions: signed-in sessions only (guests sign in anonymously)
-- =====================================================================
do $$
declare f text;
begin
  foreach f in array array[
    'is_admin()', 'today_local()', 'is_member(uuid)', 'user_streak(uuid)', 'compute_set(date)',
    'get_daily(date)', 'submit_guess(date,integer,double precision,integer)', 'my_stats()', 'set_my_name(text)',
    'qotd_reveal(date,text)',
    'create_party(text,text)', 'party_info(text)', 'join_party(text,text)', 'leave_party(uuid)', 'kick_member(uuid,text)',
    'party_board(uuid,date)', 'my_parties_today()', 'create_merge_token()', 'redeem_merge_token(uuid)',
    'admin_preview(date)', 'admin_reset_day(date)', 'admin_overview()', 'admin_qotd_stats(date,date)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- Settings read/save through functions (works even if direct table access is restricted).
create or replace function public.get_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_admin() then null
    else (select jsonb_build_object('per_day', per_day, 'secs', secs, 'tz', tz) from public.settings where id = 1) end;
$$;
create or replace function public.save_settings(p_per_day int, p_secs int, p_tz text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_per_day not in (5, 7) then raise exception 'per_day must be 5 or 7'; end if;
  if p_secs < 10 or p_secs > 90 then raise exception 'secs must be 10-90'; end if;
  if not exists (select 1 from pg_timezone_names where name = p_tz) then raise exception 'unknown time zone'; end if;
  insert into public.settings (id, per_day, secs, tz) values (1, p_per_day, p_secs, p_tz)
    on conflict (id) do update set per_day = excluded.per_day, secs = excluded.secs, tz = excluded.tz;
end $$;
revoke all on function public.get_settings() from public, anon;
revoke all on function public.save_settings(int, int, text) from public, anon;
grant execute on function public.get_settings() to authenticated;
grant execute on function public.save_settings(int, int, text) to authenticated;

revoke execute on function public.compute_set(date) from authenticated;
revoke execute on function public.user_streak(uuid) from authenticated;
revoke execute on function public.qotd_reveal(date, text) from authenticated;

-- Newer Supabase projects don't give signed-in users table access by default, so the teacher area
-- fails with "permission denied for table …". The row level security above still decides who may do what.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.qotd, public.questions to authenticated;
grant select on public.settings, public.profiles, public.daily_sets, public.attempts, public.results,
                public.qotd_answers, public.parties, public.party_members to authenticated;
grant update on public.settings to authenticated;

-- =====================================================================
-- Image storage for question-of-the-day diagrams (public read, teacher write)
-- =====================================================================
insert into storage.buckets (id, name, public) values ('qotd', 'qotd', true) on conflict (id) do nothing;
drop policy if exists qotd_img_insert on storage.objects;
create policy qotd_img_insert on storage.objects for insert to authenticated with check (bucket_id = 'qotd' and public.is_admin());
drop policy if exists qotd_img_update on storage.objects;
create policy qotd_img_update on storage.objects for update to authenticated using (bucket_id = 'qotd' and public.is_admin());
drop policy if exists qotd_img_delete on storage.objects;
create policy qotd_img_delete on storage.objects for delete to authenticated using (bucket_id = 'qotd' and public.is_admin());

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
