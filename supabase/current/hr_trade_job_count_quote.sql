-- supabase/current/hr_trade_job_count_quote.sql: hr_trade_job_count_quote AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_job_count_quote

CREATE OR REPLACE FUNCTION public.hr_trade_job_count_quote(p_slot integer, p_recipe text, p_count integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_limit constant int := 30;
  v_uid  uuid := auth.uid();
  v_w    bigint;
  v_row  jsonb;
  v_q    jsonb;
  v_b    jsonb;
  v_n    int;
  v_stop timestamptz;
  v_left bigint := 0;
  v_ms   bigint;
  r      public.hr_trade_recipes%rowtype;
  v_stage text;
begin
  -- JOB-AMOUNT (1128-job-amount.sql): THE CALLER'S OWN HERO'S QUOTE OF ONE RECIPE FOR A PICKED COUNT, clamped to whole tries from 1 to the
  -- list's own count. Every number is the start's own (hr_trade_job_quote), the made goods the list's rule. Never a price: the start prices again.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('trade_jobs') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_recipe is null or p_recipe !~ '^[a-z][a-z0-9_]{1,63}$' then return jsonb_build_object('ok', false, 'error', 'bad_recipe'); end if;
  if p_count is null or p_count < 1 or p_count > 100000 then return jsonb_build_object('ok', false, 'error', 'bad_count'); end if;
  if not public.hr_rate_ok(v_uid, 'trade_quotes', c_limit, interval '1 minute') then
    v_w := public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'trade_quotes') - c_limit);
    if v_w > 0 then
      perform public.hr_record_rejection(v_uid, p_slot, 'trade_quotes', 'rate_limited', jsonb_build_object('limit', c_limit, 'per', '1 minute'), v_w); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- THE LIST'S ROW: its whole quote, or what shuts it (a recipe that does not ship has no row)
  v_row := public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0;
  if v_row is null then return jsonb_build_object('ok', false, 'error', 'bad_recipe'); end if;
  if coalesce(v_row->'quote'->>'ok', 'false') <> 'true' or p_count >= (v_row->'quote'->>'count')::int then
    return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'quote', v_row->'quote'); end if;
  -- A SMALLER COUNT: the start's own decision at it, and the goods it should make by the list's rule
  v_n := p_count;
  v_q := public.hr_trade_job_quote(v_uid, p_slot, p_recipe, v_n);
  if coalesce(v_q->>'ok', 'false') <> 'true' then return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'quote', v_q); end if;
  select * into r from public.hr_trade_recipes where recipe = p_recipe;
  select k.stage into v_stage from public.hr_trade_kinds k where k.kind = r.kind;
  -- TOOL-FITTINGS (1693-tool-fittings.sql): `made` counts the success its fitting adds
  v_b := public.hr_trade_job_bound(r.kind, r.rung, (v_q->>'level')::int, false, coalesce((v_q->>'fit_yield')::int, 0), 1000, v_n, 1000000000000);
  v_ms := (v_q->>'spent_ms')::bigint;
  v_stop := public.hr_trade_work_stop(v_uid, p_slot, now());
  if v_stop is not null and v_stop > now() then v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint; end if;
  return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'quote', jsonb_build_object(
    'ok', true, 'count', v_n, 'count_cap', v_q->'count_cap', 'level', v_q->'level', 'fee', v_q->'fee', 'spent_ms', v_ms,
    'made', (v_n::bigint * (case when v_stage = 'gather' then (v_b->>'yield_pm')::bigint else least((v_b->>'yield_pm')::bigint, 1000) end)
             * greatest(1, r.out) + 500) / 1000,
    'rule_ms', greatest(0, v_ms - v_left), 'ends_at', v_q->'ends_at')
    -- WORK-BENCHES (1502-work-benches.sql): what the start takes with its tools, while lit
    || case when v_q ? 'work' then jsonb_build_object('work', v_q->'work') else '{}'::jsonb end);
end $function$;
