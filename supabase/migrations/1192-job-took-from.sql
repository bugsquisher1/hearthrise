-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1192-job-took-from.sql — A TOWN JOB'S RESULT SAYS WHAT IT TOOK AND FROM WHERE, AND WHAT IT HANDED BACK
--   (lane/work-storage-supplies, backend-architect, 2026-12-08; the work-bugs lane's finding: a Cook Shrimp job's Raw Shrimp looked lost).
--
-- STATUS: supabase/migration-notes/1192-job-took-from.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It restates hr_trade_job_close whole
--   over 1129-terms-at-start.sql's image (PINNED in §0). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with
--   its CLAUDE.md §4 self-check (§4 below).
-- AMENDED IN PLACE (lane/patch-chain-restate, 2026-12-10, while STAGED): §1 restates the body whole instead of splicing it, because 1129
--   had already spliced it and a second splice made a 2-deep chain (tests/patch-chain-guard.mjs PATCH-3). The body is byte for byte the
--   splices' (prosrc md5 9a2d294a; the replay's pg_get_functiondef, grants and every other public function unchanged).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): docs/design/redesign/13-security-list.md S-90 (a changed body of an inventory credit; it moves
--   nothing new).
--
-- ── THE BUG ──────────────────────────────────────────────────────────────────
-- A town job takes its inputs from the hero's bag first, then the account's Storage (hr_trade_job_start through hr_materials_take, 2027-01-10).
-- The player was never told: a Cook Shrimp job took 146 Raw Shrimp a set out of Storage, Storage read fewer, and the shrimp looked lost.
-- They were not (the ledger's trade_in row names every one, `took` by place). And a stop hands every unattempted set's inputs back to
-- STORAGE whichever place they came from, so shrimp taken from the bag came back in Storage, unsaid too.
-- The start's answer already carries the take (its `job` is the trade_jobs row less its seed, `took` included). The result did not: a
-- Collect, a Stop and the sweep's settle answered the goods, the XP and the sets handed back, never which items or where.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_trade_job_close's result (trade_jobs.result; the Collect and Stop answer, hr_trade_job_end; the cron's sweep; hr_trade_job_quotes'
--   `last.result`; the key's receipt in player_intents) gains two keys, both the server's own:
--     took   { bag: { item: n }, storage: { item: n } }   what the START took and from where: the job row's `took`, written by
--            hr_trade_job_start from hr_materials_take's `from` in the transaction that took them (the bag first, then Storage). An empty
--            place is {}. A job with no inputs (a gather) took { bag: {}, storage: {} }.
--     back   { storage: { item: n } }                     what THIS settle handed back and where it put it: every returned set (a yield
--            over 1000) and every unattempted set, each item's count exactly the account_bank credit the settle wrote (the same loop, the
--            same v_n), and so exactly the trade_return and trade_refund journal rows' items summed. {} when it handed nothing back.
-- A result settled before this file carries neither key: the client says nothing for it (absent is "the server did not say", never 0).
-- Nothing else moves: no column, no grant, no new statement (both values are already in hand: the row the settle locked, the loop it ran).
-- The body is restated whole (§1), marker JOB-TOOK-FROM on its two new lines. It keeps 1110's mark "MEAL-SET-KIT (1110", so a retry of
--   1073-k1-job-slice.sql still keeps it (1073's keep block reads that mark: §4(a) asserts it is there).
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- Unchanged. The settle runs under the hero's lock (hr_hunt_lock, or the sweep's try-locks) and the account DEPOT key; `took` is read
-- from the row it holds FOR UPDATE, `back` is built in the same loop that credits Storage, so the words and the credit can never disagree.
-- A replayed Collect or Stop answers its stored receipt (player_intents.result = this result), the same keys included.
--
-- ── EXPLOIT SURFACE DELTA ──────────────────────────────────────────────────
-- None new. Two read-only keys on a result the caller's own hero already reads; no client value reaches either (the start writes `took`
-- from hr_materials_take, the settle builds `back` from its own credits). No grant moves (§4 asserts the settle reaches no client role).
--
-- ── COST (100x players) ────────────────────────────────────────────────────
-- About 60 bytes a settled job row (`took` and `back` of one or two inputs), ~240,000 rows kept 30 days at 100x: ~14 MB. Zero statements,
-- zero ledger rows, zero row writes added to a settle (rule 10).
--
-- EDGE: none. CLIENT: the Work window says the start's take (src/shell/windows/work-jobs.js answerLine, from the start's answer
--   `job.took`) and the last job's take and hand-back (lastLineOf, from the result's `took` and `back`; src/session/job-quotes.js lastOf).
-- REVERSIBLE: restate hr_trade_job_close from §0's pre pin (1129's image, 018330d2): the result loses two keys, nothing else moves.
-- WIPE: nothing new to wipe (both keys live in trade_jobs.result, which the wipe already takes).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (the replayed chain through 1189: 1129's splice),
-- or this file's own (a second apply).
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trade_jobs' and column_name = 'took') then
    raise exception 'PRECONDITION: trade_jobs.took (1073-k1-job-slice.sql) is missing'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc
   where oid = to_regprocedure('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)');
  if v_md5 is null then raise exception 'PIN: hr_trade_job_close is missing'; end if;
  if v_md5 not in ('018330d2346576a34c74f516033e8943', '9a2d294a33a1142b58b26149a1587790') then
    raise exception 'PIN: hr_trade_job_close prosrc md5 is %, neither 1129-terms-at-start.sql''s image (018330d2) nor this file''s own: another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE SETTLE, RESTATED WHOLE (1129-terms-at-start.sql's image plus the two JOB-TOOK-FROM lines) ──────────
