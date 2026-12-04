-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1129-carry-horizon.sql — A MID-HUNT CARRY LANDS AT THE SEED HORIZON, AND THE LEVEL XP CEILING IS READ BEFORE
--   THE CREDIT IT BOUNDS (lane/sec-fix-c, backend-architect, 2026-12-04; pre-EA Security review part C, findings C-1 and C-3:
--   .claude/coordination/security-review-2026-12-04/part-c.md).
--
-- STATUS: supabase/migration-notes/1129-carry-horizon.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, after 1097-charge-sheaf.sql (whose
--   post images of hr_hunt_member_read and hr_hunt_apply_member it splices; §0 refuses any other). Applied as ONE transaction by the apply
--   tool; never begin/commit here. Ends with its §4 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-57 (it moves a hero's items between its bag and its hunt bag, and bounds
--   Level XP credit).
--
-- ── C-1, THE HOLE (High, CONFIRMED, live since 2026-11-03) ──────────────────
-- hr_hunt_restock wrote the carried units into hunt_bag at the press, and the settle reads the bag as it stands when it runs (the member
-- read's `bag`, no instant), so the next window played the carry from ITS START: up to 20 s before the press (the settle-first slack), and
-- inside the 32 s of combat seeds the browser has already been shown. A Bold hero shown its death at D carried strong food in before D and
-- lived (part-c-probes/p06-carry-dodge.mjs: the control dies at +19,000 ms twice on the same dice; a carry at +17,000 ms and it lives).
-- Every other lever beside it plays from the seed horizon (the bar, options, target and preset: hr_hunt_setup_hold; the hold seat; the
-- Blessing's bought_at; a Leave, a change and a kick at hr_hunt_close_at). CLAUDE.md §6: a death seen coming cannot be dodged.
--
-- ── C-1, THE RULE ────────────────────────────────────────────────────────────
-- A carry is debited from the bag at the press (as before: one matched hunt_pack pair) and LANDS at hr_hunt_lever_at(hero), the instant a
-- lever pulled now counts from (the open session's seed horizon: past every combat swing an answer can have shown). Until then its units
-- wait on a pending line (hunt_bag_pending), which no settle reads. A window starting at or after lands_at plays them: a BEFORE trigger on
-- hunt_sessions folds every pending line whose lands_at the session's settled_to has reached into hunt_bag, in the commit that moves
-- settled_to there. The edge cuts a window at the session's next carry (hr_hunt_member_read `carry_at_ms`; hunt-settle.js carryStopMs), so
-- the carry joins at its first swing on both doors (cut-invariant: TICK-1, BOTH-PATH). An end before lands_at (a death, a Leave, a change,
-- stamina, a forfeit) brings every pending line home whole, journalled hunt_return (the CARRY-IN race rule).
--
-- ── C-3 (Low, CONFIRMED for a forged engine only) ────────────────────────────
-- hr_hunt_apply_member called hr_apply (crediting the window's Level XP) and only then hr_danger_bound, which reads the Level off
-- player_state.level_xp: the per-kill Level XP ceiling ("the hero's Level and the two under it") was read at the POST-credit Level, so a
-- forged credit lifted its own ceiling (part-c-probes/p04-self-ceiling.mjs: 1.63x to 1.80x). Both bounds that read the hero (the Danger
-- scale's ceiling and the magic bound's max mana, hr_vitals_of) are now read BEFORE hr_apply, at the Level the window started on (v_lx0).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- NEW TABLE   hunt_bag_pending(id, session_id -> hunt_sessions on delete cascade, user_id, slot, item_id, qty 1..1,000,000, lands_at,
--             intent_id, created_at). RLS on, select own (as hunt_bag); no client write privilege; written only by hr_hunt_restock and
--             the trigger below.
-- NEW COLUMN  hunt_sessions.carry_at timestamptz: the earliest lands_at of the session's pending lines, null when none. Written only by
--             hr_hunt_restock and the trigger.
-- NEW (trigger, SECURITY DEFINER, no grant)  hr_hunt_carry_land(): BEFORE UPDATE OF settled_to, ended_at ON hunt_sessions, WHEN
--             (new.carry_at is not null): an ended session brings every pending line home (player_inventory + hunt_return pair); an open
--             one folds each line with lands_at <= new.settled_to into hunt_bag (loaded and left up by its units) and sets carry_at to the
--             next lands_at. A session with nothing pending never calls it (the WHEN clause is the only cost a settle pays).
-- RESTATED WHOLE  hr_hunt_restock(p_slot int, p_item text, p_qty bigint, p_idem uuid) -> jsonb. Signature, grant (authenticated) and
--             client baseline row kept. ok { ok, item, qty, left (the hunt bag's usable line, unmoved), pending (this kind's units on
--             their way), lands_at, have, session_id, version }. Refusals and their order as 2027-02-21-hunt-carry-in.sql; the line fuses
--             count pending units and kinds (a fold never trips hunt_bag's line fuse or its 1,000,000 CHECK).
-- SPLICED (marker CARRY-HORIZON / SEC-C3, one anchor each)
--   hr_hunt_member_read    `carry_at_ms` (the edge's cut)
--   hr_hunt_apply_member   hr_danger_bound and hr_vitals_of read before hr_apply (three anchors: the reads moved up, their old places)
-- ERRORS: none new.
--
-- ── WHAT CROSSES TO ANOTHER PLAYER (CLAUDE.md §1) ─────────────────────────────
-- Nothing. A carry is one hero's own stack between its own bag and its own hunt; the ceiling bounds its own credit.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The press takes, as before, the key's advisory lock, the `hunt` bucket, then hr_hunt_lock (the character's advisory key, its
-- player_state row, its open session row) and the line and stack FOR UPDATE; the pending insert and the carry_at write are under the same
-- session row lock. The fold runs inside the settle's own update of that session row (hr_hunt_settle_session (4), under hr_hunt_lock and
-- the instance lock); the end's return runs inside hr_hunt_close's update of it. So a carry and a fold never interleave. A carry between a
-- settle's read and its commit is never in that window: lands_at > now + 32 s > any window start, and the commit's fold reads the pending
-- rows as they stand under the row lock. One key moves once (hr_intent_replay under the key lock, the player_intents row). A replayed
-- settle (hr_apply's replay) moves no clock, so it folds nothing twice. A second apply of this file finds every post image (§0), the table,
-- column, trigger and splices in place, and moves nothing.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Closes C-1 (the carry dodge) and C-3 (a forged credit lifting its own ceiling). No new verb, grant or client value: the carry's item,
-- count and key are the only inputs, as before. lands_at is the server's (hr_hunt_lever_at, now()), never the client's. The pending line
-- holds units the hero already paid for out of its own bag; it can only come back whole or join its own hunt.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- A carry adds one small row (deleted when it lands or comes home: the table holds only in-flight carries, a few rows at 100x) and one
-- column write on the session it already bumps. A settle with nothing pending pays the trigger's WHEN clause only (no function call, no
-- statement, no row write: per-player-cost unchanged); the member read adds one column of the row it already holds. A settle that lands a
-- carry adds one indexed delete and one line write.
--
-- ── C-3's EFFECT ON HONEST PLAY ──────────────────────────────────────────────
-- An honest window's Level XP is its kills at the Levels it played; the ceiling is its kills x the most one kill pays at the start Level
-- (and the two under it) x value_headroom. A window that gains a Level pays its later kills at most one Level's share more, well inside the
-- headroom (tests/danger-db.mjs lands honest scale windows on both doors; tests/hunt-sessions-settle.mjs VALUE-CEILING lands one).
--
-- EDGE: hr-accrue/hunt-settle.js carryStopMs cuts a window at the next `carry_at_ms` (pack-edge --hash moves; no src/core, no engine
-- outcome). EITHER ORDER IS SAFE: an edge before this file reads no carry_at_ms and cuts nothing; this file before the edge lands each carry
-- at the first window that STARTS at or after lands_at (never earlier: the hole stays closed), one window later than the cut would.
--
-- REVERSIBLE: restate hr_hunt_restock from 2027-02-21-hunt-carry-in.sql; splice both bodies back (§0 pins their pre images); drop the
-- trigger, hr_hunt_carry_land, hunt_bag_pending (after its rows come home) and hunt_sessions.carry_at.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (the replayed chain on lane/bench-cut-assembled,
-- f5a4aa01c1), or its own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_lever_at(uuid,integer)') is null or to_regprocedure('public.hr_hunt_ledger_pair(uuid,integer,uuid,uuid,text,bigint,text)') is null
     or to_regprocedure('public.hr_danger_bound(uuid,uuid,integer,bigint)') is null or to_regclass('public.hunt_bag') is null then
    raise exception 'PRECONDITION: apply 1005-lever-horizon.sql and 1056-danger-scale.sql first'; end if;
  for v_r in select * from (values
    ('public.hr_hunt_restock(integer,text,bigint,uuid)', 'b92561b2ab9d0675c10c9084c75e6ad7', 'f2a2dd5855932c97d1e8a44dd6c150c0'),
    ('public.hr_hunt_member_read(public.hunt_sessions)', '2ce6dea7e582e6786eaa37870569f4ed', 'deabd8403b522284568459538b4fc566'),
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', 'a4bfea7ba9912c9b9f221b533ff445eb', '02d5643275169698d4da788ec631c493')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE PENDING LINE AND THE SESSION'S NEXT CARRY ─────────────────────────
create table if not exists public.hunt_bag_pending (
  id         bigint generated always as identity primary key,
  session_id uuid not null references public.hunt_sessions (id) on delete cascade,
  user_id    uuid not null,
  slot       int  not null check (slot between 0 and 5),
  item_id    text not null check (item_id ~ '^[a-z0-9_]{1,64}$'),
  qty        bigint not null check (qty > 0 and qty <= 1000000),
  lands_at   timestamptz not null,
  intent_id  uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists hunt_bag_pending_session_idx on public.hunt_bag_pending (session_id, lands_at);
comment on table public.hunt_bag_pending is '1129-carry-horizon.sql: a mid-hunt carry on its way: debited from the bag at the press, it joins the hunt bag when the session''s settled_to reaches lands_at (hr_hunt_carry_land), or comes home whole if the session ends first. Written only by hr_hunt_restock and that trigger.';
alter table public.hunt_bag_pending enable row level security;
drop policy if exists "hunt_bag_pending own read" on public.hunt_bag_pending;
create policy "hunt_bag_pending own read" on public.hunt_bag_pending for select using ((select auth.uid()) = user_id);
revoke all on public.hunt_bag_pending from public, anon, authenticated, service_role;
grant select on public.hunt_bag_pending to authenticated, service_role;

alter table public.hunt_sessions add column if not exists carry_at timestamptz;
comment on column public.hunt_sessions.carry_at is '1129-carry-horizon.sql: the earliest lands_at of the session''s hunt_bag_pending lines, null when none: the edge cuts a window there (hr_hunt_member_read carry_at_ms). Written only by hr_hunt_restock and hr_hunt_carry_land.';

-- ── §2 THE LANDING (trigger) ─────────────────────────────────────────────────
create or replace function public.hr_hunt_carry_land()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_r record; v_n int; v_upto timestamptz;
begin
  -- CARRY-HORIZON (1129-carry-horizon.sql): fired only on a session holding a carry on its way (WHEN new.carry_at is not null).
  if new.ended_at is not null then
    -- AN END BEFORE THE CARRY LANDED: every pending line comes home whole, journalled as the close journals the bag (hunt_return).
    for v_r in with d as (delete from public.hunt_bag_pending p where p.session_id = new.id returning p.item_id, p.qty)
               select d.item_id, sum(d.qty)::bigint as qty from d group by d.item_id order by d.item_id loop
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_r.item_id, v_r.qty)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
      perform public.hr_hunt_ledger_pair(new.user_id, new.slot, new.id, null, v_r.item_id, v_r.qty, 'hunt_return');
    end loop;
    new.carry_at := null;
    return new;
  end if;
  -- THE INSTANT THE NEXT WINDOW STARTS: a line lands only when it is at or before it (never at the press: lands_at is the seed horizon).
  v_upto := new.settled_to;
  if v_upto is null or v_upto < new.carry_at then return new; end if;
  -- THE LANDING: the windows from new.settled_to on play every line whose lands_at it has reached. A kind already in the hunt bag grows its
  -- line (an UPDATE: hunt_bag's line fuse is an INSERT trigger); a new kind is a new line (hr_hunt_restock counted it under the fuse).
  for v_r in with d as (delete from public.hunt_bag_pending p where p.session_id = new.id and p.lands_at <= v_upto returning p.item_id, p.qty)
             select d.item_id, sum(d.qty)::bigint as qty from d group by d.item_id order by d.item_id loop
    update public.hunt_bag set qty_loaded = qty_loaded + v_r.qty, qty_left = qty_left + v_r.qty
     where session_id = new.id and item_id = v_r.item_id;
    get diagnostics v_n = row_count;
    if v_n = 0 then
      insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
        values (new.id, new.user_id, new.slot, v_r.item_id, v_r.qty, v_r.qty,
                coalesce((select s.essential from public.hr_hunt_supplies s where s.item_id = v_r.item_id), false));
    end if;
  end loop;
  new.carry_at := (select min(p.lands_at) from public.hunt_bag_pending p where p.session_id = new.id);
  return new;
end $fn$;
comment on function public.hr_hunt_carry_land() is '1129-carry-horizon.sql: BEFORE UPDATE OF settled_to, ended_at ON hunt_sessions, only with a carry pending: lands each pending line at its lands_at, or brings it home whole at an end. Internal (a trigger).';
revoke execute on function public.hr_hunt_carry_land() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function public.hr_hunt_carry_land() from %I', v_role); end if;
  end loop;
end $mig$;
drop trigger if exists hunt_sessions_carry_land on public.hunt_sessions;
create trigger hunt_sessions_carry_land before update of settled_to, ended_at on public.hunt_sessions
  for each row when (new.carry_at is not null) execute function public.hr_hunt_carry_land();

-- ── §3 THE CARRY (hr_hunt_restock, RESTATED WHOLE) ───────────────────────────
create or replace function public.hr_hunt_restock(p_slot int, p_item text, p_qty bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  -- CARRY-IN (2027-02-21-hunt-carry-in.sql): a hunting hero carries supplies from its bag into its running hunt.
  -- CARRY-HORIZON (1129-carry-horizon.sql): the units leave the bag at the press and join the hunt at the seed horizon (hr_hunt_lever_at),
  -- on a pending line (hunt_bag_pending) the settle never reads; hr_hunt_carry_land lands it, or brings it home at an end.
  c_verb      constant text   := 'hunt_restock';
  -- The mid-hunt slack every hunt edit shares (2026-10-21-hunt-sessions.sql §4: two world ticks).
  c_slack_ms  constant bigint := 20000;
  -- ONE CALL moves at most what one Enter line may (hr_hunt_enter_check `bad_qty`).
  c_max_carry constant bigint := 100000;
  -- A LINE never holds more than hunt_bag.qty_loaded's own CHECK, its pending units counted.
  c_max_line  constant bigint := 1000000;
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_s    public.hunt_sessions%rowtype;
  v_have bigint;
  v_line public.hunt_bag%rowtype;
  v_pend bigint;
  v_at   timestamptz;
  v_ver  bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- THE KEY'S OWN LOCK, then its replay: two calls with one key (a double press, a resend after a lost answer, on
  -- any slot) queue here, and the second answers the first's stored result instead of moving the stack again.
  perform pg_advisory_xact_lock(hashtextextended('hr:intent:' || v_uid::text || ':' || p_idem::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- WHAT MAY BE CARRIED: the server catalogue Enter packs from; never gear, never loot.
  if p_item is null or not exists (select 1 from public.hr_hunt_supplies where item_id = p_item) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_supply')); end if;
  if p_qty is null or p_qty < 1 or p_qty > c_max_carry then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_qty', 'max', c_max_carry)); end if;

  -- THE CHARACTER LOCK and the caller's own open session: never another hero's, never an ended or forfeited one.
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if v_s.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_hunt')); end if;
  if v_s.leave_at is not null or v_s.change_at is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_leaving')); end if;
  if public.hr_hunt_gap_ms(v_s) > c_slack_ms then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'settle_first',
      'unsettled_ms', public.hr_hunt_gap_ms(v_s))); end if;
  select * into v_line from public.hunt_bag where session_id = v_s.id and item_id = p_item for update;
  select coalesce(sum(p.qty), 0) into v_pend from public.hunt_bag_pending p where p.session_id = v_s.id and p.item_id = p_item;
  -- THE LINE FUSE: a NEW kind (in neither the hunt bag nor on its way) counts against bag_lines with every kind in either, so the landing
  -- never trips hunt_bag's INSERT fuse; more of a kind already carried is always a line.
  if v_line.session_id is null and v_pend = 0
     and (select count(*) from (select b.item_id from public.hunt_bag b where b.session_id = v_s.id
                                union select p.item_id from public.hunt_bag_pending p where p.session_id = v_s.id) k)
         >= public.hr_hunt_limit('bag_lines') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many_lines',
      'max', public.hr_hunt_limit('bag_lines'))); end if;
  if coalesce(v_line.qty_loaded, 0) + v_pend + p_qty > c_max_line then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_qty',
      'max', c_max_line - coalesce(v_line.qty_loaded, 0) - v_pend)); end if;
  select qty into v_have from public.player_inventory
   where user_id = v_uid and slot = p_slot and item_id = p_item for update;
  if coalesce(v_have, 0) < p_qty then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item',
      'item', p_item, 'have', coalesce(v_have, 0), 'need', p_qty)); end if;

  -- THE MOVE: the bag's stack down at once; the units wait on a pending line until the seed horizon, the instant every lever pulled now
  -- counts from (hr_hunt_lever_at: past every combat swing an answer can have shown), then join the hunt bag. One matched pair in the
  -- journal, as Enter packs: the bag side is this session's from the press (it comes home whole if the hunt ends first).
  if v_have = p_qty then
    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item;
  else
    update public.player_inventory set qty = qty - p_qty where user_id = v_uid and slot = p_slot and item_id = p_item;
  end if;
  v_at := public.hr_hunt_lever_at(v_uid, p_slot);
  -- ON THE HUNT'S CLOCK: hunt_sessions keeps whole milliseconds (hr_hunt_clock_ms cuts settled_to as it is written) while now() carries
  -- microseconds, so lands_at is the horizon rounded UP to the next whole millisecond: never before it, and reached exactly by the
  -- settled_to of the window that lands it (a cut settled_to under a microsecond lands_at would hold the carry one window too long).
  v_at := date_trunc('milliseconds', v_at) + case when v_at > date_trunc('milliseconds', v_at) then interval '1 millisecond' else interval '0' end;
  insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id)
    values (v_s.id, v_uid, p_slot, p_item, p_qty, v_at, p_idem);
  perform public.hr_hunt_ledger_pair(v_uid, p_slot, null, v_s.id, p_item, p_qty, 'hunt_pack');
  update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at), version = version + 1 where id = v_s.id;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot
    returning version into v_ver;
  v_r := jsonb_build_object('ok', true, 'item', p_item, 'qty', p_qty, 'left', coalesce(v_line.qty_left, 0), 'pending', v_pend + p_qty,
                            'lands_at', v_at, 'have', v_have - p_qty, 'session_id', v_s.id, 'version', v_ver);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;
