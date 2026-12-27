-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3320-work-time-while-working.sql — WORK TIME CAN BE BOUGHT WHILE A LONG JOB RUNS (claude/project-thread-2omotv, 2026-12-27;
--   Tyler, on live: "buying work time doesn't seem to work at all").
--
-- STATUS: supabase/migration-notes/3320-work-time-while-working.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in its name. It splices one body no later file of its base writes, pinned by md5. EDGE: none, either side of a deploy.
--   No begin/commit (CLAUDE.md §2).
-- THE FAULT. A job is charged to the hero's work day when it ENDS (hr_trade_job_close), and hr_work_block_quote (1071) read only that charge. Nine
--   hours into a job it still counted the whole day as left, so 2 h more "would not fit before midnight": day_ending, for a hero with 22 minutes
--   left on its screen. The standing rule reads the same quote: its block was never due while a job ran, then refused.
-- WHAT. The quote counts the running job's own time so far, by the settle's own fold (hr_work_fold) over the settle's own span: from the job's start
--   to now, and never past its true end (its work, or the day's stop: hr_trade_work_stop).
-- NOT CHANGED: the price, the four a day, the rule that a block is sold only while today can use it whole, what a block adds, what a job is
--   charged, every lock and every grant. A hero with no open job reads the same quote as before.
-- EXPLOIT SURFACE: a block may now be sold to a hero at a job, exactly when it would be sold had the job ended this instant. The time left it reports
--   is smaller or the same, never larger. REVERSIBLE: re-run 1071's hr_work_block_quote.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.trade_jobs') is null or to_regprocedure('public.hr_trade_work_stop(uuid,integer,timestamptz)') is null
     or to_regprocedure('public.hr_trade_order_bound(text,integer,integer,integer,integer,integer,integer,bigint)') is null
     or to_regprocedure('public.hr_work_fold(date,bigint,timestamptz,timestamptz,bigint,bigint,date)') is null then
    raise exception 'PRECONDITION: the trade jobs and the work day first (1059, 1073, 1645)'; end if;
end $mig$;

do $mig$
declare
  c_mark constant text := 'WORK-WHILE-WORKING (3320-work-time-while-working.sql)';
  v_oid oid := to_regprocedure('public.hr_work_block_quote(uuid,integer)');
  v_edits constant jsonb := jsonb_build_array(
    jsonb_build_array($o$v_why text; v_up int; v_max bigint;
begin$o$,
$n$v_why text; v_up int; v_max bigint;
  j public.trade_jobs%rowtype; v_full jsonb; v_to timestamptz; v_fold jsonb;
begin$n$),
    jsonb_build_array($o$  v_cap := v_base + v_bought * v_block;
$o$,
$n$  v_cap := v_base + v_bought * v_block;
  -- WORK-WHILE-WORKING (3320-work-time-while-working.sql): a job is charged when it ends, so what the open one has worked so far is folded on here,
  -- as its settle would charge it this instant (hr_trade_job_close): from its start to now, never past its own end or the day's stop.
  select * into j from public.trade_jobs t where t.user_id = p_user and t.slot = p_slot and t.settled_at is null;
  if found then
    v_full := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, 1000000000000);
    v_to := least(now(), greatest(j.started_at, least(j.started_at + coalesce((v_full->>'spent_ms')::bigint, 0) * interval '1 millisecond',
                                                      coalesce(public.hr_trade_work_stop(p_user, p_slot, j.started_at), j.ends_at))));
    v_fold := public.hr_work_fold(v_day, v_ms, j.started_at, v_to, v_base, v_bought * v_block, v_today);
    if (v_fold->>'day')::date = v_today then v_used := greatest(v_used, (v_fold->>'used_ms')::bigint); end if;
  end if;
$n$));
  v_src text; v_def text; v_e jsonb; v_n int;
begin
  if v_oid is null then raise exception 'PIN: hr_work_block_quote is missing'; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = v_oid);
  if position(c_mark in v_src) > 0 then return; end if;
  if md5(v_src) is distinct from 'c84834b1267423e77caf124691973ad0' then
    raise exception 'PIN: hr_work_block_quote is not the image this file splices (md5 %): another file moved it; re-derive', md5(v_src); end if;
  v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
  for v_e in select e.value from jsonb_array_elements(v_edits) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: the quote holds the line % times: %', v_n, left(v_e->>0, 120); end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back. Every reading is relative to now(), so no hour of the day refuses an apply. ──
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000007143320'; v_r public.hr_trade_recipes%rowtype; v_q jsonb; v_free jsonb; v_base bigint;
  v_since bigint := floor(extract(epoch from (now() - public.hr_utc_day_start(now()))) * 1000)::bigint; v_go bigint; v_job uuid := gen_random_uuid();
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'work-time-while-working probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused'; end if;
    v_free := public.hr_work_block_quote(v_u, 0);
    v_base := public.hr_work_base_ms(v_u, 0);
    if (v_free->>'left_ms')::bigint <> v_base then raise exception 'VERIFY: a hero with no job reads %, want its whole day', v_free; end if;
    -- a job begun up to 3 h ago, today, with days of work in it: what it has worked is what the quote counts
    v_go := least(v_since, 10800000);
    select * into v_r from public.hr_trade_recipes r where r.r_level = 1 and r.band = 0 order by r.recipe limit 1;
    insert into public.trade_jobs (id, user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, pace, tail, started_at, ends_at)
      values (v_job, v_u, 0, gen_random_uuid(), v_r.recipe, v_r.kind, v_r.trade, v_r.face, v_r.band, v_r.rung, 1, 100000, 0, v_r.inputs, '{}'::jsonb, 1, 1000, 0,
              now() - v_go * interval '1 millisecond', now() + interval '1 day');
    v_q := public.hr_work_block_quote(v_u, 0);
    if abs((v_q->>'used_ms')::bigint - v_go) > 1 or abs((v_q->>'left_ms')::bigint - (v_base - v_go)) > 1 then
      raise exception 'VERIFY: a job % ms in reads %', v_go, v_q; end if;
    if v_q->>'cap_ms' is distinct from v_free->>'cap_ms' or v_q->>'bought' is distinct from v_free->>'bought' then raise exception 'VERIFY: the job moved the cap or the count: %', v_q; end if;
    -- the job ends: the settle's own charge is what the quote already said
    perform public.hr_trade_job_close(v_u, 0, now(), true);
    if abs((public.hr_work_block_quote(v_u, 0)->>'used_ms')::bigint - (v_q->>'used_ms')::bigint) > 1 then
      raise exception 'VERIFY: the settle charged %, the quote said %', public.hr_work_block_quote(v_u, 0), v_q; end if;
    raise exception using errcode = 'HRP20', message = 'probe done';
  exception when sqlstate 'HRP20' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY: the probe leaked'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_work_block_quote(uuid,integer)', 'execute')) then
    raise exception 'VERIFY: a client role reaches the quote'; end if;
  raise notice 'work-time-while-working: the quote counts a running job, as its settle will charge it';
end $$;
