-- supabase/current/hr_boss_call_plan.sql: hr_boss_call_plan AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_boss_call_plan

CREATE OR REPLACE FUNCTION public.hr_boss_call_plan(p_instance uuid, p_members jsonb, p_to timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_m record; v_stop jsonb := '{}'::jsonb; v_short text; v_p bigint; v_b bigint; v_f bigint; v_floor bigint;
begin
  if not exists (select 1 from public.hunt_instances i join public.hr_boss_calls c on c.hunt_id = i.hunt_id where i.id = p_instance) then return null; end if;
  begin
    if exists (select 1 from jsonb_array_elements(p_members) e
                where e.value->'hunt'->'ended'->>'reason' is distinct from 'boss_felled'
                   or (e.value->'hunt'->'ended'->>'at')::timestamptz is distinct from p_to) then return null; end if;
  exception when others then return null;
  end;
  if exists (select 1 from jsonb_array_elements(p_members) e
              left join public.hunt_sessions h on h.id = (e.value->>'session')::uuid
              where h.id is null or h.call_fights is null or h.call_fight >= h.call_fights) then return null; end if;
  for v_m in select h.id, h.user_id, h.slot, h.preset, h.settled_to, h.call_fee, h.call_stamina_ms
               from jsonb_array_elements(p_members) e join public.hunt_sessions h on h.id = (e.value->>'session')::uuid
              order by h.user_id, h.slot loop
    v_short := null;
    if public.hr_stamina_of(v_m.user_id, v_m.slot, v_m.settled_to) < v_m.call_stamina_ms then v_short := 'stamina'; end if;
    if v_m.call_fee > 0 then
      v_p := public.hr_purse_of(v_m.user_id);
      -- STORE-STEP (1062-store-step.sql): this fight's buys at the hero's store step, the price its settle charges (taken before any member lands)
      select coalesce(sum((x.value #>> '{}')::bigint * public.hr_store_price(q.basic_id, (select public.hr_store_step(p_instance, v_m.user_id, v_m.slot)))), 0) into v_b
        from jsonb_array_elements(p_members) e
        cross join lateral jsonb_each(case when jsonb_typeof(e.value->'hunt'->'buys') = 'object' then e.value->'hunt'->'buys' else '{}'::jsonb end) x
        join public.hr_hunt_basic_supplies q on q.basic_id = x.key
       where (e.value->>'user')::uuid = v_m.user_id and jsonb_typeof(x.value) = 'number' and (x.value #>> '{}') ~ '^[0-9]{1,9}$';
      select coalesce(sum(h.call_fee), 0) into v_f
        from jsonb_array_elements(p_members) e join public.hunt_sessions h on h.id = (e.value->>'session')::uuid
       where h.user_id = v_m.user_id;
      v_floor := greatest(0, coalesce((public.hr_hunt_supply_of(v_m.user_id, v_m.slot, v_m.preset)->>'gold_floor')::bigint, 0));
      -- END_ORDER: gold_out is ahead of stamina.
      if coalesce(v_p, 0) - v_b - v_f < v_floor then v_short := 'gold_out'; end if;
    end if;
    if v_short is not null then v_stop := v_stop || jsonb_build_object(v_m.user_id::text || ':' || v_m.slot::text, v_short); end if;
  end loop;
  return jsonb_build_object('next', v_stop = '{}'::jsonb, 'stop', v_stop, 'at', p_to);
end $function$;