-- 1129 spliced this body once since 1110-meal-set-makes-a-kit.sql restated it, and a second splice here left the settle that moves every
-- job's goods in no file (tests/patch-chain-guard.mjs PATCH-3), so it is written out: byte for byte what the two splices made (prosrc md5
-- 9a2d294a, §4(a)). The JOB-TOOK-FROM lines are the `back` credit in the hand-back loop and the result's `took` and `back` keys.
create or replace function public.hr_trade_job_close(p_user uuid, p_slot integer, p_at timestamp with time zone, p_early boolean)
 returns jsonb
 language plpgsql
 set search_path to 'public', 'pg_catalog'
as $function$
declare
  j public.trade_jobs%rowtype; v_stop timestamptz; v_full jsonb; v_end timestamptz; v_at timestamptz; v_reason text; v_ms bigint;
  v_roll jsonb; v_b jsonb; v_made bigint; v_ret bigint; v_unused bigint; v_back jsonb := '{}'::jsonb; v_retd jsonb := '{}'::jsonb;
  v_refd jsonb := '{}'::jsonb; l record; v_n bigint; w jsonb; f jsonb; v_kind text; v_intent text; v_res jsonb; v_q int;
  v_fee_back bigint := 0; v_claim text; v_ver bigint; v_a jsonb; v_out bigint;
