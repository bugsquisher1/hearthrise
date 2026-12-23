-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1687-job-then-train.sql — "TRAIN X WHEN THE JOB COMPLETES", AND TRAINING WITH NO LONGEST SESSION
--   (claude/project-thread-13w51h, 2026-12-21; Tyler: "lets have a toggle in the work menu that says 'Train X skill when job completes'.
--   And I don't want there to be a limit on how long a person can train").
--
-- STATUS: supabase/migration-notes/1687-job-then-train.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list: a
--   paid training start the server opens by itself (the fee is hr_training_start's own, at the server's price, once a job).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1686-train-no-limit-hunt-sessions-catalogue.generated.sql
--   (hr_training_rules.max_hours null), 1365-job-landing.sql (trade_jobs as the sweep settles it), 2027-04-16-combat-training.sql,
--   1201-defense-yard-rate.sql (hr_training_start and hr_training_quote) and every file on its base. Applied as ONE transaction by the
--   apply tool; never begin/commit here. Ends with its §5 self-check.
-- EDGE: the hr-accrue carrying src/core/hunt/training.js with no last hour (trainingStopMs cuts the yard at every paid hour), right after
--   this file. Before it, a yard session past 12 hours is not cut at its 13th hour, so the settle's hr_training_hour finds no window that
--   lands on it, buys nothing, and the session plays on unpaid until the edge lands: deploy it in the same release step.
-- CLIENT: none in today's game (Tyler 2026-12-21: "Don't add it to today's game, add it to the new UI"). The new UI's Work screen
--   (docs/design/ui-overhaul/R-work.html on lane/ui-overhaul-proto) draws the toggle; its production lane reads the `job_then` section and
--   presses hr_job_then_set. The `training` section's max_hours reads null from 1686 on; the live training window already hides its
--   "Max session" line on null and says how long the gold lasts instead (src/shell/windows/training.js, this branch).
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- A hero may carry ONE standing "then": a combat skill to train once a town job finishes by itself. The player sets or clears it in the
-- Work menu at any time, a job running or not; it is the hero's, remembered, and it applies to every job that finishes on its own
-- (end_reason done: its count is made; work_cap: the day's work ran out). A job the player stops (end_reason stop) trains nothing: the
-- player is there and chooses. When such a job settles, the server opens a training session for that skill: on the account's house dummy
-- when it owns that skill's dummy and the dummy is free (no fee), else at the yard (the server's hourly price, charged at the start and
-- at each hour). The session has no longest run (1686): the yard trains until the purse cannot pay the next hour or the player stops it,
-- the house dummy until the player stops it.
-- The hero must still be where the job left it: idle in town, with no hunt entered and no new job started since the job settled. Anything
-- training refuses (below Level 10, no gold for the first hour) is not retried: the hero waits in town and the section says why.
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
-- §4 THE DEFERRED START hr_job_then_start(job) and hr_job_then_sweep(limit, user), cron 'hr-job-then' every minute with hr_job_then_prune()
--   (the 30-day prune; a self-check scopes the sweep to its probe account and never calls the prune). The start is NOT run inside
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
  /* 1709-training-limits.sql gives the start its sixth argument (the player's own limits, null by default): a retry after it finds that one */
  if coalesce(to_regprocedure('public.hr_training_start(integer,text,text,bigint,uuid)'),
              to_regprocedure('public.hr_training_start(integer,text,text,bigint,uuid,jsonb)')) is null
     or to_regprocedure('public.hr_training_quote(uuid,integer,text,text)') is null or to_regclass('public.hr_training_grounds') is null
     or to_regprocedure('public.hr_training_hour(uuid,integer,uuid,timestamp with time zone,bigint,bigint,jsonb)') is null then
    raise exception 'PRECONDITION: the combat training files are missing'; end if;
  if exists (select 1 from public.hr_training_rules r where r.id and r.max_hours is not null) then
    raise exception 'PRECONDITION: apply 1686-train-no-limit-hunt-sessions-catalogue.generated.sql first (max_hours null)'; end if;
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
  '1687-job-then-train.sql: the combat skill this hero trains when a town job finishes by itself; NULL = off. Written only by hr_job_then_set.';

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
  '1687-job-then-train.sql: one row a town job that finished by itself while its hero had a skill to train next; pending until hr_job_then_start opens the training session (started) or finds it cannot (waited, with why). Pruned after 30 days. Character wipe: truncated with trade_jobs (2027-02-25-character-wipe.sql).';

-- THE YARD HAS NO LAST HOUR (Tyler 2026-12-21): hours_limit counts the hours a yard session has paid, so it passes 24 in a long session.
alter table public.hunt_sessions drop constraint if exists hunt_sessions_hours_limit_check;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_sessions_hours_limit_ck' and conrelid = 'public.hunt_sessions'::regclass) then
    alter table public.hunt_sessions add constraint hunt_sessions_hours_limit_ck check (hours_limit >= 1);
  end if;
end $mig$;

-- ── §1a A CLOSED TRAINING SESSION HANDS ON NO HUNT LENGTH ────────────────────
-- Every door that starts a hunt again (Hunt again, a party's Start and its pending walk, a boss's call, a keyed hall) hands the new session
-- the hero's LAST session's hours_limit. A yard session's hours_limit is the hours it PAID, not a length the player chose: copied, a
-- hero that trained 1 h then hunted with its party came home at 1 h and took the party's come-home rule with it (safety review of this file as 1654,
-- 2026-12-23), and past 24 the start was refused bad_hours. So as a training session closes its hours_limit is cleared (an ordinary hunt
-- has none). The hours stay journalled, one fee row each; the Training window's last stop reads the ledger and the tally, never this column.
-- WHEN-guarded: the settle's own updates never call it.
create or replace function public.hr_training_close_hours()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = new.hunt_id) then
    new.hours_limit := null;
  end if;
  return new;
