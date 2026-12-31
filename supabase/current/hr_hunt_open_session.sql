-- supabase/current/hr_hunt_open_session.sql: hr_hunt_open_session AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_open_session

CREATE OR REPLACE FUNCTION public.hr_hunt_open_session(p_user uuid, p_slot integer, p_hunt text, p_prev uuid, p_preset integer, p_hours integer, p_instance uuid, p_from timestamp with time zone, p_seat integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_id   uuid := gen_random_uuid();
  v_keep int := coalesce(public.hr_hunt_limit('sessions_kept'), 20);
  v_preset int := p_preset;
begin
  if coalesce(p_preset, 0) = 0 then
    v_preset := coalesce((select a.preset from public.player_action_sets a
                           where a.user_id = p_user and a.slot = p_slot and jsonb_typeof(a.options->'grounds') = 'array'
                             and a.options->'grounds' @> jsonb_build_array(p_hunt)
                           order by a.preset limit 1), 0);
  end if;
  -- RETENTION: the character keeps its last `sessions_kept` hunts, this one included.
  delete from public.hunt_sessions h
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is not null
     and h.id is distinct from (select public.hr_own_press_due(p_user, p_slot, '-infinity'))   -- OWN-PRESS (2130-party-start-rules.sql): kept until that press
     -- ...and the hunt that names a kept one (hr_keep_going_done), so a hunt the server opened is still known as one
     and coalesce(h.after_done->>'session', '') not in (select x.id::text from public.hunt_sessions x
                       where x.user_id = p_user and x.slot = p_slot and x.ended_at is not null
                       order by x.entered_at desc, x.id limit greatest(0, v_keep - 1))
     and h.id not in (select x.id from public.hunt_sessions x
                       where x.user_id = p_user and x.slot = p_slot and x.ended_at is not null
                       order by x.entered_at desc, x.id limit greatest(0, v_keep - 1));
  insert into public.hunt_sessions (id, user_id, slot, hunt_id, prev_session_id, preset, hours_limit,
                                    entered_at, hunt_from, settled_to, next_swing_at, instance_id, seat)
  values (v_id, p_user, p_slot, p_hunt, p_prev, v_preset, p_hours, now(), p_from, p_from, p_from, p_instance, p_seat);
  insert into public.hunt_session_tally (session_id, user_id, slot) values (v_id, p_user, p_slot);
  insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
  values (v_id, p_user, p_slot, 'entered', now(), jsonb_build_object('hunt', p_hunt, 'preset', v_preset));
  return v_id;
end $function$;
