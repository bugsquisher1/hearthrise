-- supabase/current/hr_hunt_party_warn.sql: hr_hunt_party_warn AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_warn

CREATE OR REPLACE FUNCTION public.hr_hunt_party_warn(p_slot integer, p_hunt text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'hunt_party_warn';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype; v_floor int; v_m record; v_lv int; v_under jsonb := '[]'::jsonb; v_risk text; v_back int[]; v_room text; v_kills boolean;
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the floor stays a warning (Tyler 2026-10-18) and the pick the leader's (10-20):
  -- this refuses nothing and starts nothing. It says which seats stand under the ground, to the leader and to each of them.
  -- FAR-PICK (1115-far-pick-taken-back.sql): p_hunt null is the pick dropped: what it told the seats is taken back, and nobody is told.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_hunt is not null and not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid for update;   -- TOLD-FIRST: the party before its heroes, as every Start takes them
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql; 12-targets section 12): the Risk this party would hunt on if it started now, read as
  -- hr_danger_freeze reads it: the LEADER's plan, else the catalogue's default, and only a stance the catalogue holds; off the scale, null.
  if exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt) then
    select hp.risk into v_risk from public.hero_plans hp where hp.user_id = v_p.leader_user and hp.slot = v_p.leader_slot;
    if v_risk is null then select r.default_risk into v_risk from public.hr_danger_rules r where r.id; end if;
    if not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk) then v_risk := null; end if;
  end if;
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql; 12-targets 15.2 part 6): a boss room on a Risk that can kill (hr_danger_stances.break_off) is told to
  -- every other account's seat, whatever its Level (hr_party_notice skips the leader's own); on one that falls back nobody can die, so nobody is
  -- told (an earlier pick is still taken back). The floor is the ground's question, not the room's.
  v_room := public.hr_room_risk_of(v_p.leader_user, v_p.leader_slot, p_hunt);
  v_risk := coalesce(v_room, v_risk);
  -- TOLD-FIRST (1912-party-told-before-bold.sql): a ground on such a Risk is told the same way; a seat under its floor is named to the leader as well.
  v_kills := exists (select 1 from public.hr_danger_stances s where s.risk = v_risk and not s.break_off);
  -- FAR-PICK: one pick stands. This leader's earlier one is taken back from every seat; a seat it goes from and no new one reaches reads itself.
  with gone as (
    delete from public.party_notices n using public.hunt_party_members m
     where m.party_id = v_pid and n.user_id = m.user_id and n.slot = m.slot
       and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot
    returning m.seat)
  select array_agg(g.seat) into v_back from gone g;
  if v_room is null then select h.band_min into v_floor from public.hr_hunts h where h.hunt_id = p_hunt; end if;
  for v_m in select m.user_id, m.slot, m.seat from public.hunt_party_members m where m.party_id = v_pid order by m.seat loop
    v_lv := public.hr_level_of(v_m.user_id, v_m.slot);
    if v_lv < v_floor then
      v_under := v_under || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'level', v_lv)); end if;
    if (v_kills and not exists (select 1 from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot and h.ended_at is null))   -- one out is told by the Start
       or (not v_kills and v_lv < v_floor) then
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_risk);
    elsif v_m.seat = any (v_back) then
      perform public.hr_party_nudge(v_m.user_id, v_m.slot);
    end if;
  end loop;
  v_r := jsonb_build_object('ok', true, 'floor', v_floor, 'under', v_under);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
