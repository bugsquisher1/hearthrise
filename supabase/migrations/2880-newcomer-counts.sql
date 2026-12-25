-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2880-newcomer-counts.sql — WHERE NEW PLAYERS COME FROM, AND HOW MANY COME BACK
--
-- STATUS: supabase/migration-notes/2880-newcomer-counts.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool;
-- never begin/commit here. Ends with its §6 self-check.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
-- Nothing told how many new accounts return a day, a week or a month later, or which site they came from. No outside tracker is used.
-- §1 hr_came_from(meta): the one word a sign-up sent (src/platform/came-from.js, auth's user_metadata.came_from), from a closed list; none is
--    'direct', a word not on the list is 'other'. A player can forge their own word: it moves a count and nothing else.
-- §2 account_return_days: one row a new account, for 31 days: which of its first 31 days (24 h each, from its own sign-up) it opened the game on,
--    as bits of one integer. No time, address or device. It goes with the account.
-- §3 hr_newcomer_weeks: the totals, by the week of sign-up and the word. Names nobody.
-- An account's sign-up time is profiles.created_at, the row the sign-up writes.
-- §4 hr_newcomers_count(), hourly (pg_cron hr-newcomers): takes in accounts under a day old, marks today's day from character_presence.viewed_at
--    (set only while a page shows the hero, 1184; a hunt with the page closed never counts as coming back), and folds an account 31 days old into
--    the totals, deleting its row. An account older than a day at the first run is never taken in: its earlier days are not known.
-- §5 hr_newcomers(): the report. select * from public.hr_newcomers();  A share is over the accounts old enough for that day (its `_of` column).
--
-- WHO: the owner's SQL only. No client role reaches a table or a function. MOVES NO PLAYER VALUE.
-- COST: nothing on any player's call. Once an hour, one read of 31 days of newcomers by primary key.
-- REVERSIBLE: unschedule hr-newcomers; drop the four functions, the two tables and the one data-map row.
-- ════════════════════════════════════════════════════════════════════════

do $$
begin
  if to_regclass('public.hr_account_data_map') is null or to_regclass('public.character_presence') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'character_presence' and column_name = 'viewed_at') then
    raise exception '2880 PRECONDITION: 1322-account-privacy.sql and 1184-frame-slim.sql first'; end if;
end $$;

-- ── §1 THE WORD ─────────────────────────────────────────────────────────────
create or replace function public.hr_came_from(p_meta jsonb) returns text
language sql immutable set search_path = public, pg_catalog as $fn$
  select case when coalesce(p_meta ->> 'came_from', '') = '' then 'direct'
              when p_meta ->> 'came_from' in ('steam', 'itch', 'reddit', 'discord', 'youtube', 'twitch', 'x', 'tiktok', 'facebook', 'search', 'friend') then p_meta ->> 'came_from'
              else 'other' end
$fn$;

-- ── §2 AN ACCOUNT'S FIRST 31 DAYS ───────────────────────────────────────────
create table if not exists public.account_return_days (
  user_id uuid primary key references auth.users(id) on delete cascade,
  days    integer not null default 0 check (days >= 0)
);
comment on table public.account_return_days is '2880-newcomer-counts.sql: which of its first 31 days a new account opened the game on (bit n = day n). Deleted at 31 days, into hr_newcomer_weeks.';

-- ── §3 THE TOTALS ───────────────────────────────────────────────────────────
create table if not exists public.hr_newcomer_weeks (
  week       date not null,
  came_from  text not null,
  joined     integer not null default 0,
  confirmed  integer not null default 0,
  made_hero  integer not null default 0,
  day_1      integer not null default 0,
  day_2      integer not null default 0,
  day_3      integer not null default 0,
  day_7      integer not null default 0,
  day_30     integer not null default 0,
  after_week integer not null default 0,
  primary key (week, came_from)
);
comment on table public.hr_newcomer_weeks is '2880-newcomer-counts.sql: new accounts by week of sign-up (Monday, UTC) and where they came from, and how many came back. Counts only.';

do $$
declare v_role text; v_tbl text;
begin
  foreach v_tbl in array array['account_return_days', 'hr_newcomer_weeks'] loop
    execute format('alter table public.%I enable row level security', v_tbl);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_tbl);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.%I from %I', v_tbl, v_role); end if;
    end loop;
  end loop;
