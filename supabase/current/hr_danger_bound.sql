-- supabase/current/hr_danger_bound.sql: hr_danger_bound AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_danger_bound

CREATE OR REPLACE FUNCTION public.hr_danger_bound(p_instance uuid, p_user uuid, p_slot integer, p_window_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_p  jsonb;
  v_r  public.hr_danger_rules%rowtype;
  v_g  public.hr_danger_grounds%rowtype;
  v_lv int; v_xp bigint;
begin
  -- DANGER-SCALE (1056-danger-scale.sql)
  begin v_p := nullif(current_setting('hr.danger_window', true), '')::jsonb; exception when others then v_p := null; end;
  if v_p is null or v_p->>'instance' is distinct from p_instance::text then
    perform public.hr_reject('danger_unproved', jsonb_build_object('instance', p_instance)); end if;
  if v_p ? 'tier' then return null; end if;
  select * into v_r from public.hr_danger_rules r where r.id;
  if not found then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_danger_rules')); end if;
  select g.* into v_g from public.hunt_instances i join public.hr_danger_grounds g on g.hunt_id = i.hunt_id where i.id = p_instance;
  if not found then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_danger_grounds', 'instance', p_instance)); end if;
  v_lv := public.hr_char_level((select ps.level_xp from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot));
  v_xp := greatest(public.hr_danger_level_xp_max(v_lv), public.hr_danger_level_xp_max(greatest(1, v_lv - 1)),
                   public.hr_danger_level_xp_max(greatest(1, v_lv - 2)));
  v_xp := ceil(v_xp * v_g.boss_xp_pm / 1000.0)::bigint;  -- BOSS-XP-BOUND (1612-boss-xp-bound.sql): a walking boss's kill
  -- HERO-BACK (3602-hero-back.sql): the ceilings of XP and gold past Depth 35 (src/data/danger.js DEEP.rows; core/hunt/danger.js mostKillXp, coinDepthRatio)
  v_xp := ceil(v_xp * power(1 + coalesce(v_r.deep_more_xp_ppm, 0) / 1000000.0, greatest(0, (v_p->>'hi')::int - v_g.top_step - coalesce(v_r.deep_from_step, 0))))::bigint;
  return jsonb_build_object('step', (v_p->>'step')::int, 'top', (v_p->>'top')::int,
    'hp_pm', ceil(1000 * power(1 + v_r.power_step_ppm / 1000000.0, (v_p->>'hi')::int) * v_g.share_pm_max / 1000.0),
    -- (a bigint: at the last Depth Limit, 500, it is past an int)
    'coin_pm', ceil(v_g.coin_pm_max * power(1 + coalesce(v_r.deep_more_coin_ppm, 0) / 1000000.0, greatest(0, (v_p->>'hi')::int - v_g.top_step - coalesce(v_r.deep_from_step, 0))))::bigint, 'level_xp_max', ceil(v_xp * v_g.kill_xp_pm / 1000.0)::bigint);  -- WORLD-BOSS (1562-world-boss.sql): kill_xp_pm
end $function$;