end $fn$;
revoke execute on function public.hr_training_close_hours() from public, anon, authenticated, service_role;
drop trigger if exists hr_training_close_hours on public.hunt_sessions;
create trigger hr_training_close_hours before update of ended_at on public.hunt_sessions
  for each row when (old.ended_at is null and new.ended_at is not null and new.hours_limit is not null)
  execute function public.hr_training_close_hours();

-- ── §1b A HERO IN A PARTY TRAINS TOO (THE SAME RULE AS A JOB) ────────────────
-- Training refused a hero in a party (in_party) because a party member's session opens on the party's ONE instance (hr_hunt_enter_for):
-- a training ground there would move the party's ground and clock. A job never touched the instance, so a member works one freely and
-- the party's Start waits for it (trade_job_open names the seat). Training now does the same: through the training door only, a member's
-- session opens on its OWN instance; the party's instance, ground and clock are untouched; the Start (hr_hunt_party_start through
-- hr_party_seat_ready, unchanged) finds the seat busy (hunt_open, naming the training ground) and starts nobody, as it does for a job; the
-- member's own player stops the training (Stop training) or it ends by itself. A party Leave while training is already allowed (its
-- session is not on the party's instance: 2027-05-11-party-alone.sql). Three bodies, restated whole from their last files:
--   hr_training_quote (1201-defense-yard-rate.sql): no in_party.
--   hr_hunt_enter_check (1205-full-bag-stays-home.sql) and hr_hunt_enter_for (1203-tally-own-take.sql): the party is not read for the
--     training door (hr.training names this ground and it is a training ground); every other door is as it was.
create or replace function public.hr_training_quote(p_user uuid, p_slot int, p_skill text, p_place text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_t public.hr_training_grounds%rowtype; v_r public.hr_training_rules%rowtype; v_lv int; v_price bigint; v_why text;
  v_owned boolean := false; v_busy text; v_level int;
begin
  select * into v_t from public.hr_training_grounds where place = p_place and skill = p_skill;
  if not found then return null; end if;
  select * into v_r from public.hr_training_rules where id;
  v_lv := public.hr_skill_level(v_t.skill, coalesce((select ps.xp from public.player_skills ps
                                                      where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = v_t.skill), 0));
  v_price := case when v_t.fee then public.hr_training_fee(v_lv) else 0 end;
  -- TRAINING-GEAR (2027-04-23-training-gear.sql): a hero trains from the rules' Level (the first hour stays a hunting hour).
  -- PARTY-TRAINS (1687-job-then-train.sql): a hero in a party trains too, on its own instance (hr_hunt_enter_for); no in_party.
  v_level := coalesce(public.hr_level_of(p_user, p_slot), 1);
  if v_t.place = 'house' then
    v_owned := exists (select 1 from public.account_house_dummy d where d.user_id = p_user and d.skill = v_t.skill);
    -- ONE HERO ON THE DUMMY: another hero of the account training on any house ground holds it (this hero's own open session is
    -- hr_hunt_enter_for's hunt_open, said there).
    select coalesce(public.hr_character_name(h.user_id, h.slot), 'slot ' || h.slot) into v_busy
      from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id and g.place = 'house'
     where h.user_id = p_user and h.slot <> p_slot and h.ended_at is null
     order by h.slot limit 1;
  end if;
  v_why := case when v_level < v_r.min_level then 'low_level'
                when v_t.place = 'house' and public.hr_account_property_tier(p_user) < v_r.house_tier then 'no_home'
                when v_t.place = 'house' and not v_owned then 'not_owned'
                when v_t.place = 'house' and v_busy is not null then 'dummy_busy' end;
  return jsonb_build_object('hunt', v_t.hunt_id, 'place', v_t.place, 'skill', v_t.skill, 'level', v_lv, 'price', v_price,
                            'per_hour', v_t.fee, 'max_hours', v_r.max_hours, 'xp_per_hour', v_t.xp_per_hour,
                            'hero_level', v_level, 'need', v_r.min_level,
                            'available', v_why is null, 'why', v_why, 'busy', v_busy);
end $fn$;

create or replace function public.hr_hunt_enter_check(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer,
                                                      p_any_ground boolean default false)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): every refusal hr_hunt_enter_for answers, in its order.
  -- null = this character may enter p_hunt now with this bag, set and hours. hr_hunt_enter_for asks it under its
  -- locks; the party view's seat readiness asks it without (p_any_ground: with no ground chosen yet, the ground's own
  -- checks, unknown_hunt / no_ground / party_hunt_mismatch / the admission gate, are left to Start).
  v_lines int := public.hr_hunt_limit('bag_lines');
  v_line  jsonb; v_item text; v_items text[] := '{}'; v_have bigint;
  v_ground boolean := not (coalesce(p_any_ground, false) and p_hunt is null);
  v_party uuid; v_ph text; v_sid uuid; v_shunt text;
  v_st    public.player_state%rowtype;
  v_r     jsonb;
