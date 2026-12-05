-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1147-talents-plan-cache.sql — THREE ROADS HELPERS THE LIT SETTLE CALLS, PLANNED ONCE (lane/undertow-road, systems, 2026-12-05).
--
-- STATUS: supabase/migration-notes/1147-talents-plan-cache.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1146-talents-live-catalogue.generated.sql.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- With the Talents switch on (1146), the settle's member read (1141 hr_hunt_member_state -> hr_talents_engine_of) calls hr_talent_spent,
-- hr_talent_points and hr_hero_ground_of 4 times a watched 4-hero settle (tests/settle-budget.mjs SB-3, MEASURED on the replay: red at
-- 4/settle each). Each is a `LANGUAGE sql` body with a SET clause, which PostgreSQL 17 (production) parses, rewrites and plans again on every
-- call. The same body inside `LANGUAGE plpgsql` is planned once per backend (tools/gen-plan-cache.mjs's form, restated here by hand as the
-- arming lane's temper helpers were: that tool writes its own two history files).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- Each body verbatim, wrapped:   #variable_conflict use_column
--                                begin return (select hr_q.v from ( <the SQL body> ) as hr_q(v) limit 1); end
-- the first row of the body's one column, or NULL with none: a scalar SQL function's own contract, so no input answers or raises differently.
-- Signature, return type, STABLE, SET search_path and the grants (CREATE OR REPLACE keeps the owner's) are kept. No row, caller or grant moves.
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- None. Internal helpers (no client grant), the same answers.
--
-- REVERSIBILITY: re-apply the three bodies of 1064-roads-sample.sql and 1073-talents-plan-server.sql (LANGUAGE sql). No begin/commit.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: each pre-image is the SQL body this file restates, or this file's own (a second apply moves nothing) ──
do $mig$
declare r record;
begin
  for r in select * from (values
      ('public.hr_talent_spent(jsonb)', 'ad3208babee8d6ad9ba65434795662f5', '9c550a3f4ce3a7ba67d36c16801bdef0'),
      ('public.hr_talent_points(integer)', '13c84b5ff1f020f89849d094b82e0593', '8d0bea4a03f08103c2a6e5c94024c8ab'),
      ('public.hr_hero_ground_of(uuid,integer)', 'd0924d820a160e659bd054f2d474f653', 'd93ee581d58a5ca65c59abe5cd695577')) v(fn, pre, post) loop
    if to_regprocedure(r.fn) is null then raise exception 'PRECONDITION: % is missing (1064, 1073)', r.fn; end if;
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure(r.fn)) not in (r.pre, r.post) then
      raise exception 'PIN: % is neither its SQL pre-image nor this file''s image: md5 % (another file moved it; re-derive)', r.fn,
        (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure(r.fn)); end if;
  end loop;
end $mig$;

-- ── §1 THE THREE, IN PL/pgSQL ───────────────────────────────────────────────
create or replace function public.hr_talent_spent(p_nodes jsonb)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin
  return (select hr_q.v from (
  -- ROADS (src/core/talents.js pointsSpent): an open road its count, every other node one
  select coalesce(sum(case when x.kind = 'open' and jsonb_typeof(e.value) = 'number' then (e.value #>> '{}')::int else 1 end), 0)::int
    from jsonb_each(coalesce(p_nodes, '{}'::jsonb)) e left join public.hr_talent_nodes x on x.id = e.key
  ) as hr_q(v) limit 1);
end
$fn$;

create or replace function public.hr_talent_points(p_level integer)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin
  return (select hr_q.v from (
  -- ROADS (1064-roads-sample.sql; src/core/talents.js pointsAt): one point a Level from point_from
  select greatest(0, coalesce(p_level, 0) - (select point_from from public.hr_talent_rules where id) + 1)
  ) as hr_q(v) limit 1);
end
$fn$;

create or replace function public.hr_hero_ground_of(p_uid uuid, p_slot integer)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin
  return (select hr_q.v from (
  select coalesce(
    (select hp.hunt_id from public.hero_plans hp
      where hp.user_id = p_uid and hp.slot = p_slot and hp.hunt_id is not null
        and hp.updated_at > coalesce((select max(h.entered_at) from public.hunt_sessions h where h.user_id = p_uid and h.slot = p_slot), '-infinity')),
    (select h.hunt_id from public.hunt_sessions h
      where h.user_id = p_uid and h.slot = p_slot
        and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)
      order by h.entered_at desc, h.id limit 1))
  ) as hr_q(v) limit 1);
end
$fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
-- (a) each is plpgsql now, STABLE, its search_path and its grants as before (no client role may run it); (b) each answers what its SQL body
-- answers, over probe inputs drawn from the database it is applied to: hr_talent_points at every Level -1..400 and null; hr_talent_spent
-- on no build, null, every node one each, an open road with a count, an unknown key, and every saved build and hero_talents row;
-- hr_hero_ground_of for every hero (player_state), and a uuid with none.
do $chk$
declare v_n int; v_bad text; v_all jsonb;
begin
  -- (a)
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad from pg_proc p
   where p.oid in (to_regprocedure('public.hr_talent_spent(jsonb)'), to_regprocedure('public.hr_talent_points(integer)'), to_regprocedure('public.hr_hero_ground_of(uuid,integer)'))
     and (p.prolang <> (select oid from pg_language where lanname = 'plpgsql') or p.provolatile <> 's' or p.prosecdef
          or not (coalesce(p.proconfig, '{}'::text[]) @> array['search_path=public, pg_catalog']));
  if v_bad is not null then raise exception 'VERIFY(a): not plpgsql, STABLE, invoker and on its search_path: %', v_bad; end if;
  if has_function_privilege('anon', 'public.hr_talent_spent(jsonb)', 'execute') or has_function_privilege('authenticated', 'public.hr_talent_points(integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hero_ground_of(uuid,integer)', 'execute') then
    raise exception 'VERIFY(a): a client role may run a Roads helper'; end if;
  -- (b) hr_talent_points
  select count(*) into v_n from generate_series(-1, 400) l
   where public.hr_talent_points(l) is distinct from greatest(0, coalesce(l, 0) - (select point_from from public.hr_talent_rules where id) + 1);
  if v_n <> 0 or public.hr_talent_points(null) is distinct from greatest(0, 0 - (select point_from from public.hr_talent_rules where id) + 1) then
    raise exception 'VERIFY(b): hr_talent_points differs from its SQL at % Levels', v_n; end if;
  -- (b) hr_talent_spent
  select coalesce(jsonb_object_agg(id, case when kind = 'open' then to_jsonb(3) else to_jsonb(true) end), '{}'::jsonb) into v_all from public.hr_talent_nodes;
  select count(*) into v_n from (
    select b from (values ('{}'::jsonb), (null::jsonb), (v_all), (v_all || '{"no_such_node": true}'::jsonb), ('{"hearth": true}'::jsonb)) t(b)
    union all select h.nodes from public.hero_talents h
    union all select b.nodes from public.hero_talent_builds b) probe(b)
   where public.hr_talent_spent(probe.b) is distinct from (
     select coalesce(sum(case when x.kind = 'open' and jsonb_typeof(e.value) = 'number' then (e.value #>> '{}')::int else 1 end), 0)::int
       from jsonb_each(coalesce(probe.b, '{}'::jsonb)) e left join public.hr_talent_nodes x on x.id = e.key);
  if v_n <> 0 then raise exception 'VERIFY(b): hr_talent_spent differs from its SQL on % probe build(s)', v_n; end if;
  if public.hr_talent_spent(v_all) <> (select count(*) + 2 * count(*) filter (where kind = 'open') from public.hr_talent_nodes) then
    raise exception 'VERIFY(b): CONTROL: an open road at 3 is not counted 3'; end if;
  -- (b) hr_hero_ground_of
  select count(*) into v_n from (select ps.user_id, ps.slot from public.player_state ps
                                 union all select '000000c0-0000-4000-a000-000011470001'::uuid, 0) p
   where public.hr_hero_ground_of(p.user_id, p.slot) is distinct from coalesce(
     (select hp.hunt_id from public.hero_plans hp
       where hp.user_id = p.user_id and hp.slot = p.slot and hp.hunt_id is not null
         and hp.updated_at > coalesce((select max(h.entered_at) from public.hunt_sessions h where h.user_id = p.user_id and h.slot = p.slot), '-infinity')),
     (select h.hunt_id from public.hunt_sessions h
       where h.user_id = p.user_id and h.slot = p.slot
         and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)
       order by h.entered_at desc, h.id limit 1));
  if v_n <> 0 then raise exception 'VERIFY(b): hr_hero_ground_of differs from its SQL for % hero(es)', v_n; end if;
end $chk$;
