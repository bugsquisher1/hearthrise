-- supabase/current/hr_hunt_analyzer_of.sql: hr_hunt_analyzer_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_analyzer_of

CREATE OR REPLACE FUNCTION public.hr_hunt_analyzer_of(p_user uuid, p_slot integer, p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_s public.hunt_sessions%rowtype;
  v_wall_h numeric; v_hunt_h numeric;
  v_party uuid[]; v_heroes int; v_from timestamptz; v_hunt_from timestamptz; v_party_h numeric;
  v_climb jsonb := '{}'::jsonb; v_climbs jsonb := '{}'::jsonb;
begin
  select * into v_s from public.hunt_sessions s
   where s.user_id = p_user and s.slot = p_slot and (p_session is null or s.id = p_session)
   order by s.entered_at desc, s.id limit 1;
  if not found then return null; end if;
  v_wall_h := greatest(extract(epoch from (coalesce(v_s.ended_at, now()) - v_s.entered_at)) / 3600.0, 0);
  v_hunt_h := greatest(extract(epoch from (least(coalesce(v_s.ended_at, v_s.settled_to), v_s.settled_to) - v_s.hunt_from)) / 3600.0, 0);
  -- THE PARTY: every session of this instance since the longest hunt that overlaps this one began, and the time they span (2981-party-clock.sql).
  select array_agg(h.id order by h.id), count(distinct (h.user_id, h.slot)), min(h.entered_at), min(h.hunt_from)
    into v_party, v_heroes, v_from, v_hunt_from from public.hunt_sessions h
   where h.instance_id = v_s.instance_id
     and h.entered_at <= coalesce(v_s.ended_at, now())
     -- PARTY-TOTALS (2127-party-totals.sql): an ended hunt counts the hunts that had ended by then (hr_hunt_view's party_ends), so its figures stand
     and (v_s.ended_at is null or h.ended_at <= v_s.ended_at)
     and coalesce(h.ended_at, now()) >= (select coalesce(min(o.entered_at), v_s.entered_at) from public.hunt_sessions o
                                          where o.instance_id = v_s.instance_id and o.entered_at <= coalesce(v_s.ended_at, now())
                                            and (v_s.ended_at is null or o.ended_at <= v_s.ended_at) and coalesce(o.ended_at, now()) >= v_s.entered_at);
  v_party_h := v_wall_h + greatest(coalesce(extract(epoch from (v_s.entered_at - v_from)) / 3600.0, 0), 0);
  -- CLIMB-GOLD (2960-climb-gold-live.sql): what a running climb's first landings paid, from the ledger, which the tally leaves out; the end report adds
  -- its own (hr_tower_section last.first_gold), so an ended hunt says nothing here
  if v_s.ended_at is null and exists (select 1 from public.tower_runs t where t.session_id = v_s.id) then
    select case when q.hero > 0 then jsonb_build_object('first_gold', q.hero, 'first_gold_h', case when v_wall_h * 60 >= 10 then round(q.hero / v_wall_h) end) else v_climb end,
           case when q.party > 0 then jsonb_build_object('first_gold', q.party, 'first_gold_h', case when v_party_h * 60 >= 10 then round(q.party / v_party_h) end) else v_climbs end
      into v_climb, v_climbs
      from (select coalesce(sum(l.gold) filter (where h.id = v_s.id), 0)::bigint as hero, coalesce(sum(l.gold), 0)::bigint as party
              from public.hunt_sessions h
              join public.player_ledger l on l.user_id = h.user_id and l.slot = h.slot and l.at >= h.entered_at and l.session_id = h.id and l.intent = 'tower_first'
             where h.id = any (coalesce(v_party, array[v_s.id]))) q;
  end if;
  return jsonb_build_object(
    'session', public.hr_hunt_view(v_s.id),
    'wall_ms', floor(v_wall_h * 3600000)::bigint, 'hunt_ms', floor(v_hunt_h * 3600000)::bigint,
    'hero', public.hr_hunt_stats_of(array[v_s.id], v_wall_h, p_user, p_slot) || v_climb,
    'party', public.hr_hunt_stats_of(coalesce(v_party, array[v_s.id]), v_party_h, null, null)
             || jsonb_build_object('heroes', greatest(v_heroes, 1),
                  'hunt_ms', floor((v_hunt_h + greatest(extract(epoch from (v_s.hunt_from - v_hunt_from)) / 3600.0, 0)) * 3600000)::bigint,
                  -- a kill counts for every hero there: the most any one hero counted is the party's
                  'room_kills', (select coalesce(max(k.n), 0) from (select sum(t.kills) as n from public.hunt_sessions h join public.hunt_session_tally t on t.session_id = h.id
                                    where h.id = any (v_party) group by h.user_id, h.slot) k)) || v_climbs,
    'bag', coalesce((select jsonb_agg(jsonb_build_object('item', b.item_id, 'loaded', b.qty_loaded, 'left', b.qty_left,
             'used', b.qty_loaded - b.qty_left, 'essential', b.essential, 'value', coalesce(v.unit, 0),
             'lasts_h', case when v_s.ended_at is null and v_hunt_h > 0 and b.qty_loaded > b.qty_left
                             then round(b.qty_left / ((b.qty_loaded - b.qty_left) / v_hunt_h), 2) end)
             order by b.item_id)
           from public.hunt_bag b left join public.hr_hunt_vendor_value v on v.item_id = b.item_id
          where b.session_id = v_s.id), '[]'::jsonb),
    'unseen', (select count(*) from public.hunt_session_events e where e.session_id = v_s.id and e.id > v_s.seen_event_id),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'session', e.session_id, 'type', e.type,
                          'at', e.at, 'data', e.data) order by e.id)
                        from (select x.* from public.hunt_sessions h join public.hunt_session_events x on x.session_id = h.id
                               where h.user_id = p_user and h.slot = p_slot
                               order by x.id desc limit 50) e), '[]'::jsonb));
end $function$;
