-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1360-talents-one-route.sql — TWO WAYS TO SPEND TALENT POINTS: THE RECOMMENDED ROUTE OR THE PLAYER'S OWN
--   (lane/talents-simple, 2026-12-19; Tyler the same day: "Simplify talents. Like way easier. And give an option on the first level up [...]
--   'plan a route' 'auto pick recommended route'").
--
-- STATUS: supabase/migration-notes/1360-talents-one-route.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1141-talents-armed.sql (the rule's walk, its held inputs), 1130-lever-sweep.sql (hr_hunt_open_refusal) and
--   1097 (hr_create_character__as's last body). One transaction by the apply tool; never begin/commit here.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- (1) player_state.talent_auto takes a third word, 'route': each new point goes to the hero's own plan and stops there. 'party' and 'solo'
--     are unchanged (the plan first, then the recommended road). null is "not chosen" (a point waits).
-- (2) ONE PLAN A HERO. The saved build the rule walks was one per hunting ground; it is now the one row hunt_id = 'hero'. The build saved for
--     the ground each hero hunts now is copied to it, so a plan in force stays in force (mid-hunt too: the same nodes). Other rows stay, unread.
-- (3) THE PLAN'S ORDER. A plan may carry `order`, an array of node ids: its nodes are paid in that order, the rest after them in map order
--     (src/core/talents.js planSteps is the twin). It spends nothing and grants nothing: hr_talent_spend_problem still judges every point.
-- (4) AN ACCOUNT'S FIRST HERO STARTS NOT CHOSEN (talent_auto null), so the client can ask at its first Level. Every later hero keeps 'party'.
--
-- (5) THE FIRST ANSWER COUNTS IN THE HUNT IT IS GIVEN IN. The first Level lands mid-hunt, and a player who answers and closes the browser must
--     not come back to points that waited: a hero that has never set the rule may set it once while hunting, up to Level 30 (hr_talent_asks).
--
-- ── SECURITY ─────────────────────────────────────────────────────────────────
-- No new RPC and no new grant. hr_talent_auto_set answers hunt_open in a hunt but for (5): one press in a hero's life (its journal row ends it),
-- at Level 30 or lower, after the hunt is settled to now, spending points the hero already earned. hr_talent_build_save answers it in a hunt WHILE the rule
-- is on (the engine then reads the plan as `walk`); while it is off the engine reads no plan (hr_talents_engine_of), so a plan saved then is no
-- lever on a fight until that one first answer. `order` is checked whole: at most 300 known nodes, each once.
-- COST: nothing added to a settle; hr_talent_plan_ground loses its two reads.
-- EDGE-ORDER: the hr-accrue that knows 'route' and `order` (src/core/talents.js, hunt-settle.js) deploys BEFORE the client that sends them.
-- REVERSIBLE: set 'route' heroes to null, put the old check and the splices' find texts back.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_talent_plan_ground(uuid,integer)') is null or to_regprocedure('public.hr_talents_engine_of(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null or to_regprocedure('public.hr_create_character__as(integer,text)') is null then
    raise exception 'PRECONDITION: apply 1141-talents-armed.sql and 1097 first'; end if;
end $mig$;

-- ── §1 THE THIRD WORD ────────────────────────────────────────────────────────
alter table public.player_state drop constraint if exists player_state_talent_auto_ck;
alter table public.player_state add constraint player_state_talent_auto_ck check (talent_auto is null or talent_auto in ('party', 'solo', 'route'));

-- ── §2 THE PLAN IN FORCE BECOMES THE HERO'S ONE PLAN (before §3 moves the ground it is read by) ──
insert into public.hero_talent_builds (user_id, slot, hunt_id, nodes, saved_at)
  select b.user_id, b.slot, 'hero', b.nodes, b.saved_at from public.hero_talent_builds b
   where b.hunt_id <> 'hero' and b.hunt_id = public.hr_talent_plan_ground(b.user_id, b.slot)
on conflict (user_id, slot, hunt_id) do nothing;

-- ── §3 ONE PLAN A HERO ───────────────────────────────────────────────────────
create or replace function public.hr_talent_plan_ground(p_user uuid, p_slot integer)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- ONE ROUTE (1360-talents-one-route.sql): the key of the plan the standing rule walks (hero_talent_builds.hunt_id): one a hero, whatever it hunts.
  return 'hero';
end $fn$;
comment on function public.hr_talent_plan_ground(uuid, integer) is '1360-talents-one-route.sql: the key of the one plan the standing rule walks. Internal.';

create or replace function public.hr_talent_asks(p_user uuid, p_slot integer)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- ONE ROUTE (1360-talents-one-route.sql): has this hero never said how its Talent points are spent (no rule on, no `auto` line in its journal)
  return exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot and ps.talent_auto is null)
     and not exists (select 1 from public.hero_talent_log l where l.user_id = p_user and l.slot = p_slot and l.verb = 'auto');
end $fn$;
comment on function public.hr_talent_asks(uuid, integer) is '1360-talents-one-route.sql: has this hero never chosen how its Talent points are spent. Internal.';
do $mig$
begin
  revoke all on function public.hr_talent_asks(uuid, integer) from public, anon, authenticated, service_role;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then revoke all on function public.hr_talent_asks(uuid, integer) from hr_engine; end if;
end $mig$;

do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (1) the rule's own word walks no recommended road
    (1, 'public.hr_talent_walk(uuid,integer,text)',
     $a$  if disc is null or p_plan is null then return; end if;
$a$,
     $b$  -- ONE ROUTE (1360-talents-one-route.sql): 'route' pays the hero's own plan alone (hr_talent_plan_walk), never the recommended road
  if disc is null or p_plan is null or p_plan = 'route' then return; end if;
$b$),
    -- (3) the plan's own order of moves, then map order
    (3, 'public.hr_talent_plan_steps(jsonb,jsonb,integer,boolean)',
     $a$  select array_agg(x.id order by x.seq), array_agg(x.kind order by x.seq), array_agg(d.value order by x.seq)
    into v_ids, v_kinds, v_want
    from jsonb_each(p_draft) d join public.hr_talent_nodes x on x.id = d.key and x.kind <> 'start';
$a$,
     $b$  -- ONE ROUTE (1360-talents-one-route.sql): the plan's `order` (node ids) first, then map order
  select array_agg(x.id order by o.at nulls last, x.seq), array_agg(x.kind order by o.at nulls last, x.seq), array_agg(d.value order by o.at nulls last, x.seq)
    into v_ids, v_kinds, v_want
    from jsonb_each(p_draft) d join public.hr_talent_nodes x on x.id = d.key and x.kind <> 'start'
    left join lateral (select min(e.n) as at
                         from jsonb_array_elements_text(case when jsonb_typeof(p_draft->'order') = 'array' then p_draft->'order' else '[]'::jsonb end)
                              with ordinality e(m, n) where e.m = x.id) o on true;
$b$),
    (4, 'public.hr_talent_build_problem(jsonb)',
     $a$  for kv in select * from jsonb_each(p_nodes) loop
$a$,
     $b$  -- ONE ROUTE (1360-talents-one-route.sql): `order` is no node: at most 300 of the catalogue's nodes, each once
  if p_nodes ? 'order' then
    if jsonb_typeof(p_nodes->'order') <> 'array' or jsonb_array_length(p_nodes->'order') > 300 then return 'bad_intent'; end if;
    if exists (select 1 from jsonb_array_elements(p_nodes->'order') e(m) where jsonb_typeof(e.m) <> 'string'
                or not exists (select 1 from public.hr_talent_nodes y where y.id = e.m #>> '{}'))
       or (select count(*) <> count(distinct e.m) from jsonb_array_elements(p_nodes->'order') e(m)) then return 'bad_intent'; end if;
  end if;
  for kv in select * from jsonb_each(p_nodes - 'order') loop
$b$),
    -- (12) an account's first hero has not chosen yet
    (12, 'public.hr_create_character__as(integer,text)',
     $a$      (user_id, slot, hp, bank_cap, active_kind, active_id, active_since, accrued_to)
      values (v_uid, v_slot, least(v_kit.hp, public.hr_max_hp(1, 0)), v_kit.bank_cap, 'idle', null, null, now());
$a$,
     $b$      (user_id, slot, hp, bank_cap, active_kind, active_id, active_since, accrued_to, talent_auto)
      values (v_uid, v_slot, least(v_kit.hp, public.hr_max_hp(1, 0)), v_kit.bank_cap, 'idle', null, null, now(),
              -- ONE ROUTE (1360-talents-one-route.sql): an account's first hero has not chosen how its Talent points are spent: the client asks
              case when exists (select 1 from public.player_state o where o.user_id = v_uid) then 'party' end);
$b$)) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    -- a second apply: the body already holds the insertion
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    if v_n <> 1 then raise exception 'ONE-ROUTE splice %: % holds its anchor % times, want 1 - another file moved it; re-read', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §3b THE FOUR BODIES ALREADY PATCHED ONCE, WHOLE (patch-chain-guard PATCH-3) ──
-- Each is the live image, or already this file's (a second apply); the bodies are today's with this file's lines in.
do $mig$
declare v_md5 text; r record;
begin
  for r in select * from (values
      ('public.hr_talent_auto_set(integer,text,uuid)', '1d836c12502a80118cde544eb55b9071', '29356f61b2a97a1ed0462b63552ddb8d'),
      ('public.hr_talent_build_save(integer,text,jsonb,uuid)', '978c4eade7cb168d70bb4a47da14982f', 'a822183a7568dbcf49b81748516eb029'),
      ('public.hr_talent_spend_plan(integer,text,uuid)', '9365f961ddaa4f3961abdd04446b3587', '0654565f328f549760a10877d07a1551'),
      ('public.hr_talents_view(uuid,integer)', '607b93a001cb186bcb63bb81c2530196', '178ec683fc7d727834007fda0da3cca6')) x(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null or v_md5 not in (r.pre, r.post) then
      raise exception 'PIN: % is neither the live image nor this file''s (md5 %): another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

create or replace function public.hr_talent_auto_set(p_slot integer, p_plan text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_was text; w record; v_settle jsonb; v_pn int := 0; v_ph text;
begin
  -- STANDING RULE (1069-talent-standing-rule.sql): the hero's "Spend as suggested" setting: a plan word, or null (off). Turning it on
  -- spends every point left now along the same walk; the rule spends each new point as its Level comes.
  -- TALENTS PLAN (1073-talents-plan-server.sql): on, the walk is the rule's: the saved plan for the planned hunt first (never a vow), then the road.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_plan is not null and p_plan not in ('party', 'solo', 'route') then
    return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_rules where id), false) then
    return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  v_verb := 'talent_auto:' || coalesce(p_plan, 'off');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_settle := public.hr_settle_first_noted('talent_auto', v_uid, p_slot);
  if v_settle is not null then return v_settle; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): turning the rule on spends now, and the commit's standing rule reads it:
  -- set in town only.
  -- ONE ROUTE (1360-talents-one-route.sql): but a hero's first answer, once, to Level 30: the first Level lands mid-hunt
  if p_plan is null or not public.hr_talent_asks(v_uid, p_slot) or coalesce(public.hr_level_of(v_uid, p_slot), 1) > 30 then
    v_r := public.hr_hunt_open_refusal('talent_auto', v_uid, p_slot);
    if v_r is not null then return v_r; end if;
  end if;
  select talent_auto into v_was from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then
    return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  update public.player_state set talent_auto = p_plan where user_id = v_uid and slot = p_slot and talent_auto is distinct from p_plan;
  if p_plan is not null then
    select p.n_spent, p.hunt into v_pn, v_ph from public.hr_talent_plan_walk(v_uid, p_slot, false) p;
  end if;
  select * into w from public.hr_talent_walk(v_uid, p_slot, p_plan);
  insert into public.hero_talent_log (user_id, slot, verb, pick, n, level, meta)
    values (v_uid, p_slot, 'auto', p_plan, v_pn + w.n_spent, w.lv, jsonb_build_object('was', v_was, 'discipline', w.disc)
            || case when v_ph is not null then jsonb_build_object('plan_hunt', v_ph, 'plan_n', v_pn) else '{}'::jsonb end);
  v_r := jsonb_build_object('ok', true, 'auto', p_plan, 'spent', v_pn + w.n_spent, 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- the answer carries the hero as the setting left it (rule 11, tests/write-answers-state.mjs); the stored receipt a retry answers carries none
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;

create or replace function public.hr_talent_build_save(p_slot integer, p_hunt text, p_nodes jsonb, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_why text; v_max int;
begin
  -- ROADS (1064-roads-sample.sql; 17 sections 11 and 14): a saved build for a hunt, checked whole against the catalogue (every node, value,
  -- link, need, the borrow and vow counts); past the hero's Level is allowed (a plan), off the map never. p_nodes null deletes it.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_hunt is null or p_hunt !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_rules where id), false) then
    return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  -- ONE ROUTE (1360-talents-one-route.sql): one plan a hero, under its one key
  if p_hunt <> public.hr_talent_plan_ground(v_uid, p_slot) then
    return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_hunt')); end if;
  if p_nodes is not null then
    v_why := public.hr_talent_build_problem(p_nodes);
    if v_why is not null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', v_why)); end if;
  end if;
  v_verb := 'talent_build:' || p_hunt || ':' || coalesce(md5(p_nodes::text), 'delete');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- TALENTS-ARMED (1141-talents-armed.sql; Security 2026-12-04 C-2, the lighting note): the saved build the standing rule walks while the hero
  -- hunts (hr_talent_plan_ground's) holds for the hunt: saved in town only. A build for any other ground is a plan and saves any time.
  -- ONE ROUTE (1360-talents-one-route.sql): the engine reads the plan only while the rule is on (hr_talents_engine_of), and it cannot go on mid-hunt
  if (select ps.talent_auto from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) is not null then
    v_r := public.hr_hunt_open_refusal('talent_build', v_uid, p_slot);
    if v_r is not null then return v_r; end if;
  end if;
  if p_nodes is null then
    delete from public.hero_talent_builds where user_id = v_uid and slot = p_slot and hunt_id = p_hunt;
    insert into public.hero_talent_log (user_id, slot, verb, node) values (v_uid, p_slot, 'build_delete', p_hunt);
  else
    select saved_builds_max into v_max from public.hr_talent_rules where id;
    if not exists (select 1 from public.hero_talent_builds where user_id = v_uid and slot = p_slot and hunt_id = p_hunt)
       and (select count(*) from public.hero_talent_builds where user_id = v_uid and slot = p_slot and hunt_id = p_hunt) >= v_max then
      return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'too_many_builds')); end if;
    insert into public.hero_talent_builds as b (user_id, slot, hunt_id, nodes, saved_at) values (v_uid, p_slot, p_hunt, p_nodes, now())
      on conflict (user_id, slot, hunt_id) do update set nodes = excluded.nodes, saved_at = excluded.saved_at;
    insert into public.hero_talent_log (user_id, slot, verb, node, n, meta)
      values (v_uid, p_slot, 'build_save', p_hunt, public.hr_talent_spent(p_nodes - 'order'), jsonb_build_object('nodes', p_nodes));
  end if;
  v_r := jsonb_build_object('ok', true, 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- the answer carries the hero as the press left it (rule 11, tests/write-answers-state.mjs); the stored receipt a retry answers carries none
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;

create or replace function public.hr_talent_spend_plan(p_slot integer, p_hunt text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_settle jsonb; v_ground text; p record;
begin
  -- TALENTS PLAN (1073-talents-plan-server.sql): every point the hero's saved plan for its planned hunt can take now, in map order (vows
  -- included: the player's own press), under the hero's lock; one journal row, one answer with the envelope.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_hunt is null or p_hunt !~ '^[a-z0-9_]{1,64}$' then
    return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_rules where id), false) then
    return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  v_verb := 'talent_plan:' || p_hunt;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_settle := public.hr_settle_first_noted('talent_plan', v_uid, p_slot);
  if v_settle is not null then return v_settle; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): the engine reads the build at every boundary: spent in town only.
  v_r := public.hr_hunt_open_refusal('talent_plan', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- the plan the screen showed must still be the server's: its ground is compared, never used to choose the build
  v_ground := public.hr_talent_plan_ground(v_uid, p_slot);
  if v_ground is distinct from p_hunt then
    return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'plan_changed', 'plan_hunt', v_ground)); end if;
  select * into p from public.hr_talent_plan_walk(v_uid, p_slot, true);
  if p.hunt is null then
    return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'no_plan', 'plan_hunt', v_ground)); end if;
  if p.n_spent = 0 then
    if p.why is null then
      return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', 'plan_done', 'plan_hunt', v_ground)); end if;
    return public.hr_note_rejection('talent_plan', p_slot, jsonb_build_object('ok', false, 'error', p.why, 'plan_hunt', v_ground));
  end if;
  insert into public.hero_talent_log (user_id, slot, verb, node, n, level, meta)
    values (v_uid, p_slot, 'plan', p.hunt, p.n_spent, p.lv, jsonb_build_object('steps', p.steps, 'stopped', p.why));
  v_r := jsonb_build_object('ok', true, 'spent', p.n_spent, 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- the answer carries the hero as the press left it (rule 11, tests/write-answers-state.mjs); the stored receipt a retry answers carries none
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;

create or replace function public.hr_talents_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_talent_rules%rowtype; v_lv int; v_nodes jsonb; v_auto text;
begin
  -- ROADS (1064-roads-sample.sql): the envelope section `talents`; null while the switch is off (so no settle grants a node and no hero
  -- pays an idle point) or for no hero. The engine reads `nodes` (hunt-settle.js memberInput); the card reads the rest.
  -- STANDING RULE (1069-talent-standing-rule.sql): `auto`, the plan "Spend as suggested" spends new points for, or null (off).
  -- TALENTS PLAN (1073-talents-plan-server.sql): `plan_hunt`, the ground whose saved build the rule and Spend on plan walk (hr_hero_ground_of).
  select * into r from public.hr_talent_rules where id;
  if not found or not r.live then return null; end if;
  select ps.talent_auto into v_auto from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  v_nodes := coalesce((select t.nodes from public.hero_talents t where t.user_id = p_user and t.slot = p_slot), '{}'::jsonb);
  return jsonb_build_object(
    'live', true, 'level', v_lv, 'points', public.hr_talent_points(v_lv), 'spent', public.hr_talent_spent(v_nodes), 'nodes', v_nodes,
    'auto', v_auto,
    -- TALENTS-ARMED (1141-talents-armed.sql): `walk`, the saved build the standing rule walks first (hr_talent_plan_ground's), while the rule is on
    'walk', case when v_auto is not null then public.hr_talent_walk_draft(p_user, p_slot) end,
    -- ONE ROUTE (1360-talents-one-route.sql): the one plan's key, the ground the hero's next Start goes to, and whether it has yet to choose
    'plan_hunt', public.hr_talent_plan_ground(p_user, p_slot), 'ground', public.hr_hero_ground_of(p_user, p_slot),
    'asks', v_auto is null and public.hr_talent_asks(p_user, p_slot),
    'borrowed', coalesce((select jsonb_agg(jsonb_build_object('move', o.borrow, 'opens_at', o.opens_at, 'open', o.opens_at is not null and v_lv >= o.opens_at)
                                           order by o.node_id)
                            from jsonb_each_text(v_nodes) e join public.hr_talent_options o on o.node_id = e.key and o.option_id = e.value
                           where o.borrow is not null), '[]'::jsonb),
    'vow_slots', (select count(*) from unnest(r.vow_slots) s where s <= v_lv),
    'builds', coalesce((select jsonb_object_agg(b.hunt_id, b.nodes) from public.hero_talent_builds b where b.user_id = p_user and b.slot = p_slot and b.hunt_id = public.hr_talent_plan_ground(p_user, p_slot)), '{}'::jsonb),
    'reset', public.hr_talent_reset_quote(p_user, p_slot));
end $function$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ─────────────
-- (a) the helper is no client's; hygiene STRICT is green; every plan in force was copied.
-- (b) an account's first hero starts with talent_auto null, its second with 'party'; a Level-up of the first spends nothing.
-- (c) a plan with an `order`: a bad one is refused, a good one saves in a hunt while the rule is off.
-- (d) the hero's first answer counts mid-hunt and pays the plan in its own order (against map order); the next press answers hunt_open.
-- (e) the rule on a Level-up pays the plan's next node and never the road; mid-hunt with the rule on a save answers hunt_open.
do $chk$
declare
  c_a constant uuid := '000000c1-0000-4000-a000-000013600001';
  k   constant text := '000000c1-0000-4000-b000-00001360';
  v jsonb; v_n jsonb; v_m1 text; v_m2 text; v_draft jsonb; v_hunt text; v_sid uuid;
begin
  if has_function_privilege('anon', 'public.hr_talent_plan_ground(uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_talent_plan_ground(uuid,integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_talent_asks(uuid,integer)', 'execute') or has_function_privilege('authenticated', 'public.hr_talent_asks(uuid,integer)', 'execute') then
    raise exception 'VERIFY(a): a client role executes a helper'; end if;
  perform public.hr_assert_grant_hygiene(true);

  update public.hr_hunt_config set enabled = true where id;
  update public.hr_talent_rules set live = true where id;
  -- two moves whose first two nodes leave the start, the later one in map order first in the plan
  select min(q.move), max(q.move) into v_m1, v_m2 from (
    select x.move, row_number() over (order by x.seq) r from public.hr_talent_nodes x
      join public.hr_talent_nodes p on p.id = x.after_ids[1] and p.kind = 'start' and cardinality(x.after_ids) = 1
     where x.id = x.move || '.r1') q where q.r <= 2;
  select a.move, b.move into v_m1, v_m2 from public.hr_talent_nodes a, public.hr_talent_nodes b
   where a.id in (v_m1 || '.r1', v_m2 || '.r1') and b.id in (v_m1 || '.r1', v_m2 || '.r1') and a.seq < b.seq;
  if v_m2 is null then raise exception 'VERIFY-harness: two moves that leave the start are needed'; end if;
  v_draft := jsonb_build_object(v_m1 || '.r1', true, v_m2 || '.r1', true, v_m2 || '.r2', true, 'order', jsonb_build_array(v_m2 || '.r1', v_m2 || '.r2', v_m1 || '.r1'));

  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1360 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  -- (b)
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  if (select talent_auto from public.player_state where user_id = c_a and slot = 0) is not null then raise exception 'VERIFY(b): the first hero starts already chosen'; end if;
  update public.player_state set level_xp = public.hr_char_xp_for_level(3) where user_id = c_a and slot = 0;
  if exists (select 1 from public.hero_talents where user_id = c_a and slot = 0 and nodes <> '{}'::jsonb) then raise exception 'VERIFY(b): a hero that has not chosen had a point spent'; end if;
  insert into public.player_state (user_id, slot) values (c_a, 1);
  if (select talent_auto from public.player_state where user_id = c_a and slot = 1) is distinct from 'party' then raise exception 'VERIFY(b): a later hero''s default moved'; end if;
  -- (c)
  if public.hr_talent_build_problem(v_draft || '{"order": ["no_such_node"]}'::jsonb) is distinct from 'bad_intent'
     or public.hr_talent_build_problem(v_draft || jsonb_build_object('order', jsonb_build_array(v_m1 || '.r1', v_m1 || '.r1'))) is distinct from 'bad_intent'
     or public.hr_talent_build_problem(v_draft || '{"order": true}'::jsonb) is distinct from 'bad_intent' or public.hr_talent_build_problem(v_draft) is not null then
    raise exception 'VERIFY(c): the order is not checked (% for a good one)', public.hr_talent_build_problem(v_draft); end if;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0001')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c)-harness: enter refused: %', v - 'envelope'; end if;
  v_sid := (v->'session'->>'id')::uuid;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_build_save(0, 'hero', v_draft, (k || '0002')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->'talents'->'builds'->'hero' is distinct from v_draft or v->'talents'->>'plan_hunt' is distinct from 'hero' then
    raise exception 'VERIFY(c): a plan saved mid-hunt with the rule off answered %', v - 'envelope'; end if;
  if public.hr_talents_engine_of(c_a, 0)->'walk' <> 'null'::jsonb then raise exception 'VERIFY(c): the engine reads a plan while the rule is off'; end if;
  -- (d) the first answer, mid-hunt: Level 3, 2 points, both to the plan's first move; then the rule holds for the hunt
  if not public.hr_talent_asks(c_a, 0) or (public.hr_talents_view(c_a, 0)->>'asks')::boolean is distinct from true then raise exception 'VERIFY(d): the hero does not ask'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_auto_set(0, 'route', (k || '0003')::uuid);
  v_n := (select nodes from public.hero_talents where user_id = c_a and slot = 0);
  if coalesce(v->>'ok', '') <> 'true' or v_n is distinct from jsonb_build_object(v_m2 || '.r1', true, v_m2 || '.r2', true) then
    raise exception 'VERIFY(d): the first answer or the plan''s order was not kept: % (%)', v_n, v - 'envelope'; end if;
  if (public.hr_talents_view(c_a, 0)->>'asks')::boolean then raise exception 'VERIFY(d): the hero still asks'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_auto_set(0, 'party', (k || '0004')::uuid);
  if coalesce(v->>'error', '') <> 'hunt_open' then raise exception 'VERIFY(d): the rule was changed again mid-hunt: %', v - 'envelope'; end if;
  update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sid;
  update public.player_state set active_kind = 'idle', active_id = null, active_since = null where user_id = c_a and slot = 0;
  -- (e)
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0005')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(e)-harness: the second enter refused: %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_build_save(0, 'hero', null, (k || '0006')::uuid);
  if coalesce(v->>'error', '') <> 'hunt_open' then raise exception 'VERIFY(e): the plan in force was changed mid-hunt: %', v - 'envelope'; end if;
  update public.player_state set level_xp = public.hr_char_xp_for_level(8) where user_id = c_a and slot = 0;
  v_n := (select nodes from public.hero_talents where user_id = c_a and slot = 0);
  if v_n is distinct from v_draft - 'order' or public.hr_talent_spent(v_n) >= public.hr_talent_points(8) then
    raise exception 'VERIFY(e): a Level-up on the route left %', v_n; end if;
  raise exception 'ONE-ROUTE-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'ONE-ROUTE-PROBE-ROLLBACK' then raise; end if;
end $chk$;
