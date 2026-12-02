-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1110-meal-set-makes-a-kit.sql — ONE MEAL-LINE SET MAKES A KIT: AN HOUR OF USES (QA pass 7 item 5, lane/qa7-work,
--   systems-engineer, 2026-12-02; the game designer's ruling, CONFLICTS 2026-12-02 lane/reserve-rulings "RULED, QA pass 7 (5)").
--
-- STATUS: supabase/migration-notes/1110-meal-set-makes-a-kit.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1063-trade-formulas-catalogue.generated.sql (regenerated in this
--   lane: hr_trade_recipes.out) and 1073-k1-job-slice.sql, whose hr_trade_job_close it restates; after every file on its base. A retry
--   of 1073 keeps this body (1073's keep block, §10, by its MEAL-SET-KIT mark).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: supabase/functions/hr-accrue/catalogue.js jobCapped divides a set's sale bound by its goods (below); it ships with this
--   release's hr-accrue deploy. Until that deploy the old cap pays more for one Cooked Shrimp than its set's share, so APPLY THIS FILE
--   ONLY WITH THE DEPLOY (the vendor values in hr_hunt_vendor_value follow the same rule: tools/gen-hunt-sessions.mjs).
-- CLIENT: the Work window's last job and the town news read the goods (plain, fine, master) and the sets made (sets).
--
-- ── THE BUG (QA pass 7, the designer's ruling) ───────────────────────────────
-- Cooking does not pay. The trade catalogue prices one Cooked Shrimp as a meal KIT (half a kit-hour of the meal line: V 452 gp, fee 113
-- at jobFee 0.25), while the bar eats it one bite at a time like a 3 gp Salted Shrimp. RULING: one Cook set makes one kit, that is
-- round(the meal line's restore in a reference hour x the kind's split / the item's own restore) of its face (src/core/trades.js
-- setGoods; STORE_KIT.refRestore 28,000 x 0.5 / Cooked Shrimp's 96 = 146), so a crafted use costs a fraction of the store's.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_trade_recipes.out (1063, generated from setGoods): the goods one made set lands; 1 for every kind off the meal line.
-- hr_trade_job_close (1073's image, RESTATED): the roll is unchanged (hr_trade_roll, the twin of settleJob: sets made by quality, re-checked
--   inside hr_trade_job_bound exactly as before). A made set credits `out` of its face: Plain goods to Storage, Fine and Master to
--   company_stock, each sets x out. `out` is the recipe's at the settle (the catalogue the server holds, as the stage and the levers are).
--   The result's plain, fine and master are the GOODS credited; `sets` is the sets made (plain + fine + master sets) and `out` the goods a
--   set, so "failed" stays attempts - sets. The trade_out journal row's qty and qty_in are the goods (meta carries sets and out).
--   Unchanged: the fee (a set's, burned at the start; nothing new is charged), the inputs, returned and refunded sets, the fee refund,
--   the XP, the work day, the end reasons, the locks.
-- THE VENDOR (src/core/trades.js jobSaleBounds, supabase/functions/hr-accrue/catalogue.js jobCapped): one good sells for at most
--   floor((the floor's pay for its job's work + its inputs' sale) / out). Without it 146 Cooked Shrimp at 2 gp would pay 292 gp for a set
--   that cost a 113 gp fee and one shrimp. tests/vendor-shop-arbitrage.mjs and tests/trade-jobs.mjs TJ-KIT hold it.
-- REFUSAL CODES NEW: none.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged: the caller holds the hero's lock; one read of the recipe row more.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- An INVENTORY CREDIT grows: a meal-line set lands up to `out` goods (146 at band 0, 23 at band 8). `out` is the server's catalogue row,
-- never a client number; the sets are the roll's, bounded exactly as before; the fee is per set and unchanged. The NPC sale of every
-- job good is capped at its set's share (above), so goods made cannot be sold for more than their set cost. ON THE PRE-EA SECURITY LIST
-- (inventory credit, S-27's verb).
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- One primary-key read of hr_trade_recipes a settle. No new row.
--
-- REVERSIBLE: restate hr_trade_job_close from 1073-k1-job-slice.sql (md5 1ff6cb6b0bec6edaee3887735e0687d4) and regenerate 1063 without the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_trade_recipes' and column_name = 'out') then
    raise exception 'PRECONDITION: hr_trade_recipes.out first (1063-trade-formulas-catalogue.generated.sql, regenerated)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)');
  if v_md5 is null or v_md5 not in ('1ff6cb6b0bec6edaee3887735e0687d4', '73adfa7537ea339f9df9b6f963b2c0d2') then
    raise exception 'PIN: hr_trade_job_close prosrc md5 is %, expected 1073-k1-job-slice.sql''s or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 THE SETTLE CREDITS A SET'S GOODS ──────────────────────────────────────
create or replace function public.hr_trade_job_close(p_user uuid, p_slot int, p_at timestamptz, p_early boolean)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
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
  /* A SET'S GOODS (MEAL-SET-KIT): the recipe's own count, 1 where the catalogue names none */
  v_out := greatest(1, coalesce((select r.out from public.hr_trade_recipes r where r.recipe = j.recipe), 1));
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
             'fee_refund', v_fee_back, 'xp', (v_roll->>'xp')::bigint, 'worked_ms', v_ms);
  update public.trade_jobs set settled_at = now(), end_reason = v_reason, result = v_res where id = j.id;
  return jsonb_build_object('ok', true) || v_res;
end $fn$;
revoke all on function public.hr_trade_job_close(uuid, integer, timestamp with time zone, boolean) from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_trade_job_close(uuid, integer, timestamp with time zone, boolean) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────
-- (a) the body is this file's; no client role reaches it; every meal-line recipe's `out` is round(refRestore x split / its face's
--     restore) of the catalogue's own numbers (Cook Shrimp 146), every other recipe's 1.
-- (b) ★ THE RULING: a Cook Shrimp job of eight sets collected at its end lands its made sets x 146 Cooked Shrimp in Storage, the result
--     says the goods and the sets (attempts - sets failed), the trade_out row journals the goods, and the fee charged is eight sets'.
-- (c) a non-meal job (Catch Shrimp, a gather row) still lands one good a made set.
do $chk$
declare
  c_u constant uuid := '000000d7-0000-4000-a000-000000001110';
  v jsonb; v_job public.trade_jobs%rowtype; v_roll jsonb; v_ms bigint; v_g bigint; v_fee bigint; v_bank bigint;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)'::regprocedure)
     <> '73adfa7537ea339f9df9b6f963b2c0d2' then raise exception 'meal-set-makes-a-kit §4(a): hr_trade_job_close is not this file''s'; end if;
  if has_function_privilege('anon', 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'execute') then
    raise exception 'meal-set-makes-a-kit §4(a): a client role reaches the settle'; end if;
  if (select out from public.hr_trade_recipes where recipe = 'meal_b0') is distinct from 146
     or exists (select 1 from public.hr_trade_recipes r join public.hr_trade_kinds k on k.kind = r.kind where k.line is distinct from 'meal' and r.out <> 1)
     or exists (select 1 from public.hr_trade_recipes r join public.hr_trade_kinds k on k.kind = r.kind where k.line = 'meal' and r.out < 2) then
    raise exception 'meal-set-makes-a-kit §4(a): the catalogue''s set goods are %', (select jsonb_object_agg(recipe, out) from public.hr_trade_recipes where out <> 1); end if;
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'meal-set-makes-a-kit §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'meal-set-makes-a-kit §4-harness: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    delete from public.player_inventory where user_id = c_u and slot = 0 and item_id in ('shrimp', 'cooked_shrimp');
    delete from public.account_bank where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp');
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'shrimp', 8);
    insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
      on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();

    -- (b) eight Cook Shrimp sets, collected at the job's end
    v_fee := public.hr_trade_job_fee('meal', 0, 8);
    v_g := (select gold from public.account_wallet where user_id = c_u);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'meal_b0', 8, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select gold from public.account_wallet where user_id = c_u) <> v_g - v_fee then
      raise exception 'meal-set-makes-a-kit §4(b): eight sets answered % (purse %, want %)', v - 'envelope', (select gold from public.account_wallet where user_id = c_u), v_g - v_fee; end if;
    select * into v_job from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
    v_ms := floor(extract(epoch from (v_job.ends_at - v_job.started_at)) * 1000)::bigint;
    update public.trade_jobs set started_at = started_at - v_ms * interval '1 millisecond' - interval '1 minute',
                                 ends_at = ends_at - v_ms * interval '1 millisecond' - interval '1 minute' where id = v_job.id;
    select * into v_job from public.trade_jobs where id = v_job.id;
    v_roll := public.hr_trade_roll(v_job.kind, v_job.rung, v_job.level, false, 0, 1000, v_job.count, v_ms, v_job.seed);
    v := public.hr_trade_job_close(c_u, 0, now(), false);
    v_bank := coalesce((select qty from public.account_bank where user_id = c_u and item_id = 'cooked_shrimp'), 0);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'attempts')::int <> 8 or (v->>'out')::int <> 146
       or (v->>'sets')::bigint <> (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint
       or (v->>'plain')::bigint <> (v_roll->>'plain')::bigint * 146 or v_bank <> (v_roll->>'plain')::bigint * 146
       or coalesce((select sum(qty) from public.player_ledger where user_id = c_u and meta->>'reason' = 'trade_out' and meta->>'job' = v_job.id::text), 0)
          <> ((v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint) * 146
       or (select gold from public.account_wallet where user_id = c_u) <> v_g - v_fee then
      raise exception 'meal-set-makes-a-kit §4(b): the settle answered % with % Cooked Shrimp in Storage (roll %)', v, v_bank, v_roll; end if;

    -- (c) a gather row lands one good a made set
    delete from public.account_bank where user_id = c_u and item_id = 'shrimp';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'fish_b0', 4, public.hr_trade_job_fee('fish', 0, 4), gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'meal-set-makes-a-kit §4(c)-harness: Catch Shrimp answered %', v - 'envelope'; end if;
    select * into v_job from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
    v_ms := floor(extract(epoch from (v_job.ends_at - v_job.started_at)) * 1000)::bigint;
    update public.trade_jobs set started_at = started_at - v_ms * interval '1 millisecond' - interval '1 minute',
                                 ends_at = ends_at - v_ms * interval '1 millisecond' - interval '1 minute' where id = v_job.id;
    select * into v_job from public.trade_jobs where id = v_job.id;
    v_roll := public.hr_trade_roll(v_job.kind, v_job.rung, v_job.level, false, 0, 1000, v_job.count, v_ms, v_job.seed);
    v := public.hr_trade_job_close(c_u, 0, now(), false);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'out')::int <> 1 or (v->>'plain')::bigint <> (v_roll->>'plain')::bigint
       or coalesce((select qty from public.account_bank where user_id = c_u and item_id = 'shrimp'), 0) <> (v_roll->>'plain')::bigint then
      raise exception 'meal-set-makes-a-kit §4(c): Catch Shrimp settled % (roll %)', v, v_roll; end if;

    raise exception using errcode = 'HRQ20', message = 'meal-set-makes-a-kit §4 complete - rolling back';
  exception when sqlstate 'HRQ20' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u) then
    raise exception 'meal-set-makes-a-kit §4: LEAKED a probe row'; end if;
  raise notice 'meal-set-makes-a-kit: a meal-line set lands an hour of uses, every other set one good; all green';
end $chk$;