begin
  if p_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not coalesce((select enabled from public.hr_hunt_config where id), false) then
    return jsonb_build_object('ok', false, 'error', 'hunts_paused'); end if;
  if v_ground then
    if p_hunt is null or not exists (select 1 from public.hr_hunt_travel where hunt_id = p_hunt) then
      return jsonb_build_object('ok', false, 'error', 'unknown_hunt'); end if;
    -- A HUNT IS FOUGHT ON A GROUND: no ground, no world, no hunt (spec §1.1).
    if not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
      return jsonb_build_object('ok', false, 'error', 'no_ground'); end if;
  end if;
  if p_preset is null or p_preset < 0 or p_preset >= public.hr_hunt_limit('presets') then
    return jsonb_build_object('ok', false, 'error', 'bad_preset'); end if;
  if p_hours is not null and (p_hours < public.hr_hunt_limit('hours_min') or p_hours > public.hr_hunt_limit('hours_max')) then
    return jsonb_build_object('ok', false, 'error', 'bad_hours'); end if;
  -- THE BAG, shape.
  if p_bag is null then p_bag := '[]'::jsonb; end if;
  if jsonb_typeof(p_bag) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'bad_bag'); end if;
  if jsonb_array_length(p_bag) > v_lines then
    return jsonb_build_object('ok', false, 'error', 'too_many_lines', 'max', v_lines); end if;
  for v_line in select value from jsonb_array_elements(p_bag) loop
    if jsonb_typeof(v_line) <> 'object' or exists (select 1 from jsonb_object_keys(v_line) k where k not in ('item', 'qty', 'essential'))
       or jsonb_typeof(v_line->'item') is distinct from 'string' or jsonb_typeof(v_line->'qty') is distinct from 'number'
       or (v_line ? 'essential' and jsonb_typeof(v_line->'essential') <> 'boolean') then
      return jsonb_build_object('ok', false, 'error', 'bad_bag'); end if;
    v_item := v_line->>'item';
    if not exists (select 1 from public.hr_hunt_supplies where item_id = v_item) then
      return jsonb_build_object('ok', false, 'error', 'unknown_supply', 'item', left(v_item, 64)); end if;
    if v_item = any (v_items) then
      return jsonb_build_object('ok', false, 'error', 'duplicate_line', 'item', v_item); end if;
    v_items := v_items || v_item;
    if (v_line->>'qty') !~ '^[0-9]{1,7}$' or (v_line->>'qty')::bigint < 1 or (v_line->>'qty')::bigint > 100000 then
      return jsonb_build_object('ok', false, 'error', 'bad_qty', 'item', v_item); end if;
  end loop;
  -- A PARTY MEMBER ENTERS ITS PARTY'S GROUND (a ground-less party matches no hunt).
  -- PARTY-TRAINS (1687-job-then-train.sql): ...except through the training door (hr_training_start names its ground in hr.training, a
  -- setting no client role can set): a member trains on its own instance, as a member works a job on its own.
  v_party := case when (current_setting('hr.training', true) is not distinct from p_hunt and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then null else public.hr_hunt_party_of(p_uid, p_slot) end;
  if v_ground and v_party is not null then
    select p.hunt_id into v_ph from public.hunt_parties p where p.id = v_party;
    if v_ph is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'party_hunt_mismatch', 'hunt', v_ph); end if;
  end if;
  select * into v_st from public.player_state where user_id = p_uid and slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  select h.id, h.hunt_id into v_sid, v_shunt from public.hunt_sessions h
   where h.user_id = p_uid and h.slot = p_slot and h.ended_at is null;
  if v_sid is not null then
    return jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_sid, 'hunt', v_shunt); end if;
  -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): a hero working a trade job does nothing else (1073's hr_trade_job_busy raises HRJ01 when its
  -- pointer leaves idle). The door says so first, by name, so the party view's seat reads not ready and no start reaches the raise.
  if exists (select 1 from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null) then
    return jsonb_build_object('ok', false, 'error', 'trade_job_open', 'job',
      (select jsonb_build_object('recipe', j.recipe, 'name', (select r.name from public.hr_trade_recipes r where r.recipe = j.recipe))
         from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null limit 1)); end if;
  -- A TOWN ACTIVITY YIELDS TO THE HUNT (gathering, an artisan run, training); anything else running refuses.
  if v_st.active_kind not in ('gather', 'artisan', 'training') and v_st.active_kind <> 'idle' then
    return jsonb_build_object('ok', false, 'error', 'activity_running', 'active_kind', v_st.active_kind); end if;
  if p_preset <> 0 and not exists (select 1 from public.player_action_sets a where a.user_id = p_uid and a.slot = p_slot and a.preset = p_preset) then
    return jsonb_build_object('ok', false, 'error', 'unknown_preset'); end if;
  if v_ground then
    v_r := public.hr_hunt_admit(p_uid, p_slot, p_hunt);
    if v_r is not null then return v_r; end if;
  end if;
  -- FULL-BAG-STAYS-HOME (1205-full-bag-stays-home.sql): a bag with no free space (its kinds as hr_apply's fuse counts them, at or
  -- over bank_cap) picks nothing up, so its hero starts no hunt: one predicate for every door, and a party's Start names the seat. A
  -- training session (it picks nothing up) opens as the STAMINA rule's TRAINING clause opens it.
  if (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot) >= v_st.bank_cap
     and not (v_ground and current_setting('hr.training', true) is not distinct from p_hunt
              and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then
    return jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_st.bank_cap,
      'used', (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot)); end if;
  -- STAMINA: an empty pool cannot start a hunt. TRAINING (2027-04-16-combat-training.sql): a training session spends none, so the
  -- start its one door runs (hr_training_start names the ground in hr.training for its own transaction) opens on an empty pool.
  if coalesce(public.hr_stamina_of(p_uid, p_slot, now()), 0) <= 0
     and not (v_ground and current_setting('hr.training', true) is not distinct from p_hunt
              and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then
    return jsonb_build_object('ok', false, 'error', 'no_stamina'); end if;
  for v_line in select value from jsonb_array_elements(p_bag) loop
    select qty into v_have from public.player_inventory
     where user_id = p_uid and slot = p_slot and item_id = v_line->>'item';
    if coalesce(v_have, 0) < (v_line->>'qty')::bigint then
      return jsonb_build_object('ok', false, 'error', 'insufficient_item',
        'item', v_line->>'item', 'have', coalesce(v_have, 0), 'need', (v_line->>'qty')::bigint); end if;
  end loop;
  return null;
end $fn$;

create or replace function public.hr_hunt_enter_for(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare
  -- PARTY-FLOW (2026-10-28-party-flow.sql): a ground-less party matches no hunt; a restarted instance takes the new ground.
  -- TOWN-YIELDS (2026-10-30-town-activity-yields.sql): a town activity yields to the hunt instead of refusing it.
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): the locks first, then ONE predicate
  -- (hr_hunt_enter_check, the party view's seat readiness asks the same), and nothing is written before it answers;
  -- the set the session opened on is remembered for the ground (hunt_density.preset).
  -- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's play lock before the
  -- predicate, then the account's cap (hr_play_refusal) on a hero not playing yet; the pointer's trigger (hr_play_cap_guard) stamps
  -- the hero's network, which only the market's same-network check reads.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11): once the predicate and the play cap pass, before the session
  -- opens (a take is made in town), the hero's standing takes land (hr_tally_own_land, under the locks below): every door's start.
  -- PARTY-INSTANCE-RESET (2027-02-10-party-instance-reset.sql): a restarted party instance starts every per-hunt column
  -- over (#60), its density and its strike count included.
  -- STORAGE-FIRST (1127-storage-first.sql): after the predicate, under the account's Storage key when it is free (tried, never waited
  -- for), the hunt's worth of each own food and drink the bar names from Storage into the bag and so into the pack (hr_hunt_storage_draw).
  v_uid  uuid := p_uid;
  v_r    jsonb;
  v_st   public.player_state%rowtype;
  v_line jsonb; v_item text; v_qty bigint; v_ess boolean;
  v_id uuid;
  v_party uuid; v_p public.hunt_parties%rowtype; v_seat int := 0;
  v_i    public.hunt_instances%rowtype;
  v_from timestamptz; v_tick bigint;
  v_pre  jsonb;  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): this door's share as a press decided it before the draw, or null
