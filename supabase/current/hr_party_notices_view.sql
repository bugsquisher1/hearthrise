-- supabase/current/hr_party_notices_view.sql: hr_party_notices_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_notices_view

CREATE OR REPLACE FUNCTION public.hr_party_notices_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
#variable_conflict use_column
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the newest eight of the last hour; the client shows each id once.
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql): 'risk', the stance a ground warning was asked on, else null.
  -- FAR-PICK (1115-far-pick-taken-back.sql): a ground warning stands while its leader leads this hero's party, and no longer than its line.
  return (select coalesce(jsonb_agg(x.j order by x.at desc, x.id), '[]'::jsonb) from (
    select n.id, n.at, jsonb_build_object('id', n.id, 'kind', n.kind, 'who', left(public.hr_character_name(n.actor_user, n.actor_slot), 24), 'hunt', n.hunt_id, 'risk', n.risk) as j
      from public.party_notices n
     where n.user_id = p_user and n.slot = p_slot and n.at > now() - public.hr_party_notice_keep(n.kind)
       and (n.kind <> 'ground_warn' or (n.at > now() - interval '2 minutes'
            and exists (select 1 from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id
                         where m.user_id = n.user_id and m.slot = n.slot and p.closed_at is null
                           and p.leader_user = n.actor_user and p.leader_slot = n.actor_slot)))
     order by n.at desc, n.id limit 8) x);
end $function$;
