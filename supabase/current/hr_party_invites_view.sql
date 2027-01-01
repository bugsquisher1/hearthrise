-- supabase/current/hr_party_invites_view.sql: hr_party_invites_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_invites_view

CREATE OR REPLACE FUNCTION public.hr_party_invites_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
-- PARTY-PEOPLE (1651-party-people-names.sql): `share`, the seats a Join gives this account now (hr_party_join_share, the Join's own rule); `can`,
-- its heroes free to take one now (hr_party_join_bar); `bar`, why nobody could. The browser says who comes, so it names them.
-- FRIEND-JOINS (3263-friend-joins.sql): `from` is the inviting account's first hero, the name every friend row says, unless it hides from the reader.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select coalesce((select jsonb_agg(x.j order by x.created_at desc, x.id) from (
    select i.id, i.created_at, jsonb_build_object('id', i.id, 'party', i.party_id, 'hunt', p.hunt_id,
                                                  'risk', public.hr_party_hunt_risk(p.id),   -- HUNT-RISK (1911-party-hunt-risk.sql): of its running hunt
                                                  'from', case when public.hr_hero_shows_to(p_user, i.from_user, public.hr_social_slot(i.from_user)) then public.hr_social_name(i.from_user) else public.hr_character_name(i.from_user, i.from_slot) end,
                                                  'share', greatest(0, s.share), 'can', to_jsonb(s.can),
                                                  'bar', case when s.share < 1 then 'party_full'
                                                              when least(s.share, cardinality(s.can)) > s.free
                                                                   and exists (select 1 from public.hunt_sessions h where h.instance_id = p.id and h.ended_at is null)
                                                                then 'party_hunting' end) as j
      from public.hunt_party_invites i join public.hunt_parties p on p.id = i.party_id and p.closed_at is null
      -- the account's free heroes, read once: which party asks changes nothing but a seat already held in it
      cross join (select coalesce(array_agg(a.slot::int order by a.slot), '{}'::int[]) as slots from public.player_state a
                   where a.user_id = p_user and public.hr_party_join_bar(p_user, a.slot, null) is null
                     and exists (select 1 from public.hunt_party_invites w where w.to_user = p_user and w.to_slot = p_slot)) own
      cross join lateral (select public.hr_party_join_share(p.id, i.from_user, i.from_slot, p_user) as share,
                                 p.max_size - (select count(*)::int from public.hunt_party_members m where m.party_id = p.id) as free,
                                 array(select c from unnest(own.slots) c where not exists (select 1 from public.hunt_party_members m
                                         where m.party_id = p.id and m.user_id = p_user and m.slot = c) order by c) as can) s
     where i.to_user = p_user and i.to_slot = p_slot and i.created_at > now() - public.hr_party_invite_ttl()
       and not public.hr_social_blocked(p_user, i.from_user)   -- HUNT-RISK: a blocked player is told nothing of the party
     order by i.created_at desc, i.id limit 16) x), '[]'::jsonb)
   where exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot)
  ) as hr_q(v) limit 1);
end
$function$;
