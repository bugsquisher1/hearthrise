-- supabase/current/hr_boss_hall_enter.sql: hr_boss_hall_enter AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_boss_hall_enter

CREATE OR REPLACE FUNCTION public.hr_boss_hall_enter(p_slot integer, p_hall text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
    -- TOLD-FIRST (1912-party-told-before-bold.sql): the Start told a friend first and opened nothing; no key is spent yet, and what it told stands.
    if v_r->>'error' = 'party_told' then return v_r; end if;
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
    -- EVERY SEAT, OR NONE (HALL-EVERY-SEAT-HERE): the Start leaves an away seat seated in town (1127's `left`), which a ground may do; a hall
    -- may not. Its room has one door, this verb, which only the leader presses, so a seat left behind could never walk in after, and the key
    -- might be that seat's own. The whole open rolls back (the seats entered, the start's receipt) and nothing is spent; the seats are named
    -- as not_ready names them.
    if jsonb_typeof(v_r->'left') = 'array' and jsonb_array_length(v_r->'left') > 0 then
      v_no := jsonb_build_object('ok', false, 'error', 'not_ready', 'seats', v_r->'left');
      raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
    -- THE HALL OPENED (2130-party-start-rules.sql): a key is taken only with this hero standing in the hall's own hunt.
    if not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.hunt_id = v_h.hunt_id and h.ended_at is null) then
      v_no := jsonb_build_object('ok', false, 'error', 'no_hunt'); raise exception using errcode = 'HR879', message = 'hall_refused'; end if;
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
end $function$;
