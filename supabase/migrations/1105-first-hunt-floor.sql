-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1105-first-hunt-floor.sql — A FIRST HUNT OPENS AT THE GROUND'S FLOOR, NOT STEP 0: a hero who never held a step on
--   a Danger scale ground starts its first hunt there at the band's floor (hr_danger_grounds.floor_step); a hero who held one keeps its
--   saved depth, a margin under it, as before (lane/first-hunt-floor, backend-architect, 2026-12-01; docs/design/redesign/12-targets.md
--   section 3.1 and C-8).
--
-- STATUS: supabase/migration-notes/1105-first-hunt-floor.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1061-danger-grounds-danger-catalogue.generated.sql as this lane
--   regenerated it (hr_danger_grounds.floor_step, tools/gen-danger.mjs from src/data/danger.js DANGER_GROUNDS floorStep) and after
--   1057-danger-falls.sql (whose hr_danger_freeze it restates; no later file writes it). §0 refuses without either.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §3 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- 12-targets 3.1: "A first-ever hunt starts at the band's floor, not step 0, which removes most of the 2 h opening climb (C-8)". The
-- floor is cut where a fresh company holds (src/data/danger.js BAND_RULE: the LOW four's lowest seed less floorUnder), so it is the step a
-- company that has just arrived can stand at. 1056's freeze read a hero with no held step as step 0 (coalesce(danger_held, 0)), so the
-- first hunt on Muster Barrows (floor 520), Hask's Ford (535), the Slake (45) and the Coppercap Warrens (25) opened at the ground as built
-- and spent its first hours climbing, and one fresh hero in a party dragged a held company back to step 0 with it.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_danger_freeze (trigger, AFTER INSERT ON hunt_sessions, the instance's first session only; unchanged otherwise): each hero seated at
--   the open (hunt_party_members, or the opener) gives a start: hunt_density.danger_held less hr_danger_rules.start_margin when it held
--   a step on this ground, else the ground's hr_danger_grounds.floor_step (no row, or a row with danger_held null: a tier-era row). The
--   instance opens at the LOWEST of those, never under 0: a weaker hero still sets the party's start (DZ-4), and a saved depth under the
--   floor is kept, never raised to it (a company that fell back under the floor returns where it held). The stance rule is 1057's.
-- No client verb, grant, table or write path. The engine reads the frozen step through hr_hunt_instance_read (both doors), as before.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- No new writer: the same trigger in the same transaction as the session insert (hr_hunt_enter's locks). The floor is a catalogue read.
-- A second apply finds the body at its post pin (§0) and restates the same text: byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None added. The floor is the server's own catalogue row (generated from src/data, tools/gen-danger.mjs --check), never a client value.
-- The window bound (1056 hr_danger_prove / hr_danger_bound) reads the frozen start as danger_top, so a hunt that opens at the floor is
-- bounded from the floor: a first window can claim no step past the floor plus its climb. The floor is under every ground's reference
-- step (1061 VERIFY a), so a fresh hero's first kills pay at most the reference's share (PAY.floor and the depth ratio under it).
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No row and no byte. One more PK probe of hr_danger_grounds (11 rows, cached) at the first session of a scale instance: microseconds,
-- about 60k a month at 100x. A first hunt that opens at the floor plays fewer, longer kills than one at step 0 (the formula pull at a
-- deeper step), so its ledger and settle rows are at most what a held company's are: no cost per hero-hour above the held hunt's.
--
-- EDGE: none. The engine plays the step it is handed (src/core/hunt/danger.js riskOf); no src/core or src/data change.
-- REVERSIBLE: restate 1057's hr_danger_freeze (its body, md5 f236ffa1d6854e55d198025ba05c5cc1, §0's pre pin). floor_step stays in the
--   catalogue, unread.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- The restated body is the image this file was written against (1057-danger-falls.sql's, the replayed chain on set/v0.2.144) or this
-- file's own (a second apply): md5 of prosrc with carriage returns removed.
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_grounds' and column_name = 'floor_step')
     or exists (select 1 from public.hr_danger_grounds g where g.floor_step is null) then
    raise exception 'PRECONDITION: apply 1061-danger-grounds-danger-catalogue.generated.sql as lane/first-hunt-floor regenerated it (hr_danger_grounds.floor_step on every row)'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_rules' and column_name = 'default_risk') then
    raise exception 'PRECONDITION: apply 1057-danger-falls.sql and its catalogue first (hr_danger_rules.default_risk)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_danger_freeze()');
  if v_md5 is null then raise exception 'PIN: public.hr_danger_freeze() is missing'; end if;
  if v_md5 is distinct from 'f236ffa1d6854e55d198025ba05c5cc1' and v_md5 is distinct from '14f1aeab0fe469a09fe114a3d1996476' then
    raise exception 'PIN: public.hr_danger_freeze() is neither the image this file was written against (f236ffa1d6854e55d198025ba05c5cc1) nor its own (14f1aeab0fe469a09fe114a3d1996476): md5 % - another file moved it; re-pin', v_md5;
  end if;
end $mig$;

-- ── §1 THE FREEZE: hr_danger_freeze RESTATED WHOLE (1057's, + the first hunt's floor) ───────────────────────────────────────────────
create or replace function public.hr_danger_freeze()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_i public.hunt_instances%rowtype; v_lu uuid; v_ls int; v_risk text; v_start int; v_margin int; v_floor int;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): the instance's first session (density still null: hr_hunt_density_freeze fires after this one,
  -- by name) freezes the leader's stance and the start step; nothing writes them again until a restart nulls density.
  select * into v_i from public.hunt_instances where id = new.instance_id;
  if not found or v_i.density is not null then return null; end if;
  select p.leader_user, p.leader_slot into v_lu, v_ls from public.hunt_parties p where p.id = new.instance_id and p.closed_at is null;
  select hp.risk into v_risk from public.hero_plans hp where hp.user_id = coalesce(v_lu, new.user_id) and hp.slot = coalesce(v_ls, new.slot);
  -- DANGER-FALLS (1057-danger-falls.sql): on a ground the scale opens on, a plan that names no stance plays the catalogue's default
  -- (hr_danger_rules.default_risk, src/data/danger.js DEFAULT_RISK: 02 package 8, the first party ground runs on Steady); no verb first
  if v_risk is null and exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    select r.default_risk into v_risk from public.hr_danger_rules r where r.id;
  end if;
  if v_risk is null or not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk)
     or not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    if v_i.risk is not null then update public.hunt_instances set risk = null, danger = null, danger_top = null where id = new.instance_id; end if;
    return null;
  end if;
  select r.start_margin into v_margin from public.hr_danger_rules r where r.id;
  -- FIRST-HUNT-FLOOR (1105-first-hunt-floor.sql; 12-targets 3.1 and C-8): a hero who never held a step on this ground opens at the
  -- band's floor (hr_danger_grounds.floor_step), not step 0; a hero who held one opens a margin under it, as before, even under the
  -- floor (its saved depth is kept). The party opens at the lowest of its heroes' starts.
  select g.floor_step into v_floor from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id;
  select greatest(0, coalesce(min(case when d.danger_held is null then coalesce(v_floor, 0)
                                       else d.danger_held - coalesce(v_margin, 0) end), 0)) into v_start
    from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
          union select new.user_id, new.slot) s
    left join public.hunt_density d on d.user_id = s.user_id and d.slot = s.slot and d.hunt_id = v_i.hunt_id;
  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start where id = new.instance_id;
  return null;
