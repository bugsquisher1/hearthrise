-- supabase/current/hr_trade_order_decide.sql: hr_trade_order_decide AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_order_decide

CREATE OR REPLACE FUNCTION public.hr_trade_order_decide(p_user uuid, p_slot integer, p_recipe text, p_amount bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_trade_recipes%rowtype; q jsonb; b jsonb; w jsonb; v_out int; v_lot int; v_cap bigint; v_n int; v_tail int; v_pace int; v_gather boolean;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): THE START'S DECISION FOR AN AMOUNT. The gates and the price are hr_trade_job_quote's own; the amount
  -- is a whole lot, inside the hero's work day.
  -- TOOL-FITTINGS (1693-tool-fittings.sql): `made` counts the success its fitting adds
  q := public.hr_trade_job_quote(p_user, p_slot, p_recipe, 1);
  if coalesce(q->>'ok', 'false') <> 'true' then return q; end if;
  select * into r from public.hr_trade_recipes where recipe = p_recipe;
  v_out := greatest(1, r.out);
  v_lot := public.hr_trade_lot(v_out, r.inputs);
  if p_amount is null or p_amount < 1 or p_amount % v_lot <> 0 then return jsonb_build_object('ok', false, 'error', 'bad_amount', 'lot', v_lot); end if;
  v_pace := coalesce((q->>'pace')::int, 1000);
  w := public.hr_work_state(p_user, p_slot);
  v_cap := (public.hr_trade_job_bound(r.kind, r.rung, (q->>'level')::int, false, 0, v_pace, 100000 * v_out,
             ((w->>'base_ms')::bigint + (w->>'extra_ms')::bigint) * v_out)->>'attempts')::bigint;
  v_cap := v_cap - v_cap % v_lot;
  if p_amount > v_cap then return jsonb_build_object('ok', false, 'error', 'count_cap', 'count_cap', q->'count_cap', 'amount_cap', v_cap, 'lot', v_lot); end if;
  v_n := ((p_amount + v_out - 1) / v_out)::int;
  v_tail := (p_amount % v_out)::int;
  b := public.hr_trade_order_bound(r.kind, r.rung, (q->>'level')::int, v_pace, v_n, v_tail, v_out, 1000000000000, coalesce((q->>'fit_yield')::int, 0));
  v_gather := q->>'stage' = 'gather';
  return q || jsonb_build_object('count', v_n, 'tail', v_tail, 'amount', p_amount, 'lot', v_lot, 'amount_cap', v_cap, 'spent_ms', b->'spent_ms',
    'needs', (select coalesce(jsonb_object_agg(e.key, e.value::bigint * p_amount / v_out), '{}'::jsonb) from jsonb_each_text(r.inputs) e),
    'made', (p_amount * case when v_gather then (b->>'yield_pm')::bigint else least((b->>'yield_pm')::bigint, 1000) end + 500) / 1000,
    'ends_at', least(now() + ((b->>'spent_ms')::bigint * interval '1 millisecond'), public.hr_trade_work_stop(p_user, p_slot, now())));
end $function$;
