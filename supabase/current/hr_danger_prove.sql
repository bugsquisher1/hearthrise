-- supabase/current/hr_danger_prove.sql: hr_danger_prove AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_danger_prove

CREATE OR REPLACE FUNCTION public.hr_danger_prove(p_instance uuid, p_world text, p_window_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_i  public.hunt_instances%rowtype;
  v_r  public.hr_danger_rules%rowtype;
  v_w  jsonb;
  v_step int; v_top int; v_climb int; v_deep int;
begin
  -- DANGER-SCALE (1056-danger-scale.sql; lane/danger-bound-fix: the world this window ends on, against this window's climb)
  select * into v_i from public.hunt_instances i where i.id = p_instance;
  if not found or v_i.risk is null then return null; end if;
  select * into v_r from public.hr_danger_rules r where r.id;
  if not found then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_danger_rules')); end if;
  if not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_danger_grounds', 'hunt', v_i.hunt_id)); end if;
  -- the highest step accepted before this window: every stored world was proved by the settle that stored it (the frozen start before
  -- the first), so the window opened at or under it
  v_top := coalesce(v_i.danger_top, v_i.danger, 0);
  -- THE MOST A WINDOW CAN CLIMB: a climb is clean_run CLEARED pulls (danger.js pullEnds), each followed by a regroup of at least regroup_ms
  -- (pull-cycle.js), so at most window / (clean_run x regroup_ms) + 1 climbs of at most climb_max steps (the first may use a run carried in)
  v_climb := v_r.climb_max * (greatest(p_window_ms, 0) / (v_r.clean_run * v_r.regroup_ms) + 1)::int;
  v_step := v_top;
  v_w := public.hr_danger_world(p_world);
  if v_w is not null then
    -- a world off the scale on a frozen instance (a scaled window, a restart) plays the tier: the tier's bounds
    if coalesce(v_w->>'risk', '') = '' then return jsonb_build_object('instance', p_instance, 'tier', true); end if;
    if not exists (select 1 from public.hr_danger_stances s join public.hr_danger_stances f on f.risk = v_i.risk
                    where s.risk = v_w->>'risk' and s.rank <= f.rank) then
      perform public.hr_reject('danger_risk', jsonb_build_object('frozen', v_i.risk, 'world', v_w->'risk')); end if;
    if jsonb_typeof(v_w->'step') <> 'number' or (v_w->>'step')::numeric <> floor((v_w->>'step')::numeric)
       or (v_w->>'step')::numeric < 0 or (v_w->>'step')::numeric > v_r.step_max then
      perform public.hr_reject('danger_step', jsonb_build_object('step', v_w->'step', 'max', v_r.step_max)); end if;
    v_step := (v_w->>'step')::int;
    -- DEPTH-LIMIT (1929-depth-limit.sql): no step past the deepest its own Risk may stand at, under the limit this hunt froze. A hunt still on the Risk
    -- it froze may stand where a settle already took it, so a later file that lowers the ground's top never refuses a hunt open past it
    v_deep := greatest(public.hr_danger_deepest(v_i.hunt_id, v_w->>'risk', v_i.depth_limit), case when v_w->>'risk' = v_i.risk then v_top end);
    if v_deep is null or v_step > v_deep then
      perform public.hr_reject('danger_deep', jsonb_build_object('step', v_step, 'deepest', v_deep, 'risk', v_w->'risk', 'limit', v_i.depth_limit)); end if;
    if v_step > v_top + v_climb then
      perform public.hr_reject('danger_climb', jsonb_build_object('step', v_step, 'top', v_top, 'window_ms', p_window_ms, 'climb', v_climb)); end if;
    if v_step > v_top then
      update public.hunt_instances set danger_top = v_step where id = p_instance and coalesce(danger_top, -1) < v_step;
    end if;
  end if;
  -- the highest step any monster of this window can have stood at: the ceiling it opened under, climbed at most the window's climb
  return jsonb_build_object('instance', p_instance, 'step', v_step, 'top', greatest(v_top, v_step), 'hi', least(v_r.step_max, v_top + v_climb, greatest(v_top, public.hr_danger_deepest(v_i.hunt_id, v_i.risk, v_i.depth_limit))));
end $function$;
