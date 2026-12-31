-- supabase/current/hr_party_notice.sql: hr_party_notice AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_notice

CREATE OR REPLACE FUNCTION public.hr_party_notice(p_user uuid, p_slot integer, p_kind text, p_actor uuid, p_actor_slot integer, p_hunt text DEFAULT NULL::text, p_risk text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql). A courtesy over a move already made: any failure degrades to "no notice",
  -- never to a refused party verb. The actor's own account already knows (party-intents.js re-reads its heroes).
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql): p_risk is hr_hunt_party_warn's alone; every other caller passes none.
  begin
    if p_user is null or p_slot is null or p_actor is null or p_actor_slot is null or p_user = p_actor then return; end if;
    delete from public.party_notices n where n.user_id = p_user and n.slot = p_slot
       and (n.at <= now() - public.hr_party_notice_keep(n.kind)
            or n.id in (select o.id from public.party_notices o where o.user_id = p_user and o.slot = p_slot order by o.at desc, o.id offset 15));
    insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot, hunt_id, risk)
      values (p_user, p_slot, p_kind, p_actor, p_actor_slot, p_hunt, p_risk);
  exception when others then
    raise warning 'hr_party_notice: not written for %/% (%)', p_user, p_slot, sqlerrm;
  end;
end $function$;
