-- supabase/current/hr_town_move.sql: hr_town_move AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_move

CREATE OR REPLACE FUNCTION public.hr_town_move(p_slot integer, p_map text, p_x integer, p_y integer, p_gx integer, p_gy integer, p_dir text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- The floor: a write inside this of the last is answered and not made. The
  -- client publishes at most once a second (src/data/town-presence.js).
  c_floor   constant interval := interval '250 milliseconds';
  c_per_min constant int := 90;
  v_uid  uuid := auth.uid();
  v_slot int := coalesce(p_slot, -1);
  v_map  public.hr_town_maps%rowtype;
  v_last timestamptz;
begin
  -- TOWN-STANDS (2027-01-28-town-stands.sql): a body is placed on the first publish; moved_at is a real move only.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('town_presence') then return jsonb_build_object('ok', true, 'off', true); end if;
  if not public.hr_rate_ok(v_uid, 'town_move', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- LEAVING: this character's body goes (another character of the account keeps its own); a hero working a town
  -- activity stays at its station (the server plays it, viewed or not).
  if p_map is null then
    delete from public.town_positions where user_id = v_uid and slot = v_slot;
    delete from public.town_seen where user_id = v_uid and slot = v_slot;
    -- JOB-WALK (1358-job-walk.sql): a hero at a job stays at its station too
    if not exists (select 1 from public.hr_town_doing(v_uid, v_slot) d where public.hr_town_work_kind(d.kind)) then
      perform public.hr_town_release(v_uid, v_slot);
    end if;
    return jsonb_build_object('ok', true, 'left', true);
  end if;
  select * into v_map from public.hr_town_maps where map_id = p_map;
  if not found then return jsonb_build_object('ok', false, 'error', 'bad_map'); end if;
  if p_x is null or p_y is null or p_gx is null or p_gy is null
     or p_x < 0 or p_x >= v_map.w or p_y < 0 or p_y >= v_map.h
     or p_gx < 0 or p_gx >= v_map.w or p_gy < 0 or p_gy >= v_map.h
     or p_dir is null or p_dir not in ('n', 's', 'e', 'w') then
    return jsonb_build_object('ok', false, 'error', 'bad_position'); end if;
  -- A HUNTER IS NOT IN TOWN: an open hunt session refuses, and takes the body out.
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = v_slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */) then
    delete from public.town_positions where user_id = v_uid and slot = v_slot;
    return jsonb_build_object('ok', false, 'error', 'hunting'); end if;
  select at into v_last from public.town_positions where user_id = v_uid and slot = v_slot;
  if v_last is not null and now() - v_last < c_floor then
    return jsonb_build_object('ok', true, 'stamped', false); end if;
  insert into public.town_positions as tp (user_id, slot, map_id, x, y, gx, gy, dir, at, moved_at)
    values (v_uid, v_slot, p_map, p_x, p_y, p_gx, p_gy, p_dir, now(), now())
  on conflict (user_id, slot) do update
    set map_id = excluded.map_id, x = excluded.x, y = excluded.y,
        gx = excluded.gx, gy = excluded.gy, dir = excluded.dir, at = excluded.at,
        moved_at = case when (tp.map_id, tp.x, tp.y, tp.gx, tp.gy, tp.dir)
                             is distinct from (excluded.map_id, excluded.x, excluded.y, excluded.gx, excluded.gy, excluded.dir)
                        then excluded.at else tp.moved_at end;
  -- the first publish stands the body on the server's stand (a walk then starts from there)
  if not exists (select 1 from public.town_bodies b where b.user_id = v_uid and b.slot = v_slot and b.map_id = p_map and b.station_id is not null) then
    perform public.hr_town_place_pointer(v_uid, v_slot, p_map);
  end if;
  return jsonb_build_object('ok', true, 'stamped', true);
end $function$;
