-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1186-keep-going.sql — KEEP GOING: A SWITCH FOR THE COMPANY, OFF BY DEFAULT; WHILE IT IS ON, A HUNT THAT ENDS ON ITS
--   OWN SENDS ITS HEROES BACK OUT WITH NO PRESS, TO THE GROUND THE END CARD'S OWN FORWARD PRESS NAMES (lane/keep-going, backend-architect,
--   2026-12-08; Tyler 2026-12-07, rulings of record, KEEP GOING SWITCH: "a per-party/hero 'Keep going' toggle, OFF by default; when on, a
--   hunt that ends moves on to the next recommended ground with no press (the switch is the press given in advance, stored server-side)").
--
-- STATUS: supabase/migration-notes/1186-keep-going.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1185-keep-going-catalogue.generated.sql (its rows; §0 refuses without
--   them). It RESTATES whole four bodies PINNED in §0 on their applied images. Applied as ONE transaction; never begin/commit here. Ends with §4.
--
-- ── THE RULE ────────────────────────────────────────────────────────────────
-- Carry on is the account's ONE press (1024, 1051). Keep going is that press given in advance: a company line (company_plans, like "Wear
-- upgrades"), so one switch for the account, off for every account until its player turns it on. While it is on, a hero whose hunt ENDS ON
-- ITS OWN for an end the party can fix itself (hr_keep_going_ends, src/data/keep-going.js: a ground outgrown, a supply line set to leave
-- when empty, a full bag, the hero's own stop rule), on a ground of the road (hr_road_grounds), goes back out once its walk home is done:
--   WHERE   the end card's forward press: the plan the player set since that hunt, else the Next ground the Hunts list recommends off the
--           ground it left (src/shell/hunt-list.js nextGroundFrom over adviceOf, twinned below as hr_road_pick / hr_road_next and read by
--           hr_keep_going_ground from the SAME sections the envelope carries), else the same ground
--   HOW     through the doors a player's own presses use, in the order they would press them: hr_hero_plan_set (the move), then hr_carry_on
--           (loot by plan, Tamsin, the ground's Setup, Storage first, the door every start uses), as the account's own hero (its JWT
--           subject for the call, then put back), on keys derived from the ended hunts, gold 0 (it never pays a sum nobody was shown)
--   WHO     a party ends together (All come home: `party_member_left`, hr_keep_going_ends.follows): such a hero goes beside an own hero of
--           the same party whose own end keeps going, so the company goes out together; alone it does what the switch off would do
--   NEVER   the hunting day (stamina), a death, the play cap, the player's own hours limit, gold gone, a Leave, a boss room, the Tower, a
--           training session: those ends are not listed, and a start the door refuses leaves the hero doing what "When the hunt ends"
--           says (hr_hunt_resume, the switch-off path, whole). A hunt shorter than hr_keep_going_rule.min_hunt_ms does not go out again to
--           the SAME ground (it would end the same way at once); a move to the next ground has no floor. A player who acts first wins.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- company_plans.keep_going boolean NOT NULL DEFAULT false   NEW column (RLS on, no policy, no client grant: unchanged).
-- hr_company_line_set(p_line, p_value, p_idem)   RESTATED (1130's image): + the line `keep_going` 'on' | 'off'. Same signature, key,
--   rate gate, refusals (bad_line, bad_idem, not_signed_in, no_character, rate_limited, a replay's receipt) and answer: { ok, line, value,
--   envelopes } (every hero's hr_state_of by slot, rule 11).
-- hr_company_view   RESTATED (1051's image): the `company` section gains `keep_going` (boolean; false with no company row).
-- hr_hunt_resume    RESTATED (2027-04-25-hunt-itinerary.sql's image), same signature, so hr_hunt_apply_member is NOT touched: when
--   hr_keep_going_holds, the hunt is marked after_done { state: 'keep', at: its walk home's end } and NOTHING else happens inside the settle
--   (no job resumed, no ledger row); otherwise the body is the itinerary's, byte for byte below the new branch.
-- hr_hunt_after_sweep  RESTATED (the itinerary's image): after the training plans, one hr_keep_going_press an account with a hunt in `keep`.
-- NEW, owner-only (no client role, no hr_engine, no hr_tick): hr_keep_going_int, hr_road_pick, hr_road_next, hr_keep_going_ground,
--   hr_keep_going_holds, hr_keep_going_done, hr_keep_going_fall_back, hr_keep_going_press.
-- after_done states NEW: keep (waiting for the press), kept { hunt, from, session, at } (the press sent it out). A hero that cannot go gets
--   the switch-off outcome (resumed | waited | pending) with `keep: <why>`; a player who moved first gets waited { why: moved_on }.
-- Journal: one player_ledger row a decided hunt (kind hunt, intent keep_going, no value: the doors journal their own moves; the hunt named
--   in meta, never in session_id, so it never folds into the hunt's tally). A hero that falls back also gets hr_hunt_resume's own row.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The settle only marks (one UPDATE of the row it is closing, under the locks it already holds); every start is the sweep's, in its own
--   transaction (WHY: 2027-04-25-hunt-itinerary.sql: a start inside another session's settle takes locks in the other order).
-- hr_keep_going_press: the account's keep key (pg_try_advisory_xact_lock: a second sweep leaves the account to the first), then the house
--   order: every party a waiting hero sits in or is planned into (sorted), then every waiting hero (hr_hunt_lock, slot order); the doors
--   it calls take the same rows again (held) and the Storage key after. Every decision is read AFTER the locks: a hero the player sent out
--   or set to work meanwhile has a newer hunt or a job, and is left alone (moved_on). Keys: the press's is md5 of the waiting hunts' ids,
--   each door's derived from it (md5(key || step || slot)), so a re-run answers its first receipt. after_done moves keep -> kept | the
--   fall-back once (`where after_done->>'state' = 'keep'`). A transient refusal (rate_limited, intent_in_flight) leaves the hunts waiting;
--   ten minutes past the walk home a hunt that still has not gone falls back without a press (so a press that keeps throwing is bounded).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No new client verb: one more line word on hr_company_line_set (a boolean on the caller's own account row). The server then presses, on
--   the caller's own heroes only, exactly the doors the player could press by hand, each with its own checks, prices, clamps, rate gate and
--   journal; the gold figure is 0 (hr_carry_on refuses quote_changed rather than buy a Blessing nobody saw). The ground it moves to is the
--   server's pick from the server's own sections; the door re-checks it. The gold it moves is the restock the hunt's supply rules already
--   spend (Storage first, the store inside the hunt): MORE hunts can now run unwatched, so more gold flows through the store and loot paths
--   per hero-day, within the same hunting day. Nothing crosses to another account: a hero in another account's party is only ever joined
--   to a hunt that party is already on (hr_carry_on's party_leader rule). ON THE EA SECURITY LIST (13-security-list.md S-88).
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Per settle: nothing (only at an end: one company_plans PK read, one catalogue probe, one session read). Per minute: one probe of the
--   partial index hunt_sessions_after_keep (empty unless a hunt waits). Per kept hunt: the plan read twice, hr_gold_estimate_view and
--   hr_hunt_party_view once, the press's own writes (its doors), hr_state_of for each hero it touched (the press's rule 11 answer), and one
--   ledger row. A hunt is several hours, so at 100x players (about 2,400 accounts) with every switch on: about 2 presses an account a day,
--   ~5,000 presses and ~10,000 ledger rows a day (~2 MB), nothing per tick.
--
-- EDGE: none. CLIENT: src/shell/windows/hunt-after-pane.js (the switch, beside Wear upgrades, set by carry-on-intents.js setCompanyLine),
--   src/session/company-sections.js (keepOn), src/session/hunt-after-sections.js + src/shell/hunt-after.js (keep, kept in words).
-- GUARDS: tests/keep-going.mjs (both paths, the pick's twin, the refusals, two sweeps one start); its §4 below.
-- REVERSIBLE: restate the four bodies from their pre images (§0 pins them), drop the eight functions and the index; the column is inert.
--   A hunt left in `keep` then reads as waited (the client draws no line for it). No begin/commit. No cron.* write (hr-hunt-after stands).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v record; v_md5 text;
begin
  if to_regclass('public.hr_keep_going_ends') is null or to_regclass('public.hr_keep_going_rule') is null or to_regclass('public.hr_road_grounds') is null
     or not exists (select 1 from public.hr_keep_going_rule where id) then
    raise exception 'PRECONDITION: apply 1185-keep-going-catalogue.generated.sql first'; end if;
  if to_regclass('public.company_plans') is null or to_regprocedure('public.hr_carry_on(integer[],bigint,uuid)') is null
     or to_regprocedure('public.hr_carry_on_plan_of(uuid,integer[])') is null or to_regprocedure('public.hr_hero_plan_set(integer,text,uuid)') is null
     or to_regprocedure('public.hr_gold_estimate_view(uuid,integer)') is null or to_regprocedure('public.hr_hunt_party_view(uuid,integer)') is null
     or to_regprocedure('public.hr_level_block(bigint)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null then
    raise exception 'PRECONDITION: a door or a section this file calls is missing (1051-company-start.sql, 1119-ground-pay.generated.sql)'; end if;
  for v in select * from (values
      ('public.hr_company_line_set(text,text,uuid)', 'b0500a29ca97f608e27c14f73eda3b1a', '9d1287355ce60c9a01d0c785f339f5bf'),
      ('public.hr_company_view(uuid,integer)', '0f6225f3980012d9fd30f90274e7fe36', 'e6341943721069c8cc9d4b97bcd7a5ad'),
      ('public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', '5f6b78be263d200b4793023d0f2d67f6', '7b8ea3ee3692433eefd6c21f54645efc'),
      ('public.hr_hunt_after_sweep(integer)', '02450b4c03fe1ea4697274980dad508c', 'a24f84a58866188100048933f4cbf67d')) x(fn, was, own) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v.fn);
    if v_md5 is null or v_md5 not in (v.was, v.own) then
      raise exception 'PIN: % is neither the applied image this file was written against (%) nor its own (%): md5 % - another file moved it; re-derive',
        v.fn, v.was, v.own, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE SWITCH ────────────────────────────────────────────────────────────
alter table public.company_plans add column if not exists keep_going boolean not null default false;
comment on column public.company_plans.keep_going is
  '1186-keep-going.sql: Keep going (Tyler 2026-12-07): off by default; on, a hunt that ends on its own (hr_keep_going_ends) sends its heroes back out with no press. Written only by hr_company_line_set.';

-- WHAT CAME OF A HUNT'S END gains two states (the itinerary's CHECK, re-stated with them): keep (waiting on the press), kept (it went)
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_sessions_after_ck' and conrelid = 'public.hunt_sessions'::regclass
                  and strpos(pg_get_constraintdef(oid), '''kept''') > 0) then
    alter table public.hunt_sessions drop constraint if exists hunt_sessions_after_ck;
    alter table public.hunt_sessions add constraint hunt_sessions_after_ck
      check ((after_choice is null or after_choice ~ '^[a-z_]{1,24}$') and (after_skill is null or after_skill ~ '^[a-z_]{1,32}$')
             and (after_done is null or (jsonb_typeof(after_done) = 'object'
                                         and after_done->>'state' in ('resumed', 'waited', 'pending', 'started', 'keep', 'kept')))) not valid;
    alter table public.hunt_sessions validate constraint hunt_sessions_after_ck;
  end if;
end $mig$;

-- the sweep's probe: empty unless a hunt waits on the press
create index if not exists hunt_sessions_after_keep on public.hunt_sessions (ended_at) where (after_done->>'state') = 'keep';

-- ── §2 THE LINE (hr_company_line_set, 1130's image + keep_going) ─────────────
create or replace function public.hr_company_line_set(p_line text, p_value text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'company_line_set'; v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_slot int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- KEEP-GOING (1186-keep-going.sql): + keep_going, on or off (src/data/company-lines.js COMPANY_LINES; tests/keep-going.mjs KG-LINES).
  if not ((p_line = 'wear_upgrades' and p_value in ('on', 'off')) or (p_line = 'if_one_falls' and p_value in ('hunt_on', 'all_home'))
          or (p_line = 'keep_going' and p_value in ('on', 'off'))) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_line')); end if;
  v_verb := c_verb || ':' || p_line || ':' || p_value;
  v_r := public.hr_intent_replay(v_uid, null, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_line = 'wear_upgrades' then
    insert into public.company_plans as c (user_id, wear_upgrades, updated_at) values (v_uid, p_value = 'on', now())
      on conflict (user_id) do update set wear_upgrades = excluded.wear_upgrades, updated_at = now();
  elsif p_line = 'keep_going' then
    -- KEEP-GOING: the account's one switch; read by hr_hunt_resume at a hunt's end (hr_keep_going_holds), so it holds from the next end on.
    insert into public.company_plans as c (user_id, keep_going, updated_at) values (v_uid, p_value = 'on', now())
      on conflict (user_id) do update set keep_going = excluded.keep_going, updated_at = now();
  else
    -- Every hero of the account, in slot order (the lock order of every hero verb); each envelope's version moves with its box.
    -- LEVER-SWEEP (1130-lever-sweep.sql): each box through hr_party_leave_together_put (a party hunting plays it from its seed horizon).
    for v_slot in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
      perform public.hr_hunt_lock(v_uid, v_slot);
      if (select ps.party_leave_together from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) is distinct from (p_value = 'all_home') then
        perform public.hr_party_leave_together_put(v_uid, v_slot, p_value = 'all_home');
        update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
      end if;
    end loop;
  end if;
  v_r := jsonb_build_object('ok', true, 'line', p_line, 'value', p_value);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, 0, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every hero of the account, by slot, as the line left them; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', (select jsonb_object_agg(ps.slot::text, public.hr_state_of(v_uid, ps.slot))
                                                   from public.player_state ps where ps.user_id = v_uid));
end $fn$;

-- ── §3 THE SECTION (hr_company_view, 1051's image + keep_going) ──────────────
create or replace function public.hr_company_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_hp public.hero_plans%rowtype; v_last timestamptz; v_party uuid; v_p public.hunt_parties%rowtype;
begin
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  select * into v_hp from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot;
  select max(h.entered_at) into v_last from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot;
  v_party := public.hr_hunt_party_of(p_user, p_slot);
  if v_party is not null then select * into v_p from public.hunt_parties where id = v_party; end if;
  return jsonb_build_object(
    'wear_upgrades', coalesce((select c.wear_upgrades from public.company_plans c where c.user_id = p_user), true),
    'if_one_falls', public.hr_company_falls_of(p_user),
    -- KEEP-GOING (1186-keep-going.sql): the account's switch, off with no row
    'keep_going', coalesce((select c.keep_going from public.company_plans c where c.user_id = p_user), false),
    'plan_hunt', case when v_hp.hunt_id is not null and (v_last is null or v_hp.updated_at > v_last) then v_hp.hunt_id end,
    'joins', case when v_hp.party_with is not null then jsonb_build_object('slot', v_hp.party_with,
                                                         'name', public.hr_character_name(p_user, v_hp.party_with)) end,
    'lead_pinned', v_p.lead_pin_user is not null and v_p.lead_pin_user = v_p.leader_user and v_p.lead_pin_slot = v_p.leader_slot,
    'heroes', (select count(*) from public.player_state ps where ps.user_id = p_user));
end $fn$;

-- ── §4a THE ROAD'S PICK, TWINNED (src/shell/hunt-list.js; tests/keep-going.mjs KG-PICK plays both on the same inputs) ──
-- A whole JSON number in the safe range (Number.isSafeInteger), else null.
create or replace function public.hr_keep_going_int(p_v jsonb)
returns bigint language plpgsql immutable parallel safe set search_path = public, pg_catalog as $fn$
declare v_n numeric;
begin
  if jsonb_typeof(p_v) is distinct from 'number' then return null; end if;
  v_n := (p_v #>> '{}')::numeric;
  if v_n <> trunc(v_n) or abs(v_n) > 9007199254740991 then return null; end if;
  return v_n::bigint;
end $fn$;

-- recommendation(levels, partySize, huntRows(), pays) -> { hunt, said }, or null where the road has no row. Every step is the JS's, in order.
create or replace function public.hr_road_pick(p_levels int[], p_size int, p_pays jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r       public.hr_keep_going_rule%rowtype;
  v_lo    int; v_top int; v_n int;
  v_group boolean := coalesce(nullif(p_size, 0), 1) >= 2;                         -- (Number(partySize) || 1) >= 2
  v_pays  jsonb := case when jsonb_typeof(p_pays) = 'object' then p_pays end;
  v_on    text[]; v_fit text[];
  v_max   bigint; v_best text; v_best_hi int; v_next text; v_row text;
begin
  select * into r from public.hr_keep_going_rule where id;
  select min(x), max(x), count(x) into v_lo, v_top, v_n from unnest(p_levels) x;   -- the whole Levels (a null is no Level)
  if coalesce(v_n, 0) = 0 then
    return (select jsonb_build_object('hunt', g.hunt_id, 'said', false) from public.hr_road_grounds g order by g.ord limit 1);
  end if;
  -- open: not closed to the company (an exit at or under its top Level); on: those, or every row when none is
  select array_agg(g.hunt_id order by g.ord) into v_on from public.hr_road_grounds g where not (g.ends_at is not null and v_top >= g.ends_at);
  if v_on is null then select array_agg(g.hunt_id order by g.ord) into v_on from public.hr_road_grounds g; end if;
  -- fit: of those, where the road sends this group (fitsGroup: a party anywhere; alone, no ground built for a party before its soloFrom)
  select array_agg(g.hunt_id order by g.ord) into v_fit from public.hr_road_grounds g
   where g.hunt_id = any (v_on) and (v_group or not g.party or (g.solo_from is not null and v_lo >= g.solo_from));
  v_fit := coalesce(v_fit, '{}'::text[]);
  -- can: the fit rows the server's pays hold a number for; the best of them (bestPaid)
  select max(public.hr_keep_going_int(v_pays -> g.hunt_id)) into v_max from public.hr_road_grounds g where g.hunt_id = any (v_fit);
  if v_max is not null then
    select g.hunt_id, g.band_hi into v_best, v_best_hi from public.hr_road_grounds g
     where g.hunt_id = any (v_fit) and public.hr_keep_going_int(v_pays -> g.hunt_id) >= v_max - r.tie_pm
     order by g.band_lo desc, g.party desc, g.name collate "C" limit 1;
    -- A GROUND OUTGROWN GIVES WAY (NEXT_BAND_PM): past the best's band, the next one up the road that pays enough of the best
    if v_lo > v_best_hi then
      select g.hunt_id into v_next from public.hr_road_grounds g
       where g.hunt_id = any (v_fit) and public.hr_keep_going_int(v_pays -> g.hunt_id) is not null and g.band_hi > v_best_hi
         and public.hr_keep_going_int(v_pays -> g.hunt_id) * 1000 >= v_max * r.next_band_pm
       order by g.band_lo desc, public.hr_keep_going_int(v_pays -> g.hunt_id) desc, g.ord limit 1;
    end if;
    return jsonb_build_object('hunt', coalesce(v_next, v_best), 'said', true);
  end if;
  -- WITH NO NUMBER: the road by Level (high(list, edge): that band edge highest, then the higher floor, a party's tie to the ground built
  -- for one, then the name), first that holds the company, then its lowest Level, then the highest below it, then any open row
  select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_fit) and g.band_lo <= v_lo and v_top <= g.band_hi
   order by g.band_lo desc, g.band_lo desc, (v_group and g.party) desc, g.name collate "C" limit 1;
  if v_row is null then
    select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_fit) and g.band_lo <= v_lo and v_lo <= g.band_hi
     order by g.band_lo desc, g.band_lo desc, (v_group and g.party) desc, g.name collate "C" limit 1;
  end if;
  if v_row is null then
    select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_fit) and g.band_hi < v_lo
     order by g.band_hi desc, g.band_lo desc, (v_group and g.party) desc, g.name collate "C" limit 1;
  end if;
  if v_row is null then
    select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_on) and g.band_lo <= v_lo and v_lo <= g.band_hi
     order by g.band_lo desc, g.band_lo desc, (v_group and g.party) desc, g.name collate "C" limit 1;
  end if;
  if v_row is null then v_row := v_on[1]; end if;
  return case when v_row is not null then jsonb_build_object('hunt', v_row, 'said', false) end;
end $fn$;

-- nextGroundFrom(hunt, advice): the advice's ground when it stands on a higher floor than `p_hunt` and the door closed that one to the
-- company, or it is past that band, or it pays MOVE_ON_PM of it; else null. A ground off the road (the Tower, a room, a yard) has no next.
create or replace function public.hr_road_next(p_hunt text, p_pick jsonb, p_levels int[], p_pays jsonb)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r public.hr_keep_going_rule%rowtype; v_was public.hr_road_grounds%rowtype; v_adv public.hr_road_grounds%rowtype;
  v_said boolean; v_lo int; v_top int; v_pays jsonb := case when jsonb_typeof(p_pays) = 'object' then p_pays end;
begin
  select * into r from public.hr_keep_going_rule where id;
  select * into v_was from public.hr_road_grounds where hunt_id = p_hunt;
  if not found or jsonb_typeof(p_pick) is distinct from 'object' then return null; end if;
  select * into v_adv from public.hr_road_grounds where hunt_id = p_pick->>'hunt';
  if not found or not (v_adv.band_lo > v_was.band_lo) then return null; end if;
  v_said := coalesce(p_pick->>'said' = 'true', false);
  select min(x), max(x) into v_lo, v_top from unnest(p_levels) x;
  if coalesce(v_was.ends_at is not null and v_top >= v_was.ends_at, false)                         -- out: Math.max() of none is -Infinity
     or (v_said and coalesce(v_lo > v_was.band_hi, true))                                          -- past: Math.min() of none is Infinity
     or (v_said and not coalesce(v_pays ? p_hunt
                                 and public.hr_keep_going_int(v_pays -> v_adv.hunt_id) * 1000 < public.hr_keep_going_int(v_pays -> p_hunt) * r.move_on_pm, false)) then
    return v_adv.hunt_id;
  end if;
  return null;
end $fn$;

-- THE GROUND THE END CARD'S FORWARD PRESS NAMES for this hero off `p_hunt` (back-in-town.js groundOf: nextGroundFrom(hunt, adviceOf(cs))), from
-- the very sections its envelope carries: `level` (hr_level_block), `party` (hr_hunt_party_view), `gold_estimate` (hr_gold_estimate_view).
-- adviceOf: the advice for its Levels (the party's seats with its own), and where that advice is said and its Level is NEAR_LEVEL_S from
-- the next at the Level XP an hour the server says the advised ground pays (adviceLevel), the advice as if there. Null: stay.
create or replace function public.hr_keep_going_ground(p_uid uuid, p_slot int, p_hunt text)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r       public.hr_keep_going_rule%rowtype;
  v_lb    jsonb; v_level int; v_into bigint; v_need bigint;
  v_pv    jsonb; v_me int; v_seats jsonb; v_party boolean := false; v_size int := 1;
  v_gr    jsonb; v_pays jsonb; v_e jsonb; v_pick jsonb; v_soon int; v_levels int[];
begin
  select * into r from public.hr_keep_going_rule where id;
  select public.hr_level_block(ps.level_xp) into v_lb from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  -- levelOf (character-sections.js): whole xp, a Level over 0, whole into, a need over 0
  if public.hr_keep_going_int(v_lb->'xp') is null or public.hr_keep_going_int(v_lb->'xp') < 0
     or coalesce(public.hr_keep_going_int(v_lb->'level'), 0) <= 0
     or public.hr_keep_going_int(v_lb->'into') is null or public.hr_keep_going_int(v_lb->'into') < 0
     or coalesce(public.hr_keep_going_int(v_lb->'need'), 0) <= 0 then return null; end if;
  v_level := public.hr_keep_going_int(v_lb->'level'); v_into := public.hr_keep_going_int(v_lb->'into'); v_need := public.hr_keep_going_int(v_lb->'need');
  -- partyMembershipOf (party-sections.js): an id, members (the first 8, a seat 0..7 each, by seat), and its own seat among them
  v_pv := public.hr_hunt_party_view(p_uid, p_slot);
  if jsonb_typeof(v_pv) = 'object' and jsonb_typeof(v_pv->'id') = 'string'
     and v_pv->>'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and jsonb_typeof(v_pv->'members') = 'array' then
    v_me := case when public.hr_keep_going_int(v_pv->'self_seat') between 0 and 7 then public.hr_keep_going_int(v_pv->'self_seat') end;
    select jsonb_agg(jsonb_build_object('seat', public.hr_keep_going_int(m->'seat'),
                                        'level', case when public.hr_keep_going_int(m->'level') >= 0 then public.hr_keep_going_int(m->'level') end)
                     order by public.hr_keep_going_int(m->'seat'))
      into v_seats from jsonb_array_elements(v_pv->'members') with ordinality x(m, n)
     where n <= 8 and jsonb_typeof(m) = 'object' and public.hr_keep_going_int(m->'seat') between 0 and 7;
    if v_me is not null and exists (select 1 from jsonb_array_elements(coalesce(v_seats, '[]'::jsonb)) s where (s->>'seat')::int = v_me) then
      v_party := true; v_size := jsonb_array_length(v_seats);
    end if;
  end if;
  -- paysOf (gold-estimate-sections.js): every ground's whole pay, or null before the section
  v_gr := public.hr_gold_estimate_view(p_uid, p_slot)->'grounds';
  if jsonb_typeof(v_gr) = 'object' then
    select coalesce(jsonb_object_agg(g.key, public.hr_keep_going_int(g.value->'pay')), '{}'::jsonb) into v_pays
      from jsonb_each(v_gr) g where jsonb_typeof(g.value) = 'object' and public.hr_keep_going_int(g.value->'pay') is not null;
  end if;
  -- adviceLevels(level, party): the seats' Levels with its own, or its own alone
  v_levels := case when v_party then (select array_agg(case when (s->>'seat')::int = v_me then v_level else (s->>'level')::int end order by (s->>'seat')::int)
                                         from jsonb_array_elements(v_seats) s)
                   else array[v_level] end;
  v_pick := public.hr_road_pick(v_levels, v_size, v_pays);
  v_soon := v_level;
  if coalesce(v_pick->>'said' = 'true', false) then
    -- adviceLevel(lv, estimateOf(cs, advised)): a whole open, xp and gold; within NEAR_LEVEL_S of the next Level at that Level XP an hour
    v_e := v_gr -> (v_pick->>'hunt');
    if jsonb_typeof(v_e) = 'object' and public.hr_keep_going_int(v_e->'open') >= 0 and public.hr_keep_going_int(v_e->'xp') >= 0
       and public.hr_keep_going_int(v_e->'gold') >= 0 and public.hr_keep_going_int(v_e->'xp') > 0 and v_need - v_into > 0
       and (v_need - v_into) * 3600 <= public.hr_keep_going_int(v_e->'xp') * r.near_level_s then
      v_soon := v_level + 1;
    end if;
  end if;
  if v_soon <> v_level then
    v_levels := case when v_party then (select array_agg(case when (s->>'seat')::int = v_me then v_soon else (s->>'level')::int end order by (s->>'seat')::int)
                                           from jsonb_array_elements(v_seats) s)
                     else array[v_soon] end;
    v_pick := public.hr_road_pick(v_levels, v_size, v_pays);
  end if;
  return public.hr_road_next(p_hunt, v_pick, v_levels, v_pays);
end $fn$;

-- ── §4b THE END: does this end wait for the press given in advance? ─────────
-- The company's switch is on, the end is listed (its own, or the party end that follows one), the ground is on the road, and the hunt
-- carries no outcome yet (a hunt the sweep is falling back carries `keep`: the switch-off path then runs, whole).
create or replace function public.hr_keep_going_holds(p_user uuid, p_slot int, p_session uuid, p_end text)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  return coalesce((select c.keep_going from public.company_plans c where c.user_id = p_user), false)
     and exists (select 1 from public.hr_keep_going_ends e where e.reason = p_end)
     and exists (select 1 from public.hunt_sessions h join public.hr_road_grounds g on g.hunt_id = h.hunt_id
                  where h.id = p_session and h.user_id = p_user and h.slot = p_slot and h.after_done is null);
end $fn$;

-- hr_hunt_resume: the itinerary's image, whole, behind the new branch.
create or replace function public.hr_hunt_resume(p_user uuid, p_slot integer, p_session uuid, p_end text, p_ev0 bigint)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
declare
  v_lk text; v_li text; v_ll int; v_home timestamptz; v_ok boolean; v_plan jsonb; v_left int; v_why text;
  -- HUNT-ITINERARY: the hunt's frozen choice, what its row runs, and what came of it
  v_def text; v_choice text; v_skill text; v_c public.hr_hunt_after_choices%rowtype; v_done jsonb;
begin
  -- AN AUTOMATIC END RESUMES WHAT THE CHARACTER WAS DOING (after the walk home).
  if p_end is null or not coalesce((select r.resumes from public.hr_hunt_end_reasons r where r.reason = p_end), false) then
    return; end if;
  -- KEEP-GOING (1186-keep-going.sql): the company's switch is on and this end is one it carries on after: the hero comes home and waits for
  -- the press given in advance (hr_keep_going_press, the after-hunt sweep, a minute at most). Nothing starts and nothing resumes inside the
  -- settle; a press that cannot go runs this body again (the hunt then carries `keep`), the switch-off path below, whole.
  if public.hr_keep_going_holds(p_user, p_slot, p_session, p_end) then
    update public.hunt_sessions h
       set after_done = jsonb_build_object('state', 'keep',
                          'at', h.ended_at + make_interval(secs => coalesce((select t.travel_s from public.hr_hunt_travel t where t.hunt_id = h.hunt_id), 0)))
     where h.id = p_session;
    return;
  end if;
  select ps.last_activity_kind, ps.last_activity_id, ps.last_activity_left into v_lk, v_li, v_ll
    from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  select h.ended_at + make_interval(secs => coalesce((select t.travel_s from public.hr_hunt_travel t where t.hunt_id = h.hunt_id), 0)),
         h.after_choice, h.after_skill
    into v_home, v_choice, v_skill from public.hunt_sessions h where h.id = p_session;
  -- HUNT-ITINERARY: a hunt entered before this file, or one whose row is gone, takes the default.
  select r.default_choice into v_def from public.hr_hunt_after_rule r where r.id;
  select * into v_c from public.hr_hunt_after_choices c where c.choice = coalesce(v_choice, v_def);
  if not found then select * into v_c from public.hr_hunt_after_choices c where c.choice = v_def; end if;
  if v_c.runs = 'nothing' then
    -- HUNT-ITINERARY: the player chose to wait in town
    v_why := 'chose_wait';
  elsif v_c.runs = 'training' then
    -- HUNT-ITINERARY: a training session is opened by its ONE door in its own transaction (hr_hunt_after_start), never here
    v_why := 'pending';
  elsif v_lk is null or v_home is null then v_why := 'none';
  elsif not exists (select 1 from public.hr_activities a where a.kind = v_lk and a.activity_id = v_li) then v_why := 'gone';
  elsif exists (select 1 from public.hr_activities a
                 where a.kind = v_lk and a.activity_id = v_li and a.req_skill is not null and a.req_lv is not null
                   and coalesce((select public.hr_skill_level(a.req_skill, sk.xp) from public.player_skills sk
                                  where sk.user_id = p_user and sk.slot = p_slot and sk.skill_id = a.req_skill), 1) < a.req_lv) then
    v_why := 'level';
  else
    -- BENCH-RESUME: the kind's own rule (a bench: the count left at Enter, while one action's inputs are held).
    v_plan := public.hr_resume_plan(p_user, p_slot, v_lk, v_li, v_ll);
    if coalesce(v_plan->>'ok', 'false') <> 'true' then v_why := coalesce(v_plan->>'why', 'refused');
    else v_left := (v_plan->>'left')::int; end if;
  end if;
  v_ok := v_why is null;
  if v_ok then
    update public.player_state
       set active_kind = v_lk, active_id = v_li, active_since = v_home, accrued_to = v_home,
           -- BENCH-RESUME: the run's count, or none (as any activity statement without a count leaves it: hr_apply BENCH-COUNT).
           active_left = v_left,
           fight = '{}'::jsonb, version = version + 1, updated_at = now()
     where user_id = p_user and slot = p_slot;
    insert into public.hr_return_anchor (user_id, slot, real_return_at, updated_at)
      values (p_user, p_slot, v_home, now())
      on conflict (user_id, slot) do update
        set real_return_at = greatest(public.hr_return_anchor.real_return_at, excluded.real_return_at), updated_at = now();
  end if;
  -- BENCH-RESUME: the row says the count it restored, and why nothing was resumed.
  -- HUNT-ITINERARY: ...and the choice, when it is not the default (a default hunt's row is byte for byte the old one).
  insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id)
    values (p_user, p_slot, 'hunt', 'resume',
            jsonb_build_object('reason', p_end, 'resumed', v_ok, 'kind', case when v_c.runs = 'job' then v_lk end,
                               'id', case when v_c.runs = 'job' then v_li end, 'at', v_home)
              || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end
              || case when v_why is not null then jsonb_build_object('why', v_why) else '{}'::jsonb end
              || case when v_c.choice is distinct from v_def then jsonb_build_object('plan', v_c.choice) || case when v_c.runs = 'training' then jsonb_build_object('skill', v_skill) else '{}'::jsonb end
                      else '{}'::jsonb end, p_session);
  update public.hunt_session_events e
     set data = e.data || jsonb_build_object('resume', case when v_ok then jsonb_build_object('kind', v_lk, 'id', v_li, 'at', v_home)
                            || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end else null end)
   where e.session_id = p_session and e.id > p_ev0 and e.type = 'ended';
  -- HUNT-ITINERARY: what came of the hunt's choice, on the hunt (the envelope's hunt_after.last reads it).
  v_done := case
    when v_ok then jsonb_build_object('state', 'resumed', 'kind', v_lk, 'id', v_li, 'at', v_home)
                   || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end
    when v_c.runs = 'training' then jsonb_build_object('state', 'pending', 'skill', v_skill, 'place', v_c.place, 'at', v_home)
    else jsonb_build_object('state', 'waited', 'why', v_why, 'at', v_home)
           || case when v_c.runs = 'job' and v_lk is not null then jsonb_build_object('kind', v_lk, 'id', v_li) else '{}'::jsonb end end;
  update public.hunt_sessions set after_done = v_done where id = p_session;
end $fn$;

-- ── §4c THE PRESS GIVEN IN ADVANCE ───────────────────────────────────────────
-- One decided hunt: its outcome on the hunt (once: only from `keep`) and one journal row of it (no value; the doors journal their own).
create or replace function public.hr_keep_going_done(p_uid uuid, p_slot int, p_session uuid, p_done jsonb)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
begin
  update public.hunt_sessions set after_done = p_done where id = p_session and after_done->>'state' = 'keep';
  if found then
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      values (p_uid, p_slot, 'hunt', 'keep_going', p_done || jsonb_build_object('hunt_session', p_session));
  end if;
end $fn$;

-- A hero that does not go: what the switch off would have done at its end (hr_hunt_resume, whole: the hunt carries `keep`, so the switch's
-- branch is passed), with why it stayed; one journal row of it. The caller holds the hero's lock (hr_keep_going_press, the house order).
create or replace function public.hr_keep_going_fall_back(p_uid uuid, p_slot int, p_session uuid, p_end text, p_why text)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
begin
  if not exists (select 1 from public.hunt_sessions where id = p_session and after_done->>'state' = 'keep') then return; end if;
  perform public.hr_hunt_resume(p_uid, p_slot, p_session, p_end, 0);
  update public.hunt_sessions set after_done = coalesce(after_done, '{}'::jsonb) || jsonb_build_object('keep', p_why) where id = p_session;
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (p_uid, p_slot, 'hunt', 'keep_going', jsonb_build_object('state', 'fell_back', 'why', p_why, 'hunt_session', p_session, 'at', now()));
end $fn$;

-- THE PRESS, one an account (run by hr_hunt_after_sweep). Answers { went, wait? } or null (another sweep holds the account).
create or replace function public.hr_keep_going_press(p_uid uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  r        public.hr_keep_going_rule%rowtype;
  v_s      record;
  v_x      jsonb;
  v_g      jsonb;
  v_id     uuid;
  v_slot   int;
  v_key    text;
  v_next   text;
  v_planned boolean;
  v_rows   jsonb := '[]'::jsonb;      -- the hunts ready for the press: { id, slot, hunt, end, follows, entered, short, party }
  v_groups jsonb := '{}'::jsonb;      -- a party (or a hero alone) -> { lead, from, next, go }
  v_why    jsonb := '{}'::jsonb;      -- slot -> why it stays (decided before the press)
  v_go     int[] := '{}'::int[];
  v_ans    jsonb;
  v_plan   jsonb;
  v_dg     jsonb;
  v_press  uuid;
  v_sub    text; v_claims text;
  v_went   int := 0;
begin
  if p_uid is null or not pg_try_advisory_xact_lock(hashtextextended('hr:keep_going:' || p_uid::text, 0)) then return null; end if;
  select * into r from public.hr_keep_going_rule where id;
  if not exists (select 1 from public.hunt_sessions s where s.user_id = p_uid and s.after_done->>'state' = 'keep' and s.ended_at is not null) then
    return jsonb_build_object('went', 0); end if;
  -- (1) THE LOCKS, the house order (hr_carry_on's): every party a waiting hero sits in or is planned into, then every waiting hero
  for v_id in select distinct p from (
      select public.hr_hunt_party_of(p_uid, s.slot) p from public.hunt_sessions s
       where s.user_id = p_uid and s.after_done->>'state' = 'keep' and s.ended_at is not null
      union select public.hr_hunt_party_of(p_uid, hp.party_with) from public.hero_plans hp
       where hp.user_id = p_uid and hp.party_with is not null
         and hp.slot in (select s.slot from public.hunt_sessions s where s.user_id = p_uid and s.after_done->>'state' = 'keep')) q
    where p is not null order by 1 loop
    perform 1 from public.hunt_parties where id = v_id for update;
  end loop;
  for v_slot in select distinct s.slot from public.hunt_sessions s
                 where s.user_id = p_uid and s.after_done->>'state' = 'keep' and s.ended_at is not null order by 1 loop
    perform public.hr_hunt_lock(p_uid, v_slot);
  end loop;

  -- (2) EACH WAITING HUNT, read under the locks
  for v_s in select s.id, s.slot, s.hunt_id, s.end_reason, s.ended_at, coalesce(s.hunt_from, s.entered_at) as from_at, s.entered_at,
                    coalesce((s.after_done->>'at')::timestamptz, s.ended_at) as home_at, e.follows,
                    exists (select 1 from public.hunt_sessions n where n.user_id = s.user_id and n.slot = s.slot and n.entered_at > s.entered_at) as newer,
                    coalesce((select ps.active_kind from public.player_state ps where ps.user_id = s.user_id and ps.slot = s.slot), 'gone') as kind
               from public.hunt_sessions s left join public.hr_keep_going_ends e on e.reason = s.end_reason
              where s.user_id = p_uid and s.after_done->>'state' = 'keep' and s.ended_at is not null
              order by s.slot, s.entered_at loop
    if v_s.newer or v_s.kind <> 'idle' then
      -- THE PLAYER MOVED FIRST (a hunt since, a job set): their choice stands, nothing runs for this hunt
      perform public.hr_keep_going_done(p_uid, v_s.slot, v_s.id, jsonb_build_object('state', 'waited', 'why', 'moved_on', 'at', now()));
    elsif v_s.home_at > now() then
      continue;                                                       -- still walking home: the next minute
    elsif v_s.follows is null or v_s.home_at < now() - interval '10 minutes' then
      -- an end the catalogue no longer lists, or a press that could not run for ten minutes: what the switch off would have done
      perform public.hr_keep_going_fall_back(p_uid, v_s.slot, v_s.id, v_s.end_reason, case when v_s.follows is null then 'not_listed' else 'stale' end);
    else
      v_rows := v_rows || jsonb_build_array(jsonb_build_object('id', v_s.id, 'slot', v_s.slot, 'hunt', v_s.hunt_id, 'end', v_s.end_reason,
        'follows', v_s.follows, 'entered', v_s.entered_at,
        'short', v_s.ended_at - v_s.from_at < make_interval(secs => r.min_hunt_ms / 1000.0),
        'party', public.hr_hunt_party_of(p_uid, v_s.slot)));
    end if;
  end loop;
  if jsonb_array_length(v_rows) = 0 then return jsonb_build_object('went', 0); end if;

  -- (3) THE GROUPS: a party the heroes sit in, else a hero alone. Its lead is its first hero by slot whose OWN end keeps going; where the
  -- group goes is the plan the player set since that hunt, else the end card's forward press (hr_keep_going_ground), else the same ground.
  for v_x in select e from jsonb_array_elements(v_rows) e order by (e->>'slot')::int loop
    v_key := coalesce(v_x->>'party', 'slot:' || (v_x->>'slot'));
    continue when (v_x->>'follows')::boolean or v_groups ? v_key;
    -- the player's own plan since that hunt (a "Change the plan" or a "Go to"): it stands, and the press reads it (another ground, or none)
    select nullif(hp.hunt_id, v_x->>'hunt'), true into v_next, v_planned from public.hero_plans hp
     where hp.user_id = p_uid and hp.slot = (v_x->>'slot')::int and hp.hunt_id is not null and hp.updated_at > (v_x->>'entered')::timestamptz;
    if not found then
      v_planned := false;
      v_next := public.hr_keep_going_ground(p_uid, (v_x->>'slot')::int, v_x->>'hunt');
    end if;
    v_groups := v_groups || jsonb_build_object(v_key, jsonb_build_object('lead', (v_x->>'slot')::int, 'from', v_x->>'hunt', 'next', v_next,
      -- THE FLOOR: a short hunt goes out again only to another ground
      'go', v_next is not null or not (v_x->>'short')::boolean, 'planned', v_planned));
  end loop;
  for v_x in select e from jsonb_array_elements(v_rows) e order by (e->>'slot')::int loop
    v_g := v_groups -> coalesce(v_x->>'party', 'slot:' || (v_x->>'slot'));
    if v_g is null then v_why := v_why || jsonb_build_object(v_x->>'slot', 'alone');           -- a party end with no own hero keeping going
    elsif not (v_g->>'go')::boolean then v_why := v_why || jsonb_build_object(v_x->>'slot', 'too_short');
    else v_go := v_go || (v_x->>'slot')::int;
    end if;
  end loop;

  if cardinality(v_go) > 0 then
    v_press := md5('keep_going:' || (select string_agg(e->>'id', ',' order by e->>'id') from jsonb_array_elements(v_rows) e))::uuid;
    v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
    perform set_config('request.jwt.claim.sub', p_uid::text, true),
            set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
    -- (4) THE MOVE: the player's own "Go to {ground}" (hr_hero_plan_set: a party in town moves with it), for a group the advice moves on
    for v_g in select g.value from jsonb_each(v_groups) g order by (g.value->>'lead')::int loop
      continue when v_g->>'next' is null or not (v_g->>'go')::boolean or (v_g->>'planned')::boolean;
      v_ans := public.hr_hero_plan_set((v_g->>'lead')::int, v_g->>'next', md5(v_press::text || ':keep_going:plan:' || (v_g->>'lead'))::uuid);
      if v_ans->>'error' in ('rate_limited', 'intent_in_flight') then
        perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
        return jsonb_build_object('went', 0, 'wait', v_ans->>'error');
      end if;
    end loop;
    -- (5) A COMPANY GOES TOGETHER: the plan read for the slots (its depot mark cleared, as hr_carry_on_plan clears it); a party end goes only
    -- beside an own hero of its party whose own end keeps going and that the plan says goes
    v_plan := public.hr_carry_on_plan_of(p_uid, v_go);
    begin
      v_dg := nullif(current_setting('hr.depot_share', true), '')::jsonb;
    exception when others then v_dg := null;
    end;
    if jsonb_typeof(v_dg) = 'object' then perform set_config('hr.depot_share', (v_dg - p_uid::text)::text, true); end if;
    for v_x in select e from jsonb_array_elements(v_rows) e where (e->>'follows')::boolean and (e->>'slot')::int = any (v_go) loop
      if not exists (select 1 from jsonb_array_elements(v_rows) l join jsonb_array_elements(v_plan->'heroes') h on (h->>'slot')::int = (l->>'slot')::int
                      where not (l->>'follows')::boolean and l->>'party' is not distinct from v_x->>'party' and h->>'state' = 'go') then
        v_go := array_remove(v_go, (v_x->>'slot')::int);
        v_why := v_why || jsonb_build_object(v_x->>'slot', 'alone');
      end if;
    end loop;
    -- (6) THE PRESS: hr_carry_on for exactly these heroes, gold 0, the derived key
    if cardinality(v_go) > 0 then
      v_ans := public.hr_carry_on(v_go, 0, v_press);
    else
      v_ans := null;
    end if;
    perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
    if v_ans->>'error' in ('rate_limited', 'intent_in_flight') then return jsonb_build_object('went', 0, 'wait', v_ans->>'error'); end if;
  end if;

  -- (7) EACH HUNT'S OUTCOME: sent out (kept), or what the switch off would have done, with why it stayed
  for v_x in select e from jsonb_array_elements(v_rows) e order by (e->>'slot')::int loop
    v_slot := (v_x->>'slot')::int;
    select h into v_g from jsonb_array_elements(coalesce(v_ans->'heroes', '[]'::jsonb)) h where (h->>'slot')::int = v_slot limit 1;
    if v_g->>'state' = 'went' then
      perform public.hr_keep_going_done(p_uid, v_slot, (v_x->>'id')::uuid, jsonb_build_object('state', 'kept', 'hunt', v_g->>'hunt',
        'from', v_x->>'hunt', 'session', v_g->'went_session', 'at', now()));
      v_went := v_went + 1;
    else
      perform public.hr_keep_going_fall_back(p_uid, v_slot, (v_x->>'id')::uuid, v_x->>'end',
        coalesce(v_why->>(v_slot::text), v_g->>'why', v_ans->>'error', 'refused'));
    end if;
  end loop;
  return jsonb_build_object('went', v_went);
end $fn$;

-- ── §5 THE SWEEP (hr_hunt_after_sweep, the itinerary's image + the press given in advance) ──
create or replace function public.hr_hunt_after_sweep(p_limit int default 50)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_id uuid; v_n int := 0; v_u uuid;
begin
  for v_id in select s.id from public.hunt_sessions s
               where (s.after_done->>'state') = 'pending' and s.ended_at is not null
               order by s.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if public.hr_hunt_after_start(v_id) is not null then v_n := v_n + 1; end if;
    exception when others then
      -- one hero's start can never stop the others': the hunt stays pending and the next minute tries again
      raise warning 'hr_hunt_after_sweep: % for hunt %', sqlerrm, v_id;
    end;
  end loop;
  -- KEEP-GOING (1186-keep-going.sql): the press given in advance, one an account with a hunt waiting on it (hunt_sessions_after_keep)
  for v_u in select s.user_id from public.hunt_sessions s
              where (s.after_done->>'state') = 'keep' and s.ended_at is not null
              group by s.user_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if coalesce((public.hr_keep_going_press(v_u)->>'went')::int, 0) > 0 then v_n := v_n + 1; end if;
    exception when others then
      -- one account's press can never stop the others': its hunts stay waiting, and ten minutes on they fall back without one
      raise warning 'hr_hunt_after_sweep: keep going % for account %', sqlerrm, v_u;
    end;
  end loop;
  return v_n;
end $fn$;

-- ── §6 GRANTS: every new body the owner's; the line verb the signed-in client's alone (unchanged) ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_keep_going_int(jsonb)', 'public.hr_road_pick(integer[],integer,jsonb)', 'public.hr_road_next(text,jsonb,integer[],jsonb)',
                               'public.hr_keep_going_ground(uuid,integer,text)', 'public.hr_keep_going_holds(uuid,integer,uuid,text)',
                               'public.hr_keep_going_done(uuid,integer,uuid,jsonb)', 'public.hr_keep_going_fall_back(uuid,integer,uuid,text,text)',
                               'public.hr_keep_going_press(uuid)', 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)',
                               'public.hr_hunt_after_sweep(integer)', 'public.hr_company_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
revoke execute on function public.hr_company_line_set(text, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_company_line_set(text, text, uuid) to authenticated;
update public.hr_client_rpc_baseline
   set note = note || ' + keep_going on or off (1186-keep-going.sql: Keep going, the Carry on press given in advance; pre-EA Security list S-88)'
 where proname = 'hr_company_line_set' and identity_args = 'p_line text, p_value text, p_idem uuid' and grantee = 'authenticated'
   and strpos(note, '1186-keep-going.sql') = 0;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the column (off by default), the index, the four restated bodies on this file's images, the new bodies owner-only, the
--     line verb signed-in only, the sweep scheduled where pg_cron is, hygiene STRICT
-- (b) the line: a new account reads keep_going false; on and off answer every hero's envelope with it; a bad word stores nothing
-- (c) the pick's twin on the road's own first rows: a lone Level 5 is past the Mill Cellar's exit and is sent up the road
-- (d) THE BROWSER CLOSED, THE SWITCH OFF: a Mill Cellar hunt ends `outgrown` and the press (the sweep's step, run for the probe account
--     alone) starts nothing (GR-81 stands)
-- (e) THE SWITCH ON: the same end waits (keep), the job untouched; the press sends the hero to the end card's next ground, once; a second
--     press starts nothing; the hunt reads kept and one keep_going row is journalled
-- (f) a `stamina` end with the switch on never waits on the press
do $chk$
declare
  c_u    constant uuid := '000000d7-0000-4000-a000-000000001184';
  c_hunt constant text := 'mill_cellar';
  v jsonb; v_r text; v_sid uuid; v_lv int; v_next text; v_n int; v_sig text;
begin
  -- (a)
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'company_plans'
                  and column_name = 'keep_going' and data_type = 'boolean' and is_nullable = 'NO' and column_default = 'false') then
    raise exception 'keep-going §4(a): company_plans.keep_going is missing, nullable or not off by default'; end if;
  if to_regclass('public.hunt_sessions_after_keep') is null then raise exception 'keep-going §4(a): the sweep''s index is missing'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_company_line_set(text,text,uuid)'::regprocedure) is distinct from '9d1287355ce60c9a01d0c785f339f5bf'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_company_view(uuid,integer)'::regprocedure) is distinct from 'e6341943721069c8cc9d4b97bcd7a5ad'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)'::regprocedure) is distinct from '7b8ea3ee3692433eefd6c21f54645efc'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_after_sweep(integer)'::regprocedure) is distinct from 'a24f84a58866188100048933f4cbf67d' then
    raise exception 'keep-going §4(a): a restated body did not land on this file''s image'; end if;
  foreach v_sig in array array['public.hr_keep_going_int(jsonb)', 'public.hr_road_pick(integer[],integer,jsonb)', 'public.hr_road_next(text,jsonb,integer[],jsonb)',
                               'public.hr_keep_going_ground(uuid,integer,text)', 'public.hr_keep_going_holds(uuid,integer,uuid,text)',
                               'public.hr_keep_going_done(uuid,integer,uuid,jsonb)', 'public.hr_keep_going_fall_back(uuid,integer,uuid,text,text)',
                               'public.hr_keep_going_press(uuid)', 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)',
                               'public.hr_hunt_after_sweep(integer)', 'public.hr_company_view(uuid,integer)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_sig, 'execute') then
        raise exception 'keep-going §4(a): % can execute %', v_r, v_sig; end if;
    end loop;
    if not exists (select 1 from pg_proc p where p.oid = v_sig::regprocedure and p.proconfig @> array['search_path=public, pg_catalog']) then
      raise exception 'keep-going §4(a): % has no pinned search_path', v_sig; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_company_line_set(text,text,uuid)', 'execute')
     or has_function_privilege('service_role', 'public.hr_company_line_set(text,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_company_line_set(text,text,uuid)', 'execute') then
    raise exception 'keep-going §4(a): hr_company_line_set is in the wrong hands'; end if;
  if has_table_privilege('authenticated', 'public.company_plans', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.company_plans', 'select,insert,update,delete')
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'company_plans') then
    raise exception 'keep-going §4(a): a client role reads or writes company_plans'; end if;
  if to_regclass('cron.job') is not null and not exists (select 1 from cron.job where jobname = 'hr-hunt-after') then
    raise exception 'keep-going §4(a): the after-hunt sweep is not scheduled'; end if;
  perform public.hr_assert_grant_hygiene(true);
  -- (c)
  if public.hr_road_pick(array[5], 1, null)->>'hunt' is distinct from 'meadowbrook_thicket'
     or public.hr_road_next('mill_cellar', public.hr_road_pick(array[5], 1, null), array[5], null) is distinct from 'meadowbrook_thicket'
     or public.hr_road_next('mill_cellar', public.hr_road_pick(array[3], 1, null), array[3], null) is not null then
    raise exception 'keep-going §4(c): the road''s pick off the Mill Cellar reads % / %', public.hr_road_pick(array[5], 1, null),
      public.hr_road_next('mill_cellar', public.hr_road_pick(array[5], 1, null), array[5], null); end if;

  begin
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'keep-going §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'keep-going §4-harness: the hero was refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = c_u;
    -- (b)
    if (public.hr_company_view(c_u, 0)->'keep_going') is distinct from 'false'::jsonb then
      raise exception 'keep-going §4(b): a new account reads %', public.hr_company_view(c_u, 0); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_company_line_set('keep_going', 'maybe', gen_random_uuid());
    if v->>'error' is distinct from 'bad_line' or exists (select 1 from public.company_plans where user_id = c_u and keep_going) then
      raise exception 'keep-going §4(b): a bad word answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_company_line_set('keep_going', 'on', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (v->'envelopes'->'0'->'company'->'keep_going') is distinct from 'true'::jsonb then
      raise exception 'keep-going §4(b): on answered %', left(v::text, 400); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_company_line_set('keep_going', 'off', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (v->'envelopes'->'0'->'company'->'keep_going') is distinct from 'false'::jsonb then
      raise exception 'keep-going §4(b): off answered %', left(v::text, 400); end if;
    -- (d) the switch off: a Cellar hunt at its exit Level ends outgrown, the sweep starts nothing
    select ends_at_level into v_lv from public.hr_hunt_grounds where hunt_id = c_hunt;
    if v_lv is null then raise exception 'keep-going §4-harness: the Mill Cellar has no exit Level'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, c_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'keep-going §4-harness: the Cellar answered %', v; end if;
    select id into v_sid from public.hunt_sessions where user_id = c_u and slot = 0 and ended_at is null;
    update public.hunt_sessions set entered_at = now() - interval '2 hours', hunt_from = now() - interval '2 hours' where id = v_sid;
    update public.player_state set level_xp = public.hr_char_xp_for_level(v_lv) where user_id = c_u and slot = 0;
    -- the end, the walk home done (the ground's travel back), well inside the ten minutes a waiting hunt is kept
    perform public.hr_hunt_close(v_sid, 'outgrown',
      now() - make_interval(secs => 60 + coalesce((select t.travel_s from public.hr_hunt_travel t where t.hunt_id = c_hunt), 0)), true);
    perform public.hr_hunt_resume(c_u, 0, v_sid, 'outgrown', 0);
    v := public.hr_keep_going_press(c_u);
    if (select after_done->>'state' from public.hunt_sessions where id = v_sid) = 'keep' or coalesce((v->>'went')::int, 0) <> 0
       or exists (select 1 from public.hunt_sessions where user_id = c_u and ended_at is null) then
      raise exception 'keep-going §4(d): with the switch off the hunt % and a hunt started: % (%)', (select after_done from public.hunt_sessions where id = v_sid),
        (select jsonb_agg(hunt_id) from public.hunt_sessions where user_id = c_u and ended_at is null), v; end if;
    -- (e) the switch on: the next such end waits, then goes up the road once
    delete from public.hr_rate_counters where user_id = c_u;
    if coalesce(public.hr_company_line_set('keep_going', 'on', gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'keep-going §4-harness: on refused'; end if;
    update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(v_lv - 1) where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, c_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'keep-going §4-harness: the second Cellar answered %', v; end if;
    select id into v_sid from public.hunt_sessions where user_id = c_u and slot = 0 and ended_at is null;
    update public.hunt_sessions set entered_at = now() - interval '2 hours', hunt_from = now() - interval '2 hours' where id = v_sid;
    update public.player_state set level_xp = public.hr_char_xp_for_level(v_lv) where user_id = c_u and slot = 0;
    perform public.hr_hunt_close(v_sid, 'outgrown',
      now() - make_interval(secs => 60 + coalesce((select t.travel_s from public.hr_hunt_travel t where t.hunt_id = c_hunt), 0)), true);
    perform public.hr_hunt_resume(c_u, 0, v_sid, 'outgrown', 0);
    if (select after_done->>'state' from public.hunt_sessions where id = v_sid) is distinct from 'keep'
       or (select active_kind from public.player_state where user_id = c_u and slot = 0) <> 'idle' then
      raise exception 'keep-going §4(e): the end did not wait: %', (select after_done from public.hunt_sessions where id = v_sid); end if;
    v_next := public.hr_keep_going_ground(c_u, 0, c_hunt);
    if v_next is null then raise exception 'keep-going §4(e): no next ground off the Mill Cellar at Level %', v_lv; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    perform set_config('request.jwt.claim.sub', '', true);
    v := public.hr_keep_going_press(c_u);
    if (select count(*) from public.hunt_sessions where user_id = c_u and ended_at is null) <> 1 or coalesce((v->>'went')::int, 0) <> 1
       or (select hunt_id from public.hunt_sessions where user_id = c_u and ended_at is null) is distinct from v_next
       or (select after_done->>'state' from public.hunt_sessions where id = v_sid) is distinct from 'kept'
       or (select count(*) from public.player_ledger where user_id = c_u and intent = 'keep_going' and meta->>'hunt_session' = v_sid::text) <> 1 then
      raise exception 'keep-going §4(e): the press (%) left % open on % (want %), the hunt %', v, (select count(*) from public.hunt_sessions where user_id = c_u and ended_at is null),
        (select jsonb_agg(hunt_id) from public.hunt_sessions where user_id = c_u and ended_at is null), v_next,
        (select after_done from public.hunt_sessions where id = v_sid); end if;
    select count(*) into v_n from public.hunt_sessions where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_keep_going_press(c_u);
    if (select count(*) from public.hunt_sessions where user_id = c_u) <> v_n or coalesce((v->>'went')::int, 0) <> 0 then
      raise exception 'keep-going §4(e): a second press started another hunt (%)', v; end if;
    -- (f) a stamina end never waits on the press
    select id into v_sid from public.hunt_sessions where user_id = c_u and slot = 0 and ended_at is null;
    perform public.hr_hunt_close(v_sid, 'stamina', now(), true);
    perform public.hr_hunt_resume(c_u, 0, v_sid, 'stamina', 0);
    if (select after_done->>'state' from public.hunt_sessions where id = v_sid) = 'keep' then
      raise exception 'keep-going §4(f): a stamina end waits on the press'; end if;
    raise exception using errcode = 'P0001', message = 'keep-going §4 ok';
  exception when raise_exception then
    if sqlerrm <> 'keep-going §4 ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
end $chk$;
