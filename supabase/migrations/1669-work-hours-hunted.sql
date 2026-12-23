-- supabase/migrations/1669-work-hours-hunted.sql: WORK'S "LASTS 2h 30m" READS HUNTS, NEVER TRAINING (town review T96, 2026-12-23)
--
-- STATUS: supabase/migration-notes/1669-work-hours-hunted.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1646-kit-real-hours.sql (hr_trade_hour_use, pinned below) and 1653 (hr_training_grounds). One transaction by the apply tool.
--
-- WHAT: 1646 reads each good's use an hour over the account's sessions of the last 7 days. A training session is a session too and eats
--   nothing, and since 1653 it has no length limit: after two days at the yard 592 Cooked Shrimp read 778 hours of party hunting, where
--   the party eats them in about two and a half. The sessions of a training ground (hr_training_grounds) are left out, before the newest
--   60 are taken.
-- SECURITY: no new verb, argument, grant or table; the same owner-only read, display only (nothing is priced, gated or spent on it).
-- REVERSIBLE: re-run 1646's §1.

do $mig$
begin
  if to_regprocedure('public.hr_trade_hour_use(uuid)') is null or to_regclass('public.hr_training_grounds') is null then
    raise exception 'PRECONDITION: apply 1646-kit-real-hours.sql and 1653 first'; end if;
end $mig$;

create or replace function public.hr_trade_hour_use(p_user uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- REAL-HOURS (1646-kit-real-hours.sql): each of the account's heroes' goods used over its hours hunted in the last 7 days (own
  -- stacks and the store's), summed across heroes: the company's use of each good in an hour of its hunting. Display only.
  -- HOURS-HUNTED (1669-work-hours-hunted.sql): a training session eats nothing and is no hunting; it is left out.
  with s as (
    select h.slot, greatest(0, extract(epoch from (least(coalesce(h.ended_at, h.settled_to), h.settled_to) - h.hunt_from))) / 3600.0 as hrs,
           t.supplies, t.bought
      from public.hunt_sessions h join public.hunt_session_tally t on t.session_id = h.id
     where h.user_id = p_user and h.entered_at > now() - interval '7 days'
       and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)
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

-- ── SELF-CHECK: a hero that hunted 1 h and trained 40, rolled back ──────
do $chk$
declare
  v_u uuid := gen_random_uuid(); v_s1 uuid := gen_random_uuid(); v_s2 uuid := gen_random_uuid(); u jsonb;
  v_i1 uuid := gen_random_uuid(); v_i2 uuid := gen_random_uuid(); v_yard text;
begin
  select g.hunt_id into v_yard from public.hr_training_grounds g order by g.hunt_id limit 1;
  if v_yard is null then raise exception 'work-hours-hunted: no training ground to check with'; end if;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at)
      values (v_i1, 'mill_cellar', now(), now()), (v_i2, v_yard, now(), now());
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (v_s1, v_u, 0, 'mill_cellar', now() - interval '50 hours', now() - interval '50 hours', now() - interval '49 hours', now(), v_i1);
    update public.hunt_sessions set ended_at = settled_to, end_reason = 'left' where user_id = v_u;
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (v_s2, v_u, 0, v_yard, now() - interval '48 hours', now() - interval '48 hours', now() - interval '8 hours', now(), v_i2);
    update public.hunt_sessions set ended_at = settled_to, end_reason = 'left' where user_id = v_u;
    insert into public.hunt_session_tally (session_id, user_id, slot, supplies, bought)
      values (v_s1, v_u, 0, '{"cooked_shrimp": 60}', '{}'), (v_s2, v_u, 0, '{}', '{}');
    u := public.hr_trade_hour_use(v_u);
    if (u->'per_hour'->>'cooked_shrimp')::numeric is distinct from 60 or (u->>'hours')::numeric is distinct from 1 then
      raise exception 'work-hours-hunted: 1 h hunted and 40 h trained reads %, want 60 an hour over 1 h', u; end if;
    raise exception using errcode = 'HR9A9', message = '1669 self-check complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.hunt_instances where id in (v_i1, v_i2)) then
    raise exception 'work-hours-hunted: the probe leaked a row'; end if;
  if has_function_privilege('authenticated', 'public.hr_trade_hour_use(uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_trade_hour_use(uuid)', 'execute') then
    raise exception 'work-hours-hunted: hr_trade_hour_use is client-executable'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1669-work-hours-hunted: all green';
end $chk$;
