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
-- §1 hr_hunt_enter_check RESTATED WHOLE (marker FULL-BAG-STAYS-HOME), the refusal above right before its STAMINA check. No signature,
--    grant, table, column or verb moves. REFUSAL CODES: `bag_full` is new to this predicate (the farm's and the market's own code).
--    Restated, never spliced (tests/patch-chain-guard.mjs PATCH-1, lane/set-reds-1211e): its chain was 2 anchored patches deep since
--    2026-12-05-hunt-setup-per-ground.sql (2027-04-16-combat-training.sql's TRAINING, 1080-job-busy-truth.sql's JOB-BUSY-TRUTH), so
--    the body a third splice left would exist in no file. The body below is that chain end plus the FULL-BAG lines, byte for byte the
--    image the splice made (prosrc md5 83173422, pinned in §0), so nothing that reads it moves.
--
-- ── CONCURRENCY AND IDEMPOTENCY ─────────────────────────────────────────────────────────────────────────────────────────────────
-- A read inside the predicate its callers already run under the hero's lock (hr_hunt_enter_for) or as a display (the view): no new lock,
-- no write. A second apply finds its own image (§0's pin) and restates it unchanged; §4 rolls back its probe.
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────────────────────────────────────────────────────────
-- Narrower: the door only REFUSES more. No value, price, grant or client input is read (the count and the cap are the server's rows).
--
-- ── COST AT 100x PLAYERS ────────────────────────────────────────────────────────────────────────────────────────────────────────
-- One count over the hero's bag rows (a primary-key prefix, at most its cap) a door check, beside the player_state row the check already
-- read. Off the settle path.
--
-- REVERSIBILITY: restate hr_hunt_enter_check as §1's body without the FULL-BAG-STAYS-HOME lines (the chain end §0 pins, efc147a0).
--   No player state moves.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ───────────────────────────────────────────────────────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the chain end this file was written against (2026-12-05-hunt-setup-per-ground.sql with
-- 2027-04-16-combat-training.sql's TRAINING and 1080-job-busy-truth.sql's JOB-BUSY-TRUTH, applied; 1198 to 1204 do not touch it), or
-- its own image (a second apply).
do $pre$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)') is null then
    raise exception '1205-full-bag-stays-home: needs hr_hunt_enter_check (2026-12-05-hunt-setup-per-ground.sql)'; end if;
  if to_regclass('public.hr_training_grounds') is null or to_regprocedure('public.hr_hunt_admit(uuid,integer,text)') is null then
    raise exception '1205-full-bag-stays-home: a table or helper this body reads is missing'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc
   where oid = 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure;
  if v_md5 not in ('efc147a0522437f5096d57be9c066a9b', '831734228f2fef485d99e011e0299270') then
    raise exception 'PIN: hr_hunt_enter_check is md5 %, neither the chain end this file was written against (efc147a0) nor its own (83173422). Re-derive this file.',
      v_md5; end if;
end $pre$;

-- ── §1 THE DOOR SAYS SO (hr_hunt_enter_check, RESTATED WHOLE: the chain end plus the FULL-BAG-STAYS-HOME refusal) ─────────────
create or replace function public.hr_hunt_enter_check(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer,
                                                      p_any_ground boolean default false)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): every refusal hr_hunt_enter_for answers, in its order.
  -- null = this character may enter p_hunt now with this bag, set and hours. hr_hunt_enter_for asks it under its
  -- locks; the party view's seat readiness asks it without (p_any_ground: with no ground chosen yet, the ground's own
  -- checks, unknown_hunt / no_ground / party_hunt_mismatch / the admission gate, are left to Start).
  v_lines int := public.hr_hunt_limit('bag_lines');
  v_line  jsonb; v_item text; v_items text[] := '{}'; v_have bigint;
  v_ground boolean := not (coalesce(p_any_ground, false) and p_hunt is null);
  v_party uuid; v_ph text; v_sid uuid; v_shunt text;
  v_st    public.player_state%rowtype;
  v_r     jsonb;