revoke execute on function public.hr_hunt_restock(integer, text, bigint, uuid) from public, anon, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_restock(integer, text, bigint, uuid) from %I', v_role); end if;
  end loop;
end $mig$;
grant execute on function public.hr_hunt_restock(integer, text, bigint, uuid) to authenticated;
update public.hr_client_rpc_baseline
   set note = 'added 2026-10-21 (hunt sessions C1); restated 2027-02-21 (carry-in, Tyler 2026-11-02); restated 1129-carry-horizon.sql (Security 2026-12-04 C-1): carry a hunt supply from the own bag into the own running hunt; catalogue item, 1..100000, stock under lock, one key moves once; matched pair; lands at the seed horizon'
 where proname = 'hr_hunt_restock' and grantee = 'authenticated';

-- ── §4 THE SPLICES (markers CARRY-HORIZON and SEC-C3; one anchor each) ───────
-- Each anchor and its replacement are dollar-quoted, so the text a body holds after the splice is written here verbatim. A second apply
-- finds every replacement already in place and the anchor gone (its post pin, §0), and moves nothing.
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (1) the edge's cut: the session's next carry
    (1, 'public.hr_hunt_member_read(public.hunt_sessions)',
     $a$    'change_to', p_s.change_to,
$a$,
     $b$    'change_to', p_s.change_to,
    -- CARRY-HORIZON (1129-carry-horizon.sql): the instant the session's next mid-hunt carry lands (hunt_sessions.carry_at, the earliest
    -- hunt_bag_pending line); the edge cuts a window there (hunt-settle.js carryStopMs), so it joins at its first swing on both doors.
    'carry_at_ms', case when p_s.carry_at is null then null else ceil(extract(epoch from p_s.carry_at) * 1000)::bigint end,
