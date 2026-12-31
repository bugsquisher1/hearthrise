-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3621-work-queue.sql — THE WORK QUEUE: UP TO THREE JOBS WAIT BEHIND THE ONE A HERO WORKS
--   (claude/project-thread-uiz06f, 2026-12-29; Tyler: "Take what works on other games that people are familiar with, add it into ours").
--
-- STATUS: supabase/migration-notes/3621-work-queue.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list (S-471): the
--   server starts a job the player lined up, through the one door a pressed Start uses.
-- ORDER: after 1645-work-amounts.sql (hr_trade_order_start, hr_trade_order_decide), 1687-job-then-train.sql (hr_job_then_note, restated here by one
--   line) and 1693-tool-fittings.sql. Applied as ONE transaction by the apply tool. EDGE-ORDER: none. CLIENT: either; a page without it, or a
--   server without it, shows no queue.
--
-- WHY: a new player's jobs last two or three minutes (46 pieces of meat is a two-minute job), so Work meant coming back every few minutes.
-- THE RULE. While a hero is at a town job, its player may line up to 3 more, each a recipe and an amount. When the job ends by itself (done, or the
--   day's Work Time ran out) the server starts the next one, as many goods as asked or the most its materials and Work Time allow then. One that cannot
--   start (no materials, no room in Storage, no gold for a tool) is left out and named, and the one after it is tried. With no Work Time left the queue
--   stays as it is and waits for the next job to end. A job the player stops starts nothing. "Train After This Job" (1687) waits for the end of
--   the queue, and runs when nothing in it could start.
--   Nothing is taken or paid when a job is lined up: materials and tools are taken as it starts, exactly as a pressed Start takes them.
-- WHAT:
--   trade_job_queue        NEW. A lined-up job a row: hero, recipe, amount.
--   trade_job_next         NEW. One row a finished job with a queue behind it: pending, then started or waited, with what was left out.
--   hr_job_queue_add / hr_job_queue_drop   the two client verbs. Each answers with the envelope (rule 11).
--   hr_job_queue_section   `job_queue`: { max, jobs: [{ id, recipe, amount }], last: { state, why, at, skipped: [{ recipe, amount, why }] } | null }.
--   hr_job_queue_start / _sweep / _prune   the deferred start, every minute (cron 'hr-job-queue'): never inside the settle, for 1687's reason.
-- CONCURRENCY. The note writes in the settle's own transaction, once a job. The start takes the note FOR UPDATE SKIP LOCKED, then hr_trade_order_start's own
--   locks. Its key is the queue row's id, so a run repeated after a crash replays its answer and takes nothing twice. The verbs take the hero's lock.
-- EXPLOIT SURFACE. A client names a recipe and an amount, held to the server's catalogue, Level gates, lots and work day at the start as a press is. The
--   queue mints nothing, prices nothing and holds nothing. A hero works as long as its day allows, as before: the queue saves presses, not hours.
-- COST. A settled job: one indexed probe. An envelope: one indexed read of each table for this hero. The sweep: a partial index, empty unless a start waits.
-- ROLLBACK: unschedule hr-job-queue, delete the section's row, re-run 1687's hr_job_then_note; keep the tables.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_trade_order_start(integer,text,bigint,bigint,uuid)') is null or to_regprocedure('public.hr_trade_order_decide(uuid,integer,text,bigint)') is null
     or to_regprocedure('public.hr_trade_quotes_of(uuid,integer,text)') is null or to_regclass('public.trade_job_then') is null
     or to_regprocedure('public.hr_job_then_note()') is null or to_regclass('public.hr_state_sections') is null or to_regclass('public.hr_account_data_map') is null then
    raise exception '3621 PRECONDITION: 1645-work-amounts.sql, 1687-job-then-train.sql and 1322-account-privacy.sql first'; end if;
end $mig$;

-- ── §1 THE TABLES ──
create table if not exists public.trade_job_queue (
  id       uuid        primary key default gen_random_uuid(),
  user_id  uuid        not null references auth.users (id) on delete cascade,
  slot     int         not null check (slot between 0 and 5),
  recipe   text        not null check (recipe ~ '^[a-z][a-z0-9_]{1,63}$'),
  amount   bigint      not null check (amount between 1 and 100000000),
  seq      bigint      generated always as identity,
  at       timestamptz not null default now()
);
create index if not exists trade_job_queue_hero on public.trade_job_queue (user_id, slot, seq);
comment on table public.trade_job_queue is '3621-work-queue.sql: the jobs lined up behind the one a hero works, in order; at most 3 a hero. Holds no material and no gold. Written only by hr_job_queue_add, hr_job_queue_drop and hr_job_queue_start.';
create table if not exists public.trade_job_next (
  job_id   uuid        primary key,
  user_id  uuid        not null references auth.users (id) on delete cascade,
  slot     int         not null check (slot between 0 and 5),
  ended_at timestamptz not null,
  state    text        not null default 'pending' check (state in ('pending', 'started', 'waited')),
  done     jsonb       check (done is null or jsonb_typeof(done) = 'object'),
  at       timestamptz not null default now()
);
create index if not exists trade_job_next_pending on public.trade_job_next (ended_at) where state = 'pending';
create index if not exists trade_job_next_hero on public.trade_job_next (user_id, slot, ended_at desc);
comment on table public.trade_job_next is '3621-work-queue.sql: one row a job that ended by itself with jobs lined up behind it: pending until hr_job_queue_start starts the next (started) or finds none can (waited). Pruned after 30 days.';
alter table public.trade_job_queue enable row level security;
alter table public.trade_job_next enable row level security;
revoke all on public.trade_job_queue, public.trade_job_next from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('trade_job_queue', 'user_id', 'fk', 'own', '{}', '{}', 'The jobs their heroes have lined up. Goes with the account by its foreign key.'),
  ('trade_job_queue', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trade_job_next', 'user_id', 'fk', 'own', '{}', '{}', 'What followed a finished job of theirs. Goes with the account by its foreign key.'),
  ('trade_job_next', 'job_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE NOTE, as a job settles; and 1687's, which now waits for the end of the queue ──
create or replace function public.hr_job_queue_note()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- WORK-QUEUE (3621-work-queue.sql): only the first settle, and only a job the player did not stop
  if old.settled_at is not null or new.settled_at is null or new.end_reason not in ('done', 'work_cap') then return null; end if;
  if not exists (select 1 from public.trade_job_queue q where q.user_id = new.user_id and q.slot = new.slot) then return null; end if;
  insert into public.trade_job_next (job_id, user_id, slot, ended_at) values (new.id, new.user_id, new.slot, new.settled_at) on conflict (job_id) do nothing;
  return null;
end $fn$;
drop trigger if exists hr_job_queue_note on public.trade_jobs;
create trigger hr_job_queue_note after update of settled_at on public.trade_jobs for each row execute function public.hr_job_queue_note();

create or replace function public.hr_job_then_note()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_skill text;
begin
  -- JOB-THEN (1687-job-then-train.sql): only the first settle, and only a job the player did not stop
  if old.settled_at is not null or new.settled_at is null or new.end_reason not in ('done', 'work_cap') then return null; end if;
  -- WORK-QUEUE (3621-work-queue.sql): a job lined up comes first; hr_job_queue_start hands on to the training when none can start
  if exists (select 1 from public.trade_job_queue q where q.user_id = new.user_id and q.slot = new.slot) then return null; end if;
  select ps.job_then_train into v_skill from public.player_state ps where ps.user_id = new.user_id and ps.slot = new.slot;
  if v_skill is null then return null; end if;
  insert into public.trade_job_then (job_id, user_id, slot, skill, ended_at)
    values (new.id, new.user_id, new.slot, v_skill, new.settled_at) on conflict (job_id) do nothing;
  return null;
end $fn$;

-- ── §3 THE SECTION ──
create or replace function public.hr_job_queue_max() returns int language sql immutable set search_path = public, pg_catalog as $fn$ select 3 $fn$;
create or replace function public.hr_job_queue_section(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return jsonb_build_object('max', public.hr_job_queue_max(),
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'recipe', q.recipe, 'amount', q.amount) order by q.seq)
                        from public.trade_job_queue q where q.user_id = p_user and q.slot = p_slot), '[]'::jsonb),
    'last', (select jsonb_build_object('state', n.state, 'at', n.ended_at) || coalesce(n.done, '{}'::jsonb)
               from public.trade_job_next n where n.user_id = p_user and n.slot = p_slot order by n.ended_at desc, n.job_id limit 1));
