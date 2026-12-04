-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1130-hall-every-seat-here.sql — A KEYED HALL GOES WITH EVERY SEAT OR NONE: a party Start that would leave an away
--   seat in town is refused whole, and no Hall Key is taken (lane/set-reds-1204h, backend-architect, 2026-12-04; the set's red
--   tests/boss-hall-db.mjs HD-PARTY on next b189cf2f8f, run 47379026457).
--
-- STATUS: supabase/migration-notes/1130-hall-every-seat-here.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, 1127-party-start-leaves-away.sql among
--   them (the `left` it reads). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. CLIENT: none (the hall pane sends the one press; a not_ready refusal names its seats in intent-words.js's words, "Nobody went
--   in: Corwenna is away.", as before 1127).
--
-- ── THE BUG ──────────────────────────────────────────────────────────────────
-- 1127-party-start-leaves-away.sql taught hr_hunt_party_start to leave an AWAY seat seated in town and go with the seats that are here
-- (right for a ground: the seat Joins the running hunt by its own Enter). hr_boss_hall_enter opens a hall through that same Start, so a
-- leader's hall press with an away member now opened the room for the leader alone and spent the key (HD-PARTY: "a start the party can't
-- make answered ok, keys 0"). On the replayed chain end, Krell's Hold with a Level 1 leader and an away member: ok, entered 1, the key gone.
-- Worse, the key is read off ANY seat (2027-04-24-hall-key-any-seat.sql: the leader's own first, else the first seat's that holds one), so a
-- leader holding none would spend the AWAY member's own key on a fight that member never enters.
--
-- ── THE RULE (the hall rules: src/data/boss-halls.js, hr_client_rpc_baseline's note "a party's leader with every member") ─────────────
-- A hall is not a ground. Its room has ONE door, this verb, which only the leader presses (`hall_leader`), and an enter by itself is refused
-- `hall_only` (HD-DOOR): a seat left behind could never walk in after, so "Go without" has no meaning at a hall. A keyed hall's party open
-- takes every seat or none: an away seat refuses it `not_ready`, named, as the Start named it before 1127. Away seats MAY NOT be left
-- behind at a hall.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_boss_hall_enter(p_slot int, p_hall text, p_idem uuid) -> jsonb   RESTATED WHOLE (2027-04-24's body, md5 c0c0020c, PINNED in §0; plus
--   one check). Signature, grants, locks, key read, key spend, journal and every other answer unchanged. After the Start answers ok, a
--   non-empty `left` (1127) raises the verb's own rollback (HR879): every seat it entered goes back out, the Start's receipt under its
--   derived key with them, `hr.boss_hall` is closed, and the answer is { ok: false, error: 'not_ready', seats: [{ seat, name, error:
--   'away' }] }. Nothing is taken off any bag: the spend runs after this check.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged. The same locks in the same order (the party row, the caller's hall key, every seat's character in seat order, then the Start's
--   own); the check reads only the Start's answer, inside the same subtransaction. A refusal stores no receipt (as every refusal here), so a
--   resend of the press decides again: the seat still away answers the same, nothing spent; the seat back answers ok once, under its key.
--   The away judgement is hr_party_away's (a presence row read under no lock): a heartbeat landing during the press makes the seat here or
--   away for this press, and either answer is a whole one (all in, key spent; or nobody in, nothing spent).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Narrower. The Hall Key (an item, a money surface) is spent only when every seat walks in: a leader can no longer spend an away member's
--   key on a fight that member is not in (the 1127 x 2027-04-24 interaction), and never spends his own on a room his party could not fill.
--   No new verb, argument, grant, table, column or row.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Off the settle path: one jsonb read per hall press. A refused open rolls back what it entered (as any refused Start did before 1127).
--
-- GUARDS: tests/boss-hall-db.mjs HD-PARTY (an away member: nothing spent, nobody in; the leader's own key and the member's) and its
--   --mutate (the check cut); §4 below.
-- REVERSIBLE: restate hr_boss_hall_enter from 2027-04-24-hall-key-any-seat.sql (md5 c0c0020cdf30b06efad4e84ad8ae4cb8). Nothing else moved.
-- WIPE: nothing to keep (no table).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- The restated body is 2027-04-24-hall-key-any-seat.sql's image (the replayed chain on set/v0.2.144) or this file's own (a second apply):
-- md5 of prosrc, carriage returns removed. hr_hunt_party_start must be 1127's (the `left` this reads), or a later image that keeps it.
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_party_away(uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_boss_hall_key_of(uuid,uuid,integer,text)') is null
     or strpos(coalesce((select prosrc from pg_proc where oid = to_regprocedure('public.hr_hunt_party_start(integer,text,uuid)')), ''), '''left''') = 0 then
    raise exception 'PRECONDITION: hr_hunt_party_start answers no `left` (apply 1127-party-start-leaves-away.sql first) or a hall helper is missing'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_boss_hall_enter(integer,text,uuid)');
  if v_md5 is null or v_md5 not in ('c0c0020cdf30b06efad4e84ad8ae4cb8', '514b3def843070bed0a49829764646ed') then
    raise exception 'PIN: hr_boss_hall_enter prosrc md5 is %, expected 2027-04-24-hall-key-any-seat.sql''s c0c0020c or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 EVERY SEAT, OR NONE ───────────────────────────────────────────────────
create or replace function public.hr_boss_hall_enter(p_slot int, p_hall text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  -- HALL-EVERY-SEAT-HERE (1130-hall-every-seat-here.sql): a party's Start that would leave an away seat in town (1127) is refused whole here,
  -- before any key is spent: a keyed hall goes with every seat or none.
  c_verb constant text := 'boss_hall';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_h public.hr_boss_halls%rowtype; v_party uuid; v_p public.hunt_parties%rowtype;
  v_ver bigint; v_a jsonb; v_no jsonb; v_m record; v_key jsonb; v_ku uuid; v_ks int; v_out jsonb; v_meta jsonb; v_n int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_hall is null or p_hall !~ '^[a-z0-9_]{1,59}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hall_unknown')); end if;
  select * into v_h from public.hr_boss_halls where hall_id = p_hall;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hall_unknown')); end if;
  v_verb := 'boss_hall:' || p_hall;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE LOCKS: the party row (every party verb's first), then this hero's own hall key, which only this verb takes.
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then select * into v_p from public.hunt_parties p where p.id = v_party for update; end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:hall:' || v_uid::text || ':' || p_slot::text, 0));
  -- A SECOND PRESS OF ONE KEY that waited on those locks answers the first one's decision (2027-04-19-key-under-lock.sql): the read above ran
  -- before the first press committed.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if v_party is not null and not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hall_leader', 'hall', p_hall)); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- HALL-KEY-ANY-SEAT (2027-04-24-hall-key-any-seat.sql): EVERY SEAT THE START MAY ENTER, its character, in seat order (hr_hunt_party_start's
  -- own first loop: the same seats, the same order, re-taken there), so the key is read UNDER the lock of every seat that can hold it and walk
  -- in. A seat already hunting is left to the start, which refuses the whole open for it.
  if v_party is not null then
    for v_m in select m.user_id, m.slot from public.hunt_party_members m
                where m.party_id = v_party
                  and not exists (select 1 from public.hunt_sessions h
                                   where h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)
                order by m.seat loop
      perform public.hr_hunt_lock(v_m.user_id, v_m.slot);
    end loop;
  end if;
  -- THE KEY: the leader's own first, else the first seat's that holds one it has not locked (hr_boss_hall_key_of); alone, the hero's own.
  v_key := public.hr_boss_hall_key_of(v_party, v_uid, p_slot, v_h.key_item);
  if v_key is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_key', 'hall', p_hall, 'key', v_h.key_item)); end if;
  v_ku := (v_key->>'user')::uuid; v_ks := (v_key->>'slot')::int;
  -- EVERY SEAT OR NONE, AND THE KEY WITH THEM: a start that can't spend the key rolls every seat back out.
  begin
    perform set_config('hr.boss_hall', v_h.hunt_id, true);
    if v_party is null then
      -- A hero in no party opens the room for ONE seat, through its own enter (the locks, the one predicate, the play cap), on what a party
      -- Start gives a seat: its saved bag, its set, its last hours limit (hr_boss_call's alone path, 2027-04-05-call-out-alone.sql).
      v_r := public.hr_hunt_enter_for(v_uid, p_slot, v_h.hunt_id, public.hr_hunt_saved_bag(v_uid, p_slot), public.hr_hunt_active_set(v_uid, p_slot),
                                      (select s.hours_limit from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot order by s.entered_at desc, s.id limit 1));
      if coalesce(v_r->>'ok', 'false') = 'true' then v_r := jsonb_build_object('ok', true, 'entered', 1, 'party', null); end if;
    else
      -- Its own key: this one is the press's, and a replay of the press must replay the start (hr_hunt_party_start journals what it was asked under).
      v_r := public.hr_hunt_party_start(p_slot, v_h.hunt_id, md5('boss_hall:start:' || p_idem::text)::uuid);
    end if;
    perform set_config('hr.boss_hall', '', true);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
    -- EVERY SEAT, OR NONE (HALL-EVERY-SEAT-HERE): the Start leaves an away seat seated in town (1127's `left`), which a ground may do; a hall
    -- may not. Its room has one door, this verb, which only the leader presses, so a seat left behind could never walk in after, and the key
    -- might be that seat's own. The whole open rolls back (the seats entered, the start's receipt) and nothing is spent; the seats are named
    -- as not_ready names them.
    if jsonb_typeof(v_r->'left') = 'array' and jsonb_array_length(v_r->'left') > 0 then
      v_no := jsonb_build_object('ok', false, 'error', 'not_ready', 'seats', v_r->'left');
      raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
    -- ONE KEY, FROM THE SEAT THAT HOLDS IT, journalled in that hero's own ledger.
    v_meta := jsonb_build_object('reason', 'boss_hall', 'hall', p_hall, 'key', v_h.key_item, 'party', v_party, 'hunt', v_h.hunt_id,
                                 'key_seat', v_key->'seat',
                                 'opened_by_seat', (select m.seat from public.hunt_party_members m
                                                     where m.party_id = v_party and m.user_id = v_uid and m.slot = p_slot));
    if v_ku = v_uid and v_ks = p_slot then
      -- THE CALLER'S OWN: hr_apply, as before, under a key derived from the press.
      select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
      v_a := public.hr_apply(v_uid, p_slot, v_ver, md5('boss_hall:key:' || p_idem::text)::uuid, jsonb_build_object('items', jsonb_build_object(v_h.key_item, -1),
               'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb, 'meta', v_meta)));
      if coalesce(v_a->>'ok', 'false') <> 'true' then
        v_no := v_a || jsonb_build_object('ok', false); raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
      -- A KEY THIS CALL DID NOT DECIDE (never reached while the read under the locks holds) opens nothing: its seats roll back out.
      if coalesce(v_a->>'replayed', 'false') = 'true' then
        v_no := v_a; raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
    else
      -- ANOTHER SEAT'S: hr_apply acts for the signed-in caller only (forbidden_impersonation), so the one unit is written here, the way
      -- hr_market_buy writes a seller's side: under that hero's character lock (taken above, in seat order), exactly one, never below zero.
      delete from public.player_inventory where user_id = v_ku and slot = v_ks and item_id = v_h.key_item and qty = 1;
      get diagnostics v_n = row_count;
      if v_n = 0 then
        update public.player_inventory set qty = qty - 1 where user_id = v_ku and slot = v_ks and item_id = v_h.key_item and qty > 1;
        get diagnostics v_n = row_count;
      end if;
      if v_n <> 1 then
        v_no := jsonb_build_object('ok', false, 'error', 'no_key', 'hall', p_hall, 'key', v_h.key_item);
        raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
        values (v_ku, v_ks, 'shop', v_verb, v_h.key_item, -1, 0, 0, 0, 0, 0, v_meta);
      update public.player_state set version = version + 1, updated_at = now() where user_id = v_ku and slot = v_ks;
    end if;
    -- THE RECEIPT, the caller's own: a replay of this press answers exactly this.
    v_out := jsonb_build_object('ok', true, 'version', (select version from public.player_state where user_id = v_uid and slot = p_slot),
                                'entered', v_r->'entered', 'party', v_r->'party', 'alone', v_party is null,
                                'hall', p_hall, 'key', v_h.key_item, 'key_seat', v_key->'seat');
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_out, now()) on conflict (user_id, intent_id) do nothing;
  exception when sqlstate 'HR879' then
    perform set_config('hr.boss_hall', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_no);
  end;
  return v_out;
end $fn$;

revoke execute on function public.hr_boss_hall_enter(integer, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_boss_hall_enter(integer, text, uuid) to authenticated;

-- ── §4 SELF-CHECK (executes the rule; everything it writes rolls back) ───────
-- (a) the shape: the body is this file's; a signed-in client asks the verb, nobody else; grant hygiene STRICT is green
-- (b) ★ THE RED: Ash leads Cael (another player, page closed 5 minutes) and holds the hall's key: Ash's press answers not_ready naming Cael
--     away, nobody is in the room or anywhere, Ash's key stays, no hall journal row, the door is shut behind it
-- (c) the same press again (its key): the same answer, nothing spent
-- (d) ★ THE KEY IS CAEL'S (Ash holds none): refused the same, Cael's key stays, nothing in Cael's ledger
-- (e) Cael back inside the seat keep: the press opens the room for both, ONE key spent (Cael's, the only one), journalled in Cael's ledger
do $chk$
declare
  c_a constant uuid := '000000d6-0000-4000-a000-0000001130a1';
  c_c constant uuid := '000000d6-0000-4000-a000-0000001130c3';
  k   constant text := '000000d6-0000-4000-b000-0000';
  v jsonb; v2 jsonb; v_h public.hr_boss_halls%rowtype; v_pid uuid; v_f text; v_want jsonb;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_boss_hall_enter(integer,text,uuid)'::regprocedure)
     <> '514b3def843070bed0a49829764646ed' then raise exception 'hall-every-seat-here §4(a): hr_boss_hall_enter is not this file''s'; end if;
  v_f := 'public.hr_boss_hall_enter(integer,text,uuid)';
  if has_function_privilege('anon', v_f, 'execute') or has_function_privilege('service_role', v_f, 'execute')
     or not has_function_privilege('authenticated', v_f, 'execute') then
    raise exception 'hall-every-seat-here §4(a): the grants of % are wrong', v_f; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    update public.hr_hunt_config set enabled = true where id;
    select * into v_h from public.hr_boss_halls order by hall_id limit 1;
    if v_h.hall_id is null then raise exception 'hall-every-seat-here §4-harness: the catalogue holds no hall'; end if;
    foreach v_f in array array[c_a::text, c_c::text] loop
      insert into auth.users (id) values (v_f::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_f::uuid, 'Probe Hall' || right(v_f, 1))
        on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_f::uuid, 'hall-every-seat-here §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_f, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'hall-every-seat-here §4-harness: hero refused: %', v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_a, c_c);
    -- Ash has the game open; Cael's page closed five minutes ago (seat kept 5 more)
    insert into public.social_presence (user_id, slot, seen_at) values (c_a, 0, now()), (c_c, 0, now() - interval '5 minutes')
      on conflict (user_id) do update set seen_at = excluded.seen_at;
    -- the party the invites made, planted (the press is under test, not the invite)
    v_pid := gen_random_uuid();
    insert into public.hunt_parties (id, leader_user, leader_slot, max_size) values (v_pid, c_a, 0, 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat, joined_at)
      values (v_pid, c_a, 0, 0, now() - interval '10 minutes'), (v_pid, c_c, 0, 1, now() - interval '10 minutes');
    if not public.hr_party_away(c_c, 0, now() - interval '10 minutes') or public.hr_party_away(c_a, 0, now() - interval '10 minutes') then
      raise exception 'hall-every-seat-here §4-harness: Cael is not away or Ash is'; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_a, 0, v_h.key_item, 1)
      on conflict (user_id, slot, item_id) do update set qty = 1;
    v_want := jsonb_build_array(jsonb_build_object('seat', 1, 'name', public.hr_character_name(c_c, 0), 'error', 'away'));

    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_boss_hall_enter(0, v_h.hall_id, (k || '11300b01')::uuid);
    if v->>'error' is distinct from 'not_ready' or v->'seats' is distinct from v_want then
      raise exception 'hall-every-seat-here §4(b): a press with Cael away answered %', v; end if;
    if exists (select 1 from public.hunt_sessions where user_id in (c_a, c_c))
       or (select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = v_h.key_item) is distinct from 1
       or exists (select 1 from public.player_ledger where user_id in (c_a, c_c) and intent like 'boss\_hall:%')
       or coalesce(current_setting('hr.boss_hall', true), '') <> '' then
      raise exception 'hall-every-seat-here §4(b): the refused press moved something (a session, the key, a journal row or the door)'; end if;

    -- (c)
    delete from public.hr_rate_counters where user_id = c_a;
    v2 := public.hr_boss_hall_enter(0, v_h.hall_id, (k || '11300b01')::uuid);
    if v2 is distinct from v or (select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = v_h.key_item) is distinct from 1
       or exists (select 1 from public.hunt_sessions where user_id in (c_a, c_c)) then
      raise exception 'hall-every-seat-here §4(c): the same press again answered % (the first: %) or moved something', v2, v; end if;

    -- (d)
    delete from public.player_inventory where user_id = c_a and slot = 0 and item_id = v_h.key_item;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_c, 0, v_h.key_item, 1)
      on conflict (user_id, slot, item_id) do update set qty = 1;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_boss_hall_enter(0, v_h.hall_id, (k || '11300d01')::uuid);
    if v->>'error' is distinct from 'not_ready' or v->'seats' is distinct from v_want
       or (select qty from public.player_inventory where user_id = c_c and slot = 0 and item_id = v_h.key_item) is distinct from 1
       or exists (select 1 from public.player_ledger where user_id = c_c and intent like 'boss\_hall:%')
       or exists (select 1 from public.hunt_sessions where user_id in (c_a, c_c)) then
      raise exception 'hall-every-seat-here §4(d): the away member''s key was at stake: the press answered %, Cael holds %', v,
        (select qty from public.player_inventory where user_id = c_c and slot = 0 and item_id = v_h.key_item); end if;

    -- (e)
    update public.social_presence set seen_at = now() where user_id = c_c;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_boss_hall_enter(0, v_h.hall_id, (k || '11300e01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 2 or (v->>'key_seat')::int is distinct from 1
       or (select count(*) from public.hunt_sessions where instance_id = v_pid and hunt_id = v_h.hunt_id and ended_at is null) <> 2
       or exists (select 1 from public.player_inventory where user_id = c_c and slot = 0 and item_id = v_h.key_item and qty > 0)
       or (select count(*) from public.player_ledger where user_id = c_c and intent = 'boss_hall:' || v_h.hall_id) <> 1 then
      raise exception 'hall-every-seat-here §4(e): with Cael here the press answered %', v - 'party'; end if;

    raise exception using errcode = 'HRQ30', message = 'hall-every-seat-here §4 complete - rolling back';
  exception when sqlstate 'HRQ30' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_c)) then raise exception 'hall-every-seat-here §4: LEAKED a probe row'; end if;
  raise notice 'hall-every-seat-here: a keyed hall goes with every seat or none, an away seat holds it back and no key moves; all green';
end $chk$;
