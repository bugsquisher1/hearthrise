-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1145-flame-plan-cache.sql — THE COMPANY FLAME'S SIX READ HELPERS AS plpgsql: planned once a backend, not once a call
--   (lane/cloud-signatures-flame, 2026-12-06; tests/settle-budget.mjs SB-3, tools/gen-plan-cache.mjs's form and reason).
--
-- STATUS: supabase/migration-notes/1145-flame-plan-cache.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. Either side of the flame's switch
--   (1140-arm-inner-flame.sql) is safe: no answer moves, only how often PostgreSQL 17 plans the body.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- hr_flame_decay_ppm, hr_flame_fuel_cap, hr_flame_level_of, hr_flame_luck_pm, hr_flame_room_mpts and hr_flame_top_of are STABLE LANGUAGE sql
--   functions with a SET clause (1063-flame-temper.sql, 1074-inner-flame-luck.sql), so the planner never inlines them and PostgreSQL 17
--   (production) parses and plans each body again on EVERY call. Dark, no settle called them. Lit, a watched four-hero settle calls them
--   about 37 times (measured: 13.3, 0.7, 9.3, 4, 5.3 and 4 a settle). The same body inside plpgsql is planned once a backend and kept:
--     #variable_conflict use_column
--     begin return (select hr_q.v from ( <the SQL body, verbatim> ) as hr_q(v) limit 1); end
--   the first row of the body's one column, or NULL with none: a scalar SQL function's own contract. Signature, return type, volatility,
--   SECURITY DEFINER and the SET clause are kept; CREATE OR REPLACE keeps the owner and the grants (owner-only, as before).
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- Six CREATE OR REPLACE of read-only helpers: a call sees the old body or the new, and both answer the same. §0 accepts each function
--   as the SQL pre-image this file was written against (md5 of its source) or already plpgsql (a retry), so a second apply rewrites the
--   same six bodies: byte-identical.
--
-- ── EXPLOIT SURFACE DELTA ─────────────────────────────────────────────────────
-- None: no grant, argument, table or answer moves (§4 compares every helper with its SQL pre-image over the flame's whole range).
--
-- ── COST (100x players) ───────────────────────────────────────────────────────
-- About 37 fewer plans a lit settle on PostgreSQL 17. No row, index or write changes.
--
-- REVERSIBILITY: a later file restates the six as LANGUAGE sql (the pre-images are in §4 below). No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: each helper is the body this file was written against, or already this file's ──
do $pre$
declare r record;
begin
  for r in select * from (values
    ('public.hr_flame_decay_ppm(integer)', '5fa1857334c9890ea8d29c57476f7ace'),
    ('public.hr_flame_fuel_cap(text,text,bigint)', 'f0c1233e0bb1cdbd461d95072c0a95c7'),
    ('public.hr_flame_level_of(bigint)', 'f7ec14702a423e9323b4d607da47c087'),
    ('public.hr_flame_luck_pm(bigint)', '37bca1df701f833d8fd81ad6a7f26216'),
    ('public.hr_flame_room_mpts(integer)', '166861360640e4964569ae0f12348d8e'),
    ('public.hr_flame_top_of(uuid)', '57126e87c028727eae84db5d42b13160')
  ) as t(fn, pre_md5) loop
    if to_regprocedure(r.fn) is null then raise exception 'flame-plan-cache §0: % is missing (1063-flame-temper.sql, 1074-inner-flame-luck.sql first)', r.fn; end if;
    if not exists (select 1 from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = r.fn::regprocedure
                    and (l.lanname = 'plpgsql' or (l.lanname = 'sql' and md5(replace(p.prosrc, E'\r', '')) = r.pre_md5))) then
      raise exception 'flame-plan-cache §0: % is not the body this file was written against', r.fn; end if;
  end loop;
end $pre$;

-- ── §1 THE SIX BODIES (language only) ─────────────────────────────────────────
create or replace function public.hr_flame_decay_ppm(p_fl integer)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select (r.decay_ppm1 - ((r.decay_ppm1 - r.decay_ppm99)::bigint * (least(r.level_max, greatest(1, coalesce(p_fl, 1))) - 1)) / (r.level_max - 1))::int
    from public.hr_flame_rules r where r.id = 1
) as hr_q(v) limit 1); end $fn$;

