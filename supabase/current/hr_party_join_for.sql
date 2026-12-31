-- supabase/current/hr_party_join_for.sql: hr_party_join_for AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_join_for

CREATE OR REPLACE FUNCTION public.hr_party_join_for(p_uid uuid, p_slot integer, p_party uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_s public.hunt_sessions%rowtype; v_p public.hunt_parties%rowtype; v_own uuid;
begin
  -- NO-PARTY-FINDER (1059-no-party-finder.sql): a seat is an accepted invite; there is no listing to check.
  if p_party is null then return jsonb_build_object('ok', false, 'error', 'no_party'); end if;
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): both parties, in id order: two friends' crossing Joins never deadlock.
  v_own := public.hr_hunt_party_of(p_uid, p_slot);
  perform 1 from public.hunt_parties where id in (p_party, v_own) order by id for update;
  select * into v_p from public.hunt_parties where id = p_party;
  if not found or v_p.closed_at is not null then return jsonb_build_object('ok', false, 'error', 'no_party'); end if;
  v_s := public.hr_hunt_lock(p_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = p_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then return jsonb_build_object('ok', false, 'error', 'hunt_open'); end if;
  v_own := public.hr_hunt_party_of(p_uid, p_slot);
  -- A PARTY OF ONE GIVES WAY: sending an invite made it, and nobody is in it but this hero. With anyone else in it, it stays.
  if v_own is not null and (v_own = p_party or exists (select 1 from public.hunt_party_members m where m.party_id = v_own
                                                         and (m.user_id, m.slot) is distinct from (p_uid, p_slot))) then
    return jsonb_build_object('ok', false, 'error', 'already_in_party'); end if;
  if exists (select 1 from public.hunt_party_members m where m.party_id = p_party and m.user_id <> p_uid
               and public.hr_social_blocked(p_uid, m.user_id)) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  if (select count(*) from public.hunt_party_members m where m.party_id = p_party) >= v_p.max_size then
    return jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size); end if;
  if v_own is not null then perform public.hr_party_drop(v_own, p_uid, p_slot); end if;
  perform public.hr_party_seat_into(p_party, p_uid, p_slot);
  return jsonb_build_object('ok', true, 'party', public.hr_hunt_party_view(p_uid, p_slot));
end $function$;
