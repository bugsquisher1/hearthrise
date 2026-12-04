-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1129-gm-wall-shared.sql — NOTHING A GAME MASTER IS GRANTED REACHES A SHARED NUMBER, THE DOOR NAMES ONLY LIVE VERBS,
--   AND A GAME MASTER'S MODERATION HAS A DAY'S BOUND AND A PAGE (lane/sec-fix-e, backend-architect, 2026-12-04; the pre-EA Security review
--   part E, .claude/coordination/security-review-2026-12-04/part-e.md, findings E-1, E-4 and E-5).
--
-- STATUS: supabase/migration-notes/1129-gm-wall-shared.sql.json (STAGED until the Coordinator applies it). ON THE EA SECURITY LIST (S-57).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1014-works-goal-sized.sql (hr_weekly_actives_count), 1043-hearthrise.sql
--   (hr_hearth_fire_fold), 1032-approved-cuts.sql (link 25 of the detector, this file's base) and 1036-four-starter-slots.sql (which dropped
--   hr_buy_hero_slot and left its door row). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--   EDGE: none (no engine file moves; set_activity's fuel run is unchanged, the fold that reads it is SQL). CLIENT: none needed (a capped
--   power answers `day_limit`, which src/data/refusal-words.js already words).
--
-- ── WHAT WAS WRONG (part E, each CONFIRMED on the replayed chain end) ─────────────────────────────────────────────────────
-- E-1 (Medium). A Game Master grants itself bones (hr_gm_grant_item, on the door's list), burns them on its own hero through the edge's
--   set_activity fuel run (the engine path, which the PostgREST door does not see), and hr_hearth_fire_fold folds that craft row into the
--   Great Hearth's fire like any player's: the fire sizes the world's Level XP window (hr_live_xp_windows, event `hearthrise`), so a grant
--   reached every hero's XP rate. Probe e1-gm-fire.mjs: the GM's 1,000 bones moved the fire 0 to 1,000, identical to a player's control.
--   hr_weekly_actives_count (the fire's goal and every sized Town Works goal) also counted the walled account.
-- E-4 (Low). hr_gm_wall_allow still named hr_buy_hero_slot, dropped by 1036. The door admits an RPC BY NAME, so a later file re-creating
--   that name would have opened to a GM unreviewed. Nothing checked that the list names live verbs.
-- E-5 (Low). Ban, mute and stop were held to 60 a minute (the shared gm:act bucket) with no day bound and nobody told: a stolen GM session
--   could ban thousands an hour before anyone noticed. (A second factor is Tyler's account step, so it is SPECIFIED below, not coded.)
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- THE SWEEP (E-1's class, every world or shared aggregate a player reads, at the chain end): the only two that read a walled account's
--   input were the fold and the count, both fixed here. Every other is walled already or reads no GM input: the boards, the mode boards
--   and the Works plaque's lead read hr_lb_hidden (GM-W-BOARDS); the Works totals and gifts, Gold Given, the shows, the Hearth's flames and
--   bursts, world finds and notices, the market, chat, friends, parties, clans and called rooms carry a row lock (GM-W-*); the Hearthfind
--   ordinal is never reached (the engine rolls no Hearthfind for a walled hero, GM-W-FINDS); faction standing, hunt bests, the danger and
--   gold estimates are per account or per party (a GM never sits in a real party); the boss mark (hr_hearth_fire_boss_mark) has no caller
--   on the chain (13-security-list S-57 carries the rule for FB-13). The players-online count counts a GM's heroes as online: true, it moves
--   no value and gates nothing, so it is left (S-57).
-- hr_hearth_fire_fold(p_upto)        RESTATED WHOLE. TWO LOCKS, either alone holds: (1) the journal's fuel rows of a walled account are
--                                    never read (`not exists hr_gm_accounts`), (2) the fold adds to the fire only what a day row WROTE
--                                    (get diagnostics), and hr_hearth_fire_day carries the row lock below, so a walled account's day
--                                    row is dropped quietly and adds nothing. Everything else is 1043's body, line for line. Still
--                                    owner-only (the minute's cron and the lighting call it).
-- hr_weekly_actives_count(p_users)   RESTATED WHOLE. Both arms skip a walled account. Owner-only, stable, once a UTC day per reader.
-- trigger hr_gm_wall on hr_hearth_fire_day, before insert or update: hr_gm_wall_quiet (the server's own row about a walled account goes
--                                    nowhere and never fails its writer: the fold runs inside the minute's cron).
-- hr_gm_wall_allow                   the dead row hr_buy_hero_slot leaves.
-- hr_assert_grant_hygiene(p_strict)  LINK 26 of the detector, DERIVED (tools/derive-grant-hygiene.mjs, base 1032's link 25), four
--                                    insertions: check (10) `gm_door_dead_names`, every name on the GM's door list that is not a public
--                                    function `authenticated` can execute; STRICT (the nightly hr-grant-hygiene cron and every apply raise
--                                    on it). A file that drops or closes a listed verb deletes its row in the same file.
-- hr_gm_open(...)                    RESTATED WHOLE (the one door of every power), adding THE MODERATION BOUND after the replay check,
--                                    under the GM's own advisory lock: ban 50, mute 100, stop 100 ok answers a GM a UTC day (counted
--                                    from the append-only hr_gm_log); at the bound the power answers {ok:false, error:'day_limit',
--                                    per_day} through hr_gm_close (journalled) and files ONE critical maintenance_alerts row a GM a verb
--                                    a day (`gm-day-cap:<gm>:<verb>:<day>`); a 21st moderation act (ban, mute, stop, unban, unmute) in
--                                    an hour files ONE critical row a GM an hour (`gm-burst:<gm>:<hour>`) and goes on. The alert relay
--                                    (2027-02-22-alert-relay.sql) pages a person on critical. The numbers are Security's bounds, moved
--                                    only by a migration. Grants keep their own clamps (gold, items, a Level), unchanged.
-- hr_gm_action_day                   NEW VIEW, security_invoker, no client or engine privilege: each GM's ok and refused answers by verb
--                                    and UTC day, the Coordinator's read (service role or the token's SQL).
--
-- ── THE SECOND FACTOR, SPECIFIED AND SWITCHED OFF (E-5; Tyler enrols the GM account in Supabase MFA first) ──────────────────
-- Not code until Tyler enrols the account (13-security-list N-16). The exact change, one later file:
--   (1) hr_feature_switches row ('gm_mfa', 'off'); armed by `update hr_feature_switches set scope = 'all' where switch_id = 'gm_mfa'`.
--   (2) hr_gm_open gains `p_aal text default null`; directly after the hr_gm_accounts row is found, before the advisory lock:
--         if public.hr_feature_on('gm_mfa', p_actor)
--            and coalesce(p_aal, auth.jwt()->>'aal', '') <> 'aal2' then
--           return public.hr_gm_close(p_actor, p_verb, p_target, p_slot, public.hr_gm_reason(p_reason), p_idem,
--                                     jsonb_build_object('ok', false, 'error', 'needs_mfa'));
--         end if;
--       PostgREST powers read the request's own verified JWT (auth.jwt(), the `aal` claim Supabase signs); p_aal is never a client value.
--   (3) THE ENGINE'S STOP: hr_gm_stop_gate(p_gm, p_user, p_slot, p_reason, p_idem, p_aal text) passes p_aal on; supabase/functions/
--       hr-accrue/jwt.js verifyJwt returns the VERIFIED payload's `aal` beside the subject, index.ts hands it to runGmStop, and gm-stop.js
--       binds it as GM_GATE_SQL's $6. hr_engine stays the only caller of the gate.
--   (4) The GM window words `needs_mfa` ("Second factor needed") and runs supabase.auth.mfa.challengeAndVerify, which raises the session
--       to aal2. Guard: tests/gm-tools.mjs GM-MFA (a GM at aal1 is refused every power by the door and the gate; at aal2 admitted).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- THE FOLD runs under the fire's row lock (as before); its two new terms read hr_gm_accounts (a row only a migration writes). A GM row
--   added while a fold runs is read by the next minute's; no lock order changes. THE BOUND is counted after hr_gm_open takes the GM's own
--   advisory lock (hr:gm:<uid>), which every power and the engine's stop take first, so two presses of one GM are serialised: the bound
--   cannot be overrun by a race, and a replayed key answers its stored result before the bound is read (a replay is never refused). The
--   alert's ref is unique (on conflict do nothing): one row an hour or a day, however many presses. A second apply restates the same bodies
--   (§0 accepts this file's own pins), re-creates the trigger and the view, deletes nothing more: byte-identical. §4 is rolled back.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No new client door: no new RPC, no grant. Stricter everywhere: a walled account's fuel and activity no longer reach the fire or a goal;
--   the door's list loses a dead name and can no longer keep one; each moderation power has a day's bound and pages a person. The view is
--   readable by no request role. ON THE EA SECURITY LIST (S-57): the review checks the two locks of the fold, the bound under a race, and
--   that the alert's ref cannot be forged (no client writes maintenance_alerts).
--
-- ── COST AT 100x (2,000 accounts) ────────────────────────────────────────────
-- The fold: one hash anti-join to hr_gm_accounts (a handful of rows) per minute's slice, one row-trigger probe per account-day row it
--   writes (at most one an account a day it burns). The count: two anti-joins once a UTC day. A moderation press: two index range counts
--   on hr_gm_log (actor, verb, at). No new rows but the alert's (at most one an hour a GM). Nothing per tick or per settle.
-- REVERSIBLE: restate 1043's fold, 1014's count and 2027-03-13-gm-tools.sql's hr_gm_open (§0's pre pins), restate 1032's detector,
--   `drop trigger hr_gm_wall on public.hr_hearth_fire_day`, `drop view public.hr_gm_action_day`. The door row stays gone (it named nothing).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each body is the image this file was written against or this file's own (a second apply): md5 of prosrc with carriage returns removed.
-- Any other body is a concurrent restatement: refuse, never silently revert it (re-derive this file from it).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.hr_gm_accounts') is null or to_regclass('public.hr_gm_log') is null or to_regclass('public.hr_gm_wall_allow') is null
     or to_regprocedure('public.hr_gm_wall_quiet()') is null or to_regprocedure('public.hr_gm_close(uuid,text,uuid,integer,text,uuid,jsonb)') is null then
    raise exception 'PRECONDITION: 2027-03-13-gm-tools.sql first (the wall, the log, the door''s list)'; end if;
  if to_regclass('public.hr_hearth_fire') is null or to_regclass('public.hr_hearth_fire_day') is null then
    raise exception 'PRECONDITION: 1043-hearthrise.sql first (the fire and its day rows)'; end if;
  if to_regclass('public.maintenance_alerts') is null or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null then
    raise exception 'PRECONDITION: the alert table and the UTC day are absent'; end if;
  for v_r in select * from (values
    ('public.hr_hearth_fire_fold(timestamp with time zone)', '7f66d6b402a00631b3ac1a992cde6f4b', 'b58d6cb3662e807f1caf5af1a33a9c97'),
    ('public.hr_weekly_actives_count(uuid[])',             'edfc32d07533e31eb01ec1c8c1cea7bf', '2f253314b3322ef81cfc1ac61469dc11'),
    ('public.hr_gm_open(uuid,text,uuid,integer,text,uuid)', 'fb11acef2be25ad8d9fb1a7aa8fbb497', '0c5bfb659fcb6df18e16ef06f66ae511'),
    ('public.hr_assert_grant_hygiene(boolean)',            'ff3721ec86ea75bb206eb51471450961', '1d7b551f96f62932740fcefbfe73c866')) t(fn, pre, own) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.own then
      raise exception 'PIN: % is neither its pre-image (%) nor this file''s image (%): md5 % - another file moved it, re-derive', v_r.fn, v_r.pre, v_r.own, v_md5;
    end if;
  end loop;
end $mig$;

-- ── §1 E-1: THE FIRE AND THE GOALS READ NO WALLED ACCOUNT ────────────────────
-- THE FOLD: the journal's fuel rows in (folded_to, p_upto] into the fire, each account's UTC day capped; returns the fuel added.
-- Takes the fire's row lock itself (a caller already holding it re-enters).
create or replace function public.hr_hearth_fire_fold(p_upto timestamptz)
returns bigint language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  r public.hr_hearth_fire_rule%rowtype; f public.hr_hearth_fire%rowtype; v_to timestamptz; v_cap bigint;
  b record; v_old bigint; v_new bigint; v_added bigint := 0; v_next record; v_wrote int;
begin
  -- HEARTHRISE (1043-hearthrise.sql): the one fold. Fuel only: an artisan settle of a fuel_<item> recipe on inner_flame (the items it
  -- burnt) and a named burn (the rule's named_fuel). Never gold, never a client number.
  -- GM-WALL-SHARED (1129-gm-wall-shared.sql), Security part E-1: the fire sizes every hero's Level XP, so a Game Master's fuel (its
  -- grants burnt on its own hero) never reaches it. TWO LOCKS, either alone holds: a walled account's rows are not read, and the fire
  -- gains only what a day row wrote (hr_hearth_fire_day's row lock drops a walled account's row quietly).
  select * into r from public.hr_hearth_fire_rule where id;
  select * into f from public.hr_hearth_fire where id for update;
  if r.id is null or f.id is null then return 0; end if;
  v_to := least(coalesce(p_upto, now()), now());
  v_cap := r.day_cap_shares::bigint * r.per_active_day;
  if v_to > f.folded_to then
    for b in
      select l.user_id, (l.at at time zone 'UTC')::date as day,
             sum(case when l.intent like 'hearth\_burn:%' then r.named_fuel::bigint
                      else greatest(0, -coalesce((l.meta->'delta'->'i'->>substr(l.meta->>'recipe', 6))::bigint, 0)) end)::bigint as fuel
        from public.player_ledger l
       where l.at > f.folded_to and l.at <= v_to and l.kind = 'craft' and l.user_id is not null
         and ((l.intent = 'accrue' and l.meta->>'skill' = 'inner_flame' and l.meta->>'recipe' like 'fuel\_%')
              or l.intent like 'hearth\_burn:%')
         and not exists (select 1 from public.hr_gm_accounts g where g.user_id = l.user_id)
       group by 1, 2
       order by 1, 2
    loop
      continue when b.fuel <= 0;
      select d.fuel into v_old from public.hr_hearth_fire_day d where d.user_id = b.user_id and d.day = b.day;
      v_old := coalesce(v_old, 0);
      v_new := least(v_cap, v_old + b.fuel);
      if v_new > v_old then
        insert into public.hr_hearth_fire_day as d (user_id, day, fuel) values (b.user_id, b.day, v_new)
          on conflict (user_id, day) do update set fuel = excluded.fuel;
        get diagnostics v_wrote = row_count;
        if v_wrote > 0 then v_added := v_added + (v_new - v_old); end if;
      end if;
    end loop;
  end if;
  -- the weekly actives, once a UTC day (1014's one definition); the goal the next lighting reads
  if f.actives_day is distinct from (now() at time zone 'UTC')::date then
    f.actives := least(public.hr_weekly_actives_count(null), 1000000);
    f.actives_day := (now() at time zone 'UTC')::date;
  end if;
  select * into v_next from public.hr_hearthrise_next(now());
  update public.hr_hearth_fire
     set fuel = fuel + v_added, folded_to = greatest(folded_to, v_to), folded_at = now(),
         actives = f.actives, actives_day = f.actives_day,
         goal = public.hr_hearth_fire_goal(since, coalesce(v_next.starts, now()), f.actives)
   where id;
  return v_added;
end $fn$;
revoke all on function public.hr_hearth_fire_fold(timestamptz) from public, anon, authenticated, service_role;

-- A WEEKLY ACTIVE ACCOUNT (1014's one definition): an account any of whose heroes entered a hunt in the last 7 days or holds a job it
-- started in the last 7 days. GM-WALL-SHARED (1129-gm-wall-shared.sql), Security part E-1: never a walled Game Master account, whose
-- activity would size the fire's goal and every sized Town Works goal for everyone.
create or replace function public.hr_weekly_actives_count(p_users uuid[] default null)
returns int language sql stable security definer set search_path = public, pg_catalog as $fn$
  select count(*)::int from (
    select h.user_id from public.hunt_sessions h
     where h.entered_at > now() - interval '7 days' and h.entered_at <= now()
       and (p_users is null or h.user_id = any (p_users))
       and not exists (select 1 from public.hr_gm_accounts g where g.user_id = h.user_id)
    union
    select ps.user_id from public.player_state ps
     where ps.active_kind <> 'idle' and ps.active_since > now() - interval '7 days' and ps.active_since <= now()
       and (p_users is null or ps.user_id = any (p_users))
       and not exists (select 1 from public.hr_gm_accounts g where g.user_id = ps.user_id)
  ) a
$fn$;
revoke all on function public.hr_weekly_actives_count(uuid[]) from public, anon, authenticated, service_role;

-- THE FIRE'S DAY ROW IS WALLED: the server's own row about a walled account goes nowhere and never fails the fold (gm-tools' quiet lock).
create or replace trigger hr_gm_wall before insert or update on public.hr_hearth_fire_day
  for each row execute function public.hr_gm_wall_quiet();

do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hearth_fire_fold(timestamptz) from %I', v_role);
      execute format('revoke all on function public.hr_weekly_actives_count(uuid[]) from %I', v_role);
    end if;
  end loop;
end $mig$;

-- ── §2 E-4: THE DOOR NAMES ONLY LIVE VERBS ───────────────────────────────────
-- 1036-four-starter-slots.sql dropped hr_buy_hero_slot (a hero slot is no longer bought) and left its row: the door admits by name.
delete from public.hr_gm_wall_allow where rpc = 'hr_buy_hero_slot';

-- THE DETECTOR, LINK 26: tools/derive-grant-hygiene.mjs extracts 1032-approved-cuts.sql's body (link 25) and INSERTS check (10)
-- gm_door_dead_names (a declaration, the check, its report key, its strict term). Insertions only: the declared-removals list in
-- tests/run-sql-tests.mjs PART 1f-ii is empty for this link.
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

-- ── §3 E-5: THE MODERATION BOUND, THE PAGE AND THE COUNT ─────────────────────
-- THE AUTHORITY. Every power's first statement. NULL: this is the GM, go on. Anything else is the answer to return.
create or replace function public.hr_gm_open(p_actor uuid, p_verb text, p_target uuid, p_slot int, p_reason text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_ban_day  constant int := 50;
  c_mute_day constant int := 100;
  c_stop_day constant int := 100;
  c_burst    constant int := 20;
  v_result jsonb; v_found boolean; v_cap int; v_n int; v_day text;
begin
  if p_actor is null then return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  perform public.hr_access_check();
  if not exists (select 1 from public.hr_gm_accounts g where g.user_id = p_actor) then
    -- Bounded, so a stranger cannot fill the journal. The answer never changes.
    if public.hr_rate_ok(p_actor, 'gm:refused', 10, interval '1 minute') then
      insert into public.hr_gm_log (actor, verb, target_user, target_slot, reason, outcome)
      values (p_actor, p_verb, p_target, p_slot, public.hr_gm_reason(p_reason), 'refused');
    end if;
    return jsonb_build_object('ok', false, 'error', 'refused');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:' || p_actor::text, 0));
  if p_idem is not null then
    select l.result, true into v_result, v_found from public.hr_gm_log l where l.actor = p_actor and l.idem = p_idem;
    if v_found then return coalesce(v_result, jsonb_build_object('ok', false, 'error', 'refused')); end if;
  end if;
  -- GM-WALL-SHARED (1129-gm-wall-shared.sql), Security part E-5: THE MODERATION BOUND. Ban, mute and stop act on another player: each is
  -- held to a UTC day's ok answers a Game Master, counted from the append-only log under the lock just taken (two presses cannot both
  -- pass). A burst of moderation in an hour pages a person (the relay reads critical rows) and goes on. One alert row a GM an hour, and
  -- one a GM a verb a day: the ref is unique.
  if p_verb in ('ban', 'mute', 'stop', 'unban', 'unmute') then
    v_day := to_char(now() at time zone 'UTC', 'YYYY-MM-DD');
    v_cap := case p_verb when 'ban' then c_ban_day when 'mute' then c_mute_day when 'stop' then c_stop_day end;
    if v_cap is not null then
      select count(*) into v_n from public.hr_gm_log l
       where l.actor = p_actor and l.verb = p_verb and l.outcome = 'ok' and l.at >= public.hr_utc_day_start(now());
      if v_n >= v_cap then
        insert into public.maintenance_alerts (source, ref, severity, message, detail)
        values ('gm', 'gm-day-cap:' || p_actor::text || ':' || p_verb || ':' || v_day, 'critical',
                format('A Game Master reached the day''s bound of %s %s answers: refused until 00:00 UTC. If that was not you, sign the GM account out everywhere and change its password.', v_cap, p_verb),
                jsonb_build_object('actor', p_actor, 'verb', p_verb, 'per_day', v_cap, 'day', v_day))
        on conflict (ref) do nothing;
        return public.hr_gm_close(p_actor, p_verb, p_target, p_slot, public.hr_gm_reason(p_reason), p_idem,
                                  jsonb_build_object('ok', false, 'error', 'day_limit', 'per_day', v_cap));
      end if;
    end if;
    select count(*) into v_n from public.hr_gm_log l
     where l.actor = p_actor and l.verb in ('ban', 'mute', 'stop', 'unban', 'unmute') and l.outcome = 'ok' and l.at > now() - interval '1 hour';
    if v_n >= c_burst then
      insert into public.maintenance_alerts (source, ref, severity, message, detail)
      values ('gm', 'gm-burst:' || p_actor::text || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
              format('A Game Master made %s moderation acts in an hour (ban, mute, stop, unban, unmute). If that was not you, sign the GM account out everywhere and change its password.', v_n + 1),
              jsonb_build_object('actor', p_actor, 'verb', p_verb, 'hour_acts', v_n + 1))
      on conflict (ref) do nothing;
    end if;
  end if;
  return null;
end $fn$;
revoke all on function public.hr_gm_open(uuid, text, uuid, integer, text, uuid) from public, anon, authenticated, service_role;

do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_gm_open(uuid, text, uuid, integer, text, uuid) from %I', v_role);
    end if;
  end loop;
end $mig$;

-- THE COUNT, for the Coordinator: each Game Master's answers by verb and UTC day. The log is append-only; this only groups it.
create or replace view public.hr_gm_action_day with (security_invoker = true) as
  select l.actor, (l.at at time zone 'UTC')::date as day, l.verb,
         count(*) filter (where l.outcome = 'ok')::int as ok,
         count(*) filter (where l.outcome = 'refused')::int as refused
    from public.hr_gm_log l
   group by 1, 2, 3;
comment on view public.hr_gm_action_day is
  '1129-gm-wall-shared.sql: each Game Master''s ok and refused answers by verb and UTC day (hr_gm_log grouped). No request role reads it.';
do $mig$
declare v_role text;
begin
  revoke all on public.hr_gm_action_day from public;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on public.hr_gm_action_day from %I', v_role);
    end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: each restated body is this file's image, definer, pinned search_path, owner-only; the day row's lock stands; the view
--     reaches no request role; the dead door row is gone and the detector, STRICT, is clean with its new list empty
-- (b) ★ E-1, THE REVIEW'S REPRO: a Game Master's fuel run and named burn and a player's fuel run journalled in one slice: the fold adds the
--     player's fuel only, writes no GM day row, and with the row lock switched off still skips the GM; a GM day row written by any path is
--     dropped quietly while a player's stands; a GM on a town job is no weekly active, a player on one is
-- (c) E-4: a name planted on the door with no client verb behind it reads gm_door_dead_names and the strict detector raises
-- (d) E-5: at 49 ok bans today a 50th goes through, a 51st answers day_limit, moves no ban, journals a refused row and files one
--     critical day-cap alert; after 20 moderation acts in an hour the next files one critical burst alert, the one after files no second;
--     the view counts the day
do $chk$
declare
  c_g constant uuid := '000000d7-0000-4000-a000-00000011291a';   -- the Game Master
  c_p constant uuid := '000000d7-0000-4000-a000-00000011291b';   -- a player
  c_t constant uuid := '000000d7-0000-4000-a000-00000011291c';   -- the player the Game Master moderates
  v_at constant timestamptz := date_trunc('second', now()) - interval '7 minutes 13.000417 seconds';   -- one instant the slice holds
  v jsonb; v_n bigint; v_raised boolean;
  f text;
begin
  -- (a)
  foreach f in array array['public.hr_hearth_fire_fold(timestamp with time zone)', 'public.hr_weekly_actives_count(uuid[])',
                           'public.hr_gm_open(uuid,text,uuid,integer,text,uuid)', 'public.hr_assert_grant_hygiene(boolean)'] loop
    if not (select p.prosecdef and p.proconfig @> array['search_path=public, pg_catalog'] from pg_proc p where p.oid = f::regprocedure)
       or has_function_privilege('anon', f, 'execute') or has_function_privilege('authenticated', f, 'execute')
       or has_function_privilege('service_role', f, 'execute')
       or (exists (select 1 from pg_roles where rolname = 'hr_engine') and has_function_privilege('hr_engine', f, 'execute')) then
      raise exception 'gm-wall-shared §4(a): % is not an owner-only definer with a pinned search_path', f; end if;
  end loop;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hearth_fire_fold(timestamp with time zone)'::regprocedure) <> 'b58d6cb3662e807f1caf5af1a33a9c97'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_weekly_actives_count(uuid[])'::regprocedure) <> '2f253314b3322ef81cfc1ac61469dc11'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_gm_open(uuid,text,uuid,integer,text,uuid)'::regprocedure) <> '0c5bfb659fcb6df18e16ef06f66ae511'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_assert_grant_hygiene(boolean)'::regprocedure) <> '1d7b551f96f62932740fcefbfe73c866' then
    raise exception 'gm-wall-shared §4(a): a restated body did not land on this file''s pin'; end if;
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'public.hr_hearth_fire_day'::regclass and t.tgname = 'hr_gm_wall' and not t.tgisinternal
                    and t.tgfoid = 'public.hr_gm_wall_quiet()'::regprocedure) then
    raise exception 'gm-wall-shared §4(a): hr_hearth_fire_day carries no row lock'; end if;
  foreach f in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = f)
       and has_table_privilege(f, 'public.hr_gm_action_day', 'select,insert,update,delete,truncate,references,trigger') then
      raise exception 'gm-wall-shared §4(a): % holds a privilege on hr_gm_action_day', f; end if;
  end loop;
  if exists (select 1 from public.hr_gm_wall_allow where rpc = 'hr_buy_hero_slot') then
    raise exception 'gm-wall-shared §4(a): the dead door row is still listed'; end if;
  v := public.hr_assert_grant_hygiene(true);
  if v->'gm_door_dead_names' is distinct from '[]'::jsonb then
    raise exception 'gm-wall-shared §4(a): the detector reads the door as %', v->'gm_door_dead_names'; end if;

  begin
    insert into auth.users (id) values (c_g), (c_p), (c_t) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_g, 'gm-wall-shared §4 probe'), (c_p, 'gm-wall-shared §4 probe'),
      (c_t, 'gm-wall-shared §4 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_g, 'gm-wall-shared §4 probe');   -- walled before it has a hero
    perform set_config('request.jwt.claim.sub', c_g::text, true);
    perform set_config('request.path', '/rpc/hr_create_character', true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'gm-wall-shared §4-harness: the GM''s hero refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_p::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'gm-wall-shared §4-harness: the player''s hero refused: %', v; end if;

    -- (b) one slice of the journal: the GM's fuel run (1,000 bones) and a named burn, the player's fuel run (1,000 bones). The slice is
    --     one instant (v_at), folded from a microsecond before it, so a real account's fuel journalled on production is never in it.
    delete from public.hr_hearth_fire_day where user_id in (c_g, c_p);
    update public.hr_hearth_fire set folded_to = v_at - interval '1 microsecond', fuel = 0 where id;
    insert into public.player_ledger (user_id, slot, kind, intent, at, meta) values
      (c_g, 0, 'craft', 'accrue', v_at, '{"skill": "inner_flame", "recipe": "fuel_bones", "delta": {"i": {"bones": -1000}}}'::jsonb),
      (c_g, 0, 'craft', 'hearth_burn:gm-wall-shared', v_at, '{}'::jsonb),
      (c_p, 0, 'craft', 'accrue', v_at, '{"skill": "inner_flame", "recipe": "fuel_bones", "delta": {"i": {"bones": -1000}}}'::jsonb);
    v_n := public.hr_hearth_fire_fold(v_at);
    if v_n <> 1000 or (select fuel from public.hr_hearth_fire where id) <> 1000
       or exists (select 1 from public.hr_hearth_fire_day where user_id = c_g)
       or (select fuel from public.hr_hearth_fire_day where user_id = c_p) is distinct from 1000::bigint then
      raise exception 'gm-wall-shared §4(b): the fold added % (fire %), GM day rows %, the player''s %', v_n, (select fuel from public.hr_hearth_fire where id),
        (select count(*) from public.hr_hearth_fire_day where user_id = c_g), (select fuel from public.hr_hearth_fire_day where user_id = c_p); end if;
    -- the predicate alone: the row lock off, the same slice folded again from a clean point
    alter table public.hr_hearth_fire_day disable trigger hr_gm_wall;
    delete from public.hr_hearth_fire_day where user_id in (c_g, c_p);
    update public.hr_hearth_fire set folded_to = v_at - interval '1 microsecond', fuel = 0 where id;
    v_n := public.hr_hearth_fire_fold(v_at);
    alter table public.hr_hearth_fire_day enable trigger hr_gm_wall;
    if v_n <> 1000 or exists (select 1 from public.hr_hearth_fire_day where user_id = c_g) then
      raise exception 'gm-wall-shared §4(b): with the row lock off the fold read the GM (added %)', v_n; end if;
    -- the row lock alone: a GM day row by any path is dropped, a player's stands. The fold above wrote the player's row on v_at's UTC day
    -- (yesterday's in a day's first seven minutes, today's after), so the probe accounts' rows go first and both rows land on that one
    -- day: no clock, no retry and no day boundary can meet a row already there.
    delete from public.hr_hearth_fire_day where user_id in (c_g, c_p);
    insert into public.hr_hearth_fire_day (user_id, day, fuel) values (c_g, (v_at at time zone 'UTC')::date, 363);
    insert into public.hr_hearth_fire_day (user_id, day, fuel) values (c_p, (v_at at time zone 'UTC')::date, 363);
    if exists (select 1 from public.hr_hearth_fire_day where user_id = c_g)
       or not exists (select 1 from public.hr_hearth_fire_day where user_id = c_p and day = (v_at at time zone 'UTC')::date and fuel = 363) then
      raise exception 'gm-wall-shared §4(b): the day row''s lock let a GM row stand or refused a player''s'; end if;
    -- the weekly actives: both on a town job
    update public.player_state set active_kind = 'artisan', active_id = 'fuel_bones', active_since = now() - interval '1 minute'
     where user_id in (c_g, c_p) and slot = 0;
    if public.hr_weekly_actives_count(array[c_g]) <> 0 or public.hr_weekly_actives_count(array[c_p]) <> 1
       or public.hr_weekly_actives_count(array[c_g, c_p]) <> 1 then
      raise exception 'gm-wall-shared §4(b): the weekly actives counted the GM (% / %)', public.hr_weekly_actives_count(array[c_g]),
        public.hr_weekly_actives_count(array[c_p]); end if;
    if (select count(*) from regexp_matches((select prosrc from pg_proc where oid = 'public.hr_weekly_actives_count(uuid[])'::regprocedure),
                                            'not exists \(select 1 from public\.hr_gm_accounts g', 'g')) <> 2 then
      raise exception 'gm-wall-shared §4(b): an arm of the weekly actives reads walled accounts'; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_g, c_p) and slot = 0;

    -- (c)
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_gm_wall_shared_probe', 'gm-wall-shared §4 probe: no verb');
    v := public.hr_assert_grant_hygiene(false);
    if v->'gm_door_dead_names' is distinct from '["hr_gm_wall_shared_probe"]'::jsonb then
      raise exception 'gm-wall-shared §4(c): the detector read a planted dead name as %', v->'gm_door_dead_names'; end if;
    v_raised := false;
    begin perform public.hr_assert_grant_hygiene(true); exception when others then v_raised := sqlerrm like 'GRANT HYGIENE FAILED%hr_gm_wall_shared_probe%'; end;
    if not v_raised then raise exception 'gm-wall-shared §4(c): the strict detector passed a dead name on the door'; end if;
    delete from public.hr_gm_wall_allow where rpc = 'hr_gm_wall_shared_probe';

    -- (d) the GM's day: 49 ok bans already, as the log holds them
    perform set_config('request.jwt.claim.sub', c_g::text, true);
    insert into public.hr_gm_log (actor, verb, target_user, reason, outcome, at)
      select c_g, 'ban', c_t, 'gm-wall-shared §4 probe', 'ok', greatest(public.hr_utc_day_start(now()), now() - interval '2 hours') + make_interval(secs => s.n)
        from generate_series(1, 49) s(n);
    delete from public.hr_rate_counters where user_id = c_g;
    perform set_config('request.path', '/rpc/hr_gm_ban', true);
    v := public.hr_gm_ban(c_t, 'gm-wall-shared probe', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.hr_bans where user_id = c_t) then
      raise exception 'gm-wall-shared §4(d): the 50th ban of the day was refused: %', v; end if;
    delete from public.hr_bans where user_id = c_t;
    v := public.hr_gm_ban(c_t, 'gm-wall-shared probe', gen_random_uuid());
    if v is distinct from jsonb_build_object('ok', false, 'error', 'day_limit', 'per_day', 50) or exists (select 1 from public.hr_bans where user_id = c_t)
       or (select count(*) from public.hr_gm_log where actor = c_g and verb = 'ban' and outcome = 'refused' and result->>'error' = 'day_limit') <> 1
       or (select count(*) from public.maintenance_alerts where ref = 'gm-day-cap:' || c_g::text || ':ban:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD')
             and severity = 'critical' and source = 'gm') <> 1 then
      raise exception 'gm-wall-shared §4(d): the 51st ban answered %', v; end if;
    -- 50 ok bans in the last two hours: whatever lies in the last hour, add mutes to make 20 there, then the next act pages once
    v_n := (select count(*) from public.hr_gm_log where actor = c_g and outcome = 'ok' and verb in ('ban', 'mute', 'stop', 'unban', 'unmute')
             and at > now() - interval '1 hour');
    insert into public.hr_gm_log (actor, verb, target_user, reason, outcome, at)
      select c_g, 'mute', c_t, 'gm-wall-shared §4 probe', 'ok', now() - interval '30 minutes' from generate_series(1, greatest(0, 20 - v_n)::int);
    delete from public.maintenance_alerts where ref like 'gm-burst:' || c_g::text || ':%';
    perform set_config('request.path', '/rpc/hr_gm_mute', true);
    v := public.hr_gm_mute(c_t, 5, 'gm-wall-shared probe', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true'
       or (select count(*) from public.maintenance_alerts where ref like 'gm-burst:' || c_g::text || ':%' and severity = 'critical') <> 1 then
      raise exception 'gm-wall-shared §4(d): a burst of moderation answered % and paged % time(s)', v,
        (select count(*) from public.maintenance_alerts where ref like 'gm-burst:' || c_g::text || ':%'); end if;
    v := public.hr_gm_mute(c_t, 5, 'gm-wall-shared probe', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.maintenance_alerts where ref like 'gm-burst:' || c_g::text || ':%') <> 1 then
      raise exception 'gm-wall-shared §4(d): the burst paged twice in one hour'; end if;
    if (select ok from public.hr_gm_action_day where actor = c_g and verb = 'ban' and day = (now() at time zone 'UTC')::date)
         <> (select count(*) from public.hr_gm_log where actor = c_g and verb = 'ban' and outcome = 'ok' and at >= public.hr_utc_day_start(now()))
       or (select refused from public.hr_gm_action_day where actor = c_g and verb = 'ban' and day = (now() at time zone 'UTC')::date) < 1 then
      raise exception 'gm-wall-shared §4(d): the view does not count the log'; end if;

    raise exception using errcode = 'HRQ09', message = 'gm-wall-shared §4 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.path', '', true);
  if exists (select 1 from auth.users where id in (c_g, c_p, c_t)) or exists (select 1 from public.hr_gm_accounts where user_id = c_g) then
    raise exception 'gm-wall-shared §4: LEAKED a probe row'; end if;
  raise notice 'gm-wall-shared: the fire and the goals read no Game Master, the door names only live verbs, moderation is bounded and pages; all green';
end $chk$;
