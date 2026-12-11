-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1205-full-bag-stays-home.sql — A HERO WHOSE BAG HAS NO FREE SPACE STARTS NO HUNT, AT EVERY DOOR
--   (lane/ff-round3, systems-engineer, 2026-12-11; fast-forward playtest round 3, pass G, P2).
--
-- STATUS: supabase/migration-notes/1205-full-bag-stays-home.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base, and after 1204 (a catalogue, no body here).
--   Needs 2026-12-05-hunt-setup-per-ground.sql (hr_hunt_enter_check) and 2027-04-16-combat-training.sql's TRAINING splice (§0 refuses
--   without either). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none (no engine file reads a door's refusal). CLIENT: none needed: `bag_full` is worded by src/data/refusal-words.js ("Bag full"),
--   a party Start's `not_ready` names the seat (src/shell/go-ask.js, hunts.js), the party view's seat reads `ready_why: 'bag_full'`.
--
-- ── THE BUG (pass G, shots 22b, 23b) ───────────────────────────────────────────────────────────────────────────────────────────────
-- Gil's bag stood at 100 of 100 kinds. Hask's Ford, the leader's Enter: prep said "Gil: bag 100 of 100 · Press again to go", Enter anyway,
-- and Gil walked in, took damage and went home bag_full 39 s later (1094: the first new kind finds no space and ends that hero). Gil kept
-- the seat, so the party's next Enter asked again and marched him in again, every time: a hero who cannot pick anything up was sent to
-- fight for nothing, and home, over and over.
--
-- ── THE RULE ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- A hero whose bag has no free space (its kinds, counted as hr_apply's fuse counts them, at or over player_state.bank_cap) starts no hunt:
-- every door asks hr_hunt_enter_check (hr_hunt_enter_for's callers: Enter, Hunt again, Carry on, a member's Join; the party view's seat
-- readiness; hr_hunt_party_start through hr_party_seat_ready), so each refuses `bag_full` { used, cap }. A party's Start is held back by
-- that seat and names it, as by any seat that is here and cannot go (PARTY_SPEC §1.5, 1127): nobody marches in to come home in seconds.
-- One kind sold, stored or used frees it. A bag one space short still goes (the prep's near-full line warns), and a training session
-- (it picks nothing up) opens as before, the TRAINING splice's own test.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- §1 hr_hunt_enter_check SPLICED ONCE (marker FULL-BAG-STAYS-HOME), right before its STAMINA check: the refusal above. No signature,
--    grant, table, column or verb moves. REFUSAL CODES: `bag_full` is new to this predicate (the farm's and the market's own code).
--
-- ── CONCURRENCY AND IDEMPOTENCY ─────────────────────────────────────────────────────────────────────────────────────────────────
-- A read inside the predicate its callers already run under the hero's lock (hr_hunt_enter_for) or as a display (the view): no new lock,
-- no write. A second apply finds the marker and changes nothing (§1's guard); §4 rolls back its probe.
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────────────────────────────────────────────────────────
-- Narrower: the door only REFUSES more. No value, price, grant or client input is read (the count and the cap are the server's rows).
--
-- ── COST AT 100x PLAYERS ────────────────────────────────────────────────────────────────────────────────────────────────────────
-- One count over the hero's bag rows (a primary-key prefix, at most its cap) a door check, beside the player_state row the check already
-- read. Off the settle path.
--
-- REVERSIBILITY: replace(pg_get_functiondef(hr_hunt_enter_check), the FULL-BAG-STAYS-HOME lines, '') and execute. No player state moves.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ───────────────────────────────────────────────────────────────────────────────────────────────────────────
do $pre$
declare v_def text;
begin
  if to_regprocedure('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)') is null then
    raise exception '1205-full-bag-stays-home: needs hr_hunt_enter_check (2026-12-05-hunt-setup-per-ground.sql)'; end if;
  v_def := replace(pg_get_functiondef('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure), chr(13), '');
  if strpos(v_def, 'TRAINING (2027-04-16') = 0 then
    raise exception '1205-full-bag-stays-home: needs the TRAINING splice of hr_hunt_enter_check (2027-04-16-combat-training.sql)'; end if;
end $pre$;

-- ── §1 THE DOOR SAYS SO (hr_hunt_enter_check, ONE splice; a second apply finds the post image) ─────────────────────────────────
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure), chr(13), '');
  if strpos(v_def, 'FULL-BAG-STAYS-HOME (1205') = 0 then
    v_old := $a$  -- STAMINA: an empty pool cannot start a hunt.$a$;
    v_new := $a$  -- FULL-BAG-STAYS-HOME (1205-full-bag-stays-home.sql): a bag with no free space (its kinds as hr_apply's fuse counts them, at or
  -- over bank_cap) picks nothing up, so its hero starts no hunt: one predicate for every door, and a party's Start names the seat. A
  -- training session (it picks nothing up) opens as the STAMINA rule's TRAINING clause opens it.
  if (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot) >= v_st.bank_cap
     and not (v_ground and current_setting('hr.training', true) is not distinct from p_hunt
              and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then
    return jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_st.bank_cap,
      'used', (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot)); end if;
  -- STAMINA: an empty pool cannot start a hunt.$a$;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_hunt_enter_check: FULL-BAG-STAYS-HOME anchor matched % times (need 1): the body moved', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────────────────────────────────────────────────────────
do $$
declare
  v_def  text;
  v_u    uuid := '00000000-0000-4000-8000-0000000a1205';
  v      jsonb;
  v_cap  int;
  v_have int;
begin
  -- (a) the splice is in, once, before the stamina rule, and the function is still nobody's to call
  v_def := replace(pg_get_functiondef('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure), chr(13), '');
  if (length(v_def) - length(replace(v_def, 'FULL-BAG-STAYS-HOME (1205', ''))) / length('FULL-BAG-STAYS-HOME (1205') <> 1
     or strpos(v_def, '''error'', ''bag_full''') = 0
     or strpos(v_def, '''error'', ''bag_full''') > strpos(v_def, '''error'', ''no_stamina''') then
    raise exception 'VERIFY(a): hr_hunt_enter_check does not refuse a full bag once, before the stamina rule'; end if;
  if has_function_privilege('authenticated', 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)', 'execute') then
    raise exception 'VERIFY(a): hr_hunt_enter_check is client-executable'; end if;

  -- (b) THE PROBE: a hero at its cap is refused bag_full with the server's numbers; one kind out, the bag check passes
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'full-bag-stays-home §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b)-harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u and slot = 0;
    update public.hr_hunt_config set enabled = true where id;   -- the probe's own door open (rolled back with it)
    select bank_cap into v_cap from public.player_state where user_id = v_u and slot = 0;
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select v_u, 0, i.item_id, 1 from public.hr_items i
       where not exists (select 1 from public.player_inventory pi where pi.user_id = v_u and pi.slot = 0 and pi.item_id = i.item_id)
       order by i.item_id
       limit greatest(0, v_cap - (select count(*) from public.player_inventory where user_id = v_u and slot = 0));
    select count(*) into v_have from public.player_inventory where user_id = v_u and slot = 0;
    if v_have <> v_cap then raise exception 'VERIFY(b)-harness: the probe bag holds % kinds, not its cap %', v_have, v_cap; end if;
    v := public.hr_hunt_enter_check(v_u, 0, null, '[]'::jsonb, 0, null, true);
    if v is null or v->>'error' is distinct from 'bag_full' or (v->>'cap')::int <> v_cap or (v->>'used')::int <> v_cap then
      raise exception 'VERIFY(b): a hero at its bag cap (%) is not refused bag_full at the door: %', v_cap, v; end if;
    delete from public.player_inventory where user_id = v_u and slot = 0
      and item_id = (select item_id from public.player_inventory where user_id = v_u and slot = 0 order by item_id limit 1);
    v := public.hr_hunt_enter_check(v_u, 0, null, '[]'::jsonb, 0, null, true);
    if v is not null and v->>'error' = 'bag_full' then
      raise exception 'VERIFY(b): a bag one space short of its cap is refused bag_full: %', v; end if;

    raise exception using errcode = 'HRF85', message = 'full-bag-stays-home §4 complete - rolling back';
  exception when sqlstate 'HRF85' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.player_inventory where user_id = v_u) then
    raise exception 'VERIFY(b): §4 LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'full-bag-stays-home: a hero at its bag cap is refused bag_full at every hunt door, one space short it goes; all green';
end $$;
