-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1192-job-took-from.sql — A TOWN JOB'S RESULT SAYS WHAT IT TOOK AND FROM WHERE, AND WHAT IT HANDED BACK
--   (lane/work-storage-supplies, backend-architect, 2026-12-08; the work-bugs lane's finding: a Cook Shrimp job's Raw Shrimp looked lost).
--
-- STATUS: supabase/migration-notes/1192-job-took-from.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It splices hr_trade_job_close over
--   1129-terms-at-start.sql's image (PINNED in §0). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its
--   CLAUDE.md §4 self-check (§4 below).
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
-- One splice pair, marker JOB-TOOK-FROM. The body keeps 1110's mark "MEAL-SET-KIT (1110", so a retry of 1073-k1-job-slice.sql still
--   keeps it (1073's keep block reads that mark: §4(a) asserts it is there).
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

-- ── §1 THE SPLICES (marker JOB-TOOK-FROM; one anchor each) ───────────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- what the settle hands back, item by item, as it credits Storage
    (1, $a$    v_n := l.per * (v_ret + v_unused);
    if v_n > 0 then
      insert into public.account_bank as b (user_id, item_id, qty) values (p_user, l.item, v_n)
$a$,
     $b$    v_n := l.per * (v_ret + v_unused);
    if v_n > 0 then
      -- JOB-TOOK-FROM (1192-job-took-from.sql): the result's `back` is this credit, item by item
      v_back := v_back || jsonb_build_object(l.item, v_n);
      insert into public.account_bank as b (user_id, item_id, qty) values (p_user, l.item, v_n)
$b$),
    -- the result says what the start took and from where, and what this settle handed back and where
    (2, $a$             'fee_refund', v_fee_back, 'xp', (v_roll->>'xp')::bigint, 'worked_ms', v_ms);
$a$,
     $b$             'fee_refund', v_fee_back, 'xp', (v_roll->>'xp')::bigint, 'worked_ms', v_ms,
             /* JOB-TOOK-FROM (1192-job-took-from.sql): the start's take by place (the job's own `took`: the bag first, then Storage),
                and this settle's hand-back and where it put it (every returned or unattempted set goes to the account's Storage) */
             'took', j.took, 'back', jsonb_build_object('storage', v_back));
$b$)
  ) t(n, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)'::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement (whose text keeps its anchor's)
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'JOB-TOOK-FROM splice %: hr_trade_job_close holds its anchor % times, want 1', v_r.n, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE PIN AND THE GRANTS: the body landed on its post pin and keeps 1110's mark (1073's retry keeps it by it); the settle
--     reaches no client role; the three job verbs are still the signed-in client's and never anon's; grant hygiene is quiet.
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