end $$;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_return_days', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs, for 31 days. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §4 THE HOURLY COUNT ─────────────────────────────────────────────────────
create or replace function public.hr_newcomers_count() returns integer
language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_folded integer;
begin
  insert into public.account_return_days (user_id)
    select p.id from public.profiles p where p.created_at > now() - interval '1 day' on conflict (user_id) do nothing;

  update public.account_return_days r set days = r.days | s.bit
    from (select p.id, 1 << floor(extract(epoch from max(c.viewed_at) - p.created_at) / 86400)::int as bit
            from public.account_return_days d join public.profiles p on p.id = d.user_id join public.character_presence c on c.user_id = d.user_id
           where c.viewed_at >= p.created_at and c.viewed_at < p.created_at + interval '31 days'
           group by p.id, p.created_at) s
   where r.user_id = s.id and r.days & s.bit = 0;

  with gone as (
    delete from public.account_return_days r using auth.users u, public.profiles p
     where u.id = r.user_id and p.id = r.user_id and p.created_at <= now() - interval '31 days'
    returning date_trunc('week', p.created_at at time zone 'UTC')::date as week, public.hr_came_from(to_jsonb(u) -> 'raw_user_meta_data') as came_from,
              to_jsonb(u) ->> 'email_confirmed_at' is not null as confirmed, exists (select 1 from public.player_state s where s.user_id = u.id) as made_hero, r.days)
  insert into public.hr_newcomer_weeks as w (week, came_from, joined, confirmed, made_hero, day_1, day_2, day_3, day_7, day_30, after_week)
    select g.week, g.came_from, count(*), count(*) filter (where g.confirmed), count(*) filter (where g.made_hero),
           count(*) filter (where g.days & (1 << 1) <> 0), count(*) filter (where g.days & (1 << 2) <> 0), count(*) filter (where g.days & (1 << 3) <> 0),
           count(*) filter (where g.days & (1 << 7) <> 0), count(*) filter (where g.days & (1 << 30) <> 0),
           count(*) filter (where g.days >= (1 << 7))
      from gone g group by g.week, g.came_from
  on conflict (week, came_from) do update set joined = w.joined + excluded.joined, confirmed = w.confirmed + excluded.confirmed,
    made_hero = w.made_hero + excluded.made_hero, day_1 = w.day_1 + excluded.day_1, day_2 = w.day_2 + excluded.day_2,
    day_3 = w.day_3 + excluded.day_3, day_7 = w.day_7 + excluded.day_7, day_30 = w.day_30 + excluded.day_30,
    after_week = w.after_week + excluded.after_week;
  get diagnostics v_folded = row_count;
  return v_folded;
end $fn$;

-- ── §5 THE REPORT ───────────────────────────────────────────────────────────
-- A day is in a share only once it is over for that account. after_week: how many opened the game on any day from the eighth on, so far.
create or replace function public.hr_newcomers()
returns table (week date, came_from text, joined bigint, confirmed bigint, made_hero bigint,
               day_1 bigint, day_1_of bigint, day_2 bigint, day_2_of bigint, day_3 bigint, day_3_of bigint,
               day_7 bigint, day_7_of bigint, day_30 bigint, day_30_of bigint, after_week bigint)
language sql stable security definer set search_path = public, pg_catalog as $fn$
  with live as (
    select date_trunc('week', p.created_at at time zone 'UTC')::date as week, public.hr_came_from(to_jsonb(u) -> 'raw_user_meta_data') as came_from, now() - p.created_at as age,
           to_jsonb(u) ->> 'email_confirmed_at' is not null as confirmed, exists (select 1 from public.player_state s where s.user_id = u.id) as made_hero, r.days
      from public.account_return_days r join auth.users u on u.id = r.user_id join public.profiles p on p.id = r.user_id),
  parts as (
    select l.week, l.came_from, count(*) as joined, count(*) filter (where l.confirmed) as confirmed, count(*) filter (where l.made_hero) as made_hero,
           count(*) filter (where l.age >= interval '2 days' and l.days & (1 << 1) <> 0) as day_1, count(*) filter (where l.age >= interval '2 days') as day_1_of,
           count(*) filter (where l.age >= interval '3 days' and l.days & (1 << 2) <> 0) as day_2, count(*) filter (where l.age >= interval '3 days') as day_2_of,
           count(*) filter (where l.age >= interval '4 days' and l.days & (1 << 3) <> 0) as day_3, count(*) filter (where l.age >= interval '4 days') as day_3_of,
           count(*) filter (where l.age >= interval '8 days' and l.days & (1 << 7) <> 0) as day_7, count(*) filter (where l.age >= interval '8 days') as day_7_of,
           0::bigint as day_30, 0::bigint as day_30_of, count(*) filter (where l.days >= (1 << 7)) as after_week
      from live l group by l.week, l.came_from
    union all
    select w.week, w.came_from, w.joined, w.confirmed, w.made_hero, w.day_1, w.joined, w.day_2, w.joined, w.day_3, w.joined, w.day_7, w.joined, w.day_30, w.joined, w.after_week from public.hr_newcomer_weeks w)
  select p.week, p.came_from, sum(p.joined)::bigint, sum(p.confirmed)::bigint, sum(p.made_hero)::bigint, sum(p.day_1)::bigint, sum(p.day_1_of)::bigint,
         sum(p.day_2)::bigint, sum(p.day_2_of)::bigint, sum(p.day_3)::bigint, sum(p.day_3_of)::bigint,
         sum(p.day_7)::bigint, sum(p.day_7_of)::bigint, sum(p.day_30)::bigint, sum(p.day_30_of)::bigint, sum(p.after_week)::bigint
    from parts p group by p.week, p.came_from order by p.week desc, sum(p.joined) desc, p.came_from