create or replace function public.hr_flame_fuel_cap(p_hunt text, p_item text, p_kills bigint)
returns numeric language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select greatest(0, coalesce(p_kills, 0)) * coalesce((select max(coalesce((b.drops->>p_item)::numeric, 0)) from public.hr_hunt_kill_bounds b
                                                        where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = p_hunt)), 0)
) as hr_q(v) limit 1); end $fn$;

create or replace function public.hr_flame_level_of(p_points bigint)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select coalesce(max(l.level), 1) from public.hr_flame_levels l where l.points_from <= greatest(0, coalesce(p_points, 0))
) as hr_q(v) limit 1); end $fn$;

create or replace function public.hr_flame_luck_pm(p_height bigint)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select ((r.luck_max_pm::bigint * greatest(0, coalesce(p_height, 0))) / (greatest(0, coalesce(p_height, 0)) + r.luck_half_mpts))::int
    from public.hr_flame_rules r where r.id = 1
) as hr_q(v) limit 1); end $fn$;

create or replace function public.hr_flame_room_mpts(p_fl integer)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  select (r.cover_pm::bigint * 1000000) / public.hr_flame_decay_ppm(p_fl) from public.hr_flame_rules r where r.id = 1
) as hr_q(v) limit 1); end $fn$;

create or replace function public.hr_flame_top_of(p_user uuid)
returns integer language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin return (select hr_q.v from (
  -- INNER-FLAME (1074-inner-flame-luck.sql): the company's highest hero Level (21 section 1.2 `top`: a far company gets little from low bones)
  select greatest(1, coalesce(max(public.hr_level_of(ps.user_id, ps.slot)), 1)) from public.player_state ps where ps.user_id = p_user
) as hr_q(v) limit 1); end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED: each helper is plpgsql, keeps its owner-only grants, and answers what its SQL pre-image
--    answers over the flame's whole range (the pre-images live in pg_temp for the length of this check) ──
create function pg_temp.hrfp_flame_decay_ppm(p_fl integer)
returns integer language sql stable set search_path = public, pg_catalog as $pre$
  select (r.decay_ppm1 - ((r.decay_ppm1 - r.decay_ppm99)::bigint * (least(r.level_max, greatest(1, coalesce(p_fl, 1))) - 1)) / (r.level_max - 1))::int
    from public.hr_flame_rules r where r.id = 1
$pre$;
create function pg_temp.hrfp_flame_fuel_cap(p_hunt text, p_item text, p_kills bigint)
returns numeric language sql stable security definer set search_path = public, pg_catalog as $pre$
  select greatest(0, coalesce(p_kills, 0)) * coalesce((select max(coalesce((b.drops->>p_item)::numeric, 0)) from public.hr_hunt_kill_bounds b
                                                        where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = p_hunt)), 0)
$pre$;
create function pg_temp.hrfp_flame_level_of(p_points bigint)
returns integer language sql stable set search_path = public, pg_catalog as $pre$
  select coalesce(max(l.level), 1) from public.hr_flame_levels l where l.points_from <= greatest(0, coalesce(p_points, 0))
$pre$;
create function pg_temp.hrfp_flame_luck_pm(p_height bigint)
returns integer language sql stable set search_path = public, pg_catalog as $pre$
  select ((r.luck_max_pm::bigint * greatest(0, coalesce(p_height, 0))) / (greatest(0, coalesce(p_height, 0)) + r.luck_half_mpts))::int
    from public.hr_flame_rules r where r.id = 1
$pre$;
create function pg_temp.hrfp_flame_room_mpts(p_fl integer)
returns bigint language sql stable set search_path = public, pg_catalog as $pre$
  select (r.cover_pm::bigint * 1000000) / pg_temp.hrfp_flame_decay_ppm(p_fl) from public.hr_flame_rules r where r.id = 1
