-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1107-start-packs-the-bag.sql — EVERY START PACKS WHAT THE HERO'S OWN ENTER PACKS: the company's One Start ("Hunt
--   again, all four", the return card's Carry on) and the alert's Hunt again carry every hunt supply each hero's bag holds, as Enter,
--   Enter with party and every other server door already do (lane/party-carry, backend-architect, 2026-12-02; QA local world).
--
-- STATUS: supabase/migration-notes/1107-start-packs-the-bag.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1051-company-start.sql (hr_carry_on) and 1106-party-pending-start.sql
--   (hr_hunt_restart), and after every file on its base. It restates hr_carry_on (1051's image, JOB-BUSY-TRUTH amended in place) and
--   hr_hunt_restart (1106's image) whole. Applied as ONE transaction; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG (QA, local world, the replayed chain) ────────────────────────────
-- Recruit three own heroes, seat Pell and Mab in town, press the end card's "Hunt again, all four": Pell and Mab carry nothing ("Cooked
-- Shrimp: None in this hunt, 150 in backpack"); Mab, a ranger with 49 Bronze Arrows in her bag, has "no Bronze Arrows left" and deals
-- nothing all hunt. The same heroes' own Enter carries the bag. ROOT CAUSE: two start doors pack a different bag from every other one.
-- Enter sends hunt-list.js packFor (every hunt supply the bag holds, the whole stack); hr_hunt_party_start, hr_party_pending_walk,
-- hr_boss_call, hr_boss_hall_enter, hr_run_start and hr_training_start pack its server image hr_hunt_saved_bag (2026-11-02-shop-no-
-- supplies.sql). hr_carry_on (1024, 1051) and hr_hunt_restart (2026-10-27, 1106) instead pack THE LAST HUNT'S LINES, each at most what
-- is held, and hr_carry_on only when that hunt was on the same ground. So a recruit that never hunted carries nothing, a hero whose last
-- hunt was elsewhere or carried nothing carries nothing (and every later press repeats it: the empty hunt becomes the last hunt), and a
-- hero holding more than it last loaded carries only the old count. The end card's own Hunt again already says the rule this file
-- makes the server's (summary-model.js againWithBag: "what the bag holds NOW, never the old hunt's loaded counts").
--
-- ── THE CONTRACT (one rule: every door packs what the hero's own Enter packs) ──
--   hr_carry_on (RESTATED WHOLE): step (7) packs hr_hunt_saved_bag(hero) after step (6)'s Storage lines are in the bag (Storage first,
--     unchanged: each line of the last hunt topped up to its loaded count). Nothing else moves: the plan, the refusals, the locks, the
--     per-hero subtransaction, the receipt and the envelopes are 1051's.
--   hr_hunt_restart (RESTATED WHOLE): packs hr_hunt_saved_bag(hero) instead of that session's lines. The ground, Setup, hours, pending
--     seats (1106) and refusals are unchanged.
--   A line's `essential` mark is the catalogue's (hr_hunt_enter_for's default), as on Enter: no door lets a player set it otherwise.
-- REFUSAL CODES NEW: none. The bag is judged by the unchanged hr_hunt_enter_for under its own row locks (stock, lines, shape).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged. hr_carry_on reads the bag after its hero locks and Storage draw (the hero's lock is held); hr_hunt_restart reads it before
--   hr_hunt_enter_for's locks, as it read the old lines, and the door judges every line again under the bag's row locks (a line another
--   write spent meanwhile is refused insufficient_item, never packed). Keys, receipts and replays are the verbs' own.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None new. No verb, argument, grant, table or column. The bag is built on the server from the verified caller's own rows; no client value
--   reaches it. A start can now move MORE of a hero's own stock into its own hunt bag (all of it, as its Enter already can); hunt supplies
--   come back on the hunt's end (hr_hunt_close) and every pack is journalled as before (hr_hunt_ledger_pair 'hunt_pack'). No gold, XP or
--   item crosses a hero or an account.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Off the settle path. One indexed read of the hero's bag (player_inventory joined to hr_hunt_supplies, at most bag_lines rows) replaces
--   the read of the last session's hunt_bag. Rows written per start: one hunt_bag row and one ledger pair a line packed, as before; a hero
--   now packs the lines it holds instead of fewer. At 100x players: nothing stored that a start did not store already.
--
-- BROWSER: none (the client already packs packFor on its own doors; it renders each press's envelopes).
-- GUARDS: tests/carry-on.mjs CO-CARRY (both paths: the browser closed, the server's doors; the hunt viewed, the real client's end card and
--   the alert's Hunt again; the oracle is src/shell/hunt-list.js packFor, Enter's own pack).
-- REVERSIBLE: restate hr_carry_on from 1051-company-start.sql (md5 b410f84c6d55ca04f988168ed46a8f6d) and hr_hunt_restart from
--   1106-party-pending-start.sql (md5 b9ce633c7fa2e30aaf66f2a77f4363e8): §0's pre pins. No table or row to undo.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each restated body is the image this file was written against (the replayed chain on set/v0.2.144) or this file's own (a second apply):
-- md5 of prosrc with carriage returns removed. hr_hunt_saved_bag is the pack this file relies on (2026-11-02-shop-no-supplies.sql: every
-- hunt supply held, the whole stack), pinned so a change to it is a change seen here.
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)') is null
     or to_regprocedure('public.hr_carry_on_plan_of(uuid,integer[])') is null
     or to_regprocedure('public.hr_party_pending_take(uuid,integer,text)') is null then
    raise exception 'PRECONDITION: a door or helper this file calls is missing (apply 1051-company-start.sql and 1106-party-pending-start.sql first)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_saved_bag(uuid,integer)');
  if v_md5 is distinct from '1d681f1febeb9ab00cf94f6f11d84189' then
    raise exception 'PIN: hr_hunt_saved_bag prosrc md5 is %, expected 2026-11-02-shop-no-supplies.sql''s 1d681f1f. Re-cut this file.', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_carry_on(integer[],bigint,uuid)');
  if v_md5 is null or v_md5 not in ('b410f84c6d55ca04f988168ed46a8f6d', '71be1f772e29b2b1ef8fc0df01ffcce7') then
    raise exception 'PIN: hr_carry_on prosrc md5 is %, expected 1051-company-start.sql''s b410f84c or this file''s. Re-cut this file.', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_restart(integer,uuid,uuid)');
  if v_md5 is null or v_md5 not in ('b9ce633c7fa2e30aaf66f2a77f4363e8', '9aea3d5eae4f58d28effc2c2e7a16f8f') then
    raise exception 'PIN: hr_hunt_restart prosrc md5 is %, expected 1106-party-pending-start.sql''s b9ce633c or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 THE COMPANY'S ONE START PACKS THE BAG ─────────────────────────────────
create or replace function public.hr_carry_on(p_slots int[], p_gold bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- COMPANY-START (1051-company-start.sql): 1024's press, plus the pending seats and the leader under the locks, the ground's Setup and
-- Tamsin's task taken on entry. The wear went on before it (hr_company_wear_apply, the server's own pick).
-- START-PACKS-THE-BAG (1107-start-packs-the-bag.sql): (7) packs what the hero's own Enter packs (hr_hunt_saved_bag), Storage's lines in.
declare
  c_verb  constant text := 'carry_on';
  v_uid   uuid := auth.uid();
  v_r     jsonb;
  v_plan  jsonb;
  v_h     jsonb;
  v_x     jsonb;
  v_slot  int;
  v_id    uuid;
  v_cap   int;
  v_moved boolean;
  v_bag   jsonb;
  v_loot  jsonb;
  v_paid  jsonb;
  v_took  jsonb;
  v_task  text;
  v_seat  text;
  v_l     record;
  v_seats jsonb := '{}'::jsonb;
  v_out   jsonb := '[]'::jsonb;
  v_went  int := 0;
  v_slots int[];
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not public.hr_carry_on_scope_ok(p_slots) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_gold is null or p_gold < 0 or p_gold > 1000000000 then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE LOCKS: every party a free hero of the press sits in or is planned into, then every free hero of the press (no open session: the
  -- ones that may go, be seated or be re-led; slot order), then the account's Storage (hr_bank_move's key). A hunting hero is not taken
  -- (1024's rule: the settle's own locks stay its). The doors below take the same rows again (held), the purse and play locks after them.
  select array_agg(ps.slot order by ps.slot) into v_slots from public.player_state ps
   where ps.user_id = v_uid and (p_slots is null or ps.slot = any (p_slots))
     and not exists (select 1 from public.hunt_sessions x where x.user_id = v_uid and x.slot = ps.slot and x.ended_at is null);
  for v_id in select distinct p from (
      select public.hr_hunt_party_of(v_uid, s) p from unnest(coalesce(v_slots, '{}'::int[])) s
      union select public.hr_hunt_party_of(v_uid, hp.party_with) from public.hero_plans hp
             where hp.user_id = v_uid and hp.party_with is not null and hp.slot = any (coalesce(v_slots, '{}'::int[]))) q
    where p is not null order by 1 loop
    perform 1 from public.hunt_parties where id = v_id for update;
  end loop;
  foreach v_slot in array coalesce(v_slots, '{}'::int[]) loop
    perform public.hr_hunt_lock(v_uid, v_slot);
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- ...the key again under them: a press racing this one on its key has committed by now.
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;

  -- (0) THE COMPANY'S SHAPE UNDER THE LOCKS: the pending seats, then each own party in town led by its pin or its front hero.
  foreach v_slot in array coalesce(v_slots, '{}'::int[]) loop
    v_seat := public.hr_company_seat_pending(v_uid, v_slot);
    if v_seat is not null then v_seats := v_seats || jsonb_build_object(v_slot::text, v_seat); end if;
  end loop;
  for v_id in select distinct public.hr_hunt_party_of(v_uid, s) from unnest(coalesce(v_slots, '{}'::int[])) s loop
    continue when v_id is null or not public.hr_party_is_own(v_id, v_uid)
               or exists (select 1 from public.hunt_sessions h where h.instance_id = v_id and h.ended_at is null);
    select * into v_l from public.hr_party_lead_of(v_id);
    update public.hunt_parties set leader_user = v_l.user_id, leader_slot = v_l.slot
     where id = v_id and (leader_user, leader_slot) is distinct from (v_l.user_id, v_l.slot);
    -- A PARTY WITH NO GROUND YET takes its leader's (its plan's or its last hunt's), else the first member's that has one.
    update public.hunt_parties set hunt_id = coalesce(public.hr_hero_ground_of(v_l.user_id, v_l.slot),
        (select g from (select public.hr_hero_ground_of(m.user_id, m.slot) g, m.slot from public.hunt_party_members m where m.party_id = v_id) x
          where g is not null order by x.slot limit 1))
     where id = v_id and hunt_id is null;
  end loop;

  -- THE PLAN UNDER THE LOCKS, and the gold the player was shown for it.
  v_plan := public.hr_carry_on_plan_of(v_uid, p_slots);
  if (v_plan->>'gold')::bigint is distinct from p_gold then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'quote_changed', 'plan', v_plan)); end if;
  if coalesce((v_plan->>'go')::int, 0) = 0 then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'nothing_to_carry_on', 'plan', v_plan)); end if;

  for v_h in select h from jsonb_array_elements(v_plan->'heroes') h order by (h->>'slot')::int loop
    if v_h->>'state' is distinct from 'go' then v_out := v_out || jsonb_build_array(v_h); continue; end if;
    v_slot := (v_h->>'slot')::int;
    v_loot := null; v_paid := null; v_took := '[]'::jsonb; v_task := null;
    begin
      -- (1) LOOT BY PLAN: the hero's own Dispatch, best effort.
      if coalesce((v_h->>'loot')::boolean, false) then
        v_x := public.hr_loot_dispatch(v_slot, md5(p_idem::text || ':carry_on:loot:' || v_slot)::uuid);
        if coalesce(v_x->>'ok', '') = 'true' then
          v_loot := jsonb_build_object('sold', coalesce((v_x->'sold'->>'gold')::bigint, 0), 'stored', coalesce((v_x->'stored'->>'stacks')::int, 0));
        end if;
      end if;
      -- (2) TAMSIN: what is done and due is paid, a Repeat task taken again.
      v_x := public.hr_tally_claim(v_uid, v_slot, null);
      if jsonb_array_length(coalesce(v_x->'paid', '[]'::jsonb)) > 0 then v_paid := v_x->'paid'; end if;
      -- (3) BLESSINGS, tier by tier at the planned price.
      for v_x in select e from jsonb_array_elements(coalesce(v_h->'bless', '[]'::jsonb)) e order by (e->>'tier')::int loop
        v_r := public.hr_blessing_buy(v_slot, (v_x->>'tier')::int, (v_x->>'price')::bigint,
                                      md5(p_idem::text || ':carry_on:bless:' || v_slot || ':' || (v_x->>'tier'))::uuid);
        if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = coalesce(v_r->>'error', 'refused'); end if;
      end loop;
      -- (4) THE GROUND'S SETUP: the player's own Use (switch, then its gear), when the ground points at another Setup than the one in use.
      if (v_h->>'preset')::int <> public.hr_hunt_active_set(v_uid, v_slot)
         and exists (select 1 from public.player_hunt_presets p where p.user_id = v_uid and p.slot = v_slot and p.preset = (v_h->>'preset')::int) then
        v_r := public.hr_hunt_preset_apply(v_slot, (v_h->>'preset')::int, md5(p_idem::text || ':carry_on:setup:' || v_slot)::uuid);
        if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = 'setup_' || coalesce(v_r->>'error', 'refused'); end if;
      end if;
      -- (6) STORAGE FIRST, line by line; a line the bag has no room for is skipped (the store tops it up in the hunt).
      select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot;
      v_moved := false;
      for v_x in select e from jsonb_array_elements(coalesce(v_h->'storage', '[]'::jsonb)) e loop
        if public.hr_bank_move_stack(v_uid, v_slot, v_x->>'item', (v_x->>'qty')::bigint, 'withdraw', v_cap) is null then
          v_moved := true; v_took := v_took || jsonb_build_array(v_x);
        end if;
      end loop;
      if v_moved then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot; end if;
      -- (7) HUNT through the door every start uses, with what the hero's own Enter packs (START-PACKS-THE-BAG): every hunt supply the
      --     bag holds now, Storage's lines included, the whole stack; never only the last hunt's lines (a recruit carried nothing).
      v_bag := public.hr_hunt_saved_bag(v_uid, v_slot);
      v_r := public.hr_hunt_enter_for(v_uid, v_slot, v_h->>'hunt', v_bag, (v_h->>'preset')::int, (v_h->>'hours')::int);
      if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = coalesce(v_r->>'error', 'refused'); end if;
      -- (8) TAMSIN'S TASK TAKEN ON ENTRY (GR-78), best effort.
      v_task := public.hr_tally_take_on_entry(v_uid, v_slot, v_h->>'hunt');
      v_went := v_went + 1;
      v_out := v_out || jsonb_build_array(jsonb_strip_nulls(v_h || jsonb_build_object('state', 'went', 'went_session', v_r->'session_id',
                 'storage', v_took, 'loot_done', v_loot, 'tally_paid', v_paid, 'task', v_task, 'seat', v_seats->(v_slot::text))));
    -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): HRJ01 is 1073's hr_trade_job_busy (a hero holding a trade job left idle); its message is the
    -- code, trade_job_open, so that hero is refused by name and the press goes on for the rest (the door's predicate refuses it first).
    exception when sqlstate 'HRC70' or sqlstate 'HRJ01' then
      v_out := v_out || jsonb_build_array(jsonb_strip_nulls((v_h - 'storage' - 'short') || jsonb_build_object('state', 'no', 'why', sqlerrm)));
    end;
  end loop;

  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, coalesce((select min((h->>'slot')::int) from jsonb_array_elements(v_out) h), 0), c_verb, v_r, now())
    on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every hero the press touched, as it left them, keyed by slot; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', coalesce((select jsonb_object_agg(h->>'slot', public.hr_state_of(v_uid, (h->>'slot')::int))
    from jsonb_array_elements(v_out) h where h->>'state' in ('went', 'no')), '{}'::jsonb));
