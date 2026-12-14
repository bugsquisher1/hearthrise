-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1249-gear-cuts-family-bound.sql — A PLAIN PIECE AND ITS CUTS ARE ONE FAMILY AT THE SETTLE: every bound that reads a
--   drop by its item id reads it by its BASE piece (hr_item_cuts), so a forged window can land a drop row's count once, never once per cut
--   (lane/v0311-s110, backend-architect, 2026-12-13; 13-security-list.md S-110, Security GO-WITH-CHANGES; docs/design/redesign/30-gear-cuts.md).
--
-- STATUS: supabase/migration-notes/1249-gear-cuts-family-bound.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1244-1248. 1244 creates and fills hr_item_cuts (cut id -> base id);
--   1245 leaves the cut ids out of hr_hunt_kill_bounds.drops, so only base ids carry counts. Between 1245 and this file the live bounds read
--   a cut id at 0 and would refuse it value_over; no engine lands one until the edge below, so that gap pays and refuses nothing.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE-ORDER: BEFORE the edge (the hr-accrue carrying src/core/drops.js cutOfDrop lands cut ids; the old edge never lands one, so this file
--   first changes nothing an engine proposes). CLIENT: none.
-- ON THE PRE-EA SECURITY LIST (S-110).
--
-- ── WHY (S-110) ─────────────────────────────────────────────────────────────
-- A plain armor piece or weapon a ground drops lands as its base or one of its two cuts (src/data/gear-cuts.js cutOfDrop: the row's own die,
-- one unit a row a kill). 1245 as first staged gave each cut id the base's per-kill count in hr_hunt_kill_bounds.drops, and every bound
-- below tested ONE id at a time, so a forged settle could land kills x count of the base AND of each cut: 3x the row. Security ruled the
-- bound must be summed across a base and its cuts. The honest engine lands at most one id of a family per row per kill, so the sum is what
-- a real window can reach.
--
-- ── THE CONTRACT (three bodies RESTATED WHOLE from the live image, PINNED in §0; every line but the marked test byte-identical, VERIFIED
--    in §4 by replacing the new test with the old one and reading the pre-image's md5) ─────────────────────────────────────────────────────
-- §1 hr_boss_call_pays(jsonb, text): a called win's `items` still pass its shape test id by id (a whole number 1..999999); then the units of
--    each family (coalesce(hr_item_cuts.base_id, id), summed) are at most his kill bound's count of the BASE id. Refusal word unchanged:
--    'item:<base id>' for a family over its count. Its `ev:loot:<id>` and `rare_drops` lines read the window's own ids, unchanged.
-- §2 hr_boss_prize_take(uuid, int, uuid, uuid, text, jsonb): a keyed hall boss's prize rows are the window's items whose BASE his kill bound
--    names, so a cut of his piece is his prize like the piece (counted in the one-a-day roll, taken off when the day's is taken). Without
--    it a cut id, absent from his base-only bound after 1245, would pass the daily gate untouched.
-- §3 hr_hunt_apply_member(uuid, uuid, integer, uuid, uuid, jsonb, jsonb, jsonb): (4c) THE ITEM BOUND sums every positive unit of a family
--    and refuses value_over when the sum is over kills x the most one kill of the ground's spawns names the BASE id. The refusal names the
--    family's base and its summed qty.
-- Grants unchanged: each restated body keeps its defining file's revoke (no client role, no service_role, no engine role executes any).
-- ERRORS: no new words.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   Smaller. A forged window lands at most the row's count across a base and its cuts (was 3x). No new verb, field or role.
--   hr_flame_fuel_cap reads drops by id too and is NOT restated: no fuel (hr_flame_fuel) is a cut, and a claim it caps at 0 burns nothing
--   (the gross reaches §3's bound whole).
--
-- ── COST ────────────────────────────────────────────────────────────────────
--   One primary-key probe of hr_item_cuts per item id a window carries and a group of a handful of rows; the bound's subquery runs per
--   family, as it ran per id.
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Restate each body's §0 pre-image (each is this file's text with the GEAR-CUTS test swapped back: §4(a) proves it) and regenerate 1245
--   with the cut ids in the kill bounds. hr_item_cuts may stay (nothing else reads it).
--
-- LIVE-HASH: the three bodies move, so tests/live-hash-drift.mjs's replay half reads them as moved until the Coordinator re-measures after the
--   apply (`--live --write`). The baseline's md5 (pg_get_functiondef, whitespace folded), live today -> after this file:
--   hr_hunt_apply_member 8f827194986bbf50f2f7a42ffd1a3389 -> 161a6da0f1f6e2e0787c5e46b20f32e8, hr_boss_call_pays c5fbe8d940f3026565891ced5a7fda47 -> 75ab171978af10edf6aae396c919ab00,
--   hr_boss_prize_take 840bd2d8fcb9a72d8b8f6b173037b82e -> 685635d6109c37ed185e6d9fb742638a. (§0's pins are md5 of prosrc, carriage returns removed.)
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (the replayed chain end of set/v0.3.11 8057ddacd1,
-- every body as production holds it: no file from 1232 on moves one), or this file's own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.hr_item_cuts') is null or not exists (select 1 from public.hr_item_cuts) then
    raise exception 'PRECONDITION: apply 1244-gear-cuts-items-catalogue.generated.sql first (hr_item_cuts)'; end if;
  if exists (select 1 from public.hr_hunt_kill_bounds b, jsonb_object_keys(coalesce(b.drops, '{}'::jsonb)) k
              join public.hr_item_cuts c on c.cut_id = k) then
    raise exception 'PRECONDITION: apply 1245-gear-cuts-hunt-sessions-catalogue.generated.sql first (a kill bound still names a cut id)'; end if;
  if to_regprocedure('public.hr_reject(text,jsonb)') is null or to_regclass('public.hr_boss_halls') is null
     or to_regclass('public.player_boss_loot_day') is null or to_regclass('public.hr_hunt_ground_spawns') is null then
    raise exception 'PRECONDITION: a helper or table the restated bodies read is missing'; end if;
  for v_r in select * from (values
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', '02d5643275169698d4da788ec631c493', 'cdcc3e1bc33085b1e4a0ecbfafb7361c'),
    ('public.hr_boss_call_pays(jsonb,text)', 'fa3d78dda71f304ae85fa8809f3a3f38', '3be155ec21a6e96ab64ed61994504de1'),
    ('public.hr_boss_prize_take(uuid,integer,uuid,uuid,text,jsonb)', '84bd5768060e07ecf1a4051d25ab5b2f', '4629c58499426696e677efc637065497')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-derive',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 A CALLED WIN'S ITEMS: hr_boss_call_pays RESTATED WHOLE, the live image (2027-04-24-boss-call-series.sql) but its item test ─────
CREATE OR REPLACE FUNCTION public.hr_boss_call_pays(p_delta jsonb, p_monster text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_k text; v_op jsonb; v_win boolean; v_kills int; v_drops jsonb; v_items jsonb := '{}'::jsonb; v_kinds int := 0;
begin
  -- CALL-SERIES (2027-04-24-boss-call-series.sql): a win pays his table (Tyler 2026-11-14), and only a win.
  select count(*) into v_kills
    from jsonb_array_elements(case when jsonb_typeof(p_delta->'progress') = 'array' then p_delta->'progress' else '[]'::jsonb end) o
   where o.value->>'kind' = 'stat' and o.value->>'key' = 'ev:kill_monster:' || p_monster and o.value->>'period' = '' and o.value->>'add' = '1';
  if v_kills > 1 then return 'progress:ev:kill_monster'; end if;
  v_win := v_kills = 1;
  select k into v_k from jsonb_object_keys(p_delta) k
   where k not in ('accrued_to', 'hp', 'journal', 'progress', 'deaths') and not (v_win and k = 'items') order by 1 limit 1;
  if v_k is not null then return v_k; end if;
  if coalesce((p_delta->'journal'->'meta'->>'kills')::numeric, 0) <> 0 or (p_delta->'journal'->'meta') ? 'km' then return 'kills'; end if;
  if v_win and p_delta ? 'items' then
    if jsonb_typeof(p_delta->'items') <> 'object' then return 'items'; end if;
    v_items := p_delta->'items';
    select b.drops into v_drops from public.hr_hunt_kill_bounds b where b.monster_id = p_monster;
    select e.key into v_k from jsonb_each(v_items) e
     where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^[0-9]{1,6}$' or (e.value #>> '{}')::int < 1
     order by 1 limit 1;
    -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his table names a plain piece's BASE id, and a win lands it or one of its cuts
    -- (hr_item_cuts): every unit of a family, the base and each cut summed, is at most the base's count.
    if v_k is null then
      select g.fam into v_k from (
        select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::int) as qty
          from jsonb_each(v_items) e left join public.hr_item_cuts c on c.cut_id = e.key
         group by 1) g
       where g.qty > coalesce((v_drops->>g.fam)::int, 0)
       order by 1 limit 1;
    end if;
    if v_k is not null then return 'item:' || left(v_k, 48); end if;
    v_kinds := (select count(*) from jsonb_object_keys(v_items))::int;
  end if;
  for v_op in select value from jsonb_array_elements(case when jsonb_typeof(p_delta->'progress') = 'array' then p_delta->'progress' else '[]'::jsonb end) loop
    continue when v_op->>'kind' = 'stat' and v_op->>'key' = 'deaths';
    continue when v_op->>'kind' = 'stat' and v_op->>'key' = 'ev:kill_monster:' || p_monster and v_op->>'period' = '' and v_op->>'add' = '1';
    continue when v_win and v_op->>'kind' = 'stat' and v_op->>'key' like 'ev:loot:%' and (v_op->>'add') ~ '^[0-9]{1,6}$'
                  and (v_op->>'add')::int between 1 and coalesce((v_items->>substr(v_op->>'key', 9))::int, 0);
    continue when v_win and v_op->>'kind' = 'stat' and v_op->>'key' = 'rare_drops' and (v_op->>'add') ~ '^[0-9]{1,6}$'
                  and (v_op->>'add')::int between 1 and v_kinds;
    return 'progress:' || coalesce(left(v_op->>'key', 48), '?');
  end loop;
  return null;
end $function$;
revoke execute on function public.hr_boss_call_pays(jsonb, text) from public, anon, authenticated, service_role;

-- ── §2 A KEYED HALL'S PRIZE ROWS: hr_boss_prize_take RESTATED WHOLE, the live image (2027-04-25-boss-daily.sql) but which rows are his ───
CREATE OR REPLACE FUNCTION public.hr_boss_prize_take(p_user uuid, p_slot integer, p_session uuid, p_intent uuid, p_hunt text, p_delta jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_keep constant int := 7;   -- days of rows kept a hero and boss (the ledger row is the permanent record)
  v_hall text; v_boss text; v_rows jsonb; v_items jsonb; v_got jsonb; v_n bigint; v_km bigint; v_day date; v_ins int;
  v_prize jsonb := p_delta #> '{journal,meta,prize}'; v_claim boolean; v_first boolean;
begin
  -- BOSS-DAILY (2027-04-25-boss-daily.sql): a keyed hall's boss pays his drops once a day per hero. See the file's header for the contract.
  select h.hall_id, h.monster_id into v_hall, v_boss from public.hr_boss_halls h where h.hunt_id = p_hunt;
  if not found then
    if v_prize is not null then perform public.hr_reject('bad_prize', jsonb_build_object('why', 'no_hall', 'hunt', p_hunt)); end if;
    return p_delta;
  end if;
  -- THE CLAIM: journal.meta.prize, JSON true or absent, and nothing else.
  if v_prize is not null and v_prize is distinct from 'true'::jsonb then
    perform public.hr_reject('bad_prize', jsonb_build_object('why', 'shape')); end if;
  v_claim := v_prize is not null;
  -- A KEY THAT ALREADY LANDED: hr_apply replays it and writes nothing; its day and its piece went in with its first landing.
  if exists (select 1 from public.player_intents i where i.user_id = p_user and i.intent_id = p_intent) then return p_delta; end if;
  -- HIS PRIZE ROWS: his own drops, as his kill bound holds them (generated from src/data: the rows the engine rolls).
  select coalesce(b.drops, '{}'::jsonb) into v_rows from public.hr_hunt_kill_bounds b where b.monster_id = v_boss;
  v_rows := coalesce(v_rows, '{}'::jsonb);
  v_items := case when jsonb_typeof(p_delta->'items') = 'object' then p_delta->'items' else '{}'::jsonb end;
  -- what this window carries of them (a prize row is only ever credited: a positive number)
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb), coalesce(sum((e.value #>> '{}')::numeric), 0)::bigint into v_got, v_n
    from jsonb_each(v_items) e
   -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his rows name a plain piece's BASE id; a cut of it (hr_item_cuts) is that row's too
   where v_rows ? coalesce((select c.base_id from public.hr_item_cuts c where c.cut_id = e.key), e.key)
     and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0;
  v_day := (now() at time zone 'utc')::date;
  if v_claim then
    -- THE CLAIM'S PROOF: this hero stood at the boss's kill, journalled in this same window (journal.meta.km, the ledger's kills by monster).
    v_km := case when jsonb_typeof(p_delta #> array['journal', 'meta', 'km', v_boss]) = 'number'
                 then (p_delta #>> array['journal', 'meta', 'km', v_boss])::numeric::bigint else 0 end;
    if v_km < 1 then perform public.hr_reject('bad_prize', jsonb_build_object('why', 'no_kill', 'boss', v_boss)); end if;
    -- THE FIRST ROLL EVER on this boss is marked, and its row kept for good (the hero's lock serialises its claims).
    v_first := not exists (select 1 from public.player_boss_loot_day d where d.user_id = p_user and d.slot = p_slot and d.boss = v_boss and d.first);
    insert into public.player_boss_loot_day (user_id, slot, boss, day, session_id, first) values (p_user, p_slot, v_boss, v_day, p_session, v_first)
      on conflict (user_id, slot, boss, day) do nothing;
    get diagnostics v_ins = row_count;
    if v_ins = 1 then
      -- ONE ROLL LANDS ONE ROW AT MOST.
      if v_n > 1 then perform public.hr_reject('value_over', jsonb_build_object('what', 'prize', 'boss', v_boss, 'units', v_n)); end if;
      delete from public.player_boss_loot_day d where d.user_id = p_user and d.slot = p_slot and d.boss = v_boss and d.day < v_day - c_keep and not d.first;
      insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id)
        values (p_user, p_slot, 'hunt', 'boss_daily',
                jsonb_build_object('reason', 'boss_daily', 'hall', v_hall, 'boss', v_boss, 'day', v_day, 'took', true, 'first', v_first, 'items', v_got), p_session);
      return p_delta;
    end if;
    -- TODAY'S IS TAKEN: the claim did not stand, so the window's own ledger row does not say it did.
    p_delta := p_delta #- '{journal,meta,prize}';
  end if;
  -- NO CLAIM (the engine made no roll for this hero), OR TODAY'S IS TAKEN: no prize row passes. Taken off, never refused.
  if v_n > 0 then
    v_items := v_items - array(select jsonb_object_keys(v_got));
    p_delta := case when v_items = '{}'::jsonb then p_delta - 'items' else jsonb_set(p_delta, '{items}', v_items) end;
    insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id)
      values (p_user, p_slot, 'hunt', 'boss_daily',
              jsonb_build_object('reason', 'boss_daily', 'hall', v_hall, 'boss', v_boss, 'day', v_day, 'took', false, 'dropped', v_got,
                                 'why', case when v_claim then 'taken_today' else 'no_claim' end), p_session);
  end if;
  return p_delta;
end $function$;
revoke execute on function public.hr_boss_prize_take(uuid, int, uuid, uuid, text, jsonb) from public, anon, authenticated, service_role;

-- ── §3 THE SETTLE'S ITEM BOUND: hr_hunt_apply_member RESTATED WHOLE, the live image (the replayed chain end of set/v0.3.11) but (4c)'s item test ──
CREATE OR REPLACE FUNCTION public.hr_hunt_apply_member(p_instance uuid, p_user uuid, p_slot integer, p_session uuid, p_intent uuid, p_delta jsonb, p_hunt jsonb, p_analyzer jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- The combat skills a death costs (src/data/skills.js COMBAT_SKILLS: the catalogue's `combat` rows, so a renamed or new
  -- combat skill is priced with no body edit; 2027-01-31-inner-flame.sql); the Level is priced as `level`.
  c_xp_skills constant text[] := array(select k.skill_id from public.hr_skills k where k.cat = 'combat' order by k.skill_id);
  c_day_ms    constant bigint := 86400000;
  v_s     public.hunt_sessions%rowtype;
  v_ver   bigint;
  v_a     jsonb;
  v_h     jsonb;
  v_hunt  jsonb;
  v_to    timestamptz;
  v_dx    jsonb; v_nd int; v_el jsonb; v_k text; v_v jsonb;
  v_lost  jsonb := '{}'::jsonb; v_rate int;
  v_xp0   jsonb := '{}'::jsonb; v_ev0 bigint := 0;
  v_n bigint; v_cur bigint; v_lv0 int; v_fin int; v_fi int; v_r record;
  v_stam  jsonb; v_cap bigint; v_sat timestamptz; v_s0 bigint; v_e bigint;
  v_win bigint; v_paid bigint; v_nsw bigint; v_tick bigint;
  v_lx0 bigint; v_vit jsonb; v_mana bigint; v_def bigint;
  v_lfrom int; v_lto int;  -- DEATH-SHARE (2027-03-25-death-share.sql): the hero's Level before and after the death's debit
  v_buys jsonb; v_cost bigint := 0; v_units bigint := 0; v_items jsonb := '{}'::jsonb;
  v_price bigint; v_kind text; v_bk jsonb := '{}'::jsonb; v_day jsonb := '{}'::jsonb; v_ukind jsonb := '{}'::jsonb;
  v_cons int; v_off int; v_ammo_max int;
  v_gold_now bigint; v_cover jsonb; v_cgold bigint := 0; v_cunits bigint := 0; v_citems jsonb := '{}'::jsonb;
  v_unit bigint; v_avail bigint; v_supply jsonb; v_floor bigint;
  v_kills bigint; v_ground public.hr_hunt_grounds%rowtype; v_kmax bigint;
  v_dz jsonb;  -- DANGER-SCALE (1056-danger-scale.sql): the scale's bound inputs, null off it
  v_sstep int;  -- STORE-STEP (1062-store-step.sql): the step this window's store uses are priced at (hr_store_step)
  v_c0 jsonb; v_carry jsonb; v_suse jsonb;  -- CHARGE-SHEAF (1097-charge-sheaf.sql): the stored carry, the proposed one, the store's uses a kind
  v_dmax bigint; v_pass bigint;  -- DENSITY-BOUNDS: the catalogue's ceiling on any pick; what the ground presents at once
  v_vb_gold bigint; v_vb_xp bigint; v_vb_h bigint; v_vb_item text; v_magic bigint;
  v_unit_id int;
  v_bless jsonb;  -- the blessing hook's answer (hr_blessing_take, 2026-10-25-blessings.sql)
  v_loot  jsonb;  -- the loot filter's answer (hr_hunt_loot_rules, 2026-10-25-bag-rules.sql)
  -- BENCH-RESUME (2027-04-24-bench-resume.sql): step (7)'s five locals went with it to hr_hunt_resume.
  v_train boolean;  -- TRAINING (2027-04-16-combat-training.sql): this session trains on a training ground (hr_training_grounds)
  v_call  boolean;  -- CALL-SERIES (2027-04-24-boss-call-series.sql): this session fights in a called room (hr_boss_calls)
  v_mode  public.hr_session_modes%rowtype;  -- SESSION-MODES (2027-04-23-session-modes.sql): the instance's mode, frozen at its start
  v_tw    jsonb;  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): this window's climb (hr_tower_check), or null off the Tower
begin
  if p_user is null or p_slot is null or p_session is null or p_intent is null
     or p_delta is null or jsonb_typeof(p_delta) <> 'object' or p_hunt is null or jsonb_typeof(p_hunt) <> 'object' then
    perform public.hr_reject('bad_arguments'); end if;
  -- (1) THE CHARACTER LOCK (hr_apply's key) and the session — of THIS instance.
  v_s := public.hr_hunt_lock(p_user, p_slot);
  if v_s.id is null or v_s.id <> p_session or v_s.instance_id <> p_instance then
    perform public.hr_reject('no_hunt', jsonb_build_object('session', p_session)); end if;
  -- (2a) THE STORED INDEX (a key that already landed falls through: hr_apply replays it).
  if jsonb_typeof(p_hunt->'swing_from') is distinct from 'number' or (p_hunt->>'swing_from') !~ '^[0-9]{1,15}$' then
    perform public.hr_reject('bad_swing'); end if;
  if (p_hunt->>'swing_from')::bigint <> v_s.swing_index
     and not exists (select 1 from public.player_intents i where i.user_id = p_user and i.intent_id = p_intent) then
    perform public.hr_reject('session_moved', jsonb_build_object('swing_index', v_s.swing_index)); end if;
  select version into v_ver from public.player_state where user_id = p_user and slot = p_slot;
  if v_ver is null then perform public.hr_reject('no_character'); end if;
  -- STORE-STEP (1062-store-step.sql): THE STEP THIS WINDOW'S STORE USES ARE PRICED AT, taken once and before any credit (hr_apply
  -- moves the Level below): on the Danger scale the depth the stored world stood at as the window opened (hr_hunt_apply_instance
  -- writes the new world only after every member has landed), off it the hero's Level. The member read priced the engine's store at
  -- the same step, so the bill below is the one the engine spent from the purse.
  v_sstep := public.hr_store_step(p_instance, p_user, p_slot);
  begin v_to := (p_hunt->>'to')::timestamptz;
  exception when others then perform public.hr_reject('bad_window'); end;
  if v_to is null then perform public.hr_reject('bad_window'); end if;

  -- (2b) THE PRICE OF THE DEATH, shape only: at most one death a settle (it ends the hunt),
  --      priced as `level` and the combat skills.
  v_dx := p_hunt->'death_xp';
  -- LIVE-EVENTS (2027-03-22-live-events.sql): `xp_event` is this member's own (kept on the tally below), never the session half's.
  -- TOWER-CLIMB: `tower` is this member's own (its cleared floors, re-proved below), never the session half's.
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): `carry` is this member's own (THE SHEAF, proved below), never the session half's.
  v_hunt := p_hunt - 'death_xp' - 'stamina' - 'buys' - 'cover' - 'unit_id' - 'tick_ms' - 'xp_event' - 'tower' - 'carry';
  v_nd := case when jsonb_typeof(p_delta->'deaths') = 'array' then jsonb_array_length(p_delta->'deaths') else 0 end;
  if v_dx is null and v_nd = 0 then v_dx := '[]'::jsonb; end if;
  if v_dx is null or jsonb_typeof(v_dx) <> 'array' or jsonb_array_length(v_dx) <> v_nd or v_nd > 1 then
    perform public.hr_reject('bad_death_xp'); end if;
  for v_el in select value from jsonb_array_elements(v_dx) loop
    if jsonb_typeof(v_el) <> 'object' then perform public.hr_reject('bad_death_xp'); end if;
    for v_k, v_v in select key, value from jsonb_each(v_el) loop
      if (v_k <> 'level' and v_k <> all (c_xp_skills)) or jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,12}$' then
        perform public.hr_reject('bad_death_xp'); end if;
      if (v_v #>> '{}')::bigint > 0 then
        v_lost := v_lost || jsonb_build_object(v_k, coalesce((v_lost->>v_k)::bigint, 0) + (v_v #>> '{}')::bigint);
      end if;
    end loop;
  end loop;
  if v_lost <> '{}'::jsonb then
    -- DEATH-SHARE: one formula, a share of the TOTAL Level XP (no alternative base row).
    v_rate := public.hr_hunt_limit('death_xp_permille');
    if v_rate is null then perform public.hr_reject('catalogue_missing'); end if;
  end if;
  -- (2c) THE STAMINA POOL, shape only; the start value is the DATABASE's.
  v_stam := p_hunt->'stamina';
  -- TRAINING (2027-04-16-combat-training.sql): a training session spends no stamina and proposes none (a JSON null, src/core/combat-sim.js);
  -- the pool is never written here, so it rests while the hero trains (hr_stamina_of from its last stamp).
  v_train := exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id);
  -- CALL-SERIES (2027-04-24-boss-call-series.sql): a called room's TIME spends no stamina (each fight is charged as it starts: hr_boss_call,
  -- hr_boss_call_step), so its window's pool is the server's alone: whatever the engine proposes (null; a number from an engine that
  -- predates this file) is ignored. Unlike training the pool does NOT rest in the room: it is stamped unchanged below.
  v_call := exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id);
  if v_train then
    if v_stam is null or jsonb_typeof(v_stam) <> 'null' then perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'training')); end if;
  elsif v_call then
    if v_stam is not null and jsonb_typeof(v_stam) not in ('null', 'number') then perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'call')); end if;
  elsif v_stam is null or jsonb_typeof(v_stam) <> 'number' or (v_stam #>> '{}') !~ '^[0-9]{1,12}$' then
    perform public.hr_reject('bad_stamina'); end if;
  -- The cap over the window: premium_until only ever rises, so it is the
  -- larger of the caps at its two ends.
  v_cap := greatest(public.hr_stamina_cap(p_user, p_slot, v_s.settled_to), public.hr_stamina_cap(p_user, p_slot, v_to));
  if v_cap is null then perform public.hr_reject('catalogue_missing'); end if;
  select stamina_at, level_xp into v_sat, v_lx0 from public.player_state where user_id = p_user and slot = p_slot;
  if v_sat is not null and v_sat > v_s.settled_to then perform public.hr_reject('stamina_ahead'); end if;
  v_s0 := public.hr_stamina_of(p_user, p_slot, v_s.settled_to);
  -- (2d) THE STORE, shape only (re-priced and debited below).
  v_buys := coalesce(p_hunt->'buys', '{}'::jsonb);
  if jsonb_typeof(v_buys) <> 'object' or (select count(*) from jsonb_object_keys(v_buys)) > 20
     or exists (select 1 from jsonb_each(v_buys) x
                 where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or (x.value #>> '{}') !~ '^[0-9]{1,9}$') then
    perform public.hr_reject('bad_buys'); end if;
  v_cover := coalesce(p_hunt->'cover', '{}'::jsonb);
  if jsonb_typeof(v_cover) <> 'object' or (select count(*) from jsonb_object_keys(v_cover)) > 64
     or exists (select 1 from jsonb_each(v_cover) x
                 where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or (x.value #>> '{}') !~ '^[0-9]{1,9}$') then
    perform public.hr_reject('bad_cover'); end if;
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF's uses still in hand at the window's end, shape only (proved in (5b)); none said, none.
  v_carry := coalesce(p_hunt->'carry', '{}'::jsonb);
  if jsonb_typeof(v_carry) <> 'object' or (select count(*) from jsonb_object_keys(v_carry)) > 20
     or exists (select 1 from jsonb_each(v_carry) x
                 where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or (x.value #>> '{}') !~ '^[1-9][0-9]{0,8}$') then
    perform public.hr_reject('bad_carry'); end if;
  -- (2e) THE HERO'S UNIT and the analyzer tally, shape only.
  if p_hunt ? 'unit_id' and jsonb_typeof(p_hunt->'unit_id') <> 'null'
     and (jsonb_typeof(p_hunt->'unit_id') <> 'number' or (p_hunt->>'unit_id') !~ '^[0-9]{1,6}$') then
    perform public.hr_reject('bad_unit'); end if;
  v_unit_id := case when jsonb_typeof(p_hunt->'unit_id') = 'number' then (p_hunt->>'unit_id')::int end;
  if p_analyzer is not null and jsonb_typeof(p_analyzer) <> 'null'
     and (jsonb_typeof(p_analyzer) <> 'object'
          or exists (select 1 from jsonb_object_keys(p_analyzer) k where k not in ('dealt', 'taken', 'healed', 'fight', 'report'))
          -- HUNT-REPORT (1053-hunt-report.sql): the report's counters, shape only; the database adds `dry` from its own rows
          or (p_analyzer ? 'report' and not public.hr_hunt_report_ok(p_analyzer->'report'))
          or (p_analyzer ? 'fight' and not public.hr_boss_fight_ok(p_analyzer->'fight', v_s.hunt_id)) -- CALL-OUT: one room's record
          or not public.hr_hunt_tally_ok(coalesce(p_analyzer->'dealt', '{}'::jsonb), array['byAbility', 'byElement'])
          or not public.hr_hunt_tally_ok(coalesce(p_analyzer->'taken', '{}'::jsonb), array['byMonster', 'byElement'])
          or not public.hr_hunt_tally_ok(coalesce(p_analyzer->'healed', '{}'::jsonb), array['bySource'])) then
    perform public.hr_reject('bad_analyzer'); end if;
  select * into v_ground from public.hr_hunt_grounds g where g.hunt_id = v_s.hunt_id;
  if not found then perform public.hr_reject('no_ground', jsonb_build_object('hunt', v_s.hunt_id)); end if;
  -- SESSION-MODES (2027-04-23-session-modes.sql): THE INSTANCE'S MODE, frozen by the server when it started (hunt_instances.session_mode,
  -- hr_hunt_mode_freeze, from its own ground catalogue), never an intent's or the edge's. Its row bounds the death (6) and its Blessings.
  select m.* into v_mode from public.hunt_instances i join public.hr_session_modes m on m.mode_id = i.session_mode where i.id = p_instance;
  if not found then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'session_mode')); end if;
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): WHAT THE MODE PAYS (its coin, drops and Bestiary; the engine's one door is src/core/hunt-rewards.js):
  -- a window that pays what its mode does not is refused whole, before hr_apply writes a thing (hr_mode_pays names the first thing it pays).
  v_k := public.hr_mode_pays(v_mode.mode_id, p_delta);
  if v_k is not null then perform public.hr_reject('mode_pays', jsonb_build_object('mode', v_mode.mode_id, 'what', v_k)); end if;
  v_k := null;
  -- TOWER-CLIMB: THE CLIMB'S FLOORS, re-proved against the run's own record before anything is written (hr_tower_check: the floors one after
  -- another from the run's next floor, no faster than the stair; the most one kill of the floors it stood on). Null off the Tower.
  v_tw := public.hr_tower_check(p_session, p_hunt, v_s.settled_to, v_to);
  -- DENSITY-BOUNDS (2026-11-16-hunt-density-bounds.sql): what the ground can present at once is its as-built
  -- rows plus every pocket's pull at the density the SERVER froze for this instance when it opened
  -- (hunt_instances.density, hr_hunt_density_freeze; the engine plays exactly it, hr_hunt_instance_read).
  -- An instance opened before the freeze existed reads the catalogue's ceiling (density_max). Never a
  -- client or edge number, never today's action-set row.
  v_dmax := coalesce((select i.density from public.hunt_instances i where i.id = p_instance)::bigint,
                     public.hr_hunt_limit('density_max'));
  if v_dmax is null or v_dmax < 0 then perform public.hr_reject('catalogue_missing', jsonb_build_object('limit', 'density_max')); end if;
  v_pass := v_ground.spawns::bigint + v_ground.pockets::bigint * v_dmax;
  -- DANGER-SCALE (1056-danger-scale.sql): a hunt on the scale presents its step's pull (at most a full box a pocket), and a cleared pack
  -- stands again after the scale's short wait; null off the scale, and nothing moves.
  v_dz := public.hr_danger_of(p_instance);
  if v_dz is not null then
    v_pass := v_ground.spawns::bigint + v_ground.pockets::bigint * greatest(v_dmax, (v_dz->>'pull_max')::bigint);
    v_ground.respawn_ms := least(v_ground.respawn_ms, (v_dz->>'respawn_ms')::int);
  end if;
  select coalesce(jsonb_object_agg(skill_id, xp), '{}'::jsonb) into v_xp0
    from public.player_skills where user_id = p_user and slot = p_slot and skill_id = any (c_xp_skills);
  select coalesce(max(id), 0) into v_ev0 from public.hunt_session_events where session_id = p_session;

  -- CALL-OUT (2027-03-12-boss-call.sql): A CALLED ROOM PAYS NOTHING, by any route: refused whole, before hr_apply writes a thing.
  if exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id and public.hr_boss_call_pays(p_delta, c.monster_id) is not null) then
    perform public.hr_reject('called_pays', jsonb_build_object('hunt', v_s.hunt_id)); end if;
  -- TRAINING (2027-04-16-combat-training.sql): A TRAINING WINDOW PAYS ITS SKILL AND NOTHING ELSE, refused whole before hr_apply writes a thing
  -- (hr_training_window: an allowlist, the trained skill's key only, no Level XP, no coin, no item, no kill, no death, a time bound).
  if v_train then perform public.hr_training_window(p_user, p_slot, v_s.hunt_id, v_s.settled_to, v_to, p_delta); end if;

  -- BOSS-DAILY (2027-04-25-boss-daily.sql): A KEYED HALL'S BOSS PAYS HIS DROPS ONCE A DAY PER HERO. The window's claim (its journal's
  -- `prize`, said only when the engine made this hero's roll) stamps today's row or finds it taken (hr_boss_prize_take): a prize row passes
  -- only on a fresh stamp, one piece at most, beside the boss's journalled kill; otherwise it is taken off the delta here, before hr_apply
  -- writes a thing. Any other hunt costs this one comparison (a hall's room is its ground's id and _hall) and one key test of its journal.
  if right(v_s.hunt_id, 5) = '_hall' or coalesce(p_delta #> '{journal,meta}', '{}'::jsonb) ? 'prize' then
    p_delta := public.hr_boss_prize_take(p_user, p_slot, p_session, p_intent, v_s.hunt_id, p_delta);
  end if;

  -- SEC-C3 (1129-carry-horizon.sql; Security review 2026-12-04 part C, C-3): THE BOUNDS THAT READ THE HERO read it BEFORE this window's
  -- credit: the Danger scale's Level XP ceiling (hr_danger_bound, the hero's Level and the two under it, off player_state.level_xp: still
  -- v_lx0 here) and the magic bound's max mana (hr_vitals_of). Read after hr_apply, a forged Level XP credit lifted its own ceiling.
  v_win := floor(extract(epoch from (v_to - v_s.settled_to)) * 1000)::bigint;
  if v_dz is not null then
    v_dz := public.hr_danger_bound(p_instance, p_user, p_slot, v_win);
  end if;
  v_vit := public.hr_vitals_of(p_user, p_slot);
  -- (3) THE VALUE HALF: hr_apply, every row it writes stamped with the session.
  perform set_config('hr.hunt_session', p_session::text, true);
  v_a := public.hr_apply(p_user, p_slot, v_ver, p_intent, p_delta);
  perform set_config('hr.hunt_session', '', true);
  if coalesce(v_a->>'ok', 'false') <> 'true' then
    perform public.hr_reject(coalesce(v_a->>'error', 'apply_failed'), v_a);
  end if;
  if coalesce(v_a->>'replayed', 'false') = 'true' then
    return jsonb_build_object('ok', true, 'replayed', true);
  end if;

  -- (4) THE KILL BOUND: the kills THIS settle's stamped rows journal, held to
  --     what the ground presents at once (v_pass) times the respawns the window's time admits.
  v_win := floor(extract(epoch from (v_to - v_s.settled_to)) * 1000)::bigint;
  select coalesce(sum(case when jsonb_typeof(l.meta->'kills') = 'number' then (l.meta->>'kills')::numeric else 0 end), 0)::bigint
    into v_kills
    from public.player_ledger l
   where l.session_id = p_session and l.kind <> 'hunt'
     and l.id > coalesce((select t.ledger_hwm from public.hunt_session_tally t where t.session_id = p_session), 0)
     and l.at >= now() - interval '25 hours';
  v_kmax := v_pass * (greatest(v_win, 0) / v_ground.respawn_ms + 2);
  if v_kills > v_kmax then
    perform public.hr_reject('kills_over', jsonb_build_object('kills', v_kills, 'max', v_kmax, 'window_ms', v_win, 'pass', v_pass));
  end if;
  -- (4c) THE VALUE BOUND, against the ground's own monsters.
  v_vb_h := public.hr_hunt_limit('value_headroom');
  select coalesce(max(b.gold_max), 0), coalesce(max(b.xp_max), 0) into v_vb_gold, v_vb_xp
    from public.hr_hunt_kill_bounds b
   where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id);
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): a climb's kills are bounded by the floors it stood on (hr_tower_floors, through hr_tower_check),
  -- and EVERY mode's XP by its share of a kill (hr_session_modes.xp_pm; a hunt's 1000 moves nothing).
  if v_tw is not null then v_vb_xp := greatest(v_vb_xp, (v_tw->>'xp_max')::bigint); end if;
  if v_mode.xp_pm <> 1000 then v_vb_xp := ceil(v_vb_xp * v_mode.xp_pm / 1000.0)::bigint; end if;
  -- THE MAGIC BOUND reads the hero's OWN max mana (hr_vitals_of): a full pool, then its regen at the
  -- Inner Flame rate plus the most a drink every lane restores, every minute; x the largest ability
  -- multiplier (hr_hunt_abilities) on top of the per-mana rate.
  -- SEC-C3: v_vit was read before the credit (above).
  v_mana := (v_vit->>'max_mana')::bigint;
  v_magic := ceil((v_mana + (greatest(v_win, 0) / 60000 + 1)
                   * (ceil(v_mana * public.hr_hunt_limit('mana_regen_pct_min') * (v_vit->>'regen_pm')::int / 100000.0)
                      + public.hr_hunt_limit('drink_mana_per_min_max')))
                  * public.hr_hunt_limit('magic_xp_permille') / 1000.0
                  * greatest(1000, coalesce(public.hr_hunt_limit('magic_xp_mult_max'), 1000)) / 1000.0)::bigint;
  -- THE DEFENSE BOUND: every swing interval of the window, every foe the ground can engage at once
  -- (what it presents at once, at most a full box twice over or the density ceiling), at the highest level it spawns, the block multiple.
  v_def := ceil((greatest(v_win, 0) / public.hr_hunt_limit('swing_interval_ms') + 1)
                * least(v_pass, greatest(v_dmax, 16))
                * greatest(coalesce((select max(public.hr_monster_level(sp.monster_id)) from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id), 0),
                           -- TOWER-CLIMB: a climb's monsters stand at the floor's Level
                           coalesce((v_tw->>'level')::bigint, 0))
                * public.hr_hunt_limit('defense_xp_level_permille') / 1000.0 * public.hr_hunt_limit('block_mult'))::bigint;
  -- DANGER-SCALE (1056-danger-scale.sql): the stored world's stance and step re-proved (hr_danger_bound raises on one it cannot accept),
  -- and what one kill on the scale may pay: XP at the step's health, Level XP at the hero's own Level share, coin at the depth ratio.
  -- Each only widens the tier bound; a world that plays the tier keeps it.
  -- SEC-C3: v_dz is hr_danger_bound's answer, read before the credit (above); null off the scale and on a tier hunt.
  if v_dz is not null then
    v_vb_gold := greatest(v_vb_gold, ceil(v_vb_gold * (v_dz->>'coin_pm')::numeric / 1000.0)::bigint);
    v_vb_xp := greatest(v_vb_xp, ceil(v_vb_xp * (v_dz->>'hp_pm')::numeric / 1000.0)::bigint, (v_dz->>'level_xp_max')::bigint);
  end if;
  if jsonb_typeof(p_delta->'gold') = 'number' and (p_delta->>'gold')::numeric > v_kills * v_vb_gold * v_vb_h then
    perform public.hr_reject('value_over', jsonb_build_object('what', 'gold', 'gold', p_delta->'gold', 'kills', v_kills,
      'max', v_kills * v_vb_gold * v_vb_h)); end if;
  if jsonb_typeof(p_delta->'xp') = 'object'
     and (select coalesce(sum(greatest(0, (e.value #>> '{}')::numeric)), 0) from jsonb_each(p_delta->'xp') e
           where jsonb_typeof(e.value) = 'number') > ((v_kills + v_pass) * v_vb_xp + v_magic + v_def) * v_vb_h then
    perform public.hr_reject('value_over', jsonb_build_object('what', 'xp', 'kills', v_kills, 'pass', v_pass,
      'max', ((v_kills + v_pass) * v_vb_xp + v_magic + v_def) * v_vb_h)); end if;
  -- THE LEVEL XP BOUND (kills only): the journalled kills x the most one kill of the ground pays.
  -- LIVE-EVENTS: the Level XP bound grows by this account's own live dial over this window's span, and by nothing else.
  if jsonb_typeof(p_delta->'level_xp') = 'number' and (p_delta->>'level_xp')::numeric
       > v_kills * v_vb_xp * v_vb_h * public.hr_live_xp_max_pm(p_user, v_s.hunt_id, v_s.settled_to, v_to) / 1000.0 then
    perform public.hr_reject('value_over', jsonb_build_object('what', 'level_xp', 'level_xp', p_delta->'level_xp', 'kills', v_kills,
      'max', v_kills * v_vb_xp * v_vb_h)); end if;
  -- CALL-SERIES: a called room journals no kill, so its items are held by its own bound instead (hr_boss_call_pays above: only the window
  -- his kill fell in, only his table, at most its count), never by kills x the ground's spawns.
  -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): a plain piece's row lands as its base OR one of its cuts (hr_item_cuts), one unit a
  -- row a kill, and the kill bounds name the base alone: every positive unit of a family (the base and each cut, summed) is held to the
  -- kills x the BASE id's per-kill count, so a forged window cannot land a row's count once per cut.
  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select g.fam into v_vb_item from (
      select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty
        from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
       where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       group by 1) g
     where g.qty > v_kills * coalesce((
             select max(coalesce((b.drops->>g.fam)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     order by 1
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', (select sum((e.value #>> '{}')::numeric) from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
                 where coalesce(c.base_id, e.key) = v_vb_item and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0),
        'kills', v_kills)); end if;
  end if;

  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): THE CLIMB, WRITTEN (hr_tower_write: each floor a room of the run's kills, then the run's top (the
  -- chest's key mint) and the hero's best), after every bound above held and before the session half can end the session.
  if v_tw is not null then perform public.hr_tower_write(p_user, p_slot, p_session, v_tw, v_kills, v_to); end if;

  -- (5a) THE STAMINA POOL, RE-PROVED AND WRITTEN (before the session half,
  --      whose `stamina` end proof reads this row). Every swing of a hunt drains
  --      (there is no knockout to rest in): P = swings x interval, the window is
  --      P to the millisecond, and E = max(0, S0 − P) exactly; an empty pool walks
  --      no swing.
  if jsonb_typeof(p_hunt->'paid_ms') is distinct from 'number'
     or jsonb_typeof(p_hunt->'swing_to') is distinct from 'number'
     or (p_hunt->>'paid_ms')::numeric not between 0 and 1e12
     or (p_hunt->>'swing_to')::numeric not between 0 and 1e15 then
    perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'shape')); end if;
  v_e    := (v_stam #>> '{}')::bigint;
  v_paid := (p_hunt->>'paid_ms')::numeric::bigint;
  v_nsw  := (p_hunt->>'swing_to')::numeric::bigint - v_s.swing_index;
  if v_win < 0 or v_nsw < 0 or v_paid > v_win or v_paid < v_win - 1 then
    perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'window', 'window_ms', v_win, 'paid_ms', v_paid)); end if;
  v_tick := public.hr_hunt_limit('swing_interval_ms');
  if v_tick is null or v_tick <= 0 or v_paid <> v_nsw * v_tick then
    perform public.hr_reject('bad_clock', jsonb_build_object('paid_ms', v_paid, 'swings', v_nsw, 'interval_ms', v_tick)); end if;
  -- TRAINING (2027-04-16-combat-training.sql): a training window drains nothing and stamps nothing (the clock above is still re-proved).
  -- CALL-SERIES: a called room's window drains nothing and RESTS nothing: the pool as it stood at the window's start, stamped at its end.
  if v_call then
    v_e := v_s0;
    update public.player_state set stamina_ms = v_e, stamina_at = v_to where user_id = p_user and slot = p_slot;
  elsif not v_train then
    if v_e <> greatest(0, v_s0 - v_paid) then
      perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'bound', 'from_ms', v_s0, 'ms', v_e, 'paid_ms', v_paid)); end if;
    if v_s0 <= 0 and v_nsw > 0 then perform public.hr_reject('end_missing', jsonb_build_object('reason', 'stamina')); end if;
    update public.player_state set stamina_ms = v_e, stamina_at = v_to where user_id = p_user and slot = p_slot;
  end if;

  -- (5b) THE STORE: sell-to-cover first, then every store use, priced by the
  --      catalogue, under the hero's own setting, capped, debited, journalled.
  -- LEVER-HORIZON (1005-lever-horizon.sql): the WINDOW'S setup (hr_hunt_setup_of: held past a lever inside the seed horizon), the
  -- one the engine played; its supply keys are hr_hunt_supply_of's.
  v_supply := public.hr_hunt_setup_of(v_s);
  v_floor := (v_supply->>'gold_floor')::bigint;
  if v_cover <> '{}'::jsonb then
    for v_k, v_v in select key, value from jsonb_each(v_cover) order by key loop
      v_n := (v_v #>> '{}')::bigint;
      continue when v_n = 0;
      select c.unit into v_unit from public.hr_hunt_cover_items c where c.item_id = v_k;
      if v_unit is null then perform public.hr_reject('not_coverable', jsonb_build_object('item', v_k)); end if;
      -- NOTHING SELLS A LOCKED ITEM (hook: hr_item_locked; hr_hunt_member_read never offers one).
      if public.hr_item_locked(p_user, p_slot, v_k) then perform public.hr_reject('item_locked', jsonb_build_object('item', v_k)); end if;
      select least(
               coalesce((select pi.qty from public.player_inventory pi where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_k), 0),
               coalesce((select (t.loot->>v_k)::numeric from public.hunt_session_tally t where t.session_id = p_session), 0)::bigint
               + greatest(0, coalesce(case when jsonb_typeof(p_delta->'items'->v_k) = 'number' then (p_delta->'items'->>v_k)::numeric end, 0))::bigint
               - coalesce((select (t.covered->>v_k)::bigint from public.hunt_session_tally t where t.session_id = p_session), 0))
        into v_avail;
      if v_n > coalesce(v_avail, 0) then
        perform public.hr_reject('cover_over', jsonb_build_object('item', v_k, 'units', v_n, 'avail', v_avail)); end if;
      delete from public.player_inventory where user_id = p_user and slot = p_slot and item_id = v_k and qty = v_n;
      update public.player_inventory set qty = qty - v_n where user_id = p_user and slot = p_slot and item_id = v_k;
      v_citems := v_citems || jsonb_build_object(v_k, jsonb_build_object('qty', v_n, 'unit', v_unit));
      v_cgold := v_cgold + v_n * v_unit;
      v_cunits := v_cunits + v_n;
      v_unit := null; v_avail := null;
    end loop;
    if v_cgold > 0 then
      -- THE ACCOUNT PURSE (2026-12-15-account-gold.sql), locked by hr_hunt_apply_instance.
      v_gold_now := public.hr_purse_move(p_user, v_cgold, 0);
      insert into public.player_ledger (user_id, slot, kind, intent, gold, qty, meta, session_id, purse)
        values (p_user, p_slot, 'hunt', 'vendor_cover', v_cgold, -v_cunits,
                jsonb_build_object('reason', 'vendor_cover', 'items', v_citems, 'gold', v_cgold), p_session, v_gold_now);
      update public.hunt_session_tally t
         set covered = public.hr_jsonb_add(t.covered, (select coalesce(jsonb_object_agg(i.key, (i.value->>'qty')::bigint), '{}'::jsonb)
                                                          from jsonb_each(v_citems) i)),
             cover_gold = t.cover_gold + v_cgold
       where t.session_id = p_session;
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (p_session, p_user, p_slot, 'cover', v_to, jsonb_build_object('n', v_cunits, 'gold', v_cgold));
    end if;
    -- Loot is sold only to pay the store: a window that sold and bought nothing is refused.
    if v_buys = '{}'::jsonb then perform public.hr_reject('cover_unspent'); end if;
  end if;
  -- THE LOOT FILTER (hook: hr_hunt_loot_rules): sell / ignore on pickup, online or not, after cover.
  v_loot := public.hr_hunt_loot_rules(p_user, p_slot, p_session, p_intent, p_delta->'items', v_to);
  perform set_config('hr.hunt_session', '', true);
  v_cons := (select l.ms from public.hr_hunt_lanes l where l.lane = 'consumable' and l.active);
  v_off  := (select l.ms from public.hr_hunt_lanes l where l.lane = 'offense' and l.active);
  v_ammo_max := public.hr_hunt_limit('ability_ammo_max');
  if v_cons is null or v_off is null or v_ammo_max is null then perform public.hr_reject('catalogue_missing'); end if;
  -- Own uses per kind (the bag lines the session half will debit).
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_ukind from (
    select q.kind as k, sum((u.value #>> '{}')::bigint) as n
      from jsonb_each(case when jsonb_typeof(p_hunt->'uses') = 'object' then p_hunt->'uses' else '{}'::jsonb end) u
      join public.hr_hunt_supplies q on q.item_id = u.key
     where jsonb_typeof(u.value) = 'number' group by q.kind) a;
  if v_buys <> '{}'::jsonb then
    for v_k, v_v in select key, value from jsonb_each(v_buys) order by key loop
      v_n := (v_v #>> '{}')::bigint;
      continue when v_n = 0;
      -- STORE-STEP (1062-store-step.sql): a use costs the row's price at the buyer's store step, never the row's list price.
      select public.hr_store_price(q.basic_id, v_sstep), q.kind into v_price, v_kind from public.hr_hunt_basic_supplies q where q.basic_id = v_k;
      if v_price is null then perform public.hr_reject('not_for_sale', jsonb_build_object('item', v_k)); end if;
      -- THE STORE IS USED ONLY ON THE HERO'S OWN SETTING (spec §3.4 #5-7).
      if not (v_supply->>'supply_source' = 'store' or v_supply->>'on_empty' = 'switch') then
        perform public.hr_reject('store_off', jsonb_build_object('item', v_k)); end if;
      v_bk := v_bk || jsonb_build_object(v_kind, coalesce((v_bk->>v_kind)::bigint, 0) + v_n);
      v_items := v_items || jsonb_build_object(v_k, jsonb_build_object('qty', v_n, 'price', v_price));
      v_cost := v_cost + v_n * v_price;
      v_units := v_units + v_n;
      v_price := null; v_kind := null;
    end loop;
    select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_day from (
      select q.kind as k, sum((x.value->>'qty')::bigint) as n
        from public.player_ledger l, jsonb_each(case when jsonb_typeof(l.meta->'items') = 'object' then l.meta->'items' else '{}'::jsonb end) x
        join public.hr_hunt_basic_supplies q on q.basic_id = x.key
       where l.user_id = p_user and l.slot = p_slot and l.kind = 'hunt' and l.intent = 'supply_buy'
         and l.at >= public.hr_utc_day_start(now()) group by q.kind) a;
    -- PER UTC DAY: the food-and-drink lane's buys, and the shots, over 24 h.
    if coalesce((v_bk->>'heal')::bigint, 0) + coalesce((v_day->>'heal')::bigint, 0)
         + coalesce((v_bk->>'mana')::bigint, 0) + coalesce((v_day->>'mana')::bigint, 0) > c_day_ms / v_cons + 1
       or coalesce((v_bk->>'ammo')::bigint, 0) + coalesce((v_day->>'ammo')::bigint, 0)
            > c_day_ms / v_tick + 1 + (c_day_ms / v_off + 1) * (v_ammo_max + 1) then
      perform public.hr_reject('too_many_buys', jsonb_build_object('why', 'day', 'bought', v_bk, 'today', v_day)); end if;
    -- THE STORE BILL IS PAID FROM THE ACCOUNT PURSE AFTER EVERY MEMBER'S CREDITS
    -- (2026-12-15-account-gold.sql). This member's bill rides back to hr_hunt_apply_instance
    -- (`_purse`, stripped there): once every member of the instance has applied, it debits
    -- each bill under the account's row lock (never below 0), journals its supply_buy row
    -- and holds each account to the lowest floor of its heroes that bought. Heroes of one
    -- account in one instance spend the ONE purse in time order (the engine shares it), so
    -- only that whole-window order can be re-proved; any member-by-member order could dip.
    -- MEMBER-WRITE-ONCE (2027-04-08-member-write-once.sql): the bill's tally increments (bought, supply_gold) are written
    -- with the analyzer's, in the one tally write after the session half (THE ANALYZER TALLY below). Nothing reads them between.
  end if;
  -- PER WINDOW, OWN + STORE TOGETHER: food and drink share ONE lane (consumable,
  -- consumables.js laneMs); a shot or a rune is at most one a swing (the ranged
  -- basic) plus every ability cast's on the offense lane.
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF, PROVED (hr_charge_carry): each store row's uses this window are its stored carry,
  -- plus its sheaf a buy, less the carry proposed; nothing carried that was not bought, no buy beside a use in hand. The bound below reads
  -- those uses (a carried use is a use), the bill above stays the buys.
  v_c0 := coalesce((select t.carry from public.hunt_session_tally t where t.session_id = p_session), '{}'::jsonb);
  v_suse := public.hr_charge_carry(v_c0, v_buys, v_carry);
  if coalesce((v_suse->>'heal')::bigint, 0) + coalesce((v_suse->>'mana')::bigint, 0) + coalesce((v_ukind->>'heal')::bigint, 0)
       + coalesce((v_ukind->>'mana')::bigint, 0) > v_win / v_cons + 1
     or coalesce((v_suse->>'ammo')::bigint, 0) + coalesce((v_ukind->>'ammo')::bigint, 0)
       > v_nsw + 1 + (v_win / v_off + 1) * (v_ammo_max + 1) then
    perform public.hr_reject('too_many_uses', jsonb_build_object('bought', v_bk, 'store', v_suse, 'used', v_ukind, 'window_ms', v_win));
  end if;

  -- (5) THE SESSION HALF (2026-10-23-hunt-supply-ledger.sql).
  -- The session half's gold_out proof reads the purse less this window's own bill (paid later).
  perform set_config('hr.purse_pending', v_cost::text, true);
  v_h := public.hr_hunt_settle_session(p_user, p_slot, p_session, v_hunt);
  perform set_config('hr.purse_pending', '', true);
  if coalesce(v_h->>'ok', 'true') = 'false' then perform public.hr_reject(coalesce(v_h->>'error', 'hunt_settle_refused'), v_h); end if;
  -- TRAINING (2027-04-16-combat-training.sql): THE YARD'S NEXT HOUR, at its first instant (the edge cuts a yard window there, src/core/hunt/training.js
  -- trainingStopMs): paid from the account purse out of what this window's own store bill and the hero's floor leave, or the session ends gold_out
  -- right there (hr_training_hour). Its end, if any, rides the answer, so the resume below and the edge read it as any end.
  if v_train then v_h := public.hr_training_hour(p_user, p_slot, p_session, v_to, v_cost, v_floor, v_h); end if;
  -- CALL-SERIES (2027-04-24-boss-call-series.sql): THE ROOM'S WIN AND ITS NEXT FIGHT (hr_boss_call_step): the win is proved from this window's
  -- own kill and counted; a held end is charged its next fight or closed, as the room's plan says. Its end, if any, rides the answer.
  if v_call then v_h := public.hr_boss_call_step(p_user, p_slot, p_session, p_delta, v_h); end if;
  -- LIVE-EVENTS: THE EVENT'S PART of this window's Level XP, apart on the tally (a best leaves it out). Never more than the window's Level XP,
  --   nor more than the account's own dial could add to it (a floor a kill, so the window's kills on top), and none with no event live.
  if p_hunt ? 'xp_event' then
    if jsonb_typeof(p_hunt->'xp_event') is distinct from 'number' or (p_hunt->>'xp_event') !~ '^[0-9]{1,15}$'
       or (p_hunt->>'xp_event')::numeric > coalesce(case when jsonb_typeof(p_delta->'level_xp') = 'number' then (p_delta->>'level_xp')::numeric end, 0)
       or (p_hunt->>'xp_event')::numeric > (select case when q.m = 1000 then 0
              else coalesce(case when jsonb_typeof(p_delta->'level_xp') = 'number' then (p_delta->>'level_xp')::numeric end, 0) * (q.m - 1000) / q.m + v_kills end
            from (select public.hr_live_xp_max_pm(p_user, v_s.hunt_id, v_s.settled_to, v_to) as m) q) then
      perform public.hr_reject('bad_xp_event', jsonb_build_object('xp_event', p_hunt->'xp_event', 'level_xp', p_delta->'level_xp')); end if;
  end if;
  -- STAMINA LOW: once per hunt, when the pool this window left is at or under the limits row.
  if not v_train and v_e <= coalesce(public.hr_hunt_limit('stamina_low_min'), 0)::bigint * 60000
     and not exists (select 1 from public.hunt_session_events e where e.session_id = p_session and e.type = 'stamina_low') then
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (p_session, p_user, p_slot, 'stamina_low', v_to, jsonb_build_object('n', v_e / 60000));
  end if;

  -- BLESSINGS (hook: hr_blessing_take): the death keeps only the unprotected share of its
  -- loss (Level and skills); the tiers it used (held since before the window began) are used up.
  -- SESSION-MODES: a mode whose death uses no Blessing (one that costs nothing: the Burning Tower) never calls the hook; they stay held.
  if v_nd > 0 and v_mode.blessings then
    v_bless := public.hr_blessing_take(p_user, p_slot, p_session, v_dx, v_s.settled_to);
    if v_bless is not null then v_dx := v_bless->'dx'; v_lost := v_bless->'lost'; end if;
  end if;
  -- (6) THE PRICE OF THE DEATH, RE-CHECKED AND DEBITED (Tyler 2026-11-09, CORE_MODEL.md §6):
  --     DEATH-SHARE: every bound is hr_death_xp_max, the one rule: the LEVEL loses at most
  --     death_xp_permille of its TOTAL XP, and that may take a Level (never below 0 XP, Level 1);
  --     each combat skill loses at most the permille of its progress into its level, never a level.
  --     Bounds are read on the CURRENT values, which only grew since the death.
  --     SESSION-MODES: each bound is that rule at the instance mode's share (hr_death_xp_mode_max): the rule itself in a hunt, and 0 in
  --     a mode whose death costs nothing, so there any death XP at all is refused (the engine proposes none: two locks).
  if v_lost <> '{}'::jsonb then
    for v_k, v_n in select key, (value #>> '{}')::bigint from jsonb_each(v_lost) order by key loop
      if v_k = 'level' then
        select level_xp into v_cur from public.player_state where user_id = p_user and slot = p_slot for update;
        if v_n > public.hr_death_xp_mode_max('level', v_cur, v_mode.death_loss_pm) then
          perform public.hr_reject('death_xp_over', jsonb_build_object('skill', 'level', 'level', public.hr_char_level(v_cur))); end if;
        update public.player_state set level_xp = level_xp - v_n where user_id = p_user and slot = p_slot;
        continue;
      end if;
      select xp into v_cur from public.player_skills where user_id = p_user and slot = p_slot and skill_id = v_k for update;
      if v_cur is null then perform public.hr_reject('bad_death_xp', jsonb_build_object('skill', v_k)); end if;
      if v_n > public.hr_death_xp_mode_max(v_k, v_cur, v_mode.death_loss_pm) then
        perform public.hr_reject('death_xp_over', jsonb_build_object('skill', v_k, 'level', public.hr_skill_level(v_k, v_cur))); end if;
      update public.player_skills set xp = xp - v_n where user_id = p_user and slot = p_slot and skill_id = v_k;
    end loop;
    insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id)
      values (p_user, p_slot, 'hunt', 'death_xp',
              jsonb_build_object('reason', 'death_xp', 'xp', v_lost, 'deaths', v_nd, 'permille', v_rate), p_session);
    for v_r in select e.id, e.data->>'skill' as sk, (e.data->>'level')::int as lv
                 from public.hunt_session_events e
                where e.session_id = p_session and e.id > v_ev0 and e.type = 'level_up' and v_lost ? (e.data->>'skill') loop
      if v_r.sk = 'level' then
        v_fin := public.hr_char_level((select level_xp from public.player_state where user_id = p_user and slot = p_slot));
        v_lv0 := public.hr_char_level(coalesce(v_lx0, 0));
      else
        v_fin := public.hr_skill_level(v_r.sk, (select xp from public.player_skills where user_id = p_user and slot = p_slot and skill_id = v_r.sk));
        v_lv0 := public.hr_skill_level(v_r.sk, coalesce((v_xp0->>v_r.sk)::bigint, 0));
      end if;
      if v_r.lv > v_fin then
        if v_fin > v_lv0 then update public.hunt_session_events set data = data || jsonb_build_object('level', v_fin) where id = v_r.id;
        else delete from public.hunt_session_events where id = v_r.id; end if;
      end if;
    end loop;
  end if;
  -- DEATH-SHARE: the death names the Level it took the hero from and to (equal when it took none), off the debited Level XP.
  if v_nd > 0 then
    select level_xp into v_cur from public.player_state where user_id = p_user and slot = p_slot;
    v_lto := public.hr_char_level(v_cur);
    v_lfrom := public.hr_char_level(v_cur + coalesce((v_lost->>'level')::bigint, 0));
  end if;
  v_fi := 0;
  for v_r in select e.id from public.hunt_session_events e
              where e.session_id = p_session and e.id > v_ev0 and e.type = 'death' order by e.id loop
    v_el := coalesce(v_dx->v_fi, '{}'::jsonb);
    update public.hunt_session_events
       set data = data || jsonb_build_object('xp_lost', v_el, 'xp', (select coalesce(sum((x.value #>> '{}')::bigint), 0) from jsonb_each(v_el) x),
                                             'level_from', v_lfrom, 'level_to', v_lto)
     where id = v_r.id;
    v_fi := v_fi + 1;
  end loop;

  -- (7) AN AUTOMATIC END RESUMES WHAT THE CHARACTER WAS DOING (after the walk home), by the job's kind.
  --     BENCH-RESUME (2027-04-24-bench-resume.sql): the step is hr_hunt_resume, whole, so a new kind of job never restates this body.
  perform public.hr_hunt_resume(p_user, p_slot, p_session, v_h->>'ended', v_ev0);
  -- THE ANALYZER TALLY (display) and THE HERO'S UNIT (null once it has left).
  -- LIVE-EVENTS: the tally's one update also keeps the event's part (bounded above), analyzer or not.
  -- MEMBER-WRITE-ONCE: the store bill (v_cost > 0) rides this one write; each column keeps its own condition.
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): the proved carry rides this one write too (and runs it when only the carry moved).
  if (p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object') or p_hunt ? 'xp_event' or v_cost > 0 or v_carry is distinct from v_c0 then
    update public.hunt_session_tally t
       set bought = case when v_cost > 0 then public.hr_jsonb_add(t.bought, (select coalesce(jsonb_object_agg(i.key, (i.value->>'qty')::bigint), '{}'::jsonb)
                                                                                from jsonb_each(v_items) i)) else t.bought end,
           supply_gold = t.supply_gold + v_cost,
           carry = v_carry,  -- CHARGE-SHEAF (1097-charge-sheaf.sql)
           xp_event = t.xp_event + coalesce((p_hunt->>'xp_event')::bigint, 0),
           dealt = case when p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object' or p_hunt ? 'xp_event'
                        then public.hr_hunt_tally_add(t.dealt, coalesce(p_analyzer->'dealt', '{}'::jsonb)) else t.dealt end,
           taken = case when p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object' or p_hunt ? 'xp_event'
                        then public.hr_hunt_tally_add(t.taken, coalesce(p_analyzer->'taken', '{}'::jsonb)) else t.taken end,
           healed = case when p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object' or p_hunt ? 'xp_event'
                         then public.hr_hunt_tally_add(t.healed, coalesce(p_analyzer->'healed', '{}'::jsonb)) else t.healed end,
           -- HUNT-REPORT (1053-hunt-report.sql): the report's counters and each own stack this window ran dry (its slot_dry rows,
           -- the server's own instants), folded in this same write: the lowest health, counts added, the bar and gear as last played
           report = public.hr_hunt_report_add(t.report,
             coalesce(case when jsonb_typeof(p_analyzer->'report') = 'object' then p_analyzer->'report' end, '{}'::jsonb)
             || coalesce((select jsonb_build_object('dry', jsonb_object_agg(x.item, x.at))
                            from (select e.data->>'item' as item, min(floor(extract(epoch from e.at) * 1000))::bigint as at
                                    from public.hunt_session_events e
                                   where e.session_id = p_session and e.id > v_ev0 and e.type = 'slot_dry' and e.data->>'item' ~ '^[a-z0-9_]{1,64}$'
                                   group by 1) x
                          having count(*) > 0), '{}'::jsonb)),
           fight = case when p_analyzer ? 'fight' then jsonb_build_object('boss_pm', p_analyzer->'fight'->'boss_pm',
             'fired', public.hr_jsonb_add(coalesce(t.fight->'fired', '{}'::jsonb), coalesce(p_analyzer->'fight'->'fired', '{}'::jsonb))) else t.fight end
     where t.session_id = p_session;
  end if;
  -- MEMBER-WRITE-ONCE: written only when it moves (the session half already took this row's version forward).
  update public.hunt_sessions set unit_id = case when ended_at is null then v_unit_id end
   where id = p_session and unit_id is distinct from (case when ended_at is null then v_unit_id end);
  -- The debited (blessed) loss of the death travels back with the answer.
  return coalesce(v_h, '{}'::jsonb) || case when v_nd > 0 then jsonb_build_object('death_xp', v_dx) else '{}'::jsonb end
    -- THE BILL hr_hunt_apply_instance pays (and strips before any answer leaves it).
    || case when v_cost > 0 then jsonb_build_object('_purse', jsonb_build_object('cost', v_cost, 'units', v_units,
                                   'items', v_items, 'floor', v_floor)) else '{}'::jsonb end;
end $function$;
revoke all on function public.hr_hunt_apply_member(uuid, uuid, integer, uuid, uuid, jsonb, jsonb, jsonb) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back by a sentinel ──────────────────────────────────────────────
-- (a) THE SHAPE, VERIFIED: each body is its post pin; it holds its GEAR-CUTS test exactly once, and with that test swapped back for the old
--     one it is the pre-image byte for byte (so no other line moved); no client role, service_role or engine role executes any of the three;
--     hr_item_cuts is read and written by no client role; hygiene STRICT
-- (b) A CALLED WIN (hr_boss_call_pays, Chief Coppercap called): a family his table names once (a base with two cuts) lands its base alone,
--     or one cut alone; the base and a cut together, or two cuts, are over the family's count ('item:<base>'); an id his table never names
--     is refused (the settle's own bound, through the real commit, and the mutant that drops the family sum: tests/gear-cuts-db.mjs)
-- (c) A KEYED HALL'S PRIZE (hr_boss_prize_take, Lord Krell): with no claim, a cut of his piece is taken off the window like the piece, and
--     an item he does not drop stays; with a claim, his piece and its cut together are two units of the one roll and refused value_over
-- (d) zero leak
do $chk$
declare
  c_u   constant uuid := '000000d7-0000-4000-a000-000000124901';
  v_f text; v_r text; v_src text; v_n int; v jsonb; v_t text; v_base text; v_c1 text; v_c2 text; v_kill jsonb; v_hunt text; v_boss text;
begin
  -- (a)
  for v_f, v_t, v_r in select * from (values
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', 'am', 'cdcc3e1bc33085b1e4a0ecbfafb7361c'),
    ('public.hr_boss_call_pays(jsonb,text)', 'cp', '3be155ec21a6e96ab64ed61994504de1'),
    ('public.hr_boss_prize_take(uuid,integer,uuid,uuid,text,jsonb)', 'pt', '4629c58499426696e677efc637065497')) x loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(v_f));
    if md5(v_src) is distinct from v_r then
      raise exception 'gear-cuts-family §4(a): % is not this file''s image (md5 %, want %)', v_f, md5(v_src), v_r; end if;
  end loop;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)'::regprocedure);
  v_n := (length(v_src) - length(replace(v_src, $n$  -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): a plain piece's row lands as its base OR one of its cuts (hr_item_cuts), one unit a
  -- row a kill, and the kill bounds name the base alone: every positive unit of a family (the base and each cut, summed) is held to the
  -- kills x the BASE id's per-kill count, so a forged window cannot land a row's count once per cut.
  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select g.fam into v_vb_item from (
      select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty
        from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
       where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       group by 1) g
     where g.qty > v_kills * coalesce((
             select max(coalesce((b.drops->>g.fam)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     order by 1
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', (select sum((e.value #>> '{}')::numeric) from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
                 where coalesce(c.base_id, e.key) = v_vb_item and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0),
        'kills', v_kills)); end if;
  end if;
$n$, ''))) / length($n$  -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): a plain piece's row lands as its base OR one of its cuts (hr_item_cuts), one unit a
  -- row a kill, and the kill bounds name the base alone: every positive unit of a family (the base and each cut, summed) is held to the
  -- kills x the BASE id's per-kill count, so a forged window cannot land a row's count once per cut.
  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select g.fam into v_vb_item from (
      select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty
        from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
       where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       group by 1) g
     where g.qty > v_kills * coalesce((
             select max(coalesce((b.drops->>g.fam)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     order by 1
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', (select sum((e.value #>> '{}')::numeric) from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
                 where coalesce(c.base_id, e.key) = v_vb_item and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0),
        'kills', v_kills)); end if;
  end if;
$n$);
  if v_n <> 1 or md5(replace(v_src, $n$  -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): a plain piece's row lands as its base OR one of its cuts (hr_item_cuts), one unit a
  -- row a kill, and the kill bounds name the base alone: every positive unit of a family (the base and each cut, summed) is held to the
  -- kills x the BASE id's per-kill count, so a forged window cannot land a row's count once per cut.
  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select g.fam into v_vb_item from (
      select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty
        from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
       where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       group by 1) g
     where g.qty > v_kills * coalesce((
             select max(coalesce((b.drops->>g.fam)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     order by 1
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', (select sum((e.value #>> '{}')::numeric) from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
                 where coalesce(c.base_id, e.key) = v_vb_item and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0),
        'kills', v_kills)); end if;
  end if;
$n$, $o$  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select e.key into v_vb_item from jsonb_each(p_delta->'items') e
     where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       and (e.value #>> '{}')::numeric > v_kills * coalesce((
             select max(coalesce((b.drops->>e.key)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', p_delta->'items'->v_vb_item, 'kills', v_kills)); end if;
  end if;
$o$)) <> '02d5643275169698d4da788ec631c493' then
    raise exception 'VERIFY: hr_hunt_apply_member moved outside its item bound (the test found % times; swapped back md5 %)', v_n,
      md5(replace(v_src, $n$  -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): a plain piece's row lands as its base OR one of its cuts (hr_item_cuts), one unit a
  -- row a kill, and the kill bounds name the base alone: every positive unit of a family (the base and each cut, summed) is held to the
  -- kills x the BASE id's per-kill count, so a forged window cannot land a row's count once per cut.
  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select g.fam into v_vb_item from (
      select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty
        from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
       where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       group by 1) g
     where g.qty > v_kills * coalesce((
             select max(coalesce((b.drops->>g.fam)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     order by 1
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', (select sum((e.value #>> '{}')::numeric) from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
                 where coalesce(c.base_id, e.key) = v_vb_item and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0),
        'kills', v_kills)); end if;
  end if;
$n$, $o$  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select e.key into v_vb_item from jsonb_each(p_delta->'items') e
     where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       and (e.value #>> '{}')::numeric > v_kills * coalesce((
             select max(coalesce((b.drops->>e.key)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', p_delta->'items'->v_vb_item, 'kills', v_kills)); end if;
  end if;
$o$)); end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_boss_call_pays(jsonb,text)'::regprocedure);
  v_n := (length(v_src) - length(replace(v_src, $n$    select e.key into v_k from jsonb_each(v_items) e
     where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^[0-9]{1,6}$' or (e.value #>> '{}')::int < 1
     order by 1 limit 1;
    -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his table names a plain piece's BASE id, and a win lands it or one of its cuts
    -- (hr_item_cuts): every unit of a family, the base and each cut summed, is at most the base's count.
    if v_k is null then
      select g.fam into v_k from (
        select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::int) as qty
          from jsonb_each(v_items) e left join public.hr_item_cuts c on c.cut_id = e.key
         group by 1) g
       where g.qty > coalesce((v_drops->>g.fam)::int, 0)
       order by 1 limit 1;
    end if;
$n$, ''))) / length($n$    select e.key into v_k from jsonb_each(v_items) e
     where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^[0-9]{1,6}$' or (e.value #>> '{}')::int < 1
     order by 1 limit 1;
    -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his table names a plain piece's BASE id, and a win lands it or one of its cuts
    -- (hr_item_cuts): every unit of a family, the base and each cut summed, is at most the base's count.
    if v_k is null then
      select g.fam into v_k from (
        select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::int) as qty
          from jsonb_each(v_items) e left join public.hr_item_cuts c on c.cut_id = e.key
         group by 1) g
       where g.qty > coalesce((v_drops->>g.fam)::int, 0)
       order by 1 limit 1;
    end if;
$n$);
  if v_n <> 1 or md5(replace(v_src, $n$    select e.key into v_k from jsonb_each(v_items) e
     where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^[0-9]{1,6}$' or (e.value #>> '{}')::int < 1
     order by 1 limit 1;
    -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his table names a plain piece's BASE id, and a win lands it or one of its cuts
    -- (hr_item_cuts): every unit of a family, the base and each cut summed, is at most the base's count.
    if v_k is null then
      select g.fam into v_k from (
        select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::int) as qty
          from jsonb_each(v_items) e left join public.hr_item_cuts c on c.cut_id = e.key
         group by 1) g
       where g.qty > coalesce((v_drops->>g.fam)::int, 0)
       order by 1 limit 1;
    end if;
$n$, $o$    select e.key into v_k from jsonb_each(v_items) e
     where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^[0-9]{1,6}$' or (e.value #>> '{}')::int < 1
        or (e.value #>> '{}')::int > coalesce((v_drops->>e.key)::int, 0)
     order by 1 limit 1;
$o$)) <> 'fa3d78dda71f304ae85fa8809f3a3f38' then
    raise exception 'VERIFY: hr_boss_call_pays moved outside its item test (found % times)', v_n; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_boss_prize_take(uuid,integer,uuid,uuid,text,jsonb)'::regprocedure);
  v_n := (length(v_src) - length(replace(v_src, $n$   -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his rows name a plain piece's BASE id; a cut of it (hr_item_cuts) is that row's too
   where v_rows ? coalesce((select c.base_id from public.hr_item_cuts c where c.cut_id = e.key), e.key)
     and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0;
$n$, ''))) / length($n$   -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his rows name a plain piece's BASE id; a cut of it (hr_item_cuts) is that row's too
   where v_rows ? coalesce((select c.base_id from public.hr_item_cuts c where c.cut_id = e.key), e.key)
     and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0;
$n$);
  if v_n <> 1 or md5(replace(v_src, $n$   -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): his rows name a plain piece's BASE id; a cut of it (hr_item_cuts) is that row's too
   where v_rows ? coalesce((select c.base_id from public.hr_item_cuts c where c.cut_id = e.key), e.key)
     and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0;
$n$, $o$   where v_rows ? e.key and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0;
$o$)) <> '84bd5768060e07ecf1a4051d25ab5b2f' then
    raise exception 'VERIFY: hr_boss_prize_take moved outside its prize-row test (found % times)', v_n; end if;
  foreach v_f in array array['public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', 'public.hr_boss_call_pays(jsonb,text)',
                             'public.hr_boss_prize_take(uuid,integer,uuid,uuid,text,jsonb)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_f, 'execute') then
        raise exception 'gear-cuts-family §4(a): % is executable by %', v_f, v_r; end if;
    end loop;
    if exists (select 1 from pg_proc p, aclexplode(p.proacl) a where p.oid = to_regprocedure(v_f) and a.grantee = 0) then
      raise exception 'gear-cuts-family §4(a): PUBLIC can execute %', v_f; end if;
  end loop;
  foreach v_r in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_r, 'public.hr_item_cuts', 'select,insert,update,delete,truncate,references,trigger') then
      raise exception 'gear-cuts-family §4(a): % holds a privilege on hr_item_cuts', v_r; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  -- (b) a family on Chief Coppercap's called table: a base his kill bound names once, with two cuts
  v_kill := '{"kind":"stat","key":"ev:kill_monster:chief_coppercap_called","period":"","add":1}'::jsonb;
  select c.base_id, min(c.cut_id), max(c.cut_id) into v_base, v_c1, v_c2
    from public.hr_hunt_kill_bounds b, jsonb_each(b.drops) d join public.hr_item_cuts c on c.base_id = d.key
   where b.monster_id = 'chief_coppercap_called' and d.value = '1'::jsonb
   group by c.base_id having count(*) = 2 order by c.base_id limit 1;
  if v_base is null then raise exception 'gear-cuts-family §4(b)-harness: the called Chief''s table names no base with two cuts'; end if;
  foreach v_t in array array[v_base, v_c1, v_c2] loop
    v_r := public.hr_boss_call_pays(jsonb_build_object('hp', 1, 'items', jsonb_build_object(v_t, 1), 'progress', jsonb_build_array(v_kill)), 'chief_coppercap_called');
    if v_r is not null then raise exception 'gear-cuts-family §4(b): a win landing one % (its family''s one unit) was refused %', v_t, v_r; end if;
  end loop;
  v_r := public.hr_boss_call_pays(jsonb_build_object('hp', 1, 'items', jsonb_build_object(v_base, 1, v_c1, 1), 'progress', jsonb_build_array(v_kill)), 'chief_coppercap_called');
  if v_r is distinct from 'item:' || v_base then
    raise exception 'gear-cuts-family §4(b): % and % in one win (two units of one family) answered %', v_base, v_c1, v_r; end if;
  v_r := public.hr_boss_call_pays(jsonb_build_object('hp', 1, 'items', jsonb_build_object(v_c1, 1, v_c2, 1), 'progress', jsonb_build_array(v_kill)), 'chief_coppercap_called');
  if v_r is distinct from 'item:' || v_base then
    raise exception 'gear-cuts-family §4(b): % and % in one win answered %', v_c1, v_c2, v_r; end if;
  v_r := public.hr_boss_call_pays(jsonb_build_object('hp', 1, 'items', jsonb_build_object('rat_tail', 1), 'progress', jsonb_build_array(v_kill)), 'chief_coppercap_called');
  if v_r is distinct from 'item:rat_tail' then raise exception 'gear-cuts-family §4(b): an id his table never names answered %', v_r; end if;

  -- (c) Lord Krell's prize rows, every probe row rolled back
  select h.hunt_id, h.monster_id into v_hunt, v_boss from public.hr_boss_halls h where h.monster_id = 'lord_krell';
  select c.base_id, min(c.cut_id) into v_base, v_c1
    from public.hr_hunt_kill_bounds b, jsonb_each(b.drops) d join public.hr_item_cuts c on c.base_id = d.key
   where b.monster_id = v_boss group by c.base_id order by c.base_id limit 1;
  if v_hunt is null or v_base is null then raise exception 'gear-cuts-family §4(c)-harness: no keyed hall boss drops a piece with cuts'; end if;
  begin
    -- a real hero for the claim's day row (player_boss_loot_day names a character), made by the real verb
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'gear-cuts-family §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'gear-cuts-family §4(c)-harness: the hero was refused: %', v; end if;
    v := public.hr_boss_prize_take(c_u, 0, gen_random_uuid(), gen_random_uuid(), v_hunt,
           jsonb_build_object('items', jsonb_build_object(v_c1, 1, 'gear_cuts_probe_other', 2)));
    if v->'items' is distinct from '{"gear_cuts_probe_other": 2}'::jsonb then
      raise exception 'gear-cuts-family §4(c): with no claim, a window carrying % (his piece''s cut) kept %', v_c1, v->'items'; end if;
    begin
      perform public.hr_boss_prize_take(c_u, 0, gen_random_uuid(), gen_random_uuid(), v_hunt,
                jsonb_build_object('items', jsonb_build_object(v_base, 1, v_c1, 1),
                                   'journal', jsonb_build_object('meta', jsonb_build_object('prize', true, 'km', jsonb_build_object(v_boss, 1)))));
      raise exception 'gear-cuts-family §4(c): a claimed roll landing % and % (two units of one roll) was not refused', v_base, v_c1;
    exception when sqlstate 'HR000' then
      get stacked diagnostics v_t = message_text;
      if v_t <> 'value_over' then raise exception 'gear-cuts-family §4(c): the two-unit roll was refused %, want value_over', v_t; end if;
    end;
    raise exception using errcode = 'HRS99', message = 'gear-cuts-family §4 ok';
  exception when sqlstate 'HRS99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  -- (d)
  if exists (select 1 from public.player_ledger where user_id = c_u) or exists (select 1 from public.player_boss_loot_day where user_id = c_u)
     or exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from auth.users where id = c_u) then
    raise exception 'gear-cuts-family §4(d): LEAKED a probe row'; end if;
  raise notice 'gear-cuts-family: the settle''s item bound, a called win''s items and a keyed hall''s prize rows read a base and its cuts as one family (verified byte for byte against the live images); zero leak.';
end $chk$;