$fn$;

revoke all on function public.hr_came_from(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.hr_newcomers_count() from public, anon, authenticated, service_role;
revoke all on function public.hr_newcomers() from public, anon, authenticated, service_role;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '2880 §4: pg_cron absent here; hr-newcomers is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-newcomers', '52 * * * *', 'select public.hr_newcomers_count()');
end $mig$;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────
do $chk$
declare
  c_a constant uuid := '00000000-0000-4000-8000-000000002880'; c_b constant uuid := '00000000-0000-4000-8000-000000002881';
  v_days integer; v_role text; r record;
begin
  begin
    insert into auth.users (id, email) values (c_a, 'probe-a@example.org'), (c_b, 'probe-b@example.org');
    insert into public.profiles (id) values (c_a), (c_b) on conflict do nothing;   -- the sign-up trigger's own row
    update public.profiles set created_at = now() - interval '3 days' where id = c_b;
    perform public.hr_newcomers_count();
    if not exists (select 1 from public.account_return_days where user_id = c_a) or exists (select 1 from public.account_return_days where user_id = c_b) then
      raise exception 'VERIFY(a): only an account under a day old is taken in'; end if;
    -- it comes back a day, three days and seven days after it signed up
    update public.profiles set created_at = now() - interval '30 hours' where id = c_a;
    insert into public.character_presence (user_id, slot, seen_at, viewed_at) values (c_a, 0, now(), now());
    perform public.hr_newcomers_count();
    update public.profiles set created_at = now() - interval '75 hours' where id = c_a;
    perform public.hr_newcomers_count();
    update public.profiles set created_at = now() - interval '180 hours' where id = c_a;
    perform public.hr_newcomers_count();
    select days into v_days from public.account_return_days where user_id = c_a;
    if v_days is distinct from (1 << 1) | (1 << 3) | (1 << 7) then raise exception 'VERIFY(b): days read % (want days 1, 3 and 7)', v_days; end if;
    -- a hero the server plays with no page open is no visit
    update public.profiles set created_at = now() - interval '20 days' where id = c_a;
    update public.character_presence set seen_at = now(), viewed_at = null where user_id = c_a;
    perform public.hr_newcomers_count();
    if (select days from public.account_return_days where user_id = c_a) <> v_days then raise exception 'VERIFY(c): a closed page counted as a visit'; end if;
    -- at 31 days it is a number and nothing else, once
    update public.profiles set created_at = timestamptz '2001-01-03 12:00+00' where id = c_a;
    perform public.hr_newcomers_count();
    perform public.hr_newcomers_count();
    select * into r from public.hr_newcomers() n where n.week = date '2001-01-01';
    if exists (select 1 from public.account_return_days where user_id = c_a) or r.came_from is distinct from 'direct'
       or (r.joined, r.day_1, r.day_2, r.day_3, r.day_7, r.day_30, r.after_week) is distinct from (1::bigint, 1::bigint, 0::bigint, 1::bigint, 1::bigint, 0::bigint, 1::bigint) then
      raise exception 'VERIFY(d): the fold reads %', r; end if;
    if public.hr_came_from('{"came_from":"<b>x</b>"}') <> 'other' or public.hr_came_from('{"came_from":"itch"}') <> 'itch' or public.hr_came_from('{}') <> 'direct' or public.hr_came_from(null) <> 'direct' then
      raise exception 'VERIFY(e): a word off the list was kept'; end if;
    raise exception using errcode = 'HR288', message = '2880 §6 complete - rolling back';
  exception when sqlstate 'HR288' then null;
  end;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.account_return_days', 'select') or has_table_privilege(v_role, 'public.hr_newcomer_weeks', 'select')
       or has_function_privilege(v_role, 'public.hr_newcomers()', 'execute') or has_function_privilege(v_role, 'public.hr_newcomers_count()', 'execute') then
      raise exception 'VERIFY(f): % can reach the counts', v_role; end if;
  end loop;
  raise notice '2880: taken in under a day old, returns marked, a closed page is no visit, folded once at 31 days, no client role; all green';
end $chk$;
