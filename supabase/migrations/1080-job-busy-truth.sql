-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1080-job-busy-truth.sql — A HERO AT A TRADE JOB IS BUSY AT EVERY HUNT DOOR, AND "BURN ALL" HAS THE SERVER'S COUNT
--   (lane/bench-cut-assembled, backend-architect, 2026-11-28; 09-crafting.md 4.17; the client lane's "NEEDS THE SERVER" (a), (b), (c),
--   lane/bench-cut-client-2 HANDOFFS 2026-11-28).
--
-- STATUS: supabase/migration-notes/1080-job-busy-truth.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base: after 1073 (trade_jobs, the
--   HRJ01 guard hr_trade_job_busy) and 1079 (the cut; the Great Hearth's fuel run is the one artisan run, hr_bench_makes its count).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. The engine already reads a run's count left from the `bench_run` section (1026: envelope.js activeLeft) and ends the
--   run on it; this file only makes the server write that count for a run started with none.
--
-- ── WHY (each found by the client lane, played on a replayed chain) ──────────────────────────────────────────────────────────
-- (a) A party member at a trade job read `ready: true` in hr_hunt_party_view, and the leader's Start then RAISED HRJ01 (1073's
--     hr_trade_job_busy, when the member's pointer left idle): the browser of another account could not know the seat was busy, and
--     the press failed whole with an exception instead of naming the seat.
-- (b) hr_carry_on's plan (hr_carry_on_plan_of) did not read trade_jobs, so an own hero at a job planned `go`; its entry raised HRJ01,
--     which the per-hero block (it catches HRC70 only) let through, and the whole press failed for every hero.
-- (c) "Burn all" (a fuel run set with no count) left active_left and active_count null, so the `bench_run` section had no number to
--     say and its end was never written (job_end is written for counted runs only).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- §1 hr_hunt_enter_check SPLICED ONCE (the door's predicate, every refusal hr_hunt_enter_for answers, in its order; the party view's
--    seat readiness, the party Start and Carry on's plan all ask it): right after `hunt_open`, a hero holding an open trade job is
--    refused `{ ok: false, error: 'trade_job_open', job: { recipe, name } }`. So the view's seat reads `ready: false, ready_why:
--    'trade_job_open'`, hr_hunt_party_start answers `not_ready` naming that seat (nothing entered, no raise), and the plan says the
--    hero `no` with `why: 'trade_job_open'` and its job in `detail`, while the other heroes go.
-- §2 hr_carry_on (1051-company-start.sql, amended in place: STAGED) catches HRJ01 beside HRC70 in its per-hero block, so a job the
--    door's predicate did not see (a body that lost §1's splice) refuses that hero by name, `why: 'trade_job_open'`, and the press goes
--    on for the rest. Under the press's locks (hr_hunt_lock on every free hero, the lock hr_trade_job_start takes) no job can open
--    between the plan and the entry, so this is the second wall, not the first.
-- §3 NEW BEFORE UPDATE trigger hr_work_run_count (function hr_work_run_count()) on player_state: a Great Hearth fuel run set with no
--    count (the bag's "Burn all") is counted at its start by the server: active_left = active_count = the fuel the hero's bag plus the
--    account's Storage hold then (hr_bench_makes, the rule hr_apply takes the fuel by; at most 100,000, the count's bound). Named to
--    fire AFTER hr_work_job_note (a table's triggers fire in name order), which clears a count-less pointer's whole. Nothing is
--    counted for an empty stack (the run's own refusals stand), during a Hearth errand, or when the pointer did not move (a settle).
-- ERROR TAXONOMY: one code, `trade_job_open` (HRJ01's own message, 1073), now an answer of hr_hunt_enter_check and so of every verb
--    that asks it (hr_hunt_enter_for's callers, hr_hunt_party_start's `not_ready`, hr_carry_on's hero lines, the party view's
--    `ready_why`). The client lane maps it (lane/bench-cut-client-2: src/session/server.js, src/shell/job-words.js).
--
-- ── CONCURRENCY AND IDEMPOTENCY ─────────────────────────────────────────────────────────────────────────────────────────────
-- §1 is a read inside the predicate its callers already run under the hero's lock (hr_hunt_enter_for) or as a display (the view): no
-- new lock, no new write. §3 runs inside the UPDATE that moves the pointer, under that writer's row lock (hr_apply's `for update`);
-- a replayed settle key returns before the UPDATE, so a run is counted once. hr_bench_makes reads the bag and Storage as the same
-- transaction sees them; a sibling that withdraws the fuel later ends the run short, as any run (the engine's dry stop).
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────────────────────────────────────────────────────
-- No new client verb, grant, policy, value key, price or journal kind. §1 and §2 only REFUSE more (a hero at a job never hunts).
-- §3 only SHORTENS a run (a count bounds what was unbounded) and is the server's own number; nothing is read from the client.
--
-- ── COST AT 100x PLAYERS ────────────────────────────────────────────────────────────────────────────────────────────────────
-- §1: one primary-key-prefix probe of trade_jobs (user_id, slot) a door check. §3: the trigger's WHEN clause (artisan, no count) is
-- false on every settle but a count-less fuel run's start, which pays two small reads. No row, no index, no sweep, no ledger row.
--
-- REVERSIBILITY: §1 replace(pg_get_functiondef(...), the JOB-BUSY-TRUTH lines, '') and execute; §2 re-apply 1051's handler without
--   `or sqlstate 'HRJ01'`; §3 drop trigger hr_work_run_count on public.player_state and drop function public.hr_work_run_count().
--   Player state written meanwhile: counts on fuel runs started with none (the engine reads them as any run's).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ───────────────────────────────────────────────────────────────────────────────────────────────────────
do $pre$
begin
  if to_regclass('public.trade_jobs') is null
     or to_regprocedure('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)') is null
     or to_regprocedure('public.hr_bench_makes(uuid,integer,text)') is null
     or to_regprocedure('public.hr_hearth_fuel_of(text)') is null
     or not exists (select 1 from pg_trigger where tgname = 'hr_trade_job_busy' and tgrelid = 'public.player_state'::regclass)
     or not exists (select 1 from pg_trigger where tgname = 'hr_work_job_note' and tgrelid = 'public.player_state'::regclass) then
    raise exception '1080-job-busy-truth: needs 1073 (trade_jobs, hr_trade_job_busy), 1026 (hr_work_job_note) and 1079 (hr_bench_makes, hr_hearth_fuel_of)';
  end if;
end $pre$;

-- ── §1 THE DOOR SAYS SO (hr_hunt_enter_check, ONE splice; a second apply finds the post image) ─────────────────────────────
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure), chr(13), '');
  if strpos(v_def, 'JOB-BUSY-TRUTH (1080') = 0 then
    v_old := $a$    return jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_sid, 'hunt', v_shunt); end if;
$a$;
    v_new := $a$    return jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_sid, 'hunt', v_shunt); end if;
  -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): a hero working a trade job does nothing else (1073's hr_trade_job_busy raises HRJ01 when its
  -- pointer leaves idle). The door says so first, by name, so the party view's seat reads not ready and no start reaches the raise.
  if exists (select 1 from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null) then
    return jsonb_build_object('ok', false, 'error', 'trade_job_open', 'job',
      (select jsonb_build_object('recipe', j.recipe, 'name', (select r.name from public.hr_trade_recipes r where r.recipe = j.recipe))
         from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null limit 1)); end if;
$a$;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_hunt_enter_check: JOB-BUSY-TRUTH anchor matched % times (need 1): the body moved', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §3 "BURN ALL" IS COUNTED BY THE SERVER AT ITS START ────────────────────────────────────────────────────────────────────
create or replace function public.hr_work_run_count()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
declare v_n bigint;
begin
  -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): a Great Hearth fuel run set with no count (the bag's "Burn all") is counted at its start
  -- by the server: the fuel the hero's bag plus the account's Storage hold now (hr_bench_makes, the rule hr_apply takes it by), so it
  -- is a counted run like "Burn": the `bench_run` section says its number and the engine ends it on its last fuel and writes its end.
  -- Named to fire AFTER hr_work_job_note (name order). Nothing is counted for an empty stack, during a Hearth errand, or on a settle.
  if new.active_kind = 'artisan' and new.active_left is null and new.errand_kind is null
     and (old.active_kind is distinct from new.active_kind or old.active_id is distinct from new.active_id
          or old.active_since is distinct from new.active_since) then
    v_n := public.hr_bench_makes(new.user_id, new.slot, new.active_id);
    if coalesce(v_n, 0) > 0 then
      new.active_left := least(v_n, 100000)::int;
      new.active_count := new.active_left;
      new.active_next := null;
    end if;
  end if;
  return new;
end $fn$;
revoke all on function public.hr_work_run_count() from public, anon, authenticated, service_role;
drop trigger if exists hr_work_run_count on public.player_state;
create trigger hr_work_run_count before update of active_kind, active_id, active_since, active_left
  on public.player_state for each row when (new.active_kind = 'artisan' and new.active_left is null)
  execute function public.hr_work_run_count();

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────────────────────────────────────────────────────
do $$
declare
  v_def  text;
  v_src  text;
  v_u    uuid := '00000000-0000-4000-8000-0000000a1080';
  v      jsonb;
  v_fuel text;
  v_item text;
  v_ps   public.player_state%rowtype;
  v_kind public.hr_trade_kinds%rowtype;
begin
  -- (a) the splice is in, once, right after hunt_open; the carry-on press catches HRJ01; the trigger fires after hr_work_job_note
  v_def := replace(pg_get_functiondef('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure), chr(13), '');
  if (length(v_def) - length(replace(v_def, 'JOB-BUSY-TRUTH (1080', ''))) / length('JOB-BUSY-TRUTH (1080') <> 1
     or strpos(v_def, '''error'', ''trade_job_open''') = 0
     or strpos(v_def, '''error'', ''trade_job_open''') < strpos(v_def, '''error'', ''hunt_open''') then
    raise exception 'VERIFY(a): hr_hunt_enter_check does not refuse a hero at a trade job once, after hunt_open'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_carry_on(integer[],bigint,uuid)'::regprocedure;
  if v_src is null or strpos(v_src, 'when sqlstate ''HRC70'' or sqlstate ''HRJ01'' then') = 0 then
    raise exception 'VERIFY(a): hr_carry_on does not catch HRJ01 per hero (1051, JOB-BUSY-TRUTH)'; end if;
  if not exists (select 1 from pg_trigger where tgname = 'hr_work_run_count' and tgrelid = 'public.player_state'::regclass and not tgisinternal)
     or 'hr_work_run_count' <= 'hr_work_job_note' then
    raise exception 'VERIFY(a): the run-count trigger is missing or would fire before hr_work_job_note'; end if;
  if has_function_privilege('anon', 'public.hr_work_run_count()', 'execute')
     or has_function_privilege('authenticated', 'public.hr_work_run_count()', 'execute')
     or has_function_privilege('service_role', 'public.hr_work_run_count()', 'execute') then
    raise exception 'VERIFY(a): hr_work_run_count is client-executable'; end if;

  -- (b) THE PROBE: a hero's fuel run counted from bag + Storage; a counted run kept; a hero at a job refused at the door by name
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'job-busy-truth §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b)-harness: hr_create_character refused: %', v; end if;
    select a.activity_id into v_fuel from public.hr_activities a
     where a.kind = 'artisan' and public.hr_hearth_fuel_of(a.activity_id) is not null order by a.activity_id limit 1;
    v_item := public.hr_hearth_fuel_of(v_fuel);
    if v_item is null then raise exception 'VERIFY(b)-harness: no Great Hearth fuel run'; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_item, 2)
      on conflict (user_id, slot, item_id) do update set qty = 2;
    insert into public.account_bank (user_id, item_id, qty) values (v_u, v_item, 3)
      on conflict (user_id, item_id) do update set qty = 3;
    update public.player_state set active_kind = 'artisan', active_id = v_fuel, active_since = now(), active_left = null
     where user_id = v_u and slot = 0;
    select * into v_ps from public.player_state where user_id = v_u and slot = 0;
    if v_ps.active_left is distinct from 5 or v_ps.active_count is distinct from 5 then
      raise exception 'VERIFY(b): Burn all of % (2 in the bag, 3 in Storage) is counted % of %, not 5 of 5', v_item, v_ps.active_left, v_ps.active_count; end if;
    v := public.hr_bench_run_view(v_u, 0);
    if (v->>'left')::int is distinct from 5 or (v->>'count')::int is distinct from 5 then
      raise exception 'VERIFY(b): the bench_run section does not say the count: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, active_left = null where user_id = v_u and slot = 0;
    update public.player_state set active_kind = 'artisan', active_id = v_fuel, active_since = now(), active_left = 1
     where user_id = v_u and slot = 0;
    if (select active_left from public.player_state where user_id = v_u and slot = 0) is distinct from 1 then
      raise exception 'VERIFY(b): a counted run (Burn, 1) lost its own count'; end if;
    update public.player_state set active_kind = 'idle', active_id = null, active_left = null where user_id = v_u and slot = 0;

    select * into v_kind from public.hr_trade_kinds order by kind limit 1;
    insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      values (v_u, 0, gen_random_uuid(), 'probe_job', v_kind.kind, 'probe', v_item, 0, 1, 1, 1, 0, '{}'::jsonb, '{}'::jsonb, 1, now(), now() + interval '1 hour');
    update public.hr_hunt_config set enabled = true where id;   -- the probe's own door open (rolled back with it)
    v := public.hr_hunt_enter_check(v_u, 0, null, '[]'::jsonb, 0, null, true);
    if v is null or v->>'error' is distinct from 'trade_job_open' or v->'job'->>'recipe' is distinct from 'probe_job' then
      raise exception 'VERIFY(b): a hero at a trade job is not refused trade_job_open at the door: %', v; end if;

    raise exception using errcode = 'HRF80', message = 'job-busy-truth §4 complete - rolling back';
  exception when sqlstate 'HRF80' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trade_jobs where user_id = v_u)
     or exists (select 1 from public.account_bank where user_id = v_u) then
    raise exception 'VERIFY(b): §4 LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'job-busy-truth: a hero at a trade job is refused at the hunt door by name; Carry on catches HRJ01; Burn all is counted; all green';
end $$;
