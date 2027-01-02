-- supabase/current/hr_hunt_party_join_with.sql: hr_hunt_party_join_with AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_join_with

CREATE OR REPLACE FUNCTION public.hr_hunt_party_join_with(p_slot integer, p_invite uuid, p_bring integer[], p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PARTY-JOIN-WITH (1238-party-join-with.sql): accept a friend's invite with this account's share of the four, in one press.
declare
  c_verb constant text := 'hunt_party_join_with';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_i public.hunt_party_invites%rowtype; v_p public.hunt_parties%rowtype;
  v_bring int[] := coalesce(p_bring, '{}'::int[]); v_heroes int[]; v_sl int; v_own uuid; v_need int; v_room record;
  v_rest int[] := '{}'::int[]; v_why text; v_members int; v_share int; v_passed jsonb := '[]'::jsonb; v_rest_names text[] := '{}'::text[]; v_rest_party uuid; v_names text[] := '{}'::text[]; v_env jsonb := '{}'::jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_invite is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  -- THE HEROES: the invited one first, then up to three more of this account's own, each a slot once.
  if cardinality(v_bring) > 3
     or exists (select 1 from unnest(v_bring) b where b is null or b < 0 or b > 5 or b = p_slot)
     or (select count(distinct b) from unnest(v_bring) b) <> cardinality(v_bring) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_bring')); end if;
  v_verb := c_verb || ':' || p_invite::text || ':' || array_to_string(v_bring, ',');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_i from public.hunt_party_invites i where i.id = p_invite and i.to_user = v_uid and i.to_slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  -- EVERY PARTY THIS PRESS TOUCHES, locked in id order (the host's and each joiner's own), so two crossing Joins never deadlock.
  perform 1 from public.hunt_parties where id in (select v_i.party_id union select public.hr_hunt_party_of(v_uid, s) from unnest(array[p_slot] || v_bring) s)
    order by id for update;
  -- ...then each named hero's hunt lock, in slot order (hr_hunt_lock: a Start cannot race the Join).
  perform public.hr_hunt_lock(v_uid, x.s) from (select distinct unnest(array[p_slot] || v_bring) as s order by 1) x
    where exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = x.s);
  select * into v_p from public.hunt_parties where id = v_i.party_id;
  if v_i.created_at <= now() - public.hr_party_invite_ttl() or not found or v_p.closed_at is not null then
    delete from public.hunt_party_invites where id = v_i.id;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'invite_expired')); end if;
  -- THE INVITED HERO: this account's, in town, in no party or in its own company (which it leaves), not yet in the host's party.
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_why := public.hr_party_join_bar(v_uid, p_slot, v_i.party_id);
  if v_why is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_why, 'name', public.hr_character_name(v_uid, p_slot))); end if;
  if exists (select 1 from public.hunt_party_members m where m.party_id = v_i.party_id and m.user_id <> v_uid
               and public.hr_social_blocked(v_uid, m.user_id)) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unavailable')); end if;
  -- THE SHARE: the four splits by account (two friends two each, three 2-1-1, four one each), never past the seats that are free or
  -- may step out. The bring list is the joiner's order of preference: the first that can come fill the share; one out hunting, in
  -- another account's party or already seated is passed over and named in `passed`.
  v_members := (select count(*)::int from public.hunt_party_members m where m.party_id = v_i.party_id);
  v_share := public.hr_party_join_share(v_i.party_id, v_i.from_user, v_i.from_slot, v_uid);
  if v_share < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size)); end if;
  v_heroes := array[p_slot];
  foreach v_sl in array v_bring loop
    exit when cardinality(v_heroes) >= v_share;
    v_why := case when not exists (select 1 from public.player_state where user_id = v_uid and slot = v_sl) then 'no_character'
                  else public.hr_party_join_bar(v_uid, v_sl, v_i.party_id) end;
    if v_why is null then v_heroes := array_append(v_heroes, v_sl);
    elsif v_why <> 'no_character' then
      v_passed := v_passed || jsonb_build_object('name', public.hr_character_name(v_uid, v_sl), 'error', v_why); end if;
  end loop;
  -- THE ROOM: the inviter's newest seats step out (never its leader, never the inviter's hero), in town only.
  v_need := v_members + cardinality(v_heroes) - v_p.max_size;
  if v_need > 0 then
    if (select count(*) from public.hr_party_room_seats(v_i.party_id, v_i.from_user, v_i.from_slot)) < v_need then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size)); end if;
    if exists (select 1 from public.hunt_sessions h where h.instance_id = v_i.party_id and h.ended_at is null) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_hunting')); end if;
    for v_room in select * from public.hr_party_room_seats(v_i.party_id, v_i.from_user, v_i.from_slot) limit v_need loop
      delete from public.hunt_party_members where party_id = v_i.party_id and user_id = v_room.user_id and slot = v_room.slot;
      perform public.hr_party_notice(v_room.user_id, v_room.slot, 'room', v_uid, p_slot);
      v_rest := array_prepend(v_room.slot, v_rest);   -- newest stepped out first, so the list ends oldest seat first
      v_rest_names := array_prepend(public.hr_character_name(v_room.user_id, v_room.slot), v_rest_names);
    end loop;
  end if;
  -- THE JOINERS step out of their company (its lead passes; a party left alone closes) and take their seats.
  foreach v_sl in array v_heroes loop
    v_own := public.hr_hunt_party_of(v_uid, v_sl);
    if v_own is not null then
      perform public.hr_party_drop(v_own, v_uid, v_sl);
      perform public.hr_party_close_if_alone(v_own);
    end if;
    perform public.hr_party_seat_into(v_i.party_id, v_uid, v_sl);
    update public.hero_plans set party_with = null, updated_at = now() where user_id = v_uid and slot = v_sl and party_with is not null;
    v_names := array_append(v_names, public.hr_character_name(v_uid, v_sl));
  end loop;
  delete from public.hunt_party_invites where party_id = v_i.party_id and to_user = v_uid and to_slot = any(v_heroes);
  -- THE HOST'S HEROES THAT STEPPED OUT KEEP TOGETHER: two or more are a party of their own, led by the oldest seat of them.
  if cardinality(v_rest) >= 2 then
    v_rest_party := public.hr_party_open(v_i.from_user, v_rest[1]);
    for v_sl in select unnest(v_rest[2:]) loop perform public.hr_party_seat_into(v_rest_party, v_i.from_user, v_sl); end loop;
  end if;
  v_r := jsonb_build_object('ok', true, 'party', public.hr_hunt_party_view(v_uid, p_slot), 'joined', to_jsonb(v_names),
                            'stepped_out', to_jsonb(v_rest_names), 'passed', v_passed);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  foreach v_sl in array v_heroes loop v_env := v_env || jsonb_build_object(v_sl::text, public.hr_state_of(v_uid, v_sl)); end loop;
  return v_r || jsonb_build_object('envelopes', v_env);   -- rule 11: every joined hero's state
end $function$;
