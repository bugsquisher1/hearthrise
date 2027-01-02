-- supabase/current/hr_trade_quotes_of.sql: hr_trade_quotes_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_quotes_of

CREATE OR REPLACE FUNCTION public.hr_trade_quotes_of(p_user uuid, p_slot integer, p_recipe text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_purse constant bigint := public.hr_purse_of(p_user); v_stop timestamptz; v_left bigint := 0; v_run bigint := 0;
  -- WORK-BENCHES (1502-work-benches.sql): null while dark. WORK-TOOLS (1523-work-tools.sql): `made` of the tools come from Storage
  -- TOOL-FITTINGS (1693-tool-fittings.sql): `fit` is the fitting its start would have; `made` counts the success it adds
  v_w constant jsonb := public.hr_work_town_of(p_user);
  -- WORK-AMOUNTS (1645-work-amounts.sql): lit, each row gains `order`, the same job counted in goods (hr_trade_order_row)
  v_day bigint := 0;
begin
  -- WORK-EACH (1689-work-row-each.sql): a row that cannot start says what one lot takes and gives (hr_trade_row_each)
  -- K1 (1073-k1-job-slice.sql, lane/bench-cut-quotes): THE JOBS LIST'S ROWS (header §3), every recipe that ships or one (p_recipe). The
  -- quote is the job the start would take: the most sets the day (g.cap), the stock (bag + Storage) and the purse allow, at the start's
  -- own numbers for that count, or what shuts it. Read by hr_trade_job_quotes and by a refused start; never by the envelope (TJ-LEAN).
  -- JOB-QUOTE-TIME (1109-job-quote-time-left.sql): and THE TIME LEFT allows (the work to the hero's stop plus the blocks its standing
  -- rule will buy: v_run), so the count, the fee and the time are the job the time left can work; a row no attempt of which fits is
  -- shut work_cap {need_ms}. An open row says what its count should make (made) and what of its time the rule's blocks carry (rule_ms).
  v_stop := public.hr_trade_work_stop(p_user, p_slot, now());
  if v_stop is not null and v_stop > now() then
    v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint;
    v_run := v_left + public.hr_trade_job_rule_ms(p_user, p_slot, v_stop);
  end if;
  if v_w is not null then
    select (w.j->>'base_ms')::bigint + (w.j->>'extra_ms')::bigint into v_day from (select public.hr_work_state(p_user, p_slot) as j) w; end if;
  return coalesce((
    select jsonb_agg(z.j || case when coalesce(z.j->'order', z.j->'quote')->>'ok' = 'true' then '{}'::jsonb else jsonb_build_object('each',
             (select e.j || jsonb_build_object('xp', (e.j->>'xp')::bigint * coalesce((v_w->z.trade->>'xp')::int, 1000) / 1000)
                from (select public.hr_trade_row_each(p_user, p_slot, z.kind, z.rung, z.r_level, z.out, z.inputs, z.lv, z.pace, v_w is null) as j offset 0) e)) end order by z.trade, z.band, z.recipe)
      from (
    select jsonb_build_object('id', r.recipe, 'name', r.name, 'trade', r.trade, 'kind', r.kind, 'band', r.band, 'face', r.face,
             'r_level', r.r_level, 'inputs', r.inputs, 'quote',
             case when g.refusal is not null then g.refusal
                  when t.n < 1 then jsonb_build_object('ok', false, 'error', 'work_cap', 'count_cap', g.cap, 'left_ms', v_run,
                         'need_ms', (public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, 1, 1000000000000)->>'spent_ms')::bigint)
                  when n.n < 1 then jsonb_build_object('ok', false, 'error', 'short_inputs', 'count_cap', g.cap)
                  when (v_w->r.trade->>'tool_gold')::bigint > v_purse then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                         'fee', 0, 'work', jsonb_build_object('tools', v_w->r.trade->'tools', 'made', v_w->r.trade->'made', 'fit', public.hr_work_fit_for(v_w->r.trade, g.lv, r.r_level), 'tool_gold', v_w->r.trade->'tool_gold', 'gold', v_w->r.trade->'tool_gold'))
                  when m.n < 1 then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                                                       'fee', public.hr_trade_job_fee(r.kind, r.band, 1))
                  else jsonb_build_object('ok', true, 'count', m.n, 'count_cap', g.cap, 'level', g.lv,
                         'fee', m.fee, 'spent_ms', s.ms,
                         'made', (m.n * (case when k.stage = 'gather' then s.y else least(s.y, 1000) end) * greatest(1, r.out) + 500) / 1000,
                         'rule_ms', greatest(0, s.ms - v_left),
                         'ends_at', least(now() + (s.ms * interval '1 millisecond'), g.stop_at))
                       || case when v_w is null then '{}'::jsonb else jsonb_build_object('work', jsonb_build_object('tools', v_w->r.trade->'tools', 'made', v_w->r.trade->'made', 'fit', public.hr_work_fit_for(v_w->r.trade, g.lv, r.r_level),
                                 'tool_gold', v_w->r.trade->'tool_gold', 'gold', m.fee + (v_w->r.trade->>'tool_gold')::bigint)) end end)
             || case when v_w is null then '{}'::jsonb else jsonb_build_object('order',
                  public.hr_trade_order_row(p_user, p_slot, r.recipe, g.lv, g.refusal, v_day, v_run, v_left, g.stop_at, v_w->r.trade, v_purse)) end as j,
           r.recipe, r.trade, r.band, r.kind, r.rung, r.r_level, r.out, r.inputs, g.lv, pc.n as pace
      from public.hr_trade_open_of(p_user, p_slot, p_recipe) g
      join public.hr_trade_recipes r on r.recipe = g.recipe_id
      join public.hr_trade_kinds k on k.kind = r.kind and (k.ships = 'v030' or (k.ships = 'tools' and v_w is not null))
     cross join lateral (select coalesce((v_w->r.trade->>'pace')::int, 1000) as n) pc
     cross join lateral (select case when g.refusal is null then
                           coalesce((public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, 100000, v_run)->>'attempts')::bigint, 0) end as n) t
     cross join lateral (select least(g.cap, t.n, coalesce(min(floor((coalesce(i.qty, 0) + coalesce(b.qty, 0)) / greatest(1, e.value::bigint)))::bigint, g.cap)) as n
                           from jsonb_each_text(r.inputs) e
                           left join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = e.key
                           left join public.account_bank b on b.user_id = p_user and b.item_id = e.key
                          where g.refusal is null) n
     cross join lateral (select a.n, a.fee from public.hr_trade_afford(r.kind, r.band, case when g.refusal is null then n.n else 0 end, v_purse) a where v_w is null
                          union all select case when g.refusal is null then n.n else 0 end, 0::bigint where v_w is not null) m
     cross join lateral (select (x.j->>'spent_ms')::bigint as ms, (x.j->>'yield_pm')::bigint as y from (select case when m.n >= 1 then
                           public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, public.hr_work_fit_yield(v_w->r.trade, g.lv, r.r_level), pc.n, m.n::int, 1000000000000) end as j) x) s offset 0) z), '[]'::jsonb);
end $function$;
