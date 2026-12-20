-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1366-talents-in-hunt.sql — A PLAYER PICKS TALENTS IN A HUNT, AS THE STANDING RULE DOES
--   (lane/talents-in-hunt, 2026-12-19; a playtest the same day: "picking your own talents is blocked during a hunt, but the automatic picks
--   still go through").
--
-- STATUS: supabase/migration-notes/1366-talents-in-hunt.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1360-talents-one-route.sql (four of these bodies), 1141-talents-armed.sql (the engine's read) and 1005-lever-horizon.sql (the
--   holds). One transaction by the apply tool; never begin/commit here.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- hr_talent_spend, hr_talent_spend_plan, hr_talent_auto_set and hr_talent_build_save answer in a hunt as in town (they answered hunt_open: 1130,
-- 1141; 1360 let one first answer through). The press is saved and shown at once. The ENGINE plays it from the first window that starts past
-- the hunt's seed horizon (hr_hunt_seed_horizon, about 34 s), exactly as a change of the bar is played (1005-lever-horizon.sql): before its
-- write, hr_hunt_talents_hold records the setup as it stands, now with the build (`talents`), and hr_talents_engine_of answers the window's hold.
-- hr_talent_reset and the old hr_talent_spend_suggested stay town only.
--
-- ── SECURITY ─────────────────────────────────────────────────────────────────
-- A death the browser can see in the seeds cannot be dodged by a talent: every window that can hold it plays the build it was shown with. This
-- also closes 1360's one first answer, which counted at once. Every point is still judged by hr_talent_spend_problem, every plan by
-- hr_talent_build_problem. No new verb, grant, table or policy. Three new functions are internal.
-- COMMIT AND ENGINE: a Level that lands inside a held window is spent by the commit along the NEW rule while that window played the old one; the
-- next window past the horizon plays what was spent. At most one hold's length apart, as a bar's.
-- COST: a settle reads the holds once more a hunting member (its primary key); no write added to a settle. One hold row a press in a hunt, pruned by
-- the next. No edge deploy.
-- REVERSIBLE: put the six bodies back from their pins, drop the three functions.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS: each body is the image this file was written against, or already its own ──
do $mig$
declare v_md5 text; r record;
begin
  if to_regclass('public.hunt_setup_holds') is null or to_regprocedure('public.hr_talent_asks(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1005-lever-horizon.sql and 1360-talents-one-route.sql first'; end if;
  for r in select * from (values
      ('public.hr_hunt_setup_hold()', '47d4b3c052c905fefa5108efb1b005b6', '8a5e67b1da335b58613f0d0eebd17918'),
      ('public.hr_talents_engine_of(uuid,integer)', '05fc251adf49417e645fbe75320cbde3', '060b61731bcd0d001de3d9ff7c9521fd'),
      ('public.hr_talent_spend(integer,text,text,uuid)', '4e0505546c9cf13707c3cda189d3de2a', 'ff17bf08be4fcde2451909320b845df8'),
      ('public.hr_talent_auto_set(integer,text,uuid)', '29356f61b2a97a1ed0462b63552ddb8d', '5dddfc63ae4be62c0c8c020cee9c174a'),
      ('public.hr_talent_build_save(integer,text,jsonb,uuid)', 'a822183a7568dbcf49b81748516eb029', '3f90666c27a9b1ba37611b845bacb721'),
      ('public.hr_talent_spend_plan(integer,text,uuid)', '0654565f328f549760a10877d07a1551', 'a8d18daca1fd564a8c26538b38bd49d2')) x(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null or v_md5 not in (r.pre, r.post) then
      raise exception 'PIN: % is neither the image this file was written against nor its own (md5 %): another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE HOLD CARRIES THE BUILD ────────────────────────────────────────────
create or replace function public.hr_talents_live_of(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_auto text; v_nodes jsonb;
begin
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): hr_talents_engine_of's body, the live rows; a hold records it.
  -- TALENTS-ARMED (1141-talents-armed.sql): THE ROADS AS THE ENGINE READS THEM (hunt-settle.js memberInput): the build it grants at every
  -- boundary, the standing rule's plan and the saved build that rule walks first (src/core/talents.js standingBuild plays the walk from the
  -- swing a Level arrives). Null while the switch is off (no settle grants a node, no hero pays an idle point) or for no hero.
  if not coalesce((select r.live from public.hr_talent_rules r where r.id), false) then return null; end if;
  select ps.talent_auto into v_auto from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  v_nodes := coalesce((select t.nodes from public.hero_talents t where t.user_id = p_user and t.slot = p_slot), '{}'::jsonb);
  return jsonb_build_object('live', true, 'nodes', v_nodes, 'auto', v_auto,
    'walk', case when v_auto is not null then public.hr_talent_walk_draft(p_user, p_slot) end);
end $function$;

create or replace function public.hr_hunt_setup_hold_put(p_s public.hunt_sessions, p_until timestamptz)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_set jsonb; v_until timestamptz;
begin
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): hr_hunt_setup_hold's own writes (1005-lever-horizon.sql), for a trigger or a talent press.
  -- the setup as it stands, read before the press lands, with the build the engine grants
  v_set := public.hr_hunt_setup_live(p_s.user_id, p_s.slot, p_s.preset, p_s.hunt_id)
           || jsonb_build_object('talents', public.hr_talents_live_of(p_s.user_id, p_s.slot));
  -- Gone: every hold no window can still start under (its session ended or gone, or settled past it).
  delete from public.hunt_setup_holds h
   where not exists (select 1 from public.hunt_sessions x where x.id = h.session_id and x.ended_at is null and h.until >= x.settled_to);
  -- Holds only stack forward: never under the session's last one (which already keeps the setup up to it).
  v_until := greatest(p_until,
                      (select max(h.until) from public.hunt_setup_holds h where h.session_id = p_s.id));
  insert into public.hunt_setup_holds (session_id, until, setup) values (p_s.id, v_until, v_set)
    on conflict (session_id, until) do nothing;
end $fn$;
comment on function public.hr_hunt_setup_hold_put(public.hunt_sessions,timestamptz) is '1366-talents-in-hunt.sql: records the setup an open session plays to p_until (its seed horizon), its Talents included. Internal.';

create or replace function public.hr_hunt_talents_hold(p_user uuid, p_slot integer)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_s public.hunt_sessions%rowtype;
begin
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): before a talent press writes, under the hero's lock: what an open hunt plays is held. Nothing in town.
  select * into v_s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if found then perform public.hr_hunt_setup_hold_put(v_s, public.hr_hunt_seed_horizon(v_s.id)); end if;
