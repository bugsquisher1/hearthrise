-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1703-kit-hours-no-training.sql: TRAINING IS NOT HUNTING IN A KIT'S HOURS
--
-- STATUS: supabase/migration-notes/1703-kit-hours-no-training.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1646-kit-real-hours.sql (hr_trade_hour_use, restated here). Independent of 1699, 1700 and 1704.
--
-- WHY. Work said 592 Cooked Shrimp last 778 hours of hunting; the party burns about 240 an hour. A training session is a hunt_sessions row, so
--   hr_trade_hour_use counted its hours, which use no food; and the three heroes with a 14 minute hunt were dropped while the trained one counted, so
--   one hero's diluted rate stood for the party's.
-- WHAT. §1 leaves out every session on an hr_training_grounds hunt (the yard and the house dummy). A hero with under 15 minutes of hunting is counted
--   over 15 minutes, never dropped, when another hero has them; when none has, the answer is { hours: 0, per_hour: {} }, as for a new company.
-- SECURITY: a display read of the caller's own tallies, as in 1646: no verb, argument, grant or table; nothing is priced or gated on it.
-- COST: the same read, one lookup by primary key in an eight-row table for each of at most 60 sessions.
-- EDGE: none. CLIENT: either. REVERSIBLE: re-run 1646's §1.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE READ, pinned to the text it was cut from ──
do $mig$
begin
  if not exists (select 1 from pg_proc p where p.oid = to_regprocedure('public.hr_trade_hour_use(uuid)')
                  and (strpos(p.prosrc, 'HUNTS-ONLY (1703') > 0 or md5(replace(p.prosrc, chr(13), '')) = '4aa8e6fb57be19512a1f78044b6199a7')) then
    raise exception 'PIN: hr_trade_hour_use is not 1646''s; re-derive'; end if;
end $mig$;
create or replace function public.hr_trade_hour_use(p_user uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- REAL-HOURS (1646-kit-real-hours.sql): each of the account's heroes' goods used over its hours hunted in the last 7 days (own
  -- stacks and the store's), summed across heroes: the company's use of each good in an hour of its hunting. Display only.
  -- HUNTS-ONLY (1703-kit-hours-no-training.sql): a session on a training ground is not hunting. A hero with under 15 minutes counts over 15
  -- minutes beside one that has them; with nobody at 15 minutes there is nothing to read.
  with s as (
    select h.slot, greatest(0, extract(epoch from (least(coalesce(h.ended_at, h.settled_to), h.settled_to) - h.hunt_from))) / 3600.0 as hrs,
           t.supplies, t.bought
      from public.hunt_sessions h join public.hunt_session_tally t on t.session_id = h.id
     where h.user_id = p_user and h.entered_at > now() - interval '7 days'
       and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)
     order by h.entered_at desc limit 60),
  sums as (select s.slot, sum(s.hrs) as hrs from s group by s.slot having sum(s.hrs) > 0),
  hero as (select x.slot, x.hrs, greatest(x.hrs, 0.25) as per from sums x where exists (select 1 from sums y where y.hrs >= 0.25)),
  used as (
    select s.slot, u.key as item, sum(u.value::numeric) as n
      from s join hero using (slot)
      cross join lateral (select key, value from jsonb_each_text(s.supplies) union all select key, value from jsonb_each_text(s.bought)) u
     where u.key ~ '^[a-z0-9_]{1,64}$' and u.value ~ '^[0-9]{1,12}$'
     group by s.slot, u.key),
  rate as (
    select u.item, round(sum(u.n / h.per), 2) as r from used u join hero h using (slot)
     group by u.item having round(sum(u.n / h.per), 2) > 0 order by 2 desc, 1 limit 64)
  select jsonb_build_object('hours', coalesce((select round(sum(hrs), 2) from hero), 0),
                            'per_hour', coalesce((select jsonb_object_agg(item, r) from rate), '{}'::jsonb))
$fn$;
revoke execute on function public.hr_trade_hour_use(uuid) from public, anon, authenticated, service_role;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- The report's own case: five hours in the yard and 14 minutes hunted read nothing; an hour hunted by a second hero then reads both heroes, the 14
-- minutes over 15, and no hour of the yard.
do $chk$
declare v_u uuid := gen_random_uuid(); u jsonb; r record; v_i uuid; v_s uuid;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_u, 1);
    for r in select * from (values (1, 0, 'training_yard_melee', 300, 0), (2, 0, 'mill_cellar', 14, 8), (3, 1, 'mill_cellar', 60, 40)) q(n, slot, hunt, mins, ate) loop
      if r.n = 3 then
        u := public.hr_trade_hour_use(v_u);
        if u <> '{"hours": 0, "per_hour": {}}'::jsonb then raise exception 'kit-hours: 14 minutes hunted and five hours trained read %', u; end if;
      end if;
      v_i := gen_random_uuid(); v_s := gen_random_uuid();
      insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values (v_i, r.hunt, now(), now());
      insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id, ended_at, end_reason)
        values (v_s, v_u, r.slot, r.hunt, now() - interval '6 hours', now() - interval '6 hours', now() - interval '6 hours' + r.mins * interval '1 minute', now(), v_i,
                now() - interval '6 hours' + r.mins * interval '1 minute', 'left');
      insert into public.hunt_session_tally (session_id, user_id, slot, supplies, bought) values (v_s, v_u, r.slot, jsonb_build_object('cooked_shrimp', r.ate), '{}');
    end loop;
    u := public.hr_trade_hour_use(v_u);
    if (u->'per_hour'->>'cooked_shrimp')::numeric is distinct from 72 or (u->>'hours')::numeric is distinct from 1.23 then
      raise exception 'kit-hours: read %, want 72 an hour (40 / 1 h + 8 / 0.25 h) over 1.23 h', u; end if;
    raise exception using errcode = 'HR9A9', message = '1703-kit-hours-no-training §2 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
end $chk$;
