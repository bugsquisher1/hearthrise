-- supabase/current/hr_guide_freeze.sql: hr_guide_freeze AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_guide_freeze

CREATE OR REPLACE FUNCTION public.hr_guide_freeze()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_g text; v_n int;
  c_serves constant interval := interval '12 hours';   -- GUIDE-HIRE (2123-guide-hire.sql): the longest hunting day, from his setting out
begin
  -- PARTY-GUIDE (1369-party-guide.sql): a party's session on a ground that rolls Rares takes the party's guide along, at what he gives now.
  -- A solo session's instance is its own id: no party, one read, nothing written.
  if new.instance_id is null or new.instance_id = new.id or not public.hr_flag_on('party_guide') then return null; end if;
  if not exists (select 1 from public.hr_piece_grounds g where g.hunt_id = new.hunt_id and g.max_rank >= 1) then return null; end if;
  update public.party_guides p set started_at = coalesce(p.started_at, new.entered_at)
   where p.party_id = new.instance_id
     and (p.started_at is null or new.entered_at <= p.started_at + make_interval(mins => (select t.grace_min from public.hr_guide_terms t where t.id)))
   returning p.guide, p.shares into v_g, v_n;
  -- a hero who joins a hunt he is already out on
  if v_g is null then
    select p.guide, p.shares into v_g, v_n from public.party_guides p
     where p.party_id = new.instance_id and new.entered_at <= p.started_at + c_serves
       and exists (select 1 from public.hunt_sessions s join public.hunt_guides g on g.session_id = s.id
                    where s.instance_id = new.instance_id and s.ended_at is null and s.id <> new.id);
  end if;
  if v_g is null then return null; end if;
  -- the shares priced for this hero: bought with them seated, or at their Level or a higher one (a share with no entry was bought before 2123: everyone's)
  select v_n - count(*)::int into v_n from public.party_guides p, jsonb_array_elements(p.priced) x(e)
   where p.party_id = new.instance_id and public.hr_level_of(new.user_id, new.slot) > (x.e->>'level')::int
     and not exists (select 1 from public.hunt_party_members m where m.party_id = p.party_id and m.user_id = new.user_id and m.slot = new.slot
                       and x.e->'seats'->>(m.seat::text) = ((extract(epoch from m.joined_at) * 1000000)::bigint)::text);
  if v_n < 1 then return null; end if;
  insert into public.hunt_guides (session_id, user_id, guide, shares, luck_pm, xp_pm)
    select new.id, new.user_id, r.guide, v_n, r.luck_pm * v_n, r.xp_pm * v_n from public.hr_guides r where r.guide = v_g
    on conflict (session_id) do nothing;
  return null;
end $function$;
