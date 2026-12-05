-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1140-arm-personal-loot.sql — PERSONAL LOOT ON: the server switch `personal_loot` lit (lane/personal-loot-live,
--   backend-architect, 2026-12-05; 21-flame-temper-imbue-loot.md sections 4 and 9.4, 12-targets.md 8.11, 13-security-list.md S-31).
--
-- STATUS: supabase/migration-notes/1140-arm-personal-loot.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1076-personal-loot.sql (the column, the freeze, the read: built dark)
--   and after this lane's two forward catalogues, 1138-pity-margin-flame-temper-catalogue.generated.sql and
--   1139-pity-margin-trait-pieces-catalogue.generated.sql (the pity dials it was measured on, 8000 / 341).
-- EDGE FIRST: deploy this lane's edge (src/data/party.js PERSONAL_LOOT, the pity dials) BEFORE 1139, then 1138, 1139 and this file. The live
--   edge already plays personal loot (src/core/hunt-rewards.js payPersonal, 1076's lane): an instance that froze true is rolled by it.
-- CLIENT: none. The screens read the events the settle stores (a Rare's moment names its finder; no `rare_roll` line is made) and each
--   seat's own bag from the envelope. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- ONE ROW of hr_flags, enabled -> true: personal_loot. From the apply, every hunt instance made (hr_hunt_enter, a party start) or moved to
--   another ground freezes personal_loot true (trigger hr_hunt_loot_freeze), the read hands it (hr_hunt_instance_read) and the edge plays
--   it: each hero that took part in a kill rolls the kill's table at 1 / (the rollers) of each row on its own stream, a guaranteed row is
--   dealt by turns, and what it finds goes to its own bag (21 section 9.1). Coin, XP and the kill counters stay the living heroes' even split.
--   A hunt running at the apply keeps the party roll it froze until it is made again or moves ground (12-targets 8.11 item 4).
--   No table, function, grant, policy, catalogue row or number moves. trait_drops and trait_pieces (1136) stay lit; signatures and
--   inner_flame are NOT touched (each has its own turn-on).
--
-- ── THE BALANCE IT WAS ARMED ON (21 section 9.4, MEASURED on this lane's tree) ──
-- L1 no flood: a four's drop yield a head within 5% of the same heroes apart at one depth, five grounds. L2 pity: p90 hours to a first Rare
--   under 2x the mean, at grow 8000 / base 341 (1138, 1139).
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- One UPDATE on one primary key. The freeze reads hr_flag_on once per row it writes, inside the statement that makes or moves the instance,
--   under that statement's locks: an instance made before the commit froze false, one made after froze true, never half. A settle window
--   read before the apply and landed after it rolls by its instance's frozen rule, the same on both doors (CLAUDE.md section 6). The UPDATE
--   matches only a row not already on, so a second apply writes nothing (byte-identical). §1 compares every OTHER flag row before and after.
--
-- ── EXPLOIT SURFACE DELTA (S-31 on the pre-EA list, cleared GO 2026-12-04 dark; part C's residual: a statistical bound on a seat's Rare rows)
-- No client verb, no client grant. The rule is the server's switch frozen per instance, never a request value. Each seat's loot is its own
--   member's delta, bounded per seat by hr_hunt_apply_member (its journalled kills x the most one kill drops of the item, hr_hunt_kill_bounds,
--   refused value_over: tests/personal-loot-db.mjs PLD-3), and a roller rolls each row at most once a kill, so a party's ceiling per kill is
--   unchanged (each seat was bounded alone before too). A guaranteed item's units over every seat equal the party's kills of its carriers.
--   The Trait roll's pity is bounded by kills x the ground's pity step (1139). Part C's statistical bound on a seat's Rare rows is not built
--   (the same as dark); the per-seat kill bound is the hard one.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- No new row and no new statement a settle. A lit four writes each seat's own finds where the party roll wrote them round-robin, the same
--   units a kill on average; per-seat bag rows were measured lit inside the shipped baseline (tests/per-player-cost.mjs --lit, 1076's lane).
--
-- REVERSIBILITY: a later file sets the row back to false. Instances already frozen true finish on personal loot (the freeze is per hunt);
--   every hunt made after that file rolls the party split again. No row is lost.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: the switch, the freeze, the read, the per-seat bound and the pity catalogues are the ones this file was armed on ──
do $pre$
declare v_src text;
begin
  if not exists (select 1 from public.hr_flags where key = 'personal_loot') then
    raise exception 'arm-personal-loot §0: the personal_loot row is missing (1063-flame-temper.sql makes it, 1076-personal-loot.sql reads it)'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hunt_instances' and column_name = 'personal_loot') then
    raise exception 'arm-personal-loot §0: hunt_instances.personal_loot is missing (1076-personal-loot.sql first)'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_instances'::regclass and tgname = 'hr_hunt_loot_freeze' and tgenabled = 'O') then
    raise exception 'arm-personal-loot §0: the freeze trigger hr_hunt_loot_freeze is missing or disabled'; end if;
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hunt_loot_freeze()'::regprocedure);
  if position('new.personal_loot := public.hr_flag_on(''personal_loot'');' in v_src) = 0 or position('new.personal_loot := old.personal_loot;' in v_src) = 0 then
    raise exception 'arm-personal-loot §0: the freeze does not read the switch on a new ground and keep the frozen rule otherwise'; end if;
  if position('''personal_loot'', v_i.personal_loot,' in (select prosrc from pg_proc where oid = 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure)) = 0 then
    raise exception 'arm-personal-loot §0: hr_hunt_instance_read does not hand the instance''s frozen rule'; end if;
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)'::regprocedure);
  if position('public.hr_hunt_kill_bounds' in v_src) = 0 or position('value_over' in v_src) = 0 then
    raise exception 'arm-personal-loot §0: hr_hunt_apply_member does not bound each seat''s items by its own kills'; end if;
  if not exists (select 1 from public.hr_loot_rules where id = 1 and pity_grow_pm >= 0 and pity_base_pm between 1 and 1000) then
    raise exception 'arm-personal-loot §0: the pity''s catalogue row (hr_loot_rules) is missing (1138-pity-margin-flame-temper-catalogue.generated.sql)'; end if;
  if (select count(*) from public.hr_piece_grounds where hunt_id in ('muster_barrows', 'hasks_ford', 'the_slake', 'pyre_field', 'krells_hold')
        and max_rank >= 1 and pity_step_rare > 0) <> 5 then
    raise exception 'arm-personal-loot §0: the five open Trait grounds carry no pity step (1139-pity-margin-trait-pieces-catalogue.generated.sql)'; end if;
end $pre$;

-- ── §1 THE FLIP (one row; every other flag row compared before and after) ─────
do $mig$
declare v_before text; v_after text;
begin
  v_before := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key <> 'personal_loot');
  update public.hr_flags set enabled = true where key = 'personal_loot' and enabled is distinct from true;
  v_after := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key <> 'personal_loot');
  if v_before is distinct from v_after then raise exception 'arm-personal-loot §1: another flag moved (% -> %)', v_before, v_after; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED on the switch as this file leaves it, every probe rolled back ──
-- (a) the row is on, and the Trait switches 1136 lit are still on.
-- (b) LIT AS APPLIED: a fresh hero entering Muster Barrows by the real door, the switch untouched, freezes personal_loot true and the read
--     hands true; an UPDATE that names the column keeps it.
-- (c) A HUNT RUNNING AT THE APPLY: an instance made while the switch was off keeps its party roll once it is lit (the read hands false), a
--     restart on the same ground keeps it, and a move to another ground re-reads the lit switch (true).
-- (d) THE GRANTS: no client role writes hr_flags or hunt_instances or reaches the freeze or the read; grant hygiene is quiet.
-- (e) no probe row leaked.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000001140';
  c_ground constant text := 'muster_barrows';
  c_other constant text := 'hasks_ford';
  v jsonb; v_sid uuid; v_iid uuid;
begin
  -- (a)
  if not public.hr_flag_on('personal_loot') then raise exception 'arm-personal-loot §4(a): personal_loot is not on'; end if;
  if (select count(*) from public.hr_flags where key in ('trait_drops', 'trait_pieces') and enabled) <> 2 then
    raise exception 'arm-personal-loot §4(a): a Trait switch 1136 lit is off'; end if;
  if not exists (select 1 from public.hr_hunt_grounds where hunt_id = c_ground) or not exists (select 1 from public.hr_hunt_grounds where hunt_id = c_other) then
    raise exception 'arm-personal-loot §4-harness: % or % is not a ground', c_ground, c_other; end if;
  begin
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Loot Live') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'arm-personal-loot §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'arm-personal-loot §4-harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(60) where user_id = c_u and slot = 0;

    -- (b) lit as applied
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, c_ground, '[]'::jsonb, 0, null, '000000c0-0000-4000-a000-000000011401'::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'arm-personal-loot §4(b)-harness: entering % answered %', c_ground, v; end if;
    select h.id, h.instance_id into v_sid, v_iid from public.hunt_sessions h where h.user_id = c_u and h.slot = 0 and h.ended_at is null;
    if (select personal_loot from public.hunt_instances where id = v_iid) is distinct from true
       or public.hr_hunt_instance_read(c_u, 0)->'instance'->'personal_loot' is distinct from 'true'::jsonb then
      raise exception 'arm-personal-loot §4(b): a hunt entered after the apply froze % and the read hands %',
        (select personal_loot from public.hunt_instances where id = v_iid), public.hr_hunt_instance_read(c_u, 0)->'instance'->'personal_loot'; end if;
    update public.hunt_instances set personal_loot = false where id = v_iid;
    if (select personal_loot from public.hunt_instances where id = v_iid) is distinct from true then
      raise exception 'arm-personal-loot §4(b): an UPDATE naming the column moved the frozen rule'; end if;
    perform public.hr_hunt_close(v_sid, 'left', now(), true);
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;

    -- (c) a hunt running at the apply: made dark, then the switch lights
    update public.hr_flags set enabled = false where key = 'personal_loot';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, c_ground, '[]'::jsonb, 0, null, '000000c0-0000-4000-a000-000000011402'::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'arm-personal-loot §4(c)-harness: entering % dark answered %', c_ground, v; end if;
    select h.id, h.instance_id into v_sid, v_iid from public.hunt_sessions h where h.user_id = c_u and h.slot = 0 and h.ended_at is null;
    update public.hr_flags set enabled = true where key = 'personal_loot';
    if (select personal_loot from public.hunt_instances where id = v_iid) is distinct from false
       or public.hr_hunt_instance_read(c_u, 0)->'instance'->'personal_loot' is distinct from 'false'::jsonb then
      raise exception 'arm-personal-loot §4(c): the lit switch moved a running hunt''s rule (frozen %, read %)',
        (select personal_loot from public.hunt_instances where id = v_iid), public.hr_hunt_instance_read(c_u, 0)->'instance'->'personal_loot'; end if;
    update public.hunt_instances set hunt_id = hunt_id where id = v_iid;
    if (select personal_loot from public.hunt_instances where id = v_iid) is distinct from false then
      raise exception 'arm-personal-loot §4(c): a restart on the same ground re-read the switch'; end if;
    update public.hunt_instances set hunt_id = c_other where id = v_iid;
    if (select personal_loot from public.hunt_instances where id = v_iid) is distinct from true then
      raise exception 'arm-personal-loot §4(c): a move to another ground kept the party roll under the lit switch'; end if;

    raise exception using errcode = 'HR140', message = 'arm-personal-loot §4 complete - rolling back';
  exception when sqlstate 'HR140' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (d) the grants
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r), unnest(array['insert', 'update', 'delete']) p(pr), unnest(array['public.hr_flags', 'public.hunt_instances']) t(tb)
              where has_table_privilege(g.r, t.tb, p.pr))
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(array['public.hr_hunt_loot_freeze()',
                 'public.hr_hunt_instance_read(uuid,integer)']) s(sig) where has_function_privilege(g.r, s.sig, 'execute')) then
    raise exception 'arm-personal-loot §4(d): a client role writes the switch or the instances, or reaches the freeze or the read'; end if;
  perform public.hr_assert_grant_hygiene(true);
  -- (e)
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.hunt_sessions where user_id = c_u)
     or not public.hr_flag_on('personal_loot') then
    raise exception 'arm-personal-loot §4(e): a probe row leaked, or the probe left the switch off'; end if;
  raise notice 'arm-personal-loot: personal_loot on; a new hunt freezes it, a running one keeps its party roll until it moves ground; all green';
end $chk$;