end $fn$;
revoke execute on function public.hr_carry_on(int[], bigint, uuid) from public, anon, service_role;
grant  execute on function public.hr_carry_on(int[], bigint, uuid) to authenticated;

-- ── §2 "HUNT AGAIN" (THE ALERT'S AND THE RETURN WINDOW'S RESTART) PACKS THE BAG ─────────────────
create or replace function public.hr_hunt_restart(p_slot integer, p_session uuid, p_idem uuid)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  -- CORE-BODIES (2026-10-27-core-bodies.sql): no falls limit.
  -- PARTY-PENDING-START (1106-party-pending-start.sql): this restart is the next start of a hero planned beside another, and of a hero
  -- in no party that others are planned beside (hr_party_pending_take / _walk); a refused restart writes nothing.
  -- START-PACKS-THE-BAG (1107-start-packs-the-bag.sql): the bag is what the hero's own Enter packs, never that session's lines.
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_s public.hunt_sessions%rowtype; v_bag jsonb; v_take jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_session is null then return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_session')); end if;
  v_verb := 'hunt_restart:' || p_session;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_restart', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if public.hr_hunt_party_of(v_uid, p_slot) is not null then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'party_hunt')); end if;
  select * into v_s from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot order by h.entered_at desc, h.id limit 1;
  if v_s.id is distinct from p_session or v_s.ended_at is null then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'not_latest')); end if;
  -- WHAT THE HERO'S OWN ENTER PACKS (START-PACKS-THE-BAG): every hunt supply the bag holds now, the whole stack; the ground, Setup and
  -- hours stay that session's.
  v_bag := public.hr_hunt_saved_bag(v_uid, p_slot);
  begin
    v_take := public.hr_party_pending_take(v_uid, p_slot, v_s.hunt_id);
    v_r := public.hr_hunt_enter_for(v_uid, p_slot, v_s.hunt_id, v_bag, v_s.preset, v_s.hours_limit);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      if coalesce((v_take->>'moved')::boolean, false) then raise exception using errcode = 'HRQ02', message = 'restart_refused'; end if;
      return public.hr_note_rejection('hunt_restart', p_slot, v_r);
    end if;
  exception when sqlstate 'HRQ02' then
    return public.hr_note_rejection('hunt_restart', p_slot, v_r);
  end;
  v_r := jsonb_build_object('ok', true, 'session', v_r->'session', 'version', v_r->'version')
      || public.hr_party_pending_walk(v_uid, p_slot, v_s.hunt_id, v_take);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