$pre$;
create function pg_temp.hrfp_flame_top_of(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_catalog as $pre$
  -- INNER-FLAME (1074-inner-flame-luck.sql): the company's highest hero Level (21 section 1.2 `top`: a far company gets little from low bones)
  select greatest(1, coalesce(max(public.hr_level_of(ps.user_id, ps.slot)), 1)) from public.player_state ps where ps.user_id = p_user
$pre$;

do $chk$
declare r record; v_n int; v_bad text;
begin
  -- (a) the language and the grants
  select count(*) into v_n from pg_proc p join pg_language l on l.oid = p.prolang
   where p.pronamespace = 'public'::regnamespace and l.lanname = 'plpgsql'
     and p.proname in ('hr_flame_decay_ppm', 'hr_flame_fuel_cap', 'hr_flame_level_of', 'hr_flame_luck_pm', 'hr_flame_room_mpts', 'hr_flame_top_of');
  if v_n <> 6 then raise exception 'flame-plan-cache §4(a): % of the six helpers are plpgsql', v_n; end if;
  select string_agg(p.proname || ' to ' || g.r, ', ') into v_bad
    from pg_proc p cross join (values ('public'), ('anon'), ('authenticated')) as g(r)
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('hr_flame_decay_ppm', 'hr_flame_fuel_cap', 'hr_flame_level_of', 'hr_flame_luck_pm', 'hr_flame_room_mpts', 'hr_flame_top_of')
     and has_function_privilege(g.r, p.oid, 'execute');
  if v_bad is not null then raise exception 'flame-plan-cache §4(a): a helper is callable by a client role: %', v_bad; end if;
  -- (b) every Flame Level (and both sides of the range, and null)
  for r in select x as fl from generate_series(-1, 101) x union all select null loop
    if public.hr_flame_decay_ppm(r.fl) is distinct from pg_temp.hrfp_flame_decay_ppm(r.fl)
       or public.hr_flame_room_mpts(r.fl) is distinct from pg_temp.hrfp_flame_room_mpts(r.fl) then
      raise exception 'flame-plan-cache §4(b): the decay or the room moved at Flame Level %', r.fl; end if;
  end loop;
  -- (c) points and heights: every Level threshold with its neighbors, a wide sweep, the edges and null
  for r in select p from (select l.points_from + d as p from public.hr_flame_levels l cross join (values (-1), (0), (1)) as o(d)
                          union select x::bigint * 997 from generate_series(0, 7000) x
                          union select v from (values (-5::bigint), (0), (1000000000000::bigint), (null)) as e(v)) s loop
    if public.hr_flame_level_of(r.p) is distinct from pg_temp.hrfp_flame_level_of(r.p)
       or public.hr_flame_luck_pm(r.p) is distinct from pg_temp.hrfp_flame_luck_pm(r.p) then
      raise exception 'flame-plan-cache §4(c): the Level or the luck moved at % points', r.p; end if;
  end loop;
  -- (d) the fuel cap on every ground and every flame fuel, and an unknown ground, item and count
  for r in select h.hunt_id, f.item_id, k.n from (select distinct sp.hunt_id from public.hr_hunt_ground_spawns sp union all select 'no_such_ground') h
            cross join (select ff.item_id from public.hr_flame_fuel ff union all select 'no_such_item') f
            cross join (values (0::bigint), (1), (977), (-3), (null)) as k(n) loop
    if public.hr_flame_fuel_cap(r.hunt_id, r.item_id, r.n) is distinct from pg_temp.hrfp_flame_fuel_cap(r.hunt_id, r.item_id, r.n) then
      raise exception 'flame-plan-cache §4(d): the fuel cap moved on % for % at % kills', r.hunt_id, r.item_id, r.n; end if;
  end loop;
  -- (e) the company's top Level: every account that has a hero (none on a fresh chain), and one that has none
  for r in select distinct ps.user_id as u from public.player_state ps union all select '000000c0-0000-4000-a000-000000001145'::uuid loop
    if public.hr_flame_top_of(r.u) is distinct from pg_temp.hrfp_flame_top_of(r.u) then
      raise exception 'flame-plan-cache §4(e): the top Level moved for %', r.u; end if;
  end loop;
  raise notice 'flame-plan-cache: the six flame helpers are plpgsql, owner-only, and answer as their SQL pre-images over every Level, threshold, ground and fuel; all green';
end $chk$;

drop function pg_temp.hrfp_flame_decay_ppm(integer);
drop function pg_temp.hrfp_flame_fuel_cap(text,text,bigint);
drop function pg_temp.hrfp_flame_level_of(bigint);
drop function pg_temp.hrfp_flame_luck_pm(bigint);
drop function pg_temp.hrfp_flame_room_mpts(integer);
drop function pg_temp.hrfp_flame_top_of(uuid);