begin
  -- K1 (1073-k1-job-slice.sql): THE SETTLE (header §3). The caller holds the hero's lock (hr_hunt_lock, or the sweep's try-locks).
  -- MEAL-SET-KIT (1110-meal-set-makes-a-kit.sql): a made set credits hr_trade_recipes.out goods of its face (a meal-line set is an hour of
  -- uses); the result's plain, fine and master are the goods, `sets` the sets made.
  select * into j from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null for update;
  if not found then return null; end if;
  v_stop := public.hr_trade_work_stop(p_user, p_slot, j.started_at);
  v_full := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, 1000, j.count, 1000000000000);
  if v_full is null or v_stop is null then raise exception using errcode = 'HRJ02', message = 'trade job: the catalogue refuses job ' || j.id; end if;
  v_end := greatest(j.started_at, least(j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond'), v_stop));
  if not coalesce(p_early, false) and v_end > p_at then
    -- NOT DONE YET (bought work lengthened the day under it): the planned end moves up to the true one, never down.
    update public.trade_jobs set ends_at = greatest(ends_at, v_end) where id = j.id;
    return jsonb_build_object('ok', false, 'error', 'not_due', 'ends_at', greatest(j.ends_at, v_end));
  end if;
  v_at := greatest(j.started_at, least(p_at, v_end));
  v_reason := case when v_at < v_end then 'stop'
                   when v_end >= j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond') then 'done' else 'work_cap' end;
  v_ms := floor(extract(epoch from (v_at - j.started_at)) * 1000)::bigint;
  v_roll := public.hr_trade_roll(j.kind, j.rung, j.level, false, 0, 1000, j.count, v_ms, j.seed);
  v_b := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, 1000, j.count, v_ms);
  v_made := (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint;
  v_ret := (v_roll->>'returned')::bigint;
  /* THE BOUND, once more (09 6): attempts and XP exact, units and returned sets at most. A roller that ever passed it is a defect */
  if v_roll is null or v_b is null or (v_roll->>'attempts')::bigint <> (v_b->>'attempts')::bigint or (v_roll->>'xp')::bigint <> (v_b->>'xp')::bigint
     or v_made > (v_b->>'units_max')::bigint or v_ret > (v_b->>'returned_max')::bigint then
    raise exception using errcode = 'HRJ03', message = 'trade job: the roll ' || coalesce(v_roll::text, 'null') || ' passes the bound ' || coalesce(v_b::text, 'null'); end if;
  v_unused := j.count - (v_roll->>'attempts')::bigint;
  /* A SET'S GOODS (MEAL-SET-KIT), AS THE START FROZE THEM (TERMS-AT-START, 1129-terms-at-start.sql; Security B-1): the job's own `out`,
     written when its inputs and fee were taken (hr_trade_job_terms), never the catalogue at the settle */
  v_out := j.out;
  /* THE ACCOUNT DEPOT, after the hero (the house's order), before any Storage row */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));
  -- the goods: Plain to Storage, Fine and Master to the company's stock, each made set its `out` goods
  if (v_roll->>'plain')::bigint > 0 then
    insert into public.account_bank as b (user_id, item_id, qty) values (p_user, j.face, (v_roll->>'plain')::bigint * v_out)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  foreach v_q in array array[1, 2] loop
    v_n := (v_roll->>(case v_q when 1 then 'fine' else 'master' end))::bigint * v_out;
    if v_n > 0 then
      insert into public.company_stock as s (user_id, item_id, quality, qty) values (p_user, j.face, v_q, v_n)
        on conflict (user_id, item_id, quality) do update set qty = s.qty + excluded.qty, updated_at = now();
    end if;
  end loop;
  -- the sets: returned by a yield over 1000, and the unattempted ones, back to Storage
  for l in select key as item, value::bigint as per from jsonb_each_text(j.inputs) order by key loop
    if v_ret > 0 then v_retd := v_retd || jsonb_build_object(l.item, l.per * v_ret); end if;
    if v_unused > 0 then v_refd := v_refd || jsonb_build_object(l.item, l.per * v_unused); end if;
    v_n := l.per * (v_ret + v_unused);
    if v_n > 0 then
      -- JOB-TOOK-FROM (1192-job-took-from.sql): the result's `back` is this credit, item by item
      v_back := v_back || jsonb_build_object(l.item, v_n);
      insert into public.account_bank as b (user_id, item_id, qty) values (p_user, l.item, v_n)
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    end if;
  end loop;
  v_kind := case when (select stage from public.hr_trade_kinds where kind = j.kind) = 'gather' then 'gather' else 'craft' end;
  v_intent := 'trade_job:' || j.recipe;
  -- THE FEE OF EVERY SET NEVER ATTEMPTED comes back (09 4.11 row 5, ONE-TOWN-WORK): fee - ceil(fee x attempted / count), the same instant
  -- the materials do, through ONE hr_apply gold credit journalled trade_fee_refund under a key derived from the job (a job settles once;
  -- the key makes a second credit impossible on any path). At most the fee this job burned, never more; the attempted sets keep theirs.
  -- The purse after the Storage rows (the house's lock order). A refusal (the account's daily budget, a fuse) raises: nothing of the
  -- settle lands, the sweep retries next minute.
  if v_unused > 0 and j.fee > 0 then
    v_fee_back := j.fee - ((j.fee * (j.count - v_unused) + j.count - 1) / j.count);
  end if;
  if v_fee_back > 0 then
    v_claim := current_setting('request.jwt.claim.sub', true);
    if auth.uid() is distinct from p_user then perform set_config('request.jwt.claim.sub', p_user::text, true); end if;
    select version into v_ver from public.player_state where user_id = p_user and slot = p_slot;
    v_a := public.hr_apply(p_user, p_slot, v_ver, md5('trade_fee_refund:' || j.id::text)::uuid, jsonb_build_object(
             'gold', v_fee_back,
             'journal', jsonb_build_object('kind', v_kind, 'intent', v_intent,
                                           'meta', jsonb_build_object('reason', 'trade_fee_refund', 'recipe', j.recipe, 'job', j.id, 'band', j.band,
                                                                      'fee', j.fee, 'count', j.count, 'sets', v_unused, 'refund', v_fee_back,
                                                                      'end', v_reason))));
    perform set_config('request.jwt.claim.sub', coalesce(v_claim, ''), true);
    if coalesce(v_a->>'ok', 'false') <> 'true' or coalesce(v_a->>'replayed', 'false') = 'true' then
      raise exception using errcode = 'HRJ04', message = 'trade job: the fee refund was refused: ' || coalesce(v_a::text, 'null'); end if;
  end if;
  -- the company's XP, last
  if (v_roll->>'xp')::bigint > 0 then
    insert into public.company_trade_xp as x (user_id, trade_id, xp) values (p_user, j.trade, (v_roll->>'xp')::bigint)
      on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp, updated_at = now();
  end if;
  -- the work day: the job's own span [started, the settle's instant], folded as the town work it was
  w := public.hr_work_state(p_user, p_slot);
  f := public.hr_work_fold(nullif(w->>'day', '')::date, (w->>'used_ms')::bigint, j.started_at, v_at, (w->>'base_ms')::bigint,
                           (w->>'extra_ms')::bigint, (w->>'today')::date);
  update public.player_state set work_day = (f->>'day')::date, work_ms = least(86400000, greatest(0, (f->>'used_ms')::bigint)),
         version = version + 1, updated_at = now()
   where user_id = p_user and slot = p_slot;
  -- the journal: one row a reason that moved something (the fee refund is hr_apply's own row, above); trade_out counts the goods
  if v_made > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
    values (p_user, p_slot, v_kind, v_intent, j.face, v_made * v_out, 0, v_made * v_out,
            jsonb_build_object('reason', 'trade_out', 'recipe', j.recipe, 'job', j.id, 'band', j.band,
                               'plain', (v_roll->>'plain')::bigint * v_out, 'fine', (v_roll->>'fine')::bigint * v_out,
                               'master', (v_roll->>'master')::bigint * v_out, 'sets', v_made, 'out', v_out));
  end if;
  if v_retd <> '{}'::jsonb then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (p_user, p_slot, v_kind, v_intent, (select sum(value::bigint) from jsonb_each_text(v_retd)), 0,
            jsonb_build_object('reason', 'trade_return', 'recipe', j.recipe, 'job', j.id, 'sets', v_ret, 'items', v_retd));
  end if;
  if v_refd <> '{}'::jsonb then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (p_user, p_slot, v_kind, v_intent, (select sum(value::bigint) from jsonb_each_text(v_refd)), 0,
            jsonb_build_object('reason', 'trade_refund', 'recipe', j.recipe, 'job', j.id, 'sets', v_unused, 'items', v_refd, 'end', v_reason));
  end if;
  if (v_roll->>'xp')::bigint > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
    values (p_user, p_slot, v_kind, v_intent, 0,
            jsonb_build_object('reason', 'trade_xp', 'recipe', j.recipe, 'job', j.id, 'trade', j.trade, 'xp', (v_roll->>'xp')::bigint,
                               'level', j.level, 'worked_ms', v_ms));
  end if;
  v_res := jsonb_build_object('job', j.id, 'recipe', j.recipe, 'end', v_reason, 'at', v_at, 'count', j.count,
             'attempts', (v_roll->>'attempts')::bigint, 'plain', (v_roll->>'plain')::bigint * v_out, 'fine', (v_roll->>'fine')::bigint * v_out,
             'master', (v_roll->>'master')::bigint * v_out, 'sets', v_made, 'out', v_out, 'returned', v_ret, 'refunded', v_unused,
             'fee_refund', v_fee_back, 'xp', (v_roll->>'xp')::bigint, 'worked_ms', v_ms,
             /* JOB-TOOK-FROM (1192-job-took-from.sql): the start's take by place (the job's own `took`: the bag first, then Storage),
                and this settle's hand-back and where it put it (every returned or unattempted set goes to the account's Storage) */
             'took', j.took, 'back', jsonb_build_object('storage', v_back));
  update public.trade_jobs set settled_at = now(), end_reason = v_reason, result = v_res where id = j.id;
  return jsonb_build_object('ok', true) || v_res;
end $function$;

-- the settle runs for no client role (§4(a)): a restatement keeps the grants it found, and this says so again
revoke all on function public.hr_trade_job_close(uuid, integer, timestamp with time zone, boolean) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE PIN AND THE GRANTS: the body landed on its post pin and keeps 1110's mark (1073's retry keeps it by it); the restatement
--     kept the settle's shape (volatile, not SECURITY DEFINER, its search_path); the settle reaches no client role; the three job
--     verbs are still the signed-in client's and never anon's; grant hygiene is quiet.
-- (b) ★ THE JOB VIEWED, STOPPED AT ONCE: a hero holds 100 Raw Shrimp in its bag and 192 in Storage; two Cook Shrimp sets (292) start:
--     the start's answer says it took 100 from the bag and 192 from Storage. Stopped at once (hr_trade_job_end, early), the answer's
--     `took` is the start's, `back` is 292 Raw Shrimp to Storage, exactly the trade_refund row's items, and Storage now holds those 292
--     (the bag's 100 came back in Storage: the case the words exist for).
-- (c) ★ A FINISHED JOB, THE BROWSER CLOSED: two sets again, all from Storage, run to their end and collected by the cron's sweep: the
--     stored result's `took` is the start's (Storage only, the bag's place empty), `back` equals the trade_return and trade_refund rows'
--     items summed ({} when none), and hr_trade_job_quotes' `last.result` carries both, as the Work window reads them.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000c5e01190';
  v jsonb; v_job public.trade_jobs%rowtype; v_fee bigint; v_ms bigint; v_snap text; v_per bigint; v_back jsonb; v_q jsonb;
begin
  -- (a)
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)'::regprocedure)
       is distinct from '9a2d294a33a1142b58b26149a1587790'
     or (select position('JOB-TOOK-FROM (1192-job-took-from.sql' in prosrc) = 0 or position('MEAL-SET-KIT (1110' in prosrc) = 0
           from pg_proc where oid = 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)'::regprocedure) then
    raise exception 'job-took-from §4(a): hr_trade_job_close did not land on its post pin, or lost a mark 1073''s retry keeps it by'; end if;
  if (select p.prosecdef or p.provolatile <> 'v' or p.proconfig is distinct from array['search_path=public, pg_catalog']
        from pg_proc p where p.oid = 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)'::regprocedure) then
    raise exception 'job-took-from §4(a): the restated settle lost its shape (volatile, not SECURITY DEFINER, search_path public, pg_catalog)'; end if;
  foreach v_snap in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_snap, 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'execute') then
      raise exception 'job-took-from §4(a): % reaches the settle', v_snap; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_trade_job_end(integer,boolean,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_trade_job_quotes(integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_trade_job_end(integer,boolean,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_trade_job_quotes(integer)', 'execute') then
    raise exception 'job-took-from §4(a): a job verb''s grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Took') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'job-took-from §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-took-from §4-harness: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    delete from public.player_inventory where user_id = c_u and slot = 0 and item_id in ('shrimp', 'cooked_shrimp');
    delete from public.account_bank where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp');
    insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
      on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
    select (inputs->>'shrimp')::bigint into v_per from public.hr_trade_recipes where recipe = 'meal_b0';
    if v_per is null or v_per <= 100 then raise exception 'job-took-from §4-harness: Cook Shrimp takes % Raw Shrimp a set, want over 100', v_per; end if;
    v_fee := public.hr_trade_job_fee('meal', 0, 2);

    -- (b) THE JOB VIEWED, STOPPED AT ONCE
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, 'shrimp', 100);
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'shrimp', 2 * v_per - 100);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'meal_b0', 2, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-took-from §4(b)-harness: two Cook Shrimp sets answered %', v - 'envelope'; end if;
    if v->'job'->'took' is distinct from jsonb_build_object('bag', jsonb_build_object('shrimp', 100), 'storage', jsonb_build_object('shrimp', 2 * v_per - 100)) then
      raise exception 'job-took-from §4(b): the start''s answer says it took %, want 100 from the bag and % from Storage', v->'job'->'took', 2 * v_per - 100; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_end(0, true, gen_random_uuid());
    v_back := coalesce((select meta->'items' from public.player_ledger where user_id = c_u and meta->>'reason' = 'trade_refund' order by at desc limit 1), '{}'::jsonb);
    if coalesce(v->>'ok', '') <> 'true' or v->'took' is distinct from jsonb_build_object('bag', jsonb_build_object('shrimp', 100), 'storage', jsonb_build_object('shrimp', 2 * v_per - 100))
       or (v->>'refunded')::bigint <> 2 or v->'back' is distinct from jsonb_build_object('storage', v_back)
       or v_back is distinct from jsonb_build_object('shrimp', 2 * v_per)
       or (select qty from public.account_bank where user_id = c_u and item_id = 'shrimp') is distinct from 2 * v_per
       or exists (select 1 from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'shrimp') then
      raise exception 'job-took-from §4(b): a stop at once answered took % back % (refund rows %, Storage %, want both sets'' % Raw Shrimp back in Storage)',
        v->'took', v->'back', v_back, (select qty from public.account_bank where user_id = c_u and item_id = 'shrimp'), 2 * v_per; end if;

    -- (c) A FINISHED JOB, THE BROWSER CLOSED: the sweep settles it (the stopped job's settle put an hour back: one transaction has one
    --     now(), and the read names the newest settled job)
    update public.trade_jobs set settled_at = settled_at - interval '1 hour' where user_id = c_u and settled_at is not null;
    update public.player_state set work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'meal_b0', 2, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-took-from §4(c)-harness: two Cook Shrimp sets from Storage answered %', v - 'envelope'; end if;
    select * into v_job from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
    v_ms := floor(extract(epoch from (v_job.ends_at - v_job.started_at)) * 1000)::bigint;
    update public.trade_jobs set started_at = started_at - v_ms * interval '1 millisecond' - interval '1 minute',
                                 ends_at = ends_at - v_ms * interval '1 millisecond' - interval '1 minute' where id = v_job.id;
    v := public.hr_trade_jobs_sweep(10, c_u);
    select * into v_job from public.trade_jobs where id = v_job.id;
    select coalesce(jsonb_object_agg(k, s), '{}'::jsonb) into v_back
      from (select e.key as k, sum(e.value::bigint) as s from public.player_ledger p, jsonb_each_text(p.meta->'items') e
             where p.user_id = c_u and p.meta->>'job' = v_job.id::text and p.meta->>'reason' in ('trade_return', 'trade_refund') group by e.key) x;
    if (v->>'settled')::int <> 1 or v_job.settled_at is null
       or v_job.result->'took' is distinct from jsonb_build_object('bag', '{}'::jsonb, 'storage', jsonb_build_object('shrimp', 2 * v_per))
       or v_job.result->'back' is distinct from jsonb_build_object('storage', v_back)
       or (v_job.result->>'attempts')::bigint < 1 then
      raise exception 'job-took-from §4(c): the sweep (%) stored took % back % (journal %), want all % Raw Shrimp from Storage', v,
        v_job.result->'took', v_job.result->'back', v_back, 2 * v_per; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v_q := public.hr_trade_job_quotes(0);
    if coalesce(v_q->>'ok', '') <> 'true' or v_q->'last'->>'id' is distinct from v_job.id::text
       or v_q->'last'->'result'->'took' is distinct from v_job.result->'took' or v_q->'last'->'result'->'back' is distinct from v_job.result->'back' then
      raise exception 'job-took-from §4(c): the Work window''s read names the last job % with took % back %', v_q->'last'->>'id',
        v_q->'last'->'result'->'took', v_q->'last'->'result'->'back'; end if;

    raise exception using errcode = 'HR190', message = 'job-took-from §4 complete - rolling back';
  exception when sqlstate 'HR190' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.trade_jobs where user_id = c_u) or exists (select 1 from public.account_bank where user_id = c_u) then
    raise exception 'job-took-from §4: a probe row outlived the check'; end if;
  raise notice 'job-took-from: a job''s result says what its start took and from where, and what its settle handed back to Storage, viewed and closed; all green';
end $chk$;
