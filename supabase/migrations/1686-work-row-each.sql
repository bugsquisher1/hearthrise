-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1686-work-row-each.sql — A JOB SAYS WHAT IT TAKES AND GIVES BEFORE IT CAN START
--
-- STATUS: supabase/migration-notes/1686-work-row-each.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1645-work-amounts.sql. The switch work_benches may be on or off.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-235.
--
-- WHY. A row of the jobs list that cannot start (no materials, no gold, a Level too low, no work time left) answered with its refusal alone, so
--   the Work window had no time and no XP to show for a job the player has yet to gather for.
-- WHAT. hr_trade_quotes_of restated from 1645 with one key on every row that cannot start (an open row's own terms say it):
--   each { lot, ms, xp, level, needs {item: n}, short {item: n} }
--     lot     the smallest amount a start takes: hr_trade_lot's, or a whole batch while the switch is off    ms, xp   its work time at the workstation's pace, and its XP
--     level   the company's own Level in the trade, the one it works at. Below the recipe's Level, ms and xp are those at the recipe's Level
--     needs   the materials of one lot                                   short    what bag and Storage lack of them; {} when nothing is missing
--   `quote` and `order` are byte for byte what they were, and no start reads `each`: a refused start is refused as before.
--   hr_trade_row_each(...)  NEW, internal: no client may call it.
-- EDGE: none. CLIENT: src/session/job-quotes.js reads it as a row's `each`; without it, null.
-- REVERSIBLE: 1645's hr_trade_quotes_of, then drop hr_trade_row_each.
-- ════════════════════════════════════════════════════════════════════════

do $pre$
declare v_md5 text;
begin
  -- the body restated is 1645's, or this file's own: another file's change is never overwritten blind
  -- (1693-tool-fittings.sql splices it again after this one: its mark stands for its own)
  select case when strpos(p.prosrc, 'TOOL-FITTINGS (1693') > 0 then 'eeb2af651a92128098c406324bf717f5' else md5(replace(p.prosrc, chr(13), '')) end into v_md5 from pg_proc p where p.oid = 'public.hr_trade_quotes_of(uuid,integer,text)'::regprocedure;
  if v_md5 is null or v_md5 not in ('fd8f9b3b5fa5e72fe6c403c8db72e5dc', 'eeb2af651a92128098c406324bf717f5') then
    raise exception 'WORK-EACH: hr_trade_quotes_of is not the body this file restates (md5 %)', v_md5; end if;
end $pre$;

create or replace function public.hr_trade_row_each(p_user uuid, p_slot int, p_kind text, p_rung int, p_r_level int, p_out int, p_inputs jsonb, p_level int, p_pace int, p_whole boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_out constant int := greatest(1, p_out); v_lot constant int := case when p_whole then v_out else public.hr_trade_lot(v_out, p_inputs) end; b jsonb; v_need jsonb; v_short jsonb;
begin
  -- WORK-EACH (1686-work-row-each.sql): ONE LOT OF A JOB, whatever shuts it. Read by hr_trade_quotes_of alone; it decides nothing.
  b := public.hr_trade_order_bound(p_kind, p_rung, greatest(p_level, p_r_level), p_pace, 1, v_lot % v_out, v_out, 1000000000000);
  select coalesce(jsonb_object_agg(x.item, x.need), '{}'::jsonb), coalesce(jsonb_object_agg(x.item, x.need - x.have) filter (where x.have < x.need), '{}'::jsonb)
    into v_need, v_short
    from (select e.key as item, e.value::bigint * v_lot / v_out as need, coalesce(i.qty, 0)::bigint + coalesce(k.qty, 0)::bigint as have
            from jsonb_each_text(p_inputs) e
            left join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = e.key
            left join public.account_bank k on k.user_id = p_user and k.item_id = e.key) x;
  return jsonb_build_object('lot', v_lot, 'ms', b->'spent_ms', 'xp', b->'xp', 'level', p_level, 'needs', v_need, 'short', v_short);
end $fn$;
revoke all on function public.hr_trade_row_each(uuid, int, text, int, int, int, jsonb, int, int, boolean) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.hr_trade_quotes_of(p_user uuid, p_slot integer, p_recipe text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_purse constant bigint := public.hr_purse_of(p_user); v_stop timestamptz; v_left bigint := 0; v_run bigint := 0;
  -- WORK-BENCHES (1502-work-benches.sql): null while dark. WORK-TOOLS (1523-work-tools.sql): `made` of the tools come from Storage
  v_w constant jsonb := public.hr_work_town_of(p_user);
  -- WORK-AMOUNTS (1645-work-amounts.sql): lit, each row gains `order`, the same job counted in goods (hr_trade_order_row)
  v_day bigint := 0;
begin
  -- WORK-EACH (1686-work-row-each.sql): a row that cannot start says what one lot takes and gives (hr_trade_row_each)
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
             public.hr_trade_row_each(p_user, p_slot, z.kind, z.rung, z.r_level, z.out, z.inputs, z.lv, z.pace, v_w is null)) end order by z.trade, z.band, z.recipe)
      from (
    select jsonb_build_object('id', r.recipe, 'name', r.name, 'trade', r.trade, 'kind', r.kind, 'band', r.band, 'face', r.face,
             'r_level', r.r_level, 'inputs', r.inputs, 'quote',
             case when g.refusal is not null then g.refusal
                  when t.n < 1 then jsonb_build_object('ok', false, 'error', 'work_cap', 'count_cap', g.cap, 'left_ms', v_run,
                         'need_ms', (public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, 1, 1000000000000)->>'spent_ms')::bigint)
                  when n.n < 1 then jsonb_build_object('ok', false, 'error', 'short_inputs', 'count_cap', g.cap)
                  when (v_w->r.trade->>'tool_gold')::bigint > v_purse then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                         'fee', 0, 'work', jsonb_build_object('tools', v_w->r.trade->'tools', 'made', v_w->r.trade->'made', 'tool_gold', v_w->r.trade->'tool_gold', 'gold', v_w->r.trade->'tool_gold'))
                  when m.n < 1 then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                                                       'fee', public.hr_trade_job_fee(r.kind, r.band, 1))
                  else jsonb_build_object('ok', true, 'count', m.n, 'count_cap', g.cap, 'level', g.lv,
                         'fee', m.fee, 'spent_ms', s.ms,
                         'made', (m.n * (case when k.stage = 'gather' then s.y else least(s.y, 1000) end) * greatest(1, r.out) + 500) / 1000,
                         'rule_ms', greatest(0, s.ms - v_left),
                         'ends_at', least(now() + (s.ms * interval '1 millisecond'), g.stop_at))
                       || case when v_w is null then '{}'::jsonb else jsonb_build_object('work', jsonb_build_object('tools', v_w->r.trade->'tools', 'made', v_w->r.trade->'made',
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
                           public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, m.n::int, 1000000000000) end as j) x) s offset 0) z), '[]'::jsonb);
