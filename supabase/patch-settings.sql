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
