-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1136-imbue-live.sql — IMBUEMENTS ON: the server switch `imbuements` is lit (lane/imbue-live, systems-engineer,
--   2026-12-05; docs/design/redesign/21-flame-temper-imbue-loot.md sections 3, 7.3, 10, 11 and 11.6; .claude/coordination/HANDOFFS.md
--   2026-12-05 lane/arm-dark-features item 1 and item 5).
--
-- STATUS: supabase/migration-notes/1136-imbue-live.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base (1135-open-signups.sql). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT LIGHTS ──────────────────────────────────────────────────────────────
-- One row: hr_flags `imbuements`. NO BODY MOVES. Lit, these built and cleared pieces answer (Security part C, S-32 and N-8; the class guard
--   tests/lever-horizon-sweep.mjs):
--   hr_imbue_apply (1078)        an imbuement from the bag, then the account's Storage, onto the hero's slot at its band's fee, in town only
--   hr_imbues_view (1078)        the envelope's `imbues` section: worn, fees, wearable (null while dark)
--   hr_worn_imbues_of (1077)     the worn set each hunt plays, viewed or closed (hr_hunt_instance_read's member `worn_imbues`)
--   hr_flame_temper_settle (1078) the timer: a settled window's hunted ms off each worn imbuement whose slot wears a piece
-- The client half ships in the same merge: the Imbue press on a worn slot's line (src/shell/windows/inventory/imbue-line.js) through
--   src/session/imbue-intents.js, the cards' {pct} at the hero's own band curve (src/shell/imbue-words.js). Artificing's jobs already
--   make the `imbue_<id>` goods (1063's trade catalogue, trade_jobs lit by 1079-one-town-work-cut.sql).
-- THE DESIGNER'S READS before lighting (21 11.6.4 "What is left", run by this lane as the designer's stand-in): each imbuement's I1 on its
--   best cell on 36 seeds and Mana Leech's coin bar, tools/balance-program/redesign/imbue/run.sh (the i1 steps) and sum.mjs.
--
-- LIT BY THE FIRST APPLY ONLY: the switch row's note carries this file's name once it lit it, so a retry finds the note and leaves the
--   switch as it finds it (on, or off by an operator's hand: the kill switch is `update public.hr_flags set enabled = false where key =
--   'imbuements'`, and every reader above answers dark again at once, hero_worn_imbue rows keeping their hours).
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Lit, a settle window runs the timer's one statement a member (1078's CTE over at most three hero_worn_imbue rows) and the read hands
--   hr_worn_imbues_of's list; hr_state_of carries one small section. Measured by tests/per-player-cost.mjs on this lane.
-- EDGE: none. The engine already reads hr_worn_imbues_of (1077) and plays the worn set (src/core/imbue.js); nothing in the bundle moves.
-- REVERSIBLE: the kill switch above. No row is written but the switch's.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: the bodies this switch lights are the ones Security cleared, and every imbuement can be made and held ──────
do $pre$
declare v_md5 text; v_bad text;
begin
  if not exists (select 1 from public.hr_flags where key = 'imbuements') then raise exception 'imbue-live §0: the imbuements switch row is missing'; end if;
  -- the verb, the section and the timer at 1078-imbue-fee-timer.sql's post pins (S-32: the fee at the band, the timer only while worn)
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_imbue_apply(integer,text,text,bigint,uuid)'::regprocedure;
  if v_md5 is distinct from 'eaad476573de78d192782db8cfa4b673' then
    raise exception 'imbue-live §0: hr_imbue_apply is not 1078-imbue-fee-timer.sql''s body (md5 %): another file moved it; re-read it before lighting', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_imbues_view(uuid,integer)'::regprocedure;
  if v_md5 is distinct from '80a77256884ee6bb6aaf7481a671413f' then
    raise exception 'imbue-live §0: hr_imbues_view is not 1078''s body (md5 %)', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_flame_temper_settle()'::regprocedure;
  if v_md5 is distinct from 'ad575f90c84d0b52fa78c8311b455729' then
    raise exception 'imbue-live §0: the imbuement timer is not 1078''s body (md5 %)', v_md5; end if;
  if to_regprocedure('public.hr_worn_imbues_of(uuid,integer)') is null then raise exception 'imbue-live §0: hr_worn_imbues_of is missing (1077)'; end if;
  -- lit, an imbuement with no item answers imbue_owed, and one no job makes can never be held: every row is an item a job's face
  select string_agg(r.imbue_id, ', ' order by r.imbue_id) into v_bad from public.hr_imbue_rules r
   where not exists (select 1 from public.hr_items i where i.item_id = r.item_id)
      or not exists (select 1 from public.hr_trade_recipes t where t.face = r.item_id);
  if v_bad is not null then raise exception 'imbue-live §0: % is no item, or no job makes it', v_bad; end if;
  if (select count(*) from public.hr_imbue_rules) < 3 then raise exception 'imbue-live §0: fewer than three imbuements, a hero could not fill its three slots'; end if;
  -- the first apply: the row's note does not name this file yet (a retry's does: §1 leaves the switch as it finds it)
  perform set_config('hr.f1136_first', (coalesce((select note from public.hr_flags where key = 'imbuements'), '') not like '%1136-imbue-live%')::text, true);
end $pre$;

-- ── §1 THE SWITCH, lit by the first apply only ──────────────────────────────────
update public.hr_flags
   set enabled = true, note = 'lit by 1136-imbue-live.sql (lane/imbue-live): the Imbue press on a worn slot, the section, the worn set in the hunt, the timer', updated_at = now()
 where key = 'imbuements' and current_setting('hr.f1136_first', true) = 'true';

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE SWITCH: lit on the first apply; the row names this file.
-- (b) THE GATED READERS: a Level 60 probe with a Bronze sword gets the section in hr_state_of: nothing worn, Brute Edge at its band's fee
--     (hr_imbue_fee), wearable at Level 60 and not at Level 30 (band 70, wearAhead 10).
-- (c) THE PRESS, BOTH SOURCES: an apply from the bag answers ok with the envelope, the Edge on the weapon slot for the plain life, the fee
--     burned and journalled once; a second from the account's Storage (the bag empty) replaces it, journalling the hours it lost.
-- (d) THE HUNT IT CHANGES: in a hunt the worn set is what hr_worn_imbues_of and the instance read hand the fight; an apply mid-hunt is
--     hunt_open and moves nothing; a settled 60 s window takes 60 s off the Edge (the timer reads settled_to only, so the viewed and the
--     closed door charge the same: 1078's argument, played by tests/worn-imbues-db.mjs WI-2 and tests/imbue-apply.mjs on the lit chain).
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000000a1136';
  v jsonb; v_fee bigint; v_life bigint; v_ground text; v_sid uuid; v_left bigint;
begin
  -- (a)
  if current_setting('hr.f1136_first', true) = 'true' then
    if not coalesce((select enabled from public.hr_flags where key = 'imbuements'), false) then raise exception 'imbue-live §4(a): imbuements is not lit'; end if;
    if (select note from public.hr_flags where key = 'imbuements') not like '%1136-imbue-live%' then raise exception 'imbue-live §4(a): the switch row does not name this file'; end if;
  end if;
  v_fee := (select public.hr_imbue_fee(band) from public.hr_imbue_rules where imbue_id = 'brute_edge');
  v_life := public.hr_imbue_life_ms('plain');
  if v_fee is null or v_fee <= 0 or v_life is null or v_life <= 0 then raise exception 'imbue-live §4 harness: Brute Edge has fee % and life %', v_fee, v_life; end if;
  select g.hunt_id into v_ground from public.hr_danger_grounds g join public.hr_hunt_grounds h on h.hunt_id = g.hunt_id
   where h.ends_at_level is null order by g.hunt_id limit 1;
  if v_ground is null then raise exception 'imbue-live §4 harness: no ground on the Danger scale to enter'; end if;
  begin
    update public.hr_flags set enabled = true where key = 'imbuements';   -- a retry with the switch off by hand still proves the lit path
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Imbue') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'imbue-live §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'imbue-live §4 harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(30) where user_id = c_u and slot = 0;
    insert into public.account_wallet as a (user_id, gold) values (c_u, 100000000) on conflict (user_id) do update set gold = excluded.gold;
    delete from public.player_equipment where user_id = c_u and slot = 0 and equip_slot in ('weapon', 'body', 'helmet');
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (c_u, 0, 'weapon', 'bronze_sword');
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, 'imbue_brute_edge', 1)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'imbue_brute_edge', 1)
      on conflict (user_id, item_id) do update set qty = excluded.qty;

    -- (b) the section the client reads, in the envelope, under the band (Level 30) and in it (Level 60)
    v := public.hr_state_of(c_u, 0)->'imbues';
    if v is null or jsonb_typeof(v) <> 'object' or v->'worn' <> '{}'::jsonb or (v->'fees'->>'brute_edge')::bigint is distinct from v_fee
       or (v->'wearable'->>'brute_edge')::boolean is distinct from false then
      raise exception 'imbue-live §4(b): at Level 30 the envelope''s section is %', v; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = c_u and slot = 0;
    v := public.hr_state_of(c_u, 0)->'imbues';
    if (v->'wearable'->>'brute_edge')::boolean is distinct from true or (v->'fees'->>'brute_edge')::bigint is distinct from v_fee then
      raise exception 'imbue-live §4(b): at Level 60 the envelope''s section is %', v; end if;

    -- (c) from the bag, then from Storage
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_imbue_apply(0, 'weapon', 'brute_edge', v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'envelope'->'imbues'->'worn'->'weapon'->>'imbue' is distinct from 'brute_edge'
       or (v->'envelope'->'imbues'->'worn'->'weapon'->>'ms_left')::bigint is distinct from v_life
       or (select gold from public.account_wallet where user_id = c_u) <> 100000000 - v_fee
       or exists (select 1 from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'imbue_brute_edge')
       or (select qty from public.account_bank where user_id = c_u and item_id = 'imbue_brute_edge') is distinct from 1
       or (select count(*) from public.player_ledger where user_id = c_u and intent = 'imbue_apply:brute_edge:' || v_fee) <> 1 then
      raise exception 'imbue-live §4(c): the apply from the bag answered %', v - 'envelope'; end if;
    update public.hero_worn_imbue set ms_left = 3600000 where user_id = c_u and slot = 0 and equip_slot = 'weapon';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_imbue_apply(0, 'weapon', 'brute_edge', v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.account_bank where user_id = c_u and item_id = 'imbue_brute_edge')
       or (select ms_left from public.hero_worn_imbue where user_id = c_u and slot = 0 and equip_slot = 'weapon') is distinct from v_life
       or (select gold from public.account_wallet where user_id = c_u) <> 100000000 - 2 * v_fee
       or (select (meta->'replaced'->>'ms_lost')::bigint from public.player_ledger where user_id = c_u and intent = 'imbue_apply:brute_edge:' || v_fee
            order by id desc limit 1) is distinct from 3600000 then
      raise exception 'imbue-live §4(c): the apply from Storage answered %, or its journal does not name the hours replaced', v - 'envelope'; end if;

    -- (d) the hunt: the worn set read for the fight, in town only, the timer
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, v_ground, '[]'::jsonb, 0, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'imbue-live §4 harness: entering % answered %', v_ground, v; end if;
    select h.id into v_sid from public.hunt_sessions h where h.user_id = c_u and h.slot = 0 and h.ended_at is null;
    if public.hr_worn_imbues_of(c_u, 0) is distinct from jsonb_build_array(jsonb_build_object('id', 'brute_edge', 'band', 70, 'msLeft', v_life)) then
      raise exception 'imbue-live §4(d): the fight is handed %', public.hr_worn_imbues_of(c_u, 0); end if;
    v := public.hr_hunt_instance_read(c_u, 0);
    if not exists (select 1 from jsonb_array_elements(coalesce(v->'members', '[]'::jsonb)) m where m->'worn_imbues' = public.hr_worn_imbues_of(c_u, 0)) then
      raise exception 'imbue-live §4(d): the instance read hands no member the worn set (%)', left(v::text, 300); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, 'imbue_brute_edge', 1);
    v := public.hr_imbue_apply(0, 'weapon', 'brute_edge', v_fee, gen_random_uuid());
    if coalesce(v->>'error', '') <> 'hunt_open' or (select gold from public.account_wallet where user_id = c_u) <> 100000000 - 2 * v_fee
       or (select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'imbue_brute_edge') is distinct from 1 then
      raise exception 'imbue-live §4(d): an apply mid-hunt answered % or moved something', v; end if;
    update public.hunt_sessions set settled_to = settled_to + interval '60 seconds' where id = v_sid;
    v_left := (select ms_left from public.hero_worn_imbue where user_id = c_u and slot = 0 and equip_slot = 'weapon');
    if v_left is distinct from v_life - 60000 then raise exception 'imbue-live §4(d): after a 60 s window the Edge has % ms, want %', v_left, v_life - 60000; end if;
    perform public.hr_hunt_close(v_sid, 'left', now(), true);

    raise exception using errcode = 'HR136', message = 'imbue-live §4 complete - rolling back';
  exception when sqlstate 'HR136' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.hero_worn_imbue where user_id = c_u)
     or exists (select 1 from public.account_bank where user_id = c_u) then
    raise exception 'imbue-live §4: LEAKED a probe row'; end if;
  if current_setting('hr.f1136_first', true) = 'true' and not coalesce((select enabled from public.hr_flags where key = 'imbuements'), false) then
    raise exception 'imbue-live §4: the probe''s rollback took the switch with it'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'imbue-live: imbuements lit; the section in the envelope, an apply from the bag and from Storage at the band''s fee, the worn set in the hunt, hunt_open mid-hunt, the timer; all green';
end $chk$;
