-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1109-job-quote-time-left.sql — A JOB'S QUOTE IS WHAT THE TIME LEFT FITS, AND SAYS WHAT IT SHOULD MAKE (QA pass 7,
--   lane/qa7-work, systems-engineer, 2026-12-02).
--
-- STATUS: supabase/migration-notes/1109-job-quote-time-left.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1073-k1-job-slice.sql, whose hr_trade_quotes_of it restates, and
--   after every file on its base. A retry of 1073 keeps this body (1073's keep block, §10, by its JOB-QUOTE-TIME mark).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. No engine file reads a quote.
-- CLIENT: the Work window's rows (src/session/job-quotes.js reads `made` and `rule_ms`; src/shell/windows/work-jobs.js says them).
--
-- ── THE BUGS (QA pass 7, tools/qa/local-world.mjs) ───────────────────────────
-- (1) With 1 h 26 m of town work left, Cook Shrimp quoted "Makes 143 · Cost 16,159 gp · 1 h 26 m", took 16,159 gp, made 12, failed 8 and
--     handed back 123 "not started" with their fee. ROOT CAUSE: the quote's count was hr_trade_open_of's count cap, ONE WHOLE WORK DAY of
--     attempts (its bound over the day's whole cap), and only the end was cut to the hero's stop. The count is what the start charges, so
--     the screen named a count and a price the time left could never reach.
-- (2) Catch Shrimp, Chop Normal Logs and Mine Rune Essence quoted "Makes 143" and made 111, 113 and 108: the count is ATTEMPTS, and under
--     a yield of 1000 an attempt misses (hr_trade_roll). The row never said what the attempts should make.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_trade_job_rule_ms(user, slot, stop) -> bigint, INTERNAL: the town work the hero's STANDING WORK RULE (hero_time_rules 'work', 1071)
--   will still buy today for a job that stops at `stop`: each next block under the rule's count and the day's block limit, priced at most
--   the rule's ceiling (hr_time_block_price at the hero's Level), and whole before the server's midnight (1071's day_ending: the work
--   left plus the block fits the room), so 0 with no rule or a stop past midnight. It is what hr_time_auto_buy buys for a job that
--   would stop with sets left (1073 §5b), so a job counted on it keeps going (09 4.11 row 7). Not modelled: the rule's reserve (the
--   purse it keeps), which the purse at that minute decides; a block the reserve refuses ends the job at the day's cap and the fee of
--   its unattempted sets comes back (1073 §3, 09 4.11 row 5).
-- hr_trade_quotes_of (1073's image, RESTATED): each open row's count is also bounded by THE TIME LEFT: the attempts hr_trade_job_bound
--   fits in the ms from now to the hero's stop (hr_trade_work_stop: the work left today, the next UTC day's after midnight) plus the
--   rule's blocks. So the count, the fee and the time a row says are the job the time left can work, and a job started on it ends on
--   its own count. A row whose time left fits no attempt is shut work_cap { left_ms (that time), need_ms (one attempt), count_cap }.
--   Each open row adds:
--     made     the goods its count should make at the company's Level: count x yield / 1000 for a gather row (a yield over 1000 makes
--              more), count x least(yield, 1000) / 1000 for a refine or make row, times the goods a made set lands (hr_trade_recipes.out,
--              1110-meal-set-makes-a-kit.sql: 146 a Cook Shrimp set), rounded to the nearest whole good. Plain while quality is dark
--              (09 4.11 row 6). The roll itself is the job's seed; this is its expectation, said as "about".
--     rule_ms  the part of its time past the hero's stop: the time the rule's blocks must carry (0 with no rule).
--   Unchanged: count_cap (one work day, the start's clamp), the fee (the count's), spent_ms, ends_at (cut at the stop, as the start
--   writes it), level, every refusal of the gates, the order. The start (hr_trade_job_start) and its decision (hr_trade_job_quote) are
--   untouched: a count up to the day's cap is still a job, and bought work still lengthens it (1073 §3). The read only stops OFFERING
--   more than the time fits. A press from a screen read before time moved is a stale quote: the job ends at the day's cap and the fee
--   of every unattempted set comes back (1073's own rule), so nothing is charged that is not worked.
-- REFUSAL CODES NEW: none (work_cap gains need_ms on a read row; the start's work_cap is unchanged).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- A read: no lock, no write. The helper reads the rule row, the catalogue row, today's bought count (player_ledger_time_buy_idx) and the
-- hero's Level, once a read, never a recipe.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None new. No verb, argument, grant, table or column; no gold, XP or item moves. One internal function, no client role. The quote is a
-- number on a screen and never a price (1073 §4b THE STALE QUOTE): the start re-prices under the hero's lock, so a forged count or fee is
-- refused exactly as before. Smaller counts are offered, never larger ones.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Off the settle path (TJ-LEAN). A read adds one hr_trade_work_stop and one helper call (three indexed reads), and two bound calls a
-- recipe (the formula, no row): at 129 recipes well under a millisecond against the read's 7 to 35 ms (1073 COST).
--
-- REVERSIBLE: restate hr_trade_quotes_of from 1073-k1-job-slice.sql (md5 4ddf8180388ccc6ecf51fe7c3d1293d4) and drop
--   hr_trade_job_rule_ms(uuid,integer,timestamp with time zone). No table or row to undo.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_trade_open_of(uuid,integer,text)') is null or to_regprocedure('public.hr_trade_work_stop(uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_trade_job_bound(text,integer,integer,boolean,integer,integer,integer,bigint)') is null
     or to_regprocedure('public.hr_trade_afford(text,integer,bigint,bigint)') is null or to_regprocedure('public.hr_trade_job_wants_block(uuid,integer)') is null then
    raise exception 'PRECONDITION: the job slice first (1073-k1-job-slice.sql)'; end if;
  if to_regclass('public.hero_time_rules') is null or to_regprocedure('public.hr_time_bought(uuid,integer,text)') is null
     or to_regprocedure('public.hr_time_block_price(text,integer,integer)') is null or to_regprocedure('public.hr_level_of(uuid,integer)') is null
     or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null then
    raise exception 'PRECONDITION: the work blocks and their rule first (1071-work-blocks.sql, 1072-work-blocks-catalogue.generated.sql)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_trade_quotes_of(uuid,integer,text)');
  if v_md5 is null or v_md5 not in ('4ddf8180388ccc6ecf51fe7c3d1293d4', '2297cd1731f9c6d9c58b7344caf5ae06') then
    raise exception 'PIN: hr_trade_quotes_of prosrc md5 is %, expected 1073-k1-job-slice.sql''s 4ddf8180 or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 THE RULE'S TIME ───────────────────────────────────────────────────────
create or replace function public.hr_trade_job_rule_ms(p_user uuid, p_slot int, p_stop timestamptz)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_up int; v_max bigint; v_block bigint; v_per int; v_mid timestamptz; v_bought int; v_lv int; v_n int; v_k int := 0;
begin
  -- JOB-QUOTE-TIME (1109-job-quote-time-left.sql): the town work the hero's standing work rule will still buy today for a job that stops
  -- at p_stop, by the rule's own tests (hr_time_auto_buy, 1071 and 1073 §5b): the next blocks under its count and the day's limit, each
  -- at most its ceiling, each whole before midnight. The rule's reserve is the purse's at that minute and is not foreseen here.
  if p_stop is null or p_stop <= now() then return 0; end if;
  select r.up_to, r.max_price into v_up, v_max from public.hero_time_rules r where r.user_id = p_user and r.slot = p_slot and r.kind = 'work';
  if v_up is null then return 0; end if;
  select b.block_min::bigint * 60000, b.per_day into v_block, v_per from public.hr_time_blocks b where b.kind = 'work';
  if v_block is null or v_block <= 0 then return 0; end if;
  v_mid := public.hr_utc_day_start(now()) + interval '1 day';
  v_bought := public.hr_time_bought(p_user, p_slot, 'work');
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  for v_n in v_bought + 1 .. least(v_up, v_per) loop
    -- block n is bought when the job's work runs out, at p_stop plus the blocks before it: it must fit whole before midnight
    exit when p_stop + ((v_k + 1) * v_block) * interval '1 millisecond' > v_mid;
    exit when v_max is not null and coalesce(public.hr_time_block_price('work', v_lv, v_n), v_max + 1) > v_max;
    v_k := v_k + 1;
  end loop;
  return v_k * v_block;
end $fn$;

-- ── §2 THE JOBS LIST'S ROWS, BOUNDED BY THE TIME LEFT ────────────────────────
create or replace function public.hr_trade_quotes_of(p_user uuid, p_slot int, p_recipe text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_purse constant bigint := public.hr_purse_of(p_user); v_stop timestamptz; v_left bigint := 0; v_run bigint := 0;
begin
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
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.recipe, 'name', r.name, 'trade', r.trade, 'kind', r.kind, 'band', r.band, 'face', r.face,
             'r_level', r.r_level, 'inputs', r.inputs, 'quote',
             case when g.refusal is not null then g.refusal
                  when t.n < 1 then jsonb_build_object('ok', false, 'error', 'work_cap', 'count_cap', g.cap, 'left_ms', v_run,
                         'need_ms', (public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, 1000, 1, 1000000000000)->>'spent_ms')::bigint)
                  when n.n < 1 then jsonb_build_object('ok', false, 'error', 'short_inputs', 'count_cap', g.cap)
                  when m.n < 1 then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                                                       'fee', public.hr_trade_job_fee(r.kind, r.band, 1))
                  else jsonb_build_object('ok', true, 'count', m.n, 'count_cap', g.cap, 'level', g.lv,
                         'fee', m.fee, 'spent_ms', s.ms,
                         'made', (m.n * (case when k.stage = 'gather' then s.y else least(s.y, 1000) end) * greatest(1, r.out) + 500) / 1000,
                         'rule_ms', greatest(0, s.ms - v_left),
                         'ends_at', least(now() + (s.ms * interval '1 millisecond'), g.stop_at)) end) order by r.trade, r.band, r.recipe)
      from public.hr_trade_open_of(p_user, p_slot, p_recipe) g
      join public.hr_trade_recipes r on r.recipe = g.recipe_id
      join public.hr_trade_kinds k on k.kind = r.kind and k.ships = 'v030'
     cross join lateral (select case when g.refusal is null then
                           coalesce((public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, 1000, 100000, v_run)->>'attempts')::bigint, 0) end as n) t
     cross join lateral (select least(g.cap, t.n, coalesce(min(floor((coalesce(i.qty, 0) + coalesce(b.qty, 0)) / greatest(1, e.value::bigint)))::bigint, g.cap)) as n
                           from jsonb_each_text(r.inputs) e
                           left join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = e.key
                           left join public.account_bank b on b.user_id = p_user and b.item_id = e.key
                          where g.refusal is null) n
     cross join lateral public.hr_trade_afford(r.kind, r.band, case when g.refusal is null then n.n else 0 end, v_purse) m
     cross join lateral (select (x.j->>'spent_ms')::bigint as ms, (x.j->>'yield_pm')::bigint as y from (select case when m.n >= 1 then
                           public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, 1000, m.n::int, 1000000000000) end as j) x) s), '[]'::jsonb);
