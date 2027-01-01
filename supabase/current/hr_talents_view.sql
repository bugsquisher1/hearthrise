-- supabase/current/hr_talents_view.sql: hr_talents_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_talents_view

CREATE OR REPLACE FUNCTION public.hr_talents_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare s jsonb; v_lv int;
begin
  -- TALENT-ROADS (1946): the envelope section `talents`; null while the switch is off, or for no hero. `asks`: auto-spend was never chosen, so
  -- the client asks at the first point, with `refunded`, the points this file gave back. `made`: the free new builds used, a weapon type. The saved builds themselves are hr_talent_builds.
  if not coalesce((select c.live from public.hr_talent_config c where c.id), false) then return null; end if;
  s := public.hr_talent_now(p_user, p_slot);
  if s is null then return null; end if;
  v_lv := (s->>'level')::int;
  return jsonb_build_object('live', true, 'level', v_lv, 'hand', s->'hand', 'auto', coalesce((s->>'auto')::boolean, false), 'asks', s->>'auto' is null and v_lv >= 2,
    'refunded', case when s->>'auto' is null then coalesce((select l.n from public.hero_talent_log l where l.user_id = p_user and l.slot = p_slot and l.verb = 'refund' limit 1), 0) else 0 end,
    'points', jsonb_build_object('road', public.hr_talent_road_points(v_lv), 'hearth', public.hr_talent_hearth_points(v_lv), 'both', public.hr_talent_both_points(v_lv)),
    'weapons', s->'weapons', 'hearth', s->'hearth', 'favored', s->'favored', 'expertise', (select t.expertise from public.hero_talents t where t.user_id = p_user and t.slot = p_slot), 'made', s->'made', 'active', s->'active',
    'builds', (select count(*) from public.hero_talent_builds b where b.user_id = p_user and b.slot = p_slot), 'reset', public.hr_talent_reset_quote(p_user, p_slot));
end $function$;
