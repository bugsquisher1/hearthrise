-- supabase/current/hr_town_moves_settle.sql: hr_town_moves_settle AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_moves_settle

CREATE OR REPLACE FUNCTION public.hr_town_moves_settle(p_map text, p_limit integer, p_user uuid DEFAULT NULL::uuid, p_slot integer DEFAULT NULL::integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  r record; v_n int := 0; v_kind text; v_id text; v_main text; v_from text; v_go text;
begin
  -- DEATH-HEARTH (1514-death-hearth.sql): a hunt that killed its hero sets it down at the Hearth, any other at its hunt's arrival.
  -- TOWN-VISIT (2027-03-23-town-visit-hold.sql): a visit holds its body until it ends; the reads end it.
  -- HEARTH-ERRAND (2027-04-27-hearth-errand.sql): a note naming an errand sends the body on its visit, however soon the run ended.
  if not exists (select 1 from public.town_moves m
                  where (p_user is null or (m.user_id = p_user and m.slot = p_slot)))
     and not exists (select 1 from public.town_bodies b
                      where b.map_id = p_map and b.why = 'visit' and b.visit_until <= now()
                        and (p_user is null or (b.user_id = p_user and b.slot = p_slot))) then return 0; end if;
  select map_id into v_main from public.hr_town_maps where main;
  perform public.hr_town_lock(p_map);
  for r in
    with chars as (
      select m2.user_id, m2.slot from public.town_moves m2
        left join public.town_bodies b on b.user_id = m2.user_id and b.slot = m2.slot
       where coalesce(b.map_id, v_main) = p_map
         and (p_user is null or (m2.user_id = p_user and m2.slot = p_slot))
       group by m2.user_id, m2.slot
       order by min(m2.id) limit p_limit
    ), picked as (
      delete from public.town_moves m using chars c
       where m.user_id = c.user_id and m.slot = c.slot
      returning m.user_id, m.slot, m.from_hunt, m.at, m.id, m.errand)
    select p.user_id, p.slot, (array_agg(p.from_hunt order by p.id desc) filter (where p.from_hunt is not null))[1] as from_hunt,
           max(p.at) as at, max(p.at) filter (where p.from_hunt is not null) as ended_at,
           (array_agg(p.errand order by p.id desc) filter (where p.errand is not null))[1] as errand,
           max(p.at) filter (where p.errand is not null) as errand_at
      from picked p group by p.user_id, p.slot
      order by min(p.id)
  loop
    -- JOB-WALK (1358-job-walk.sql): the activity, or the open job's trade
    select d.kind, d.id into v_kind, v_id from public.hr_town_doing(r.user_id, r.slot) d;
    if not found then continue; end if;
    -- HEARTH-ERRAND: the errand's station, while its visit can still be under way (a later read finds it over)
    v_go := case when r.errand is not null then public.hr_town_station_for(p_map, 'artisan', r.errand) end;
    if v_go is not null and r.errand_at + public.hr_town_visit_span(p_map, v_go) <= now() then v_go := null; end if;
    if v_kind = 'combat' or exists (select 1 from public.hunt_sessions h where h.user_id = r.user_id and h.slot = r.slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */) then
      -- A HUNTER IS NOT IN TOWN
      perform public.hr_town_release(r.user_id, r.slot);
      perform public.hr_town_seen_mark(r.user_id, r.slot, null);   -- TOWN-READ-ORDER (1685-town-read-order.sql): never waits long on its row
    elsif v_go is not null then
      -- HEARTH-ERRAND: THE ERRAND'S VISIT: the walk to the fire (from the hunt's arrival, back from one) and the throw, held by
      -- TOWN-VISIT; its end sets the body down at the job the pointer went back to (THE ENDED VISITS, below). In town from the press.
      v_from := case when r.from_hunt is not null then public.hr_town_back_at(p_map, r.user_id, r.slot, r.from_hunt) end;
      perform public.hr_town_seen_mark(r.user_id, r.slot, r.errand_at);
      perform public.hr_town_place(r.user_id, r.slot, p_map, v_go, 'visit', null, v_from);
    elsif r.from_hunt is not null then
      v_from := public.hr_town_back_at(p_map, r.user_id, r.slot, r.from_hunt);
      if public.hr_town_work_kind(v_kind) then
        -- BACK FROM A HUNT, RESUMING: at its activity's station, walking in from the arrival (from the Hearth, killed in it)
        perform public.hr_town_place(r.user_id, r.slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work', r.at, v_from);
      else
        -- BACK FROM A HUNT, IDLE: set down at its hunt's arrival (at the Hearth, killed in it), in town 30 s from the end (an open browser keeps it)
        perform public.hr_town_seen_mark(r.user_id, r.slot, r.ended_at);
        perform public.hr_town_place(r.user_id, r.slot, p_map, v_from, 'arrive', r.ended_at);
      end if;
    elsif public.hr_town_work_kind(v_kind) then
      -- A VISIT HOLDS: the throw first; its end (below, on a later read) sets the body down at this job's station
      if not exists (select 1 from public.town_bodies b where b.user_id = r.user_id and b.slot = r.slot and b.map_id = p_map
                       and b.why = 'visit' and b.visit_until > now()) then
        perform public.hr_town_place(r.user_id, r.slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work', r.at);
      end if;
    else
      -- IT STOPPED: it stays where it stands (it never walks on its own); only its pose changes
      update public.town_bodies set why = 'idle', changed_at = now()
       where user_id = r.user_id and slot = r.slot and station_id is not null and why = 'work';
    end if;
    v_n := v_n + 1;
  end loop;
  -- THE ENDED VISITS: a hero working a town job walks back to its job's station from where it stands; any other stays put
  for r in
    select b.user_id, b.slot from public.town_bodies b
     where b.map_id = p_map and b.why = 'visit' and b.visit_until <= now() and b.station_id is not null
       and (p_user is null or (b.user_id = p_user and b.slot = p_slot))
     order by b.visit_until, b.user_id, b.slot limit p_limit
  loop
    -- JOB-WALK (1358-job-walk.sql): the activity, or the open job's trade
    select d.kind, d.id into v_kind, v_id from public.hr_town_doing(r.user_id, r.slot) d;
    if found and public.hr_town_work_kind(v_kind)
       and not exists (select 1 from public.hunt_sessions h where h.user_id = r.user_id and h.slot = r.slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */) then
      perform public.hr_town_place(r.user_id, r.slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work');
    end if;
    -- placed elsewhere its hold is already gone; kept (or refused a stand) it stands where it is, its visit over
    update public.town_bodies set visit_until = null where user_id = r.user_id and slot = r.slot and why = 'visit';
    v_n := v_n + 1;
  end loop;
  return v_n;
end $function$;
