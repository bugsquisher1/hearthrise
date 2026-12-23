-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1702-talents-no-borrowing.sql — THE POINTS OF THE BORROWED SKILLS COME BACK
--   (owner 2026-12-23: "One thing I think we should scrap is the ability for a class to use another weapons skill. It's too confusing. so that
--   needs taken out and removed from the Talent tree.")
--
-- STATUS: supabase/migration-notes/1702-talents-no-borrowing.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1701-talents-no-borrowing-catalogue.generated.sql, which takes the 28 nodes off the map. One transaction by the apply tool; never
--   begin/commit here.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- 1701 removes the nine border towns, the nine hybrids and the nine hybrid Vows behind them, and the Havora crossing. A hero that owned one would
-- keep a point on a node the map no longer has. This file takes those nodes off every hero's build and lowers `spent` to match, so each point is
-- free to spend again. It costs nothing, uses no reset and touches no other node: nothing on the map ever stood behind one of the 28
-- (VERIFY(b)). A saved route loses the same nodes, its `order` included, and keeps the rest. One hero_talent_log row a hero says what came back.
-- MEASURED on production 2026-12-23 (read only): 0 of 37 heroes own one of the 28, 0 saved routes name one and the journal shows none ever
-- bought, so this is expected to move no row. It runs for a hero that buys one before the release.
--
-- ── SECURITY ─────────────────────────────────────────────────────────────────
-- No new verb, grant, table, policy or lasting function (the worker is the session's own, pg_temp). It reads no client value. It only removes nodes and
-- can only lower `spent`; the Level's points (hr_talent_points) are not touched, so no hero gains a point. In a hunt the build as it stood is held to
-- the seed horizon first (hr_hunt_talents_hold), as for any talent press. The server's own checks stay as they are: with 1701's catalogue a retired
-- node answers unknown_node.
-- IDEMPOTENT: a second run finds no retired node and writes nothing.
-- REVERSIBLE: hero_talent_log's row holds the nodes it took (meta.nodes), and the map's older file puts them back.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE MAP LENDS NOTHING ─────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_hunt_talents_hold(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1366-talents-in-hunt.sql first'; end if;
  if coalesce((select max_borrowed from public.hr_talent_rules where id), -1) <> 0
     or exists (select 1 from public.hr_talent_nodes where id = 'havora' or id like 'border.%') then
    raise exception 'PRECONDITION: apply 1701-talents-no-borrowing-catalogue.generated.sql first: the map still lends a move'; end if;
end $mig$;

-- ── §1 THE WORKER (this session's own), ONE ACCOUNT A CALL: §4 can only reach its own probe ──
create or replace function pg_temp.hr_lent_nodes_off(p_user uuid, out n_heroes int, out n_points int, out n_routes int)
language plpgsql set search_path = public, pg_catalog as $fn$
declare r record; v_nodes jsonb; v_gone jsonb; v_kept jsonb; v_back int;
begin
  n_heroes := 0; n_points := 0; n_routes := 0;
  for r in select t.slot from public.hero_talents t
            where t.user_id = p_user and exists (select 1 from jsonb_object_keys(t.nodes) k where k = 'havora' or k like 'border.%') order by t.slot loop
    perform public.hr_hunt_lock(p_user, r.slot);
    select t.nodes into v_nodes from public.hero_talents t where t.user_id = p_user and t.slot = r.slot for update;
    select coalesce(jsonb_object_agg(e.key, e.value) filter (where e.key = 'havora' or e.key like 'border.%'), '{}'::jsonb),
           coalesce(jsonb_object_agg(e.key, e.value) filter (where not (e.key = 'havora' or e.key like 'border.%')), '{}'::jsonb)
      into v_gone, v_kept from jsonb_each(coalesce(v_nodes, '{}'::jsonb)) e;
    if v_gone = '{}'::jsonb then continue; end if;
    v_back := public.hr_talent_spent(v_nodes) - public.hr_talent_spent(v_kept);
    perform public.hr_hunt_talents_hold(p_user, r.slot);
    update public.hero_talents set nodes = v_kept, spent = public.hr_talent_spent(v_kept), updated_at = now() where user_id = p_user and slot = r.slot;
    insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
      values (p_user, r.slot, 'reset', v_back, public.hr_level_of(p_user, r.slot), jsonb_build_object('reason', 'borrowed_moves_removed', 'nodes', v_gone));
    n_heroes := n_heroes + 1; n_points := n_points + v_back;
  end loop;
  -- a saved route: the same nodes off it and off the order they were picked in
  update public.hero_talent_builds b
     set nodes = (select coalesce(jsonb_object_agg(e.key, case when e.key = 'order' and jsonb_typeof(e.value) = 'array'
                           then (select coalesce(jsonb_agg(o.v order by o.i), '[]'::jsonb) from jsonb_array_elements(e.value) with ordinality o(v, i)
                                  where not (o.v #>> '{}' = 'havora' or o.v #>> '{}' like 'border.%'))
                           else e.value end), '{}'::jsonb)
                    from jsonb_each(b.nodes) e where not (e.key = 'havora' or e.key like 'border.%'))
   where b.user_id = p_user and exists (select 1 from jsonb_object_keys(b.nodes) k where k = 'havora' or k like 'border.%');
  get diagnostics n_routes = row_count;
end $fn$;

-- ── §2 EVERY HERO AND ROUTE THAT HOLDS ONE ───────────────────────────────────
do $mig$
declare r record; w record; v_heroes int := 0; v_points int := 0; v_routes int := 0;
begin
  for r in select t.user_id from public.hero_talents t where exists (select 1 from jsonb_object_keys(t.nodes) k where k = 'havora' or k like 'border.%')
           union select b.user_id from public.hero_talent_builds b where exists (select 1 from jsonb_object_keys(b.nodes) k where k = 'havora' or k like 'border.%')
           order by 1 loop
    select * into w from pg_temp.hr_lent_nodes_off(r.user_id);
    v_heroes := v_heroes + w.n_heroes; v_points := v_points + w.n_points; v_routes := v_routes + w.n_routes;
  end loop;
  raise notice '1702: % points back to % heroes, % saved routes trimmed', v_points, v_heroes, v_routes;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ─────────────
-- (a) no build and no saved route names a node the map does not have, and every `spent` is what its nodes cost.
-- (b) the probe: a Level 60 hero with a legal build of seven nodes, then three retired ones on top (a town, its hybrid, the crossing), and a
--     saved route of the same with its order. The worker gives back exactly three points, keeps the seven, leaves a build the server's own check
--     passes, trims the route and its order, and writes one journal row with the nodes it took. The hero's points do not move.
-- (c) IN A HUNT the engine keeps the build the hunt was shown with up to the hold, then reads the trimmed one.
-- (d) a second run writes nothing.
-- (e) a hero beside it that holds none is not written.
-- (f) the server refuses a retired node: a spend and a saved route both answer unknown_node.
do $chk$
declare
  c_a constant uuid := '000000c1-0000-4000-a000-000017020001';
  k   constant text := '000000c1-0000-4000-b000-00001702';
  c_kept constant jsonb := '{"challenge.r1": true, "challenge.r2": true, "challenge.r3": true, "challenge.x1": "long_hold", "mend.r1": true, "mend.r2": true, "mend.r3": true}';
  c_gone constant jsonb := '{"border.shield_restoration.town": "use_shelter", "border.shield_restoration.x": "guarded_mend", "havora": "use_fireball"}';
  c_order constant jsonb := '["mend.r1", "challenge.r1", "havora", "challenge.r2", "challenge.r3", "challenge.x1", "border.shield_restoration.town", "mend.r2", "mend.r3", "border.shield_restoration.x"]';
  w record; v jsonb; v_pts int; v_hunt text; v_sid uuid; v_was jsonb; v_other timestamptz; v_log int;
begin
  -- (a)
  if exists (select 1 from public.hero_talents t, jsonb_object_keys(t.nodes) k1 where k1 = 'havora' or k1 like 'border.%')
     or exists (select 1 from public.hero_talent_builds b, jsonb_object_keys(b.nodes) k2 where k2 = 'havora' or k2 like 'border.%')
     or exists (select 1 from public.hero_talent_builds b, jsonb_array_elements_text(case when jsonb_typeof(b.nodes->'order') = 'array' then b.nodes->'order' else '[]'::jsonb end) o
                 where o = 'havora' or o like 'border.%') then
    raise exception 'VERIFY(a): a build or a saved route still names a retired node'; end if;

  update public.hr_hunt_config set enabled = true where id;
  update public.hr_talent_rules set live = true where id;
  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1702 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character(0) refused: %', v - 'envelope'; end if;
  v := public.hr_create_character(1);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character(1) refused: %', v - 'envelope'; end if;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0001')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: enter refused: %', v - 'envelope'; end if;
  v_sid := (v->'session'->>'id')::uuid;
  update public.player_state set talent_auto = null where user_id = c_a;
  update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = c_a;
  delete from public.hero_talents where user_id = c_a;
  delete from public.hero_talent_log where user_id = c_a;
  delete from public.hunt_setup_holds where session_id = v_sid;
  if public.hr_talent_build_problem(c_kept) is not null then raise exception 'VERIFY-harness: the kept seven are no legal build (%)', public.hr_talent_build_problem(c_kept); end if;
  insert into public.hero_talents (user_id, slot, nodes, spent) values (c_a, 0, c_kept || c_gone, 10), (c_a, 1, c_kept, 7);
  insert into public.hero_talent_builds (user_id, slot, hunt_id, nodes) values (c_a, 0, 'hero', c_kept || c_gone || jsonb_build_object('order', c_order));
  select updated_at into v_other from public.hero_talents where user_id = c_a and slot = 1;
  v_pts := (public.hr_talents_view(c_a, 0)->>'points')::int;
  v_was := public.hr_talents_engine_of(c_a, 0);

  -- (b)
  select * into w from pg_temp.hr_lent_nodes_off(c_a);
  if w.n_heroes <> 1 or w.n_points <> 3 or w.n_routes <> 1 then raise exception 'VERIFY(b): the worker answered % (want 1 hero, 3 points, 1 route)', w; end if;
  v := public.hr_talents_view(c_a, 0);
  if v->'nodes' is distinct from c_kept or (v->>'spent')::int <> 7 or (v->>'points')::int <> v_pts
     or (select spent from public.hero_talents where user_id = c_a and slot = 0) <> 7 or public.hr_talent_build_problem(v->'nodes') is not null then
    raise exception 'VERIFY(b): the build after is % (spent %, points %)', v->'nodes', v->>'spent', v->>'points'; end if;
  if (select nodes from public.hero_talent_builds where user_id = c_a and slot = 0 and hunt_id = 'hero')
       is distinct from c_kept || '{"order": ["mend.r1", "challenge.r1", "challenge.r2", "challenge.r3", "challenge.x1", "mend.r2", "mend.r3"]}'::jsonb then
    raise exception 'VERIFY(b): the saved route after is %', (select nodes from public.hero_talent_builds where user_id = c_a and slot = 0 and hunt_id = 'hero'); end if;
  select count(*) into v_log from public.hero_talent_log where user_id = c_a;
  if v_log <> 1 or not exists (select 1 from public.hero_talent_log where user_id = c_a and slot = 0 and verb = 'reset' and n = 3 and level = 60 and meta->'nodes' = c_gone) then
    raise exception 'VERIFY(b): the journal holds % rows, or not the one that names what was taken', v_log; end if;

  -- (c)
  if public.hr_talents_engine_of(c_a, 0) is distinct from v_was then raise exception 'VERIFY(c): the fight already shown moved: %', public.hr_talents_engine_of(c_a, 0); end if;
  update public.hunt_sessions set settled_to = (select max(until) + interval '1 second' from public.hunt_setup_holds where session_id = v_sid) where id = v_sid;
  if public.hr_talents_engine_of(c_a, 0)->'nodes' is distinct from c_kept then
    raise exception 'VERIFY(c): past the hold the engine reads %', public.hr_talents_engine_of(c_a, 0); end if;

  -- (d)
  select * into w from pg_temp.hr_lent_nodes_off(c_a);
  if w.n_heroes <> 0 or w.n_points <> 0 or w.n_routes <> 0 or (select count(*) from public.hero_talent_log where user_id = c_a) <> 1 then
    raise exception 'VERIFY(d): a second run wrote again: %', w; end if;

  -- (e)
  if (select updated_at from public.hero_talents where user_id = c_a and slot = 1) is distinct from v_other
     or (select nodes from public.hero_talents where user_id = c_a and slot = 1) is distinct from c_kept then
    raise exception 'VERIFY(e): a hero that held none was written'; end if;

  -- (f)
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_spend(0, 'havora', 'use_fireball', (k || '0002')::uuid);
  if coalesce(v->>'error', '') <> 'unknown_node' then raise exception 'VERIFY(f): a retired node was sold: %', v - 'envelope'; end if;
  if public.hr_talent_build_problem(c_kept || c_gone) is distinct from 'unknown_node' then
    raise exception 'VERIFY(f): a saved route with a retired node reads %', public.hr_talent_build_problem(c_kept || c_gone); end if;

  raise exception 'NO-BORROWING-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'NO-BORROWING-PROBE-ROLLBACK' then raise; end if;
end $chk$;

drop function if exists pg_temp.hr_lent_nodes_off(uuid);
