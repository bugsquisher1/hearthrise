-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1127-storage-first.sql — STORAGE FIRST, THEN THE STORE: EVERY START TAKES THE HUNT'S WORTH OF THE OWN FOOD AND DRINK
--   THE BAR NAMES FROM THE ACCOUNT'S STORAGE (lane/qa15-server, backend-architect, 2026-12-04; QA pass 15 player A, item 1, P1).
--
-- STATUS: supabase/migration-notes/1127-storage-first.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1120-carry-on-company-home.sql (whose hr_carry_on_plan_of it
--   restates whole, PINNED in §0) and after 2027-02-10-party-instance-reset.sql (whose hr_hunt_enter_for it restates whole, PINNED).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG (QA pass 15, build 4c883f4d7c) ───────────────────────────────────
-- Hunts read "Drink: 20,878 Turnip Juice in Storage, then Thin Turnip Juice", the bar read "Out of Turnip Juice", and over 11 h 39 m a hero
-- bought 4,387 Thin Turnip Juice (31,702 gp) from the store; after a manual Withdraw it drank "Turnip Juice from the bag x52". ROOT CAUSE:
-- a hunt packs only the hero's own bag (hr_hunt_enter_for judges and packs p_bag against player_inventory), and Storage reached a hunt only
-- by Withdraw, or by Carry on topping up a line THE LAST HUNT CARRIED to its loaded count (1024/1051 hr_carry_on_plan_of). A job's goods
-- land in Storage (1110: Plain goods to account_bank), so pressed juice and cooked food were never carried unless the player moved them
-- by hand; the line that never loaded (loaded 0) was never topped up either. Food is the same class: "Food: 40 Cooked Shrimp in Storage,
-- then Salted Shrimp" was as untrue as the drink line. Both are fixed here, by one rule at the one door every start goes through.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- THE RULE: a start takes, from the account's Storage into the hero's bag and so into the hunt, each own food and own drink the bar it
--   runs names, up to THE HUNT'S WORTH; the store stays behind it inside the hunt as ever. Never more than Storage holds (after the heroes
--   before this one in the same press), never a new bag stack past the bag's stack cap (hr_bank_move_stack's own fuse), never a new hunt
--   bag line past bag_lines, never a line past 100,000 (the door's bad_qty bound).
-- THE HUNT'S WORTH (hr_hunt_draw_target): ceil(H x R), at most H / the consumable lane (one use a 2 s lane, the most a hunt can spend) and
--   100,000, where
--   H  the time this hunt can run: the hero's stamina now (hr_stamina_of), at most the start's hours limit
--   R  this hero's own uses an hour of that KIND (food, drink) on its newest hunt of at least ten minutes: every own use of the kind plus
--      every store use of the kind (hunt_session_tally.supplies + .bought; a food or drink store row is one use a buy, sheaf 1) over the
--      stamina it paid (paid_ms); a line that ran dry there (its slot_dry event) is measured over the time to its dry too, so a bar with
--      no store behind it does not keep measuring the shortfall; a hero with no such hunt takes the item's kit, one hero's hunted hour of
--      it (hr_trade_recipes.out, src/core/trades.js setGoods: what the Work window calls "an hour of hunting"). So a hero that drank
--      nothing last hunt takes no juice, and a Mage that drank 300 an hour takes 300 an hour: the account's other heroes keep the rest.
-- THE BAR'S LINES (hr_hunt_draw_items): of its enabled consume slots naming an own hunt supply of kind heal or mana (hr_hunt_supplies; the
--   store's rows are never there), the first of each kind in slot order: a second own line of a kind runs only once the first is spent.
-- hr_hunt_enter_for (RESTATED WHOLE, marker STORAGE-FIRST): after the ONE predicate and the play cap answer and the session opens, when
--   Storage holds any own food or drink and the account's Storage key (hr:depot, hr_bank_move's) can be TAKEN WITHOUT A WAIT,
--   hr_hunt_storage_draw moves each line's draw Storage -> bag (hr_bank_move_stack: locked, fused, journalled bank_withdraw, one row a
--   stack) and adds it to the bag's line, which the pack then moves bag -> hunt (hunt_pack) as before. A refused start writes nothing
--   (the draw runs only after every refusal). Every door goes through it: Enter (hr_hunt_enter, the
--   client's packFor bag), the party starts, the pending walk, the boss call and hall, the run, Hunt again (hr_hunt_restart) and Carry on.
-- hr_carry_on_plan_of (RESTATED WHOLE, marker STORAGE-FIRST): each hero's `storage` lines also carry its bar's draw, over what the bag
--   holds and the last hunt's lines already take, from what Storage has left after the heroes before it; a new stack needs room. The press
--   (hr_carry_on step 6) withdraws exactly those lines, so the card's "Takes from Storage" is what moves, and the door finds the bag at its
--   worth and draws nothing more. KNOWN EDGE: the plan reads the bar in use now; when the ground's Setup is another Setup with another own
--   food or drink, the press switches to it (step 4) and the door draws for the bar the hunt runs, more than the card said.
-- REFUSAL CODES NEW: none. A draw that finds no room or no stock is skipped; the store tops the line up inside the hunt.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- THE STORAGE KEY IS TRIED, NEVER WAITED FOR (pg_try_advisory_xact_lock). Two orders already meet at this door: hr_carry_on takes the
--   account's Storage key and THEN, per hero, the play locks (inside this door); a party start takes every seat's account play locks up
--   front (hr_play_lock_seats) and THEN enters each seat here. A wait for the key here would let a party start holding account X's play
--   lock wait on X's Storage key while X's Carry on, holding that key, waits on the play lock: a deadlock. Tried, the door never waits on
--   it, so it adds no edge to any wait graph. A start whose account's key is held by another write (a Withdraw, a build, a Carry on, a
--   sibling hero's start in the same instant) draws nothing and hunts on its bag with the store behind, exactly as before this file; a
--   door inside hr_carry_on already holds the key (advisory locks are re-entrant in a session), so the press's heroes always draw. Under
--   the key the Storage and bag rows are hr_bank_move_stack's own (for update); every account_bank writer of note takes the same key.
-- Idempotent: the doors' own keys and receipts (a replayed Enter or press answers the first one's decision and draws nothing again). The
--   rule reads only server rows (the bar, the bag, Storage, the hero's own tally and stamina); no client number reaches it.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None new: no verb, argument, grant, table or column. The draw moves the account's OWN Storage stack into its OWN hero's bag (exactly what
--   Withdraw does by hand), journalled, under the house's fuses; no item, gold or XP crosses a hero's account. The three helpers are
--   revoked from every client role and the engine (asserted in §4). The client cannot choose how much is drawn: the bar, the stamina and
--   the hero's last tally are server rows. Not on the pre-EA Security list (no gold, Crowns, price, drop or trade moves).
--
-- ── COST (100x: 2,000 accounts x 4 heroes x 10 h) ────────────────────────────
-- Off the settle path: a start only. Per start: one indexed exists() on account_bank (the account's own rows); when it holds an own food
--   or drink, one tried advisory key, one settings view, per bar line (at most two) one indexed read of the hero's newest 20 sessions joined to
--   their tally, one indexed read of that session's events, and one hr_bank_move_stack (one ledger row) a line drawn. About 4 starts a
--   hero-day: ~32,000 starts and at most ~64,000 bank_withdraw rows a day (~13 MB a day of ledger at ~200 bytes a row), the same rows a
--   Withdraw by hand writes; none per tick.
--
-- BROWSER: none needed. Before you go's "Drink: 20,878 Turnip Juice in Storage, then Thin Turnip Juice" (src/shell/hunt-go.js) is now what
--   the start does; its Withdraw offer still works and is no longer required.
-- EDGE: none. The engine spends the hunt bag it is handed, as before.
-- GUARDS: tests/storage-first.mjs SF1-RULE, SF1-DOORS (Enter, a refused start, Hunt again and Carry on), SF1-SHARE (four heroes, one
--   Storage), SF1-KEY (the key tried, never waited for), SF1-BOTH (the hunt viewed and closed on the real settle drinks the drawn juice and
--   buys no Thin Turnip Juice); tests/carry-on.mjs CO-APPLY; and this file's §6.
-- REVERSIBLE: restate hr_hunt_enter_for from 2027-02-10-party-instance-reset.sql (md5 dc7e7616c6c4edc5a50da6c518625c08) and
--   hr_carry_on_plan_of from 1120-carry-on-company-home.sql (md5 283df2b4b99057f348e5b6664e2626ec), then drop the three helpers. Drawn goods
--   stay where they lie (a hero's bag or its hunt bag, journalled). No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each restated body is the chain end this file was written against or this file's own (a second apply): md5 of prosrc, CRs removed.
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)') is null
     or to_regprocedure('public.hr_stamina_of(uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_hunt_settings_view(uuid,integer)') is null
     or to_regprocedure('public.hr_play_lock_for(uuid)') is null
     or to_regclass('public.hr_trade_recipes') is null or to_regclass('public.hr_trade_kinds') is null
     or to_regclass('public.hr_hunt_lanes') is null or to_regclass('public.hunt_session_tally') is null then
    raise exception 'PRECONDITION: a helper or table this file reads is missing'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)');
  -- ...or 1176-hunt-restock-storage.sql's (b084e289: it splices this body after this file, so a retry of this file finds it; this file
  -- lays its own image back and a retry of 1176 splices it again), or 1183-play-cap-account.sql's (5283b840: it restates this body after
  -- 1176 with the play cap per account only; this file's image still resolves there, 1183 keeping hr_play_refusal's signature), or
  -- 1203-tally-own-take.sql's (0394fb89: 1183's body, the hero's standing tally takes landing at its start; tests/carry-on.mjs CO-APPLY
  -- lays this file again over it, and 1203 after it), or 1687-job-then-train.sql's (d798f158: 1203's body, a party hero's training opening
  -- on its own instance; the same second lay).
  if v_md5 is null or v_md5 not in ('dc7e7616c6c4edc5a50da6c518625c08', '284e35fd449021f2c2a5122250fa039f', 'b084e28923eea98d647504720e1b4341',
                                    '5283b840d4a9ffc9a125febbdd8b3735', '0394fb8972f87d1e32d461ad1d20d7c1', 'd798f158a54533ec6d3089f4f159db9a') then
    raise exception 'PIN: hr_hunt_enter_for prosrc md5 is %, expected 2027-02-10-party-instance-reset.sql''s dc7e7616 or this file''s. Re-cut this file.', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_carry_on_plan_of(uuid,integer[])');
  if v_md5 is null or v_md5 not in ('283df2b4b99057f348e5b6664e2626ec', '5dc6fb3ad7c41b8494245496cef32707') then
    raise exception 'PIN: hr_carry_on_plan_of prosrc md5 is %, expected 1120-carry-on-company-home.sql''s 283df2b4 or this file''s. Re-cut this file.', v_md5; end if;
  -- the Storage key this file shares with every Storage writer (hr_carry_on takes it before its doors): still spelt the same there
  if strpos((select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_carry_on(integer[],bigint,uuid)'::regprocedure),
            'pg_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_uid::text, 0))') = 0 then
    raise exception 'PIN: hr_carry_on no longer takes the Storage key this file shares (hr:depot)'; end if;
end $mig$;

-- ── §1 THE BAR'S OWN FOOD AND DRINK (internal) ───────────────────────────────
create or replace function public.hr_hunt_draw_items(p_slots jsonb)
returns text[] language sql stable set search_path = public, pg_catalog as $fn$
  -- STORAGE-FIRST (1127-storage-first.sql): of a bar's enabled consume slots that name an own hunt supply of kind heal or mana, the first of
  -- each kind in slot order (a second own line of a kind runs only once the first is spent). The store's rows are never in hr_hunt_supplies.
  select coalesce(array_agg(x.item order by x.n), '{}'::text[])
    from (select distinct on (q.kind) q.item_id as item, s.n
            from jsonb_array_elements(case when jsonb_typeof(p_slots) = 'array' then p_slots else '[]'::jsonb end) with ordinality s(e, n)
            join public.hr_hunt_supplies q on q.item_id = (case when jsonb_typeof(s.e) = 'object' then s.e->'action'->>'id' end)
                                          and q.kind in ('heal', 'mana')
           where jsonb_typeof(s.e) = 'object' and s.e->'action'->>'type' = 'consume' and coalesce(s.e->>'enabled', 'true') <> 'false'
           order by q.kind, s.n) x
$fn$;

-- ── §2 THE HUNT'S WORTH (internal) ───────────────────────────────────────────
create or replace function public.hr_hunt_draw_target(p_uid uuid, p_slot int, p_item text, p_hours_ms bigint)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
-- STORAGE-FIRST (1127-storage-first.sql): how many of own food or drink p_item a hunt of p_hours_ms should carry: ceil(H x R), at most one use
-- a consumable lane and 100,000. R is this hero's own uses an hour of the item's kind on its newest hunt of ten minutes or more (own uses +
-- store uses over the stamina paid; a line that ran dry there, also over its time to dry), else the item's kit hour (setGoods).
declare
  c_min_ms constant bigint := 600000;
  v_kind text;
  v_t    record;
  v_num  numeric := 0;                         -- the rate as uses (v_num) over milliseconds (v_den): whole numbers, so ceil is exact
  v_den  numeric := 1;
  v_own  numeric;
  v_dms  numeric;
  v_dry  timestamptz;
  v_lane bigint;
begin
  if p_uid is null or p_item is null or coalesce(p_hours_ms, 0) <= 0 then return 0; end if;
  select q.kind into v_kind from public.hr_hunt_supplies q where q.item_id = p_item and q.kind in ('heal', 'mana');
  if v_kind is null then return 0; end if;
  select h.id, h.hunt_from, t.paid_ms, t.supplies, t.bought into v_t
    from (select x.id, x.hunt_from, x.entered_at from public.hunt_sessions x
           where x.user_id = p_uid and x.slot = p_slot order by x.entered_at desc limit 20) h
    join public.hunt_session_tally t on t.session_id = h.id
   where t.paid_ms >= c_min_ms
   order by h.entered_at desc, h.id limit 1;
  if found then
    select coalesce(sum(u.n), 0) into v_num from (
      select (s.value #>> '{}')::numeric as n
        from jsonb_each(case when jsonb_typeof(v_t.supplies) = 'object' then v_t.supplies else '{}'::jsonb end) s
        join public.hr_hunt_supplies q on q.item_id = s.key and q.kind = v_kind
       where jsonb_typeof(s.value) = 'number'
      union all
      select (b.value #>> '{}')::numeric
        from jsonb_each(case when jsonb_typeof(v_t.bought) = 'object' then v_t.bought else '{}'::jsonb end) b
        join public.hr_hunt_basic_supplies q on q.basic_id = b.key and q.kind = v_kind
       where jsonb_typeof(b.value) = 'number') u;
    v_den := v_t.paid_ms;
    -- a line that ran dry there, measured over its time to dry too: the faster of the two
    select min(e.at) into v_dry from public.hunt_session_events e
     where e.session_id = v_t.id and e.type = 'slot_dry' and e.data->>'item' = p_item;
    if v_dry is not null and jsonb_typeof(v_t.supplies->p_item) = 'number' then
      v_own := (v_t.supplies->>p_item)::numeric;
      v_dms := greatest(c_min_ms, floor(extract(epoch from (v_dry - v_t.hunt_from)) * 1000));
      if v_own * v_den > v_num * v_dms then v_num := v_own; v_den := v_dms; end if;
    end if;
  else
    v_num := coalesce((select max(r.out) from public.hr_trade_recipes r join public.hr_trade_kinds k on k.kind = r.kind
                        where r.face = p_item and k.line = 'meal'), 0);
    v_den := 3600000;
  end if;
  v_lane := (select l.ms from public.hr_hunt_lanes l where l.lane = 'consumable' and l.active);
  return greatest(0, least(ceil(v_num * p_hours_ms / v_den), case when coalesce(v_lane, 0) > 0 then p_hours_ms / v_lane + 1 else 0 end, 100000))::bigint;
end $fn$;

-- ── §3 THE DRAW (internal; the caller holds the hero's lock and the Storage key, and has opened the session) ──
create or replace function public.hr_hunt_storage_draw(p_uid uuid, p_slot int, p_bag jsonb, p_hours int)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- STORAGE-FIRST (1127-storage-first.sql): for each own food and drink of the bar the open session runs (hr_hunt_draw_items over
-- hr_hunt_settings_view), Storage -> bag up to the hunt's worth over what the hunt's line already carries (hr_bank_move_stack: the
-- account's row locked, the bag's stack fuse, one bank_withdraw row), added to that line. Answers { bag: the bag to pack, drawn: [{item, qty}] }.
declare
  v_lines  int := coalesce(public.hr_hunt_limit('bag_lines'), 0);
  v_bag    jsonb := case when jsonb_typeof(p_bag) = 'array' then p_bag else '[]'::jsonb end;
  v_drawn  jsonb := '[]'::jsonb;
  v_ms     bigint;
  v_cap    int;
  v_item   text;
  v_line   bigint;
  v_i      int;
  v_stored bigint;
  v_take   bigint;
begin
  v_ms := coalesce(public.hr_stamina_of(p_uid, p_slot, now()), 0);
  if p_hours is not null then v_ms := least(v_ms, p_hours::bigint * 3600000); end if;
  if v_ms <= 0 then return jsonb_build_object('bag', v_bag, 'drawn', v_drawn); end if;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  foreach v_item in array public.hr_hunt_draw_items(public.hr_hunt_settings_view(p_uid, p_slot)->'slots') loop
    select coalesce(max(b.qty), 0) into v_stored from public.account_bank b where b.user_id = p_uid and b.item_id = v_item;
    continue when v_stored <= 0;
    select (x.e->>'qty')::bigint, (x.n - 1)::int into v_line, v_i
      from jsonb_array_elements(v_bag) with ordinality x(e, n) where x.e->>'item' = v_item limit 1;
    v_take := least(greatest(public.hr_hunt_draw_target(p_uid, p_slot, v_item, v_ms) - coalesce(v_line, 0), 0),
                    v_stored, greatest(0, 100000 - coalesce(v_line, 0)));
    continue when v_take <= 0;
    continue when v_line is null and jsonb_array_length(v_bag) >= v_lines;   -- the hunt bag has no line left for it
    continue when public.hr_bank_move_stack(p_uid, p_slot, v_item, v_take, 'withdraw', coalesce(v_cap, 0)) is not null;   -- no bag room
    v_bag := case when v_line is null then v_bag || jsonb_build_array(jsonb_build_object('item', v_item, 'qty', v_take))
                  else jsonb_set(v_bag, array[v_i::text, 'qty'], to_jsonb(v_line + v_take)) end;
    v_drawn := v_drawn || jsonb_build_array(jsonb_build_object('item', v_item, 'qty', v_take));
  end loop;
  return jsonb_build_object('bag', v_bag, 'drawn', v_drawn);
end $fn$;

do $mig$
declare v_f text; v_r text;
begin
  foreach v_f in array array['public.hr_hunt_draw_items(jsonb)', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)',
                             'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_f);
    foreach v_r in array array['hr_engine'] loop
      if exists (select 1 from pg_roles where rolname = v_r) then execute format('revoke all on function %s from %I', v_f, v_r); end if;
    end loop;
  end loop;
end $mig$;

-- ── §4 THE ONE DOOR EVERY START GOES THROUGH (RESTATED WHOLE: 2027-02-10-party-instance-reset.sql's body + STORAGE-FIRST) ──
create or replace function public.hr_hunt_enter_for(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare
  -- PARTY-FLOW (2026-10-28-party-flow.sql): a ground-less party matches no hunt; a restarted instance takes the new ground.
  -- TOWN-YIELDS (2026-10-30-town-activity-yields.sql): a town activity yields to the hunt instead of refusing it.
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): the locks first, then ONE predicate
  -- (hr_hunt_enter_check, the party view's seat readiness asks the same), and nothing is written before it answers;
  -- the set the session opened on is remembered for the ground (hunt_density.preset).
  -- PLAY-CAP (2027-01-19-play-cap.sql): the account's and the network's play locks before the predicate, then the cap
  -- (hr_play_refusal) on a hero not playing yet; the pointer's trigger (hr_play_cap_guard) stamps its network.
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
  v_net  bytea;
begin
  if v_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_bag is null then p_bag := '[]'::jsonb; end if;

  -- THE LOCKS (order: the party row, the character, the bag's stock rows), then the one predicate.
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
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
  -- THE PLAY CAP'S LOCKS (2027-01-19-play-cap.sql): the account's, then its network's (hr_play_lock_for), after the
  -- character's and before any count is read, so a second start on this account or this network waits here until
  -- this one commits, then counts it.
  v_net := public.hr_play_lock_for(v_uid);
  v_r := public.hr_hunt_enter_check(v_uid, p_slot, p_hunt, p_bag, p_preset, p_hours);
  if v_r is not null then return v_r; end if;
  -- THE PLAY CAP (Tyler 2026-10-17: "Up to 4 characters can play AT ONCE, free. A 4-per-hashed-IP concurrent cap is
  -- mandatory"): a hero not playing yet enters only beside fewer than the cap other playing heroes of its account and
  -- of its network. One already playing (a town activity, which yields below) adds nobody and is never refused here.
  if not public.hr_playing(v_uid, p_slot) then
    v_r := public.hr_play_refusal(v_uid, p_slot, v_net);
    if v_r is not null then return v_r; end if;
  end if;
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
  if exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id and q.kind in ('heal', 'mana')
              where b.user_id = v_uid and b.qty > 0) then
    if pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)) then
      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->'bag';
    end if;
  end if;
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

-- ── §5 THE CARRY ON CARD SAYS THE DRAW (RESTATED WHOLE: 1120-carry-on-company-home.sql's body + STORAGE-FIRST) ──
create or replace function public.hr_carry_on_plan_of(p_uid uuid, p_slots integer[])
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- COMPANY-START (1051-company-start.sql): a hero with no last hunt goes to its plan's ground; a plan newer than the last hunt wins; the
-- Setup is the ground's pointer (else the first); a pending seat is named (`joins`).
-- CARRY-ON-COMPANY-HOME (1120-carry-on-company-home.sql): a hero whose own Leave brought its party home goes back with the party.
-- STORAGE-FIRST (1127-storage-first.sql): each hero's `storage` also carries the hunt's worth of its bar's own food and drink.
declare
  v_st      record;
  v_s       public.hunt_sessions%rowtype;
  v_t       public.hunt_sessions%rowtype;
  v_p       public.hunt_parties%rowtype;
  v_party   uuid;
  v_hunt    text;
  v_planned boolean;
  v_preset  int;
  v_hours   int;
  v_why     text;
  v_detail  jsonb;
  v_r       jsonb;
  v_b       record;
  v_avail   bigint;
  v_take    bigint;
  v_stacks  int;
  v_storage jsonb;
  v_short   jsonb;
  v_back    jsonb;                             -- what the last hunt's close handed back, per item
  v_need    bigint;                            -- what the last hunt spent of a line
  v_tiers   int[];
  v_tier    int;
  v_lv      int;
  v_price   bigint;
  v_bless   jsonb;
  v_bgold   bigint;
  v_drawn   jsonb := '{}'::jsonb;              -- Storage an earlier hero of this press already takes, per item
  v_purse   bigint := public.hr_purse_of(p_uid);
  v_gold    bigint := 0;
  v_go      int := 0;
  v_heroes  jsonb := '[]'::jsonb;
  v_ms      bigint;                            -- STORAGE-FIRST: the time this hunt can run
  v_item    text;
  v_held    bigint;
  v_stored  bigint;
  v_got     bigint;                            -- what the last hunt's lines above already take of the item
begin
  if p_uid is null then return jsonb_build_object('heroes', v_heroes, 'go', 0, 'gold', 0); end if;
  for v_st in select ps.slot, ps.active_kind, ps.bank_cap, ps.after_choice, hp.hunt_id as plan_hunt, hp.updated_at as plan_at, hp.party_with
                from public.player_state ps
                left join public.hero_plans hp on hp.user_id = ps.user_id and hp.slot = ps.slot
               where ps.user_id = p_uid and (p_slots is null or ps.slot = any (p_slots))
               order by ps.slot loop
    v_why := null; v_detail := null; v_storage := '[]'::jsonb; v_short := '[]'::jsonb; v_bless := null; v_bgold := 0; v_s := null; v_t := null;
    select * into v_s from public.hunt_sessions h where h.user_id = p_uid and h.slot = v_st.slot
     order by h.entered_at desc, h.id limit 1;
    if v_s.id is not null and v_s.ended_at is null then
      v_heroes := v_heroes || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
        'state', 'busy', 'hunt', v_s.hunt_id,
        'why', case when exists (select 1 from public.hr_training_grounds g where g.hunt_id = v_s.hunt_id) then 'training' else 'hunting' end,
        'joins', case when v_st.party_with is not null then public.hr_character_name(p_uid, v_st.party_with) end)));
      continue;
    end if;
    -- A YARD SESSION THE HUNT'S OWN PLAN OPENED (hr_hunt_after_start) points back at that hunt: the hunt is what carries on.
    if v_s.id is not null and exists (select 1 from public.hr_training_grounds g where g.hunt_id = v_s.hunt_id) then
      select * into v_t from public.hunt_sessions h
       where h.user_id = p_uid and h.slot = v_st.slot and h.after_done->>'session' = v_s.id::text
       order by h.entered_at desc, h.id limit 1;
      if v_t.id is not null then v_s := v_t; end if;
    end if;
    -- THE PLAN'S GROUND: the newest decision wins: a plan set after the last hunt (or for a hero that never hunted), else what it did last.
    v_planned := v_st.plan_hunt is not null and (v_s.id is null or v_st.plan_at > v_s.entered_at);
    v_hunt := case when v_planned then v_st.plan_hunt else v_s.hunt_id end;
    -- THE PLAYER'S OWN STOP STANDS: on the whole-account press a hero the player took out by hand stays out (its own Hunt again remains),
    -- unless its plan was set since, or ITS LEAVE BROUGHT ITS PARTY HOME (hr_carry_on_home_with): that was the company's end, and the press
    -- that sends the others back sends it too (QA pass 13: three went out and the leader stood in town).
    if p_slots is null and not v_planned and v_s.id is not null and v_s.end_reason in ('left', 'changed')
       and not public.hr_carry_on_home_with(p_uid, v_st.slot, v_s.id) then
      v_heroes := v_heroes || jsonb_build_array(jsonb_build_object('slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
        'state', 'parked', 'hunt', v_s.hunt_id, 'why', v_s.end_reason));
      continue;
    end if;
    -- THE PARTY: the one it sits in, or the one its pending seat joins (the partner's): a member goes where its party goes; a party with no
    -- ground yet goes where its leader's plan or last hunt went (a recruit seated beside a hunter goes with it).
    v_p := null;
    v_party := coalesce(case when v_st.party_with is not null then public.hr_hunt_party_of(p_uid, v_st.party_with) end,
                        public.hr_hunt_party_of(p_uid, v_st.slot));
    if v_party is not null then
      select * into v_p from public.hunt_parties where id = v_party;
      v_hunt := coalesce(v_p.hunt_id, public.hr_hero_ground_of(v_p.leader_user, v_p.leader_slot), v_hunt,
                         case when v_st.party_with is not null then public.hr_hero_ground_of(p_uid, v_st.party_with) end);
    end if;
    continue when v_hunt is null;   -- never hunted, no plan and no party with a ground: nothing to start
    if v_party is not null then
      -- PARTY-LEADER-STARTS (2027-02-20): only the leader starts a party's hunt; this press is the leader's when the leader is the
      -- caller's own hero. Another account's party is only joined while it hunts.
      if v_p.leader_user <> p_uid
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
        v_why := 'party_leader';
        v_detail := jsonb_build_object('leader', public.hr_character_name(v_p.leader_user, v_p.leader_slot));
      end if;
    end if;
    -- THE SETUP: the ground's pointer while that Setup exists, else the first (CH11-3: "A ground with no pointer uses the hero's first Setup").
    v_preset := coalesce(public.hr_ground_setup_of(p_uid, v_st.slot, v_hunt), 0);
    v_hours := case when v_s.id is not null and v_s.hunt_id = v_hunt then v_s.hours_limit end;
    -- THE DOOR'S OWN PREDICATE (every refusal hr_hunt_enter_for answers, in its order), the bag aside: its lines are built below.
    if v_why is null then
      v_r := public.hr_hunt_enter_check(p_uid, v_st.slot, v_hunt, '[]'::jsonb, v_preset, v_hours);
      if v_r is not null then v_why := coalesce(v_r->>'error', 'refused'); v_detail := nullif(v_r - 'ok' - 'error', '{}'::jsonb); end if;
    end if;
    -- BLESSINGS: the tiers the last hunt's death used (the death popup's own ledger row, hr_death_log_view) the hero lacks now, each at
    -- the server's price at its Level now; the purse must pay them all.
    if v_why is null and v_s.id is not null and v_s.end_reason = 'died' then
      select array_agg(distinct x.t order by x.t) into v_tiers
        from (select (jsonb_array_elements_text(l.meta->'tiers'))::int as t
                from public.hunt_session_events e
                join public.player_ledger l on l.session_id = e.session_id and l.user_id = p_uid and l.slot = v_st.slot
                 and l.intent = 'blessing_used' and l.at >= e.at and l.at < e.at + interval '2 days'
               where e.session_id = v_s.id and e.type = 'death') x
       where not exists (select 1 from public.player_blessings pb where pb.user_id = p_uid and pb.slot = v_st.slot and pb.tier = x.t);
      if coalesce(cardinality(v_tiers), 0) > 0 then
        v_lv := greatest(1, coalesce(public.hr_level_of(p_uid, v_st.slot), 1));
        v_bless := '[]'::jsonb;
        foreach v_tier in array v_tiers loop
          v_price := public.hr_blessing_price(v_tier, v_lv);
          v_bless := v_bless || jsonb_build_array(jsonb_build_object('tier', v_tier, 'price', v_price));
          v_bgold := v_bgold + coalesce(v_price, 0);
        end loop;
        if v_bgold > v_purse then
          v_why := 'insufficient_gold'; v_detail := jsonb_build_object('need', v_bgold, 'have', v_purse);
        end if;
      end if;
    end if;
    -- STORAGE FIRST, THEN THE STORE (Tyler 10-16; 27-retention.md "26 home"): each line of the last hunt topped up to its loaded count
    -- from the account's Storage, no further than Storage holds after the heroes before this one; a new bag stack needs room. A hero with
    -- no last hunt on this ground brings no lines: the store tops it up inside the hunt, as ever.
    -- SHORT IS OF WHAT THE LAST HUNT SPENT (QA pass 14: Brannoc held 22,829 Cooked Shrimp and read "Short: 780", the 780 his last hunt ate
    -- out of the whole stack Enter carried): its loaded count less what the close handed back (the hunt_return journal of its bag side),
    -- read inside that hunt's own window (its rows are journalled at or after its entry), never a lifetime scan of the ledger.
    if v_why is null then
      select count(*) into v_stacks from public.player_inventory i where i.user_id = p_uid and i.slot = v_st.slot;
      select coalesce(jsonb_object_agg(x.item_id, x.n), '{}'::jsonb) into v_back
        from (select l.item_id, -sum(l.qty) as n from public.player_ledger l
               where l.session_id = v_s.id and l.intent = 'hunt_return' and l.qty < 0 and l.at >= v_s.entered_at
               group by l.item_id) x;
      for v_b in select b.item_id, b.qty_loaded, coalesce(pi.qty, 0)::bigint as held, coalesce(ab.qty, 0)::bigint as stored
                   from public.hunt_bag b
                   left join public.player_inventory pi on pi.user_id = p_uid and pi.slot = v_st.slot and pi.item_id = b.item_id
                   left join public.account_bank ab on ab.user_id = p_uid and ab.item_id = b.item_id
                  where b.session_id = v_s.id and b.qty_loaded > 0
                  order by b.essential desc, b.item_id loop
        v_avail := greatest(0, v_b.stored - coalesce((v_drawn->>v_b.item_id)::bigint, 0));
        v_take := least(greatest(v_b.qty_loaded - v_b.held, 0), v_avail);
        if v_take > 0 and v_b.held = 0 then
          if v_stacks >= coalesce(v_st.bank_cap, 0) then v_take := 0; else v_stacks := v_stacks + 1; end if;
        end if;
        if v_take > 0 then
          v_storage := v_storage || jsonb_build_array(jsonb_build_object('item', v_b.item_id, 'qty', v_take));
          v_drawn := v_drawn || jsonb_build_object(v_b.item_id, coalesce((v_drawn->>v_b.item_id)::bigint, 0) + v_take);
        end if;
        v_need := greatest(v_b.qty_loaded - coalesce((v_back->>v_b.item_id)::bigint, 0), 0);
        if v_need - v_b.held - v_take > 0 then
          v_short := v_short || jsonb_build_array(jsonb_build_object('item', v_b.item_id, 'qty', v_need - v_b.held - v_take));
        end if;
      end loop;
      -- STORAGE-FIRST (1127-storage-first.sql): THE BAR'S OWN FOOD AND DRINK, each topped up to the hunt's worth (hr_hunt_draw_target, the
      -- door's own rule) over what the bag holds and the lines above already take, from what Storage has left after the heroes before this
      -- one; a new stack needs room. The press withdraws exactly these lines, and the door then finds the bag at its worth.
      v_ms := coalesce(public.hr_stamina_of(p_uid, v_st.slot, now()), 0);
      if v_hours is not null then v_ms := least(v_ms, v_hours::bigint * 3600000); end if;
      if v_ms > 0 then
        foreach v_item in array public.hr_hunt_draw_items(public.hr_hunt_settings_view(p_uid, v_st.slot)->'slots') loop
          select coalesce(max(pi.qty), 0) into v_held from public.player_inventory pi
           where pi.user_id = p_uid and pi.slot = v_st.slot and pi.item_id = v_item;
          select coalesce(max(ab.qty), 0) into v_stored from public.account_bank ab where ab.user_id = p_uid and ab.item_id = v_item;
          v_got := coalesce((select sum((e->>'qty')::bigint) from jsonb_array_elements(v_storage) e where e->>'item' = v_item), 0);
          v_avail := greatest(0, v_stored - coalesce((v_drawn->>v_item)::bigint, 0));
          v_take := least(greatest(public.hr_hunt_draw_target(p_uid, v_st.slot, v_item, v_ms) - least(v_held, 100000) - v_got, 0), v_avail,
                          greatest(0, 100000 - least(v_held, 100000) - v_got));
          if v_take > 0 and v_held = 0 and v_got = 0 then
            if v_stacks >= coalesce(v_st.bank_cap, 0) then v_take := 0; else v_stacks := v_stacks + 1; end if;
          end if;
          continue when v_take <= 0;
          v_storage := case when v_got > 0
            then (select jsonb_agg(case when e->>'item' = v_item then jsonb_build_object('item', v_item, 'qty', (e->>'qty')::bigint + v_take) else e end
                                   order by o) from jsonb_array_elements(v_storage) with ordinality x(e, o))
            else v_storage || jsonb_build_array(jsonb_build_object('item', v_item, 'qty', v_take)) end;
          v_drawn := v_drawn || jsonb_build_object(v_item, coalesce((v_drawn->>v_item)::bigint, 0) + v_take);
        end loop;
      end if;
      v_purse := v_purse - v_bgold;
      v_gold := v_gold + v_bgold;
      v_go := v_go + 1;
    end if;
    v_heroes := v_heroes || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
      'state', case when v_why is null then 'go' else 'no' end, 'why', v_why, 'detail', v_detail,
      'hunt', v_hunt, 'session', v_s.id, 'ended', v_s.end_reason, 'planned', case when v_planned then true end,
      'party', v_party is not null, 'preset', v_preset, 'hours', v_hours,
      'joins', case when v_st.party_with is not null then public.hr_character_name(p_uid, v_st.party_with) end,
      'storage', case when v_why is null then v_storage end, 'short', case when v_why is null then v_short end,
      'bless', v_bless, 'bless_gold', case when v_bless is not null then v_bgold end,
      'loot', case when v_why is null then exists (select 1 from public.player_inventory i
                                                     join public.player_item_rules r on r.user_id = i.user_id and r.slot = i.slot and r.item_id = i.item_id
                                                    where i.user_id = p_uid and i.slot = v_st.slot and i.qty > 0 and not r.locked
                                                      and r.loot_rule in ('deposit', 'sell')) end,
      'job', case when v_st.active_kind in ('gather', 'artisan', 'training') then v_st.active_kind end,
      'after', v_st.after_choice)));
  end loop;
  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold,
    'wear_upgrades', coalesce((select c.wear_upgrades from public.company_plans c where c.user_id = p_uid), true));
