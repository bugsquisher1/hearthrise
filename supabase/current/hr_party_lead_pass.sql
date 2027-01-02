-- supabase/current/hr_party_lead_pass.sql: hr_party_lead_pass AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_party_lead_pass

CREATE OR REPLACE FUNCTION public.hr_party_lead_pass(p_party uuid, p_after interval, p_user uuid DEFAULT NULL::uuid, p_slot integer DEFAULT NULL::integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- FRIENDS-STAY (1587-friends-stay-grouped.sql)
declare v_p public.hunt_parties%rowtype; v_from record; v_to record; v_m record; v_risk text; v_room text; v_default text;
begin
  select * into v_p from public.hunt_parties where id = p_party and closed_at is null for update;
  if not found or exists (select 1 from public.hunt_sessions h where h.instance_id = p_party and h.ended_at is null) then return false; end if;
  select m.user_id, m.slot, m.joined_at into v_from from public.hunt_party_members m
   where m.party_id = p_party and m.user_id = v_p.leader_user and m.slot = v_p.leader_slot;
  if v_from.user_id is null or public.hr_party_last_seen(v_from.user_id, v_from.joined_at) > now() - p_after then return false; end if;
  select m.user_id, m.slot into v_to from public.hunt_party_members m
   where m.party_id = p_party and public.hr_party_lead_heir(v_from.user_id, m.user_id) and (p_user is null or (m.user_id = p_user and m.slot = p_slot))
     and public.hr_party_last_seen(m.user_id, m.joined_at) > now() - public.hr_party_away_after()
   order by m.seat limit 1;
  if v_to.user_id is null then return false; end if;
  update public.hunt_parties set leader_user = v_to.user_id, leader_slot = v_to.slot, lead_pin_user = null, lead_pin_slot = null where id = p_party;
  -- THE PARTY KEEPS ITS RISK: never above the old leader's, on the plan every ground reads and on this ground's own room.
  select r.default_risk into v_default from public.hr_danger_rules r where r.id;
  -- ONE-DEPTH-RULE (3600-one-depth-rule.sql): ...and its Depth: a deeper limit of the new leader's comes down to the old one's, and the Risk follows it
  update public.hero_plans hp set depth_limit = f.lim
    from (select coalesce((select o.depth_limit from public.hero_plans o where o.user_id = v_from.user_id and o.slot = v_from.slot), r.depth_limit_start) as lim, r.depth_limit_start as std
            from public.hr_danger_rules r where r.id) f
   where hp.user_id = v_to.user_id and hp.slot = v_to.slot and coalesce(hp.depth_limit, f.std) > f.lim;
  if found then update public.player_state set version = version + 1, updated_at = now() where user_id = v_to.user_id and slot = v_to.slot; end if;
  select f.risk into v_risk
    from (select coalesce((select hp.risk from public.hero_plans hp where hp.user_id = v_from.user_id and hp.slot = v_from.slot), v_default) as risk) f
    join public.hr_danger_stances fs on fs.risk = f.risk
    join public.hr_danger_stances ts on ts.risk = coalesce((select hp.risk from public.hero_plans hp where hp.user_id = v_to.user_id and hp.slot = v_to.slot), v_default)
   where ts.rank > fs.rank;
  if v_risk is not null then
    insert into public.hero_plans as hp (user_id, slot, risk) values (v_to.user_id, v_to.slot, v_risk)
      on conflict (user_id, slot) do update set risk = excluded.risk; end if;
  select fs.risk into v_room from public.hr_danger_stances fs, public.hr_danger_stances ts
   where fs.risk = public.hr_room_risk_of(v_from.user_id, v_from.slot, v_p.hunt_id) and ts.risk = public.hr_room_risk_of(v_to.user_id, v_to.slot, v_p.hunt_id)
     and ts.rank > fs.rank;
  if v_room is not null then
    insert into public.hero_plans as hp (user_id, slot, room_risk) values (v_to.user_id, v_to.slot, jsonb_build_object(v_p.hunt_id, v_room))
      on conflict (user_id, slot) do update set room_risk = coalesce(hp.room_risk, '{}'::jsonb) || excluded.room_risk; end if;
  if v_risk is not null or v_room is not null then
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_to.user_id and slot = v_to.slot; end if;
  perform public.hr_party_notice(v_to.user_id, v_to.slot, 'lead', v_from.user_id, v_from.slot);
  for v_m in select m.user_id, m.slot from public.hunt_party_members m where m.party_id = p_party and m.user_id <> v_to.user_id order by m.seat loop
    perform public.hr_party_notice(v_m.user_id, v_m.slot, 'led', v_to.user_id, v_to.slot);
  end loop;
  return true;
end $function$;
