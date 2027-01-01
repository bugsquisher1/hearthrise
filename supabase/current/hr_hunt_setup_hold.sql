-- supabase/current/hr_hunt_setup_hold.sql: hr_hunt_setup_hold AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_setup_hold

CREATE OR REPLACE FUNCTION public.hr_hunt_setup_hold()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- LEVER-HORIZON (1005-lever-horizon.sql): BEFORE a write that can change what an OPEN session's settle reads lands, record the setup
-- as it stands now, held for every window starting at or before the session's seed horizon. Reads only the server's own rows.
declare
  v_s     public.hunt_sessions%rowtype;
  v_user  uuid; v_slot int; v_preset int; v_hunt text;
begin
  if tg_table_name = 'hunt_sessions' then
    -- (the WHEN clause admits only an open session's preset switch; OLD is the row before it)
    v_s := old;
  else
    if tg_op = 'DELETE' then
      v_user := old.user_id; v_slot := old.slot;
      if tg_table_name = 'player_action_sets' then v_preset := old.preset; else v_hunt := old.hunt_id; end if;
    else
      v_user := new.user_id; v_slot := new.slot;
      if tg_table_name = 'player_action_sets' then v_preset := new.preset; else v_hunt := new.hunt_id; end if;
    end if;
    select * into v_s from public.hunt_sessions h where h.user_id = v_user and h.slot = v_slot and h.ended_at is null;
    -- no open session, or a write to a set it does not play or a ground it does not hunt: nothing the settle reads moves
    if v_s.id is null or (tg_table_name = 'player_action_sets' and v_s.preset is distinct from v_preset)
       or (tg_table_name = 'hunt_density' and v_s.hunt_id is distinct from v_hunt) then
      if tg_op = 'DELETE' then return old; end if;
      return new;
    end if;
  end if;
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): the one writer of a hold (the setup with the build the engine grants)
  -- CELLAR-BAR-AT-ONCE (3022): the first hunt waits at its doors for the bar, so there a bar change plays from the last save
  if v_s.hunt_id = 'mill_cellar' and tg_table_name = 'player_action_sets' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  perform public.hr_hunt_setup_hold_put(v_s, public.hr_hunt_seed_horizon(v_s.id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $function$;
