-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1141-talents-armed.sql — THE SETTLE READS THE ROADS, AND THE STANDING RULE'S INPUTS HOLD FOR THE HUNT
--   (lane/arm-talents-temper, backend-architect, 2026-12-05; pre-EA Security review 2026-12-04 part C, finding C-2's Talents lighting
--   condition and its standing-rule note: .claude/coordination/security-review-2026-12-04/part-c.md; 13-security-list.md S-12, S-25).
--
-- STATUS: supabase/migration-notes/1141-talents-armed.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1130-lever-sweep.sql (hr_hunt_open_refusal), 1094-bag-full-ends-hunt.sql
--   (hr_hunt_member_state's last body), 1073-talents-plan-server.sql (hr_talents_view's and hr_talent_plan_walk's), 1064-roads-sample.sql
--   (hr_talent_build_save's) and 1051-company-start.sql (hr_hero_ground_of, read, never restated); BEFORE the forward catalogue file that
--   lights the switch (tools/gen-talents.mjs with TALENT_RULES.live true: its §0 refuses a chain without this file). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- (1) THE SETTLE NEVER READ THE BUILD. hunt-settle.js memberInput reads the member's `talents` (the nodes the engine grants at every
--     boundary), but the settle's member read is hr_hunt_member_state (2027-02-02-settle-cost.sql: "the engine inputs, and nothing else"),
--     which carried no `talents` key: lit as it stood, the Talents tab would spend points the fight never played. hr_hunt_member_state now
--     hands `talents`: hr_talents_engine_of, the three keys the engine reads.
-- (2) THE STANDING RULE AT THE COMMIT (part C, "also check at lighting"). The rule (1069, 1073 hr_talent_standing) spends a new Level's
--     points when the commit that credits the Level writes level_xp: the window's END, an instant the tick's 90 s cuts and the viewed door's
--     cuts place apart, so the same hunt played the new point from two different instants. The engine now plays the rule's walk itself from
--     the swing the Level arrives (src/core/talents.js standingBuild, at every boundary: combat-sim.js syncUnit, hunt-spawn.js heroAtLevel),
--     so it hands the engine the rule's two other inputs: `auto` (the plan) and `walk` (the saved build the rule walks first). For the
--     engine's walk to be the commit's, every input must hold for the hunt. The nodes, the setting and the weapon already do (1130: every
--     Talents verb answers hunt_open; the edge's equip refuses in a hunt). Two did not:
--       the plan's GROUND (hr_hero_ground_of: a hero_plans row written after the hunt opened, as hr_hunt_party_invite_own's updated_at, moved
--         it mid-hunt): hr_talent_plan_ground holds it while a hunt is open (the ground last entered that is not a yard), and
--       its SAVED BUILD (hr_talent_build_save wrote it mid-hunt: lever-horizon-sweep's ACCEPTED row "the standing rule's commit-time walk of a
--         plan is the lighting check"): saving the walked ground's build now answers hunt_open while the hero hunts. A build for any other
--         ground is a plan and saves any time (no settle reads it this hunt).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- NEW (internal, no grant) hr_talent_plan_ground(p_user, p_slot) -> text: the ground whose saved build the standing rule walks. While a hunt
--   is open: the ground the hero last entered that is not a training ground (hr_hero_ground_of's own second branch); in town:
--   hr_hero_ground_of (the plan's ground when set after its last hunt, else that hunt's). plpgsql (a SET-clause SQL body re-plans every call:
--   tests/settle-budget.mjs SB-3), read in the settle.
-- NEW (internal, no grant) hr_talent_walk_draft(p_user, p_slot) -> jsonb: that ground's saved build (hero_talent_builds.nodes), or null.
-- NEW (internal, no grant) hr_talents_engine_of(p_user, p_slot) -> jsonb: null while hr_talent_rules.live is false or for no hero, else
--   { live: true, nodes (hero_talents, {} for none), auto (player_state.talent_auto), walk (hr_talent_walk_draft while auto is set, else
--   null) }: what the engine reads (hunt-settle.js memberInput `_talents`, `_talentAuto`, `_talentWalk`).
-- SPLICED (each one insertion at an anchor held exactly once; a second apply finds its own text and moves nothing):
--   hr_hunt_member_state   + 'talents', hr_talents_engine_of(...)            (the settle's read; null while dark)
--   hr_talents_view        + 'walk', hr_talent_walk_draft(...) while auto     (hr_state_of's section carries the engine's three keys too, so
--                                                                             tests/hunt-sessions-settle.mjs MEMBER-STATE's twin read agrees)
--   hr_talent_plan_walk    hr_hero_ground_of -> hr_talent_plan_ground          (the rule's ground, held for the hunt)
--   hr_talent_build_save   + hunt_open (hr_hunt_open_refusal) for the ground hr_talent_plan_ground names, after the lock and the key's replay
-- ERRORS: hunt_open on hr_talent_build_save (an existing code, src/data/refusal-words.js). No new code, verb or grant.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Reads only, under the settle's own read (hr_hunt_instance_read). A save takes hr_hunt_lock (as before) and reads the open session under it,
-- the session that hr_hunt_enter opens under the same lock, so a save racing an enter is wholly before it (a town save) or wholly after
-- it (refused). Its key is replayed before the refusal, so a key decided in town still answers its decision. The commit's walk reads the
-- same rows the read did: nothing that writes them is answered while the hunt is open.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Narrower: one more verb refuses an open hunt. The engine reads three more keys of the hero's own server rows; no client value reaches
-- them past the verbs' own catalogue checks (a saved build is checked whole when saved: hr_talent_build_problem). Nothing crosses to another
-- player. Dark until the arming catalogue lights the switch: hr_talents_engine_of answers null and the engine reads no build.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- Dark: one primary-key read of hr_talent_rules per member a settle reads. Lit: plus three primary-key reads (player_state is already held,
-- hero_talents, hero_talent_builds) and, while auto is set, the open-session index read and one hunt_sessions index read; no statement, row
-- write or ledger row added to a settle. The member read grows by the build (~2 KB at Level 300) and one saved build.
--
-- EDGE: none of its own (dark, `talents` is null, which an older engine and the new one both read as no build). The hr-accrue that plays the
--   rule's walk (src/core/talents.js standingBuild, hunt-settle.js memberInput) must be live BEFORE the arming catalogue lights the switch
--   (that file is EDGE-ORDER after).
-- REVERSIBLE: put the four anchors back (§2's find texts) and drop the three helpers.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hero_talents') is null or to_regclass('public.hero_talent_builds') is null or to_regclass('public.hr_talent_rules') is null
     or to_regclass('public.hr_training_grounds') is null or to_regclass('public.hunt_sessions') is null then
    raise exception 'PRECONDITION: the Roads (1064-roads-sample.sql) and the hunt sessions first'; end if;
  if to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null or to_regprocedure('public.hr_hero_ground_of(uuid,integer)') is null
     or to_regprocedure('public.hr_talent_plan_walk(uuid,integer,boolean)') is null or to_regprocedure('public.hr_talents_view(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_member_state(uuid,integer)') is null or to_regprocedure('public.hr_talent_build_save(integer,text,jsonb,uuid)') is null
     or to_regprocedure('public.hr_talent_standing()') is null then
    raise exception 'PRECONDITION: apply 1130-lever-sweep.sql, 1094-bag-full-ends-hunt.sql and 1073-talents-plan-server.sql first'; end if;
end $mig$;

-- ── §1 THE THREE HELPERS ─────────────────────────────────────────────────────
create or replace function public.hr_talent_plan_ground(p_user uuid, p_slot integer)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_g text;
begin
  -- TALENTS-ARMED (1141-talents-armed.sql): the ground whose saved build the standing rule walks. HELD FOR THE HUNT: while a hunt is open, the
  -- ground the hero last entered that is not a yard (hr_hero_ground_of's own second branch), never a plan written after it opened; in town,
  -- hr_hero_ground_of. The engine reads the build it names at the window's start and the commit walks it at the window's end: one ground.
  if exists (select 1 from public.hunt_sessions s where s.user_id = p_user and s.slot = p_slot and s.ended_at is null) then
    select h.hunt_id into v_g from public.hunt_sessions h
     where h.user_id = p_user and h.slot = p_slot and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)
     order by h.entered_at desc, h.id limit 1;
    return v_g;
  end if;
  return public.hr_hero_ground_of(p_user, p_slot);
end $fn$;
comment on function public.hr_talent_plan_ground(uuid, integer) is '1141-talents-armed.sql: the ground whose saved build the standing rule walks, held while a hunt is open. Internal.';

create or replace function public.hr_talent_walk_draft(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_g text; v_d jsonb;
begin
  -- TALENTS-ARMED (1141-talents-armed.sql): the saved build hr_talent_plan_walk walks first (hr_talent_plan_ground's), or null.
  v_g := public.hr_talent_plan_ground(p_user, p_slot);
  if v_g is null then return null; end if;
  select b.nodes into v_d from public.hero_talent_builds b where b.user_id = p_user and b.slot = p_slot and b.hunt_id = v_g;
  return v_d;
end $fn$;
comment on function public.hr_talent_walk_draft(uuid, integer) is '1141-talents-armed.sql: the saved build the standing rule walks first, or null. Internal.';

create or replace function public.hr_talents_engine_of(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_auto text; v_nodes jsonb;
begin
  -- TALENTS-ARMED (1141-talents-armed.sql): THE ROADS AS THE ENGINE READS THEM (hunt-settle.js memberInput): the build it grants at every
  -- boundary, the standing rule's plan and the saved build that rule walks first (src/core/talents.js standingBuild plays the walk from the
  -- swing a Level arrives). Null while the switch is off (no settle grants a node, no hero pays an idle point) or for no hero.
  if not coalesce((select r.live from public.hr_talent_rules r where r.id), false) then return null; end if;
  select ps.talent_auto into v_auto from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  v_nodes := coalesce((select t.nodes from public.hero_talents t where t.user_id = p_user and t.slot = p_slot), '{}'::jsonb);
  return jsonb_build_object('live', true, 'nodes', v_nodes, 'auto', v_auto,
    'walk', case when v_auto is not null then public.hr_talent_walk_draft(p_user, p_slot) end);
end $fn$;
comment on function public.hr_talents_engine_of(uuid, integer) is '1141-talents-armed.sql: the Roads as the engine reads them (nodes, auto, walk), null while the switch is off. Internal.';

do $mig$
declare v_fn text; v_role text;
begin
  foreach v_fn in array array['public.hr_talent_plan_ground(uuid,integer)', 'public.hr_talent_walk_draft(uuid,integer)', 'public.hr_talents_engine_of(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_fn);
    foreach v_role in array array['hr_engine'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_fn, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §2 THE FOUR SPLICES ──────────────────────────────────────────────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (1) the settle's member read hands the engine the Roads
    (1, 'public.hr_hunt_member_state(uuid,integer)',
     $a$    'gm', public.hr_gm_section(p_user, v_st.slot),
$a$,
     $b$    'gm', public.hr_gm_section(p_user, v_st.slot),
    -- TALENTS-ARMED (1141-talents-armed.sql): the Roads as the engine reads them (hunt-settle.js memberInput: the build, the standing rule's
    -- plan and the saved build it walks), null while the switch is off. hr_state_of's `talents` section carries the same three keys.
    'talents', public.hr_talents_engine_of(p_user, v_st.slot),
$b$),
    -- (2) the envelope's section says the saved build the rule walks (the engine's third key)
    (2, 'public.hr_talents_view(uuid,integer)',
     $a$    'auto', v_auto,
$a$,
     $b$    'auto', v_auto,
    -- TALENTS-ARMED (1141-talents-armed.sql): `walk`, the saved build the standing rule walks first (hr_talent_plan_ground's), while the rule is on
    'walk', case when v_auto is not null then public.hr_talent_walk_draft(p_user, p_slot) end,
$b$),
    -- (3) the rule walks the ground held for the hunt
    (3, 'public.hr_talent_plan_walk(uuid,integer,boolean)',
     $a$  hunt := public.hr_hero_ground_of(p_user, p_slot);
$a$,
     $b$  -- TALENTS-ARMED (1141-talents-armed.sql): the plan's ground held while a hunt is open (hr_talent_plan_ground), the ground the engine read
  hunt := public.hr_talent_plan_ground(p_user, p_slot);
$b$),
    -- (4) the walked ground's saved build is saved in town only
    (4, 'public.hr_talent_build_save(integer,text,jsonb,uuid)',
     $a$  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
$a$,
     $b$  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- TALENTS-ARMED (1141-talents-armed.sql; Security 2026-12-04 C-2, the lighting note): the saved build the standing rule walks while the hero
  -- hunts (hr_talent_plan_ground's) holds for the hunt: saved in town only. A build for any other ground is a plan and saves any time.
  if p_hunt = public.hr_talent_plan_ground(v_uid, p_slot) then
    v_r := public.hr_hunt_open_refusal('talent_build', v_uid, p_slot);
    if v_r is not null then return v_r; end if;
  end if;
$b$)) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    -- a second apply: the body already holds the insertion
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    if v_n <> 1 then raise exception 'TALENTS-ARMED splice %: % holds its anchor % times, want 1 - another file moved it; re-read', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ─────────────
-- (a) the three helpers are no client's (nor the engine's: the settle reaches them only through the member read); hygiene STRICT is green.
-- (b) each splice holds exactly once; the rule's walk reads no hr_hero_ground_of any more.
-- (c) THE PROBE, dark: the engine's read and the member read's `talents` are null.
-- (d) lit (inside the rolled-back probe): a Level 12 hero with no build, Spend as suggested on, a saved build for the ground it enters: the
--     member read hands { live, nodes {}, auto party, walk = that build }, the section's `walk` is the same, and both are hr_talents_engine_of.
-- (e) hunting: saving the walked ground's build answers hunt_open and moves nothing; another ground's build saves; a plan written after the
--     hunt opened moves hr_hero_ground_of but not the rule's ground, and the engine's walk stays the hunted ground's build.
-- (f) the standing rule on a Level-up mid-hunt walks the hunted ground's build first (both planned nodes), then spends every point left.
do $chk$
declare
  c_a  constant uuid := '000000c1-0000-4000-a000-000011350001';
  k    constant text := '000000c1-0000-4000-b000-0000';
  c_draft constant jsonb := '{"mend.r1": true, "mend.r2": true}'::jsonb;
  v    jsonb; v_fn text; v_mark text; v_hunt text; v_hunt2 text; v_sid uuid; v_n jsonb;
begin
  -- (a)
  foreach v_fn in array array['public.hr_talent_plan_ground(uuid,integer)', 'public.hr_talent_walk_draft(uuid,integer)', 'public.hr_talents_engine_of(uuid,integer)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute')
       or has_function_privilege('service_role', v_fn, 'execute') then
      raise exception 'VERIFY(a): a client role executes %', v_fn; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  -- (b)
  for v_fn, v_mark in select * from (values
    ('public.hr_hunt_member_state(uuid,integer)', '''talents'', public.hr_talents_engine_of(p_user, v_st.slot)'),
    ('public.hr_talents_view(uuid,integer)', '''walk'', case when v_auto is not null then public.hr_talent_walk_draft(p_user, p_slot) end'),
    ('public.hr_talent_plan_walk(uuid,integer,boolean)', 'hunt := public.hr_talent_plan_ground(p_user, p_slot);'),
    ('public.hr_talent_build_save(integer,text,jsonb,uuid)', 'v_r := public.hr_hunt_open_refusal(''talent_build'', v_uid, p_slot);')) t(f, m) loop
    if (select (length(prosrc) - length(replace(prosrc, v_mark, ''))) / length(v_mark) from pg_proc where oid = v_fn::regprocedure) <> 1 then
      raise exception 'VERIFY(b): % does not hold its splice exactly once', v_fn; end if;
  end loop;
  if position('public.hr_hero_ground_of(' in (select prosrc from pg_proc where oid = 'public.hr_talent_plan_walk(uuid,integer,boolean)'::regprocedure)) > 0 then
    raise exception 'VERIFY(b): the standing rule''s walk still reads hr_hero_ground_of'; end if;

  -- THE PROBE
  update public.hr_hunt_config set enabled = true where id;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id)
   order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  select g.hunt_id into v_hunt2 from public.hr_hunt_grounds g
   where g.hunt_id <> v_hunt and not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by g.hunt_id limit 1;
  if v_hunt is null or v_hunt2 is null then raise exception 'VERIFY-harness: two hunting grounds are needed'; end if;
  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1141 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v; end if;
  -- the rule off while the probe is dressed (a Level written with it on would spend at once)
  update public.player_state set talent_auto = null where user_id = c_a and slot = 0;
  -- (c) dark
  update public.hr_talent_rules set live = false where id;
  if public.hr_talents_engine_of(c_a, 0) is not null or (public.hr_hunt_member_state(c_a, 0) ? 'talents') is distinct from true
     or public.hr_hunt_member_state(c_a, 0)->'talents' <> 'null'::jsonb then
    raise exception 'VERIFY(c): dark, the engine''s read is % and the member read''s %', public.hr_talents_engine_of(c_a, 0), public.hr_hunt_member_state(c_a, 0)->'talents'; end if;
  -- (d) lit, in town: the build saved for the ground the hero then enters (at Level 1, which every first ground takes), then Level 12
  update public.hr_talent_rules set live = true where id;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_build_save(0, v_hunt, c_draft, (k || '00001135')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(d)-harness: a town save refused: %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '00011135')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(d)-harness: enter refused: %', v - 'envelope'; end if;
  v_sid := (v->'session'->>'id')::uuid;
  update public.player_state set level_xp = public.hr_char_xp_for_level(12) where user_id = c_a and slot = 0;
  update public.player_state set talent_auto = 'party' where user_id = c_a and slot = 0;
  if exists (select 1 from public.hero_talents where user_id = c_a and slot = 0 and nodes <> '{}'::jsonb) then
    raise exception 'VERIFY(d)-harness: the dressing spent a point'; end if;
  v := public.hr_talents_engine_of(c_a, 0);
  if v is distinct from jsonb_build_object('live', true, 'nodes', '{}'::jsonb, 'auto', 'party', 'walk', c_draft) then
    raise exception 'VERIFY(d): the engine reads %', v; end if;
  if public.hr_hunt_member_state(c_a, 0)->'talents' is distinct from v or public.hr_talents_view(c_a, 0)->'walk' is distinct from c_draft
     or public.hr_talents_view(c_a, 0)->'nodes' is distinct from v->'nodes' or public.hr_talents_view(c_a, 0)->>'auto' is distinct from 'party' then
    raise exception 'VERIFY(d): the member read (%) or the section (%) is not the engine''s read', public.hr_hunt_member_state(c_a, 0)->'talents',
      public.hr_talents_view(c_a, 0) - 'reset'; end if;
  -- (e) hunting
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_build_save(0, v_hunt, '{"mend.r1": true}'::jsonb, (k || '00021135')::uuid);
  if coalesce(v->>'error', '') <> 'hunt_open' or (select nodes from public.hero_talent_builds where user_id = c_a and slot = 0 and hunt_id = v_hunt) is distinct from c_draft then
    raise exception 'VERIFY(e): saving the walked ground''s build mid-hunt answered % (want hunt_open, the build unmoved)', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_build_save(0, v_hunt2, '{"mend.r1": true}'::jsonb, (k || '00031135')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(e): a plan for another ground refused mid-hunt: %', v - 'envelope'; end if;
  insert into public.hero_plans (user_id, slot, hunt_id, updated_at) values (c_a, 0, v_hunt2, now() + interval '1 second')
    on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = excluded.updated_at;
  if public.hr_hero_ground_of(c_a, 0) is distinct from v_hunt2 then
    raise exception 'VERIFY(e)-harness: the late plan did not move hr_hero_ground_of (%)', public.hr_hero_ground_of(c_a, 0); end if;
  if public.hr_talent_plan_ground(c_a, 0) is distinct from v_hunt or public.hr_talents_engine_of(c_a, 0)->'walk' is distinct from c_draft then
    raise exception 'VERIFY(e): a plan written mid-hunt moved the rule''s ground to % (walk %)', public.hr_talent_plan_ground(c_a, 0),
      public.hr_talents_engine_of(c_a, 0)->'walk'; end if;
  -- (f) the standing rule on a Level-up mid-hunt
  update public.player_state set level_xp = public.hr_char_xp_for_level(14) where user_id = c_a and slot = 0;
  v_n := (select nodes from public.hero_talents where user_id = c_a and slot = 0);
  if v_n is null or not (v_n ? 'mend.r1' and v_n ? 'mend.r2') or public.hr_talent_spent(v_n) <> public.hr_talent_points(14) then
    raise exception 'VERIFY(f): a Level-up mid-hunt left the build % (want the hunted ground''s two planned nodes and every one of % points spent)',
      v_n, public.hr_talent_points(14); end if;
  -- in town again, the rule's ground is the plan's (hr_hero_ground_of)
  update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sid;
  if public.hr_talent_plan_ground(c_a, 0) is distinct from v_hunt2 then
    raise exception 'VERIFY(e): in town the rule''s ground is %, not the plan''s %', public.hr_talent_plan_ground(c_a, 0), v_hunt2; end if;
  raise exception 'TALENTS-ARMED-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TALENTS-ARMED-PROBE-ROLLBACK' then raise; end if;
end $chk$;
