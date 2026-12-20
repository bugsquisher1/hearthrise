-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1360-job-landing.sql — A RUNNING TOWN JOB PUTS EACH FINISHED TRY IN STORAGE WHILE ITS PLAYER IS ONLINE
--   (lane/job-landing, 2026-12-19; Tyler the same day: "Kind of sucks i have to stop doing a task in order for it to land in my storage ...
--   Isn't there a better way if i'm actively online?").
--
-- STATUS: supabase/migration-notes/1360-job-landing.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its CLAUDE.md §4 self-check (§4 below).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): docs/design/redesign/13-security-list.md S-130 (a new client verb that credits goods and XP).
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- A job's goods and XP landed only when it ended or was stopped: hours. Now the open page asks each time one more try is done on the
--   server's clock (a try is 2 to 9 minutes for most jobs), and the server lands the tries finished since the last landing. The job runs on
--   untouched: its end, its seed, its fee, its inputs and the work day are the settle's, as before. With the browser closed nothing asks,
--   and the sweep lands everything at the end; a page opened midway lands the tries so far in one go.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_trade_job_land(p_slot) -> { ok, landed: { job, face, tries, made, xp } | null, envelope }
--   null: no try has finished since the last landing, or the hero holds no job (the sweep got there first). The envelope is always the
--   hero's fresh one. Refusals: not_signed_in, not_open, bad_slot, rate_limited, no_character.
-- The section trade_jobs.job gains landed: { tries, made }, the job's running totals (goods, not sets).
-- trade_jobs.landed (new): { attempts, plain, fine, master, returned, xp, ms }, the running totals in SETS, {} before the first landing.
--
-- ── WHY NOTHING IS PAID TWICE, AND NOTHING IS LOST ───────────────────────────
-- One seed, one sequence (1073): the roll of a job at an earlier instant is the first part of its roll at the end. A landing credits
--   roll(now) less trade_jobs.landed and writes the new totals in the same transaction, under the hero's lock and the job's row lock. The
--   settle (hr_trade_job_close, restated) credits roll(end) less trade_jobs.landed. So any run of landings plus the settle is the settle alone.
-- A catalogue retuned under a running job could make the later roll smaller: both clamp at what already landed, never a negative credit,
--   never a refund of a try that landed.
-- NO KEY, ON PURPOSE: a lost answer asked again finds nothing new and lands nothing (tests/lost-answers.mjs).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- One verb, the hero's slot and nothing else; every number is the server's clock, seed and catalogue. It pays earlier what the settle would
--   pay anyway. Stop was always open at any instant, so seeing a part of the sequence early tells a player nothing Stop did not. The room in
--   Storage was decided at the start (1129). The seed stays on the server.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- An online hero at a job: about 15 calls an hour, each one hero lock, 4 row writes and 2 ledger rows. 1,000 online heroes at jobs:
--   4 calls a second. Nothing for a closed browser. One jsonb column, about 90 bytes a job row.
--
-- EDGE: none. CLIENT: src/session/town-poll.js landDoneTries asks; src/shell/windows/work-jobs.js says how many are in Storage. Both stay
--   quiet on a server without this file (the section has no `landed`).
-- REVERSIBLE: drop hr_trade_job_land; with no job open whose `landed` is not {}, restate the two bodies from §0's pins and drop the column.
-- WIPE: nothing new (the column goes with trade_jobs).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare r record; v_md5 text;
begin
  for r in select * from (values
      ('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', '9a2d294a33a1142b58b26149a1587790', '2171eb969515ac2fc3eb23ffbdcbdb5e'),
      ('public.hr_trade_jobs_view(uuid,integer)', 'b0683ab0666b2f03c87761300b0e7e3c', '062ad582cae614333ea1a6678887dcbe')) x(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null or v_md5 not in (r.pre, r.post) then
      raise exception 'PIN: % prosrc md5 is %, neither its image nor this file''s own: another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

alter table public.trade_jobs add column if not exists landed jsonb not null default '{}'::jsonb;

-- ── §1 THE LANDING ───────────────────────────────────────────────────────────
create or replace function public.hr_trade_job_land(p_slot integer)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
declare
  c_verb constant text := 'trade_job_land';
  v_uid uuid := auth.uid(); j public.trade_jobs%rowtype; v_stop timestamptz; v_full jsonb; v_end timestamptz; v_ms bigint; v_roll jsonb; v_b jsonb;
  v_had jsonb; v_d jsonb := '{}'::jsonb; v_sum jsonb := '{}'::jsonb; v_k text; v_was bigint; v_now bigint; v_made bigint; v_n bigint;
  v_retd jsonb := '{}'::jsonb; l record; v_kind text; v_intent text; v_landed jsonb;
begin
  -- JOB-LANDING (1360-job-landing.sql): THE TRIES A RUNNING JOB HAS FINISHED GO TO STORAGE NOW, the job left running. The contract is this
  -- file's header. No key: a second call finds nothing new. The caller names a hero and nothing else.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trade_jobs') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into j from public.trade_jobs where user_id = v_uid and slot = p_slot and settled_at is null for update;
  if not found then
    -- the sweep collected it first: nothing to land, and the envelope says so
    return jsonb_build_object('ok', true, 'landed', null, 'envelope', public.hr_state_of(v_uid, p_slot)); end if;
  v_had := j.landed;
  v_stop := public.hr_trade_work_stop(v_uid, p_slot, j.started_at);
  v_full := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, 1000, j.count, 1000000000000);
  if v_full is null or v_stop is null then raise exception using errcode = 'HRJ02', message = 'trade job: the catalogue refuses job ' || j.id; end if;
  -- the job's own clock, as the settle reads it: never past its end (its count, or the day's work)
  v_end := greatest(j.started_at, least(now(), j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond'), v_stop));
  v_ms := floor(extract(epoch from (v_end - j.started_at)) * 1000)::bigint;
  v_b := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, 1000, j.count, v_ms);
  if (v_b->>'attempts')::bigint <= coalesce((v_had->>'attempts')::bigint, 0) then
    return jsonb_build_object('ok', true, 'landed', null, 'envelope', public.hr_state_of(v_uid, p_slot)); end if;
  -- THE SAME DICE: the settle's roll at this instant is the first part of the settle's roll at the end (one seed, one sequence)
  v_roll := public.hr_trade_roll(j.kind, j.rung, j.level, false, 0, 1000, j.count, v_ms, j.seed);
  if v_roll is null or (v_roll->>'attempts')::bigint <> (v_b->>'attempts')::bigint or (v_roll->>'xp')::bigint <> (v_b->>'xp')::bigint
     or (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint > (v_b->>'units_max')::bigint
     or (v_roll->>'returned')::bigint > (v_b->>'returned_max')::bigint then
    raise exception using errcode = 'HRJ03', message = 'trade job: the roll ' || coalesce(v_roll::text, 'null') || ' passes the bound ' || coalesce(v_b::text, 'null'); end if;
  -- WHAT IS NEW SINCE THE LAST LANDING, never under nothing; the row keeps the running totals
  foreach v_k in array array['attempts', 'plain', 'fine', 'master', 'returned', 'xp'] loop
    v_was := coalesce((v_had->>v_k)::bigint, 0);
    v_now := greatest(v_was, (v_roll->>v_k)::bigint);
    v_d := v_d || jsonb_build_object(v_k, v_now - v_was);
    v_sum := v_sum || jsonb_build_object(v_k, v_now);
  end loop;
  v_sum := v_sum || jsonb_build_object('ms', greatest(v_ms, coalesce((v_had->>'ms')::bigint, 0)));
  v_made := (v_d->>'plain')::bigint + (v_d->>'fine')::bigint + (v_d->>'master')::bigint;
  /* THE ACCOUNT DEPOT, after the hero (the house's order), before any Storage row */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_n := (v_d->>'plain')::bigint * j.out;
  if v_n > 0 then
    insert into public.account_bank as b (user_id, item_id, qty) values (v_uid, j.face, v_n)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  for l in select * from (values (1, 'fine'), (2, 'master')) x(quality, name) loop
    v_n := (v_d->>l.name)::bigint * j.out;
    if v_n > 0 then
      insert into public.company_stock as s (user_id, item_id, quality, qty) values (v_uid, j.face, l.quality, v_n)
        on conflict (user_id, item_id, quality) do update set qty = s.qty + excluded.qty, updated_at = now();
    end if;
  end loop;
  -- the sets a yield over 1000 handed back
  if (v_d->>'returned')::bigint > 0 then
    for l in select key as item, value::bigint as per from jsonb_each_text(j.inputs) order by key loop
      v_n := l.per * (v_d->>'returned')::bigint;
      v_retd := v_retd || jsonb_build_object(l.item, v_n);
      insert into public.account_bank as b (user_id, item_id, qty) values (v_uid, l.item, v_n)
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    end loop;
  end if;
  if (v_d->>'xp')::bigint > 0 then
    insert into public.company_trade_xp as x (user_id, trade_id, xp) values (v_uid, j.trade, (v_d->>'xp')::bigint)
      on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp, updated_at = now();
  end if;
  update public.trade_jobs set landed = v_sum where id = j.id;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  -- the journal: the settle's own rows, for this part of the job
  v_kind := case when (select stage from public.hr_trade_kinds where kind = j.kind) = 'gather' then 'gather' else 'craft' end;
  v_intent := 'trade_job:' || j.recipe;
  if v_made > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
    values (v_uid, p_slot, v_kind, v_intent, j.face, v_made * j.out, 0, v_made * j.out,
            jsonb_build_object('reason', 'trade_out', 'recipe', j.recipe, 'job', j.id, 'band', j.band, 'plain', (v_d->>'plain')::bigint * j.out,
                               'fine', (v_d->>'fine')::bigint * j.out, 'master', (v_d->>'master')::bigint * j.out, 'sets', v_made, 'out', j.out, 'landing', true));
  end if;
  if v_retd <> '{}'::jsonb then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (v_uid, p_slot, v_kind, v_intent, (select sum(value::bigint) from jsonb_each_text(v_retd)), 0,
            jsonb_build_object('reason', 'trade_return', 'recipe', j.recipe, 'job', j.id, 'sets', (v_d->>'returned')::bigint, 'items', v_retd, 'landing', true));
  end if;
  if (v_d->>'xp')::bigint > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
    values (v_uid, p_slot, v_kind, v_intent, 0,
            jsonb_build_object('reason', 'trade_xp', 'recipe', j.recipe, 'job', j.id, 'trade', j.trade, 'xp', (v_d->>'xp')::bigint, 'level', j.level,
                               'worked_ms', (v_sum->>'ms')::bigint - coalesce((v_had->>'ms')::bigint, 0), 'landing', true));
  end if;
  v_landed := jsonb_build_object('job', j.id, 'face', j.face, 'tries', (v_d->>'attempts')::bigint, 'made', v_made * j.out, 'xp', (v_d->>'xp')::bigint);
  return jsonb_build_object('ok', true, 'landed', v_landed, 'envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
revoke all on function public.hr_trade_job_land(integer) from public, anon, service_role;
grant execute on function public.hr_trade_job_land(integer) to authenticated;
do $mig$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_trade_job_land(integer) from hr_engine; end if;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_trade_job_land', 'p_slot integer', 'authenticated',
   'added 1360-job-landing.sql (lane/job-landing): MONEY - the caller''s own hero''s running job puts its finished tries in Storage; a slot and nothing else, the server''s clock and seed; a second call lands nothing')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §2 THE SETTLE, RESTATED WHOLE (1192-job-took-from.sql's image, less what already landed) ──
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
  v_had jsonb; v_new bigint; v_xp bigint; v_k text;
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
  -- JOB-LANDING (1360-job-landing.sql): what this job already put in Storage (hr_trade_job_land); its end is never before that instant
  v_had := j.landed;
  v_end := greatest(v_end, j.started_at + coalesce((v_had->>'ms')::bigint, 0) * interval '1 millisecond');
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
  /* JOB-LANDING: the job's totals are never under what it already landed, and only the difference is credited and journalled below */
  foreach v_k in array array['attempts', 'plain', 'fine', 'master', 'returned', 'xp'] loop
    v_roll := v_roll || jsonb_build_object(v_k, greatest((v_roll->>v_k)::bigint, coalesce((v_had->>v_k)::bigint, 0)));
  end loop;
  v_made := (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint;
  v_new := v_made - coalesce((v_had->>'plain')::bigint, 0) - coalesce((v_had->>'fine')::bigint, 0) - coalesce((v_had->>'master')::bigint, 0);
  v_ret := (v_roll->>'returned')::bigint - coalesce((v_had->>'returned')::bigint, 0);
  v_xp := (v_roll->>'xp')::bigint - coalesce((v_had->>'xp')::bigint, 0);
  v_unused := j.count - (v_roll->>'attempts')::bigint;
  /* A SET'S GOODS (MEAL-SET-KIT), AS THE START FROZE THEM (TERMS-AT-START, 1129-terms-at-start.sql; Security B-1): the job's own `out`,
     written when its inputs and fee were taken (hr_trade_job_terms), never the catalogue at the settle */
  v_out := j.out;
  /* THE ACCOUNT DEPOT, after the hero (the house's order), before any Storage row */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));
  -- the goods: Plain to Storage, Fine and Master to the company's stock, each made set its `out` goods
  v_n := ((v_roll->>'plain')::bigint - coalesce((v_had->>'plain')::bigint, 0)) * v_out;
  if v_n > 0 then
    insert into public.account_bank as b (user_id, item_id, qty) values (p_user, j.face, v_n)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  foreach v_q in array array[1, 2] loop
    v_k := case v_q when 1 then 'fine' else 'master' end;
    v_n := ((v_roll->>v_k)::bigint - coalesce((v_had->>v_k)::bigint, 0)) * v_out;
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
    -- JOB-TOOK-FROM (1192-job-took-from.sql): the result's `back` is this credit, item by item, with what the job's landings handed back
    if v_n + l.per * coalesce((v_had->>'returned')::bigint, 0) > 0 then
      v_back := v_back || jsonb_build_object(l.item, v_n + l.per * coalesce((v_had->>'returned')::bigint, 0)); end if;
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
  if v_xp > 0 then
    insert into public.company_trade_xp as x (user_id, trade_id, xp) values (p_user, j.trade, v_xp)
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
  if v_new > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
    values (p_user, p_slot, v_kind, v_intent, j.face, v_new * v_out, 0, v_new * v_out,
            jsonb_build_object('reason', 'trade_out', 'recipe', j.recipe, 'job', j.id, 'band', j.band,
                               'plain', ((v_roll->>'plain')::bigint - coalesce((v_had->>'plain')::bigint, 0)) * v_out,
                               'fine', ((v_roll->>'fine')::bigint - coalesce((v_had->>'fine')::bigint, 0)) * v_out,
                               'master', ((v_roll->>'master')::bigint - coalesce((v_had->>'master')::bigint, 0)) * v_out, 'sets', v_new, 'out', v_out));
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
  if v_xp > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
    values (p_user, p_slot, v_kind, v_intent, 0,
            jsonb_build_object('reason', 'trade_xp', 'recipe', j.recipe, 'job', j.id, 'trade', j.trade, 'xp', v_xp,
                               'level', j.level, 'worked_ms', greatest(0, v_ms - coalesce((v_had->>'ms')::bigint, 0))));
  end if;
  v_res := jsonb_build_object('job', j.id, 'recipe', j.recipe, 'end', v_reason, 'at', v_at, 'count', j.count,
             'attempts', (v_roll->>'attempts')::bigint, 'plain', (v_roll->>'plain')::bigint * v_out, 'fine', (v_roll->>'fine')::bigint * v_out,
             'master', (v_roll->>'master')::bigint * v_out, 'sets', v_made, 'out', v_out, 'returned', (v_roll->>'returned')::bigint, 'refunded', v_unused,
             'fee_refund', v_fee_back, 'xp', (v_roll->>'xp')::bigint, 'worked_ms', v_ms,
             /* JOB-TOOK-FROM (1192-job-took-from.sql): the start's take by place (the job's own `took`: the bag first, then Storage),
                and this settle's hand-back and where it put it (every returned or unattempted set goes to the account's Storage) */
             'took', j.took, 'back', jsonb_build_object('storage', v_back));
  update public.trade_jobs set settled_at = now(), end_reason = v_reason, result = v_res where id = j.id;
  return jsonb_build_object('ok', true) || v_res;
end $function$;
revoke all on function public.hr_trade_job_close(uuid, integer, timestamp with time zone, boolean) from public, anon, authenticated, service_role;

-- ── §3 THE SECTION, RESTATED WHOLE (1073-k1-job-slice.sql's image and `landed`) ──
create or replace function public.hr_trade_jobs_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_job jsonb; v_open public.trade_jobs%rowtype; v_end timestamptz; v_full jsonb;
begin
  -- K1 (1073-k1-job-slice.sql): THE SECTION `trade_jobs` (header §7): the trades' XP and the open job, in every envelope. No quote, no
  -- last result and no stock here (the read's, §4b): nothing in this body grows with the recipes (TJ-LEAN). The seed never leaves.
  if not public.hr_flag_on('trade_jobs') then return null; end if;
  select * into v_open from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null;
  if found then
    v_full := public.hr_trade_job_bound(v_open.kind, v_open.rung, v_open.level, false, 0, 1000, v_open.count, 1000000000000);
    v_end := greatest(v_open.started_at, least(v_open.started_at + (coalesce((v_full->>'spent_ms')::bigint, 0) * interval '1 millisecond'),
                                               coalesce(public.hr_trade_work_stop(p_user, p_slot, v_open.started_at), v_open.ends_at)));
    v_job := jsonb_build_object('id', v_open.id, 'recipe', v_open.recipe, 'name', (select name from public.hr_trade_recipes where recipe = v_open.recipe),
      'face', (select face from public.hr_trade_recipes where recipe = v_open.recipe), 'trade', v_open.trade, 'band', v_open.band,
      'count', v_open.count, 'fee', v_open.fee, 'level', v_open.level, 'started_at', v_open.started_at, 'ends_at', v_end,
      'attempt_ms', (public.hr_trade_job_bound(v_open.kind, v_open.rung, v_open.level, false, 0, 1000, 1, 1000000000000)->>'spent_ms')::bigint,
      'due', v_end <= now(),
      -- JOB-LANDING (1360-job-landing.sql): the tries whose goods are in Storage already, and those goods
      'landed', jsonb_build_object('tries', coalesce((v_open.landed->>'attempts')::bigint, 0),
        'made', (coalesce((v_open.landed->>'plain')::bigint, 0) + coalesce((v_open.landed->>'fine')::bigint, 0)
                 + coalesce((v_open.landed->>'master')::bigint, 0)) * v_open.out));
  end if;
  return jsonb_build_object(
    'trades', (select coalesce(jsonb_object_agg(t.trade, jsonb_build_object('xp', coalesce(x.xp, 0), 'level', public.hr_trade_level(coalesce(x.xp, 0)))), '{}'::jsonb)
                 from (select distinct trade from public.hr_trade_kinds where ships = 'v030') t
                 left join public.company_trade_xp x on x.user_id = p_user and x.trade_id = t.trade),
    'job', v_job);
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the images, the grants, hygiene
-- (b) ★ one hero runs two jobs on ONE seed: the first lands at three moments and is then stopped, the second is only stopped. Same goods, same
--     XP, same purse, same journal sums, same result; a landing asked twice lands nothing
do $chk$
declare
  c_u constant uuid := '00000000-0000-4000-a000-000000001360';
  r record; v jsonb; v_fee bigint; v_try bigint; v_s int; v_i int; v_bank jsonb[] := array[]::jsonb[]; v_res jsonb[] := array[]::jsonb[];
  v_got bigint; v_sum bigint;
begin
  for r in select * from (values
      ('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', '2171eb969515ac2fc3eb23ffbdcbdb5e'),
      ('public.hr_trade_jobs_view(uuid,integer)', '062ad582cae614333ea1a6678887dcbe'),
      ('public.hr_trade_job_land(integer)', 'a50793bfb63847782f68593d5573b38e')) x(sig, post) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure(r.sig)) is distinct from r.post then
      raise exception 'job-landing §4(a): % did not land on its image', r.sig; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_trade_job_land(integer)', 'execute') or has_function_privilege('service_role', 'public.hr_trade_job_land(integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_trade_job_land(integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'execute') then
    raise exception 'job-landing §4(a): a grant is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'job-landing §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-landing §4-harness: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    v_fee := public.hr_trade_job_fee('meal', 0, 12);
    v_try := (public.hr_trade_job_bound('meal', 1, 1, false, 0, 1000, 1, 1000000000000)->>'spent_ms')::bigint;
    for v_s in 1..2 loop
      update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
      delete from public.player_inventory where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp');
      delete from public.account_bank where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp');
      delete from public.company_trade_xp where user_id = c_u;
      delete from public.hr_rate_counters where user_id = c_u;
      insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
        on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
      insert into public.account_bank (user_id, item_id, qty) select c_u, 'shrimp', 12 * (inputs->>'shrimp')::bigint from public.hr_trade_recipes where recipe = 'meal_b0';
      v := public.hr_trade_job_start(0, 'meal_b0', 12, v_fee, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'job-landing §4(b)-harness: twelve Cook Shrimp sets answered %', v - 'envelope'; end if;
      update public.trade_jobs set seed = 1360 where user_id = c_u and settled_at is null;
      v_sum := 0;
      for v_i in 1..3 loop
        update public.trade_jobs set started_at = started_at - 3 * v_try * interval '1 millisecond' - interval '1 second',
                                     ends_at = ends_at - 3 * v_try * interval '1 millisecond' - interval '1 second' where user_id = c_u and settled_at is null;
        if v_s = 1 then
          v := public.hr_trade_job_land(0);
          if coalesce(v->>'ok', '') <> 'true' or (v->'landed'->>'tries')::bigint is distinct from 3 or jsonb_typeof(v->'envelope') is distinct from 'object' then
            raise exception 'job-landing §4(b): landing % answered %, want 3 tries', v_i, v - 'envelope'; end if;
          v_sum := v_sum + (v->'landed'->>'made')::bigint;
          v_got := coalesce((select qty from public.account_bank where user_id = c_u and item_id = 'cooked_shrimp'), 0);
          if v_got <> v_sum then raise exception 'job-landing §4(b): Storage holds % after landing %, the answers add to %', v_got, v_i, v_sum; end if;
          v := public.hr_trade_job_land(0);
          if coalesce(v->>'ok', '') <> 'true' or v->'landed' is distinct from 'null'::jsonb then raise exception 'job-landing §4(b): a landing asked twice answered %', v - 'envelope'; end if;
          if (public.hr_trade_jobs_view(c_u, 0)->'job'->'landed'->>'tries')::bigint is distinct from 3 * v_i then raise exception 'job-landing §4(b): the section misses the landing'; end if;
        end if;
      end loop;
      -- stopped with ten tries done: the settle pays the last one and hands two back
      update public.trade_jobs set started_at = started_at - v_try * interval '1 millisecond' where user_id = c_u and settled_at is null;
      v := public.hr_trade_job_end(0, true, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' or (v->>'attempts')::bigint <> 10 then raise exception 'job-landing §4(b)-harness: the stop answered %', v - 'envelope'; end if;
      v_res := v_res || (v - 'envelope' - 'job' - 'at');
      v_bank := v_bank || jsonb_build_object(
        'bank', (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp')),
        'xp', (select xp from public.company_trade_xp where user_id = c_u and trade_id = 'cooking'), 'gold', (select gold from public.account_wallet where user_id = c_u),
        'journal', (select jsonb_object_agg(q.reason, q.n) from (select meta->>'reason' as reason, sum(coalesce(qty, (meta->>'xp')::bigint)) as n from public.player_ledger
                     where user_id = c_u and meta->>'job' = v->>'job' group by 1) q));
    end loop;
    if v_bank[1] is distinct from v_bank[2] or v_res[1] is distinct from v_res[2] then
      raise exception 'job-landing §4(b): landed as it went % %, settled once % %', v_bank[1], v_res[1], v_bank[2], v_res[2]; end if;
    if coalesce((v_bank[1]->'bank'->>'cooked_shrimp')::bigint, 0) < 1 then raise exception 'job-landing §4(b)-harness: the jobs made nothing'; end if;
    raise exception using errcode = 'HR360', message = 'job-landing §4 complete - rolling back';
  exception when sqlstate 'HR360' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.trade_jobs where user_id = c_u) then
    raise exception 'job-landing §4: a probe row outlived the check'; end if;
  raise notice 'job-landing: a running job lands its finished tries, and landings plus the settle pay what the settle alone does; all green';
end $chk$;