$b$),
    -- (2) SEC-C3: the bounds that read the hero, read before this window's credit
    (2, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$  -- (3) THE VALUE HALF: hr_apply, every row it writes stamped with the session.
  perform set_config('hr.hunt_session', p_session::text, true);
$a$,
     $b$  -- SEC-C3 (1129-carry-horizon.sql; Security review 2026-12-04 part C, C-3): THE BOUNDS THAT READ THE HERO read it BEFORE this window's
  -- credit: the Danger scale's Level XP ceiling (hr_danger_bound, the hero's Level and the two under it, off player_state.level_xp: still
  -- v_lx0 here) and the magic bound's max mana (hr_vitals_of). Read after hr_apply, a forged Level XP credit lifted its own ceiling.
  v_win := floor(extract(epoch from (v_to - v_s.settled_to)) * 1000)::bigint;
  if v_dz is not null then
    v_dz := public.hr_danger_bound(p_instance, p_user, p_slot, v_win);
  end if;
  v_vit := public.hr_vitals_of(p_user, p_slot);
  -- (3) THE VALUE HALF: hr_apply, every row it writes stamped with the session.
  perform set_config('hr.hunt_session', p_session::text, true);
$b$),
    (3, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$  v_vit := public.hr_vitals_of(p_user, p_slot);
  v_mana := (v_vit->>'max_mana')::bigint;
$a$,
     $b$  -- SEC-C3: v_vit was read before the credit (above).
  v_mana := (v_vit->>'max_mana')::bigint;
$b$),
    (4, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$  if v_dz is not null then
    v_dz := public.hr_danger_bound(p_instance, p_user, p_slot, v_win);
    if v_dz is not null then
      v_vb_gold := greatest(v_vb_gold, ceil(v_vb_gold * (v_dz->>'coin_pm')::numeric / 1000.0)::bigint);
      v_vb_xp := greatest(v_vb_xp, ceil(v_vb_xp * (v_dz->>'hp_pm')::numeric / 1000.0)::bigint, (v_dz->>'level_xp_max')::bigint);
    end if;
  end if;
$a$,
     $b$  -- SEC-C3: v_dz is hr_danger_bound's answer, read before the credit (above); null off the scale and on a tier hunt.
  if v_dz is not null then
    v_vb_gold := greatest(v_vb_gold, ceil(v_vb_gold * (v_dz->>'coin_pm')::numeric / 1000.0)::bigint);
    v_vb_xp := greatest(v_vb_xp, ceil(v_vb_xp * (v_dz->>'hp_pm')::numeric / 1000.0)::bigint, (v_dz->>'level_xp_max')::bigint);
  end if;
$b$)) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement and the old text is gone
    -- (first: several replacements keep their anchor inside them, so a body holding the replacement is a second apply whatever the count)
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'CARRY-HORIZON splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
do $chk$
declare
  c_a  constant uuid := '000000c1-0000-4000-a000-000011290001';   -- the hunter
  k    constant text := '000000c1-0000-4000-b000-0000';
  v    jsonb; v_fn text; v_md5 text; v_src text;
  v_hunt text; v_sup text; v_sid uuid; v_at timestamptz; v_inv bigint; v_bag bigint; v_loaded bigint; v_n int;
