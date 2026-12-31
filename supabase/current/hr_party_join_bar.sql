-- supabase/current/hr_party_join_bar.sql: hr_party_join_bar AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_join_bar

CREATE OR REPLACE FUNCTION public.hr_party_join_bar(p_user uuid, p_slot integer, p_party uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PARTY-JOIN-WITH (1238-party-join-with.sql)
declare v_own uuid;
begin
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away_of(p_user, p_slot) is not null then return 'hunt_open'; end if;
  v_own := public.hr_hunt_party_of(p_user, p_slot);
  if v_own = p_party then return 'already_member'; end if;
  if v_own is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_own and m.user_id <> p_user) then
    return 'already_in_party'; end if;
  -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a hero at a trade job starts no hunt (1080), so its seat would hold the party in town.
  if exists (select 1 from public.trade_jobs j where j.user_id = p_user and j.slot = p_slot and j.settled_at is null) then return 'trade_job_open'; end if;
  return null;
end $function$;