revoke execute on function public.hr_hunt_restart(integer, uuid, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_restart(integer, uuid, uuid) to authenticated;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────
-- (a) the shape: both bodies are this file's; a signed-in client asks the verbs, nobody else; hygiene STRICT is green
-- (b) THE CLASS: every start door packs what the hero's own Enter packs: each function that opens a hunt through hr_hunt_enter_for packs
--     hr_hunt_saved_bag, except hr_hunt_enter, whose bag is the client's packFor (judged by the door)
-- (c) ★ THE QA REPRO: Wren and Dorn hunted (Dorn on an empty bag, as the bug sent him), Bryn and Tess are recruits that never hunted,
--     Tess with a ranger's arrows; Wren seats the three in town; ONE press for the four (the end card's "Hunt again, all four"): each
--     hunt bag is every hunt supply its hero held, whole, and no bag keeps any
-- (d) ★ Hunt again (hr_hunt_restart) of a hunt that carried fewer than the bag holds now packs the bag now
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001107a1';
  k   constant text := '000000d7-0000-4000-b000-0000';
  v jsonb; v_hunt text; v_food text; v_ammo text; v_n int; v_s uuid; v_want jsonb; v_got jsonb; v_f text;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_carry_on(integer[],bigint,uuid)'::regprocedure)
     <> '71be1f772e29b2b1ef8fc0df01ffcce7' then raise exception 'start-packs-the-bag §3(a): hr_carry_on is not this file''s'; end if;
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_restart(integer,uuid,uuid)'::regprocedure)
     <> '9aea3d5eae4f58d28effc2c2e7a16f8f' then raise exception 'start-packs-the-bag §3(a): hr_hunt_restart is not this file''s'; end if;
  foreach v_f in array array['public.hr_carry_on(integer[],bigint,uuid)', 'public.hr_hunt_restart(integer,uuid,uuid)'] loop
    if has_function_privilege('anon', v_f, 'execute') or has_function_privilege('service_role', v_f, 'execute')
       or not has_function_privilege('authenticated', v_f, 'execute') then
      raise exception 'start-packs-the-bag §3(a): the grants of % are wrong', v_f; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  -- (b)
  select string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text) into v_f
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname not in ('hr_hunt_enter', 'hr_hunt_enter_for')
     and p.prosrc like '%hr_hunt_enter_for(%' and p.prosrc not like '%hr_hunt_saved_bag(%';
  if v_f is not null then raise exception 'start-packs-the-bag §3(b): % opens a hunt with a bag its own Enter would not pack', v_f; end if;

  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    select s.item_id into v_food from public.hr_hunt_supplies s where s.kind = 'heal' and s.essential order by s.item_id limit 1;
    select s.item_id into v_ammo from public.hr_hunt_supplies s where s.kind = 'ammo' order by s.item_id limit 1;
    if v_hunt is null or v_food is null or v_ammo is null then
      raise exception 'start-packs-the-bag §3-harness: ground %, food %, ammo %', v_hunt, v_food, v_ammo; end if;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'start-packs-the-bag §3 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    for v_n in 0..3 loop   -- every slot is a starter (1036-four-starter-slots.sql)
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'start-packs-the-bag §3-harness: hero % refused: %', v_n, v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.player_inventory where user_id = c_a;
    insert into public.player_inventory (user_id, slot, item_id, qty) values
      (c_a, 0, v_food, 18), (c_a, 1, v_food, 150), (c_a, 2, v_ammo, 49), (c_a, 2, v_food, 30), (c_a, 3, v_food, 12);

    -- (c) Wren (0) hunts on 10 of her 18 and Dorn (3) on an empty bag; both come home; Wren seats Bryn (1), Tess (2) and Dorn in town
    v := public.hr_hunt_enter(0, v_hunt, jsonb_build_array(jsonb_build_object('item', v_food, 'qty', 10)), 0, null, (k || '00000c01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'start-packs-the-bag §3(c)-harness: Wren''s enter: %', v; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(3, v_hunt, '[]'::jsonb, 0, null, (k || '00000c02')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'start-packs-the-bag §3(c)-harness: Dorn''s enter: %', v; end if;
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a;
    for v_n in 1..3 loop
      delete from public.hr_rate_counters where user_id = c_a;
      v := public.hr_hunt_party_invite_own(0, v_n, (k || '00000c1' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' or coalesce(v->>'pending', '') = 'true' then
        raise exception 'start-packs-the-bag §3(c)-harness: the invite of % answered %', v_n, v - 'party' - 'envelope'; end if;
    end loop;
    select jsonb_agg(jsonb_build_array(pi.slot, pi.item_id, pi.qty) order by pi.slot, pi.item_id) into v_want
      from public.player_inventory pi join public.hr_hunt_supplies s on s.item_id = pi.item_id where pi.user_id = c_a and pi.qty > 0;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_carry_on(array[0, 1, 2, 3], (public.hr_carry_on_plan_of(c_a, array[0, 1, 2, 3])->>'gold')::bigint, (k || '00000c20')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'went')::int <> 4 then
      raise exception 'start-packs-the-bag §3(c): the press answered %', v - 'envelopes'; end if;
    select jsonb_agg(jsonb_build_array(h.slot, b.item_id, b.qty_loaded) order by h.slot, b.item_id) into v_got
      from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id where h.user_id = c_a and h.ended_at is null;
    if v_got is distinct from v_want then
      raise exception 'start-packs-the-bag §3(c): the press packed %, the heroes held %', v_got, v_want; end if;
    if exists (select 1 from public.player_inventory pi join public.hr_hunt_supplies s on s.item_id = pi.item_id
                where pi.user_id = c_a and pi.qty > 0) then
      raise exception 'start-packs-the-bag §3(c): a bag kept a hunt supply its hero went without'; end if;

    -- (d) every hunt ends and the party goes; Bryn holds 200 of the food (her hunt took 150): her Hunt again packs the 200
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    for v_n in 0..3 loop
      if public.hr_hunt_party_of(c_a, v_n) is not null then perform public.hr_party_drop(public.hr_hunt_party_of(c_a, v_n), c_a, v_n); end if;
    end loop;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is not null;
    update public.player_inventory set qty = 200 where user_id = c_a and slot = 1 and item_id = v_food;
    v_s := (select id from public.hunt_sessions where user_id = c_a and slot = 1 order by entered_at desc, id limit 1);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_restart(1, v_s, (k || '00000d01')::uuid);
    if coalesce(v->>'ok', '') <> 'true'
       or (select b.qty_loaded from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
            where h.user_id = c_a and h.slot = 1 and h.ended_at is null and b.item_id = v_food) is distinct from 200 then
      raise exception 'start-packs-the-bag §3(d): Hunt again answered %, packed %', v - 'session',
        (select jsonb_agg(jsonb_build_array(b.item_id, b.qty_loaded)) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
          where h.user_id = c_a and h.slot = 1 and h.ended_at is null); end if;

    raise exception using errcode = 'HRQ09', message = 'start-packs-the-bag §3 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'start-packs-the-bag §3: LEAKED a probe row'; end if;
  raise notice 'start-packs-the-bag: every start packs what the hero''s own Enter packs; all green';
end $chk$;
