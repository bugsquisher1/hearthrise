-- supabase/current/hr_trade_order_row.sql: hr_trade_order_row AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_order_row

CREATE OR REPLACE FUNCTION public.hr_trade_order_row(p_user uuid, p_slot integer, p_recipe text, p_level integer, p_shut jsonb, p_day bigint, p_run bigint, p_left bigint, p_stop timestamp with time zone, p_work jsonb, p_purse bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_trade_recipes%rowtype; b jsonb; v_out int; v_lot int; v_pace int; v_day bigint; v_run bigint; v_have bigint; v_max bigint; v_gather boolean; v_w jsonb; v_need jsonb;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): THE MOST GOODS THE ROW'S START WOULD TAKE, or what shuts it, in hr_trade_quotes_of's order. The caller read the
  -- hero once for every row: its gates (p_shut), its work day, the time left and what of it the rule's blocks carry, its bench and its purse.
  -- TOOL-FITTINGS (1693-tool-fittings.sql): `made` counts the success its trade's fitting adds
  if p_shut is not null then return p_shut; end if;
  select * into r from public.hr_trade_recipes where recipe = p_recipe;
  v_out := greatest(1, r.out);
  v_lot := public.hr_trade_lot(v_out, r.inputs);
  v_pace := coalesce((p_work->>'pace')::int, 1000);
  v_day := (public.hr_trade_job_bound(r.kind, r.rung, p_level, false, 0, v_pace, 100000 * v_out, p_day * v_out)->>'attempts')::bigint;
  v_run := (public.hr_trade_job_bound(r.kind, r.rung, p_level, false, 0, v_pace, 100000 * v_out, p_run * v_out)->>'attempts')::bigint;
  v_day := v_day - v_day % v_lot;
  v_need := (select coalesce(jsonb_object_agg(e.key, e.value::bigint * v_lot / v_out), '{}'::jsonb) from jsonb_each_text(r.inputs) e);
  if v_run < v_lot then
    return jsonb_build_object('ok', false, 'error', 'work_cap', 'lot', v_lot, 'needs', v_need, 'amount_cap', v_day, 'left_ms', p_run,
      'need_ms', public.hr_trade_order_bound(r.kind, r.rung, p_level, v_pace, 1, v_lot % v_out, v_out, 1000000000000)->'spent_ms'); end if;
  select min(floor((coalesce(i.qty, 0) + coalesce(k.qty, 0))::numeric * v_out / greatest(1, e.value::bigint)))::bigint into v_have
    from jsonb_each_text(r.inputs) e
    left join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = e.key
    left join public.account_bank k on k.user_id = p_user and k.item_id = e.key;
  v_max := least(v_day, v_run, coalesce(v_have, v_day));
  v_max := v_max - v_max % v_lot;
  if v_max < v_lot then return jsonb_build_object('ok', false, 'error', 'short_inputs', 'lot', v_lot, 'needs', v_need, 'amount_cap', v_day); end if;
  v_w := jsonb_build_object('tools', p_work->'tools', 'made', p_work->'made', 'fit', public.hr_work_fit_for(p_work, p_level, r.r_level), 'tool_gold', p_work->'tool_gold', 'gold', p_work->'tool_gold');
  if (p_work->>'tool_gold')::bigint > p_purse then
    return jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'lot', v_lot, 'needs', v_need, 'amount_cap', v_day, 'fee', 0, 'work', v_w); end if;
  b := public.hr_trade_order_bound(r.kind, r.rung, p_level, v_pace, ((v_max + v_out - 1) / v_out)::int, (v_max % v_out)::int, v_out, 1000000000000, public.hr_work_fit_yield(p_work, p_level, r.r_level));
  v_gather := (select k.stage from public.hr_trade_kinds k where k.kind = r.kind) = 'gather';
  return jsonb_build_object('ok', true, 'lot', v_lot, 'max', v_max, 'amount', v_max, 'count', (v_max + v_out - 1) / v_out, 'level', p_level,
    'spent_ms', b->'spent_ms', 'rule_ms', greatest(0, (b->>'spent_ms')::bigint - p_left), 'work', v_w,
    'needs', (select coalesce(jsonb_object_agg(e.key, e.value::bigint * v_max / v_out), '{}'::jsonb) from jsonb_each_text(r.inputs) e),
    'made', (v_max * case when v_gather then (b->>'yield_pm')::bigint else least((b->>'yield_pm')::bigint, 1000) end + 500) / 1000,
    'ends_at', least(now() + ((b->>'spent_ms')::bigint * interval '1 millisecond'), p_stop));
end $function$;
