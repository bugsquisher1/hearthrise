-- supabase/migrations/1646-kit-real-hours.sql: A KIT'S "H OF HUNTING" READS THE COMPANY'S REAL USE (lane/kit-real-hours, 2026-12-21)
--
-- STATUS: supabase/migration-notes/1646-kit-real-hours.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1502-work-benches.sql (hr_trade_job_quotes, restated here) and 2026-10-22-hunt-sessions-settle.sql
--   (hunt_session_tally.bought). One transaction by the apply tool; never begin/commit here. Written as 1458 on claude/project-thread-uvioyw
--   and never routed; 1646 on set/v0.3.39, for the new Work screen.
--
-- WHAT (Tyler, 2026-12-21: "are we updating these numbers as a player is playing over time or is this just a random guess?"): the Work
--   window's kit quote, "Makes about 2,352 Cooked Swordfish (65 h of hunting)", divided the goods by a fixed rule (one hero's hunted
--   hour, src/shell/windows/work-jobs.js hourGoodsOf), never by what the company really eats. The quote read now carries that:
--   §1 hr_trade_hour_use(p_user) (owner-only, stable): the account's own heroes' hunts of the last 7 days (at most 60 sessions, newest
--      first), each hero's goods used (hunt_session_tally.supplies, own stacks, plus .bought, the store's) over its hours hunted
--      (settled_to - hunt_from, the time the settle has covered); a hero with under 15 minutes in the window is left out. The company's rate of a good is the
--      SUM of its heroes' rates: the four hunt side by side, so an hour of the company's hunting burns each hero's hour of it.
--      Answers { hours (the hero-hours read), per_hour { <item>: n (2 decimals) } }, at most 64 goods, the fastest burned first.
--   §2 hr_trade_job_quotes answers `use` beside its recipes (the same read, no new call). The client words a kit's hours from it and
--      keeps the rule for a good no recent hunt used (a new company), and says which on hover.
-- SECURITY: no new verb, argument, grant or table. A read of the caller's own tallies (auth.uid() in hr_trade_job_quotes); nothing is
--   priced, gated or spent on it (display only: hr_trade_job_start reads none of it). Not a money surface.
-- COST: one indexed read a quote ask (hunt_sessions_char_recent on user_id, at most 60 rows joined to their tally by primary key); the
--   ask is already 30 a minute an account at most. No settle statement moves (tests/per-player-cost.mjs).
-- REVERSIBLE: re-run 1073-k1-job-slice.sql's hr_trade_job_quotes and drop hr_trade_hour_use(uuid).