begin
  if v_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_bag is null then p_bag := '[]'::jsonb; end if;

  -- THE LOCKS (order: the party row, the character, the bag's stock rows), then the one predicate.
  -- PARTY-TRAINS (1687-job-then-train.sql): the training door opens a member's session on its OWN instance, never the party's: the party's
  -- instance keeps its ground and its clock, and its Start finds this seat busy (hunt_open) as it finds a seat at a job (trade_job_open).
  v_party := case when (current_setting('hr.training', true) is not distinct from p_hunt and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then null else public.hr_hunt_party_of(v_uid, p_slot) end;
  if v_party is not null then
    select * into v_p from public.hunt_parties where id = v_party for update;
    select m.seat into v_seat from public.hunt_party_members m where m.party_id = v_party and m.user_id = v_uid and m.slot = p_slot;
  end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if jsonb_typeof(p_bag) = 'array' then
    perform 1 from public.player_inventory pi
     where pi.user_id = v_uid and pi.slot = p_slot
       and pi.item_id in (select l->>'item' from jsonb_array_elements(p_bag) l where jsonb_typeof(l) = 'object')
     order by pi.item_id for update;
  end if;
  -- THE PLAY CAP'S LOCK (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's (hr_play_lock_for),
  -- after the character's and before any count is read, so a second start on this account waits here until this one commits, then
  -- counts it.
  perform public.hr_play_lock_for(v_uid);
  v_r := public.hr_hunt_enter_check(v_uid, p_slot, p_hunt, p_bag, p_preset, p_hours);
  if v_r is not null then return v_r; end if;
  -- THE PLAY CAP (Tyler 2026-12-07: per ACCOUNT, never per network): a hero not playing yet enters only beside fewer than the cap
  -- other playing heroes of its account. One already playing (a town activity, which yields below) adds nobody and is never refused here.
  if not public.hr_playing(v_uid, p_slot) then
    v_r := public.hr_play_refusal(v_uid, p_slot, null);
    if v_r is not null then return v_r; end if;
  end if;
  -- TALLY-OWN-TAKE: the hero's standing takes, at its start
  perform public.hr_tally_own_land(v_uid, p_slot);
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;

  -- A TOWN ACTIVITY YIELDS TO THE HUNT (live v0.2.11): gathering, an artisan run or training stops here and the
  -- hunt pointer replaces it (hr_hunt_point below); it is journalled with the instant it was last settled to.
  if v_st.active_kind in ('gather', 'artisan', 'training') then
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      values (v_uid, p_slot, 'hunt', 'activity_yield',
              jsonb_build_object('kind', v_st.active_kind, 'id', v_st.active_id, 'settled_to', v_st.accrued_to, 'hunt', p_hunt));
  end if;

  -- THE ARRIVAL: after the walk; a party member's on the instance's boundaries.
  -- NEVER BEFORE THE STAMINA STAMP (2026-10-28): the last session's settle may have
  -- run to the swing boundary just past its leave (stamina_at = that window's end),
  -- and with no walk (travel_s 0) a hunt entered within that swing would open BEHIND
  -- it: every settle of it would refuse stamina_ahead, forever.
  v_from := greatest(date_trunc('milliseconds', now() + make_interval(secs => (select travel_s from public.hr_hunt_travel where hunt_id = p_hunt))),
                     v_st.stamina_at);
  if v_party is not null then
    v_tick := public.hr_hunt_limit('swing_interval_ms');
    select * into v_i from public.hunt_instances where id = v_party for update;
    if not found then
      insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at)
        values (v_party, p_hunt, 'party', v_from, v_from);
    elsif not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
      -- No open session: the instance restarts its clock here, on the party's ground of this start, with
      -- no world (the swing counter and the version keep counting forward). PARTY-INSTANCE-RESET: every per-hunt
      -- column starts over with it: no density (the session opened below fires hr_hunt_density_freeze, which freezes
      -- the leader's pick for THIS ground) and no strikes (a dead hunt's refusals never shorten this one's fuse).
      update public.hunt_instances set hunt_id = p_hunt, world = null, settled_to = v_from, next_swing_at = v_from,
                                       density = null, refusals = 0, version = version + 1
       where id = v_party;
    else
      v_from := v_i.next_swing_at + make_interval(secs => ceil(greatest(0, extract(epoch from (v_from - v_i.next_swing_at)) * 1000)
                                                               / v_tick) * v_tick / 1000.0);
    end if;
  end if;
  v_id := public.hr_hunt_open_session(v_uid, p_slot, p_hunt, null, p_preset, p_hours, v_party, v_from, coalesce(v_seat, 0));
  -- STORAGE FIRST, THEN THE STORE (QA pass 15): the hunt's worth of each own food and drink the bar this session runs names, Storage -> bag,
  -- added to the bag's line; the pack below moves the line into the hunt as ever, and the store tops it up inside the hunt behind it.
  -- THE ACCOUNT'S STORAGE KEY (hr:depot, hr_bank_move's) is TRIED, never waited for: a party start already holds its seats' play locks
  -- (hr_play_lock_seats) and hr_carry_on takes this key before them, so a wait here could cross the two. A start that finds the key held
  -- by another of the account's writes draws nothing (the store tops up, as before this file); one inside hr_carry_on holds it already.
  v_pre := public.hr_hunt_depot_share_of(v_uid, p_slot);
  if exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id and q.kind in ('heal', 'mana')
              where b.user_id = v_uid and b.qty > 0) then
    if pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)) then
      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->'bag';
    end if;
  end if;
  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE START'S TOP-UP: each own item the bar names (food, drink, the ticked runes it can
  -- cast, its ammo, the worn whetstone) whose line is under its low mark is topped up to its fill mark from Storage, past what this press
  -- still holds back for its other heroes; never at a door whose Storage the press withdrew itself (Carry on).
  p_bag := public.hr_hunt_depot_topup(v_uid, p_slot, v_id, p_bag, v_pre);
  for v_line in select value from jsonb_array_elements(p_bag) loop
    v_item := v_line->>'item'; v_qty := (v_line->>'qty')::bigint;
    v_ess := coalesce((v_line->>'essential')::boolean, (select essential from public.hr_hunt_supplies where item_id = v_item));
    update public.player_inventory set qty = qty - v_qty
     where user_id = v_uid and slot = p_slot and item_id = v_item and qty > v_qty;
    if not found then
      delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty = v_qty;
      -- The stock was proved under its row lock: a line that matches neither is a broken invariant, never a free load.
      if not found then raise exception 'hr_hunt_enter_for: the stock of % moved under its lock', v_item; end if;
    end if;
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
      values (v_id, v_uid, p_slot, v_item, v_qty, v_qty, v_ess);
    perform public.hr_hunt_ledger_pair(v_uid, p_slot, null, v_id, v_item, v_qty, 'hunt_pack');
  end loop;
  perform public.hr_hunt_point(v_uid, p_slot, p_hunt);
  update public.hunt_sessions set version = version + 1 where id = v_id;
  -- THE SETUP THIS GROUND WAS ENTERED ON (A #2): the set the session opened on, beside the ground's density pick.
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, preset, updated_at)
    values (v_uid, p_slot, p_hunt, 0, (select h.preset from public.hunt_sessions h where h.id = v_id), now())
    on conflict (user_id, slot, hunt_id) do update set preset = excluded.preset, updated_at = now();

  -- THE FLOOR IS A WARNING (Tyler 2026-10-18; 2026-10-25-hunt-floor-warning.sql): admitted under
  -- band[0] within the margin, the answer says so and the picker warns.
  return jsonb_build_object('ok', true, 'session_id', v_id, 'session', public.hr_hunt_view(v_id),
                            'version', (select version from public.player_state where user_id = v_uid and slot = p_slot),
                            'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt));
end $fn$;

-- the three keep their grants as the files they come from set them (internal: no client role calls them)
revoke execute on function public.hr_training_quote(uuid, int, text, text) from public, anon, authenticated, service_role;
revoke execute on function public.hr_hunt_enter_check(uuid, int, text, jsonb, int, int, boolean) from public;
revoke execute on function public.hr_hunt_enter_check(uuid, int, text, jsonb, int, int, boolean) from anon, authenticated, service_role, hr_engine, hr_tick;
revoke execute on function public.hr_hunt_enter_for(uuid, int, text, jsonb, int, int) from public, anon, authenticated, service_role, hr_engine, hr_tick;

-- ── §2 THE NOTE: A JOB THAT FINISHED BY ITSELF, WHOSE HERO HAD A SKILL SET ───
create or replace function public.hr_job_then_note()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_skill text;
begin
  -- JOB-THEN (1687-job-then-train.sql): only the first settle, and only a job the player did not stop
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
  ('job_then', 'hr_job_then_section', '1687-job-then-train.sql: the skill this hero trains when a town job finishes by itself, and what came of the last one')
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
    update public.trade_job_then set state = 'waited', done = v_done, at = now() where job_id = p_job and user_id = v_t.user_id;
  else
    update public.trade_job_then set state = 'started', done = v_done, at = now() where job_id = p_job and user_id = v_t.user_id;
  end if;
  -- THE OUTCOME, journalled (no gold: the fee is hr_training_start's own row).
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (v_t.user_id, v_t.slot, 'hunt', 'job_then',
            v_done || jsonb_build_object('reason', 'job_then', 'job', p_job, 'skill', v_t.skill,
                                         'state', case when v_why is null then 'started' else 'waited' end));
  return v_done || jsonb_build_object('state', case when v_why is null then 'started' else 'waited' end);
end $fn$;

-- p_user (null: every account, the cron) keeps a probe to its own account (the §5 self-check), as hr_trade_jobs_sweep does. The 30-day
-- prune is its own function, run by the cron beside the sweep, so no self-check reaches it.
drop function if exists public.hr_job_then_sweep(int);
create or replace function public.hr_job_then_prune()
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_n int;
begin
  delete from public.trade_job_then where state <> 'pending' and at < now() - interval '30 days';
  get diagnostics v_n = row_count;
  return v_n;
end $fn$;
create or replace function public.hr_job_then_sweep(p_limit int default 50, p_user uuid default null)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_id uuid; v_n int := 0;
begin
  for v_id in select t.job_id from public.trade_job_then t where t.state = 'pending' and (p_user is null or t.user_id = p_user)
               order by t.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if public.hr_job_then_start(v_id) is not null then v_n := v_n + 1; end if;
    exception when others then
      -- one hero's start can never stop the others': the row stays pending and the next minute tries again
      raise warning 'hr_job_then_sweep: % for job %', sqlerrm, v_id;
    end;
  end loop;
  return v_n;
end $fn$;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'job-then-train §4: pg_cron absent here; hr-job-then is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-job-then', '* * * * *', 'select public.hr_job_then_sweep(50), public.hr_job_then_prune()');
end $mig$;

-- ── GRANTS AND THE CLIENT BASELINE ───────────────────────────────────────────
revoke execute on function public.hr_job_then_set(int, text, uuid) from public;
revoke execute on function public.hr_job_then_set(int, text, uuid) from anon, service_role;
grant  execute on function public.hr_job_then_set(int, text, uuid) to authenticated;
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_job_then_note()', 'public.hr_job_then_section(uuid,integer)',
                               'public.hr_job_then_start(uuid)', 'public.hr_job_then_sweep(integer,uuid)', 'public.hr_job_then_prune()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_job_then_set', 'p_slot integer, p_skill text, p_idem uuid', 'authenticated',
   'added 1687-job-then-train.sql (2026-12-21): stores the combat skill the caller''s own hero trains when a town job finishes by itself (a skill some training ground trains, or none); moves no value; the paid start is hr_training_start at the server''s price, later, once a job; pre-EA Security list')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- Fails on the pre-images: (b) no verb stores a skill; (c) a finished job opens no training; (d) a yard session stops buying at 12 hours
