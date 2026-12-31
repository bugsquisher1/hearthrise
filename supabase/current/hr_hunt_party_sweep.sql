-- supabase/current/hr_hunt_party_sweep.sql: hr_hunt_party_sweep AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_sweep

CREATE OR REPLACE FUNCTION public.hr_hunt_party_sweep(p_limit integer DEFAULT 200)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- OWN-PARTY-STAYS (1388-own-party-stays.sql): a party of one account's heroes keeps its seats while the player is away (c_own_keep); the
-- heroes of one account that lapse out of a friend's party stay together in one of their own.
declare
  v_m record; v_n int := 0; v_o record; v_l record; v_own boolean; v_slots int[]; v_slot int; v_new uuid;
begin
  for v_m in
    select m.party_id, m.user_id, min(m.joined_at) as joined
      from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id and p.closed_at is null
     where not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and (h.ended_at is null or (h.after_done->>'state') = 'back' /* HERO-BACK (3602-hero-back.sql) */))
       and public.hr_party_last_seen(m.user_id, m.joined_at)
           <= now() - public.hr_party_seat_keep_of(m.party_id, m.user_id)   -- FRIENDS-STAY (1587-friends-stay-grouped.sql)
     group by m.party_id, m.user_id
     order by 3, 1, 2
     limit greatest(0, least(coalesce(p_limit, 200), 1000))
  loop
    perform 1 from public.hunt_parties where id = v_m.party_id and closed_at is null for update skip locked;
    continue when not found;
    -- Re-proved under the lock: still seated, still out of every hunt, still unseen (a friend's seats swept a moment ago leave an own party).
    v_own := public.hr_party_is_own(v_m.party_id, v_m.user_id);
    select array_agg(m.slot::int order by m.seat) into v_slots from public.hunt_party_members m
     where m.party_id = v_m.party_id and m.user_id = v_m.user_id
       and not exists (select 1 from public.hunt_sessions h where h.user_id = m.user_id and h.slot = m.slot and (h.ended_at is null or (h.after_done->>'state') = 'back' /* HERO-BACK (3602-hero-back.sql) */))
       and public.hr_party_last_seen(m.user_id, m.joined_at) <= now() - public.hr_party_seat_keep_of(m.party_id, m.user_id);
    continue when v_slots is null;
    foreach v_slot in array v_slots loop
      -- PARTY-TRUTH (2027-02-18-party-truth.sql): the seats left hear why one went (a hero that goes with it has nothing to hear).
      for v_o in select o.user_id, o.slot from public.hunt_party_members o
                  where o.party_id = v_m.party_id and not (o.user_id = v_m.user_id and o.slot = any (v_slots)) order by o.seat loop
        perform public.hr_party_notice(v_o.user_id, v_o.slot, 'dropped', v_m.user_id, v_slot);
      end loop;
      -- PARTY-ALONE (2027-05-11-party-alone.sql): a lost seat that leaves one seat (or none) and nothing to wait for closes the
      -- party with it, every seat in one statement (each hears it once); else it goes alone, as before.
      if not public.hr_party_close_if_alone(v_m.party_id, true, v_m.user_id, v_slot) then
        perform public.hr_party_drop(v_m.party_id, v_m.user_id, v_slot);
      end if;
      v_n := v_n + 1;
    end loop;
    if not v_own and cardinality(v_slots) > 1 then
      v_new := public.hr_party_open(v_m.user_id, v_slots[1]);
      foreach v_slot in array v_slots[2:] loop perform public.hr_party_seat_into(v_new, v_m.user_id, v_slot); end loop;
    end if;
  end loop;
  -- FRIENDS-STAY: a party in town whose leader is away past the ten minutes is led by a friend of its own who is here. Skip-locked: a verb in flight wins.
  for v_l in
    select p.id from public.hunt_parties p
      join public.hunt_party_members m on m.party_id = p.id and m.user_id = p.leader_user and m.slot = p.leader_slot
     where p.closed_at is null and public.hr_party_last_seen(m.user_id, m.joined_at) <= now() - public.hr_party_seat_keep()
       and exists (select 1 from public.hunt_party_members o where o.party_id = p.id and public.hr_party_lead_heir(m.user_id, o.user_id)
                      and public.hr_party_last_seen(o.user_id, o.joined_at) > now() - public.hr_party_away_after())
     order by p.created_at, p.id
     limit greatest(0, least(coalesce(p_limit, 200), 1000))
  loop
    perform 1 from public.hunt_parties where id = v_l.id and closed_at is null for update skip locked;
    continue when not found;
    if public.hr_party_lead_pass(v_l.id, public.hr_party_seat_keep()) then v_n := v_n + 1; end if;
  end loop;
  -- PARTY-ALONE: every party alone now closes: one whose hunt has since ended, whose invite was declined or ran out its hour,
  -- whose listing came down. Skip-locked; hr_party_close_if_alone re-proves it under the lock.
  for v_l in
    select p.id from public.hunt_parties p
     where p.closed_at is null and public.hr_party_alone(p.id)
     order by p.created_at, p.id
     limit greatest(0, least(coalesce(p_limit, 200), 1000))
  loop
    if public.hr_party_close_if_alone(v_l.id, false) then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end $function$;