-- ── §1 THE COMPANY'S REAL USE AN HOUR ────────────────────────────────────────
create or replace function public.hr_trade_hour_use(p_user uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- REAL-HOURS (1646-kit-real-hours.sql): each of the account's heroes' goods used over its hours hunted in the last 7 days (own
  -- stacks and the store's), summed across heroes: the company's use of each good in an hour of its hunting. Display only.
  with s as (
    select h.slot, greatest(0, extract(epoch from (least(coalesce(h.ended_at, h.settled_to), h.settled_to) - h.hunt_from))) / 3600.0 as hrs,
           t.supplies, t.bought
      from public.hunt_sessions h join public.hunt_session_tally t on t.session_id = h.id
     where h.user_id = p_user and h.entered_at > now() - interval '7 days'
     order by h.entered_at desc limit 60),
  hero as (select s.slot, sum(s.hrs) as hrs from s group by s.slot having sum(s.hrs) >= 0.25),
  used as (
    select s.slot, u.key as item, sum(u.value::numeric) as n
      from s join hero using (slot)
      cross join lateral (select key, value from jsonb_each_text(s.supplies) union all select key, value from jsonb_each_text(s.bought)) u
     where u.key ~ '^[a-z0-9_]{1,64}$' and u.value ~ '^[0-9]{1,12}$'
     group by s.slot, u.key),
  rate as (
    select u.item, round(sum(u.n / h.hrs), 2) as r from used u join hero h using (slot)
     group by u.item having round(sum(u.n / h.hrs), 2) > 0 order by 2 desc, 1 limit 64)
  select jsonb_build_object('hours', coalesce((select round(sum(hrs), 2) from hero), 0),
                            'per_hour', coalesce((select jsonb_object_agg(item, r) from rate), '{}'::jsonb))
$fn$;
revoke execute on function public.hr_trade_hour_use(uuid) from public, anon, authenticated, service_role;

-- ── §2 THE QUOTE READ CARRIES IT ─────────────────────────────────────────────
-- The body whole: the installed text (1073, with 1502's line) and the lines under its REAL-HOURS mark, pinned to the text it was cut from.
do $mig$
begin
  if to_regprocedure('public.hr_trade_job_quotes(integer)') is null or to_regclass('public.hunt_session_tally') is null then
    raise exception 'PRECONDITION: apply 1502-work-benches.sql and 2026-10-22-hunt-sessions-settle.sql first'; end if;
  if not exists (select 1 from pg_proc p where p.oid = 'public.hr_trade_job_quotes(integer)'::regprocedure
                  and (strpos(p.prosrc, 'REAL-HOURS (1646') > 0 or md5(replace(p.prosrc, chr(13), '')) = '8aaf40a5070abe9fd35ca436820828be')) then
    raise exception 'PIN: hr_trade_job_quotes moved since 1646 was cut from it; re-derive'; end if;
end $mig$;
CREATE OR REPLACE FUNCTION public.hr_trade_job_quotes(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare c_limit constant int := 30; v_uid uuid := auth.uid(); v_ver bigint; v_w bigint;
begin
  -- K1 (1073-k1-job-slice.sql §4b): THE CALLER'S OWN HERO'S QUOTES, read on demand; writes nothing but its rate counter. A quote answered
  -- here is never a price: hr_trade_job_start prices the job again.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('trade_jobs') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'trade_quotes', c_limit, interval '1 minute') then
    v_w := public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'trade_quotes') - c_limit);
    if v_w > 0 then
      perform public.hr_record_rejection(v_uid, p_slot, 'trade_quotes', 'rate_limited', jsonb_build_object('limit', c_limit, 'per', '1 minute'), v_w); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select ps.version into v_ver from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- WORK-BENCHES (1502-work-benches.sql): lit, `work`: the benches, their next tiers and the tools
  return coalesce((select jsonb_build_object('work', w.v) from (select public.hr_work_view(v_uid) as v) w where w.v is not null), '{}'::jsonb)
      || jsonb_build_object('ok', true, 'at', now(), 'until', public.hr_utc_day_start(now()) + interval '1 day', 'version', v_ver,
    'recipes', public.hr_trade_quotes_of(v_uid, p_slot, null),
    -- REAL-HOURS (1646-kit-real-hours.sql): the company's real use of each good an hour of its hunting, for a kit's "h of hunting"
    'use', public.hr_trade_hour_use(v_uid),
    'last', (select jsonb_build_object('id', t.id, 'recipe', t.recipe, 'name', (select name from public.hr_trade_recipes where recipe = t.recipe),
               'face', (select face from public.hr_trade_recipes where recipe = t.recipe), 'settled_at', t.settled_at, 'result', t.result)
               from public.trade_jobs t where t.user_id = v_uid and t.slot = p_slot and t.settled_at is not null
              order by t.settled_at desc limit 1),
    'stock', (select coalesce(jsonb_object_agg(s.item_id, s.q), '{}'::jsonb) from (
                select item_id, jsonb_build_object('fine', coalesce(sum(qty) filter (where quality = 1), 0), 'master', coalesce(sum(qty) filter (where quality = 2), 0)) q
                  from public.company_stock where user_id = v_uid group by item_id) s));
end $function$;

-- ── §4 SELF-CHECK: a made-up company with two heroes' hunts, rolled back ──────
do $chk$
declare
  v_u uuid := gen_random_uuid(); v_s1 uuid := gen_random_uuid(); v_s2 uuid := gen_random_uuid(); v_s3 uuid := gen_random_uuid(); u jsonb;
  v_i1 uuid := gen_random_uuid(); v_i2 uuid := gen_random_uuid(); v_i3 uuid := gen_random_uuid();
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_u, 1), (v_u, 2);
    u := public.hr_trade_hour_use(v_u);
    if u <> '{"hours": 0, "per_hour": {}}'::jsonb then raise exception 'kit-real-hours §4: a company that never hunted reads %', u; end if;
    -- hero 0: 2 h hunted, 54 swordfish of its own and 6 from the store; hero 1: 1 h, 30 swordfish, 10 mana
    -- potions; hero 2: 10 minutes, 100 swordfish (under the window's floor, left out)
    insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at)
      values (v_i1, 'mill_cellar', now(), now()), (v_i2, 'mill_cellar', now(), now()), (v_i3, 'mill_cellar', now(), now());
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (v_s1, v_u, 0, 'mill_cellar', now() - interval '3 hours', now() - interval '3 hours', now() - interval '1 hour', now(), v_i1),
             (v_s2, v_u, 1, 'mill_cellar', now() - interval '2 hours', now() - interval '2 hours', now() - interval '1 hour', now(), v_i2),
             (v_s3, v_u, 2, 'mill_cellar', now() - interval '1 hour', now() - interval '1 hour', now() - interval '50 minutes', now(), v_i3);
    update public.hunt_sessions set ended_at = settled_to, end_reason = 'left' where user_id = v_u;
    insert into public.hunt_session_tally (session_id, user_id, slot, supplies, bought)
      values (v_s1, v_u, 0, '{"cooked_swordfish": 54}', '{"cooked_swordfish": 6}'),
             (v_s2, v_u, 1, '{"cooked_swordfish": 30, "mana_potion": 10}', '{}'),
             (v_s3, v_u, 2, '{"cooked_swordfish": 100}', '{}');
    u := public.hr_trade_hour_use(v_u);
    -- 60 / 2 + 30 / 1 = 60 swordfish an hour (each hero's own rate, summed); 10 potions; 3 hero-hours read
    if (u->'per_hour'->>'cooked_swordfish')::numeric <> 60 or (u->'per_hour'->>'mana_potion')::numeric <> 10 or (u->>'hours')::numeric <> 3 then
      raise exception 'kit-real-hours §4: the company reads %, want 60 swordfish and 10 potions an hour over 3 h', u; end if;
    -- a hunt older than the window is not read
    update public.hunt_sessions set entered_at = now() - interval '8 days', hunt_from = now() - interval '8 days' where id = v_s2;
    u := public.hr_trade_hour_use(v_u);
    if u->'per_hour' ? 'mana_potion' then raise exception 'kit-real-hours §4: a hunt 8 days old still counts %', u; end if;
    raise exception using errcode = 'HR9A9', message = '1646-kit-real-hours §4 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.hunt_instances where id in (v_i1, v_i2, v_i3)) then raise exception 'kit-real-hours §4: the probe leaked a row'; end if;
  if strpos(pg_get_functiondef('public.hr_trade_job_quotes(integer)'::regprocedure), '''use'', public.hr_trade_hour_use(v_uid)') = 0 then
    raise exception 'kit-real-hours §4: hr_trade_job_quotes does not carry use'; end if;
  if has_function_privilege('authenticated', 'public.hr_trade_hour_use(uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_trade_hour_use(uuid)', 'execute') then
    raise exception 'kit-real-hours §4: hr_trade_hour_use is client-executable'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1646-kit-real-hours: all green';
end $chk$;
