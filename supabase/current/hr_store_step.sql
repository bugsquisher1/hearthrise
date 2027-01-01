-- supabase/current/hr_store_step.sql: hr_store_step AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_store_step

CREATE OR REPLACE FUNCTION public.hr_store_step(p_instance uuid, p_user uuid, p_slot integer)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_inst uuid := p_instance;
  v_i    record;
  v_w    jsonb;
  v_step numeric;
  v_g    record;
  v_max  int := coalesce((select r.step_max from public.hr_danger_rules r where r.id), 1);
  v_lv   int;
begin
  -- STORE-STEP (1062-store-step.sql; src/core/wage.js depthStep, levelStep): the step a store use is priced at.
  if v_inst is null then
    select h.instance_id into v_inst from public.hunt_sessions h
     where h.user_id = p_user and h.slot = p_slot and h.ended_at is null order by h.hunt_from desc limit 1;
  end if;
  if v_inst is not null then
    select i.hunt_id, i.risk, i.danger, i.world into v_i from public.hunt_instances i where i.id = v_inst;
    -- ON THE SCALE: the stored world's step (the depth the window opens at; hr_danger_bound re-proves it), else the frozen start. A world
    -- off the scale on a frozen instance (a scaled window, a restart: hr_danger_world's empty risk) plays the tier, and so prices by Level.
    if found and v_i.risk is not null then
      v_w := public.hr_danger_world(v_i.world);
      if v_w is null or coalesce(v_w->>'risk', '') <> '' then
        v_step := case when v_w is not null and jsonb_typeof(v_w->'step') = 'number' then floor((v_w->>'step')::numeric) else v_i.danger end;
        -- DEPTH-LIMIT (1929-depth-limit.sql): past the ground's top the pay's ceiling rises a step a step, and the price with it (wage.js depthStep)
        select g.ref_step, s.ref_wage_step,
               r.gap_max + greatest(0, least(v_step - g.top_step, g.deep_steps * (r.depth_limit_max - r.depth_limit_min)))::int as gap_max into v_g
          from public.hr_danger_grounds g join public.hr_store_grounds s on s.hunt_id = g.hunt_id cross join public.hr_danger_rules r
         where g.hunt_id = v_i.hunt_id and r.id;
        -- the ground's reference depth in the wage's unit, one wage step a Danger step, no deeper than the pay's ceiling (gap_max)
        if found and v_step is not null then
          return least(v_max::numeric, greatest(1::numeric, v_g.ref_wage_step + least(v_step - v_g.ref_step, v_g.gap_max::numeric)))::int;
        end if;
      end if;
    end if;
  end if;
  -- OFF THE SCALE: the hero's Level (wage.js levelStep)
  select public.hr_char_level(ps.level_xp) into v_lv from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  return least(v_max, greatest(1, coalesce(v_lv, 1)));
end $function$;
