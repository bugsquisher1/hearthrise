-- supabase/current/hr_trade_jobs_view.sql: hr_trade_jobs_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_jobs_view

CREATE OR REPLACE FUNCTION public.hr_trade_jobs_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_job jsonb; v_open public.trade_jobs%rowtype; v_end timestamptz; v_full jsonb;
begin
  -- WORK-BENCHES (1502-work-benches.sql): a running job is bounded at its own pace
  -- WORK-SWITCH (1681-work-switch-marker.sql): lit, the section says so (`benches`); dark, it is byte for byte what it was
  -- K1 (1073-k1-job-slice.sql): THE SECTION `trade_jobs` (header §7): the trades' XP and the open job, in every envelope. No quote, no
  -- last result and no stock here (the read's, §4b): nothing in this body grows with the recipes (TJ-LEAN). The seed never leaves.
  if not public.hr_flag_on('trade_jobs') then return null; end if;
  select * into v_open from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null;
  if found then
    v_full := public.hr_trade_order_bound(v_open.kind, v_open.rung, v_open.level, v_open.pace, v_open.count, v_open.tail, v_open.out, 1000000000000);
    v_end := greatest(v_open.started_at, least(v_open.started_at + (coalesce((v_full->>'spent_ms')::bigint, 0) * interval '1 millisecond'),
                                               coalesce(public.hr_trade_work_stop(p_user, p_slot, v_open.started_at), v_open.ends_at)));
    v_job := jsonb_build_object('id', v_open.id, 'recipe', v_open.recipe, 'name', (select name from public.hr_trade_recipes where recipe = v_open.recipe),
      'face', (select face from public.hr_trade_recipes where recipe = v_open.recipe), 'trade', v_open.trade, 'band', v_open.band,
      'count', v_open.count, 'fee', v_open.fee, 'level', v_open.level, 'started_at', v_open.started_at, 'ends_at', v_end,
      'attempt_ms', (public.hr_trade_job_bound(v_open.kind, v_open.rung, v_open.level, false, 0, v_open.pace, 1, 1000000000000)->>'spent_ms')::bigint,
      'due', v_end <= now(),
      -- JOB-LANDING (job-landing.sql): the tries whose goods are in Storage already, and those goods
      'landed', jsonb_build_object('tries', coalesce((v_open.landed->>'attempts')::bigint, 0),
        'made', (coalesce((v_open.landed->>'plain')::bigint, 0) + coalesce((v_open.landed->>'fine')::bigint, 0)
                 + coalesce((v_open.landed->>'master')::bigint, 0)) * v_open.out))
      -- TOOL-FITTINGS (1693-tool-fittings.sql): the fitting it started with, when it has one
      || case when v_open.fit is not null then jsonb_build_object('fit', v_open.fit) else '{}'::jsonb end
      -- WORK-AMOUNTS (1645-work-amounts.sql): the goods this job was asked for, while lit
      || case when v_open.tail > 0 or public.hr_flag_on('work_benches') then jsonb_build_object('amount',
           v_open.count::bigint * v_open.out - case when v_open.tail > 0 then v_open.out - v_open.tail else 0 end) else '{}'::jsonb end;
  end if;
  return jsonb_build_object(
    'trades', (select coalesce(jsonb_object_agg(t.trade, jsonb_build_object('xp', coalesce(x.xp, 0), 'level', public.hr_trade_level(coalesce(x.xp, 0)))), '{}'::jsonb)
                 from (select distinct trade from public.hr_trade_kinds where ships = 'v030') t
                 left join public.company_trade_xp x on x.user_id = p_user and x.trade_id = t.trade),
    'job', v_job)
    || case when public.hr_flag_on('work_benches') then jsonb_build_object('benches', true) else '{}'::jsonb end;
end $function$;