end $fn$;

-- ── §3 GRANTS: internal, no client role ──────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_trade_job_rule_ms(uuid,integer,timestamp with time zone)', 'public.hr_trade_quotes_of(uuid,integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────
-- Every answer is read against the server's own clock and stop (now() is one instant here), so it holds at any hour of the apply.
-- (a) the body is this file's; neither function reaches a client role.
-- (b) ★ THE QA REPRO: a hero with 1 h 26 m of town work left, 300 shrimp in Storage and a deep purse. Cook Shrimp's row counts the
--     attempts the time to its stop fits, never more (before midnight that is under the whole day's cap 1073 quoted), its fee is that
--     count's, its time fits before the stop, `made` is its expectation on the yield twin (a sure first rung: every set, lane/first-hour-rulings); Catch Shrimp (a
--     gather row, no inputs) the same; and the job a press of the row starts has no set the day leaves unstarted.
-- (c) THE RULE: with a standing work rule of one block, the row counts the block when the rule can buy it before midnight (rule_ms > 0,
--     the count past the stop), and the job it starts wants the block (hr_trade_job_wants_block), so the rule buys for it.
-- (d) a time left under one attempt shuts the row work_cap with need_ms (one attempt) and left_ms.
-- (e) a fresh day: the whole day fits, so the count is 1073's (the day's cap, the stock feeding it).
do $chk$
declare
  c_u constant uuid := '000000d7-0000-4000-a000-000000001109';
  v jsonb; q jsonb; r record; v_base bigint; v_stop timestamptz; v_left bigint; v_fit bigint; v_blk bigint; v_rule bigint; v_one bigint;
  v_mid timestamptz; v_y int;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_trade_quotes_of(uuid,integer,text)'::regprocedure)
     <> '2297cd1731f9c6d9c58b7344caf5ae06' then raise exception 'job-quote-time-left §4(a): hr_trade_quotes_of is not this file''s'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r),
                       unnest(array['public.hr_trade_job_rule_ms(uuid,integer,timestamp with time zone)', 'public.hr_trade_quotes_of(uuid,integer,text)']) f(s)
              where has_function_privilege(g.r, f.s, 'execute')) then
    raise exception 'job-quote-time-left §4(a): a client role reaches an internal function'; end if;
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'job-quote-time-left §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-quote-time-left §4-harness: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    delete from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'shrimp';
    -- 300 Cook Shrimp sets of Raw Shrimp (a set spends its recipe's 146: lane/job-input-ratio)
    insert into public.account_bank as b (user_id, item_id, qty) values (c_u, 'shrimp', 300 * (select (tr.inputs->>'shrimp')::bigint from public.hr_trade_recipes tr where tr.recipe = 'meal_b0'))
      on conflict (user_id, item_id) do update set qty = excluded.qty;
    insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
      on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
    delete from public.hero_time_rules where user_id = c_u;
    v_base := (public.hr_work_state(c_u, 0)->>'base_ms')::bigint;
    v_mid := public.hr_utc_day_start(now()) + interval '1 day';

    -- (e) a fresh day first: the whole day fits, the count is the day's cap fed by the stock (300 sets of shrimp are more than a Level 1 day)
    update public.player_state set work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    q := public.hr_trade_quotes_of(c_u, 0, 'meal_b0')->0->'quote';
    if coalesce(q->>'ok', '') <> 'true' or (q->>'count')::bigint <> (q->>'count_cap')::bigint or (q->>'count_cap')::bigint >= 300 then
      raise exception 'job-quote-time-left §4(e): a fresh day quotes %', q; end if;

    -- (b) ★ 1 h 26 m left
    update public.player_state set work_day = (now() at time zone 'utc')::date, work_ms = v_base - 86 * 60000 where user_id = c_u and slot = 0;
    v_stop := public.hr_trade_work_stop(c_u, 0, now());
    v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint;
    for r in select x.recipe, x.kind, x.rung, x.band, x.out from public.hr_trade_recipes x where x.recipe in ('meal_b0', 'fish_b0') order by x.recipe loop
      q := public.hr_trade_quotes_of(c_u, 0, r.recipe)->0->'quote';
      v_fit := (public.hr_trade_job_bound(r.kind, r.rung, (q->>'level')::int, false, 0, 1000, 100000, v_left)->>'attempts')::bigint;
      v_y := public.hr_trade_yield_pm((q->>'level')::int, (select 1 + (r.rung - 1) * l.rung_span from public.hr_trade_levers l), false, 0);
      if coalesce(q->>'ok', '') <> 'true' or (q->>'count')::bigint <> least(v_fit, (q->>'count_cap')::bigint)
         or (q->>'fee')::bigint <> public.hr_trade_job_fee(r.kind, r.band, (q->>'count')::int)
         or now() + (q->>'spent_ms')::bigint * interval '1 millisecond' > v_stop or (q->>'rule_ms')::bigint <> 0
         or (v_stop < v_mid and (q->>'count')::bigint >= (q->>'count_cap')::bigint)
         or (q->>'made')::bigint < 1 or (q->>'made')::bigint <> ((q->>'count')::bigint * (case when (select k.stage from public.hr_trade_kinds k where k.kind = r.kind) = 'gather'
              then v_y else least(v_y, 1000) end) * greatest(1, r.out) + 500) / 1000 then
        raise exception 'job-quote-time-left §4(b): % with % ms to the stop quotes % (fits %)', r.recipe, v_left, q, v_fit; end if;
    end loop;
    if (select count(*) from public.hr_trade_recipes where recipe in ('meal_b0', 'fish_b0')) <> 2 then
      raise exception 'job-quote-time-left §4(b)-harness: Cook Shrimp or Catch Shrimp is no recipe'; end if;
    q := public.hr_trade_quotes_of(c_u, 0, 'meal_b0')->0->'quote';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'meal_b0', (q->>'count')::int, (q->>'fee')::bigint, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or public.hr_trade_job_wants_block(c_u, 0)
       or (public.hr_trade_job_bound('meal', (v->'job'->>'rung')::int, (v->'job'->>'level')::int, false, 0, 1000, (v->'job'->>'count')::int,
             floor(extract(epoch from (public.hr_trade_work_stop(c_u, 0, (v->'job'->>'started_at')::timestamptz) - (v->'job'->>'started_at')::timestamptz)) * 1000)::bigint)->>'attempts')::bigint
           <> (v->'job'->>'count')::bigint then
      raise exception 'job-quote-time-left §4(b): the row''s press started % (wants a block %): the day leaves a set unstarted', v - 'envelope', public.hr_trade_job_wants_block(c_u, 0); end if;
    delete from public.trade_jobs where user_id = c_u;

    -- (c) THE RULE: one block a day
    insert into public.hero_time_rules (user_id, slot, kind, up_to, max_price) values (c_u, 0, 'work', 1, null)
      on conflict (user_id, slot, kind) do update set up_to = 1, max_price = null;
    update public.player_state set work_day = (now() at time zone 'utc')::date, work_ms = v_base - 86 * 60000 where user_id = c_u and slot = 0;
    v_stop := public.hr_trade_work_stop(c_u, 0, now());
    v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint;
    v_blk := (select block_min::bigint * 60000 from public.hr_time_blocks where kind = 'work');
    v_rule := public.hr_trade_job_rule_ms(c_u, 0, v_stop);
    if v_rule <> (case when v_stop + v_blk * interval '1 millisecond' <= v_mid and public.hr_time_bought(c_u, 0, 'work') < 1 then v_blk else 0 end) then
      raise exception 'job-quote-time-left §4(c): a rule of one block with the stop at % counts % ms', v_stop, v_rule; end if;
    q := public.hr_trade_quotes_of(c_u, 0, 'meal_b0')->0->'quote';
    v_fit := (public.hr_trade_job_bound('meal', (select rung from public.hr_trade_recipes where recipe = 'meal_b0'), (q->>'level')::int, false, 0, 1000, 100000,
               v_left + v_rule)->>'attempts')::bigint;
    if coalesce(q->>'ok', '') <> 'true' or (q->>'count')::bigint <> least(v_fit, (q->>'count_cap')::bigint)
       or (q->>'rule_ms')::bigint <> greatest(0, (q->>'spent_ms')::bigint - v_left) or (v_rule > 0 and (q->>'rule_ms')::bigint <= 0) then
      raise exception 'job-quote-time-left §4(c): with the rule (% ms) the row quotes % (fits %)', v_rule, q, v_fit; end if;
    if v_rule > 0 then
      delete from public.hr_rate_counters where user_id = c_u;
      v := public.hr_trade_job_start(0, 'meal_b0', (q->>'count')::int, (q->>'fee')::bigint, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' or not public.hr_trade_job_wants_block(c_u, 0) then
        raise exception 'job-quote-time-left §4(c): the rule''s row started % and wants no block', v - 'envelope'; end if;
      delete from public.trade_jobs where user_id = c_u;
    end if;
    delete from public.hero_time_rules where user_id = c_u;

    -- (d) one minute left: under one attempt, unless the stop runs past midnight into the next day's cap
    update public.player_state set work_day = (now() at time zone 'utc')::date, work_ms = v_base - 60000 where user_id = c_u and slot = 0;
    v_stop := public.hr_trade_work_stop(c_u, 0, now());
    v_one := (public.hr_trade_job_bound('meal', (select rung from public.hr_trade_recipes where recipe = 'meal_b0'), 1, false, 0, 1000, 1, 1000000000000)->>'spent_ms')::bigint;
    q := public.hr_trade_quotes_of(c_u, 0, 'meal_b0')->0->'quote';
    if v_stop - now() < v_one * interval '1 millisecond'
       and (q->>'error' is distinct from 'work_cap' or (q->>'need_ms')::bigint <> v_one or (q->>'left_ms')::bigint > v_one) then
      raise exception 'job-quote-time-left §4(d): one minute left quotes % (one attempt % ms)', q, v_one; end if;

    raise exception using errcode = 'HRQ19', message = 'job-quote-time-left §4 complete - rolling back';
  exception when sqlstate 'HRQ19' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u) then
    raise exception 'job-quote-time-left §4: LEAKED a probe row'; end if;
  raise notice 'job-quote-time-left: a quote is what the time left (and the work rule) fits, and says what it should make; all green';
end $chk$;