end $fn$;
comment on function public.hr_hunt_talents_hold(uuid, integer) is '1366-talents-in-hunt.sql: a talent press in a hunt plays from the seed horizon. Internal.';

create or replace function public.hr_hunt_setup_hold()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- LEVER-HORIZON (1005-lever-horizon.sql): BEFORE a write that can change what an OPEN session's settle reads lands, record the setup
-- as it stands now, held for every window starting at or before the session's seed horizon. Reads only the server's own rows.
declare
  v_s     public.hunt_sessions%rowtype;
  v_user  uuid; v_slot int; v_preset int; v_hunt text;
begin
  if tg_table_name = 'hunt_sessions' then
    -- (the WHEN clause admits only an open session's preset switch; OLD is the row before it)
    v_s := old;
  else
    if tg_op = 'DELETE' then
      v_user := old.user_id; v_slot := old.slot;
      if tg_table_name = 'player_action_sets' then v_preset := old.preset; else v_hunt := old.hunt_id; end if;
    else
      v_user := new.user_id; v_slot := new.slot;
      if tg_table_name = 'player_action_sets' then v_preset := new.preset; else v_hunt := new.hunt_id; end if;
    end if;
    select * into v_s from public.hunt_sessions h where h.user_id = v_user and h.slot = v_slot and h.ended_at is null;
    -- no open session, or a write to a set it does not play or a ground it does not hunt: nothing the settle reads moves
    if v_s.id is null or (tg_table_name = 'player_action_sets' and v_s.preset is distinct from v_preset)
       or (tg_table_name = 'hunt_density' and v_s.hunt_id is distinct from v_hunt) then
      if tg_op = 'DELETE' then return old; end if;
      return new;
    end if;
  end if;
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): the one writer of a hold (the setup with the build the engine grants)
  perform public.hr_hunt_setup_hold_put(v_s, public.hr_hunt_seed_horizon(v_s.id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $function$;

create or replace function public.hr_talents_engine_of(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- TALENTS-ARMED (1141-talents-armed.sql): THE ROADS AS THE ENGINE READS THEM (hunt-settle.js memberInput).
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): the window's. A change made in a hunt is held off to the seed horizon of its press, as the
  -- bar's is (hr_hunt_setup_of): the earliest hold at or after the window's start, else the live rows (hr_talents_live_of).
  return coalesce(
    (select h.setup->'talents' from public.hunt_sessions s join public.hunt_setup_holds h on h.session_id = s.id and h.until >= s.settled_to
      where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by h.until limit 1),
    public.hr_talents_live_of(p_user, p_slot));
end $function$;

do $mig$
declare v_fn text; v_role text;
begin
  foreach v_fn in array array['public.hr_talents_live_of(uuid,integer)', 'public.hr_hunt_setup_hold_put(public.hunt_sessions,timestamptz)', 'public.hr_hunt_talents_hold(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_fn);
    foreach v_role in array array['hr_engine'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_fn, v_role); end if;
    end loop;
  end loop;
end $mig$;
comment on function public.hr_talents_live_of(uuid, integer) is '1366-talents-in-hunt.sql: the hero''s Talents as the rows stand; hr_talents_engine_of answers a window''s hold over it. Internal.';

-- ── §2 THE FOUR PRESSES (the live bodies, whole; the refusal in a hunt is now the hold) ──
create or replace function public.hr_talent_spend(p_slot integer, p_node text, p_pick text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_lv int; v_nodes jsonb; v_why text; v_kind text; v_settle jsonb;
begin
  -- ROADS (1064-roads-sample.sql): one point on one node, checked against the catalogue under the hero's lock
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_spend', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_spend', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_node is null or p_node !~ '^[a-z_][a-z_0-9.]{0,63}$' or (p_pick is not null and p_pick !~ '^[a-z_]{1,48}$') then
    return public.hr_note_rejection('talent_spend', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_rules where id), false) then
    return public.hr_note_rejection('talent_spend', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  v_verb := 'talent_spend:' || p_node || ':' || coalesce(p_pick, '');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_settle := public.hr_settle_first_noted('talent_spend', v_uid, p_slot);
  if v_settle is not null then return v_settle; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): spent any time. In a hunt the engine plays the point from the first window past the seeds shown.
  perform public.hr_hunt_talents_hold(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('talent_spend', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_lv := greatest(1, coalesce(public.hr_level_of(v_uid, p_slot), 1));
  v_nodes := coalesce((select nodes from public.hero_talents where user_id = v_uid and slot = p_slot for update), '{}'::jsonb);
  v_why := public.hr_talent_spend_problem(v_nodes, p_node, p_pick, v_lv);
  if v_why is not null then
    return public.hr_note_rejection('talent_spend', p_slot, jsonb_build_object('ok', false, 'error', v_why, 'node', p_node)); end if;
  select kind into v_kind from public.hr_talent_nodes where id = p_node;
  v_nodes := v_nodes || jsonb_build_object(p_node, case when v_kind = 'open' then to_jsonb(coalesce((v_nodes->>p_node)::int, 0) + 1)
                                                     when p_pick is not null then to_jsonb(p_pick) else 'true'::jsonb end);
  insert into public.hero_talents as t (user_id, slot, nodes, spent, updated_at)
    values (v_uid, p_slot, v_nodes, public.hr_talent_spent(v_nodes), now())
    on conflict (user_id, slot) do update set nodes = excluded.nodes, spent = excluded.spent, updated_at = excluded.updated_at;
  insert into public.hero_talent_log (user_id, slot, verb, node, pick, n, level) values (v_uid, p_slot, 'spend', p_node, p_pick, 1, v_lv);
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
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): spent any time. In a hunt the engine plays the point from the first window past the seeds shown.
  perform public.hr_hunt_talents_hold(v_uid, p_slot);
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
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): set any time. In a hunt it is saved at once and plays from the first window past the seeds shown.
  perform public.hr_hunt_talents_hold(v_uid, p_slot);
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
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): saved any time. In a hunt the engine walks it from the first window past the seeds shown.
  perform public.hr_hunt_talents_hold(v_uid, p_slot);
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

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ─────────────
-- (a) the three helpers are no client's; hygiene STRICT is green.
-- (b) a hero that hunts saves a plan, turns the route on, spends by hand and turns Auto-pick on: each answers ok and shows at once.
-- (c) the engine reads the build the hunt was shown with to the horizon, then the new one; a second press inside the hold keeps the first.
-- (d) a Reset still answers hunt_open.
do $chk$
declare
  c_a constant uuid := '000000c1-0000-4000-a000-000013660001';
  k   constant text := '000000c1-0000-4000-b000-00001366';
  v jsonb; v_m1 text; v_m2 text; v_draft jsonb; v_hunt text; v_sid uuid; v_was jsonb; v_fn text;
begin
  foreach v_fn in array array['public.hr_talents_live_of(uuid,integer)', 'public.hr_hunt_setup_hold_put(public.hunt_sessions,timestamptz)', 'public.hr_hunt_talents_hold(uuid,integer)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then
      raise exception 'VERIFY(a): a client role executes %', v_fn; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  update public.hr_hunt_config set enabled = true where id;
  update public.hr_talent_rules set live = true where id;
  select min(q.move) filter (where q.r = 1), min(q.move) filter (where q.r = 2) into v_m1, v_m2 from (
    select x.move, row_number() over (order by x.seq) r from public.hr_talent_nodes x
      join public.hr_talent_nodes p on p.id = x.after_ids[1] and p.kind = 'start' and cardinality(x.after_ids) = 1
     where x.id = x.move || '.r1') q;
  if v_m2 is null then raise exception 'VERIFY-harness: two moves that leave the start are needed'; end if;
  v_draft := jsonb_build_object(v_m2 || '.r1', true, 'order', jsonb_build_array(v_m2 || '.r1'));

  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1366 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0001')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: enter refused: %', v - 'envelope'; end if;
  v_sid := (v->'session'->>'id')::uuid;
  -- levelled after the Enter: a Level 40 hero has outgrown the first ground
  update public.player_state set level_xp = public.hr_char_xp_for_level(40) where user_id = c_a and slot = 0;
  v_was := public.hr_talents_engine_of(c_a, 0);
  -- (b) a point by hand, a plan, its way, then Auto-pick
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_spend(0, v_m1 || '.r1', null, (k || '0002')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->'talents'->'nodes' is distinct from jsonb_build_object(v_m1 || '.r1', true) then raise exception 'VERIFY(b): a point spent in a hunt answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_build_save(0, 'hero', v_draft, (k || '0003')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): a plan saved in a hunt answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_auto_set(0, 'route', (k || '0004')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->'talents'->'nodes' is distinct from jsonb_build_object(v_m1 || '.r1', true, v_m2 || '.r1', true) then
    raise exception 'VERIFY(b): the route turned on in a hunt answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_build_save(0, 'hero', null, (k || '0005')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): the plan in force changed in a hunt answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_auto_set(0, 'party', (k || '0006')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'auto' is distinct from 'party' then raise exception 'VERIFY(b): Auto-pick turned on again in a hunt answered %', v - 'envelope'; end if;
  -- (c)
  if public.hr_talents_engine_of(c_a, 0) is distinct from v_was then raise exception 'VERIFY(c): a press in a hunt moved the fight already shown: %', public.hr_talents_engine_of(c_a, 0); end if;
  if not exists (select 1 from public.hunt_setup_holds where session_id = v_sid and until >= now() + interval '32 seconds') then raise exception 'VERIFY(c): the hold ends inside the horizon'; end if;
  update public.hunt_sessions set settled_to = (select max(until) + interval '1 second' from public.hunt_setup_holds where session_id = v_sid) where id = v_sid;
  if public.hr_talents_engine_of(c_a, 0) is distinct from public.hr_talents_live_of(c_a, 0) or public.hr_talents_engine_of(c_a, 0)->>'auto' is distinct from 'party' then
    raise exception 'VERIFY(c): past the horizon the engine reads %', public.hr_talents_engine_of(c_a, 0); end if;
  -- (d)
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_reset(0, 0, (k || '0007')::uuid);
  if coalesce(v->>'error', '') <> 'hunt_open' then raise exception 'VERIFY(d): a Reset in a hunt answered %', v - 'envelope'; end if;
  raise exception 'TALENTS-IN-HUNT-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TALENTS-IN-HUNT-PROBE-ROLLBACK' then raise; end if;
end $chk$;