end $function$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ──
-- (a) no player may call the new function. (b) a company with no materials: the row is still refused, and says its time, XP, materials and what is
--     missing. (c) with exactly one lot's materials the refusal of materials is gone, `each` is the same but for `short`, now {}. (d) every row has it.
do $chk$
declare c_u constant uuid := '000000c1-0000-4000-a000-000016860001'; v jsonb; w jsonb; r public.hr_trade_recipes%rowtype; v_n bigint;
begin
  if has_function_privilege('anon', 'public.hr_trade_row_each(uuid,integer,text,integer,integer,integer,jsonb,integer,integer,boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_row_each(uuid,integer,text,integer,integer,integer,jsonb,integer,integer,boolean)', 'execute')
     or has_function_privilege('service_role', 'public.hr_trade_row_each(uuid,integer,text,integer,integer,integer,jsonb,integer,integer,boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_quotes_of(uuid,integer,text)', 'execute') then
    raise exception 'VERIFY(a): a player may call the rows'' own functions'; end if;
  update public.hr_flags set enabled = true where key = 'trade_jobs';
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1686 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  select * into r from public.hr_trade_recipes where recipe = 'meal_b0';
  delete from public.player_inventory where user_id = c_u; delete from public.account_bank where user_id = c_u;
  v := public.hr_trade_quotes_of(c_u, 0, 'meal_b0')->0;
  if v->'quote'->>'error' is distinct from 'short_inputs' or coalesce((v->'each'->>'ms')::bigint, 0) < 1 or coalesce((v->'each'->>'xp')::bigint, -1) < 0
     or (v->'each'->>'level')::int is distinct from 1 or v->'each'->'needs' = '{}'::jsonb or v->'each'->'short' is distinct from v->'each'->'needs' then
    raise exception 'VERIFY(b): a job with no materials reads %', v; end if;
  insert into public.account_bank (user_id, item_id, qty) select c_u, e.key, e.value::bigint from jsonb_each_text(v->'each'->'needs') e;
  w := public.hr_trade_quotes_of(c_u, 0, 'meal_b0')->0;
  if w->'quote'->>'error' is not distinct from 'short_inputs' or (w->'quote'->>'ok' = 'true' and w ? 'each') then
    raise exception 'VERIFY(c): with one lot''s materials the job reads %', w; end if;
  select count(*) into v_n from jsonb_array_elements(public.hr_trade_quotes_of(c_u, 0, null)) x
   where coalesce(x->'order', x->'quote')->>'ok' is distinct from 'true' and coalesce((x->'each'->>'ms')::bigint, 0) < 1;
  if v_n > 0 then raise exception 'VERIFY(d): % shut rows say no time', v_n; end if;
  raise exception 'WORK-EACH-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'WORK-EACH-PROBE-ROLLBACK' then raise; end if;
end $chk$;