end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('job_queue', 'hr_job_queue_section', '3621-work-queue.sql: the jobs lined up behind the one this hero works, and what came of the last time one was due')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §4 THE TWO VERBS ──
create or replace function public.hr_job_queue_add(p_slot int, p_recipe text, p_amount bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'job_queue_add';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_o jsonb; v_lot bigint; v_n bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_recipe is null or p_recipe !~ '^[a-z][a-z0-9_]{1,63}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_recipe')); end if;
  if p_amount is null or p_amount < 1 or p_amount > 100000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_amount')); end if;
  if not public.hr_flag_on('trade_jobs') or not public.hr_flag_on('work_benches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  v_verb := c_verb || ':' || p_recipe || ':' || p_amount;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- behind a job, never in place of one: a hero at none starts it
  if not exists (select 1 from public.trade_jobs t where t.user_id = v_uid and t.slot = p_slot and t.settled_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_job')); end if;
  if (select count(*) from public.trade_job_queue q where q.user_id = v_uid and q.slot = p_slot) >= public.hr_job_queue_max() then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'queue_full', 'max', public.hr_job_queue_max())); end if;
  -- the catalogue's own gates now (a Level too low, a trade not open); what is short today may be made by the job before it
  v_o := public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0->'order';
  if v_o is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_recipe')); end if;
  if coalesce(v_o->>'ok', 'false') <> 'true' and coalesce(v_o->>'error', '') not in ('short_inputs', 'work_cap', 'insufficient_gold') then
    return public.hr_note_rejection(c_verb, p_slot, v_o); end if;
  v_lot := greatest(1, coalesce((v_o->>'lot')::bigint, 1));
  v_n := greatest(v_lot, p_amount - p_amount % v_lot);
  insert into public.trade_job_queue (user_id, slot, recipe, amount) values (v_uid, p_slot, p_recipe, v_n);
  v_r := jsonb_build_object('ok', true, 'recipe', p_recipe, 'amount', v_n);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('job_queue', public.hr_job_queue_section(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_job_queue_drop(p_slot int, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'job_queue_drop'; v_uid uuid := auth.uid();
begin
  -- no key: a row already gone (started, or dropped by the first of two presses) is the same answer
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_id')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  delete from public.trade_job_queue where id = p_id and user_id = v_uid and slot = p_slot;
  return jsonb_build_object('ok', true, 'job_queue', public.hr_job_queue_section(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §5 THE DEFERRED START ──
create or replace function public.hr_job_queue_start(p_job uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_t public.trade_job_next%rowtype; q record; v_o jsonb; v_d jsonb; v_r jsonb; v_n bigint; v_done jsonb; v_why text; v_skip jsonb := '[]'::jsonb;
  v_skill text; v_sub text; v_claims text;
begin
  -- WORK-QUEUE (3621-work-queue.sql)
  select * into v_t from public.trade_job_next where job_id = p_job for update skip locked;
  if not found or v_t.state <> 'pending' then return null; end if;
  -- the hero's lock before anything is read: a hunt started or a job taken off at this moment is seen, or waits for this start
  perform public.hr_hunt_lock(v_t.user_id, v_t.slot);
  -- the hero must still be where the job left it, as 1687 asks: a player who came back and did something else has made their own choice
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_t.user_id and h.slot = v_t.slot and (h.ended_at is null or h.entered_at > v_t.ended_at))
     or exists (select 1 from public.trade_jobs j where j.user_id = v_t.user_id and j.slot = v_t.slot and (j.settled_at is null or j.started_at > v_t.ended_at))
     or coalesce((select ps.active_kind from public.player_state ps where ps.user_id = v_t.user_id and ps.slot = v_t.slot), 'gone') <> 'idle' then
    v_why := 'moved_on';
  else
    v_why := 'none';
    for q in select x.* from public.trade_job_queue x where x.user_id = v_t.user_id and x.slot = v_t.slot order by x.seq loop
      v_r := null;
      -- the most the materials, the day and the purse allow now (the jobs list's own row), and no more than asked
      v_o := public.hr_trade_quotes_of(v_t.user_id, v_t.slot, q.recipe)->0->'order';
      if coalesce(v_o->>'error', '') = 'work_cap' then v_why := 'work_cap'; exit; end if;
      if coalesce(v_o->>'ok', 'false') = 'true' then
        v_n := least(q.amount, (v_o->>'max')::bigint);
        v_n := v_n - v_n % (v_o->>'lot')::bigint;
        v_d := case when v_n > 0 then public.hr_trade_order_decide(v_t.user_id, v_t.slot, q.recipe, v_n) end;
        if coalesce(v_d->>'ok', 'false') = 'true' then
          -- hr_trade_order_start is the ONE door: called as the job's own hero (its JWT subject for this call, then put back)
          v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
          perform set_config('request.jwt.claim.sub', v_t.user_id::text, true),
                  set_config('request.jwt.claims', jsonb_build_object('sub', v_t.user_id, 'role', 'authenticated')::text, true);
          v_r := public.hr_trade_order_start(v_t.slot, q.recipe, v_n, coalesce((v_d #>> '{work,gold}')::bigint, (v_d->>'fee')::bigint), md5('job_queue:' || q.id::text)::uuid);
          perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
        else v_r := v_d; end if;
      else v_r := v_o; end if;
      if coalesce(v_r->>'ok', 'false') = 'true' then
        delete from public.trade_job_queue where id = q.id;
        v_done := jsonb_build_object('recipe', q.recipe, 'amount', v_n);
        exit;
      elsif v_r->>'error' in ('rate_limited', 'quote_changed', 'intent_in_flight') and v_t.ended_at > now() - interval '10 minutes' then
        return jsonb_build_object('state', 'pending', 'why', v_r->>'error');   -- the next minute tries again
      end if;
      -- the player got there first: the queue stays for the next job to end
      if v_r->>'error' = 'busy' then v_why := 'moved_on'; exit; end if;
      delete from public.trade_job_queue where id = q.id;
      v_skip := v_skip || jsonb_build_object('recipe', q.recipe, 'amount', q.amount, 'why', coalesce(v_r->>'error', 'gone'));
    end loop;
  end if;
  v_done := coalesce(v_done, jsonb_build_object('why', v_why)) || case when v_skip = '[]'::jsonb then '{}'::jsonb else jsonb_build_object('skipped', v_skip) end;
  update public.trade_job_next set state = case when v_done ? 'why' then 'waited' else 'started' end, done = v_done, at = now() where job_id = p_job and user_id = v_t.user_id;
  -- none could start: the training this hero has set follows, as after a job with nothing behind it
  if v_done->>'why' in ('none', 'work_cap') then
    select ps.job_then_train into v_skill from public.player_state ps where ps.user_id = v_t.user_id and ps.slot = v_t.slot;
    if v_skill is not null then
      insert into public.trade_job_then (job_id, user_id, slot, skill, ended_at) values (p_job, v_t.user_id, v_t.slot, v_skill, v_t.ended_at) on conflict (job_id) do nothing; end if;
  end if;
  -- the hero's record moved (the queue is in its envelope); a start has raised the version itself
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_t.user_id and slot = v_t.slot;
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (v_t.user_id, v_t.slot, 'craft', 'job_queue', v_done || jsonb_build_object('reason', 'job_queue', 'job', p_job));
  return v_done;
end $fn$;
create or replace function public.hr_job_queue_sweep(p_limit int default 50, p_user uuid default null)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_t record; v_n int := 0;
begin
  for v_t in select n.job_id, n.user_id from public.trade_job_next n where n.state = 'pending' and (p_user is null or n.user_id = p_user)
               order by n.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if public.hr_job_queue_start(v_t.job_id) is not null then v_n := v_n + 1; end if;
    exception when others then
      -- one hero's start can never stop the others': the row stays pending and the next minute tries again
      raise warning 'hr_job_queue_sweep: % for job %', sqlerrm, v_t.job_id;
      -- one that raises every time (a banned account, one set to be deleted) is given up after ten minutes, or enough of them would fill the sweep
      update public.trade_job_next set state = 'waited', done = jsonb_build_object('why', 'failed'), at = now() where job_id = v_t.job_id and user_id = v_t.user_id and state = 'pending' and ended_at < now() - interval '10 minutes';
    end;
  end loop;
  return v_n;
end $fn$;
create or replace function public.hr_job_queue_prune()
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_n int;
begin
  delete from public.trade_job_next where state <> 'pending' and at < now() - interval '30 days';
  get diagnostics v_n = row_count;
  return v_n;
end $fn$;
do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '3621 §5: pg_cron absent here; hr-job-queue is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-job-queue', '* * * * *', 'select public.hr_job_queue_sweep(200), public.hr_job_queue_prune()');
end $mig$;

-- ── GRANTS AND THE CLIENT BASELINE ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_job_queue_note()', 'public.hr_job_then_note()', 'public.hr_job_queue_max()', 'public.hr_job_queue_section(uuid,integer)', 'public.hr_job_queue_start(uuid)',
                               'public.hr_job_queue_sweep(integer,uuid)', 'public.hr_job_queue_prune()', 'public.hr_job_queue_add(integer,text,bigint,uuid)', 'public.hr_job_queue_drop(integer,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
grant execute on function public.hr_job_queue_add(int, text, bigint, uuid) to authenticated;
grant execute on function public.hr_job_queue_drop(int, uuid) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_job_queue_add', 'p_slot integer, p_recipe text, p_amount bigint, p_idem uuid', 'authenticated',
   'added 3621-work-queue.sql: lines up a job behind the one the caller''s own hero works (3 at most); takes nothing; the start is hr_trade_order_start at the server''s decision'),
  ('hr_job_queue_drop', 'p_slot integer, p_id uuid', 'authenticated', 'added 3621-work-queue.sql: takes one of the caller''s own lined-up jobs off the queue; moves no value')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §6 SELF-CHECK, executed and rolled back ──
-- (a) who may run what; (b) add refuses a hero at no job, a fourth job, a recipe that is none, and takes nothing; one key adds once; another account's hero and row are
-- out of reach; (c) a job that ends by itself starts the next one, once, for the most its materials allow, and leaves out the one that has none, naming it; training
-- waits for the queue; (d) with none that can start the training follows; (e) a job the player stops starts nothing and keeps the queue.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000036211'; c_v constant uuid := '000000c0-0000-4000-a000-000000036212';
  v jsonb; v_s text; v_role text; v_job uuid; v_key uuid := gen_random_uuid(); v_per bigint; v_out bigint; v_row uuid; v_skill text; i int;
begin
  foreach v_s in array array['public.hr_job_queue_note()', 'public.hr_job_then_note()', 'public.hr_job_queue_section(uuid,integer)', 'public.hr_job_queue_start(uuid)', 'public.hr_job_queue_sweep(integer,uuid)', 'public.hr_job_queue_prune()'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_s, 'execute') then raise exception '3621 §6(a): % can run %', v_role, v_s; end if;
    end loop;
  end loop;
  foreach v_s in array array['public.hr_job_queue_add(integer,text,bigint,uuid)', 'public.hr_job_queue_drop(integer,uuid)'] loop
    if has_function_privilege('anon', v_s, 'execute') or has_function_privilege('service_role', v_s, 'execute') or not has_function_privilege('authenticated', v_s, 'execute') then raise exception '3621 §6(a): the grants on %', v_s; end if;
  end loop;
  if has_table_privilege('authenticated', 'public.trade_job_queue', 'select, insert, update, delete') or has_table_privilege('authenticated', 'public.trade_job_next', 'select, insert, update, delete') then
    raise exception '3621 §6(a): a player can touch the tables'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.hr_account_unmapped() u where u.tbl in ('trade_job_queue', 'trade_job_next')) then raise exception '3621 §6(a): a table is off the account map'; end if;
  if to_regclass('cron.job') is not null and not exists (select 1 from cron.job where jobname = 'hr-job-queue') then raise exception '3621 §6(a): the sweep is not scheduled'; end if;
  begin
    update public.hr_flags set enabled = true where key in ('trade_jobs', 'work_benches');
    insert into auth.users (id) values (c_u), (c_v);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3621 probe'), (c_v, '3621 probe') on conflict (user_id) do nothing;
    foreach v_row in array array[c_v, c_u] loop
      perform set_config('request.jwt.claim.sub', v_row::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_row, 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '3621 §6-harness: hr_create_character refused: %', v; end if;
    end loop;
    select g.skill into v_skill from public.hr_training_grounds g where g.place = 'yard' order by g.ord, g.skill limit 1;
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0, job_then_train = v_skill,
           level_xp = public.hr_char_xp_for_level((select min_level from public.hr_training_rules where id)) where user_id = c_u and slot = 0;
    insert into public.account_wallet as w (user_id, gold) values (c_u, 1000000) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
    select (r.inputs->>'shrimp')::bigint, r.out into v_per, v_out from public.hr_trade_recipes r where r.recipe = 'meal_b0';
    delete from public.account_bank where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp');
    delete from public.player_inventory where user_id = c_u and item_id = 'shrimp';
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'shrimp', 3 * v_per);
    -- (b)
    v := public.hr_job_queue_add(0, 'meal_b0', v_out, gen_random_uuid());
    if v->>'error' is distinct from 'no_job' then raise exception '3621 §6(b): a hero at no job answered %', v - 'envelope'; end if;
    v := public.hr_trade_job_start(0, 'meal_b0', 1, (public.hr_trade_job_quote(c_u, 0, 'meal_b0', 1) #>> '{work,gold}')::bigint, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3621 §6-harness: the first job answered %', v - 'envelope'; end if;
    select id into v_job from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
    delete from public.hr_rate_counters where user_id = c_u;
    if (public.hr_job_queue_add(0, 'no_such_job', 1, gen_random_uuid()))->>'error' is distinct from 'bad_recipe' then raise exception '3621 §6(b): a recipe that is none was taken'; end if;
    -- first one with nothing to make it of (its row is written here: the catalogue decides which are open to a new hero), then ten times what the shrimp make, then one more
    insert into public.trade_job_queue (user_id, slot, recipe, amount) select c_u, 0, r.recipe, 1 from public.hr_trade_recipes r
      where r.inputs <> '{}'::jsonb and r.r_level = 1 and not (r.inputs ? 'shrimp') order by r.recipe limit 1;
    v := public.hr_job_queue_add(0, 'meal_b0', 10 * v_out, v_key);
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v #> '{envelope,job_queue,jobs}') is distinct from 2 then raise exception '3621 §6(b): a good job answered %', case when v ? 'envelope' then v #> '{envelope,job_queue}' else v end; end if;
    perform public.hr_job_queue_add(0, 'meal_b0', 10 * v_out, v_key);
    if (select count(*) from public.trade_job_queue where user_id = c_u) <> 2 then raise exception '3621 §6(b): one key lined up two jobs'; end if;
    v := public.hr_job_queue_add(0, 'meal_b0', v_out, gen_random_uuid());
    if (public.hr_job_queue_add(0, 'meal_b0', v_out, gen_random_uuid()))->>'error' is distinct from 'queue_full' then raise exception '3621 §6(b): a fourth job was taken'; end if;
    if (select qty from public.account_bank where user_id = c_u and item_id = 'shrimp') is distinct from 2 * v_per then raise exception '3621 §6(b): lining up a job took materials'; end if;
    select id into v_row from public.trade_job_queue where user_id = c_u order by seq desc limit 1;
    perform set_config('request.jwt.claim.sub', c_v::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_v, 'role', 'authenticated')::text, true);
    v := public.hr_job_queue_drop(0, v_row);
    if not exists (select 1 from public.trade_job_queue where id = v_row) or v #> '{job_queue,jobs}' is distinct from '[]'::jsonb then raise exception '3621 §6(b): another account reached the queue'; end if;
    perform set_config('request.jwt.claim.sub', c_u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_job_queue_drop(0, v_row);
    if jsonb_array_length(v #> '{job_queue,jobs}') is distinct from 2 then raise exception '3621 §6(b): a dropped job stayed'; end if;
    -- (c)
    update public.trade_jobs set started_at = started_at - interval '1 day', ends_at = now() - interval '1 minute' where id = v_job;
    update public.player_state set work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    perform public.hr_trade_jobs_sweep(50, c_u);
    if (select state from public.trade_job_next where job_id = v_job) is distinct from 'pending' or exists (select 1 from public.trade_job_then where job_id = v_job) then
      raise exception '3621 §6(c): the finished job was not noted, or training went first'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    update public.player_state set work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    perform public.hr_job_queue_sweep(50, c_u);
    v := public.hr_job_queue_section(c_u, 0);
    if v #>> '{last,state}' is distinct from 'started' or v #>> '{last,recipe}' is distinct from 'meal_b0' or (v #>> '{last,amount}')::bigint is distinct from 2 * v_out or jsonb_array_length(v #> '{last,skipped}') is distinct from 1
       or v->'jobs' is distinct from '[]'::jsonb or (select count(*) from public.trade_jobs where user_id = c_u and settled_at is null) <> 1
       or exists (select 1 from public.account_bank where user_id = c_u and item_id = 'shrimp') then raise exception '3621 §6(c): the queue came to %', v; end if;
    if public.hr_job_queue_sweep(50, c_u) <> 0 or public.hr_job_queue_start(v_job) is not null then raise exception '3621 §6(c): a second sweep ran again'; end if;
    -- (e) stopped by its player: nothing starts, the queue stays
    select id into v_job from public.trade_jobs where user_id = c_u and settled_at is null;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_job_queue_add(0, 'meal_b0', v_out, gen_random_uuid());
    v := public.hr_trade_job_end(0, true, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.trade_job_next where job_id = v_job) or (select count(*) from public.trade_job_queue where user_id = c_u) <> 1 then
      raise exception '3621 §6(e): a stopped job answered % and moved the queue', v - 'envelope'; end if;
    -- (d) the shrimp gone, the one job left cannot start: the training follows
    v := public.hr_trade_job_start(0, 'meal_b0', 1, (public.hr_trade_job_quote(c_u, 0, 'meal_b0', 1) #>> '{work,gold}')::bigint, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3621 §6(d)-harness: the job answered %', v - 'envelope'; end if;
    delete from public.account_bank where user_id = c_u and item_id = 'shrimp';
    delete from public.player_inventory where user_id = c_u and item_id = 'shrimp';
    select id into v_job from public.trade_jobs where user_id = c_u and settled_at is null;
    update public.trade_jobs set started_at = started_at - interval '1 day', ends_at = now() - interval '1 minute' where id = v_job;
    perform public.hr_trade_jobs_sweep(50, c_u);
    update public.player_state set work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    perform public.hr_job_queue_sweep(50, c_u);
    v := (select n.done from public.trade_job_next n where n.job_id = v_job);   -- (one instant for the whole probe: the section's newest row is a tie)
    if v->>'why' is distinct from 'none' or v #>> '{skipped,0,why}' is distinct from 'short_inputs' or (select state from public.trade_job_then where job_id = v_job) is distinct from 'pending' then
      raise exception '3621 §6(d): with nothing to make it of the queue came to %', v; end if;
    -- (f) a start that raises every time: tried again for ten minutes, then given up, and the queue stays
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'shrimp', 3 * v_per) on conflict (user_id, item_id) do update set qty = excluded.qty;
    insert into public.trade_job_queue (user_id, slot, recipe, amount) values (c_u, 0, 'meal_b0', v_out);
    delete from public.trade_job_then where user_id = c_u;
    update public.trade_jobs set started_at = started_at - interval '2 days' where user_id = c_u;
    update public.trade_job_next set state = 'pending', done = null, ended_at = now() - interval '5 minutes' where job_id = v_job and user_id = c_u;
    insert into public.hr_bans (user_id) values (c_u);
    perform public.hr_job_queue_sweep(50, c_u);
    if (select state from public.trade_job_next where job_id = v_job) is distinct from 'pending' then raise exception '3621 §6(f): a start that raised was given up at once: %', (select done from public.trade_job_next where job_id = v_job); end if;
    update public.trade_job_next set ended_at = now() - interval '11 minutes' where job_id = v_job and user_id = c_u;
    perform public.hr_job_queue_sweep(50, c_u);
    if (select done->>'why' from public.trade_job_next where job_id = v_job and state = 'waited') is distinct from 'failed' or not exists (select 1 from public.trade_job_queue where user_id = c_u) then
      raise exception '3621 §6(f): a start that raises every time is still pending'; end if;
    raise exception using errcode = 'HR621', message = '3621 complete - rolling back';
  exception when sqlstate 'HR621' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id in (c_u, c_v)) then raise exception '3621 §6: LEAKED a probe account'; end if;
  raise notice '3621-work-queue: the next job starts by itself, once, from what the hero has then; one that cannot is named; a stopped job starts nothing; training waits for the queue; all green';
end $chk$;
