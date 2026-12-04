-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1128-job-amount.sql — A JOB'S AMOUNT: THE SERVER'S QUOTE FOR THE COUNT THE PLAYER PICKS
--   (lane/qa15-server, backend-architect, 2026-12-04; QA pass 15 player A, item 2, P2).
--
-- STATUS: supabase/migration-notes/1128-job-amount.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1109-job-quote-time-left.sql and 1110-meal-set-makes-a-kit.sql (the
--   list's quote and the made goods this read answers for a smaller count). It writes one new function and its grant; it restates nothing.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG (QA pass 15) ─────────────────────────────────────────────────────
-- Smelt took all 143 Copper Ore and Saw all 143 Logs: the Work window's Start sends the list's whole quote (hr_trade_quotes_of: the most the
-- day, the time left, the stock and the purse allow), and nothing let the player ask for fewer, so the House deed then read "Copper Ore 20
-- (none in bag or Storage)" and the player was stuck. The start already takes any count (hr_trade_job_start p_count, refusing count_cap,
-- short_inputs and a fee that is not the server's for that count, quote_changed); what was missing is the server's price of another count.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_trade_job_count_quote(p_slot int, p_recipe text, p_count int) -> jsonb   NEW, authenticated, a READ (writes its rate counter only):
--   the caller's own hero's quote of one recipe for p_count tries, CLAMPED to whole tries from 1 to the list's own count (what the account
--   holds, the day, the time left and the purse allow): { ok, at, recipe, quote } where quote is the list row's shape (count, count_cap,
--   level, fee, spent_ms, made, rule_ms, ends_at) at that count, every number the start's own (hr_trade_job_quote: the fee, the time, the
--   end; the made goods by the list's own rule). A shut row answers the list's own refusal; at or over the list's count, the list's quote.
--   It never prices a start: hr_trade_job_start prices again under the hero's lock and refuses quote_changed on any other fee.
-- REFUSALS: not_signed_in, not_open (trade_jobs dark), bad_slot, bad_recipe (not a shipped recipe), bad_count (not 1..100,000), rate_limited
--   (the list's own bucket, trade_quotes, 30 a minute an account: one ask per amount picked shares the list's limit), no_character.
-- THE BROWSER (src/session/job-quotes.js askCountQuote, src/shell/windows/work-jobs.js): each open row has an Amount field, defaulting to the
--   list's whole count (the old default, so an untouched Start does what it did); a picked amount asks this read, the row shows its answer, and
--   Start sends that count and fee. A picked amount not answered yet keeps Start off.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- A read: no lock, no write but its rate counter (hr_rate_ok). Its answer is stale the moment another write moves the stock or the purse,
-- exactly as the list's is: the start re-decides under the hero's lock and its refusal carries the fresh quote.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- One client read, rate limited, owner-only (auth.uid()'s own hero). It answers only what the list already answers (the start's own price
-- at a count, by the same functions); no value moves. The fee is never taken from it. Not a money surface (the start, S-27, is unchanged).
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- One list row (hr_trade_quotes_of for one recipe), one hr_trade_job_quote and one hr_trade_job_bound an ask, only when the player picks an
-- amount. No row stored.
-- REVERSIBLE: drop function public.hr_trade_job_count_quote(integer, text, integer) and delete its hr_client_rpc_baseline row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_trade_quotes_of(uuid,integer,text)') is null or to_regprocedure('public.hr_trade_job_quote(uuid,integer,text,integer)') is null
     or to_regprocedure('public.hr_trade_job_bound(text,integer,integer,boolean,integer,integer,integer,bigint)') is null
     or to_regprocedure('public.hr_trade_work_stop(uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_trade_job_start(integer,text,integer,bigint,uuid)') is null
     or to_regclass('public.hr_client_rpc_baseline') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: the job slice (1073), its time-left quote (1109) and the grant baseline must exist'; end if;
  -- the list's made rule this read answers for a smaller count: still spelt so in the list
  if strpos((select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_trade_quotes_of(uuid,integer,text)'::regprocedure),
            '''made'', (m.n * (case when k.stage = ''gather'' then s.y else least(s.y, 1000) end) * greatest(1, r.out) + 500) / 1000') = 0 then
    raise exception 'PIN: hr_trade_quotes_of no longer makes `made` by the rule this read repeats: re-derive this file'; end if;
end $mig$;

-- ── §1 THE READ ──────────────────────────────────────────────────────────────
create or replace function public.hr_trade_job_count_quote(p_slot int, p_recipe text, p_count int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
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
  v_b := public.hr_trade_job_bound(r.kind, r.rung, (v_q->>'level')::int, false, 0, 1000, v_n, 1000000000000);
  v_ms := (v_q->>'spent_ms')::bigint;
  v_stop := public.hr_trade_work_stop(v_uid, p_slot, now());
  if v_stop is not null and v_stop > now() then v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint; end if;
  return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'quote', jsonb_build_object(
    'ok', true, 'count', v_n, 'count_cap', v_q->'count_cap', 'level', v_q->'level', 'fee', v_q->'fee', 'spent_ms', v_ms,
    'made', (v_n::bigint * (case when v_stage = 'gather' then (v_b->>'yield_pm')::bigint else least((v_b->>'yield_pm')::bigint, 1000) end)
             * greatest(1, r.out) + 500) / 1000,
    'rule_ms', greatest(0, v_ms - v_left), 'ends_at', v_q->'ends_at'));
end $fn$;
revoke all on function public.hr_trade_job_count_quote(integer, text, integer) from public, anon, service_role;
grant execute on function public.hr_trade_job_count_quote(integer, text, integer) to authenticated;
do $mig$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_trade_job_count_quote(integer, text, integer) from hr_engine; end if;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_trade_job_count_quote', 'p_slot integer, p_recipe text, p_count integer', 'authenticated',
   'added 1128-job-amount.sql (lane/qa15-server): READ - the caller''s own hero''s quote of one recipe for a picked count, clamped to whole tries from 1 to the list''s own count; the start''s own fee, time and end; shares the list''s 30 a minute; writes nothing but its rate counter; never prices a start; dark (trade_jobs)')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the grant: authenticated only, its baseline row, hygiene STRICT
-- (b) ★ THE QA REPRO: a hero with 143 Copper Ore in Storage and a deed that wants 20: the list's Smelt quote takes all 143; the read for 123
--     answers 123 tries at the start's own fee, time and end, and the made goods by the list's rule; that press starts the job, takes 123
--     ore and leaves the deed's 20, the purse charged exactly that fee
-- (c) the read clamps: 0 and 100,001 are bad_count, 999 answers the list's own quote, the read at the list's count is the list's row; a shut
--     row answers its own refusal
-- (d) the read writes nothing but its counter and refuses past the shared limit
do $chk$
declare
  c_u constant uuid := '000000d7-0000-4000-a000-0000001128a1';
  v jsonb; q jsonb; l jsonb; v_g bigint; v_n bigint; v_x jsonb;
begin
  -- (a)
  if has_function_privilege('anon', 'public.hr_trade_job_count_quote(integer,text,integer)', 'execute')
     or has_function_privilege('service_role', 'public.hr_trade_job_count_quote(integer,text,integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_trade_job_count_quote(integer,text,integer)', 'execute')
     or not exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_trade_job_count_quote' and grantee = 'authenticated') then
    raise exception 'job-amount §4(a): the grants of the read are wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
  begin
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'job-amount §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-amount §4-harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    delete from public.player_inventory where user_id = c_u and item_id = 'copper_ore';
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_u, 'copper_ore', 143, now())
      on conflict (user_id, item_id) do update set qty = excluded.qty;
    insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
      on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();

    -- (b)
    delete from public.hr_rate_counters where user_id = c_u;
    l := (select x->'quote' from jsonb_array_elements(public.hr_trade_job_quotes(0)->'recipes') x where x->>'id' = 'bar_b0');
    if coalesce(l->>'ok', '') <> 'true' or (l->>'count')::int <> 143 then
      raise exception 'job-amount §4(b)-harness: the list quotes Smelt %', l; end if;
    v := public.hr_trade_job_count_quote(0, 'bar_b0', 123);
    q := v->'quote';
    v_x := public.hr_trade_job_quote(c_u, 0, 'bar_b0', 123);
    v_n := (select (123::bigint * (case when k.stage = 'gather' then b.y else least(b.y, 1000) end) * greatest(1, r.out) + 500) / 1000
              from public.hr_trade_recipes r join public.hr_trade_kinds k on k.kind = r.kind
             cross join lateral (select (public.hr_trade_job_bound(r.kind, r.rung, (l->>'level')::int, false, 0, 1000, 123, 1000000000000)->>'yield_pm')::bigint as y) b
             where r.recipe = 'bar_b0');
    if coalesce(v->>'ok', '') <> 'true' or (q->>'count')::int <> 123 or q->'fee' is distinct from v_x->'fee' or q->'spent_ms' is distinct from v_x->'spent_ms'
       or q->'ends_at' is distinct from v_x->'ends_at' or q->'level' is distinct from l->'level' or q->'count_cap' is distinct from l->'count_cap'
       or (q->>'made')::bigint is distinct from v_n or v_n < 1 then
      raise exception 'job-amount §4(b): 123 tries read %, the start decides %', q, v_x; end if;
    v_g := (select gold from public.account_wallet where user_id = c_u);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'bar_b0', (q->>'count')::int, (q->>'fee')::bigint, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select qty from public.account_bank where user_id = c_u and item_id = 'copper_ore') <> 20
       or (select gold from public.account_wallet where user_id = c_u) <> v_g - (q->>'fee')::bigint
       or (select count from public.trade_jobs where user_id = c_u and settled_at is null) <> 123 then
      raise exception 'job-amount §4(b): the press answered %, Storage keeps % ore', v - 'envelope',
        (select qty from public.account_bank where user_id = c_u and item_id = 'copper_ore'); end if;
    if jsonb_typeof(v->'envelope') is distinct from 'object' then raise exception 'job-amount §4(b): the press answered no envelope'; end if;
    perform public.hr_trade_job_end(0, true, gen_random_uuid());

    -- (c)
    update public.account_bank set qty = 143 where user_id = c_u and item_id = 'copper_ore';
    delete from public.trade_jobs where user_id = c_u;
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    l := (select x->'quote' from jsonb_array_elements(public.hr_trade_job_quotes(0)->'recipes') x where x->>'id' = 'bar_b0');
    if public.hr_trade_job_count_quote(0, 'bar_b0', 0)->>'error' is distinct from 'bad_count'
       or public.hr_trade_job_count_quote(0, 'bar_b0', 100001)->>'error' is distinct from 'bad_count'
       or public.hr_trade_job_count_quote(0, 'bar_b99', 1)->>'error' is distinct from 'bad_recipe'
       or public.hr_trade_job_count_quote(6, 'bar_b0', 1)->>'error' is distinct from 'bad_slot'
       or public.hr_trade_job_count_quote(1, 'bar_b0', 1)->>'error' is distinct from 'no_character'
       or public.hr_trade_job_count_quote(0, 'bar_b0', 999)->'quote' is distinct from l
       or public.hr_trade_job_count_quote(0, 'bar_b0', (l->>'count')::int)->'quote' is distinct from l then
      raise exception 'job-amount §4(c): the clamps answered %', jsonb_build_array(public.hr_trade_job_count_quote(0, 'bar_b0', 999)->'quote', l); end if;
    delete from public.account_bank where user_id = c_u and item_id = 'copper_ore';
    delete from public.hr_rate_counters where user_id = c_u;
    l := (select x->'quote' from jsonb_array_elements(public.hr_trade_job_quotes(0)->'recipes') x where x->>'id' = 'bar_b0');
    if coalesce(l->>'ok', '') = 'true' or public.hr_trade_job_count_quote(0, 'bar_b0', 5)->'quote' is distinct from l then
      raise exception 'job-amount §4(c): a shut row read % beside the list''s %', public.hr_trade_job_count_quote(0, 'bar_b0', 5)->'quote', l; end if;

    -- (d)
    v_n := (select count(*) from public.player_ledger where user_id = c_u);
    delete from public.hr_rate_counters where user_id = c_u;
    for v_g in 1..30 loop perform public.hr_trade_job_count_quote(0, 'bar_b0', 5); end loop;
    if public.hr_trade_job_count_quote(0, 'bar_b0', 5)->>'error' is distinct from 'rate_limited'
       or (select count(*) from public.player_ledger where user_id = c_u) <> v_n then
      raise exception 'job-amount §4(d): the 31st ask in a minute, or the ledger moved'; end if;

    raise exception using errcode = 'HRQ09', message = 'job-amount §4 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception 'job-amount §4: LEAKED a probe row'; end if;
  raise notice 'job-amount: a picked count is the server''s own quote; all green';
end $chk$;