end $fn$;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: both restated bodies are this file's; the helpers and the plan run for no client role and no engine; hygiene STRICT green
-- (b) THE RULE: a hero with no hunt on record takes its kit hour a stamina hour; a hero whose last hunt drank 300 an hour (all from the store)
--     takes 300 an hour; one whose last hunt drank nothing takes none; a line that ran dry an hour in is measured over that hour; the lane caps
-- (c) ★ THE QA REPRO, the client's Enter: a hero made by the real verb (the untouched bar: own Cooked Shrimp, own Turnip Juice), its start
--     kit in the bag, 20,878 Turnip Juice and 500 Cooked Shrimp in Storage, enters with its packFor bag: the hunt carries the juice's worth
--     and the food's, Storage gives exactly that, one bank_withdraw row a line, and the rest stays in Storage
-- (d) a refused start (hours out of range) takes nothing from Storage and journals nothing
-- (e) ★ CARRY ON: two heroes, one Storage too small for both: the card's storage lines are the draw, the first hero's worth first and the
--     second the rest; the press withdraws exactly those lines, each hunt carries them, Storage ends empty and never below
do $chk$
declare
  c_a  constant uuid := '000000d7-0000-4000-a000-0000001127a1';
  k    constant text := '000000d7-0000-4000-b000-0000';
  v jsonb; v_hunt text; v_n int; v_s uuid; v_want bigint; v_want2 bigint; v_food bigint; v_f text; v_r text; v_kit bigint; v_ms bigint; v_left bigint;
  v_bag jsonb; v_plan jsonb; v_juice bigint;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure)
     <> '284e35fd449021f2c2a5122250fa039f'
     or (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_carry_on_plan_of(uuid,integer[])'::regprocedure)
     <> '5dc6fb3ad7c41b8494245496cef32707' then
    raise exception 'storage-first §6(a): a restated body is not this file''s (enter_for %, plan %)',
      (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure),
      (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_carry_on_plan_of(uuid,integer[])'::regprocedure); end if;
  foreach v_f in array array['public.hr_hunt_draw_items(jsonb)', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)',
                             'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)', 'public.hr_carry_on_plan_of(uuid,integer[])',
                             'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_f, 'execute') then
        raise exception 'storage-first §6(a): % is executable by %', v_f, v_r; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    update public.hr_hunt_config set enabled = true where id;
    v_hunt := 'mill_cellar';
    if not exists (select 1 from public.hr_hunt_grounds where hunt_id = v_hunt) then raise exception 'storage-first §6-harness: no %', v_hunt; end if;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'storage-first §6 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    for v_n in 0..1 loop
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'storage-first §6-harness: hero % refused: %', v_n, v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    v_ms := public.hr_stamina_of(c_a, 0, now());
    v_kit := (select max(r.out) from public.hr_trade_recipes r where r.face = 'turnip_juice');
    if coalesce(v_ms, 0) <= 0 or coalesce(v_kit, 0) <= 0 then raise exception 'storage-first §6-harness: stamina %, kit %', v_ms, v_kit; end if;

    -- (b) THE RULE
    if public.hr_hunt_draw_items('[{"id":"a","action":{"type":"consume","id":"salted_shrimp"},"conditions":[]},
                                   {"id":"b","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[]},
                                   {"id":"c","action":{"type":"consume","id":"cooked_trout"},"conditions":[]},
                                   {"id":"d","enabled":false,"action":{"type":"consume","id":"carrot_juice"},"conditions":[]},
                                   null, {"id":"e","action":{"type":"consume","id":"turnip_juice"},"conditions":[]}]'::jsonb)
       is distinct from array['cooked_shrimp', 'turnip_juice'] then
      raise exception 'storage-first §6(b): the bar''s lines read %', public.hr_hunt_draw_items('[{"id":"b","action":{"type":"consume","id":"cooked_shrimp"}}]'::jsonb); end if;
    if public.hr_hunt_draw_target(c_a, 0, 'turnip_juice', 3600000) <> v_kit
       or public.hr_hunt_draw_target(c_a, 0, 'turnip_juice', v_ms) <> ceil(v_kit::numeric * v_ms / 3600000)::bigint then
      raise exception 'storage-first §6(b): a hero with no hunt takes % an hour, want the kit %', public.hr_hunt_draw_target(c_a, 0, 'turnip_juice', 3600000), v_kit; end if;
    if public.hr_hunt_draw_target(c_a, 0, 'salted_shrimp', 3600000) <> 0 or public.hr_hunt_draw_target(c_a, 0, 'turnip_juice', 0) <> 0 then
      raise exception 'storage-first §6(b): a store row or no time draws'; end if;
    v := public.hr_hunt_enter(1, v_hunt, '[]'::jsonb, 0, null, (k || '0000c127')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'storage-first §6(b)-harness: hero 1''s enter: %', v; end if;
    select id into v_s from public.hunt_sessions where user_id = c_a and slot = 1 and ended_at is null;
    perform public.hr_hunt_close(v_s, 'stamina', now(), true);
    update public.hunt_session_tally set paid_ms = 3600000, supplies = '{"cooked_shrimp": 40}'::jsonb, bought = '{"thin_turnip_juice": 300}'::jsonb
     where session_id = v_s;
    if public.hr_hunt_draw_target(c_a, 1, 'turnip_juice', 7200000) <> 600 or public.hr_hunt_draw_target(c_a, 1, 'carrot_juice', 3600000) <> 300
       or public.hr_hunt_draw_target(c_a, 1, 'cooked_shrimp', 3600000) <> 40 then
      raise exception 'storage-first §6(b): a hero that drank 300 an hour (40 meals) takes % juice in 2 h, % carrot, % food an hour',
        public.hr_hunt_draw_target(c_a, 1, 'turnip_juice', 7200000), public.hr_hunt_draw_target(c_a, 1, 'carrot_juice', 3600000),
        public.hr_hunt_draw_target(c_a, 1, 'cooked_shrimp', 3600000); end if;
    if public.hr_hunt_draw_target(c_a, 1, 'turnip_juice', 36000000) <> least(3000, 36000000 / (select ms from public.hr_hunt_lanes where lane = 'consumable') + 1) then
      raise exception 'storage-first §6(b): the lane cap'; end if;
    update public.hunt_session_tally set bought = '{}'::jsonb where session_id = v_s;
    if public.hr_hunt_draw_target(c_a, 1, 'turnip_juice', 3600000) <> 0 then
      raise exception 'storage-first §6(b): a hero that drank nothing takes % juice', public.hr_hunt_draw_target(c_a, 1, 'turnip_juice', 3600000); end if;
    update public.hunt_session_tally set supplies = '{"turnip_juice": 50}'::jsonb where session_id = v_s;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_s, c_a, 1, 'slot_dry', (select hunt_from from public.hunt_sessions where id = v_s) + interval '15 minutes', '{"item": "turnip_juice"}'::jsonb);
    if public.hr_hunt_draw_target(c_a, 1, 'turnip_juice', 3600000) <> 200 then
      raise exception 'storage-first §6(b): a line dry a quarter in (50 drunk) takes % an hour, want 200', public.hr_hunt_draw_target(c_a, 1, 'turnip_juice', 3600000); end if;
    delete from public.hunt_sessions where user_id = c_a and slot = 1;

    -- (c) THE QA REPRO through the client's own door
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'turnip_juice', 20878, now()), (c_a, 'cooked_shrimp', 500, now())
      on conflict (user_id, item_id) do update set qty = excluded.qty;
    v_food := coalesce((select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = 'cooked_shrimp'), 0);
    v_juice := coalesce((select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = 'turnip_juice'), 0);
    v_want := least(20878, greatest(0, public.hr_hunt_draw_target(c_a, 0, 'turnip_juice', v_ms) - least(v_juice, 100000)));
    v_want2 := least(500, greatest(0, public.hr_hunt_draw_target(c_a, 0, 'cooked_shrimp', v_ms) - least(v_food, 100000)));
    if v_juice <> 0 or v_want < 8 then raise exception 'storage-first §6-harness: the start kit carries % juice (want none), the worth is %', v_juice, v_want; end if;
    v_bag := public.hr_hunt_saved_bag(c_a, 0);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(0, v_hunt, v_bag, 0, null, (k || '0000c128')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'storage-first §6(c): the enter answered %', v; end if;
    select id into v_s from public.hunt_sessions where user_id = c_a and slot = 0 and ended_at is null;
    if (select qty_loaded from public.hunt_bag where session_id = v_s and item_id = 'turnip_juice') is distinct from v_juice + v_want
       or (select qty from public.account_bank where user_id = c_a and item_id = 'turnip_juice') is distinct from 20878 - v_want
       or coalesce((select qty_loaded from public.hunt_bag where session_id = v_s and item_id = 'cooked_shrimp'), 0) <> v_food + v_want2
       or coalesce((select qty from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp'), 0) <> 500 - v_want2 then
      raise exception 'storage-first §6(c): the hunt carries % (want juice %, food % + %), Storage holds %',
        (select jsonb_object_agg(item_id, qty_loaded) from public.hunt_bag where session_id = v_s), v_want, v_food, v_want2,
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;
    if v_want < 1 or (select count(*) from public.player_ledger where user_id = c_a and slot = 0 and intent = 'bank_withdraw'
                        and ((item_id = 'turnip_juice' and qty = v_want) or (item_id = 'cooked_shrimp' and qty = v_want2)))
       <> (case when v_want2 > 0 then 2 else 1 end) then
      raise exception 'storage-first §6(c): the draws were not journalled one a line'; end if;
    if exists (select 1 from public.player_inventory where user_id = c_a and slot = 0 and item_id in ('turnip_juice', 'cooked_shrimp') and qty > 0) then
      raise exception 'storage-first §6(c): a drawn stack stayed in the bag'; end if;

    -- (d) a refused start moves nothing
    perform public.hr_hunt_close(v_s, 'stamina', now(), true);
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is not null;
    v_left := (select qty from public.account_bank where user_id = c_a and item_id = 'turnip_juice');
    v_n := (select count(*) from public.player_ledger where user_id = c_a and intent = 'bank_withdraw');
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(1, v_hunt, '[]'::jsonb, 0, 999, (k || '0000c129')::uuid);
    if coalesce(v->>'ok', '') = 'true' or (select qty from public.account_bank where user_id = c_a and item_id = 'turnip_juice') is distinct from v_left
       or (select count(*) from public.player_ledger where user_id = c_a and intent = 'bank_withdraw') <> v_n then
      raise exception 'storage-first §6(d): a refused start answered % and moved Storage', v; end if;

    -- (e) CARRY ON, two heroes, one Storage too small for both: hero 0 hunted (its worth is the kit's again, no tally), hero 1 never did
    delete from public.player_inventory where user_id = c_a and item_id in ('turnip_juice', 'cooked_shrimp');
    delete from public.account_bank where user_id = c_a;
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'turnip_juice', v_want + 7, now());
    insert into public.hero_plans (user_id, slot, hunt_id, updated_at) values (c_a, 1, v_hunt, now())
      on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = excluded.updated_at;
    delete from public.hr_rate_counters where user_id = c_a;
    v_plan := public.hr_carry_on_plan_of(c_a, array[0, 1]);
    if v_plan->'heroes'->0->'storage' is distinct from jsonb_build_array(jsonb_build_object('item', 'turnip_juice', 'qty', v_want))
       or v_plan->'heroes'->1->'storage' is distinct from jsonb_build_array(jsonb_build_object('item', 'turnip_juice', 'qty', 7)) then
      raise exception 'storage-first §6(e): the card reads %', v_plan->'heroes'; end if;
    v := public.hr_carry_on(array[0, 1], (v_plan->>'gold')::bigint, (k || '0000c12a')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'went')::int <> 2
       or v->'heroes'->0->'storage' is distinct from v_plan->'heroes'->0->'storage' or v->'heroes'->1->'storage' is distinct from v_plan->'heroes'->1->'storage' then
      raise exception 'storage-first §6(e): the press answered %', v - 'envelopes'; end if;
    if (select jsonb_object_agg(h.slot::text, b.qty_loaded) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
         where h.user_id = c_a and h.ended_at is null and b.item_id = 'turnip_juice') is distinct from jsonb_build_object('0', v_want, '1', 7)
       or exists (select 1 from public.account_bank where user_id = c_a) then
      raise exception 'storage-first §6(e): the hunts carry %, Storage holds %',
        (select jsonb_object_agg(h.slot::text, b.qty_loaded) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
          where h.user_id = c_a and h.ended_at is null and b.item_id = 'turnip_juice'),
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;

    raise exception using errcode = 'HRQ09', message = 'storage-first §6 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'storage-first §6: LEAKED a probe row'; end if;
  raise notice 'storage-first: every start takes the hunt''s worth of its bar''s own food and drink from Storage; all green';
end $chk$;