end $fn$;
revoke execute on function public.hr_danger_freeze() from public, anon, authenticated, service_role;

-- ── §2 THE ENGINE ROLES: the trigger is no one's to call ─────────────────────
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then revoke execute on function public.hr_danger_freeze() from hr_engine; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then revoke execute on function public.hr_danger_freeze() from hr_tick; end if;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $$
declare
  v_u      constant uuid := '000000c0-0000-4000-a000-00000001f105';
  k        text := '000000c0-0000-4000-a000-0000';
  -- the scale ground with the deepest floor: its first hunt tells the floor from step 0 and from a held start
  c_ground constant text := (select g.hunt_id from public.hr_danger_grounds g order by g.floor_step desc nulls last, g.hunt_id limit 1);
  v_floor  int := (select g.floor_step from public.hr_danger_grounds g where g.hunt_id = c_ground);
  v_margin int := (select r.start_margin from public.hr_danger_rules r where r.id);
  v_def    text := (select r.default_risk from public.hr_danger_rules r where r.id);
  v jsonb; v_role text; v_iid uuid; v_sid uuid; v_held int; v_want int; v_n int := 0;
begin
  -- (a) THE CATALOGUE AND THE GRANTS: every scale ground has a floor under its reference; the probe's ground has one deep enough to tell
  --     a first hunt from step 0 and from a held start under it; no client role runs the trigger or reads the catalogue
  if c_ground is null or v_floor is null or v_margin is null or v_def is null then
    raise exception 'VERIFY(a): the catalogue reads ground %, floor %, margin %, default %', c_ground, v_floor, v_margin, v_def; end if;
  if exists (select 1 from public.hr_danger_grounds g where g.floor_step is null or g.floor_step < 0 or g.floor_step >= g.ref_step) then
    raise exception 'VERIFY(a): a scale ground''s floor is missing or not under its reference step'; end if;
  if v_floor <= v_margin then
    raise exception 'VERIFY(a): CONTROL: the deepest floor (% on %) is not past the start margin %, so no probe tells it from step 0', v_floor, c_ground, v_margin; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_function_privilege(v_role, 'public.hr_danger_freeze()', 'execute') then raise exception 'VERIFY(a): % runs hr_danger_freeze', v_role; end if;
    if has_table_privilege(v_role, 'public.hr_danger_grounds', 'select') then raise exception 'VERIFY(a): % reads hr_danger_grounds', v_role; end if;
  end loop;

  begin
    update public.hr_hunt_config set enabled = true where id;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Floor') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '1105-first-hunt-floor §3 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(60) where user_id = v_u and slot = 0;
    if exists (select 1 from public.hunt_density where user_id = v_u and slot = 0 and hunt_id = c_ground) then
      raise exception 'VERIFY(b): CONTROL: the new hero already holds a row on %', c_ground; end if;

    -- (b) THE FIRST HUNT: a hero who never held a step on the ground (no row; then a tier-era row with no held step) opens at its floor,
    --     the instance and both doors' read alike (hr_hunt_instance_read: the tick, browser closed, and the viewed settle)
    -- (c) A LATER HUNT KEEPS ITS SAVED DEPTH: a held step a margin under it, past the floor or under it (never raised to the floor)
    for v_held, v_want in select * from (values
        (null::int, v_floor),                        -- (b) no row
        (-1, v_floor),                               -- (b) a row with danger_held null
        (v_floor + 100, v_floor + 100 - v_margin),   -- (c) a saved depth past the floor
        (v_floor - 1, v_floor - 1 - v_margin)) t(h, w) loop   -- (c) a saved depth under the floor, kept
      v_n := v_n + 1;
      if v_held = -1 then
        insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values (v_u, 0, c_ground, 0, null)
          on conflict (user_id, slot, hunt_id) do update set danger_held = null;
      elsif v_held is not null then
        insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values (v_u, 0, c_ground, 0, v_held)
          on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held;
      end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u and slot = 0;
      delete from public.hr_rate_counters where user_id = v_u;
      v := public.hr_hunt_enter(0, c_ground, '[]'::jsonb, 0, null, (k || 'f105000' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b/c) probe %: entering % answered %', v_n, c_ground, v; end if;
      select h.id, h.instance_id into v_sid, v_iid from public.hunt_sessions h where h.user_id = v_u and h.slot = 0 and h.ended_at is null;
      if (select risk from public.hunt_instances where id = v_iid) is distinct from v_def
         or (select danger from public.hunt_instances where id = v_iid) is distinct from v_want
         or (select danger_top from public.hunt_instances where id = v_iid) is distinct from v_want then
        raise exception 'VERIFY(%) probe %: held % on % (floor %) froze % at % (top %), want % at %', case when v_n <= 2 then 'b' else 'c' end, v_n,
          v_held, c_ground, v_floor, (select risk from public.hunt_instances where id = v_iid), (select danger from public.hunt_instances where id = v_iid),
          (select danger_top from public.hunt_instances where id = v_iid), v_def, v_want; end if;
      v := public.hr_hunt_instance_read(v_u, 0)->'members'->0->'session'->'options';
      if v->>'risk' is distinct from v_def or (v->>'danger')::int is distinct from v_want then
        raise exception 'VERIFY(%) probe %: both doors read options %, want % at %', case when v_n <= 2 then 'b' else 'c' end, v_n, v, v_def, v_want; end if;
      perform public.hr_hunt_close(v_sid, 'left', now(), true);
    end loop;
    raise exception using errcode = 'HRF05', message = '1105-first-hunt-floor §3 complete - rolling back';
  exception when sqlstate 'HRF05' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from auth.users where id = v_u)
     or exists (select 1 from public.hunt_density where user_id = v_u) then
    raise exception 'VERIFY(d): §3 LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1105-first-hunt-floor: a first hunt opens at the ground''s floor (% on %), a later one a margin under its saved depth; all green', v_floor, c_ground;
end $$;
