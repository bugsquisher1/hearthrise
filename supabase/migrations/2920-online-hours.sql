-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2920-online-hours.sql — HOURS WITH THE GAME OPEN, one running total an account (Tyler 2026-12-25: "the more hours spent online the
-- higher rank").
--
-- STATUS: supabase/migration-notes/2920-online-hours.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): it moves no value. The hours choose a Discord role (2921) and nothing in the game reads them.
-- ORDER: the sequence in this file's name. It restates no body.
--
-- WHAT COUNTS. Every open page says it is there about once a minute, hidden tab or not (hr_social_state's stamp in social_presence). Every five minutes
--   hr_online_count reads who said so in the last two and gives each of those accounts five minutes. No save, no settle and no page does anything more
--   than it did. Two devices at once are one account, once.
-- TWO TOTALS. open_min is everything. ranked_min is at most twelve hours a day (UTC), so a page left open all day counts no more than a long day's play.
-- NOBODY WRITES IT but this job: no page sends a number, and no request role reads or writes the table.
-- THE HOURS FROM BEFORE. Nothing counted them, but an open page renews its sign-in about once an hour and auth.refresh_tokens keeps every renewal. Two
--   renewals of one sign-in up to 66 minutes apart are time with the page open; the last one before a longer gap counts as half an hour. Signing
--   out drops a sign-in and its renewals with it, so this can only be too low: 0 here is not "never played". An account that already has a row is
--   left alone, so a second apply adds nothing.
-- COST. One statement every five minutes: a read of social_presence (a row an account) and one small row written for each account online.
-- EDGE: hr-accrue does not move. CLIENT: either order.
-- REVERSIBLE: unschedule hr-online-count; drop function public.hr_online_count(uuid); drop table public.hr_online_time; delete its hr_account_data_map row.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.social_presence') is null or to_regclass('public.hr_account_data_map') is null then raise exception 'PRECONDITION: social_presence and hr_account_data_map come first'; end if;
end $mig$;

create table if not exists public.hr_online_time (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  open_min    bigint not null default 0 check (open_min >= 0),
  ranked_min  bigint not null default 0 check (ranked_min between 0 and open_min),
  day         date not null,
  day_min     int not null default 0 check (day_min >= 0),
  counted_at  timestamptz not null
) with (fillfactor = 70);
alter table public.hr_online_time enable row level security;
revoke all on public.hr_online_time from public, anon, authenticated, service_role;
comment on table public.hr_online_time is
  '2920-online-hours.sql: minutes an account had the game open, counted by hr_online_count every five minutes. ranked_min: at most 720 of a day''s.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_online_time', 'user_id', 'fk', 'own', '{}', '{}', 'How long the player has had the game open. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- five minutes to every account whose page said it is open in the last two; how many. p_only: this account alone (the self-check's)
create or replace function public.hr_online_count(p_only uuid default null)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_step constant int := 5; c_day constant int := 720;
  v_day date := (now() at time zone 'UTC')::date; v_n int;
begin
  insert into public.hr_online_time as t (user_id, open_min, ranked_min, day, day_min, counted_at)
    select sp.user_id, c_step, c_step, v_day, c_step, now() from public.social_presence sp where sp.seen_at > now() - interval '2 minutes' and sp.seen_at <= now() + interval '1 minute'
       and (p_only is null or sp.user_id = p_only)
  on conflict (user_id) do update set
      open_min = t.open_min + c_step,
      ranked_min = t.ranked_min + least(c_step, greatest(0, c_day - case when t.day = excluded.day then t.day_min else 0 end)),
      day_min = case when t.day = excluded.day then t.day_min else 0 end + c_step,
      day = excluded.day, counted_at = excluded.counted_at
    where t.counted_at < now() - interval '4 minutes';   -- run twice, it counts once
  get diagnostics v_n = row_count;
  return v_n;
end $fn$;
revoke all on function public.hr_online_count(uuid) from public, anon, authenticated, service_role;

