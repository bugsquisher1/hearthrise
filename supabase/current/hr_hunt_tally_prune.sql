-- supabase/current/hr_hunt_tally_prune.sql: hr_hunt_tally_prune AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_tally_prune

CREATE OR REPLACE FUNCTION public.hr_hunt_tally_prune(p_limit integer DEFAULT 20000)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_n bigint;
begin
  with doomed as (
    select t.session_id
      from public.hunt_session_tally t
      join public.hunt_sessions s on s.id = t.session_id
     where t.updated_at < now() - interval '30 days'
       and s.ended_at < now() - interval '30 days'
       and exists (select 1 from public.hunt_sessions n where n.user_id = s.user_id and n.slot = s.slot and n.entered_at > s.entered_at)
       -- (a party's card reads every member's tally of that hunt, so it stays while the hunt is any of theirs' newest)
       and not exists (select 1 from public.hunt_sessions m where m.instance_id = s.instance_id and not exists (
             select 1 from public.hunt_sessions n where n.user_id = m.user_id and n.slot = m.slot and n.entered_at > m.entered_at))
       -- (hr_training_section reads what the hero's newest training gained, however many hunts came after it)
       and not (exists (select 1 from public.hr_training_grounds g where g.hunt_id = s.hunt_id)
                and not exists (select 1 from public.hunt_sessions n join public.hr_training_grounds g on g.hunt_id = n.hunt_id
                                 where n.user_id = s.user_id and n.slot = s.slot and n.ended_at > s.ended_at))
     limit greatest(1, least(coalesce(p_limit, 20000), 200000))
  )
  delete from public.hunt_session_tally t using doomed d where t.session_id = d.session_id;
  get diagnostics v_n = row_count;
  perform public.hr_hunt_rooms_prune(p_limit);   -- HUNTS-KEPT (2261-hunts-nobody-keeps.sql)
  delete from public.death_replays r where r.kept_at < now() - interval '7 days';   -- DEATH-REPLAY (2700-death-replay.sql)
  delete from public.arena_fights f where f.at < now() - interval '14 days';   -- ARENA (3200-arena.sql)
  return v_n;
end $function$;
