-- supabase/current/hr_hunt_after_sweep.sql: hr_hunt_after_sweep AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_after_sweep

CREATE OR REPLACE FUNCTION public.hr_hunt_after_sweep(p_limit integer DEFAULT 50)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_id uuid; v_n int := 0; v_u uuid;
begin
  for v_id in select s.id from public.hunt_sessions s
               where (s.after_done->>'state') = 'pending' and s.ended_at is not null
               order by s.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if public.hr_hunt_after_start(v_id) is not null then v_n := v_n + 1; end if;
    exception when others then
      -- one hero's start can never stop the others': the hunt stays pending and the next minute tries again
      raise warning 'hr_hunt_after_sweep: % for hunt %', sqlerrm, v_id;
    end;
  end loop;
  -- KEEP-GOING (1186-keep-going.sql): the press given in advance, one an account with a hunt waiting on it (hunt_sessions_after_keep)
  for v_u in select s.user_id from public.hunt_sessions s
              where (s.after_done->>'state') = 'keep' and s.ended_at is not null
              group by s.user_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if coalesce((public.hr_keep_going_press(v_u)->>'went')::int, 0) > 0 then v_n := v_n + 1; end if;
    exception when others then
      -- one account's press can never stop the others': its hunts stay waiting, and ten minutes on they fall back without one
      raise warning 'hr_hunt_after_sweep: keep going % for account %', sqlerrm, v_u;
    end;
  end loop;
  -- HERO-BACK (3602-hero-back.sql): the heroes that fell and are due, one hunt at a time (hunt_sessions_after_back)
  for v_id in select s.instance_id from public.hunt_sessions s
               where (s.after_done->>'state') = 'back' and s.ended_at is not null and (s.after_done->>'at')::timestamptz <= now()
               group by s.instance_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if coalesce(public.hr_hunt_back_press(v_id), 0) > 0 then v_n := v_n + 1; end if;
    exception when others then
      -- one hunt's return can never stop the others': its heroes stay waiting, and an hour on they do without one
      raise warning 'hr_hunt_after_sweep: hero back % for hunt %', sqlerrm, v_id;
    end;
  end loop;
  return v_n;
end $function$;
