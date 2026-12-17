-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1275-hunt-engine-fault.sql — A HUNT WHOSE ENGINE FAILS IS RESTARTED, THEN ENDED FROM ITS LAST SAVE, NEVER
--   FROZEN (lane/hunt-recovery, systems-engineer, 2026-12-17; engine audit 2026-12-17 findings 1 and 2).
--
-- STATUS: supabase/migration-notes/1275-hunt-engine-fault.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (1274 the last).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: hr-accrue redeploys with this file (hunt-settle.js faultOf / reportFault, tick.js `faulted`). Either order is safe: an
--   old edge never calls §2 (hunts freeze as before), and a new edge against a chain without this file gets
--   `undefined_function` (42883) from its report, which it swallows: nothing counted, nothing ended (held).
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- A hunt settles only by a commit (hr_hunt_apply_instance). When the engine THROWS (accrue-hunt.js; "a party hunt froze 8 h on
--   a tally throw", 2026-12-08) or refuses its window before a commit (world_too_large past the degrade ladder), nothing reaches
--   the database: tick.js caught the throw into its answer, and hr_hunt_settle_refused (the six-refusal fuse) is called only by
--   the commit. Leave, change of ground and the Game Master's stop are all PENDING (hr_hunt_leave_pending: they land at a
--   settle), so they waited for a settle that could not land: up to four heroes locked until a code deploy (24 h on 12-08).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hunt_instance_faults (NEW, server-only: RLS on, no policy, every role revoked). One row an instance that failed: its
--    streak (n, first_at, counted_at), the committed point it is anchored on (anchor_to = settled_to, anchor_swing =
--    world_swing), its stage (0 counting, 1 world restarted), the last code, the held reports and seen_at.
-- §2 hr_hunt_engine_fault(p_instance, p_settled_to_ms, p_world_swing, p_code, p_door) -> jsonb   NEW, hr_engine only.
--    The edge (hunt-settle.js reportFault) calls it after a settle that RAN and could not commit: the engine threw on every
--    window the ladder and the budget allowed, the commit failed with a non-transient database error, or the engine refused
--    its window (world_too_large) past the whole ladder. p_settled_to_ms / p_world_swing are what the failed read saw;
--    p_door 'tick' (browser closed) or 'settle' (viewed). Answers { ok, counted, held, n, stage, action, left, why }:
--      why 'moved'      the instance committed since that read: not counted (someone else's settle landed).
--      held             THE HOLD (below): recorded, not counted, nothing ended.
--      why 'too_soon'   one count per c_gap (25 s) per instance, whichever door asks.
--      counted          n + 1. The streak is anchored on the instance's committed point: ANY commit moves settled_to (or the
--                       swing), so the next report starts a new streak at 1. Only reports with no commit between them add up.
--      action 'restart' THE FUSE BLEW the first time (n >= 20 AND 15 min since the streak's first count): the world restarts
--                       from the instance's last saved state (world = null at the unmoved settled_to and world_swing, the
--                       heroes as last committed: the engine starts a fresh world there), and the streak starts again at
--                       stage 1.
--      action 'ended'   THE FUSE BLEW AGAIN (another 20 and 15 min with no commit), or blew with no world to restart: the hunt
--                       ends from its last commit through hr_hunt_forfeit (every seat; `server`, or `left` where a Leave pends;
--                       forfeit = true, so the summary reads "Stopped by the server · Last minutes not counted"). Every
--                       committed gain stays; nothing past settled_to is written or invented.
--      left             once the fuse has blown (stage 1, or at the blow itself), every seat with a Leave, a GM stop or a
--                       change of ground pending ends at once (`left`, from the last commit): the first safe point.
--    THE HOLD (2026-12-11-hunt-deploy-no-forfeit.sql's rule, a refusal the SERVER caused is held): when at least c_wide_n (3)
--    instances, this one included, are failing at once (reported in the last 5 min, no commit since) and they are at least
--    10 % of the open hunts, OR at least 3 of them share a ground or a failure code (one defect on one ground, monster or item,
--    whatever its share of a busy game: Security S-121 change 1), the report is recorded (hr_rejections, intent hunt_settle, engine_fault_held) and NOT counted:
--    a bad deploy makes many hunts fail together and must not end everybody's hunt. The hunts keep their owed time, frozen as
--    before this file, until the fix lands; but nobody is locked in: once a held instance has failed for 15 min (and 20 reports)
--    a pending Leave, GM stop or change of ground lands from the last commit, as after a blown fuse. A database error of class 42 (a function or column the edge expects and the chain
--    lacks: deploy skew) and the transient classes (timeouts, lock waits, serialization, connections) never reach §2 at all
--    (hunt-settle.js faultOf). The edge's catalogue answers (no_ground, no_role) come before any engine run and are not
--    reported either: no_role is reachable through a hero's own gear, and a ground the edge lacks is a deploy gap.
-- §3 hr_assert_grant_hygiene: link 28 of its derivation (tools/derive-grant-hygiene.mjs), hr_hunt_engine_fault on the engine's
--    allowlist with its claim.
--
-- ── WHY A PLAYER CANNOT USE THE FUSE TO DODGE A DEATH OR RE-ROLL A FIGHT ───────────────────────────────────────────────────
-- (1) A player cannot cause a report. §2 is hr_engine's only; the edge calls it only after its OWN engine run or commit failed
--     on server-held inputs: the instance, its world and every member's state are read in the settle's one statement, and every
--     lever a player has (settings, bar, gear, carry, talents) is a validated server row, changed only by a verb that settles
--     the hunt first. A throw is a server defect. A stale report (the instance committed since the read) is not counted, so a
--     player's own settle racing the tick cannot add one.
-- (2) A player cannot speed it up. One count per 25 s per instance whichever door asks (the 16 s viewed poll, the tick's 30 s
--     lease): 20 counts and 15 minutes with NO commit at all, and any commit (both doors' own settles keep trying) starts over.
-- (3) A dodge needs the failure to come with a death the browser foresaw. The lever horizon still holds: a Leave or a setting
--     pressed after the seeds were shown lands at or after the last shown seed (hr_hunt_close_at, 1005-lever-horizon.sql), so a
--     settle that reaches the death commits it first. A throw now HALVES the window like a refusal (hunt-settle.js, the
--     degrade ladder, budget allowing): the part of the window before the fault commits, a foreseen death among it, and only a
--     fault in the window's first eighth leaves the instance unmoved.
-- (4) What the fuse takes is what the failure already took. The restart re-runs the unsaved window from the saved heroes on a
--     fresh world with the same swing counter (no seed is replayed for a chosen outcome, and the drop stream never reaches the
--     browser); the end keeps only what was committed. A frozen hunt gains nothing, so neither step pays a player for anything.
--     The one thing the fuse adds is an exit: a player who KNEW a way to make the engine throw on a lever, and pulled it inside
--     the last eighth of a window before a foreseen death, would trade the hunt (ended after 30 min frozen) for that death. That
--     needs an engine defect reachable from a validated setting; without the fuse the same defect freezes the hunt for good.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- §2 takes the instance row FOR UPDATE first (the settle's own first lock), then its fault row, then (ending seats) each
--   seat's hero lock through hr_hunt_forfeit_seat (the settle's order). A report never interleaves with a commit of the same
--   instance, two reports serialize, and the stale check reads the committed point under the lock. A commit that read the world
--   before a restart and lands after it overwrites world = null with its own: that commit landed, so the streak is over anyway.
--   The hold reads other instances' fault rows without locking them (a count, never a decision about them).
-- A second apply is byte-identical: create if not exists, create or replace, the grants restated, the self-check rolled back.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- One new hr_engine function. It moves no gold, item or XP: it writes the fault row, a rejection counter row, and at the fuse
--   either world = null or the existing forfeit path (a window_forfeit ledger row at gold 0, the close at settled_to). A forged
--   hr_engine caller could end a hunt early only after 20 reports 25 s apart with no commit for 15 min and then again (the
--   restart first), and only an hr_engine caller can call it. No client role reaches the function or the table.
--
-- ── REVERSIBILITY ────────────────────────────────────────────────────────────
-- Drop hr_hunt_engine_fault and hunt_instance_faults and re-derive the detector without link 28. The edge's report is then
--   answered 42883 (swallowed: held). No data to migrate back.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Nothing on a settle that lands. A failed settle: one statement (the report: the instance lock, two counts over open sessions
--   and recent faults, one row).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_hunt_forfeit(uuid,text,jsonb)') is null
     or to_regprocedure('public.hr_hunt_forfeit_seat(uuid,uuid,text,jsonb,integer)') is null
     or to_regprocedure('public.hr_record_rejection(uuid,integer,text,text,jsonb,bigint)') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hunt_sessions' and column_name = 'change_at') then
    raise exception '1275 PRECONDITION: hr_hunt_forfeit, hr_hunt_forfeit_seat, hr_record_rejection and hunt_sessions.change_at first';
  end if;
  -- THE DETECTOR'S PIN: §3 restates it as link 28 of its derivation, from 1271-market-pieces.sql's body (link 27), or this file's own
  -- (a second apply: its HUNT-ENGINE-FAULT marker). Anything else means another file moved it: re-derive and re-pin.
  if md5((select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_assert_grant_hygiene(boolean)'::regprocedure))
       is distinct from 'e499ef88506afc685f3933d072f2aa1a'
     and position('HUNT-ENGINE-FAULT (1275-hunt-engine-fault.sql)' in (select prosrc from pg_proc where oid = 'public.hr_assert_grant_hygiene(boolean)'::regprocedure)) = 0 then
    raise exception '1275 PIN: hr_assert_grant_hygiene is neither 1271-market-pieces.sql''s image (e499ef88) nor this file''s: another file moved it; re-derive and re-pin';
  end if;
end $mig$;

-- ── §1 THE FAULT STREAK ──────────────────────────────────────────────────────
create table if not exists public.hunt_instance_faults (
  instance_id  uuid primary key references public.hunt_instances (id) on delete cascade,
  n            int not null default 0 check (n >= 0),
  stage        smallint not null default 0 check (stage in (0, 1)),
  first_at     timestamptz,
  counted_at   timestamptz,
  failing_at   timestamptz not null default now(),
  seen_at      timestamptz not null default now(),
  anchor_to    timestamptz,
  anchor_swing bigint not null default 0,
  code         text not null default '' check (length(code) <= 48),
  held         int not null default 0 check (held >= 0)
);
alter table public.hunt_instance_faults enable row level security;
revoke all on public.hunt_instance_faults from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on public.hunt_instance_faults from %I', v_role); end if;
  end loop;
end $mig$;
comment on table public.hunt_instance_faults is
  '1275-hunt-engine-fault.sql: a hunt instance whose engine run or commit failed with no commit since (anchored on settled_to and '
  'world_swing). Written only by hr_hunt_engine_fault: 20 reports 25 s apart over 15 min restart the world, the same again ends '
  'the hunt from its last commit. Held, never counted, while many instances fail at once.';

-- ── §2 THE REPORT ────────────────────────────────────────────────────────────
create or replace function public.hr_hunt_engine_fault(p_instance uuid, p_settled_to_ms bigint, p_world_swing bigint, p_code text, p_door text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_need       constant int := 20;                          -- reports in a row with no commit between
  c_span       constant interval := interval '15 minutes';  -- and at least this long since the streak's first count
  c_gap        constant interval := interval '25 seconds';  -- one count a gap an instance, whichever door asks
  c_wide       constant interval := interval '5 minutes';   -- another instance reported this recently, no commit since, is failing
  c_wide_n     constant int := 3;                           -- THE HOLD: this many instances failing at once, this one included,
  c_wide_share constant numeric := 0.1;                     -- and at least this share of the open hunts
  v_role   text;
  v_i      public.hunt_instances%rowtype;
  v_f      public.hunt_instance_faults%rowtype;
  v_first  record;
  v_s      record;
  v_open   int;
  v_wide   int;
  v_alike  int;
  v_left   int := 0;
  v_detail jsonb;
  v_action text;
begin
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role') then
    raise exception 'hr_hunt_engine_fault: not callable by %', v_role using errcode = '42501';
  end if;
  if p_instance is null or p_settled_to_ms is null or p_world_swing is null or p_world_swing < 0
     or p_code is null or p_code !~ '^[a-z0-9_:]{1,48}$' or p_door is null or p_door not in ('tick', 'settle') then
    return jsonb_build_object('ok', false, 'error', 'bad_arguments');
  end if;

  -- (1) THE INSTANCE LOCK, the settle's own first lock.
  select * into v_i from public.hunt_instances where id = p_instance for update;
  if not found then return jsonb_build_object('ok', true, 'counted', false, 'why', 'no_instance'); end if;
  select h.user_id, h.slot into v_first from public.hunt_sessions h
   where h.instance_id = p_instance and h.ended_at is null order by h.user_id, h.slot limit 1;
  if not found then return jsonb_build_object('ok', true, 'counted', false, 'why', 'no_hunt'); end if;
  -- (2) A STALE REPORT: the instance committed since the read that failed. Not this instance's failure to count.
  if ceil(extract(epoch from v_i.settled_to) * 1000)::bigint is distinct from p_settled_to_ms or v_i.world_swing <> p_world_swing then
    return jsonb_build_object('ok', true, 'counted', false, 'why', 'moved');
  end if;

  -- (3) THE STREAK, anchored on the committed point: a commit since the last report starts it over.
  select * into v_f from public.hunt_instance_faults where instance_id = p_instance for update;
  if not found or v_f.anchor_to is distinct from v_i.settled_to or v_f.anchor_swing <> v_i.world_swing then
    insert into public.hunt_instance_faults as f (instance_id, n, stage, first_at, counted_at, failing_at, seen_at, anchor_to, anchor_swing, code, held)
      values (p_instance, 0, 0, null, null, now(), now(), v_i.settled_to, v_i.world_swing, p_code, 0)
      on conflict (instance_id) do update set n = 0, stage = 0, first_at = null, counted_at = null, failing_at = now(), seen_at = now(),
        anchor_to = excluded.anchor_to, anchor_swing = excluded.anchor_swing, code = excluded.code, held = 0
      returning * into v_f;
  end if;
  v_detail := jsonb_build_object('instance', p_instance, 'code', p_code, 'door', p_door, 'stage', v_f.stage,
                                 'settled_to', v_i.settled_to, 'world_swing', v_i.world_swing);

  -- (4) A LEAVE ONCE THE FUSE HAS BLOWN lands at once, from the last commit: a Leave, a GM stop or a change of ground pending.
  if v_f.stage >= 1 then
    for v_s in select h.id from public.hunt_sessions h
                where h.instance_id = p_instance and h.ended_at is null and (h.leave_at is not null or h.change_at is not null)
                order by h.user_id, h.slot loop
      v_left := v_left + coalesce((public.hr_hunt_forfeit_seat(p_instance, v_s.id, 'engine_fault', v_detail, v_f.n)->>'sessions')::int, 0);
    end loop;
  end if;
  update public.hunt_instance_faults set seen_at = now(), code = p_code where instance_id = p_instance;

  -- (5) THE HOLD: many instances failing together is the server's own fault (a deploy), never a hunt's.
  select count(distinct h.instance_id)::int into v_open from public.hunt_sessions h where h.ended_at is null;
  -- One defect hitting several hunts (the same ground, or the same failure code) is the server's too, however many others hunt well.
  select count(*)::int, (count(*) filter (where i.hunt_id = v_i.hunt_id or f.code = p_code))::int into v_wide, v_alike
    from public.hunt_instance_faults f join public.hunt_instances i on i.id = f.instance_id
   where f.instance_id <> p_instance and f.seen_at > now() - c_wide
     and f.anchor_to = i.settled_to and f.anchor_swing = i.world_swing
     and exists (select 1 from public.hunt_sessions h where h.instance_id = f.instance_id and h.ended_at is null);
  if v_alike + 1 >= c_wide_n or (v_wide + 1 >= c_wide_n and (v_wide + 1)::numeric >= c_wide_share * v_open) then
    update public.hunt_instance_faults set held = held + 1 where instance_id = p_instance returning * into v_f;
    -- Held is not locked in: past the fuse's own count and time, a pending Leave lands from the last commit. Nobody else is ended.
    if v_f.stage = 0 and v_f.n + v_f.held >= c_need and v_f.failing_at <= now() - c_span then
      for v_s in select h.id from public.hunt_sessions h
                  where h.instance_id = p_instance and h.ended_at is null and (h.leave_at is not null or h.change_at is not null)
                  order by h.user_id, h.slot loop
        v_left := v_left + coalesce((public.hr_hunt_forfeit_seat(p_instance, v_s.id, 'engine_fault', v_detail, v_f.n)->>'sessions')::int, 0);
      end loop;
    end if;
    perform public.hr_record_rejection(v_first.user_id, v_first.slot, 'hunt_settle', 'engine_fault_held',
      v_detail || jsonb_build_object('n', v_f.n, 'failing', v_wide + 1, 'alike', v_alike + 1, 'open', v_open, 'counted', false), 1);
    return jsonb_build_object('ok', true, 'counted', false, 'held', true, 'n', v_f.n, 'stage', v_f.stage, 'left', v_left,
                              'failing', v_wide + 1, 'alike', v_alike + 1, 'open', v_open);
  end if;

  -- (6) ONE COUNT A GAP, whichever door asks: a client that polls faster counts no faster.
  if v_f.counted_at is not null and v_f.counted_at > now() - c_gap then
    return jsonb_build_object('ok', true, 'counted', false, 'why', 'too_soon', 'n', v_f.n, 'stage', v_f.stage, 'left', v_left);
  end if;
  update public.hunt_instance_faults set n = n + 1, counted_at = now(), first_at = coalesce(first_at, now())
   where instance_id = p_instance returning * into v_f;
  perform public.hr_record_rejection(v_first.user_id, v_first.slot, 'hunt_settle', 'engine_fault',
    v_detail || jsonb_build_object('n', v_f.n, 'counted', true), 1);
  if v_f.n < c_need or v_f.first_at > now() - c_span then
    return jsonb_build_object('ok', true, 'counted', true, 'n', v_f.n, 'stage', v_f.stage, 'left', v_left);
  end if;

  -- (7) THE FUSE BLEW. First every pending Leave lands (the first safe point), then the world restarts, or the hunt ends.
  if v_f.stage = 0 then
    for v_s in select h.id from public.hunt_sessions h
                where h.instance_id = p_instance and h.ended_at is null and (h.leave_at is not null or h.change_at is not null)
                order by h.user_id, h.slot loop
      v_left := v_left + coalesce((public.hr_hunt_forfeit_seat(p_instance, v_s.id, 'engine_fault', v_detail, v_f.n)->>'sessions')::int, 0);
    end loop;
  end if;
  if not exists (select 1 from public.hunt_sessions h where h.instance_id = p_instance and h.ended_at is null) then
    delete from public.hunt_instance_faults where instance_id = p_instance;
    v_action := 'left';
  elsif v_f.stage = 0 and v_i.world is not null then
    update public.hunt_instances set world = null, version = version + 1 where id = p_instance;
    update public.hunt_instance_faults set stage = 1, n = 0, first_at = null, counted_at = now() where instance_id = p_instance;
    v_action := 'restart';
  else
    perform public.hr_hunt_forfeit(p_instance, 'engine_fault', v_detail || jsonb_build_object('n', v_f.n));
    delete from public.hunt_instance_faults where instance_id = p_instance;
    v_action := 'ended';
  end if;
  perform public.hr_record_rejection(v_first.user_id, v_first.slot, 'hunt_settle', 'engine_fault_' || v_action,
    v_detail || jsonb_build_object('n', v_f.n, 'left', v_left), 1);
  return jsonb_build_object('ok', true, 'counted', true, 'n', v_f.n, 'stage', v_f.stage, 'action', v_action, 'left', v_left);
end $fn$;
revoke all on function public.hr_hunt_engine_fault(uuid, bigint, bigint, text, text) from public, anon, authenticated, service_role;
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then
    execute 'revoke all on function public.hr_hunt_engine_fault(uuid, bigint, bigint, text, text) from hr_tick'; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    execute 'grant execute on function public.hr_hunt_engine_fault(uuid, bigint, bigint, text, text) to hr_engine'; end if;
end $mig$;

-- ── §3 THE DETECTOR, LINK 28 ─────────────────────────────────────────────────
-- tools/derive-grant-hygiene.mjs extracts 1271-market-pieces.sql's body (link 27) and INSERTS hr_hunt_engine_fault at the head of
-- c_engine_allow with its claim. Insertions only: the declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is empty for it.
revoke execute on function public.hr_assert_grant_hygiene(boolean)
  from public, anon, authenticated, service_role;
-- ⟦DERIVED hr_assert_grant_hygiene — tools/derive-grant-hygiene.mjs, do not hand-edit⟧
create or replace function public.hr_assert_grant_hygiene(p_strict boolean default true)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  v_public_exec   jsonb;   -- D1 + D3: PUBLIC holds EXECUTE (functions AND procedures)
  v_unapproved    jsonb;   -- D2: client-executable but not in the baseline
  v_lost          jsonb;   -- baseline rows whose function is gone (reported)
  v_client_trunc  jsonb;   -- TRUNCATE/REFERENCES/TRIGGER on any relation
  v_defacl_open   jsonb;   -- D4: owners with no fail-closed GLOBAL default ACL
  v_platform      jsonb;   -- residual, reported only
  v_engine_extra  jsonb;   -- S9: hr_engine EXECUTE outside its allowlist
  v_engine_tables jsonb;   -- S9: hr_engine holding any table privilege
  v_ungated       jsonb;   -- A9: client-callable SECURITY DEFINER with no rate gate
  v_ops_reach     jsonb;   -- T-5: the pg_net sink hr_ops reachable by a client/engine role
  v_gm_door       jsonb;   -- E-4: names on the Game Master's door list no client can call
  v_report jsonb;

  -- ══════════════════════════════════════════════════════════════════════
  -- S9 — THE hr_engine CAPABILITY PIN, MOVED HERE (Security, 2026-08-11)
  -- ──────────────────────────────────────────────────────────────────────
  -- It used to live in 2026-08-11-market-v2.sql §9(i), which is three defects
  -- at once and the reason it is now here:
  --
  --   1. IT DOES NOT RUN. market-v2 is UNAPPLIED and cannot be applied until
  --      the server owns gold and inventory. A pin inside an unapplied
  --      migration is a comment. hr_assert_grant_hygiene runs at every apply
  --      AND nightly via pg_cron, and its failures surface as maintenance_alerts.
  --   2. IT MATCHED ON `proname`. `p.proname <> all (array[...])` accepts ANY
  --      overload of an approved name — `hr_seed(text)` added next to
  --      `hr_seed(uuid,int,text)` would pass silently. Keyed on
  --      `p.oid::regprocedure::text` an overload is a different string and is
  --      therefore a finding, which is the correct answer.
  --   3. IT FILTERED `prokind = 'f'`. A PROCEDURE was invisible to it — exactly
  --      defect D1 that this file's own rewrite was written to fix, reproduced
  --      one section later.
  --
  -- ⚠ EVERY ENTRY CARRIES A ONE-LINE JUSTIFICATION. In the old list only entry
  --   8 did, which meant the first seven were "bounded and fine" by tradition.
  --   Adding an entry is a CLAIM: read-only or self-validating, and it accepts
  --   no target the caller is not already authorised for. Re-derive that for
  --   the whole list every time it changes.
  c_engine_allow constant text[] := array[
    -- ── ADDED 2026-12-17 — HUNT-ENGINE-FAULT (1275-hunt-engine-fault.sql) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 28's declared
    -- removals are EMPTY. The claim:
    --
    -- SELF-VALIDATING, it moves no value: the caller names an instance, the
    -- committed point its failed read saw (settled_to, world_swing), a short
    -- code and its door. A report whose point is not the instance's own under
    -- its lock is not counted; one count per 25 s per instance; held while many
    -- instances fail at once. Only 20 counts over 15 min with no commit act,
    -- and then the world restarts (world = null at the unmoved point) or the
    -- hunt ends through hr_hunt_forfeit at its last commit (gold 0). No new
    -- target: every seat it can end is one of the named instance's own.
    'hr_hunt_engine_fault(uuid,bigint,bigint,text,text)',
    -- ── ADDED 2026-12-15 — MARKET-PIECES (1271-market-pieces.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 27's declared
    -- removals are EMPTY. Each claim re-derived (S-118):
    --
    -- SELF-VALIDATING: the caller names a slot, a key, a PIECE id and an ASK.
    -- The piece must be a free Rare, Very Rare or Signature row of the caller's
    -- OWN account (trait_pieces, locked FOR UPDATE), not worn, not escrowed. The
    -- floor is the store's bid and the ceiling the config's multiple of the
    -- generated book value, both read under the lock; the fee, the TTL and the
    -- list caps are server config, read under the account's Storage lock. The
    -- piece's own row is escrowed in place, never copied.
    'hr_market_piece_list(uuid,integer,uuid,uuid,bigint)',
    -- SELF-VALIDATING, a cross-account transfer: a listing id and a MAX price.
    -- The price comes off the LOCKED listing; the same account is refused; both
    -- purses lock in user order, LAST; the per-account spend and proceeds caps
    -- are read under those locks; conserved (buyer -ask, seller +ask-cut, cut
    -- burned) and journalled both sides. The piece's row moves to the buyer
    -- unworn and unescrowed. NO NEW TARGET: p_user and p_slot are the hr_apply
    -- pair; the seller is read off the locked row, never named by the caller.
    'hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)',
    -- read-only in value (it spends a read counter): open piece listings by
    -- slot and rarity, cheapest first, <= 50 a call, no account id or name.
    'hr_market_pieces(uuid,integer,text,text,text,integer)',
    -- ── ADDED 2026-12-04 — UNLOCK_BUY AT THE SHOWN PRICE (lane/sec-fix-b, Security B-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1130-unlock-shown-price.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: the same caller-supplied surface as the
    -- five-argument hr_unlock_buy below (p_user the engine's VERIFIED subject,
    -- a slot it owns, a version, a key, an OFFER ID) plus p_price, the gold the
    -- player was SHOWN, which can only REFUSE: it is compared with the offer
    -- row's gold under the hero's lock and the row's FOR SHARE lock, and an
    -- equal price hands the call to the five-argument verb unchanged. It moves
    -- no value of its own and charges nothing a client names.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)',
    -- ── ADDED 2026-12-03 — A REFUSED PRESS'S DECISION (lane/qa13-server2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1121-press-key-first.sql's.
    -- READ-ONLY, the strongest form an entry here can take: stable sql, one
    -- primary-key read of player_intents, no row written, so it cannot be
    -- replayed into a gain. NO NEW TARGET: p_user and p_slot are the engine's
    -- VERIFIED subject (the pair it passes to hr_apply), p_idem the request's
    -- own key, and it answers only that account's stored decision for that
    -- hero and that very request name (an account not admitted reads null).
    'hr_press_decided(uuid,integer,uuid,text)',
    -- ── ADDED 2026-11-22 — THE WATCHED STAMP (lane/watched-stamp, AR-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1060-watched-stamp.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_user and p_slot are the engine's VERIFIED
    -- subject (the viewed ask's own), the same pair it already passes to
    -- hr_hunt_instance_read. It writes ONE row, that hero's own hunt_watch mark,
    -- from that hero's own server rows (Level XP, the open session's tally, a
    -- trained skill) and the server clock, and refuses every client role and
    -- hr_tick by its body. It moves no value: the mark is display only, the
    -- away card's baseline, and can only make that hero's own card say less.
    'hr_hunt_watch_note(uuid,integer)',
    -- ── ADDED 2026-11-22 — "WEAR UPGRADES", THE SERVER'S PICK (lane/c-company FB-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1051-company-start.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_uid is the engine's VERIFIED subject, the
    -- same parameter it already passes to hr_apply, and every line names one of
    -- that account's own heroes. Each hero's lines go on as ONE hr_apply equip
    -- delta (ownership, slot, requirement, two hands, under the hero's lock),
    -- only in town and idle; a pass between two of the account's own idle heroes
    -- goes through its Storage (hr_bank_move_stack, journalled). It mints
    -- nothing: a piece only moves from one own bag to an own body.
    'hr_company_wear_apply(uuid,integer[],jsonb,uuid)',
    -- ── ADDED 2026-11-21 — THE NARROW TOWN READ (lane/c-settle-cost FB-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1048-narrow-town-read.sql's.
    --
    -- READ-ONLY: a STABLE projection of ONE character the caller names, each field
    -- by hr_state_of's own definition (which hr_engine already reads whole for the
    -- same character): the town engine's inputs, the pointer and the version. It
    -- writes nothing and refuses every client role and hr_tick by its body too.
    'hr_tick_town_state(uuid,integer)',
    -- ── ADDED 2026-11-19 — THE DEFERRED LEASE (lane/c-server-cost) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING, and it moves no value: it only ENDS leases (lease_until just
    -- before now()) of the hunt body whose holder it derives server-side from p_body, of
    -- the sessions named (at most 500), still live. A lease only keeps a second body
    -- off an instance while one may be settling it; hr_hunt_apply_instance's swing
    -- and version CAS decide whether any settle lands, so a lease freed too early
    -- (even by a compromised engine) costs a refused race, never a double credit.
    'hr_hunt_lease_free(integer,uuid[])',
    -- ── ADDED 2027-03-05 — THE GAME MASTER'S STOP (lane/c-gm-tools) ───────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING: p_gm is the engine's VERIFIED subject, and both refuse unless
    -- it holds a row of hr_gm_accounts, which only a migration writes. The gate ends a
    -- hunt by the statement hr_hunt_leave runs and journals; it moves no value. The
    -- result journals one row. A town job's stop is then the player's own
    -- runSetActivity on that hero: collect, then switch.
    'hr_gm_stop_gate(uuid,uuid,integer,text,uuid)',
    'hr_gm_stop_result(uuid,uuid,integer,text)',
    -- ── ADDED 2027-02-10 — THE ACCRUE READ (lane/c-settle-cost-2) ─────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- READ-ONLY: index.ts's accrue read for the VERIFIED subject's own hero (the
    -- slot is a row the caller owns). With no open hunt it is hr_state_of, the
    -- envelope the engine already reads; with one, seven of that envelope's own
    -- scalars (the pointer, the version, the clock, the rested bank). It writes
    -- nothing, takes no value, names no other player.
    'hr_accrue_read(uuid,integer)',
    -- ── ADDED 2027-01-12 — THE ACCOUNT MARKET (lane c-market-account) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. The v2 entries below keep their
    -- stale TEXT (their functions are dropped). Each claim re-derived:
    --
    -- SELF-VALIDATING, the v2 claim on the account: the caller names a slot, a
    -- key, a version, a source (bag|storage), an item, a count and an ASK about
    -- its OWN goods. Listable comes from the generated catalogues (hr_market_items),
    -- the floor is the shop's bid, the ceiling the config's; the fee, the TTL and
    -- every cap are server config; the per-account caps are read under the
    -- account's Storage lock. Moves the account's own goods into escrow and burns
    -- a fee through hr_purse_move. Target (p_user, p_slot), the hr_apply pair.
    'hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)',
    -- SELF-VALIDATING: a listing id of the caller's OWN account (refused
    -- not_yours otherwise); the delete is the arbiter and the units return to the
    -- account's Storage. No price, no count, no target beyond (p_user, p_slot).
    'hr_market_cancel(uuid,integer,uuid,uuid)',
    -- SELF-VALIDATING, the one cross-account transfer: a listing id, a count, a
    -- MAX price and a destination. The price comes off the LOCKED row; the same
    -- account (any hero) is refused; both purses lock in user order, LAST; the
    -- buyer's spend and the seller's proceeds are capped per ACCOUNT per day under
    -- those locks; conserved (buyer -gross, seller +net, cut burned), journalled
    -- with no counterparty in any client-readable row (market_sales holds both).
    -- A compromised engine names both sides only inside those caps.
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
    -- read-only in value (it spends a rate counter): per-item summaries of open
    -- asks and sales, no account id or name; <= 50 items a call; switch-gated.
    'hr_market_browse(uuid,integer,text[],text,integer)',
    -- read-only in value: one item's cheapest 50 asks (listing ids only; "mine"
    -- marks the caller's own account), its daily line and its last 10 sales.
    'hr_market_item(uuid,integer,text)',
    -- read-only in value: the caller's OWN account's listings, 30-day market
    -- history from its own ledger rows and today's cap usage.
    'hr_market_mine(uuid,integer)',
    -- ── ADDED 2026-10-25 — THE CHARACTER SHEET (lane character-window) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the md5 of the character's skill levels, worn set,
    -- combat style, active buffs and hr_perks_of — values hr_state_of and
    -- hr_perks_of already answer the engine. Target (p_user, p_slot), the
    -- hr_state_of pair.
    'hr_character_sheet_inputs(uuid,integer)',
    -- SELF-VALIDATING: writes ONE display row (hr_character_sheets) for the
    -- (p_user, p_slot) the engine already reads, only when the fingerprint it
    -- is handed equals the current one, stamped with the calling engine's
    -- payload hash, bounded (an object, <= 2 KB). No fight,
    -- price, gate or other player reads the row; it moves no value. Answers
    -- hr_state_of, which the engine already holds.
    'hr_character_sheet_put(uuid,integer,text,text,jsonb)',
    -- ── ADDED 2026-10-23 — THE INSTANCE SETTLE (lane S1, HUNT_SCREEN_SPEC §1.3) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the instance the caller's OPEN session hunts in — its
    -- clock, world, the keyed-seed secret hr_seed(null, 0, 'hunt:' || instance)
    -- — and every OPEN member's session and hr_state_of. Its target argument is
    -- (p_user, p_slot), the hr_state_of pair; the members it adds are characters
    -- the engine already reads and settles (it holds hr_state_of / hr_apply).
    'hr_hunt_instance_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: under the instance lock and its
    -- world_swing CAS, with the member set held to the instance's open sessions,
    -- it CALLS hr_apply (every invariant of each member's value half, under that
    -- member's character lock) and the session applier (swing CAS, window, bag,
    -- per-lane use caps, falls journalled, every end re-proved), plus the kill
    -- bound, the value bound, the store's catalogue prices, the stamina bound
    -- and the world's shape and byte bound — in ONE subtransaction; a refusal
    -- anywhere rolls every member back. It pays nothing hr_apply would refuse.
    'hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    -- ── ADDED 2026-10-22 — THE HUNT SETTLE (ruling HR-2026-10-14, lane C2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only: the id of the character's OPEN session or null. Same target
    -- argument as hr_state_of (p_user, p_slot), one indexed row.
    'hr_hunt_open_of(uuid,integer)',
    -- read-only (STABLE): one open session — clock, bag, action bar — and the
    -- session secret hr_seed(user, slot, 'hunt:' || id), i.e. a value the
    -- engine could already ask hr_seed for. Accepts no target the engine is
    -- not already authorised for (the hr_apply/hr_state_of pair).
    'hr_hunt_engine_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: it CALLS hr_apply (which re-checks
    -- every invariant of the value half under its own version CAS) and
    -- hr_hunt_settle_session (swing CAS, window, bag, use caps, presses only
    -- shrink, falls journalled, every end re-proved), in ONE subtransaction —
    -- a refusal in either half rolls both back. Its own writes are the press
    -- (validated as hr_hunt_use validates one) and a buff queue admitted only
    -- when this window's bag uses paid for every new segment. It pays nothing
    -- hr_apply would refuse.
    'hr_hunt_apply(uuid,integer,uuid,bigint,uuid,jsonb,jsonb,jsonb,jsonb,boolean)',
    -- NOT READ-ONLY, bounded: the CLOSED-MODE answer for a refused edge call
    -- (Security, closed-mode review item 4). Asked only after hr_rate_gate
    -- refused (p_user, p_slot) — the pair the engine already passes it. It
    -- reads hr_admitted for that user and, when not admitted, writes ONE
    -- hr_rejections aggregate upsert (code 'closed') for that user; it moves
    -- no value and names no other target.
    'hr_engine_closed(uuid,integer,text)',
    -- ── ADDED 2026-10-10 — THE PRESENCE HORIZON (Game Designer ruling on B1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING: the caller names
    -- only (p_user, p_slot), the pair it already passes to hr_state_of. The
    -- answer is hr_offline_cap_ms bounded by the character's own
    -- hr_return_anchor; its ONE write is a forfeit of an absence whose horizon
    -- is spent and past, made THROUGH hr_apply (version CAS, journalled
    -- intent horizon_forfeit, key derived from the anchor) and moving only
    -- accrued_to forward to now(). It can pay nothing: no gold, no item, no XP.
    'hr_accrue_cap_ms(uuid,integer)',
    -- ── ADDED 2026-10-06 — THE SHADOW PARITY PROBE (Security ruling 1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- READ-ONLY (STABLE): the fetch returns ONE open probe row of ONE
    -- character, and only to the holder the ROSTER leased that character to,
    -- inside the lease. Its payload is a snapshot the engine itself built from
    -- hr_state_of, which hr_engine already reads for any character it names.
    -- NO NEW TARGET: (p_user, p_slot) is the pair the engine already passes to
    -- hr_state_of and hr_tick_settle.
    'hr_tick_probe_fetch(text,uuid,integer,text)',
    -- NOT READ-ONLY, and the claim rests on its WRITE TARGET: its only write
    -- is the operator table the probe owns (RLS forced, no policy, no client
    -- or engine grant, classified operational + player_value_exempt). It
    -- writes no player_state, no ledger, no inventory, no hr_tick_ownership
    -- (it takes no row lock either), no shadow row and no frame — proved by
    -- execution over EVERY user table's transaction tuple counters in its
    -- migration's p3. SELF-VALIDATING: the caller names a holder, a character
    -- and a window, and the window must be the character's journalled SHADOW
    -- CHAIN HEAD under a lease the roster stamped — so it can only measure a
    -- span the fence actually tiled, never invent one, and an armed channel
    -- cannot reach it at all. Nothing reads its rows to decide a number a
    -- player can spend, rank or trade. NO NEW TARGET.
    'hr_tick_probe_commit(text,uuid,integer,text,timestamp with time zone,timestamp with time zone,text,bigint,jsonb,jsonb)',
    -- ── ADDED 2026-09-23 — THE PARTY FENCE AND ITS PREDICATE (M8 S2) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ hr_party_tick_settle IS NOT READ-ONLY, and the claim rests on
    -- SELF-VALIDATING, re-derived rather than carried across from
    -- hr_tick_settle's entry. It is the world tick's ONE door to player value
    -- for a PARTY, and its whole caller-supplied surface is a holder name, a
    -- party id, a window [from,to), an idempotency uuid and an array of 1..4
    -- member objects — every one of which is CHECKED AGAINST THE DATABASE
    -- before a value moves:
    --   * THE LEASE, at party grain. The caller must name a party the ROSTER
    --     handed it, in its own holder name, inside the lease window.
    --     hr_party_roster is executable by `hr_tick` and by NOTHING ELSE, and
    --     hr_engine is asserted NOT to hold it, so a settling role
    --     structurally cannot stamp its own lease.
    --   * THE PARTY LOCK, taken FIRST, which is what serialises a settle
    --     against a join, a leave and a kick.
    --   * THE WATERMARK CAS, the PARTY's, computed once under that lock and
    --     byte-identical in every term to hr_tick_settle's own.
    --   * INVARIANT 8, PER MEMBER: `player_state.accrued_to` must EQUAL the
    --     party watermark. An inequality either way is a broken invariant and
    --     the whole call is refused — there is no branch that reconciles.
    --   * THE LIVE MEMBER SET, re-counted UNDER THE LOCK and asserted equal to
    --     the declared set with no member named twice. A subset is a partial
    --     settle, which pays some members a split computed from all of them —
    --     a mint, and the one defect that cannot be recovered after the fact.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE per member
    --     (`delta->>'accrued_to' = p_window_to`), and the delta's top-level
    --     key set is asserted to be a solo combat settle's, so attribution
    --     cannot ride in the delta and no unknown key can reach hr_apply.
    --   * AND THEN hr_apply RE-VALIDATES EVERY INVARIANT regardless of caller.
    --     It is the only money writer; this function computes and fences and
    --     never moves a value except through it, once per member, inside ONE
    --     transaction whose savepoint rolls the whole fan-out back if any
    --     member cannot be paid.
    -- NO NEW TARGET: the members it names are (user, slot) pairs the engine
    -- already passes to hr_apply and hr_state_of. The holder of hr_apply can
    -- already WRITE any character it names; this is strictly NARROWER.
    --
    -- ⚠ hr_partied IS READ-ONLY, which is the strongest form an entry here can
    -- take: `stable sql`, one EXISTS over party_member joined to party_hunt,
    -- no row written, so it cannot be replayed into a gain. NO NEW TARGET —
    -- (p_user, p_slot), the same pair again. WHY THE ENGINE NEEDS IT: it is
    -- invariant 8's fence at the intent door. A partied character's own
    -- `accrue` is refused `party_settle_required` and every other
    -- collectsFirst verb `party_hunt_running`, because the timing of an
    -- ordinary client intent would otherwise re-price a window three other
    -- players are paid from — CLAUDE.md §1's target property failing by timing
    -- rather than by number. No client role holds it: a client-callable
    -- membership predicate is an oracle it can sweep.
    'hr_party_tick_settle(text,uuid,timestamp with time zone,timestamp with time zone,uuid,jsonb)',
    'hr_partied(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE HUNT'S TWO READS (M6) ───────────────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ BOTH ARE READ-ONLY, WHICH IS THE WHOLE CLAIM, and it is the strongest
    -- form an entry on this list can take: neither writes a row, so neither can
    -- be replayed into a gain, and a forged call returns another shape of data
    -- the caller can already reach. Both are asserted STABLE and both are
    -- asserted free of INSERT/UPDATE/DELETE by their own migrations' section-4
    -- gates, which run at apply time and refuse to install a body that grew a
    -- write.
    --
    -- NO NEW TARGET. Each takes (p_user, p_slot) — the SAME pair the engine
    -- already passes to hr_state_of and hr_apply, both of which it already
    -- holds. The holder of hr_apply can already WRITE any character it names;
    -- these are strictly NARROWER than what it already has, and they exist so
    -- the ONE envelope the client renders carries the hunt readout rather than
    -- the browser growing a second read of its own (HUNT_ANALYZER_UI.md §6).
    --
    -- WHY THE ENGINE NEEDS THEM: hr_state_of calls both, and hr_state_of is
    -- itself engine-only. They are granted to hr_engine ONLY — no client role
    -- holds either, which tests/hunt-analyzer.mjs A5 and the vigour guard both
    -- assert by executing has_function_privilege rather than by reading a grant
    -- line.
    'hr_hunt_analyzer(uuid,integer)',
    'hr_vigour_of(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE BESTIARY TROPHY PAIR ─────────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- read-only (STABLE) projection of the CLAIMED trophy rows for ONE
    -- character: kind='collection', period_key='', key like 'trophy:%'. It
    -- writes nothing and calls nothing that writes. SELF-VALIDATING: the row
    -- set is bounded STRUCTURALLY by the key prefix and by (user, slot) — there
    -- is no parameter through which a caller can widen it. WHY THE ENGINE NEEDS
    -- IT: 2026-09-22-state-of-trophy-prefix.sql removed the trophy population
    -- from hr_state_of's generic envelope (it would breach the 1000-row cap and
    -- silently truncate a player's quest state), so this is now the ONLY door
    -- to it — the same position hr_bestiary_of and hr_collection_of are in.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of.
    'hr_trophy_of(uuid,integer)',
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a MONSTER ID
    -- (validated against hr_activities kind='combat', the generated,
    -- client-unwritable catalogue), a STAGE (bounded 1..4 against the server's
    -- own ladder) and an idempotency uuid. THERE IS NO KILL-COUNT PARAMETER —
    -- the threshold is judged against a counter the function reads itself from
    -- player_progress, under the SAME advisory lock hr_apply takes — so a
    -- forged count is not refused, it is unrepresentable.
    -- ⚠ AND IT MINTS NOTHING: no gold, no gems, no items, no XP, no multiplier.
    -- It writes ONE flag row (value 1, on conflict do nothing, so a replay is a
    -- refusal) and ONE zero-valued ledger row. The trophy's power is DERIVED
    -- from the kill counters on every read (src/core/trophies.js) and is
    -- already on before this is called, so there is no value here for a forged
    -- or replayed call to move — which is why the CLAUDE.md §1 target property
    -- holds by construction rather than by a clamp. Measured, not asserted:
    -- the migration's §5(e) compares gold/gems/xp/inventory AND accrued_to
    -- across a real claim. NO NEW TARGET: p_user again.
    'hr_trophy_claim(uuid,integer,text,integer,text)',
    -- ── ADDED 2026-09-21 — THE WORLD TICK'S ONE DOOR ───────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived.
    -- hr_tick_settle is the FENCE in front of hr_apply for the world tick, and
    -- it is the ONLY route the tick has to player value: the roster WITHDREW
    -- the tick's raw hr_apply grant and this function replaced it. Its whole
    -- caller-supplied surface is a holder name, a (user, slot, channel), a
    -- version, a window [from,to), an idempotency uuid and a delta — and every
    -- one of those is CHECKED AGAINST THE DATABASE before a value moves:
    --   * THE LEASE. The caller must name a character the ROSTER handed it, in
    --     its own holder name, inside the lease window. hr_tick_roster is
    --     executable by `hr_tick` and by NOTHING ELSE, and hr_engine is
    --     asserted NOT to hold it (fence e19), so a settling role structurally
    --     cannot stamp its own lease. "Choose whose world ticks" is closed one
    --     level deeper than a grant.
    --   * THE WATERMARK CAS, under `select ... for update` on player_state
    --     taken BEFORE any comparison: a window at or after the settled mark is
    --     accepted, a window behind it is refused whatever its version and
    --     whatever its key. This holds against a client accrue, a client
    --     collect, a second tick process and a replay of the same call.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE
    --     (`p_delta->>'accrued_to' = p_window_to`), so a caller cannot name
    --     ten seconds and hand over an hour.
    --   * THE VERSION, and then hr_apply re-validates every invariant regardless
    --     of caller — ONE call site, after every check, no tick-specific clamp
    --     and no fast path.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this is strictly NARROWER than what it already has.
    -- WHY THE ENGINE NEEDS IT: hr_apply's impersonation seam tests
    -- `v_role = 'hr_engine'` literally, so the tick cannot reach hr_apply as
    -- `hr_tick` at all (S-1, proved by execution); the edge arrives as
    -- hr_engine and this is the door it knocks on. Granted to hr_engine ONLY —
    -- fence e18c asserts `hr_tick` does NOT hold it, because that would be
    -- a door that cannot open and would journal a forgery alert every fire.
    -- ── RESTATED 2026-09-23 — THE TENTH ARGUMENT (M3 shadow-state chain) ─
    -- A REPLACEMENT, not an insertion: this chain's first, and the removed
    -- line is declared in tests/run-sql-tests.mjs PART 1f-ii. The entry is
    -- keyed on `regprocedure`, so a signature change is a DIFFERENT string
    -- and the old one now names a function that does not exist — reported
    -- under `lost` while the real door raises
    -- `engine_execute_outside_allowlist` on the nightly cron every night.
    --
    -- ⚠ THE CLAIM IS UNCHANGED, AND IT IS RE-DERIVED RATHER THAN CARRIED.
    -- The tenth argument is `p_shadow_state jsonb`, and it is the ONLY
    -- caller-supplied value on this function that is neither checked against
    -- the database nor handed to hr_apply. It does not need to be, because it
    -- cannot reach player value at all:
    --   * IT IS WRITTEN ONLY ON THE SHADOW BRANCH, the branch with no
    --     hr_apply call in it, under the same row lock as the watermark it
    --     chains. On the ARMED branch a non-null one is REFUSED
    --     (`shadow_state_while_armed`) before hr_apply is reached — never
    --     ignored, because a carrier silently dropped on the branch that pays
    --     is how a stale proposal would be believed.
    --   * IT IS STORED VERBATIM AND READ BACK BY THE SAME ROLE that wrote it,
    --     into `hr_tick_ownership.shadow_state` — a column on an operator
    --     table that no client role can read or write, bounded by its own
    --     CHECK constraint, and CLEARED together with `shadow_accrued_to`
    --     the moment an armed settle succeeds.
    --   * NOTHING READS IT TO DECIDE A NUMBER A PLAYER CAN SPEND. Its only
    --     consumer is the next SHADOW window, whose entire output is
    --     `hr_tick_shadow` — classified `operational` +
    --     `player_value_exempt` in tests/restore-census.baseline.json on
    --     exactly the basis that losing every row of it costs a measurement
    --     and not a progression.
    -- NO NEW TARGET: p_user is still the parameter the engine already passes
    -- to hr_apply and hr_state_of, and every other check of the fence — the
    -- lease, the watermark CAS under `for update`, the declared-window
    -- binding, the version — is untouched and runs in the same order.
    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb,jsonb)',
    -- (hr_quartermaster_buy and hr_dungeon_settle left this list 2026-11-20 with the old dungeons and the scrip, plan L10:
    --  the approved cuts (lane/c-approved-cuts) drop both, so either re-created and granted to hr_engine reads
    --  engine_execute_outside_allowlist.)
    -- ── ADDED 2026-09-10 — THE ATTENDED KILL LEDGER PROJECTION ──────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2, 5 and
    -- 6: it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- READ-ONLY: `language sql`, `stable` — three CTEs over hr_kill_credit_log
    -- and player_state and a jsonb_build_object. No PL/pgSQL body through which a
    -- later edit could smuggle a write without the language keyword changing,
    -- which is the same strongest-available shape the three link-6 projections
    -- carry. The authoring migration's GATE(b) asserts that shape rather than
    -- describing it.
    -- SELF-VALIDATING: fixed output, its own per-target and per-key ceilings, and
    -- it sums `credit` (what hr_bounty_kill_cap allowed) and never `claimed`
    -- (what the client sent). GATE(e2) executes that distinction.
    -- NO NEW TARGET: (p_user, p_slot) — the exact pair the engine already hands
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this lets it READ one integer per monster for one of
    -- them, out of a table hr_engine holds no privilege on (GATE(c)). The third
    -- argument, p_upto, is the engine's own hr_state_of now() and is CLAMPED with
    -- least(p_upto, now()), so it can only ever SHRINK the projected window —
    -- Security condition C6, executed by that migration's GATE(e6).
    -- WHY THE ENGINE NEEDS IT: the settle is the ONE writer of loot and gold, and
    -- it priced attended windows by re-simulating them as unattended — measured
    -- 9 kills against 15 the server had already accepted, i.e. 38% of a session's
    -- drops confiscated. See docs/design/attended-loot-credit.md.
    'hr_attended_kills(uuid,integer,timestamp with time zone)',
    -- ── ADDED 2026-08-20 — THE THREE LIVE-PROGRESS READ PROJECTIONS ─────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2 and 5:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- All three are READ-ONLY (`stable sql`) dedicated projections for ONE
    -- character, added by 2026-08-20-bestiary.sql / 2026-08-21-collection.sql /
    -- 2026-08-20-renown.sql. hr_state_of stopped serving the ev:kill_monster:%
    -- and ev:loot:% populations (2026-08-21-streak-state.sql) because together
    -- they approach its 1000-row envelope cap, so the engine reads them through
    -- these instead. SELF-VALIDATING and NO NEW TARGET, the same claim
    -- hr_state_of / hr_perks_of make: each takes (p_user, p_slot) — the exact
    -- pair the engine already passes to hr_apply and hr_state_of — reads a
    -- STRICT SUBSET of what hr_state_of's envelope used to carry, writes nothing,
    -- calls nothing that writes, and exposes no target the holder of hr_apply
    -- could not already reach.
    'hr_bestiary_of(uuid,integer)',
    'hr_collection_of(uuid,integer)',
    'hr_renown_of(uuid,integer)',
    -- ── ADDED 2026-08-17 — THE THREE MARKET WRITERS ─────────────────────
    -- At the HEAD, an insertion, for the same reason as links 1 and 2: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ THE LARGEST SINGLE WIDENING SINCE hr_apply: three writers at once, and
    -- ONE OF THEM MOVES VALUE BETWEEN TWO PLAYERS. The c_engine_allow claim is
    -- "read-only or SELF-VALIDATING, and it accepts no target the caller is not
    -- already authorised for". None of these is read-only, so the whole claim
    -- rests on the other two clauses, re-derived rather than asserted:
    --
    --   SELF-VALIDATING. The entire caller-supplied surface of the three is a
    --   character slot, an idempotency uuid, a version, and then: an ITEM ID +
    --   COUNT + ASK (list), a LISTING ID (cancel), a LISTING ID + COUNT (buy).
    --   No price crosses on a buy — ask_each is read off the listing row under
    --   its own lock — no timestamp, no name, no fee rate, no counterparty. The
    --   item must be `tradeable` in the generated, client-unwritable hr_items;
    --   the tax rate and every ceiling come from hr_market_config; the seller
    --   name is derived from profiles; every clock is now(). Each function
    --   re-reads its listing FOR UPDATE and re-validates under hr_apply's own
    --   advisory lock, refuses a stale version, and is clamped per call (a gross
    --   ceiling) AND per DAY (list churn; gold sent; gold received) from the
    --   append-only ledger — the dimension a rate limit does not bound.
    --
    --   THE TARGET CLAUSE, STATED HONESTLY (Security M2). The earlier draft
    --   claimed "the engine cannot select a victim". That is FALSE and is the
    --   correction: the engine holds hr_market_list(p_user, …) for ANY user, so a
    --   compromised engine can open a listing FOR a victim it names and then
    --   settle it to itself with hr_market_buy — it can choose both sides of a
    --   trade. What admits these three is therefore NOT "no victim" but BOUNDED
    --   BLAST RADIUS: every path is a CONSERVED transfer of TRADEABLE items
    --   (buyer -gross, seller +net, tax burned — nothing minted, nothing an
    --   honest player did not already own), the item must be `tradeable` in the
    --   client-unwritable hr_items, BOTH SIDES ARE JOURNALLED (transfer +
    --   self_trade in meta), and the flows are CLAMPED PER DAY off the
    --   append-only ledger on three dimensions the engine cannot widen: escrowed
    --   item quantity (list), gold sent (buy) and gold received (buy).
    --   ⚠ THOSE CLAMPS ARE THE MARKET'S OWN, NOT hr_day_budget_check. A market
    --   transfer is conserved, so it is deliberately absent from the mint
    --   budget's qty dimension — charging a sale to the seller's daily inflow
    --   would let a stranger drain their accrual (the griefing vector in
    --   hr_market_buy's header). So the item-drain and gold-move ceilings live
    --   here and only here. p_user is the parameter the engine already passes to
    --   hr_apply.
    --
    --   WHY THE ENGINE NEEDS THEM: hr_apply is single-character by construction
    --   — one lock, one version, one journal target — so a delta shape that
    --   could move a second player's gold would be the most dangerous key in the
    --   engine's vocabulary. Without these three, the only writer of a
    --   cross-player transfer is the client, which is the hole this whole
    --   program was opened to close.
    'hr_market_list(uuid,integer,bigint,uuid,text,bigint,bigint)',
    'hr_market_cancel(uuid,integer,bigint,uuid,uuid)',
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint)',
    -- ── ADDED 2026-08-16 — THE FIRST WRITER ADDED SINCE hr_apply ────────
    -- At the HEAD again, and for the same reason as the link above: an
    -- insertion removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim is made on the OTHER clause. It writes
    -- one player_progress unlock row, one player_state gold/version update and
    -- one player_ledger row. SELF-VALIDATING is what admits it, and concretely:
    -- its whole caller-supplied surface is ONE OFFER ID (a primary key in the
    -- generated, client-unwritable hr_unlock_offers) — no price, no quantity,
    -- no item, no rung, no timestamp; every number it writes comes from that
    -- table or from the character's own row read under the SAME advisory lock
    -- hr_apply takes; the row it writes is independently policed by the
    -- player_progress_unlock_guard trigger, which refuses an off-ladder rung, a
    -- regression and a mis-filed kind whatever this function proposes; and it
    -- is clamped per call (one rung) and per DAY (20 unlocks, counted from the
    -- append-only ledger), which is the dimension a rate limit does not bound.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT: hr_apply structurally
    -- cannot write a level ('unlock' is deliberately absent from its delta
    -- allowlist), so without this the only writer of a permanent capability is
    -- the client.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text)',
    -- ── ADDED 2026-08-16 — TWO REVIEWED ENGINE READS ────────────────────
    -- At the HEAD, not appended: this array is DERIVED from
    -- 2026-08-11-grant-hygiene.sql by tools/derive-grant-hygiene.mjs, and an
    -- append would have to rewrite the previous last entry to add a comma —
    -- a MODIFIED line. An insertion removes nothing, which is why this chain's
    -- declared-removals list in PART 1f-ii is empty. Position carries no
    -- meaning here: check (7) tests membership with `<> all (...)`.
    --
    -- read-only (STABLE, and 2026-08-16-claim-reward.sql §4 asserts the
    -- declaration rather than trusting it) claim lookup for ONE character.
    -- SELF-VALIDATING in the dimension that matters: the period keys it reads
    -- are the server's own hr_utc_day_key(now()), never an argument, so the
    -- row set is structurally bounded to '' + today + yesterday and no call
    -- can widen it into a history scan. It adds NO TARGET the engine could
    -- not already reach — the engine already holds hr_apply(uuid,…) and
    -- hr_state_of(uuid,int), both of which take the same p_user — so this is
    -- strictly a narrower read of data hr_state_of's envelope is the peer of.
    'hr_claim_lookup(uuid,integer,text,text)',
    -- read-only permanent-capability read for one character: rooms, plots,
    -- property tier and unlocked recipes. Writes nothing and calls nothing
    -- that writes. On the list for the same reason hr_offline_cap_ms is —
    -- a perk multiplies a whole night's grant, so the engine must be TOLD its
    -- capabilities rather than compute them. Same target argument as above:
    -- p_user is a parameter the engine already passes to hr_apply.
    'hr_perks_of(uuid,integer)',
    -- the only writer; bounded by its own re-validation, which is the design
    'hr_apply(uuid,integer,bigint,uuid,jsonb)',
    -- returns the post-write envelope for one character the engine was told to act for
    'hr_state_of(uuid,integer)',
    -- the accrual PRNG seed; returns a hash, never the 256-bit server secret
    'hr_seed(uuid,integer,text)',
    -- derived leaderboard value; read-only, one character
    'hr_total_level(uuid,integer)',
    -- pure function of its argument
    'hr_level_from_xp(bigint)',
    -- pure function of its argument
    'hr_xp_for_level(integer)',
    -- read-only, one integer, bounded at 24h by its own ceiling; on the list because
    -- capMs multiplies a whole night's grant, so the engine must not own its own cap
    'hr_offline_cap_ms(uuid,integer)',
    -- writes one UNLOGGED counter row for the user it was handed; on the list because
    -- the alternative, granting hr_rate_ok, lets the caller name its own limit
    'hr_rate_gate(uuid,integer,text)'
  ];
begin
  -- (1) PUBLIC=EXECUTE, asked directly.
  --     `proacl is null` is NOT "no grants" — it means the ACL is the hardwired
  --     acldefault('f', owner), which contains PUBLIC=X. That is the exact
  --     state a `create function` with no revoke lands in, so it is the single
  --     most important row of this whole function.
  select coalesce(jsonb_agg(format('%s(%s)', p.proname,
                                   pg_get_function_identity_arguments(p.oid))
                            order by p.proname), '[]'::jsonb)
    into v_public_exec
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p')
     and (p.proacl is null or p.proacl::text ~ '(\{|,)=[a-zA-Z*]*X');

  -- (2) Client-executable and NOT approved. Covers anon and authenticated, and
  --     covers procedures, and covers a new overload of an approved name.
  select coalesce(jsonb_agg(format('%s(%s) → %s', x.proname, x.identity_args, x.grantee)
                            order by x.proname, x.grantee), '[]'::jsonb)
    into v_unapproved
    from (
      select p.proname, pg_get_function_identity_arguments(p.oid) as identity_args, g.grantee
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('anon'),('authenticated')) g(grantee)
       where n.nspname = 'public' and p.prokind in ('f','p')
         and has_function_privilege(g.grantee, p.oid, 'execute')
    ) x
   where not exists (select 1 from public.hr_client_rpc_baseline b
                      where b.proname = x.proname and b.identity_args = x.identity_args
                        and b.grantee = x.grantee);

  -- (3) An approved RPC that is no longer reachable. Not a security failure —
  --     a BROKEN FEATURE — so it is reported, loudly, and never fatal.
  select coalesce(jsonb_agg(format('%s(%s) → %s', b.proname, b.identity_args, b.grantee)
                            order by b.proname), '[]'::jsonb)
    into v_lost
    from public.hr_client_rpc_baseline b
   where not exists (
     select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = b.proname
        and pg_get_function_identity_arguments(p.oid) = b.identity_args
        and has_function_privilege(b.grantee, p.oid, 'execute'));

  -- (4) TRUNCATE bypasses row-level security entirely, so RLS is not a backstop
  --     for it. No client ever needs TRUNCATE, REFERENCES or TRIGGER.
  --     b354 (Security C3) — WIDENED, and the second half is the interesting
  --     one. A client WRITE grant on a table that has RLS ON and NO WRITE
  --     POLICY AT ALL is a grant nothing intends to use: the only thing between
  --     it and the table is row-level security, and one `create policy` — or
  --     one `alter table ... disable row level security` typed during an
  --     incident — turns it into a client-writable table. Security found six of
  --     them live (hr_castle_*, hr_hunt_*): pure content catalogues carrying
  --     anon/authenticated INSERT/UPDATE/DELETE.
  --     WHY IT IS A BASELINE AND NOT A BAN: 21 further tables were in this class
  --     when the check was written (clan_*, world_event_*, raid_*, maintenance_*,
  --     display_names, leaderboard_meta) — all written only by SECURITY DEFINER
  --     RPCs, all dead grants, and none of them safe to sweep in the same change
  --     that introduced the detector. They are RECORDED in
  --     hr_client_write_baseline, which makes each one a claim somebody has to
  --     justify, and makes anything NEW fatal.
  --     service_role is deliberately NOT in the grantee list: Supabase's platform
  --     default grants it every privilege on every table in public, so including
  --     it would report all 40-odd tables and the check could never be strict.
  --     That is a platform posture and a separate program; stated here so its
  --     absence is a decision rather than an oversight.
  --     b350 (Security batch 5) — THE DETECTOR TAKEOVER. This query no longer
  --     reads information_schema.role_table_grants, which reports SQL-standard
  --     privileges ONLY: it cannot see MAINTAIN (the PG17 VACUUM/ANALYZE/CLUSTER/
  --     REINDEX/REFRESH privilege) and it OMITS materialized views entirely. Both
  --     are exactly where dead client write grants hid — 28 MAINTAIN pairs and the
  --     leaderboard_ranked matview were invisible to every nightly run.
  --     has_table_privilege over pg_class sees the full PG17 vocabulary AND every
  --     relkind. Two arms, the same meaning check (4) has always had:
  --       ARM 1 — a verb NO CLIENT EVER NEEDS, on ANY relation (table, partition
  --               or MATVIEW): TRUNCATE, REFERENCES, TRIGGER, and now MAINTAIN. A
  --               write policy is no defence against any of these, so the grant is
  --               a finding wherever it lives.
  --       ARM 2 — INSERT/UPDATE/DELETE on a table with RLS ON and NO write policy,
  --               minus hr_client_write_baseline. Unchanged. Matviews carry no RLS
  --               and cannot be written through any path, so an i/u/d bit on one is
  --               inert and deliberately NOT arm 2's business.
  --     PUBLIC is not enumerated separately: a grant to PUBLIC makes
  --     has_table_privilege true for anon AND authenticated, so it surfaces under
  --     both without a third grantee.
  select coalesce(jsonb_agg(distinct x.g order by x.g), '[]'::jsonb) into v_client_trunc from (
    select c.relname || ':' || gg || ':' || pv as g
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','m')
       and has_table_privilege(gg, c.oid, pv)
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and c.relrowsecurity
       and has_table_privilege(gg, c.oid, pv)
       and not exists (select 1 from pg_policies pp
                        where pp.schemaname = 'public' and pp.tablename = c.relname
                          and pp.cmd in ('INSERT','UPDATE','DELETE','ALL'))
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
    -- ARM 3 (1003-dead-client-writes.sql, 2026-11-19) — THE LIVE CLIENT WRITE SET. Any
    --       INSERT/UPDATE/DELETE an anon or authenticated client holds on a table, WHATEVER ITS
    --       POLICIES SAY, unless it is one of the live pairs below or recorded in
    --       hr_client_write_baseline. Arm 2 exempts a table with any write policy, and the
    --       closed-mode RESTRICTIVE "for all" policy counted as one, so a regrant on game_events,
    --       session_claims or clan_members (or a re-applied old file carrying its permissive
    --       policy) was invisible to it. The live set is a CLAIM: a client writes the table
    --       directly, under a policy written for that, and no RPC could do it instead.
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and has_table_privilege(gg, c.oid, pv)
       and (c.relname || ':' || gg || ':' || pv) <> all (array[
             -- EMPTY since 1032-approved-cuts.sql (Security part D, D-1): the bug report form's direct insert is closed, and
             -- bug_report_submit (SECURITY DEFINER) is the table's only writer, so no client write on any table is live
             ]::text[])
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
  ) x;

  -- (5) D4 — THE POSITIVE ASSERTION. For every role that owns a function in
  --     public there must be a GLOBAL default-ACL row (defaclnamespace = 0)
  --     for functions, and it must grant EXECUTE to none of PUBLIC / anon /
  --     authenticated. Only a GLOBAL row replaces acldefault(); a schema-scoped
  --     one can only ADD to it, which is why the 2026-08-10 attempt at this
  --     changed nothing. Absence of the row IS the finding.
  select coalesce(jsonb_agg(r.rolname order by r.rolname), '[]'::jsonb)
    into v_defacl_open
    from (select distinct p.proowner from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind in ('f','p')) o
    join pg_roles r on r.oid = o.proowner
   where not exists (
     select 1 from pg_default_acl d
      where d.defaclrole = o.proowner
        and d.defaclnamespace = 0
        and d.defaclobjtype = 'f'
        and not exists (
          select 1 from aclexplode(d.defaclacl) a
          left join pg_roles rr on rr.oid = a.grantee   -- grantee 0 = PUBLIC
           where a.privilege_type = 'EXECUTE'
             and (a.grantee = 0 or rr.rolname in ('anon','authenticated'))));

  -- (6) Residual: platform-owned SCHEMA default ACLs we genuinely cannot edit
  --     (supabase_admin). Reported so the residual stays visible. This is the
  --     check revision 1 mistook for the real one — kept, demoted, labelled.
  select coalesce(jsonb_agg(d.defaclrole::regrole::text || ':' || n.nspname
                            order by d.defaclrole::regrole::text), '[]'::jsonb)
    into v_platform
    from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
   where n.nspname = 'public' and d.defaclobjtype = 'f'
     and d.defaclacl::text ~ '(anon|authenticated)=[a-zA-Z*]*X';

  -- (7) S9 — hr_engine's EXECUTE surface, keyed on the FULL SIGNATURE and with
  --     no prokind filter, so an overload and a procedure are both visible.
  --     Skipped silently if the role does not exist: this file must stand alone
  --     on a database that has not had the server-authority bundle applied.
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
      into v_engine_extra
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f','p')
       and has_function_privilege('hr_engine', p.oid, 'execute')
       and p.oid::regprocedure::text <> all (c_engine_allow);
    -- "Zero table privileges" is the other half of the capability claim, and
    -- column grants are invisible to role_table_grants, so both are asked.
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_engine_tables from (
      select table_name || ':' || privilege_type as g
        from information_schema.role_table_grants
       where table_schema = 'public' and grantee = 'hr_engine'
      union all
      select table_name || '.' || column_name || ':' || privilege_type
        from information_schema.role_column_grants
       where table_schema = 'public' and grantee = 'hr_engine') x;
  else
    v_engine_extra  := '[]'::jsonb;
    v_engine_tables := '[]'::jsonb;
  end if;

  -- (8) A9 — every client-callable SECURITY DEFINER function must reference a
  --     rate gate. This is the RUNTIME twin of the static lint in
  --     tests/run-sql-tests.mjs, and it exists for one specific reason: the A9
  --     retrofit in 2026-08-11-authenticated-surface-lockdown.sql installs thin
  --     wrappers over renamed `__ungated` bodies, so RE-APPLYING an older
  --     migration that `create or replace`s a wrapped name would silently
  --     replace the wrapper with the ungated body and delete the gate. A repo
  --     lint cannot see that; this can, within a day.
  --     Matching on prosrc is deliberately crude — it proves the gate is
  --     MENTIONED, not that it is reached. It catches the whole class this is
  --     written for (a body that has never heard of a gate) and nothing subtler.
  select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
    into v_ungated
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p') and p.prosecdef
     and (has_function_privilege('anon', p.oid, 'execute')
       or has_function_privilege('authenticated', p.oid, 'execute'))
     and p.prosrc !~ 'hr_rpc_gate|hr_rate_gate|hr_rate_ok';

  -- (9) T-5 — hr_ops STAYS A SINK (2026-09-28). hr_ops holds the operator-only
  --     routines that read net._http_response, a table PUBLIC can read and our
  --     roles cannot revoke. Keeping hr_ops out of PostgREST's exposed list is
  --     half the property; the other half is that no client or engine role can
  --     USE the schema, CREATE in it, or EXECUTE anything in it — reachability
  --     is the arming condition. tests/pg-net-queue-unreachable.mjs Q-5 guards
  --     the repo; this asks the CATALOGUE, so a grant typed in the dashboard, by
  --     support or by a platform migration is a finding by the next nightly run.
  --     The roles are the six the sink was built against — PUBLIC, anon,
  --     authenticated, service_role, hr_engine, hr_tick — and the two LOGIN
  --     roles those are reached through before SET ROLE: authenticator
  --     (PostgREST) and hr_engine_login (the edge); both are NOINHERIT, so only
  --     a DIRECT grant to them reads here (Security, 2026-09-28). Superusers
  --     and pg_read_all_data (USAGE on every schema, no EXECUTE) are the owner
  --     class and are out of scope by construction. A role that does not
  --     exist is skipped (this file must stand alone), and so is a database
  --     with no hr_ops at all: no sink, nothing to reach. prokind is NOT
  --     filtered — a procedure or an aggregate in hr_ops is reachable too.
  if exists (select 1 from pg_namespace where nspname = 'hr_ops') then
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_ops_reach from (
      select 'schema:' || r.role || ':' || pv as g
        from (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
        cross join unnest(array['USAGE','CREATE']) pv
       where (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_schema_privilege(r.role, 'hr_ops', pv)
      union all
      select p.oid::regprocedure::text || ':' || r.role
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
       where n.nspname = 'hr_ops'
         and (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_function_privilege(r.role, p.oid, 'execute')) x;
  else
    v_ops_reach := '[]'::jsonb;
  end if;

  -- (10) E-4 — THE GAME MASTER'S DOOR NAMES ONLY LIVE CLIENT VERBS (Security
  --      review part E, 2026-12-04). hr_access_check admits a walled account to
  --      an RPC BY NAME from hr_gm_wall_allow, so a name whose function was
  --      dropped is a standing pre-approval of whatever a later file re-creates
  --      under it, unreviewed (hr_buy_hero_slot sat there after 1036 dropped
  --      it). Every listed name must be a public function some overload of
  --      which `authenticated` can execute: a file that drops or closes a
  --      listed verb deletes its row in the same file. A database with no GM
  --      tools has no door, so nothing to read.
  if to_regclass('public.hr_gm_wall_allow') is not null then
    select coalesce(jsonb_agg(a.rpc order by a.rpc), '[]'::jsonb) into v_gm_door
      from public.hr_gm_wall_allow a
     where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                        where n.nspname = 'public' and p.proname = a.rpc
                          and has_function_privilege('authenticated', p.oid, 'execute'));
  else
    v_gm_door := '[]'::jsonb;
  end if;

  v_report := jsonb_build_object(
    'public_execute_functions',        v_public_exec,
    'unapproved_client_rpcs',          v_unapproved,
    'baseline_rows_no_longer_live',    v_lost,
    'client_truncate_grants',          v_client_trunc,
    'owners_without_failclosed_defacl',v_defacl_open,
    'platform_schema_defacls_open',    v_platform,
    'engine_execute_outside_allowlist',v_engine_extra,
    'engine_table_privileges',         v_engine_tables,
    'hr_ops_reachable',                v_ops_reach,
    'gm_door_dead_names',              v_gm_door,
    'ungated_client_rpcs',             v_ungated);

  if jsonb_array_length(v_lost) > 0 then
    raise warning 'GRANT HYGIENE: % approved client RPC(s) are no longer reachable — %',
      jsonb_array_length(v_lost), v_lost::text;
  end if;

  if p_strict and (jsonb_array_length(v_public_exec) > 0
                or jsonb_array_length(v_unapproved) > 0
                or jsonb_array_length(v_client_trunc) > 0
                or jsonb_array_length(v_defacl_open) > 0
                or jsonb_array_length(v_engine_extra) > 0
                or jsonb_array_length(v_engine_tables) > 0
                or jsonb_array_length(v_ops_reach) > 0
                or jsonb_array_length(v_gm_door) > 0
                or jsonb_array_length(v_ungated) > 0) then
    raise exception 'GRANT HYGIENE FAILED: %', v_report::text;
  end if;
  return v_report;
end $$;
-- ⟦/DERIVED hr_assert_grant_hygiene⟧
revoke execute on function public.hr_assert_grant_hygiene(boolean)
  from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) THE SHAPE: §2 is hr_engine's only; the table is server-only; grant hygiene is quiet.
-- (b) THE STREAK, on a two-seat instance: a stale report is not counted; the first is 1; a second inside 25 s is not counted;
--     a commit starts it over; 20 counts inside 15 min do nothing; 20 over 15 min restart the world (world null at the unmoved
--     settled_to, both seats open); a Leave pending then lands at the next report (`left`, forfeit, the partner hunts on).
-- (c) THE HOLD: with two other instances failing (3 of 3 open), a report past the fuse is held: not counted, nothing ended.
-- (d) THE END: the second blow ends the hunt from its last commit (`server`, forfeit, closed at the instance's settled_to).
-- The tests: tests/hunt-engine-fault.mjs (both doors, a party of four, a throw that clears, one that never does, a widespread
-- failure, a transient database error).
do $$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000fa175001';
  c_b constant uuid := '000000d7-0000-4000-a000-0000fa175002';
  c_c constant uuid := '000000d7-0000-4000-a000-0000fa175003';
  c_d constant uuid := '000000d7-0000-4000-a000-0000fa175004';
  v      jsonb;
  v_u    uuid;
  v_i    uuid := gen_random_uuid();
  v_ic   uuid := gen_random_uuid();
  v_id   uuid := gen_random_uuid();
  v_sa   uuid; v_sb uuid;
  v_ms   bigint;
  v_to   timestamptz;
  -- the fuse's state set directly: a streak of n reports whose first count was `mins` ago, its last a minute ago
  v_n    int;
begin
  -- (a)
  if has_function_privilege('anon', 'public.hr_hunt_engine_fault(uuid,bigint,bigint,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_engine_fault(uuid,bigint,bigint,text,text)', 'execute')
     or has_function_privilege('service_role', 'public.hr_hunt_engine_fault(uuid,bigint,bigint,text,text)', 'execute')
     or (exists (select 1 from pg_roles where rolname = 'hr_tick') and has_function_privilege('hr_tick', 'public.hr_hunt_engine_fault(uuid,bigint,bigint,text,text)', 'execute'))
     or (exists (select 1 from pg_roles where rolname = 'hr_engine') and not has_function_privilege('hr_engine', 'public.hr_hunt_engine_fault(uuid,bigint,bigint,text,text)', 'execute'))
     or exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                 where p.oid = 'public.hr_hunt_engine_fault(uuid,bigint,bigint,text,text)'::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
    raise exception '1275 §4(a): hr_hunt_engine_fault is reachable by a client, or not by the engine'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.hunt_instance_faults'::regclass)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hunt_instance_faults')
     or has_table_privilege('authenticated', 'public.hunt_instance_faults', 'select')
     or has_table_privilege('anon', 'public.hunt_instance_faults', 'select')
     or (exists (select 1 from pg_roles where rolname = 'hr_engine') and has_table_privilege('hr_engine', 'public.hunt_instance_faults', 'select')) then
    raise exception '1275 §4(a): hunt_instance_faults has RLS off, a policy, or a role that reads it'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_u in array array[c_a, c_b, c_c, c_d] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '1275 §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '1275 §4-harness: hr_create_character refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u;
      delete from public.hunt_sessions where user_id = v_u and ended_at is null;
    end loop;
    perform set_config('request.jwt.claim.sub', '', true);
    v_to := date_trunc('second', now() - interval '20 minutes');
    -- A and B hunt one instance with a stored world; C and D each their own.
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at, world, world_swing)
      values (v_i, 'mill_cellar', 'party', v_to, v_to, '{"probe":1275}', 500),
             (v_ic, 'mill_cellar', 'solo', v_to, v_to, null, 0),
             (v_id, 'mill_cellar', 'solo', v_to, v_to, null, 0);
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_a, 0, 'mill_cellar', v_to, v_to, v_to, v_to, v_i), (c_b, 0, 'mill_cellar', v_to, v_to, v_to, v_to, v_i),
             (c_c, 0, 'mill_cellar', v_to, v_to, v_to, v_to, v_ic), (c_d, 0, 'mill_cellar', v_to, v_to, v_to, v_to, v_id);
    select id into v_sa from public.hunt_sessions where user_id = c_a and ended_at is null;
    select id into v_sb from public.hunt_sessions where user_id = c_b and ended_at is null;
    v_ms := ceil(extract(epoch from v_to) * 1000)::bigint;

    -- (b) stale, first, too soon
    v := public.hr_hunt_engine_fault(v_i, v_ms - 1000, 500, 'throw', 'tick');
    if v->>'why' is distinct from 'moved' or exists (select 1 from public.hunt_instance_faults where instance_id = v_i and n > 0) then
      raise exception '1275 §4(b): a stale report answered %', v; end if;
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'tick');
    if (v->>'counted')::boolean is not true or (v->>'n')::int <> 1 then raise exception '1275 §4(b): the first report answered %', v; end if;
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'settle');
    if (v->>'counted')::boolean is not false or v->>'why' is distinct from 'too_soon' or (v->>'n')::int <> 1 then
      raise exception '1275 §4(b): a second report inside the gap answered %', v; end if;
    -- a commit (settled_to moves) starts the streak over
    update public.hunt_instances set settled_to = settled_to + interval '2 seconds' where id = v_i;
    update public.hunt_sessions set settled_to = settled_to + interval '2 seconds' where id in (v_sa, v_sb);
    v_to := v_to + interval '2 seconds'; v_ms := v_ms + 2000;
    update public.hunt_instance_faults set counted_at = now() - interval '1 minute' where instance_id = v_i;
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'tick');
    if (v->>'n')::int <> 1 or (v->>'stage')::int <> 0 then raise exception '1275 §4(b): a report after a commit answered % (want a new streak)', v; end if;
    -- 20 inside 15 min: nothing
    update public.hunt_instance_faults set n = 19, first_at = now() - interval '10 minutes', counted_at = now() - interval '1 minute' where instance_id = v_i;
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'tick');
    if (v->>'n')::int <> 20 or v ? 'action' or (select world from public.hunt_instances where id = v_i) is null then
      raise exception '1275 §4(b): 20 reports inside 15 min answered %', v; end if;
    -- 20 over 15 min: the world restarts, nobody ends
    update public.hunt_instance_faults set n = 19, first_at = now() - interval '16 minutes', counted_at = now() - interval '1 minute' where instance_id = v_i;
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'tick');
    if v->>'action' is distinct from 'restart' or (select world from public.hunt_instances where id = v_i) is not null
       or (select settled_to from public.hunt_instances where id = v_i) <> v_to or (select world_swing from public.hunt_instances where id = v_i) <> 500
       or (select count(*) from public.hunt_sessions where instance_id = v_i and ended_at is null) <> 2
       or (select row(stage, n) from public.hunt_instance_faults where instance_id = v_i) is distinct from row(1::smallint, 0) then
      raise exception '1275 §4(b): the first blow answered % (want the world restarted, both seats open, stage 1)', v; end if;
    -- a Leave pending once the fuse has blown lands at the next report
    update public.hunt_sessions set leave_at = now() + interval '30 seconds' where id = v_sb;
    update public.hunt_instance_faults set counted_at = now() - interval '1 minute' where instance_id = v_i;
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'settle');
    if (v->>'left')::int <> 1 or (select row(end_reason, forfeit) from public.hunt_sessions where id = v_sb) is distinct from row('left'::text, true)
       or (select ended_at from public.hunt_sessions where id = v_sa) is not null then
      raise exception '1275 §4(b): a Leave after the blow answered % (B %)', v, (select row(end_reason, forfeit) from public.hunt_sessions where id = v_sb); end if;

    -- (c) the hold: C and D failing too (3 of 3 open instances)
    insert into public.hunt_instance_faults (instance_id, n, stage, first_at, counted_at, seen_at, anchor_to, anchor_swing, code)
      values (v_ic, 3, 0, now() - interval '2 minutes', now() - interval '1 minute', now(), v_to - interval '2 seconds', 0, 'throw'),
             (v_id, 3, 0, now() - interval '2 minutes', now() - interval '1 minute', now(), v_to - interval '2 seconds', 0, 'throw');
    update public.hunt_instance_faults set n = 19, first_at = now() - interval '16 minutes', counted_at = now() - interval '1 minute' where instance_id = v_i;
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'tick');
    if (v->>'held')::boolean is not true or (v->>'counted')::boolean is not false or v ? 'action'
       or (select n from public.hunt_instance_faults where instance_id = v_i) <> 19
       or (select ended_at from public.hunt_sessions where id = v_sa) is not null then
      raise exception '1275 §4(c): a report with 3 of 3 instances failing answered %', v; end if;

    -- (c2) held is not locked in: C has failed 16 min under the hold and its Leave pends: it lands; D, with none, hunts on
    update public.hunt_sessions set leave_at = now() + interval '30 seconds' where user_id = c_c and ended_at is null;
    update public.hunt_instance_faults set held = 20 where instance_id = v_ic;
    v := public.hr_hunt_engine_fault(v_ic, v_ms - 2000, 0, 'throw', 'tick');
    if (v->>'held')::boolean is not true or (v->>'left')::int <> 0 then raise exception '1275 §4(c2): a Leave held under 15 min answered %', v; end if;
    update public.hunt_instance_faults set failing_at = now() - interval '16 minutes' where instance_id in (v_ic, v_id);
    v := public.hr_hunt_engine_fault(v_ic, v_ms - 2000, 0, 'throw', 'tick');
    if (v->>'held')::boolean is not true or (v->>'left')::int <> 1
       or (select row(end_reason, forfeit) from public.hunt_sessions where user_id = c_c and instance_id = v_ic) is distinct from row('left'::text, true)
       or (select ended_at from public.hunt_sessions where user_id = c_d and instance_id = v_id) is not null then
      raise exception '1275 §4(c2): a Leave held past 15 min answered %', v; end if;

    -- (d) the hold lifts (the others last failed 10 min ago): the second blow ends the hunt from its last commit
    update public.hunt_instance_faults set seen_at = now() - interval '10 minutes' where instance_id in (v_ic, v_id);
    v := public.hr_hunt_engine_fault(v_i, v_ms, 500, 'throw', 'tick');
    if v->>'action' is distinct from 'ended'
       or (select row(end_reason, forfeit) from public.hunt_sessions where id = v_sa) is distinct from row('server'::text, true)
       or (select settled_to from public.hunt_sessions where id = v_sa) <> v_to
       or exists (select 1 from public.hunt_instance_faults where instance_id = v_i)
       or (select count(*) from public.player_ledger where session_id in (v_sa, v_sb) and intent = 'window_forfeit' and meta->>'code' = 'engine_fault') <> 2 then
      raise exception '1275 §4(d): the second blow answered % (A %)', v, (select row(end_reason, forfeit, settled_to) from public.hunt_sessions where id = v_sa); end if;

    raise exception '1275 §4: ok' using errcode = 'P0001';
  exception when sqlstate 'P0001' then
    if sqlerrm <> '1275 §4: ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c, c_d)) or exists (select 1 from public.hunt_instance_faults where instance_id = v_i) then
    raise exception '1275 §4: a probe row leaked'; end if;
  raise notice '1275 hunt-engine-fault: a failing hunt restarts its world, then ends from its last commit; held when many fail; all green';
end $$;
