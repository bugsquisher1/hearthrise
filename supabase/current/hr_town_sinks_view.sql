-- supabase/current/hr_town_sinks_view.sql: hr_town_sinks_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_sinks_view

CREATE OR REPLACE FUNCTION public.hr_town_sinks_view(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_map text; v_mine jsonb; v_off jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'town_sinks', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_map := (select m.map_id from public.hr_town_maps m where m.main);
  if v_map is null then return jsonb_build_object('ok', false, 'error', 'catalogue_missing'); end if;
  -- THIS ACCOUNT'S POWDER still to burn, and the named flame it burns behind ("Your powder burns after the Rat King's Knot.")
  select jsonb_build_object('show', s.show_id, 'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint,
           'behind', (select f.item_id from public.hearth_flames f where f.map_id = s.map_id and f.ends_at > now() and f.starts_at < s.ends_at order by f.ends_at desc limit 1))
    into v_mine
    from public.town_shows s
   where s.user_id = v_uid and s.sink_id = 'powder' and s.ends_at > now()
   order by s.ends_at desc
   limit 1;
  -- HEARTH-OFFERINGS (1535-hearth-offerings.sql): `recent`, the last four flames that have started, newest first, and `queued`, the next ten that wait, soonest first.
  -- Fuels thrown in (`named`) and powders bought (`bought`) in the one order they burn in. Ids, never names; a hero that hides is nobody.
  with f as (
    (select 'named' as kind, h.flame, h.item_id as item, h.user_id, h.slot, h.starts_at, h.ends_at, false as waits, h.id
       from public.hearth_flames h where h.map_id = v_map and h.starts_at <= now() order by h.ends_at desc limit 4)
    union all
    (select 'bought', s.show_id, null, s.user_id, s.slot, s.starts_at, s.ends_at, false, s.id
       from public.town_shows s where s.map_id = v_map and s.sink_id = 'powder' and s.starts_at <= now() order by s.ends_at desc limit 4)
    union all
    (select 'named', h.flame, h.item_id, h.user_id, h.slot, h.starts_at, h.ends_at, true, h.id
       from public.hearth_flames h where h.map_id = v_map and h.ends_at > now() and h.starts_at > now() order by h.ends_at limit 10)
    union all
    (select 'bought', s.show_id, null, s.user_id, s.slot, s.starts_at, s.ends_at, true, s.id
       from public.town_shows s where s.map_id = v_map and s.sink_id = 'powder' and s.ends_at > now() and s.starts_at > now() order by s.ends_at limit 10)
  ), o as (
    select f.*, row_number() over (partition by f.waits order by case when f.waits then f.starts_at end, f.starts_at desc, f.kind, f.id desc) as n from f
  ), t as (
    select o.waits, o.n, jsonb_build_object('kind', o.kind, 'flame', o.flame, 'item', o.item,
             'by', case when coalesce(ps.presence_quiet, false) then null else left(public.hr_character_name(o.user_id, o.slot), 24) end,
             'from_ms', floor(extract(epoch from o.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from o.ends_at) * 1000)::bigint) as j
      from o left join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
     where o.n <= case when o.waits then 10 else 4 end
  )
  select jsonb_build_object('recent', coalesce(jsonb_agg(t.j order by t.n) filter (where not t.waits), '[]'::jsonb),
                            'queued', coalesce(jsonb_agg(t.j order by t.n) filter (where t.waits), '[]'::jsonb)) into v_off from t;
  -- HAVORA-REMEMBERS (1626-havora-remembers.sql): the last four rounds that have started, newest first; a hero that hides is nobody
  return jsonb_build_object('ok', true, 'rounds', (select coalesce(jsonb_agg(jsonb_build_object(
             'by', case when coalesce(ps.presence_quiet, false) or public.hr_social_quiet(s.user_id) then null else left(public.hr_character_name(s.user_id, s.slot), 24) end,
             'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint) order by s.ends_at desc, s.id desc), '[]'::jsonb)
      from (select t.id, t.user_id, t.slot, t.starts_at, t.ends_at from public.town_shows t
             where t.map_id = v_map and t.sink_id = 'round' and t.starts_at <= now() order by t.ends_at desc, t.id desc limit 4) s
      left join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot),
    'offerings', v_off, 'now_ms', floor(extract(epoch from now()) * 1000)::bigint,
    'hunting', public.hr_hunt_away_of(v_uid, p_slot) is not null,   -- IN-TOWN (2730-training-in-town.sql)
    'level', public.hr_level_of(v_uid, p_slot),
    'powder', public.hr_town_sink_quote(v_uid, v_map, 'powder') || jsonb_build_object('mine', v_mine),
    -- ROUND-BONUS (1629-round-bonus.sql): the hours each round of the day adds and when the account's hours end; null while the switch is off
    'round', public.hr_town_sink_quote(v_uid, v_map, 'round') || jsonb_build_object('bonus', (
      select jsonb_build_object('pm', k.bonus_pm, 'hours', to_jsonb(k.bonus_hours), 'until_ms',
               (select floor(extract(epoch from max(h.until_at)) * 1000)::bigint from public.account_round_hours h where h.user_id = v_uid and h.until_at > now()))
        from public.hr_sink_rules k where k.sink_id = 'round' and k.bonus_pm is not null and k.bonus_hours is not null and public.hr_feature_on('round_bonus', v_uid))),
    'crier', public.hr_town_crier_quote(v_uid));
end $function$;
