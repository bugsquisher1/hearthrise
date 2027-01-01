-- supabase/current/hr_hunt_view.sql: hr_hunt_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_view

CREATE OR REPLACE FUNCTION public.hr_hunt_view(p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- DENSITY-HOME (2026-11-17-hunt-density-home.sql): `forfeit`, the session ended by the refused-window rule.
  -- FORFEIT-DURABLE (2026-11-20-hunt-forfeit-durable.sql): read from the session row (hr_hunt_forfeit sets it;
  -- its CHECK keeps it to an ended `server`/`left` session), never from the pruned ledger.
  select jsonb_build_object(
    'id', s.id, 'hunt', s.hunt_id, 'prev', s.prev_session_id, 'preset', s.preset,
    'hours_limit', s.hours_limit,
    'entered_at', s.entered_at, 'hunt_from', s.hunt_from, 'settled_to', s.settled_to,
    'instance', s.instance_id, 'unit', s.unit_id, 'seat', s.seat,
    'leave_at', s.leave_at, 'change_at', s.change_at, 'change_to', s.change_to,
    'ended_at', s.ended_at, 'end_reason', s.end_reason,
    'forfeit', s.forfeit,
    -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): a cascade end names the member whose own end at the same
    -- instant sent this hero home (its death for party_member_died), from the server's rows; else null.
    'end_by', case when s.end_reason in ('party_member_died', 'party_member_left') then (
      select public.hr_character_name(o.user_id, o.slot) from public.hunt_sessions o
       where o.instance_id = s.instance_id and o.id <> s.id and o.ended_at = s.ended_at
         and o.end_reason not in ('party_member_died', 'party_member_left')
       order by (o.end_reason = 'died') = (s.end_reason = 'party_member_died') desc, o.seat, o.id limit 1) end,
    -- PARTY-TRUTH (2027-02-18-party-truth.sql): what ended that member (stamina, left, gold_out ...), the same row's reason.
    'end_by_why', case when s.end_reason in ('party_member_died', 'party_member_left') then (
      select o.end_reason from public.hunt_sessions o
       where o.instance_id = s.instance_id and o.id <> s.id and o.ended_at = s.ended_at
         and o.end_reason <> all (array['party_member_died', 'party_member_left'])
       order by (o.end_reason = 'died') = (s.end_reason = 'party_member_died') desc, o.seat, o.id limit 1) end,
    'home_at',
    case when s.ended_at is not null then s.ended_at + make_interval(secs => coalesce(
      (select travel_s from public.hr_hunt_travel t where t.hunt_id = s.hunt_id), 0)) end,
    'seen_event_id', s.seen_event_id, 'version', s.version,
    'phase', case when s.ended_at is not null then 'ended'
                  when s.leave_at is not null or s.change_at is not null then 'leaving'
                  when now() < s.hunt_from then 'walking' else 'hunting' end,
    'bag', coalesce((select jsonb_agg(jsonb_build_object('item', b.item_id, 'loaded', b.qty_loaded,
                       'left', b.qty_left, 'essential', b.essential) order by b.item_id)
                     from public.hunt_bag b where b.session_id = s.id), '[]'::jsonb),
    'tally', (select jsonb_build_object('kills', t.kills, 'xp', t.xp, 'coins', t.coins, 'loot', t.loot,
                       'supplies', t.supplies, 'deaths', t.deaths, 'paid_ms', t.paid_ms,
                       'bought', t.bought, 'supply_gold', t.supply_gold) || case when t.fight is null then '{}'::jsonb else jsonb_build_object('fight', t.fight) end
                       -- REPORT-NUMBERS (1532-hunt-report-numbers.sql): the hero's own damage dealt, healing done and damage taken, and the creatures it had
                       -- never killed before this hunt (no key when none)
                       || jsonb_build_object('dealt', coalesce((t.dealt->>'total')::bigint, 0), 'healed', coalesce((t.healed->>'total')::bigint, 0),
                                             'taken', coalesce((t.taken->>'total')::bigint, 0))
                       || case when cardinality(t.first_kills) > 0 then jsonb_build_object('first_kills', to_jsonb(t.first_kills)) else '{}'::jsonb end
                       -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): the loot that went to Storage, the bag having no space (no key when none)
                       || case when t.stored = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('stored', t.stored) end
                       || case when coalesce(t.xp_event, 0) > 0 then jsonb_build_object('xp_event', t.xp_event) else '{}'::jsonb end -- LIVE-EVENTS (2027-03-22-live-events.sql) -- CALL-OUT (2027-03-12-boss-call.sql)
                       -- HUNT-REPORT (1053-hunt-report.sql): the report's counters once the session has any, with the damage by ability
                       -- and the healing by source its rules block reads each slot's share from (GR-66: the share is free)
                       || case when t.report = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('report', t.report || jsonb_build_object(
                            'dealt', coalesce(t.dealt->'byAbility', '{}'::jsonb), 'healed', coalesce(t.healed->'bySource', '{}'::jsonb))
                            -- DANGER-FALLS (1057-danger-falls.sql): each fall back names its hero's character, the one that held that seat of this
                            -- instance at the fall's instant (the server's names, never the edge's); a fall with no seat names nobody
                            || case when jsonb_typeof(t.report->'falls') is distinct from 'array' then '{}'::jsonb else jsonb_build_object('falls', (
                                 select coalesce(jsonb_agg(f.e || case when f.e ? 'hero' then jsonb_strip_nulls(jsonb_build_object('name', (
                                          select public.hr_character_name(o.user_id, o.slot) from public.hunt_sessions o
                                           where o.instance_id = s.instance_id and o.seat = (f.e->>'hero')::int
                                             and o.entered_at <= to_timestamp((f.e->>'at')::double precision / 1000)
                                           order by o.entered_at desc, o.id limit 1))) else '{}'::jsonb end order by f.n), '[]'::jsonb)
                                   from jsonb_array_elements(t.report->'falls') with ordinality f(e, n))) end
                            -- THE LEDGER (19-power-ledger L7, folded in while staged): `seats` { seat: name }, each seat that took damage named
                            -- by the character that held it last in this instance (the server's names, never the edge's)
                            || case when jsonb_typeof(t.report->'took') is distinct from 'object' then '{}'::jsonb else jsonb_build_object('seats', (
                                 select coalesce(jsonb_object_agg(k.seat, k.name) filter (where k.name is not null), '{}'::jsonb) from (
                                   select q.key as seat, (select public.hr_character_name(o.user_id, o.slot) from public.hunt_sessions o
                                          where o.instance_id = s.instance_id and o.seat = q.key::int
                                            and (s.ended_at is null or o.entered_at <= s.ended_at)   -- PARTY-TOTALS (2127-party-totals.sql): by the hunt's end
                                          order by o.entered_at desc, o.id limit 1) as name
                                     from jsonb_object_keys(t.report->'took') q(key) where q.key ~ '^[0-9]$') k)) end) end
              from public.hunt_session_tally t where t.session_id = s.id))
    -- CALL-SERIES (2027-04-24-boss-call-series.sql): a Call out series, the server's own count and bill; no other hunt gains a key.
    || case when s.call_fights is null then '{}'::jsonb else jsonb_build_object('call', jsonb_build_object(
         'fights', s.call_fights, 'fight', s.call_fight, 'won', s.call_won, 'fee', s.call_fee, 'stamina_ms', s.call_stamina_ms,
         'paid_gold', s.call_fight::bigint * s.call_fee, 'paid_stamina_ms', s.call_fight::bigint * s.call_stamina_ms)) end
    -- FALL-TOGETHER (1913-party-fall-together.sql): an ended hunt in company names the other heroes of the same hunt that had left by then, in order: who, why (an
    -- end reason), when, and how long after its own hunt began. What a party's view shows of a companion's end while the party hunts on.
    || case when s.ended_at is null then '{}'::jsonb else coalesce((
         select jsonb_build_object('party_ends', jsonb_agg(jsonb_build_object('name', public.hr_character_name(e.user_id, e.slot), 'why', e.end_reason,
                  'at', e.ended_at, 'ms', greatest(0, floor(extract(epoch from (e.ended_at - e.hunt_from)) * 1000))::bigint) order by e.ended_at, e.seat, e.id))
           from (select o.* from public.hunt_sessions o
                  where o.instance_id = s.instance_id and o.hunt_id = s.hunt_id and (o.user_id, o.slot) is distinct from (s.user_id, s.slot)
                    and o.ended_at <= s.ended_at and o.ended_at > s.entered_at and o.end_reason <> 'changed'
                  order by o.ended_at desc, o.id limit 8) e
         having count(*) > 0), '{}'::jsonb) end
    -- DANGER-FALLS (1057-danger-falls.sql): the stance and step an ended hunt on the Danger scale stood at (1056's end stamp); off it, no key
    || case when s.danger_end is null then '{}'::jsonb else jsonb_build_object('risk_end', s.risk_end, 'danger_end', s.danger_end) end
  from public.hunt_sessions s where s.id = p_session
  ) as hr_q(v) limit 1);
end
$function$;
