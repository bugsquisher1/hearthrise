-- supabase/current/hr_town_go.sql: hr_town_go AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_go

CREATE OR REPLACE FUNCTION public.hr_town_go(p_slot integer, p_station text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_per_min constant int := 20;
  v_uid  uuid := auth.uid();
  v_slot int := coalesce(p_slot, -1);
  v_map  text;
  v_r    jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('town_presence') then return jsonb_build_object('ok', true, 'off', true); end if;
  if not public.hr_rate_ok(v_uid, 'town_go', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = v_slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */) then
    return jsonb_build_object('ok', false, 'error', 'hunting'); end if;
  v_map := coalesce((select b.map_id from public.town_bodies b where b.user_id = v_uid and b.slot = v_slot),
                    (select m.map_id from public.hr_town_maps m where m.main));
  if p_station is not null and not exists (select 1 from public.hr_town_stations s
                                           where s.map_id = v_map and s.station_id = p_station and s.role in ('visit', 'idle', 'bench')) then
    return jsonb_build_object('ok', false, 'error', 'unknown_station'); end if;
  perform public.hr_town_moves_settle(v_map, 4, v_uid, v_slot);
  insert into public.town_seen as ts (user_id, slot, seen_at) values (v_uid, v_slot, now())
    on conflict (user_id, slot) do update set seen_at = excluded.seen_at;
  if p_station is null then
    v_r := public.hr_town_place_pointer(v_uid, v_slot, v_map);
  else
    v_r := public.hr_town_place(v_uid, v_slot, v_map, p_station, 'visit');
  end if;
  if v_r->>'ok' is distinct from 'true' then return v_r; end if;
  return jsonb_build_object('ok', true, 'me', public.hr_town_me(v_uid, v_slot));
end $function$;
