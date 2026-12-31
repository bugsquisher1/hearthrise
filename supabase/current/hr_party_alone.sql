-- supabase/current/hr_party_alone.sql: hr_party_alone AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_alone

CREATE OR REPLACE FUNCTION public.hr_party_alone(p_party uuid, p_less_user uuid DEFAULT NULL::uuid, p_less_slot integer DEFAULT NULL::integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  -- PARTY-ALONE (2027-05-11-party-alone.sql): an open party that, not counting the seat named (one about to go), has no seat
  -- left, or one seat and nothing to wait for: no hunt open in its instance, no invite inside its hour (NO-PARTY-FINDER, 1059: no listing to wait for).
  select coalesce((
    select case when c.n = 0 then true
                else c.n = 1
                     and not exists (select 1 from public.hunt_sessions h where h.instance_id = p.id and (h.ended_at is null or (h.after_done->>'state') = 'back' /* HERO-BACK (3602-hero-back.sql) */))
                     and not exists (select 1 from public.hunt_party_invites i
                                      where i.party_id = p.id and i.created_at > now() - public.hr_party_invite_ttl()) end
      from public.hunt_parties p
      cross join lateral (select count(*)::int as n from public.hunt_party_members m
                           where m.party_id = p.id and (m.user_id, m.slot) is distinct from (p_less_user, p_less_slot)) c
     where p.id = p_party and p.closed_at is null), false)
$function$;