-- ── the hours from before this file ──
do $mig$
begin
  if to_regclass('auth.refresh_tokens') is null then raise notice '2920: no auth.refresh_tokens here; every account starts at 0'; return; end if;
  execute $q$
    insert into public.hr_online_time (user_id, open_min, ranked_min, day, day_min, counted_at)
    with renewed as (
      select r.user_id::uuid as u, r.created_at as at, lead(r.created_at) over (partition by r.session_id order by r.created_at, r.id) as next
        from auth.refresh_tokens r where r.user_id is not null and r.session_id is not null and r.created_at <= now()),
    open_at as (
      select x.u, range_agg(tstzrange(x.at, case when x.next - x.at <= interval '66 minutes' then x.next else least(now(), x.at + interval '30 minutes') end, '[)')) as spans from renewed x group by x.u),
    days as (
      select o.u, d.d::date as day, round(sum(extract(epoch from least(upper(s.s), d.d + interval '1 day') - greatest(lower(s.s), d.d))) / 60)::int as mins
        from open_at o cross join lateral unnest(o.spans) s(s)
        cross join lateral generate_series(date_trunc('day', lower(s.s), 'UTC'), upper(s.s), interval '1 day') d(d)
       where least(upper(s.s), d.d + interval '1 day') > greatest(lower(s.s), d.d) group by o.u, d.d)
    select d.u, sum(d.mins), sum(least(d.mins, 720)), max(d.day), (array_agg(d.mins order by d.day desc))[1], now() - interval '1 hour'
      from days d join auth.users a on a.id = d.u group by d.u
    on conflict (user_id) do nothing $q$;
end $mig$;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '2920: pg_cron absent here; hr-online-count is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-online-count', '3-58/5 * * * *', 'select public.hr_online_count()');
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────────
do $chk$
declare
  c_on constant uuid := '00000920-0000-4000-a000-000000002920'; c_off constant uuid := '00000920-0000-4000-a000-000000002921';
  v_role text; t public.hr_online_time;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.hr_online_time', 'select, insert, update, delete') or has_function_privilege(v_role, 'public.hr_online_count(uuid)', 'execute') then
      raise exception '2920 §4: % reaches the hours', v_role; end if;
  end loop;
  begin
    insert into auth.users (id) values (c_on), (c_off) on conflict (id) do nothing;
    insert into public.social_presence (user_id, slot, seen_at) values (c_on, 0, now() - interval '55 seconds'), (c_off, 0, now() - interval '3 minutes');
    perform public.hr_online_count(c_on); perform public.hr_online_count(c_on); perform public.hr_online_count(c_off);
    if exists (select 1 from public.hr_online_time where user_id = c_off) then raise exception '2920 §4: a closed page was counted'; end if;
    select * into t from public.hr_online_time where user_id = c_on;
    if (t.open_min, t.ranked_min) is distinct from (5::bigint, 5::bigint) then raise exception '2920 §4: two runs at once gave % minutes', t.open_min; end if;
    update public.hr_online_time set open_min = 1000, ranked_min = 718, day_min = 718, counted_at = now() - interval '5 minutes' where user_id = c_on;
    perform public.hr_online_count(c_on);
    select * into t from public.hr_online_time where user_id = c_on;
    if (t.open_min, t.ranked_min, t.day_min) is distinct from (1005::bigint, 720::bigint, 723) then raise exception '2920 §4: past twelve hours the row reads %', to_jsonb(t); end if;
    update public.hr_online_time set day = day - 1, counted_at = now() - interval '5 minutes' where user_id = c_on;
    perform public.hr_online_count(c_on);
    select * into t from public.hr_online_time where user_id = c_on;
    if (t.open_min, t.ranked_min, t.day_min) is distinct from (1010::bigint, 725::bigint, 5) then raise exception '2920 §4: a new day reads %', to_jsonb(t); end if;
    raise exception using errcode = 'HRC20', message = '2920 §4 complete - rolling back';
  exception when sqlstate 'HRC20' then null;
  end;
  if exists (select 1 from auth.users where id in (c_on, c_off)) then raise exception '2920 §4: LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '2920: hours with the game open are counted, twelve a day toward a rank';
end $chk$;
