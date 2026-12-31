-- supabase/current/hr_players_online_counts.sql: hr_players_online_counts AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_players_online_counts

CREATE OR REPLACE FUNCTION public.hr_players_online_counts(p_users uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- BY-ACTIVITY (2027-05-05-players-online-by-activity.sql): THE ONE RULE of who is counted and on which line (the file's header).
  -- PLAYERS (1114-players-online-accounts.sql): 'players', the accounts those heroes belong to, from the same rows.
  c_online constant interval := interval '75 seconds';   -- open in a client: stamped within (hr_social_state's window)
  v jsonb;
begin
  select jsonb_build_object(
           'n',         count(*),
           'players',   count(distinct x.u),
           'hunting',   count(*) filter (where x.k = 'hunting'),
           'tower',     count(*) filter (where x.k = 'tower'),
           'gathering', count(*) filter (where x.k = 'gathering'),
           'crafting',  count(*) filter (where x.k = 'crafting'),
           'training',  count(*) filter (where x.k = 'training'),
           'hearth',    count(*) filter (where x.k = 'hearth'),
           'town',      count(*) filter (where x.k = 'town'))
    into v
    -- THREE DISJOINT ARMS, each source read once, all in this statement's one snapshot: a character is in exactly one (an open
    -- session is one a character, hunt_sessions_one_open; a job excludes an open session; a stamp needs idle and no session).
    from (-- (1) AN OPEN SESSION: its ground says the line (the instance's mode, frozen by the server at its start)
          select case when t.hunt_id is not null then 'training'
                      when i.session_mode = 'tower' then 'tower'
                      else 'hunting' end as k, h.user_id as u
            from public.hunt_sessions h
            left join public.hunt_instances i on i.id = h.instance_id
            left join public.hr_training_grounds t on t.hunt_id = h.hunt_id
           where h.ended_at is null and (p_users is null or h.user_id = any (p_users))
          union all
          -- (2) A JOB: a pointer other than idle, no open session (a pointer this file does not name counts in town, never dropped)
          select case when ps.active_kind = 'combat' then 'hunting'
                      when ps.active_kind = 'gather' then 'gathering'
                      when ps.active_kind = 'artisan' and a.req_skill = 'inner_flame' then 'hearth'
                      when ps.active_kind = 'artisan' then 'crafting'
                      else 'town' end, ps.user_id
            from public.player_state ps
            left join public.hr_activities a on a.kind = ps.active_kind and a.activity_id = ps.active_id
           where ps.active_kind <> 'idle' and (p_users is null or ps.user_id = any (p_users))
             and not exists (select 1 from public.hunt_sessions h2 where h2.user_id = ps.user_id and h2.slot = ps.slot and h2.ended_at is null)
          union all
          -- WORKING-HEROES (1425-working-heroes.sql): (2b) A TRADE JOB: idle, an open job not yet run out, no open session
          select case when k.stage = 'gather' then 'gathering' else 'crafting' end, ps.user_id
            from public.player_state ps
            join public.trade_jobs j on j.user_id = ps.user_id and j.slot = ps.slot and j.settled_at is null and j.ends_at > now()
            left join public.hr_trade_kinds k on k.kind = j.kind
           where ps.active_kind = 'idle' and (p_users is null or ps.user_id = any (p_users))
             and not exists (select 1 from public.hunt_sessions h4 where h4.user_id = ps.user_id and h4.slot = ps.slot and h4.ended_at is null)
          union all
          -- (3) OPEN IN A CLIENT: a stamp inside the window, idle, no open session, not appearing offline
          select 'town', cp.user_id
            from public.character_presence cp
            join public.player_state ps on ps.user_id = cp.user_id and ps.slot = cp.slot
           where cp.seen_at > now() - c_online and cp.seen_at <= now() + interval '60 seconds'
             and ps.active_kind = 'idle' and not ps.presence_quiet and (p_users is null or cp.user_id = any (p_users))
             and not exists (select 1 from public.hunt_sessions h3 where h3.user_id = cp.user_id and h3.slot = cp.slot and h3.ended_at is null)
             and not exists (select 1 from public.trade_jobs j3 where j3.user_id = cp.user_id and j3.slot = cp.slot and j3.settled_at is null and j3.ends_at > now())
         ) x(k, u);
  return v;
end $function$;
