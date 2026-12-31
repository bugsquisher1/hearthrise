-- supabase/current/hr_party_seat_own.sql: hr_party_seat_own AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_seat_own

CREATE OR REPLACE FUNCTION public.hr_party_seat_own(p_user uuid, p_slot integer, p_other integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- COMPANY-START (1051-company-start.sql): a hunting hero is planned in, never refused with no way forward.
-- PARTY-JOIN-WITH (1238-party-join-with.sql): an own hero in another party of this account's heroes only, in town, is moved across.
declare
  v_pid uuid; v_p public.hunt_parties%rowtype; v_tp uuid; v_sl int;
  v_self public.hunt_sessions%rowtype; v_them public.hunt_sessions%rowtype; v_s public.hunt_sessions%rowtype;
begin
  if p_other is null or p_other < 0 or p_other > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_other = p_slot then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if not exists (select 1 from public.player_state where user_id = p_user and slot = p_other) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_pid := public.hr_hunt_party_of(p_user, p_slot);
  if v_pid is not null then
    select * into v_p from public.hunt_parties where id = v_pid for update;
    -- PARTY-CLOSED (1707-party-closed-while-waiting.sql): the party closed, or this hero left it, while this waited for its row: as a hero with no party
    if v_p.closed_at is not null or not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_user and m.slot = p_slot) then
      if public.hr_hunt_party_of(p_user, p_slot) is not null then return jsonb_build_object('ok', false, 'error', 'no_party'); end if;
      v_pid := null;
    elsif (select count(*) from public.hunt_party_members m where m.party_id = v_pid) >= v_p.max_size then
      return jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size); end if;
  end if;
  for v_sl in select unnest(array[least(p_slot, p_other), greatest(p_slot, p_other)]) loop
    v_s := public.hr_hunt_lock(p_user, v_sl);
    if v_sl = p_other then v_them := v_s; else v_self := v_s; end if;
  end loop;
  v_tp := public.hr_hunt_party_of(p_user, p_other);
  if v_tp is not null and v_tp = v_pid then return jsonb_build_object('ok', false, 'error', 'already_member'); end if;
  -- FRIEND-SEAT (2161-friend-seat-kept.sql): a hero beside another account's is never planned out of that party; hunting or in town, one answer
  if v_tp is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_tp and m.user_id <> p_user) then
    return jsonb_build_object('ok', false, 'error', 'already_in_party'); end if;
  -- PLANNED IN: the joiner hunts now, or the inviter hunts with no party to seat it in. Seated by the next Start once both are free.
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_them.hunt_id) or (v_pid is null and public.hr_hunt_away(v_self.hunt_id)) then
    if v_pid is null and not public.hr_hunt_away(v_self.hunt_id) then v_pid := public.hr_party_open(p_user, p_slot); end if;
    insert into public.hero_plans as hp (user_id, slot, party_with, updated_at) values (p_user, p_other, p_slot, now())
      on conflict (user_id, slot) do update set party_with = excluded.party_with, updated_at = now();
    update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_other;
    return jsonb_build_object('ok', true, 'pending', true, 'joins', public.hr_character_name(p_user, p_other),
                              'party', case when v_pid is not null then public.hr_hunt_party_view(p_user, p_slot) end);
  end if;
  if v_tp is not null then
    -- A PARTY WITH ANOTHER ACCOUNT keeps its seat (that is the friend's to leave); one of this account's own, in town, gives it up.
    perform 1 from public.hunt_parties where id = v_tp for update;
    if exists (select 1 from public.hunt_party_members m where m.party_id = v_tp and m.user_id <> p_user)
       or exists (select 1 from public.hunt_sessions h where h.instance_id = v_tp and h.ended_at is null) then
      return jsonb_build_object('ok', false, 'error', 'already_in_party'); end if;
    perform public.hr_party_drop(v_tp, p_user, p_other);
    perform public.hr_party_close_if_alone(v_tp);
  end if;
  if v_pid is null then v_pid := public.hr_party_open(p_user, p_slot); end if;
  perform public.hr_party_seat_into(v_pid, p_user, p_other);
  update public.hero_plans set party_with = null, updated_at = now() where user_id = p_user and slot = p_other and party_with is not null;
  return jsonb_build_object('ok', true, 'joined', public.hr_character_name(p_user, p_other),
                            'party', public.hr_hunt_party_view(p_user, p_slot));
end $function$;
