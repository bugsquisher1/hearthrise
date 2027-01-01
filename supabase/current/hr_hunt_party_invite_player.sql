-- supabase/current/hr_hunt_party_invite_player.sql: hr_hunt_party_invite_player AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_invite_player

CREATE OR REPLACE FUNCTION public.hr_hunt_party_invite_player(p_slot integer, p_target uuid, p_target_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'hunt_party_invite_player';
  v_uid uuid := auth.uid(); v_r jsonb; v_ts int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_target is null or (p_target_slot is not null and (p_target_slot < 0 or p_target_slot > 5)) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- The character: the one named, else the one that account last had on screen (the server's), else slot 0.
  v_ts := coalesce(p_target_slot, (select sp.slot from public.social_presence sp where sp.user_id = p_target), 0);
  -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): asked by id, a hero that hides from the caller is no player; no slot named, the pick is the first hero
  if p_target_slot is null and not public.hr_hero_shows_to(v_uid, p_target, v_ts) then v_ts := coalesce(public.hr_social_slot(p_target), v_ts); end if;
  if not exists (select 1 from public.player_state where user_id = p_target and slot = v_ts) or not public.hr_hero_shows_to(v_uid, p_target, v_ts) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  if p_target = v_uid and v_ts = p_slot then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'self')); end if;
  v_r := public.hr_party_invite_core(v_uid, p_slot, p_target, v_ts, c_verb, p_idem);
  if coalesce(v_r->>'ok', 'false') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  return v_r;
end $function$;