-- (max_hours 12) or its hours_limit cannot pass 24 (the old CHECK); (e) a stopped job trains; (f) a hero in a party is refused (in_party) or
-- its training opens on the party's instance.
do $chk$
declare
  c_u   constant uuid := '000000c0-0000-4000-a000-00000000a471';
  c_v   constant uuid := '000000c0-0000-4000-a000-00000000a472';
  k     constant text := '000000c0-0000-4000-b000-0000a471';
  v jsonb; v_s text; v_role text; v_i int := 0; v_fee bigint; v_jfee bigint; v_try bigint; v_job uuid; v_sid uuid; v_g0 bigint; v_skill text;
  v_t record; v_h int; v_pid uuid; v_ground text;
begin
  -- (a) THE SHAPE
  if has_function_privilege('anon', 'public.hr_job_then_set(integer,text,uuid)', 'execute')
     or has_function_privilege('service_role', 'public.hr_job_then_set(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_job_then_set(integer,text,uuid)', 'execute') then
    raise exception 'job-then-train §5(a): the grants on hr_job_then_set are wrong'; end if;
  foreach v_s in array array['public.hr_job_then_note()', 'public.hr_job_then_section(uuid,integer)',
                             'public.hr_job_then_start(uuid)', 'public.hr_job_then_sweep(integer,uuid)', 'public.hr_job_then_prune()'] loop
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
    for v_h in 1..3 loop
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
        update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
        continue;
      end if;
      if v_h = 3 then
        -- (f) A HERO IN A PARTY: a second account's hero seated beside it, the party on a ground and in town
        perform set_config('request.jwt.claim.sub', c_v::text, true);
        perform set_config('request.jwt.claims', jsonb_build_object('sub', c_v, 'role', 'authenticated')::text, true);
        insert into auth.users (id) values (c_v) on conflict (id) do nothing;
        insert into public.hr_access_allowlist (user_id, note) values (c_v, 'job-then-train §5 probe') on conflict (user_id) do nothing;
        v := public.hr_create_character(0);
        if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-then-train §5(f)-harness: the second hero answered %', v; end if;
        perform set_config('request.jwt.claim.sub', c_u::text, true);
        perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
        select g.hunt_id into v_ground from public.hr_hunt_grounds g
         where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by g.hunt_id limit 1;
        v_pid := public.hr_party_open(c_u, 0);
        perform public.hr_party_seat_into(v_pid, c_v, 0);
        update public.hunt_parties set hunt_id = v_ground where id = v_pid;
      end if;
      update public.trade_jobs set started_at = started_at - 3 * v_try * interval '1 millisecond' - interval '1 minute',
                                   ends_at = ends_at - 3 * v_try * interval '1 millisecond' - interval '1 minute' where id = v_job;
      v := public.hr_trade_jobs_sweep(50, c_u);
      if (select end_reason from public.trade_jobs where id = v_job) is distinct from 'done' then
        raise exception 'job-then-train §5(c)-harness: the sweep answered % and the job ended %', v, (select end_reason from public.trade_jobs where id = v_job); end if;
      if (select state from public.trade_job_then where job_id = v_job) is distinct from 'pending' then
        raise exception 'job-then-train §5(c): the finished job was not noted (%)', (select row_to_json(t) from public.trade_job_then t where job_id = v_job); end if;
      v_g0 := public.hr_purse_of(c_u);
      if public.hr_job_then_sweep(50, c_u) < 1 then raise exception 'job-then-train §5(c): the sweep started nothing'; end if;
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
      if public.hr_job_then_sweep(50, c_u) <> 0 or public.hr_job_then_start(v_job) is not null or public.hr_purse_of(c_u) <> v_g0 - v_fee then
        raise exception 'job-then-train §5(c): a second sweep or start ran again'; end if;
      if (public.hr_job_then_section(c_u, 0))->'last'->>'state' is distinct from 'started' then
        raise exception 'job-then-train §5(c): the section says %', public.hr_job_then_section(c_u, 0); end if;

      if v_h = 3 then
        -- (f) ...trains on its OWN instance: the party stays open, on its ground, with no session of its own; its Start finds this seat busy
        if (select instance_id from public.hunt_sessions where id = v_sid) is not distinct from v_pid or public.hr_hunt_party_of(c_u, 0) is distinct from v_pid
           or (select hunt_id from public.hunt_parties where id = v_pid) is distinct from v_ground
           or exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid) then
          raise exception 'job-then-train §5(f): the party hero''s training opened on % (party %, ground %)',
            (select instance_id from public.hunt_sessions where id = v_sid), public.hr_hunt_party_of(c_u, 0), (select hunt_id from public.hunt_parties where id = v_pid); end if;
        v := public.hr_party_seat_ready(v_pid, c_u, 0, v_ground, c_u, now());
        if v->>'error' is distinct from 'hunt_open' or v->>'session' is distinct from v_sid::text then
          raise exception 'job-then-train §5(f): the party''s Start reads the training seat as %', v; end if;
        -- every other door still enters a member on its party's ground only
        if (public.hr_hunt_enter_check(c_v, 0, (select hunt_id from public.hr_training_grounds order by hunt_id limit 1), '[]'::jsonb, public.hr_hunt_active_set(c_v, 0), null))->>'error'
           is distinct from 'party_hunt_mismatch' then
          raise exception 'job-then-train §5(f): a member outside the door reads %', public.hr_hunt_enter_check(c_v, 0, (select hunt_id from public.hr_training_grounds order by hunt_id limit 1), '[]'::jsonb, public.hr_hunt_active_set(c_v, 0), null); end if;
        -- ...and once it stops, the party's Start takes it hunting with no hour limit from the yard's paid hours (safety review, 2026-12-23)
        perform public.hr_hunt_close(v_sid, 'left', now(), true);
        update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
        v := public.hr_hunt_party_start(0, v_ground, gen_random_uuid());
        raise notice 'job-then-train §5(f) party start: %', v;
        if coalesce(v->>'ok', '') = 'true' then
          if exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null and h.hours_limit is not null) then
            raise exception 'job-then-train §5(f): after training the party hunts with hours_limit %',
              (select array_agg(h.hours_limit) from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null); end if;
          update public.hunt_sessions set ended_at = now(), end_reason = 'left' where instance_id = v_pid and user_id = any (array[c_u, c_v]) and ended_at is null;
        elsif (select hours_limit from public.hunt_sessions where id = v_sid) is not null then
          raise exception 'job-then-train §5(f): the closed training session hands on hours_limit %', (select hours_limit from public.hunt_sessions where id = v_sid); end if;
        exit;
      end if;

      -- (d) NO LAST HOUR: the yard buys hour 31 as it bought hour 2, and its hours_limit passes 24
      update public.hunt_sessions set hours_limit = 30 where id = v_sid;
      v_g0 := public.hr_purse_of(c_u);
      v := public.hr_training_hour(c_u, 0, v_sid, (select hunt_from + interval '30 hours' from public.hunt_sessions where id = v_sid), 0, 0, '{}'::jsonb);
      if v->'training'->>'paid' is distinct from 'true' or (select hours_limit from public.hunt_sessions where id = v_sid) <> 31
         or public.hr_purse_of(c_u) >= v_g0 then
        raise exception 'job-then-train §5(d): the yard''s 31st hour answered % (hours_limit %)', v, (select hours_limit from public.hunt_sessions where id = v_sid); end if;

      -- leave the yard for the stopped job's round: the closed session hands on no hunt length past the catalogue's (§1a)
      perform public.hr_hunt_close(v_sid, 'left', now(), true);
      if (select hours_limit from public.hunt_sessions where id = v_sid) is not null then
        raise exception 'job-then-train §5(d): the closed yard session keeps hours_limit %', (select hours_limit from public.hunt_sessions where id = v_sid); end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    end loop;
    raise exception using errcode = 'HRJ71', message = 'job-then-train §5 complete - rolling back';
  exception when sqlstate 'HRJ71' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id in (c_u, c_v)) or exists (select 1 from public.player_state where user_id in (c_u, c_v))
     or exists (select 1 from public.trade_job_then where user_id = c_u) then
    raise exception 'job-then-train §5: LEAKED a probe row'; end if;
  raise notice 'job-then-train: a hero''s skill is stored; a job that finishes by itself opens its training once at the server''s price; a stopped one does not; a hero in a party trains on its own instance and holds its party''s Start; the yard has no last hour; all green';
end $chk$;