begin
  -- (a) the grants: the carry is the signed-in client's alone; the landing and both spliced bodies are no client's; the pending table
  --     takes no client write; hygiene STRICT is green
  if has_function_privilege('anon', 'public.hr_hunt_restock(integer,text,bigint,uuid)', 'execute')
     or has_function_privilege('service_role', 'public.hr_hunt_restock(integer,text,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_hunt_restock(integer,text,bigint,uuid)', 'execute')
     or exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                 where p.oid = 'public.hr_hunt_restock(integer,text,bigint,uuid)'::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
    raise exception 'VERIFY(a): hr_hunt_restock''s grants are wrong'; end if;
  foreach v_fn in array array['public.hr_hunt_carry_land()', 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
                              'public.hr_hunt_member_read(public.hunt_sessions)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then
      raise exception 'VERIFY(a): a client role executes %', v_fn; end if;
  end loop;
  if has_table_privilege('authenticated', 'public.hunt_bag_pending', 'insert') or has_table_privilege('authenticated', 'public.hunt_bag_pending', 'update')
     or has_table_privilege('authenticated', 'public.hunt_bag_pending', 'delete') or has_table_privilege('anon', 'public.hunt_bag_pending', 'select')
     or not (select relrowsecurity from pg_class where oid = 'public.hunt_bag_pending'::regclass) then
    raise exception 'VERIFY(a): hunt_bag_pending is client-writable, anon-readable or not under RLS'; end if;
  perform public.hr_assert_grant_hygiene(true);
  -- (b) every body is its post pin, and SEC-C3's order holds: both bounds that read the hero come before hr_apply
  for v_fn, v_md5 in select * from (values
    ('public.hr_hunt_restock(integer,text,bigint,uuid)', 'f2a2dd5855932c97d1e8a44dd6c150c0'),
    ('public.hr_hunt_member_read(public.hunt_sessions)', 'deabd8403b522284568459538b4fc566'),
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', '02d5643275169698d4da788ec631c493')) t(f, m) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure) is distinct from v_md5 then
      raise exception 'VERIFY(b): % did not land on its post pin % (md5 %)', v_fn, v_md5,
        (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure); end if;
  end loop;
  select prosrc into v_src from pg_proc where oid = 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)'::regprocedure;
  if strpos(v_src, 'public.hr_danger_bound(') = 0 or strpos(v_src, 'public.hr_vitals_of(') = 0
     or strpos(v_src, 'public.hr_danger_bound(') > strpos(v_src, 'public.hr_apply(')
     or strpos(v_src, 'public.hr_vitals_of(') > strpos(v_src, 'public.hr_apply(')
     or (length(v_src) - length(replace(v_src, 'public.hr_danger_bound(', ''))) / length('public.hr_danger_bound(') <> 1
     or (length(v_src) - length(replace(v_src, 'public.hr_vitals_of(', ''))) / length('public.hr_vitals_of(') <> 1 then
    raise exception 'VERIFY(b): hr_hunt_apply_member reads a bound that reads the hero after hr_apply (or twice)'; end if;

  -- (c) THE PROBE: a hero hunting the lowest ground carries a kind it did not pack; nothing joins the hunt bag until lands_at
  update public.hr_hunt_config set enabled = true where id;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  select item_id into v_sup from public.hr_hunt_supplies order by item_id limit 1;
  if v_hunt is null or v_sup is null then raise exception 'VERIFY(c)-harness: no ground or no supply'; end if;
  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1129 §5 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'VERIFY(c)-harness: hr_create_character refused: %', v; end if;
  delete from public.player_inventory where user_id = c_a and slot = 0;
  insert into public.player_inventory (user_id, slot, item_id, qty) values (c_a, 0, v_sup, 30);
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '00001129')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c)-harness: enter refused: %', v; end if;
  v_sid := (v->'session'->>'id')::uuid;
  v := public.hr_hunt_restock(0, v_sup, 7, (k || '00011291')::uuid);
  v_at := public.hr_hunt_lever_at(c_a, 0);
  if coalesce(v->>'ok', '') <> 'true' or (v->>'pending')::bigint <> 7 or (v->>'have')::bigint <> 23 or (v->>'left')::bigint <> 0 then
    raise exception 'VERIFY(c): the carry answered %', v; end if;
  if exists (select 1 from public.hunt_bag where session_id = v_sid and item_id = v_sup)
     or (select count(*) from public.hunt_bag_pending where session_id = v_sid) <> 1
     or (select lands_at from public.hunt_bag_pending where session_id = v_sid) is distinct from (v->>'lands_at')::timestamptz
     or (select carry_at from public.hunt_sessions where id = v_sid) is distinct from (v->>'lands_at')::timestamptz
     or (v->>'lands_at')::timestamptz < now() + interval '32 seconds'
     or (v->>'lands_at')::timestamptz < v_at or (v->>'lands_at')::timestamptz >= v_at + interval '1 millisecond'
     or date_trunc('milliseconds', (v->>'lands_at')::timestamptz) is distinct from (v->>'lands_at')::timestamptz then
    raise exception 'VERIFY(c): the carry joined the hunt bag at the press, or its line does not land at the seed horizon (% vs %)', v->'lands_at', v_at; end if;
  if (public.hr_hunt_member_read((select s from public.hunt_sessions s where s.id = v_sid))->>'carry_at_ms')::bigint
     <> ceil(extract(epoch from (v->>'lands_at')::timestamptz) * 1000)::bigint
     or (public.hr_hunt_member_read((select s from public.hunt_sessions s where s.id = v_sid))->'bag') ? v_sup then
    raise exception 'VERIFY(c): the member read hands the carry to a window or names no cut'; end if;
  -- (d) a settle short of lands_at lands nothing; one that reaches it lands the line whole
  update public.hunt_sessions set settled_to = (v->>'lands_at')::timestamptz - interval '1 millisecond' where id = v_sid;
  if exists (select 1 from public.hunt_bag where session_id = v_sid and item_id = v_sup) then
    raise exception 'VERIFY(d): a window starting before lands_at holds the carry'; end if;
  update public.hunt_sessions set settled_to = (v->>'lands_at')::timestamptz where id = v_sid;
  if (select qty_left from public.hunt_bag where session_id = v_sid and item_id = v_sup) is distinct from 7::bigint
     or (select qty_loaded from public.hunt_bag where session_id = v_sid and item_id = v_sup) is distinct from 7::bigint
     or exists (select 1 from public.hunt_bag_pending where session_id = v_sid)
     or (select carry_at from public.hunt_sessions where id = v_sid) is not null then
    raise exception 'VERIFY(d): the window starting at lands_at does not hold the carry whole'; end if;
  -- (e) a second carry, then an end before it lands: it comes home whole, the bag side of the journal balances to the hunt bag
  v := public.hr_hunt_restock(0, v_sup, 5, (k || '00011292')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (v->>'left')::bigint <> 7 or (v->>'pending')::bigint <> 5 then
    raise exception 'VERIFY(e): the second carry answered %', v; end if;
  select qty into v_inv from public.player_inventory where user_id = c_a and slot = 0 and item_id = v_sup;
  perform public.hr_hunt_close(v_sid, 'left', now(), true);
  if (select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = v_sup) is distinct from v_inv + 5 + 7
     or exists (select 1 from public.hunt_bag_pending where session_id = v_sid)
     or (select carry_at from public.hunt_sessions where id = v_sid) is not null then
    raise exception 'VERIFY(e): the end did not bring the carry home whole (bag %, want %)',
      (select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = v_sup), v_inv + 12; end if;
  select coalesce(sum(qty), 0) into v_bag from public.player_ledger where session_id = v_sid and kind = 'hunt' and meta->>'side' = 'bag' and item_id = v_sup;
  if v_bag <> 0 then raise exception 'VERIFY(e): the ended hunt''s bag journal holds % units, not 0', v_bag; end if;
  select count(*) into v_n from public.player_ledger where user_id = c_a and slot = 0 and intent = 'hunt_return' and item_id = v_sup and session_id = v_sid and qty = -5;
  if v_n <> 1 then raise exception 'VERIFY(e): the pending line came home with % hunt_return rows of -5, not 1', v_n; end if;
  raise exception 'CARRY-HORIZON-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'CARRY-HORIZON-PROBE-ROLLBACK' then raise; end if;
end $chk$;