begin
  if p_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not coalesce((select enabled from public.hr_hunt_config where id), false) then
    return jsonb_build_object('ok', false, 'error', 'hunts_paused'); end if;
  if v_ground then
    if p_hunt is null or not exists (select 1 from public.hr_hunt_travel where hunt_id = p_hunt) then
      return jsonb_build_object('ok', false, 'error', 'unknown_hunt'); end if;
    -- A HUNT IS FOUGHT ON A GROUND: no ground, no world, no hunt (spec §1.1).
    if not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
      return jsonb_build_object('ok', false, 'error', 'no_ground'); end if;
  end if;
  if p_preset is null or p_preset < 0 or p_preset >= public.hr_hunt_limit('presets') then
    return jsonb_build_object('ok', false, 'error', 'bad_preset'); end if;
  if p_hours is not null and (p_hours < public.hr_hunt_limit('hours_min') or p_hours > public.hr_hunt_limit('hours_max')) then
    return jsonb_build_object('ok', false, 'error', 'bad_hours'); end if;
  -- THE BAG, shape.
  if p_bag is null then p_bag := '[]'::jsonb; end if;
  if jsonb_typeof(p_bag) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'bad_bag'); end if;
  if jsonb_array_length(p_bag) > v_lines then
    return jsonb_build_object('ok', false, 'error', 'too_many_lines', 'max', v_lines); end if;
  for v_line in select value from jsonb_array_elements(p_bag) loop
    if jsonb_typeof(v_line) <> 'object' or exists (select 1 from jsonb_object_keys(v_line) k where k not in ('item', 'qty', 'essential'))
       or jsonb_typeof(v_line->'item') is distinct from 'string' or jsonb_typeof(v_line->'qty') is distinct from 'number'
       or (v_line ? 'essential' and jsonb_typeof(v_line->'essential') <> 'boolean') then
      return jsonb_build_object('ok', false, 'error', 'bad_bag'); end if;
    v_item := v_line->>'item';
    if not exists (select 1 from public.hr_hunt_supplies where item_id = v_item) then
      return jsonb_build_object('ok', false, 'error', 'unknown_supply', 'item', left(v_item, 64)); end if;
    if v_item = any (v_items) then
      return jsonb_build_object('ok', false, 'error', 'duplicate_line', 'item', v_item); end if;
    v_items := v_items || v_item;
    if (v_line->>'qty') !~ '^[0-9]{1,7}$' or (v_line->>'qty')::bigint < 1 or (v_line->>'qty')::bigint > 100000 then
      return jsonb_build_object('ok', false, 'error', 'bad_qty', 'item', v_item); end if;
  end loop;
  -- A PARTY MEMBER ENTERS ITS PARTY'S GROUND (a ground-less party matches no hunt).
  v_party := public.hr_hunt_party_of(p_uid, p_slot);
  if v_ground and v_party is not null then
    select p.hunt_id into v_ph from public.hunt_parties p where p.id = v_party;
    if v_ph is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'party_hunt_mismatch', 'hunt', v_ph); end if;
  end if;
  select * into v_st from public.player_state where user_id = p_uid and slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  select h.id, h.hunt_id into v_sid, v_shunt from public.hunt_sessions h
   where h.user_id = p_uid and h.slot = p_slot and h.ended_at is null;
  if v_sid is not null then
    return jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_sid, 'hunt', v_shunt); end if;
  -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): a hero working a trade job does nothing else (1073's hr_trade_job_busy raises HRJ01 when its
  -- pointer leaves idle). The door says so first, by name, so the party view's seat reads not ready and no start reaches the raise.
  if exists (select 1 from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null) then
    return jsonb_build_object('ok', false, 'error', 'trade_job_open', 'job',
      (select jsonb_build_object('recipe', j.recipe, 'name', (select r.name from public.hr_trade_recipes r where r.recipe = j.recipe))
         from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null limit 1)); end if;
  -- A TOWN ACTIVITY YIELDS TO THE HUNT (gathering, an artisan run, training); anything else running refuses.
  if v_st.active_kind not in ('gather', 'artisan', 'training') and v_st.active_kind <> 'idle' then
    return jsonb_build_object('ok', false, 'error', 'activity_running', 'active_kind', v_st.active_kind); end if;
  if p_preset <> 0 and not exists (select 1 from public.player_action_sets a where a.user_id = p_uid and a.slot = p_slot and a.preset = p_preset) then
    return jsonb_build_object('ok', false, 'error', 'unknown_preset'); end if;
  if v_ground then
    v_r := public.hr_hunt_admit(p_uid, p_slot, p_hunt);
    if v_r is not null then return v_r; end if;
  end if;
  -- FULL-BAG-STAYS-HOME (1205-full-bag-stays-home.sql): a bag with no free space (its kinds as hr_apply's fuse counts them, at or
  -- over bank_cap) picks nothing up, so its hero starts no hunt: one predicate for every door, and a party's Start names the seat. A
  -- training session (it picks nothing up) opens as the STAMINA rule's TRAINING clause opens it.
  if (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot) >= v_st.bank_cap
     and not (v_ground and current_setting('hr.training', true) is not distinct from p_hunt
              and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then
    return jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_st.bank_cap,
      'used', (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot)); end if;
  -- STAMINA: an empty pool cannot start a hunt. TRAINING (2027-04-16-combat-training.sql): a training session spends none, so the
  -- start its one door runs (hr_training_start names the ground in hr.training for its own transaction) opens on an empty pool.
  if coalesce(public.hr_stamina_of(p_uid, p_slot, now()), 0) <= 0
     and not (v_ground and current_setting('hr.training', true) is not distinct from p_hunt
              and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then
    return jsonb_build_object('ok', false, 'error', 'no_stamina'); end if;
  for v_line in select value from jsonb_array_elements(p_bag) loop
    select qty into v_have from public.player_inventory
     where user_id = p_uid and slot = p_slot and item_id = v_line->>'item';
    if coalesce(v_have, 0) < (v_line->>'qty')::bigint then
      return jsonb_build_object('ok', false, 'error', 'insufficient_item',
        'item', v_line->>'item', 'have', coalesce(v_have, 0), 'need', (v_line->>'qty')::bigint); end if;
  end loop;
  return null;
end $fn$;

-- the grants 2026-12-05-hunt-setup-per-ground.sql gave it, said again (a restatement keeps them; nobody's to call)
revoke execute on function public.hr_hunt_enter_check(uuid, int, text, jsonb, int, int, boolean) from public;
revoke execute on function public.hr_hunt_enter_check(uuid, int, text, jsonb, int, int, boolean) from anon, authenticated, service_role, hr_engine, hr_tick;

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
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc
       where oid = 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure) <> '831734228f2fef485d99e011e0299270' then
    raise exception 'VERIFY(a): hr_hunt_enter_check is not the image §0 pins as this file''s own (83173422)'; end if;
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
