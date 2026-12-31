-- supabase/current/hr_hunt_open_refusal.sql: hr_hunt_open_refusal AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_open_refusal

CREATE OR REPLACE FUNCTION public.hr_hunt_open_refusal(p_verb text, p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): a verb whose write a settle reads (a hero's build, its gear's upgrades) is
-- made in town: with the hero's hunt open it answers hunt_open (journalled), as hr_imbue_apply and hr_piece_wear do; else null.
declare v_s uuid; v_h text;
begin
  select s.id, s.hunt_id into v_s, v_h from public.hunt_sessions s where s.user_id = p_user and s.slot = p_slot and s.ended_at is null;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if v_s is null or not public.hr_hunt_away(v_h) then return null; end if;
  return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s, 'hunt', v_h));
end $function$;
