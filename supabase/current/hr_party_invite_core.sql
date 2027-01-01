-- supabase/current/hr_party_invite_core.sql: hr_party_invite_core AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_invite_core

CREATE OR REPLACE FUNCTION public.hr_party_invite_core(p_uid uuid, p_slot integer, p_t_user uuid, p_t_slot integer, p_verb text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PARTY-JOIN-WITH (1238-party-join-with.sql): a full company invites a friend; the room is made when the friend joins.
declare
  c_max_open constant int := 8;
  v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype;
begin
  if not exists (select 1 from public.player_state where user_id = p_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- YOUR OWN CHARACTER (same account): no accept step, it takes a seat now.
  if p_t_user = p_uid then
    v_r := public.hr_party_seat_own(p_uid, p_slot, p_t_slot);
    if coalesce(v_r->>'ok', 'false') <> 'true' then return v_r; end if;
  else
    v_pid := public.hr_hunt_party_of(p_uid, p_slot);
    -- A BLOCK EITHER WAY, with the inviter or with any member, refuses (before any party is made).
    if public.hr_social_blocked(p_uid, p_t_user)
       or (v_pid is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_pid
                                           and m.user_id <> p_t_user and public.hr_social_blocked(p_t_user, m.user_id))) then
      return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
    -- INVITES-CLOSED (1684-invites-closed.sql): who the invited account lets invite it (before any party is made, too).
    if not public.hr_contact_ok(p_uid, p_t_user, 'invites') then return jsonb_build_object('ok', false, 'error', 'invites_closed'); end if;
    if v_pid is null then
      -- THE FIRST INVITE MAKES THE PARTY: the inviter leads; the ground is picked at Start.
      -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
      if public.hr_hunt_away((public.hr_hunt_lock(p_uid, p_slot)).hunt_id) then
        return jsonb_build_object('ok', false, 'error', 'hunt_open'); end if;
      v_pid := public.hr_party_open(p_uid, p_slot);
    end if;
    select * into v_p from public.hunt_parties where id = v_pid for update;
    -- PARTY-CLOSED (1707-party-closed-while-waiting.sql): the party closed, or this hero left it, while the invite waited for its row: the first invite again
    if v_p.closed_at is not null or not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_uid and m.slot = p_slot) then
      if public.hr_hunt_party_of(p_uid, p_slot) is not null then return jsonb_build_object('ok', false, 'error', 'no_party'); end if;
      if public.hr_hunt_away((public.hr_hunt_lock(p_uid, p_slot)).hunt_id) then return jsonb_build_object('ok', false, 'error', 'hunt_open'); end if;
      v_pid := public.hr_party_open(p_uid, p_slot);
      select * into v_p from public.hunt_parties where id = v_pid for update;
    end if;
    -- A FULL PARTY makes room at the Join: the inviter's account steps out its newest seats (hr_party_room_seats), in town only.
    if (select count(*) from public.hunt_party_members m where m.party_id = v_pid) >= v_p.max_size then
      if not exists (select 1 from public.hr_party_room_seats(v_pid, p_uid, p_slot)) then
        return jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size); end if;
      if exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null) then
        return jsonb_build_object('ok', false, 'error', 'party_hunting'); end if;
    end if;
    if exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_t_user and m.slot = p_t_slot) then
      return jsonb_build_object('ok', false, 'error', 'already_member'); end if;
    -- Expired invites are pruned where they are next touched: this party's, and the invitee's.
    delete from public.hunt_party_invites i where i.created_at <= now() - public.hr_party_invite_ttl()
       and (i.party_id = v_pid or (i.to_user = p_t_user and i.to_slot = p_t_slot));
    if (select count(*) from public.hunt_party_invites i where i.party_id = v_pid
          and not (i.to_user = p_t_user and i.to_slot = p_t_slot)) >= c_max_open then
      return jsonb_build_object('ok', false, 'error', 'too_many_invites', 'max', c_max_open); end if;
    insert into public.hunt_party_invites as i (party_id, from_user, from_slot, to_user, to_slot, created_at)
      values (v_pid, p_uid, p_slot, p_t_user, p_t_slot, now())
      on conflict (party_id, to_user, to_slot) do update set from_user = excluded.from_user, from_slot = excluded.from_slot, created_at = now();
    v_r := jsonb_build_object('ok', true, 'invited', public.hr_character_name(p_t_user, p_t_slot));
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (p_uid, p_idem, p_slot, p_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
