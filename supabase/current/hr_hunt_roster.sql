-- supabase/current/hr_hunt_roster.sql: hr_hunt_roster AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_roster

CREATE OR REPLACE FUNCTION public.hr_hunt_roster(p_holder text, p_limit integer DEFAULT 200, p_lease_ms integer DEFAULT 30000)
 RETURNS TABLE(user_id uuid, slot integer, session_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
#variable_conflict use_column
declare
  c_max_rows constant int := 500;
  v_role    text;
  v_limit   int;
  v_lease   interval;
  v_holder  text;
  v_flush   interval;
  v_fold    int;
  v_enabled boolean;
  -- WATCHED-GRACE (1619-hunt-save-every-3-min.sql): the page of a hunt open in a client saves it; the tick takes it one poll later
  v_grace   interval := make_interval(secs => coalesce((select c.watched_grace_s from public.hr_tick_config c where c.id), 16));
begin
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role', 'hr_engine') then
    raise exception 'hr_hunt_roster: not callable by %', v_role using errcode = '42501';
  end if;
  v_limit  := least(greatest(coalesce(p_limit, 200), 1), c_max_rows);
  v_lease  := make_interval(secs => least(greatest(coalesce(p_lease_ms, 30000), 5000), 300000) / 1000.0);
  v_holder := left(coalesce(nullif(p_holder, ''), 'unnamed'), 64);
  select make_interval(secs => c.flush_seconds), c.fold_windows into v_flush, v_fold
    from public.hr_tick_config c where c.id;
  v_flush := coalesce(v_flush, interval '90 seconds');
  v_fold  := least(greatest(coalesce(v_fold, 1), 1), 8);
  v_enabled := coalesce((select c.enabled from public.hr_hunt_config c where c.id), false);
  return query
  with due as (
    select h.id, h.user_id as uid, h.slot as sl, h.settled_to
      from public.hunt_sessions h
      join public.player_state ps on ps.user_id = h.user_id and ps.slot = h.slot
      left join public.hunt_tick_lease l on l.session_id = h.id
     where h.ended_at is null
       and h.settled_to <= now()                                  -- not walking, not ahead
       and (l.session_id is null or l.lease_until < now() or l.holder = v_holder)
       and (h.leave_at is not null or h.change_at is not null or not v_enabled
            or h.settled_to <= now() - (
                 -- SERVER-PERF (2027-01-01-server-perf.sql): WATCHED = OPEN IN A CLIENT, the stamp the rebuilt
                 -- client writes (character_presence; hr_frame_wanted's 75 s window, never the future).
                 case when exists (select 1 from public.character_presence cp
                                    where cp.user_id = h.user_id and cp.slot = h.slot
                                      and cp.seen_at >  now() - interval '75 seconds'
                                      and cp.seen_at <= now() + interval '60 seconds')
                      then v_flush + v_grace else v_flush * v_fold end))
     order by h.settled_to, h.id
     limit v_limit
     for update of h skip locked
  ), leased as (
    insert into public.hunt_tick_lease as t (session_id, holder, lease_until)
    select d.id, v_holder, now() + v_lease from due d
    on conflict (session_id) do update set holder = excluded.holder, lease_until = excluded.lease_until
    returning t.session_id
  )
  select d.uid, d.sl, d.id from due d join leased x on x.session_id = d.id
   order by d.settled_to, d.id;
end $function$;
