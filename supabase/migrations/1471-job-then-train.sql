-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1471-job-then-train.sql — "TRAIN X WHEN THE JOB COMPLETES", AND TRAINING WITH NO LONGEST SESSION
--   (claude/project-thread-13w51h, 2026-12-21; Tyler: "lets have a toggle in the work menu that says 'Train X skill when job completes'.
--   And I don't want there to be a limit on how long a person can train").
--
-- STATUS: supabase/migration-notes/1471-job-then-train.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list: a
--   paid training start the server opens by itself (the fee is hr_training_start's own, at the server's price, once a job).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1470-train-no-limit-hunt-sessions-catalogue.generated.sql
--   (hr_training_rules.max_hours null), 1365-job-landing.sql (trade_jobs as the sweep settles it), 2027-04-16-combat-training.sql,
--   1201-defense-yard-rate.sql (hr_training_start and hr_training_quote) and every file on its base. Applied as ONE transaction by the
--   apply tool; never begin/commit here. Ends with its §5 self-check.
-- EDGE: the hr-accrue carrying src/core/hunt/training.js with no last hour (trainingStopMs cuts the yard at every paid hour), right after
--   this file. Before it, a yard session past 12 hours is not cut at its 13th hour, so the settle's hr_training_hour finds no window that
--   lands on it, buys nothing, and the session plays on unpaid until the edge lands: deploy it in the same release step.
-- CLIENT: none in today's game (Tyler 2026-12-21: "Don't add it to today's game, add it to the new UI"). The new UI's Work screen
--   (docs/design/ui-overhaul/R-work.html on lane/ui-overhaul-proto) draws the toggle; its production lane reads the `job_then` section and
--   presses hr_job_then_set. The `training` section's max_hours reads null from 1470 on; the live training window already hides its
--   "Max session" line on null and says how long the gold lasts instead (src/shell/windows/training.js, this branch).
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- A hero may carry ONE standing "then": a combat skill to train once a town job finishes by itself. The player sets or clears it in the
-- Work menu at any time, a job running or not; it is the hero's, remembered, and it applies to every job that finishes on its own
-- (end_reason done: its count is made; work_cap: the day's work ran out). A job the player stops (end_reason stop) trains nothing: the
-- player is there and chooses. When such a job settles, the server opens a training session for that skill: on the account's house dummy
-- when it owns that skill's dummy and the dummy is free (no fee), else at the yard (the server's hourly price, charged at the start and
-- at each hour). The session has no longest run (1470): the yard trains until the purse cannot pay the next hour or the player stops it,
-- the house dummy until the player stops it.
-- The hero must still be where the job left it: idle in town, with no hunt entered and no new job started since the job settled. Anything
-- training refuses (below Level 10, in a party, no gold for the first hour) is not retried: the hero waits in town and the section says why.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 THE COLUMNS AND THE TABLE
--   player_state.job_then_train text NULL (CHECK: a skill id shape): the skill this hero trains when a job finishes by itself; NULL = off.
--     Written only by hr_job_then_set.
--   trade_job_then (job_id pk, user_id, slot, skill, ended_at, state pending | started | waited, done jsonb, at): one row a finished job
--     whose hero had a skill set, written by the trigger hr_job_then_note (AFTER UPDATE OF settled_at ON trade_jobs: the row's first
--     settle, end_reason done or work_cap) and moved once by hr_job_then_start. RLS on, no policy, no client grant. The sweep prunes rows
--     past 30 days (never a pending one).
--   hunt_sessions.hours_limit: its CHECK widens from 1..24 to >= 1. The yard raises hours_limit by one each paid hour (hr_training_hour)
--     and now has no last hour; hr_hunt_enter still clamps a hunt's own limit to the catalogue's 1..24 (hr_hunt_limit hours_min/max).
-- §2 THE VERB hr_job_then_set(p_slot, p_skill, p_idem) (authenticated): p_skill a skill some training ground trains, or NULL to clear.
--   Refusals: not_signed_in · bad_slot · bad_idem · bad_skill · intent_mismatch (the key replayed with another skill) · rate_limited ·
--   no_character. Ok { ok, skill, job_then, envelope } (rule 11: the envelope it changed). Moves no value.
-- §3 THE SECTION `job_then` (hr_job_then_section, owner-only): { train: skill | null, last: { job, skill, state, why, place, fee, at } |
--   null } (this hero's newest row). Every envelope replaces it.
-- §4 THE DEFERRED START hr_job_then_start(job) and hr_job_then_sweep(limit), cron 'hr-job-then' every minute. The start is NOT run inside
--   the job's settle, for the reason 2027-04-25-hunt-itinerary.sql gives (the settle holds the hero, the depot and the purse; a training
--   start takes the account's training key first). It mirrors hr_hunt_after_start: the hero still idle with nothing since; the hero's
--   lone party closed first (hr_party_close_if_alone, skip-locked); hr_training_quote for the house, then the yard; ONE call of
--   hr_training_start as the job's own hero (its JWT subject for that call, then put back) on the key md5('job_then:' || job), so a
--   re-run after a crash replays the stored answer and charges nothing more. rate_limited, quote_changed and intent_in_flight inside ten
--   minutes stay pending for the next minute; anything else is waited, with its why. Journal: hr_training_start's own fee row and one
--   `job_then` row (kind hunt, as the hunt's after_hunt row; no gold) for the outcome.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The trigger writes inside the settle's transaction (an insert keyed by the job: a settle happens once a job, trade_jobs' own CHECK).
-- The start takes the row FOR UPDATE SKIP LOCKED, so two sweeps never start one job twice, then hr_training_start's own order (training
-- key, hero, play locks, purse): no lock is held across it that the settle takes first. The verb takes the hero lock (hr_hunt_lock) like
-- every hero write.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- One client verb that stores a skill id from the server's own list (hr_training_grounds) on the caller's own hero; nothing a client sends
-- reaches the start but that id. The start is the one training door at the server's own quote; no client number is read. A job's end
-- is the server's (the settle). One job starts at most one session (the key and the row's state). The longest session going away means a
-- yard session spends the purse hour by hour until it cannot (each hour the server's price, journalled, never below the window's bill and
-- the hero's floor: hr_training_hour unchanged); the house dummy costs nothing per hour and earns only the trained skill's XP at the fixed
-- rate (hr_training_window's bound unchanged). No value is minted: training pays skill XP only, by settled time.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- A settled job: one indexed probe of player_state (already locked) and, with a skill set, one insert. The minute's sweep: one probe of
-- a partial index that is empty unless a start is waiting. Per envelope: one player_state read and one indexed row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.trade_jobs') is null or to_regprocedure('public.hr_trade_jobs_sweep(integer,uuid)') is null then
    raise exception 'PRECONDITION: apply 1073-k1-job-slice.sql first'; end if;
  if to_regprocedure('public.hr_training_start(integer,text,text,bigint,uuid)') is null
     or to_regprocedure('public.hr_training_quote(uuid,integer,text,text)') is null or to_regclass('public.hr_training_grounds') is null
     or to_regprocedure('public.hr_training_hour(uuid,integer,uuid,timestamp with time zone,bigint,bigint,jsonb)') is null then
    raise exception 'PRECONDITION: the combat training files are missing'; end if;
  if exists (select 1 from public.hr_training_rules r where r.id and r.max_hours is not null) then
    raise exception 'PRECONDITION: apply 1470-train-no-limit-hunt-sessions-catalogue.generated.sql first (max_hours null)'; end if;
  if to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_party_close_if_alone(uuid,boolean,uuid,integer)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regclass('public.hr_state_sections') is null or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regclass('public.hr_account_data_map') is null then
    raise exception 'PRECONDITION: a helper this file calls is missing'; end if;
end $mig$;

-- ── §1 THE COLUMNS AND THE TABLE ─────────────────────────────────────────────
alter table public.player_state add column if not exists job_then_train text;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'player_state_job_then_train_ck' and conrelid = 'public.player_state'::regclass) then
    alter table public.player_state add constraint player_state_job_then_train_ck check (job_then_train is null or job_then_train ~ '^[a-z_]{1,32}$');
  end if;
end $mig$;
comment on column public.player_state.job_then_train is
  '1471-job-then-train.sql: the combat skill this hero trains when a town job finishes by itself; NULL = off. Written only by hr_job_then_set.';

create table if not exists public.trade_job_then (
  job_id   uuid        primary key,
  user_id  uuid        not null references auth.users (id) on delete cascade,
  slot     int         not null check (slot between 0 and 5),
  skill    text        not null check (skill ~ '^[a-z_]{1,32}$'),
  ended_at timestamptz not null,
  state    text        not null default 'pending' check (state in ('pending', 'started', 'waited')),
  done     jsonb       check (done is null or jsonb_typeof(done) = 'object'),
  at       timestamptz not null default now()
);
create index if not exists trade_job_then_pending on public.trade_job_then (ended_at) where state = 'pending';
create index if not exists trade_job_then_hero on public.trade_job_then (user_id, slot, ended_at desc);
alter table public.trade_job_then enable row level security;
revoke all on public.trade_job_then from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('trade_job_then', 'job_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trade_job_then', 'user_id', 'fk', 'own', '{}', '{}', 'What a job of theirs handed over to training. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;
comment on table public.trade_job_then is
  '1471-job-then-train.sql: one row a town job that finished by itself while its hero had a skill to train next; pending until hr_job_then_start opens the training session (started) or finds it cannot (waited, with why). Pruned after 30 days. Character wipe: truncated with trade_jobs (2027-02-25-character-wipe.sql).';

-- THE YARD HAS NO LAST HOUR (Tyler 2026-12-21): hours_limit counts the hours a yard session has paid, so it passes 24 in a long session.
alter table public.hunt_sessions drop constraint if exists hunt_sessions_hours_limit_check;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_sessions_hours_limit_ck' and conrelid = 'public.hunt_sessions'::regclass) then
    alter table public.hunt_sessions add constraint hunt_sessions_hours_limit_ck check (hours_limit >= 1);
  end if;
end $mig$;

-- ── §2 THE NOTE: A JOB THAT FINISHED BY ITSELF, WHOSE HERO HAD A SKILL SET ───
create or replace function public.hr_job_then_note()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_skill text;
begin
  -- JOB-THEN (1471-job-then-train.sql): only the first settle, and only a job the player did not stop
  if old.settled_at is not null or new.settled_at is null or new.end_reason not in ('done', 'work_cap') then return null; end if;
  select ps.job_then_train into v_skill from public.player_state ps where ps.user_id = new.user_id and ps.slot = new.slot;
  if v_skill is null then return null; end if;
  insert into public.trade_job_then (job_id, user_id, slot, skill, ended_at)
    values (new.id, new.user_id, new.slot, v_skill, new.settled_at) on conflict (job_id) do nothing;
  return null;
end $fn$;
drop trigger if exists hr_job_then_note on public.trade_jobs;
create trigger hr_job_then_note after update of settled_at on public.trade_jobs
  for each row execute function public.hr_job_then_note();

-- ── §3 THE SECTION AND THE VERB ──────────────────────────────────────────────
create or replace function public.hr_job_then_section(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_skill text; v_last jsonb;
begin
  select ps.job_then_train into v_skill from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  select jsonb_build_object('job', t.job_id, 'skill', t.skill, 'state', t.state, 'at', t.ended_at)
         || coalesce(t.done - 'skill' - 'at' - 'state', '{}'::jsonb)
    into v_last from public.trade_job_then t where t.user_id = p_user and t.slot = p_slot order by t.ended_at desc, t.job_id limit 1;
  return jsonb_build_object('train', v_skill, 'last', v_last);
end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('job_then', 'hr_job_then_section', '1471-job-then-train.sql: the skill this hero trains when a town job finishes by itself, and what came of the last one')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

create or replace function public.hr_job_then_set(p_slot int, p_skill text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'job_then_set';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- THE SERVER'S OWN LIST, never the caller's word: a skill some training ground trains, or nothing.
  if p_skill is not null and not exists (select 1 from public.hr_training_grounds g where g.skill = p_skill) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_skill')); end if;
  v_verb := c_verb || ':' || coalesce(p_skill, '');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  update public.player_state set job_then_train = p_skill, updated_at = now() where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_r := jsonb_build_object('ok', true, 'skill', p_skill);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('job_then', public.hr_job_then_section(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §4 THE DEFERRED START: THROUGH THE ONE TRAINING DOOR, ONCE A JOB ─────────
create or replace function public.hr_job_then_start(p_job uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_t public.trade_job_then%rowtype; v_q jsonb; v_r jsonb; v_done jsonb; v_why text; v_place text;
  v_price bigint; v_sub text; v_claims text;
  v_key constant uuid := md5('job_then:' || p_job::text)::uuid;
begin
  select * into v_t from public.trade_job_then where job_id = p_job for update skip locked;
  if not found or v_t.state <> 'pending' then return null; end if;
  -- THE HERO MUST STILL BE WHERE THE JOB LEFT IT: idle in town, no hunt entered and no job started since. A player who came back and
  -- did something else has made their own choice.
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_t.user_id and h.slot = v_t.slot and (h.ended_at is null or h.entered_at > v_t.ended_at))
     or exists (select 1 from public.trade_jobs j where j.user_id = v_t.user_id and j.slot = v_t.slot and (j.settled_at is null or j.started_at > v_t.ended_at))
     or coalesce((select ps.active_kind from public.player_state ps where ps.user_id = v_t.user_id and ps.slot = v_t.slot), 'gone') <> 'idle' then
    v_why := 'moved_on';
  else
    -- a party of one with nothing to wait for is no party (2027-05-11-party-alone.sql), decided before the quote reads membership
    perform public.hr_party_close_if_alone(public.hr_hunt_party_of(v_t.user_id, v_t.slot), false);
    -- THE HOUSE DUMMY WHEN IT IS THE HERO'S TO USE (no fee), ELSE THE YARD: the server's quote, on the server's clock
    v_q := public.hr_training_quote(v_t.user_id, v_t.slot, v_t.skill, 'house');
    if v_q is null or not coalesce((v_q->>'available')::boolean, false) then
      v_q := public.hr_training_quote(v_t.user_id, v_t.slot, v_t.skill, 'yard');
    end if;
    if v_q is null then v_why := 'no_training';
    elsif not (v_q->>'available')::boolean then v_why := v_q->>'why';
    else
      v_place := v_q->>'place';
      v_price := (v_q->>'price')::bigint;
      -- hr_training_start is the ONE door: called as the job's own hero (its JWT subject for this call, then put back).
      v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
      perform set_config('request.jwt.claim.sub', v_t.user_id::text, true),
              set_config('request.jwt.claims', jsonb_build_object('sub', v_t.user_id, 'role', 'authenticated')::text, true);
      v_r := public.hr_training_start(v_t.slot, v_t.skill, v_place, v_price, v_key);
      perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
      if coalesce(v_r->>'ok', 'false') = 'true' then
        v_done := jsonb_build_object('place', v_place, 'fee', v_price, 'session', v_r->'session_id');
      elsif v_r->>'error' in ('rate_limited', 'quote_changed', 'intent_in_flight') and v_t.ended_at > now() - interval '10 minutes' then
        return jsonb_build_object('state', 'pending', 'why', v_r->>'error');   -- the next minute tries again
      else
        v_why := coalesce(v_r->>'error', 'refused');
      end if;
    end if;
  end if;
  if v_done is null then
    v_done := jsonb_build_object('why', v_why)
      || case when v_place is not null then jsonb_build_object('place', v_place) else '{}'::jsonb end
      || case when coalesce(v_r->>'fee', v_q->>'price') is not null then jsonb_build_object('fee', coalesce((v_r->>'fee')::bigint, (v_q->>'price')::bigint)) else '{}'::jsonb end
      || case when v_r ? 'purse' then jsonb_build_object('purse', v_r->'purse') else '{}'::jsonb end
      || case when v_q ? 'need' and v_why = 'low_level' then jsonb_build_object('need', v_q->'need') else '{}'::jsonb end;
    update public.trade_job_then set state = 'waited', done = v_done, at = now() where job_id = p_job;
  else
    update public.trade_job_then set state = 'started', done = v_done, at = now() where job_id = p_job;
  end if;
  -- THE OUTCOME, journalled (no gold: the fee is hr_training_start's own row).
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (v_t.user_id, v_t.slot, 'hunt', 'job_then',
            v_done || jsonb_build_object('reason', 'job_then', 'job', p_job, 'skill', v_t.skill,
                                         'state', case when v_why is null then 'started' else 'waited' end));
  return v_done || jsonb_build_object('state', case when v_why is null then 'started' else 'waited' end);
end $fn$;

create or replace function public.hr_job_then_sweep(p_limit int default 50)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_id uuid; v_n int := 0;
begin
  for v_id in select t.job_id from public.trade_job_then t where t.state = 'pending'
               order by t.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if public.hr_job_then_start(v_id) is not null then v_n := v_n + 1; end if;
    exception when others then
      -- one hero's start can never stop the others': the row stays pending and the next minute tries again
      raise warning 'hr_job_then_sweep: % for job %', sqlerrm, v_id;
    end;
  end loop;
  delete from public.trade_job_then where state <> 'pending' and at < now() - interval '30 days';
  return v_n;
end $fn$;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'job-then-train §4: pg_cron absent here; hr-job-then is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-job-then', '* * * * *', 'select public.hr_job_then_sweep(50)');
end $mig$;

-- ── GRANTS AND THE CLIENT BASELINE ───────────────────────────────────────────
revoke execute on function public.hr_job_then_set(int, text, uuid) from public;
revoke execute on function public.hr_job_then_set(int, text, uuid) from anon, service_role;
grant  execute on function public.hr_job_then_set(int, text, uuid) to authenticated;
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_job_then_note()', 'public.hr_job_then_section(uuid,integer)',
                               'public.hr_job_then_start(uuid)', 'public.hr_job_then_sweep(integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_job_then_set', 'p_slot integer, p_skill text, p_idem uuid', 'authenticated',
   'added 1471-job-then-train.sql (2026-12-21): stores the combat skill the caller''s own hero trains when a town job finishes by itself (a skill some training ground trains, or none); moves no value; the paid start is hr_training_start at the server''s price, later, once a job; pre-EA Security list')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- Fails on the pre-images: (b) no verb stores a skill; (c) a finished job opens no training; (d) a yard session stops buying at 12 hours
-- (max_hours 12) or its hours_limit cannot pass 24 (the old CHECK); (e) a stopped job trains.
do $chk$
declare
  c_u   constant uuid := '000000c0-0000-4000-a000-00000000a471';
  k     constant text := '000000c0-0000-4000-b000-0000a471';
  v jsonb; v_s text; v_role text; v_i int := 0; v_fee bigint; v_jfee bigint; v_try bigint; v_job uuid; v_sid uuid; v_g0 bigint; v_skill text;
  v_t record; v_h int;
begin
  -- (a) THE SHAPE
  if has_function_privilege('anon', 'public.hr_job_then_set(integer,text,uuid)', 'execute')
     or has_function_privilege('service_role', 'public.hr_job_then_set(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_job_then_set(integer,text,uuid)', 'execute') then
    raise exception 'job-then-train §5(a): the grants on hr_job_then_set are wrong'; end if;
  foreach v_s in array array['public.hr_job_then_note()', 'public.hr_job_then_section(uuid,integer)',
                             'public.hr_job_then_start(uuid)', 'public.hr_job_then_sweep(integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_s, 'execute') then
        raise exception 'job-then-train §5(a): % can execute %', v_role, v_s; end if;
    end loop;
    if not exists (select 1 from pg_proc p where p.oid = v_s::regprocedure and p.proconfig @> array['search_path=public, pg_catalog']) then
      raise exception 'job-then-train §5(a): % has no pinned search_path', v_s; end if;
  end loop;
  if not exists (select 1 from public.hr_state_sections where key = 'job_then' and fn = 'hr_job_then_section') then
    raise exception 'job-then-train §5(a): the job_then section is not registered'; end if;
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'public.trade_jobs'::regclass and t.tgname = 'hr_job_then_note' and t.tgenabled = 'O') then
    raise exception 'job-then-train §5(a): the note is not on trade_jobs'; end if;
  if to_regclass('cron.job') is not null and not exists (select 1 from cron.job where jobname = 'hr-job-then') then
    raise exception 'job-then-train §5(a): the sweep is not scheduled'; end if;
  if exists (select 1 from public.hr_training_rules r where r.id and r.max_hours is not null) then
    raise exception 'job-then-train §5(a): a longest training session is back'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    -- THE PROBE: one hero at the yard's Level with a purse and the shrimp for a Cook Shrimp job
    update public.hr_hunt_config set enabled = true where id;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'job-then-train §5 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-then-train §5-harness: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0,
           level_xp = public.hr_char_xp_for_level((select min_level from public.hr_training_rules where id))
     where user_id = c_u and slot = 0;
    select g.skill into v_skill from public.hr_training_grounds g where g.place = 'yard' order by g.ord, g.skill limit 1;
    v_try := (public.hr_trade_job_bound('meal', 1, 1, false, 0, 1000, 1, 1000000000000)->>'spent_ms')::bigint;

    -- (b) THE VERB: a forged skill stores nothing; a good one is stored, answers the section and the envelope, and replays once
    for v_s in select unnest(array['cooking', 'level', 'MELEE']) loop
      v_i := v_i + 1;
      delete from public.hr_rate_counters where user_id = c_u;
      v := public.hr_job_then_set(0, v_s, (k || lpad(v_i::text, 4, '0'))::uuid);
      if v->>'error' is distinct from 'bad_skill' or (select job_then_train from public.player_state where user_id = c_u and slot = 0) is not null then
        raise exception 'job-then-train §5(b): % answered %, wanted bad_skill', v_s, v; end if;
    end loop;
    v_i := v_i + 1;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_job_then_set(0, v_skill, (k || lpad(v_i::text, 4, '0'))::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v->'job_then'->>'train' is distinct from v_skill or jsonb_typeof(v->'envelope') is distinct from 'object'
       or (select job_then_train from public.player_state where user_id = c_u and slot = 0) is distinct from v_skill then
      raise exception 'job-then-train §5(b): a good skill answered %', v - 'envelope'; end if;
    if (public.hr_job_then_set(0, null, (k || lpad(v_i::text, 4, '0'))::uuid))->>'error' is distinct from 'intent_mismatch' then
      raise exception 'job-then-train §5(b): the key replayed with another skill was not refused'; end if;

    -- (c) A JOB THAT FINISHES BY ITSELF OPENS THE SKILL'S TRAINING, AT THE YARD'S PRICE, ONCE
    for v_h in 1..2 loop
      delete from public.hr_rate_counters where user_id = c_u;
      delete from public.account_bank where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp');
      insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
        on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
      insert into public.account_bank (user_id, item_id, qty) select c_u, 'shrimp', 2 * (inputs->>'shrimp')::bigint from public.hr_trade_recipes where recipe = 'meal_b0';
      -- the job's price at the company's Cooking now (the first round's job raised it)
      v_jfee := (public.hr_trade_job_quote(c_u, 0, 'meal_b0', 2)->>'fee')::bigint;
      v := public.hr_trade_job_start(0, 'meal_b0', 2, v_jfee, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-then-train §5(c)-harness: two Cook Shrimp sets answered %', v - 'envelope'; end if;
      select id into v_job from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
      if v_h = 2 then
        -- (e) A JOB THE PLAYER STOPS TRAINS NOTHING
        v := public.hr_trade_job_end(0, true, gen_random_uuid());
        if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-then-train §5(e)-harness: the stop answered %', v - 'envelope'; end if;
        if exists (select 1 from public.trade_job_then where job_id = v_job) then raise exception 'job-then-train §5(e): a stopped job was noted to train'; end if;
        exit;
      end if;
      update public.trade_jobs set started_at = started_at - 3 * v_try * interval '1 millisecond' - interval '1 minute',
                                   ends_at = ends_at - 3 * v_try * interval '1 millisecond' - interval '1 minute' where id = v_job;
      v := public.hr_trade_jobs_sweep(50, c_u);
      if (select end_reason from public.trade_jobs where id = v_job) is distinct from 'done' then
        raise exception 'job-then-train §5(c)-harness: the sweep answered % and the job ended %', v, (select end_reason from public.trade_jobs where id = v_job); end if;
      if (select state from public.trade_job_then where job_id = v_job) is distinct from 'pending' then
        raise exception 'job-then-train §5(c): the finished job was not noted (%)', (select row_to_json(t) from public.trade_job_then t where job_id = v_job); end if;
      v_g0 := public.hr_purse_of(c_u);
      if public.hr_job_then_sweep(50) < 1 then raise exception 'job-then-train §5(c): the sweep started nothing'; end if;
      select * into v_t from public.trade_job_then where job_id = v_job;
      select h.id into v_sid from public.hunt_sessions h where h.user_id = c_u and h.slot = 0 and h.ended_at is null;
      if v_t.state is distinct from 'started' or v_t.done->>'place' is distinct from 'yard' or v_sid is null
         or not exists (select 1 from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id
                         where h.id = v_sid and g.place = 'yard' and g.skill = v_skill) then
        raise exception 'job-then-train §5(c): the finished job came to % and opened %', row_to_json(v_t), v_sid; end if;
      v_fee := (v_t.done->>'fee')::bigint;
      if v_fee is null or v_fee <= 0 or public.hr_purse_of(c_u) <> v_g0 - v_fee
         or (select count(*) from public.player_ledger l where l.user_id = c_u and l.kind = 'hunt' and l.intent = 'job_then' and (l.meta->>'job')::uuid = v_job) <> 1 then
        raise exception 'job-then-train §5(c): the start charged % (purse % -> %) or its outcome is not journalled once', v_fee, v_g0, public.hr_purse_of(c_u); end if;
      if public.hr_job_then_sweep(50) <> 0 or public.hr_job_then_start(v_job) is not null or public.hr_purse_of(c_u) <> v_g0 - v_fee then
        raise exception 'job-then-train §5(c): a second sweep or start ran again'; end if;
      if (public.hr_job_then_section(c_u, 0))->'last'->>'state' is distinct from 'started' then
        raise exception 'job-then-train §5(c): the section says %', public.hr_job_then_section(c_u, 0); end if;

      -- (d) NO LAST HOUR: the yard buys hour 31 as it bought hour 2, and its hours_limit passes 24
      update public.hunt_sessions set hours_limit = 30 where id = v_sid;
      v_g0 := public.hr_purse_of(c_u);
      v := public.hr_training_hour(c_u, 0, v_sid, (select hunt_from + interval '30 hours' from public.hunt_sessions where id = v_sid), 0, 0, '{}'::jsonb);
      if v->'training'->>'paid' is distinct from 'true' or (select hours_limit from public.hunt_sessions where id = v_sid) <> 31
         or public.hr_purse_of(c_u) >= v_g0 then
        raise exception 'job-then-train §5(d): the yard''s 31st hour answered % (hours_limit %)', v, (select hours_limit from public.hunt_sessions where id = v_sid); end if;

      -- leave the yard for the stopped job's round
      perform public.hr_hunt_close(v_sid, 'left', now(), true);
      update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    end loop;
    raise exception using errcode = 'HRJ71', message = 'job-then-train §5 complete - rolling back';
  exception when sqlstate 'HRJ71' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.trade_job_then where user_id = c_u) then
    raise exception 'job-then-train §5: LEAKED a probe row'; end if;
  raise notice 'job-then-train: a hero''s skill is stored; a job that finishes by itself opens its training once at the server''s price; a stopped one does not; the yard has no last hour; all green';
end $chk$;
