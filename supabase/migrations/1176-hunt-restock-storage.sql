-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1176-hunt-restock-storage.sql — A HUNT EATS STORAGE BEFORE THE STORE, ALL HUNT LONG: THE SETTLE TOPS UP EVERY LINE
--   A HUNT IS SPENDING FROM THE ACCOUNT'S STORAGE, AND A START CARRIES THE BAR'S RUNES, ARROWS AND WHETSTONES AS WELL AS ITS FOOD
--   (lane/hunt-restock-storage, backend-architect, 2026-12-06; docs/design/redesign/02-architecture.md section 8b, lane 7).
--
-- STATUS: supabase/migration-notes/1176-hunt-restock-storage.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It splices hr_hunt_apply_instance
--   (1071-trait-pieces.sql's image, PINNED in §0) and hr_hunt_enter_for (1127-storage-first.sql's post image, PINNED). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its CLAUDE.md §4 self-check (§7 below).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): docs/design/redesign/13-security-list.md S-81 (it moves items out of the account's Storage).
--
-- ── THE BUG (the 2026-12-06 blind play, 02-architecture.md 8b.1 finding 8) ────
-- Marlow's first job put 292 Cooked Shrimp in Storage. His next hunt set out with 117 (the bag's 113 and 4 from Storage: 1127's draw is
-- the HUNT'S WORTH, estimated from his last hunt, an easy Cellar), ate them at Depth 18 and bought Salted Shrimp for the rest of an 8-hour
-- hunt while 288 of his own sat in Storage. ROOT CAUSE: Storage reached a hunt only at its start, by an estimate; nothing drew on Storage
-- once the hunt was out, so any estimate short of the real hunt bought from the store. Runes, arrows and whetstones were never drawn at
-- all (1127 draws food and drink only).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- THE RULE: a hunt keeps each own supply it is spending IN HAND from the account's Storage, so the store is reached only when Storage has
--   none of it. "In hand" is a line's units left plus those on their way (hunt_bag.qty_left + hunt_bag_pending). Below its LOW mark a line
--   is topped up to its FILL mark from Storage. Both marks, per item (hr_hunt_restock_need, from the server's own catalogues only):
--     food, drink   the most the ONE food-and-drink lane can spend (hr_hunt_lanes consumable: one use a 2 s lane) in 5 min (low, 151) and
--                   10 min (fill, 301). A line topped at its low mark can never run dry before the next top-up lands (below).
--     runes, arrows, whetstones (kind ammo)
--                   three times the hunt's own pace over 5 and 10 min, never past the server's own ceiling for the kind over that time (the
--                   per-window bound hr_hunt_apply_member enforces: a basic shot a swing plus every offense cast's ammo). The pace is this
--                   session's own uses of the line over its hunted time; a line not spent yet reads the hero's newest hunt of 10 min or
--                   more that spent it; NO RECORD AT ALL reads the most the hero's bar can spend of it an hour BY THE SERVER'S DATA
--                   (hr_hunt_restock_items' per_hour; the Security review of S-81, row 4): a worn whetstone its wear (items.js ammoPerShot
--                   a swing: 36 an hour, so a start carries 7, never 301), a paid shot one a swing and each shot cast's ammo at its
--                   cooldown, the free rung none (one in hand keeps it loaded), a rune one a cast at its spell's cooldown. Never three
--                   times that: it is the engine's most already. (A whetstone wears one stone every fiftieth swing: the kind's ceiling
--                   would hold 1,505 of them, every stone the account owns, in one hero's hunt.)
-- THE SETTLE'S RESTOCK (hr_hunt_depot_restock, called by hr_hunt_apply_instance for every member once the window has landed):
--   for every line this session HAS SPENT FROM (qty_loaded > qty_left: the engine itself proved the bar spends it, as the slot's Configure
--   choices say: an own food the slot names, a TICKED rune, the worn or named ammo, the worn whetstone) whose in-hand is under its low mark
--   and whose item the account's Storage holds: Storage -> a pending line (hunt_bag_pending, 1129) that LANDS AT THE SEED HORIZON
--   (hr_hunt_lever_at: past every swing any answer can have shown), never sooner, COUNTED FROM THE CLOCK (the Security review of S-81,
--   row 5: lever_at counts from now(), the settle statement's start; the time the settle has run when it decides, its lock waits and its
--   members, moves the landing on by as much, so a settle that ran long never lands inside swings an answer read meanwhile can show).
--   The edge already cuts a window at the session's next
--   carry (hr_hunt_member_read carry_at_ms), so the units join at their first swing on both doors. Low covers 5 minutes: the horizon (34 s)
--   plus the next window (at most HUNT_SETTLE_SPAN_MS, 2 min) plus one skipped top-up (another 2 min). A line the hunt never set out with
--   is not restocked mid-hunt (the next start carries it, below). A hunt told to leave or change is not restocked at all (SEC-S81, the
--   Security review of S-81): it closes at its press's horizon, before any top-up decided after the press could land, so the top-up only
--   carried the account's Storage into the hero's bag (measured on the replay: a Leave with 200 in Storage sent all 200 home to the bag).
-- THE START'S TOP-UP (hr_hunt_depot_topup, in hr_hunt_enter_for right after 1127's draw): every own item the bar the hunt runs SPENDS
--   (hr_hunt_restock_items: its enabled own food and drink slots, each rune spell's highest TICKED rune the hero can cast that the hunt or
--   Storage holds, the worn ammo and its attack slots' ammo ONLY when the hero's role looses it (hunt-roles.js shootsItem: a sword wearing
--   Iron Arrows carries none of them; the Security review of S-81, row 4), the worn whetstone (ammo.js honeOf: the swing clock wears it
--   whatever the weapon)) whose pack line is under its low mark is topped up to its fill
--   mark, Storage -> bag (hr_bank_move_stack: locked, fused, one bank_withdraw row) -> the pack (hunt_pack), as 1127 draws. Never Storage
--   another hero of the same press still has to draw (1132's hr.depot_share); never at a door whose Storage a press withdrew itself (Carry
--   on: its card's lines are the draw and it already tops ammo lines up, so the card stays what moves).
-- THE BAR'S CHOICES ARE THE ENGINE'S: a store row is never an own item (hr_hunt_supplies holds none), an unticked rune ("Use carried runes"
--   off) is never drawn, a switched-off slot draws nothing, ammo the hero's weapon never looses is never drawn (nor a worn rune: a spell
--   casts it, the basic never does), "Leave the hunt" / "end on empty" now count Storage as carried (the hunt ends when the bag AND
--   Storage are out), and the store still buys the row the slot names once Storage has none.
-- THE AMMO DATA (hr_hunt_ammo_use, an internal catalogue function, the Security review of S-81, row 4): how the engine spends each own
--   ammo-slot supply, by src/data (items.js ammoPerShot, hunt-roles.js shootsItem, ammo.js honeOf), as rune spells are hr_hunt_rune_spells.
--   SQL cannot import JS, so its literal is written here and tests/hunt-restock-storage.mjs RS-DATA holds the chain's END to src/data
--   (`--print` writes the block); §7(f) holds it to the server's own catalogues (hr_hunt_supplies, hr_items.req_skill).
-- hr_hunt_apply_instance (SPLICED, marker STORAGE-RESTOCK, one anchor): (4d) the restock of every member, after its bill and its tally.
-- hr_hunt_enter_for (SPLICED, marker STORAGE-RESTOCK, two anchors): the share a press decided before this door, then the top-up.
-- REFUSAL CODES NEW: none. A top-up that finds the Storage key busy, no stock, no room or no line left is skipped: the store stands behind
--   the line inside the hunt as ever, and the next settle tries again.
-- JOURNAL: the settle's restock writes ONE matched pair a top-up (kind hunt, intent depot_restock): -n on side `depot` (session null),
--   +n on side `bag` (the session). The start's top-up writes 1127's shapes (bank_withdraw, then hunt_pack). Never a row a tick or a use.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- NOTHING HERE WAITS ON A LOCK. The settle holds the instance, character and purse locks (hr_hunt_apply_instance), reads which spent lines
--   are under their low mark WITHOUT a lock (none: it takes nothing, so the account's own Storage presses never queue behind a settle that
--   moves nothing), and only then TRIES the account's Storage key (hr:depot, every Storage writer's; pg_try_advisory_xact_lock) and takes
--   each Storage row FOR UPDATE SKIP LOCKED: a busy key or row skips this top-up (the low mark has a whole skipped top-up in it), so the
--   settle adds no edge to any wait graph and never deadlocks with a Withdraw, a deposit, a job, a market list or Carry on. The amount is
--   re-read under the row lock (never past what the row holds then). Inside the key every Storage debit is `qty - n` on a row it locked; the
--   account's heroes in ONE instance top up one after another in the one settle transaction (each sees what the one before left), and
--   heroes in different instances serialize on the account's purse (hr_purse_lock, taken before any restock), the key and the row lock
--   behind it. So no unit is ever taken twice, across a party's heroes or concurrent hunts. RACED ON POSTGRESQL 17 (the Security review of
--   S-81): tests/hunt-restock-race.mjs, a held settle beside a Withdraw and a deposit, a held Withdraw beside a settle and a start, two hunts
--   of one account, the Storage key then the instance (Carry on's order: no deadlock), a storm, the account's book after each.
-- A replayed settle (hr_apply's replay) moves no clock, and a second call finds every line at or over its low mark (its pending units count
--   as in hand): the restock is idempotent by state. The start's top-up runs inside the door's own key and receipt.
--
-- ── WHAT CROSSES TO ANOTHER PLAYER (CLAUDE.md §1) ─────────────────────────────
-- Nothing. Every read is keyed by the session's own user: its own Storage to its own heroes' hunts. No client value reaches the rule (it
--   reads the bar, the hunt bag, Storage, the hero's own tally and the catalogues).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No new verb, grant, table or column (one internal function more, hr_hunt_ammo_use: data, executable by no client and no engine). No
--   start carries what the hero's bar never spends, nor more than the engine's most of it by data (the S-81 review's row 4: a sword's
--   worn arrows and a whetstone with no record each took 301 of the account's Storage home to one hero's bag). No value is minted: units
--   leave Storage and either are eaten (bounded by the per-window use bounds
--   hr_hunt_apply_member already enforces) or come home whole to the hero's bag (hr_hunt_close, hr_hunt_carry_land), as a carried line
--   does. THE HORIZON HOLDS (C-1, 1129): a deposit made after a death was shown reaches the hunt only through a top-up the server decides
--   after it, landing at the seed horizon of that settle: never on a swing already shown. A busy key is the account's own writes.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- Every member settle pays one indexed read (its at most 10 hunt-bag lines against the account's Storage rows); a hunt with nothing of its
--   own in Storage stops there (no write, no extra statement from the edge: per-player-cost's fixtures hold no Storage). A Storage-fed line
--   is topped up about once every 10 to 30 minutes of real use: 4 rows a top-up (the Storage write, the pending line, the pair), the
--   landing's 2 (1129's). A fully Storage-fed hero journals about 2 pairs an hour a line, where the store it replaces journals a supply_buy
--   row every settle (40 an hour at the 90 s flush).
--
-- EDGE: none. hr-accrue already cuts a window at carry_at_ms (1129). No src/core or engine outcome moves: the engine sees a hunt bag line,
--   as it does after a carry press.
-- KNOWN LIMITS: (1) a line the hunt set out with none of is not restocked mid-hunt (Storage made mid-hunt reaches the next start).
--   (2) Units a top-up carried come home to the hero's BAG at the end, as 1127's draw and a press do (at most a fill's worth a line).
--   (3) Carry on's ammo top-up reads the last hunt's loaded count, which now counts its top-ups: the next Carry on carries what the last
--   hunt carried in all. (4) An item_qty slot condition on a Storage-fed item reads its line, which moves at the top-ups' landings.
--   (5) The no-record rate counts each cast at its own cooldown, never the lane's one cast a step across several spells, and each item a
--   shot can name (the worn and an attack slot's) the bar's whole basic and shot casts: an upper bound, under the kind's ceiling.
--   (6) The clock moves the landing on by the time the settle STATEMENT has run when it decides (statement_timestamp: the RPC's start,
--   which is now() in production; in the replay one settle's own statement, whose now() is pinned). An answer read after that decision
--   and before the settle commits is outside it, as it is for every lever (1129's press).
-- REVERSIBLE: splice both bodies back (§0 pins their pre images: drop the STORAGE-RESTOCK lines), drop the six helpers.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (the replayed chain on origin/main 3cc2d51aa4),
-- or its own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_lever_at(uuid,integer)') is null or to_regclass('public.hunt_bag_pending') is null
     or to_regprocedure('public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)') is null
     or to_regprocedure('public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)') is null
     or to_regprocedure('public.hr_hunt_settings_view(uuid,integer)') is null or to_regprocedure('public.hr_hunt_rune_spells()') is null then
    raise exception 'PRECONDITION: apply 1127-storage-first.sql, 1129-carry-horizon.sql and 1132-storage-share.sql first'; end if;
  -- the Security review of S-81 (row 4) moved two helpers' shapes before any apply: an image of this file written before it (a rehearsal)
  -- is dropped here so the shapes below can be created (create or replace keeps neither a return type nor an argument list)
  drop function if exists public.hr_hunt_restock_need(uuid, integer, uuid, text);
  if to_regprocedure('public.hr_hunt_restock_items(uuid,integer,jsonb)') is not null
     and pg_get_function_result(to_regprocedure('public.hr_hunt_restock_items(uuid,integer,jsonb)')) <> 'TABLE(item_id text, per_hour bigint)' then
    drop function public.hr_hunt_restock_items(uuid, integer, jsonb); end if;
  for v_r in select * from (values
    ('public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', 'ff7f7ec3fc64177b066aca9f7ece9170', '9e5e781b0b90532f5f77570080a64dfe'),
    ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', '284e35fd449021f2c2a5122250fa039f', 'b084e28923eea98d647504720e1b4341')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1a THE AMMO DATA: HOW THE ENGINE SPENDS EACH OWN AMMO-SLOT SUPPLY (internal catalogue) ──
create or replace function public.hr_hunt_ammo_use()
returns jsonb
language sql
immutable parallel safe
set search_path = public, pg_catalog
as $fn$
  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql; the Security review of S-81, row 4): item -> how the engine spends it, by src/data.
  --   by 'hone'   a whetstone worn in the ammo slot, worn by the hero's swing clock whatever the weapon (ammo.js honeOf: reqSkill melee and
  --               ammoPerShot over 0; member.js wear)
  --   by 'shot'   loosed one unit a shot, by a role in `roles` and no other (hunt-roles.js shootsItem; payBasic and suppliesFor take one
  --               unit a shot, none of the free rung)
  --   ppm         items.js ammoPerShot in millionths (a Coarse Whetstone 20,000: one stone every fiftieth swing; an arrow 1,000,000; the
  --               free rung, Bronze Arrows, 0: it never depletes)
  -- A rune is neither (a spell casts it, at the spell's cooldown: hr_hunt_restock_items); an item missing here is never carried by a start.
  -- The literal is src/data's: tests/hunt-restock-storage.mjs RS-DATA holds the chain's end to it, `--print` writes the block.
  -- ⟦ammo-use⟧
  select '{"bronze_arrows":{"by":"shot","ppm":0,"roles":["ranger"]},"coarse_whetstone":{"by":"hone","ppm":20000},"dawn_whetstone":{"by":"hone","ppm":20000},"dawnpoint_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"]},"ember_whetstone":{"by":"hone","ppm":20000},"emberhead_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"]},"iron_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"]},"iron_bolts":{"by":"shot","ppm":1000000,"roles":["ranger"]},"iron_whetstone":{"by":"hone","ppm":20000},"mithril_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"]},"mithril_whetstone":{"by":"hone","ppm":20000},"rune_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"]},"rune_whetstone":{"by":"hone","ppm":20000},"steel_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"]},"steel_whetstone":{"by":"hone","ppm":20000}}'::jsonb
  -- ⟦/ammo-use⟧
$fn$;

-- ── §1 THE MARKS: HOW MUCH OF AN OWN SUPPLY A HUNT KEEPS IN HAND (internal) ───
create or replace function public.hr_hunt_restock_need(p_user uuid, p_slot int, p_session uuid, p_item text, p_per_hour bigint)
returns jsonb
language plpgsql
stable
set search_path = public, pg_catalog
as $fn$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): { low, fill } for own hunt supply p_item, or null (not a hunt supply; a catalogue row
-- missing: no top-up, the store as before). food and drink: the consumable lane's most over 5 and 10 minutes. ammo (runes, arrows,
-- whetstones): three times the pace over 5 and 10 minutes, at most the kind's ceiling (hr_hunt_apply_member's per-window bound) over them;
-- the pace is p_session's own uses of the line over its hunted time, else the hero's newest hunt of 10 min or more that spent it (not
-- p_session). NO RECORD AT ALL (the Security review of S-81, row 4: a whetstone was held at one use a swing, 301): p_per_hour, the most
-- of it the hero's bar can spend in an hour by the server's data (hr_hunt_restock_items), over 5 and 10 minutes, never three times it (it
-- is the engine's most already); none given (the settle's restock: it tops up only a line the hunt has spent from, so it always reads the
-- session's own pace) is null, no top-up.
declare
  c_low_ms  constant bigint := 300000;
  c_fill_ms constant bigint := 600000;
  c_hist_ms constant bigint := 600000;
  c_hour_ms constant bigint := 3600000;
  c_safety  constant int    := 3;
  v_kind text;
  v_cons bigint; v_off bigint; v_tick bigint; v_amax bigint;
  v_cl bigint; v_cf bigint;
  v_used numeric; v_over numeric;
begin
  select q.kind into v_kind from public.hr_hunt_supplies q where q.item_id = p_item;
  if v_kind is null then return null; end if;
  v_cons := (select l.ms from public.hr_hunt_lanes l where l.lane = 'consumable' and l.active);
  v_off  := (select l.ms from public.hr_hunt_lanes l where l.lane = 'offense' and l.active);
  v_tick := public.hr_hunt_limit('swing_interval_ms');
  v_amax := public.hr_hunt_limit('ability_ammo_max');
  if coalesce(v_cons, 0) <= 0 or coalesce(v_off, 0) <= 0 or coalesce(v_tick, 0) <= 0 or v_amax is null or v_amax < 0 then return null; end if;
  if v_kind in ('heal', 'mana') then
    return jsonb_build_object('low', c_low_ms / v_cons + 1, 'fill', c_fill_ms / v_cons + 1);
  end if;
  v_cl := c_low_ms / v_tick + 1 + (c_low_ms / v_off + 1) * (v_amax + 1);
  v_cf := c_fill_ms / v_tick + 1 + (c_fill_ms / v_off + 1) * (v_amax + 1);
  if p_session is not null then
    select (b.qty_loaded - b.qty_left)::numeric, greatest(floor(extract(epoch from (s.settled_to - s.hunt_from)) * 1000), v_tick)::numeric
      into v_used, v_over
      from public.hunt_bag b join public.hunt_sessions s on s.id = b.session_id
     where b.session_id = p_session and b.item_id = p_item;
  end if;
  if coalesce(v_used, 0) <= 0 then
    v_used := null; v_over := null;
    select (t.supplies->>p_item)::numeric, t.paid_ms::numeric into v_used, v_over
      from (select x.id, x.entered_at from public.hunt_sessions x
             where x.user_id = p_user and x.slot = p_slot and x.id is distinct from p_session
             order by x.entered_at desc limit 20) h
      join public.hunt_session_tally t on t.session_id = h.id
     where t.paid_ms >= c_hist_ms and jsonb_typeof(t.supplies->p_item) = 'number' and (t.supplies->>p_item)::numeric > 0
     order by h.entered_at desc, h.id limit 1;
  end if;
  if coalesce(v_used, 0) <= 0 or coalesce(v_over, 0) <= 0 then
    if p_per_hour is null or p_per_hour < 0 then return null; end if;
    return jsonb_build_object('low', least(v_cl, (p_per_hour * c_low_ms + c_hour_ms - 1) / c_hour_ms + 1),
                              'fill', least(v_cf, (p_per_hour * c_fill_ms + c_hour_ms - 1) / c_hour_ms + 1));
  end if;
  return jsonb_build_object('low', least(v_cl, ceil(c_safety * v_used * c_low_ms / v_over)::bigint + 1),
                            'fill', least(v_cf, ceil(c_safety * v_used * c_fill_ms / v_over)::bigint + 1));
end $fn$;

-- ── §2 THE BAR'S OWN ITEMS (internal; the start reads it) ─────────────────────
create or replace function public.hr_hunt_restock_items(p_uid uuid, p_slot int, p_held jsonb)
returns table (item_id text, per_hour bigint)
language plpgsql
stable
set search_path = public, pg_catalog
as $fn$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): every own hunt supply the bar this hero runs spends from carried stock, as the engine
-- spends it (the bar as hr_hunt_settings_view projects it: the stored slots, the role's default spells, a new hero's start bar; each rune
-- spell's supply normalized by hr_hunt_rune_supply), with per_hour: the most of it that bar can spend in an hour by the server's data
-- (null for food and drink, whose marks are the consumable lane's). Its enabled food and drink slots' own items; for each enabled rune spell
-- of the worn discipline, of its TICKED runes the hero can cast (hr_hunt_rune_spells' version level <= its level in the spell's skill), the
-- highest that the hunt (p_held: item -> qty) or Storage holds (a tie to the lower id: abilities.js runeFor), one a cast. THE SHOT (the
-- Security review of S-81, row 4): the worn ammo (the basic's) and its attack slots' ammo ('loaded': the worn) ONLY when the hero's role
-- looses it (hr_hunt_ammo_use's roles: a sword's worn arrows are no shot), a paid one a swing and each shot cast's ammo, the free rung
-- none. THE HONE: the worn whetstone, its wear a swing, whatever the weapon. A cast counts at most once a cooldown and a lane step. A store
-- row is never an own item (hr_hunt_supplies holds none); nor is a worn rune (a spell casts it, never the basic: member.js combatWorn).
declare
  c_hour   constant bigint := 3600000;
  v_view   jsonb := public.hr_hunt_settings_view(p_uid, p_slot);
  v_spells jsonb := public.hr_hunt_rune_spells();
  v_use    jsonb := public.hr_hunt_ammo_use();
  v_tick   bigint := public.hr_hunt_limit('swing_interval_ms');
  v_disc   text;
  v_role   text;
  v_held   jsonb := case when jsonb_typeof(p_held) = 'object' then p_held else '{}'::jsonb end;
begin
  if coalesce(v_tick, 0) <= 0 then return; end if;
  v_disc := v_view->>'discipline';
  v_role := v_view->>'role';
  return query
  with s as (
    select x.e, x.n from jsonb_array_elements(case when jsonb_typeof(v_view->'slots') = 'array' then v_view->'slots' else '[]'::jsonb end)
                         with ordinality x(e, n)
     where jsonb_typeof(x.e) = 'object' and jsonb_typeof(x.e->'action') = 'object' and coalesce(x.e->>'enabled', 'true') <> 'false'),
  worn as (
    select pe.item_id as item from public.player_equipment pe where pe.user_id = p_uid and pe.slot = p_slot and pe.equip_slot = 'ammo'),
  -- the bar's casts: each enabled ability of the worn discipline once (its first slot), at most one cast a cooldown and a lane step
  casts as (
    select distinct on (ab.ability_id) s.e, ab.ability_id, ab.ammo, greatest(ab.cd_ms, l.ms)::bigint as every_ms
      from s
      join public.hr_hunt_abilities ab on ab.ability_id = s.e->'action'->>'id' and ab.active and v_disc = any (ab.disciplines)
      join public.hr_hunt_lanes l on l.lane = ab.lane and l.active
     where s.e->'action'->>'type' = 'ability'
     order by ab.ability_id, s.n),
  -- what the hero's shot can name: the worn ammo (the lane's default basic) and each attack slot's item ('loaded': the worn)
  shot as (
    select w.item from worn w
    union
    select case when s.e->'action'->>'id' = 'loaded' then (select w.item from worn w limit 1) else s.e->'action'->>'id' end
      from s where s.e->'action'->>'type' = 'attack_with_item'),
  named as (
    -- food and drink: the consumable lane's marks (hr_hunt_restock_need)
    select s.e->'action'->>'id' as item, 'consume'::text as src, null::bigint as n from s where s.e->'action'->>'type' = 'consume'
    union
    -- THE HONE (ammo.js honeOf): the swing clock wears ppm of it a swing
    select w.item, 'hone', (c_hour * (v_use->w.item->>'ppm')::bigint + v_tick * 1000000 - 1) / (v_tick * 1000000)
      from worn w where v_use->w.item->>'by' = 'hone' and (v_use->w.item->>'ppm')::bigint > 0
    union
    -- THE SHOT (hunt-roles.js shootsItem): only an item the hero's role looses; a paid one a swing and each shot cast's ammo, the free
    -- rung none (one in hand keeps it loaded)
    select x.item, 'shot', case when (v_use->x.item->>'ppm')::bigint > 0
                                then (c_hour + v_tick - 1) / v_tick
                                     + coalesce((select sum((c_hour * c.ammo + c.every_ms - 1) / c.every_ms) from casts c where c.ammo > 0), 0)::bigint
                                else 0::bigint end
      from shot x
     where v_use->x.item->>'by' = 'shot' and jsonb_typeof(v_use->x.item->'roles') = 'array' and (v_use->x.item->'roles') ? v_role
    union
    -- A RUNE SPELL: the rune it casts, one a cast
    select r.item, s.ability_id, (c_hour + s.every_ms - 1) / s.every_ms
      from casts s
      cross join lateral (
        select k.key as item
          from jsonb_each(v_spells->(s.e->'action'->>'id')->'runes') k
         where jsonb_typeof(s.e->'action'->'own') = 'array' and (s.e->'action'->'own') @> jsonb_build_array(k.key)
           and (k.value #>> '{}')::int <= coalesce((select public.hr_skill_level(v_spells->(s.e->'action'->>'id')->>'skill', ps.xp)
                                                      from public.player_skills ps
                                                     where ps.user_id = p_uid and ps.slot = p_slot
                                                       and ps.skill_id = v_spells->(s.e->'action'->>'id')->>'skill'), 1)
           and coalesce(case when jsonb_typeof(v_held->k.key) = 'number' then (v_held->>k.key)::bigint end, 0)
               + coalesce((select a.qty from public.account_bank a where a.user_id = p_uid and a.item_id = k.key), 0) > 0
         order by (k.value #>> '{}')::int desc, k.key limit 1) r)
  select n.item, sum(n.n)::bigint
    from named n join public.hr_hunt_supplies q on q.item_id = n.item where n.item is not null
   group by n.item;
end $fn$;

-- ── §3 THE SETTLE'S RESTOCK (internal; hr_hunt_apply_instance calls it under the instance, character and purse locks) ──
create or replace function public.hr_hunt_depot_restock(p_session uuid)
returns int
language plpgsql
set search_path = public, pg_catalog
as $fn$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): each line open session p_session HAS SPENT FROM whose in-hand (left + on its way) is
-- under its low mark (hr_hunt_restock_need) is topped up to its fill mark from the account's Storage, on a pending line landing at the
-- seed horizon (hr_hunt_lever_at; hr_hunt_carry_land lands it, or brings it home at an end). The Storage key is TRIED and each Storage row
-- taken SKIP LOCKED: a busy one skips this top-up. One matched pair a top-up (depot_restock). Answers the number of lines topped up.
declare
  v_s    public.hunt_sessions%rowtype;
  v_r    record;
  v_need jsonb;
  v_have bigint;
  v_stock bigint;
  v_n    bigint;
  v_at   timestamptz;
  v_low  jsonb := '[]'::jsonb;                 -- the lines under their low mark: [{item, loaded, have, pend, fill}]
  v_done int := 0;
begin
  select * into v_s from public.hunt_sessions s where s.id = p_session and s.ended_at is null;
  if not found then return 0; end if;
  -- SEC-S81 (Security review 2026-12-06): a hunt told to leave or change closes at its press's horizon (hr_hunt_close_at), before a
  -- top-up decided now could land (this settle's seed horizon), so a top-up there only carried Storage into the hero's bag at the close.
  -- The carry press refuses the same hunt (hr_hunt_restock: hunt_leaving).
  if v_s.leave_at is not null or v_s.change_at is not null then return 0; end if;
  -- a training yard spends no supplies (2027-04-16-combat-training.sql): nothing to keep in hand there
  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id) then return 0; end if;
  -- (1) THE COMMON SETTLE: no line this hunt has spent from has any of its item in the account's Storage (its at most bag_lines lines,
  --     each against Storage's primary key): nothing to do, nothing locked, nothing written.
  if not exists (select 1 from public.hunt_bag b
                   join public.account_bank a on a.user_id = v_s.user_id and a.item_id = b.item_id and a.qty > 0
                  where b.session_id = p_session and b.qty_loaded > b.qty_left) then
    return 0; end if;
  -- (2) WHICH LINES ARE UNDER THEIR LOW MARK (in hand: left + on its way), read before any lock: a hunt whose lines are all in hand takes
  --     no key at all, so the account's own Storage presses never queue behind a settle that moves nothing.
  for v_r in select b.item_id, b.qty_loaded, b.qty_left,
                    coalesce((select sum(p.qty) from public.hunt_bag_pending p where p.session_id = p_session and p.item_id = b.item_id), 0)::bigint as pend
               from public.hunt_bag b
              where b.session_id = p_session and b.qty_loaded > b.qty_left
                and exists (select 1 from public.account_bank a where a.user_id = v_s.user_id and a.item_id = b.item_id and a.qty > 0)
              order by b.item_id loop
    v_need := public.hr_hunt_restock_need(v_s.user_id, v_s.slot, p_session, v_r.item_id, null);
    continue when v_need is null or v_r.qty_left + v_r.pend >= (v_need->>'low')::bigint;
    v_low := v_low || jsonb_build_object('item', v_r.item_id, 'loaded', v_r.qty_loaded, 'have', v_r.qty_left + v_r.pend,
                                         'pend', v_r.pend, 'fill', (v_need->>'fill')::bigint);
  end loop;
  if jsonb_array_length(v_low) = 0 then return 0; end if;
  -- (3) THE ACCOUNT'S STORAGE KEY, TRIED: a Withdraw, a deposit, a job, a market list or Carry on holding it skips this top-up.
  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_s.user_id::text, 0)) then return 0; end if;
  -- (4) THE LANDING: the seed horizon, rounded UP to the hunt's whole millisecond (hr_hunt_restock's rule), COUNTED FROM THE CLOCK (the
  --     Security review of S-81, row 5): hr_hunt_lever_at counts from now(), this settle statement's start, and an answer read while the
  --     settle ran (its lock waits, its members) shows swings past that start, so the landing moves on by the time the statement has run.
  v_at := public.hr_hunt_lever_at(v_s.user_id, v_s.slot) + (clock_timestamp() - statement_timestamp());
  v_at := date_trunc('milliseconds', v_at) + case when v_at > date_trunc('milliseconds', v_at) then interval '1 millisecond' else interval '0' end;
  for v_r in select x.e->>'item' as item_id, (x.e->>'loaded')::bigint as qty_loaded, (x.e->>'pend')::bigint as pend,
                    (x.e->>'have')::bigint as have, (x.e->>'fill')::bigint as fill
               from jsonb_array_elements(v_low) x(e) order by x.e->>'item' loop
    v_have := v_r.have;
    v_need := jsonb_build_object('fill', v_r.fill);
    v_stock := null;
    select a.qty into v_stock from public.account_bank a
     where a.user_id = v_s.user_id and a.item_id = v_r.item_id and a.qty > 0 for update skip locked;
    continue when coalesce(v_stock, 0) <= 0;
    -- never past Storage, the fill mark, or a line's 1,000,000 (hunt_bag.qty_loaded's CHECK, its pending units counted)
    v_n := least((v_need->>'fill')::bigint - v_have, v_stock, 1000000 - v_r.qty_loaded - v_r.pend);
    continue when v_n <= 0;
    if v_n = v_stock then
      delete from public.account_bank where user_id = v_s.user_id and item_id = v_r.item_id;
    else
      update public.account_bank set qty = qty - v_n, updated_at = now() where user_id = v_s.user_id and item_id = v_r.item_id;
    end if;
    insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id)
      values (p_session, v_s.user_id, v_s.slot, v_r.item_id, v_n, v_at,
              md5(p_session::text || ':depot_restock:' || v_r.item_id || ':' || floor(extract(epoch from v_s.settled_to) * 1000)::bigint::text)::uuid);
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta, session_id)
      values (v_s.user_id, v_s.slot, 'hunt', 'depot_restock', v_r.item_id, -v_n,
              jsonb_build_object('side', 'depot', 'depot', 'account', 'lands_at', v_at), null),
             (v_s.user_id, v_s.slot, 'hunt', 'depot_restock', v_r.item_id, v_n,
              jsonb_build_object('side', 'bag', 'source', 'depot'), p_session);
    v_done := v_done + 1;
  end loop;
  if v_done > 0 then
    update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at) where id = p_session;
  end if;
  return v_done;
end $fn$;

-- ── §4a THE SHARE A PRESS DECIDED BEFORE THIS DOOR (internal) ─────────────────
create or replace function public.hr_hunt_depot_share_of(p_uid uuid, p_slot int)
returns jsonb
language plpgsql
stable
set search_path = public, pg_catalog
as $fn$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): this hero's entry in the transaction's split (hr.depot_share, 1132), or null: Carry
-- on's plan writes an empty entry for each hero whose lines the press withdraws itself; a party start's first door writes each later
-- seat's share. Read before the door's draw spends it.
declare v_g jsonb;
begin
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  if jsonb_typeof(v_g) is distinct from 'object' or jsonb_typeof(v_g->(p_uid::text)) is distinct from 'object' then return null; end if;
  return v_g->(p_uid::text)->(p_slot::text);
end $fn$;

-- ── §4b THE START'S TOP-UP (internal; the door holds the hero's lock and has opened the session) ──
create or replace function public.hr_hunt_depot_topup(p_uid uuid, p_slot int, p_session uuid, p_bag jsonb, p_pre jsonb)
returns jsonb
language plpgsql
set search_path = public, pg_catalog
as $fn$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): each own item the bar names (hr_hunt_restock_items) whose pack line (p_bag, after
-- 1127's draw) is under its low mark is topped up to its fill mark: Storage -> bag (hr_bank_move_stack: locked, fused, bank_withdraw) and
-- onto the line, which the door's pack then moves into the hunt. Never Storage another hero of this press still has to draw (hr.depot_share),
-- never a new line past bag_lines, never a line past 100,000. A door whose Storage a press withdrew itself (p_pre an empty entry: Carry on)
-- is left alone. Answers the bag to pack.
declare
  v_lines int := coalesce(public.hr_hunt_limit('bag_lines'), 0);
  v_bag   jsonb := case when jsonb_typeof(p_bag) = 'array' then p_bag else '[]'::jsonb end;
  v_g     jsonb;
  v_back  jsonb;
  v_held  jsonb;
  v_cap   int;
  v_r     record;
  v_need  jsonb;
  v_have  bigint;
  v_stock bigint;
  v_take  bigint;
  v_line  bigint;
  v_i     int;
begin
  if jsonb_typeof(p_pre) = 'object' and p_pre = '{}'::jsonb then return v_bag; end if;
  if not exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id
                  where b.user_id = p_uid and b.qty > 0) then return v_bag; end if;
  -- a training yard spends no supplies: nothing to carry there
  if exists (select 1 from public.hunt_sessions h join public.hr_training_grounds t on t.hunt_id = h.hunt_id where h.id = p_session) then
    return v_bag; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_uid::text, 0)) then return v_bag; end if;
  -- what this transaction's split still holds back for the press's other heroes of this account (1132's v_back)
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  select coalesce(jsonb_object_agg(x.item, x.n), '{}'::jsonb) into v_back
    from (select i.key as item, sum(floor((i.value #>> '{}')::numeric))::bigint as n
            from jsonb_each(case when jsonb_typeof(v_g) = 'object' and jsonb_typeof(v_g->(p_uid::text)) = 'object' then v_g->(p_uid::text) else '{}'::jsonb end) s
            cross join lateral jsonb_each(case when jsonb_typeof(s.value) = 'object' then s.value else '{}'::jsonb end) i
           where jsonb_typeof(i.value) = 'number' group by i.key) x;
  select coalesce(jsonb_object_agg(l->>'item', (l->>'qty')::bigint), '{}'::jsonb) into v_held
    from jsonb_array_elements(v_bag) l where jsonb_typeof(l) = 'object' and jsonb_typeof(l->'qty') = 'number';
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  for v_r in select i.item_id, i.per_hour from public.hr_hunt_restock_items(p_uid, p_slot, v_held) i order by i.item_id loop
    v_have := coalesce((v_held->>v_r.item_id)::bigint, 0);
    -- the marks: the hero's record, else the most the bar can spend of it by the server's data (the Security review of S-81, row 4)
    v_need := public.hr_hunt_restock_need(p_uid, p_slot, p_session, v_r.item_id, v_r.per_hour);
    continue when v_need is null or v_have >= (v_need->>'low')::bigint;
    v_stock := coalesce((select a.qty from public.account_bank a where a.user_id = p_uid and a.item_id = v_r.item_id), 0)
               - coalesce((v_back->>v_r.item_id)::bigint, 0);
    v_take := least((v_need->>'fill')::bigint - v_have, v_stock, 100000 - v_have);
    continue when v_take <= 0;
    v_line := null; v_i := null;
    select (x.e->>'qty')::bigint, (x.n - 1)::int into v_line, v_i
      from jsonb_array_elements(v_bag) with ordinality x(e, n) where x.e->>'item' = v_r.item_id limit 1;
    continue when v_line is null and jsonb_array_length(v_bag) >= v_lines;
    continue when public.hr_bank_move_stack(p_uid, p_slot, v_r.item_id, v_take, 'withdraw', coalesce(v_cap, 0)) is not null;
    v_bag := case when v_line is null then v_bag || jsonb_build_array(jsonb_build_object('item', v_r.item_id, 'qty', v_take))
                  else jsonb_set(v_bag, array[v_i::text, 'qty'], to_jsonb(v_line + v_take)) end;
    v_held := v_held || jsonb_build_object(v_r.item_id, v_have + v_take);
  end loop;
  return v_bag;
end $fn$;

-- ── §5 PRIVILEGES: internal helpers, never a client's or the engine's ────────
do $mig$
declare v_f text; v_r text;
begin
  foreach v_f in array array['public.hr_hunt_restock_need(uuid,integer,uuid,text,bigint)', 'public.hr_hunt_restock_items(uuid,integer,jsonb)',
                             'public.hr_hunt_depot_restock(uuid)', 'public.hr_hunt_depot_share_of(uuid,integer)',
                             'public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)', 'public.hr_hunt_ammo_use()'] loop
    execute format('revoke all on function %s from public', v_f);
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) then execute format('revoke all on function %s from %I', v_f, v_r); end if;
    end loop;
  end loop;
end $mig$;

-- ── §6 THE SPLICES (marker STORAGE-RESTOCK; one anchor each) ──────────────────
-- Each anchor and its replacement are dollar-quoted, so the text a body holds after the splice is written here verbatim. A second apply
-- finds every replacement already in place and moves nothing.
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (1) the settle: every member's restock, once every member has landed, its bill is paid and its tally counted
    (1, 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
     $a$    -- PARTY-ISOLATION (2027-01-22-party-settle-isolation.sql): every member's half landed, so each committed seat's
$a$,
     $b$    -- (4d) STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE SETTLE'S RESTOCK, every member in (user_id, slot) order once the window
    --      has landed: an open hunt off a training yard tops up each line it is spending from its account's Storage before the store, on a
    --      pending line landing at the seed horizon (hr_hunt_depot_restock: the Storage key tried and Storage rows skipped when locked,
    --      never waited for, under the character locks and purses above). An ended session restocks nothing.
    for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
      perform public.hr_hunt_depot_restock((v_m->>'session')::uuid);
    end loop;
    -- PARTY-ISOLATION (2027-01-22-party-settle-isolation.sql): every member's half landed, so each committed seat's
$b$),
    -- (2) the door: a local for the share a press decided before it
    (2, 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
     $a$  v_net  bytea;
begin
$a$,
     $b$  v_net  bytea;
  v_pre  jsonb;  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): this door's share as a press decided it before the draw, or null
begin
$b$),
    -- (3) the door: read that share, 1127's draw unchanged, then the top-up
    (3, 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
     $a$  if exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id and q.kind in ('heal', 'mana')
              where b.user_id = v_uid and b.qty > 0) then
    if pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)) then
      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->'bag';
    end if;
  end if;
$a$,
     $b$  v_pre := public.hr_hunt_depot_share_of(v_uid, p_slot);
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
$b$)) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    -- a second apply: the body already holds the replacement
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    if v_n <> 1 then raise exception 'STORAGE-RESTOCK splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: both spliced bodies are this file's; the helpers run for no client role and no engine; hygiene STRICT green; the settle's
--     restock never waits (it TRIES the Storage key and takes Storage rows SKIP LOCKED)
-- (b) THE MARKS: food and drink are the consumable lane's most over 5 and 10 minutes; a store row has none; an ammo line with no record
--     is its bar's most by data (a spell's rune at one cast every 8 s, 450 an hour: 39 and 76; a worn whetstone its wear, never one use a
--     swing), and with no rate (the settle's call) has none
-- (c) ★ THE BUG, the client's Enter: a hero made by the real verb (the start bar: its own Cooked Shrimp), whose last hunt ate 4 an hour
--     (1127's hunt's worth draws nothing over the bag's 113), with 292 in Storage: the hunt sets out with 301 (the fill mark), Storage keeps
--     104, one bank_withdraw row of 188
-- (d) ★ THE SETTLE'S RESTOCK: the line eaten down to 100 is topped up by Storage's last 104 on a pending line landing at the seed horizon,
--     one matched depot_restock pair, the session's next carry set, the landing counted from the clock (a settle that ran 250 ms before
--     its restock lands it 250 ms later: the Security review of S-81, row 5); a second call finds it in hand (the pending units count) and moves
--     nothing; a line the hunt never spent from is not restocked, the same line spent once is; the landing folds both into the hunt bag;
--     a hunt told to leave, or to change, tops up nothing however low its line (SEC-S81); every unit is counted once
-- (e) THE DOORS: a door whose Storage a press withdrew itself (Carry on's empty entry) is left alone; a party seat's top-up never takes
--     what the press still holds back for another hero
-- (f) THE BAR'S OWN AMMO (the Security review of S-81, row 4): hr_hunt_ammo_use is the server's own ammo catalogue (every hone a Melee
--     ammo supply, every shot a Ranged one a role plays, every Melee or Ranged ammo supply in it); a sword wearing Iron Arrows names
--     none of them, a bow wearing them names them at one a swing at least; a worn Coarse Whetstone is named at its wear an hour; a worn
--     rune is named by no shot and no hone
do $chk$
declare
  c_a  constant uuid := '000000d7-0000-4000-a000-000000117501';
  k    constant text := '000000d7-0000-4000-b000-0000';
  v jsonb; v_s uuid; v_f text; v_r text; v_n int; v_src text; v_cons bigint; v_tick bigint; v_fill bigint; v_at timestamptz;
  v_lever timestamptz; v_ran interval; v_hour bigint; v_sword text; v_bow text;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)'::regprocedure)
       <> '9e5e781b0b90532f5f77570080a64dfe'
     or (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure)
       <> 'b084e28923eea98d647504720e1b4341' then
    raise exception 'hunt-restock-storage §7(a): a spliced body is not this file''s (apply_instance %, enter_for %)',
      (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)'::regprocedure),
      (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure); end if;
  foreach v_f in array array['public.hr_hunt_restock_need(uuid,integer,uuid,text,bigint)', 'public.hr_hunt_restock_items(uuid,integer,jsonb)',
                             'public.hr_hunt_depot_restock(uuid)', 'public.hr_hunt_depot_share_of(uuid,integer)',
                             'public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)', 'public.hr_hunt_ammo_use()'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_f, 'execute') then
        raise exception 'hunt-restock-storage §7(a): % is executable by %', v_f, v_r; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  v_src := (select p.prosrc from pg_proc p where p.oid = 'public.hr_hunt_depot_restock(uuid)'::regprocedure);
  if strpos(v_src, 'pg_try_advisory_xact_lock(') = 0 or strpos(v_src, 'for update skip locked') = 0 or strpos(v_src, ' pg_advisory_xact_lock(') > 0 then
    raise exception 'hunt-restock-storage §7(a): the settle''s restock may wait on a lock'; end if;

  -- (b) THE MARKS
  v_cons := (select l.ms from public.hr_hunt_lanes l where l.lane = 'consumable' and l.active);
  v_tick := public.hr_hunt_limit('swing_interval_ms');
  v_fill := 600000 / v_cons + 1;
  -- the whetstone's wear an hour, from the server's own ammo catalogue (the same sum hr_hunt_restock_items makes)
  v_hour := (3600000 * (public.hr_hunt_ammo_use()->'coarse_whetstone'->>'ppm')::bigint + v_tick * 1000000 - 1) / (v_tick * 1000000);
  if public.hr_hunt_restock_need(c_a, 0, null, 'cooked_shrimp', null) is distinct from jsonb_build_object('low', 300000 / v_cons + 1, 'fill', v_fill)
     or public.hr_hunt_restock_need(c_a, 0, null, 'turnip_juice', null) is distinct from jsonb_build_object('low', 300000 / v_cons + 1, 'fill', v_fill)
     or public.hr_hunt_restock_need(c_a, 0, null, 'salted_shrimp', 450) is not null
     or public.hr_hunt_restock_need(c_a, 0, null, 'carved_fire_rune', null) is not null
     or public.hr_hunt_restock_need(c_a, 0, null, 'carved_fire_rune', 450) is distinct from '{"low": 39, "fill": 76}'::jsonb
     or v_hour is null or v_hour <= 0
     or public.hr_hunt_restock_need(c_a, 0, null, 'coarse_whetstone', v_hour)
        is distinct from jsonb_build_object('low', (v_hour * 300000 + 3599999) / 3600000 + 1, 'fill', (v_hour * 600000 + 3599999) / 3600000 + 1)
     or (public.hr_hunt_restock_need(c_a, 0, null, 'coarse_whetstone', v_hour)->>'fill')::bigint >= 600000 / v_tick + 1 then
    raise exception 'hunt-restock-storage §7(b): the marks read food %, store %, rune % (no rate %), whetstone % at % an hour',
      public.hr_hunt_restock_need(c_a, 0, null, 'cooked_shrimp', null), public.hr_hunt_restock_need(c_a, 0, null, 'salted_shrimp', 450),
      public.hr_hunt_restock_need(c_a, 0, null, 'carved_fire_rune', 450), public.hr_hunt_restock_need(c_a, 0, null, 'carved_fire_rune', null),
      public.hr_hunt_restock_need(c_a, 0, null, 'coarse_whetstone', v_hour), v_hour; end if;
  if v_fill <= 113 or v_fill >= 405 then raise exception 'hunt-restock-storage §7-harness: a fill mark of % does not fit the probe''s 113 + 292', v_fill; end if;

  begin
    update public.hr_hunt_config set enabled = true where id;
    if not exists (select 1 from public.hr_hunt_grounds where hunt_id = 'mill_cellar') then raise exception 'hunt-restock-storage §7-harness: no mill_cellar'; end if;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'hunt-restock-storage §7 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    for v_n in 0..1 loop
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'hunt-restock-storage §7-harness: hero % refused: %', v_n, v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.account_bank where user_id = c_a;

    -- (c) THE BUG: a last hunt that ate 4 Cooked Shrimp an hour, then 113 in the bag and 292 in Storage
    v := public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, 0, null, (k || '0000c175')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-restock-storage §7(c)-harness: the last hunt''s enter: %', v; end if;
    select id into v_s from public.hunt_sessions where user_id = c_a and slot = 0 and ended_at is null;
    perform public.hr_hunt_close(v_s, 'stamina', now(), true);
    update public.hunt_sessions set entered_at = entered_at - interval '3 hours' where id = v_s;
    update public.hunt_session_tally set paid_ms = 3600000, supplies = '{"cooked_shrimp": 4}'::jsonb, bought = '{}'::jsonb where session_id = v_s;
    delete from public.player_inventory where user_id = c_a and slot = 0 and item_id = 'cooked_shrimp';
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_a, 0, 'cooked_shrimp', 113);
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'cooked_shrimp', 292, now());
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.hr_rate_counters where user_id = c_a;
    v_n := (select count(*) from public.player_ledger where user_id = c_a and intent = 'bank_withdraw');
    v := public.hr_hunt_enter(0, 'mill_cellar', '[{"item": "cooked_shrimp", "qty": 113}]'::jsonb, 0, null, (k || '0000c176')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-restock-storage §7(c): the enter answered %', v; end if;
    select id into v_s from public.hunt_sessions where user_id = c_a and slot = 0 and ended_at is null;
    if (select qty_loaded from public.hunt_bag where session_id = v_s and item_id = 'cooked_shrimp') is distinct from v_fill
       or (select qty from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp') is distinct from 405 - v_fill
       or (select count(*) from public.player_ledger where user_id = c_a and intent = 'bank_withdraw') <> v_n + 1
       or not exists (select 1 from public.player_ledger where user_id = c_a and intent = 'bank_withdraw' and item_id = 'cooked_shrimp' and qty = v_fill - 113)
       or exists (select 1 from public.player_inventory where user_id = c_a and slot = 0 and item_id = 'cooked_shrimp') then
      raise exception 'hunt-restock-storage §7(c): the hunt carries %, Storage holds % (want the fill mark % from 113 + 292)',
        (select jsonb_object_agg(item_id, qty_loaded) from public.hunt_bag where session_id = v_s),
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a), v_fill; end if;

    -- (d) THE SETTLE'S RESTOCK: the line eaten down to 100
    update public.hunt_bag set qty_left = 100 where session_id = v_s and item_id = 'cooked_shrimp';
    -- the clock (the Security review of S-81, row 5): this statement has already run v_ran when the restock decides, so its landing is the
    -- seed horizon counted from now() moved on by at least v_ran. MEASURED, never slept: a pg_sleep here never returned under
    -- tests/utc-midnight-replay.mjs, whose clock moves a microsecond a read (lane/release-batch-1206; tests/hunt-restock-storage.mjs
    -- RS-CLOCK proves the 300 ms case on the wall clock)
    v_lever := public.hr_hunt_lever_at(c_a, 0);
    v_ran := clock_timestamp() - statement_timestamp();
    if v_ran <= interval '0' then raise exception 'hunt-restock-storage §7(d)-harness: the clock did not move inside this statement'; end if;
    if public.hr_hunt_depot_restock(v_s) <> 1 then raise exception 'hunt-restock-storage §7(d): no top-up of a line under its low mark'; end if;
    v_at := (select p.lands_at from public.hunt_bag_pending p where p.session_id = v_s and p.item_id = 'cooked_shrimp');
    if (select sum(p.qty) from public.hunt_bag_pending p where p.session_id = v_s and p.item_id = 'cooked_shrimp') is distinct from (405 - v_fill)::numeric
       or exists (select 1 from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp')
       or v_at is null or v_at < now() + interval '32 seconds' or v_at < v_lever + v_ran
       or (select carry_at from public.hunt_sessions where id = v_s) is distinct from v_at
       or (select jsonb_agg(jsonb_build_array(l.qty, l.meta->>'side', l.session_id is not null) order by l.qty) from public.player_ledger l
            where l.user_id = c_a and l.intent = 'depot_restock')
          is distinct from jsonb_build_array(jsonb_build_array(-(405 - v_fill), 'depot', false), jsonb_build_array(405 - v_fill, 'bag', true)) then
      raise exception 'hunt-restock-storage §7(d): the top-up reads pending %, Storage %, lands % (now %, the horizon from now %), journal %',
        (select jsonb_agg(jsonb_build_array(p.item_id, p.qty, p.lands_at)) from public.hunt_bag_pending p where p.session_id = v_s),
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a), v_at, now(), v_lever,
        (select jsonb_agg(jsonb_build_array(l.qty, l.meta)) from public.player_ledger l where l.user_id = c_a and l.intent = 'depot_restock'); end if;
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'cooked_shrimp', 500, now()), (c_a, 'turnip_juice', 500, now())
      on conflict (user_id, item_id) do update set qty = excluded.qty;
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
      values (v_s, c_a, 0, 'turnip_juice', 5, 5, false)
      on conflict (session_id, item_id) do update set qty_loaded = 5, qty_left = 5;
    v_n := public.hr_hunt_depot_restock(v_s);
    if v_n <> 0
       or exists (select 1 from public.hunt_bag_pending p where p.session_id = v_s and p.item_id = 'turnip_juice')
       or (select qty from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp') <> 500 then
      raise exception 'hunt-restock-storage §7(d): a line in hand (its pending counted) or never spent from was topped up'; end if;
    update public.hunt_bag set qty_left = 4 where session_id = v_s and item_id = 'turnip_juice';
    v_n := public.hr_hunt_depot_restock(v_s);
    if v_n <> 1
       or (select sum(p.qty) from public.hunt_bag_pending p where p.session_id = v_s and p.item_id = 'turnip_juice') is distinct from (v_fill - 4)::numeric
       or (select qty from public.account_bank where user_id = c_a and item_id = 'turnip_juice') <> 500 - (v_fill - 4) then
      raise exception 'hunt-restock-storage §7(d): the drink spent once was not topped up to its fill mark: % lines, pending %, Storage %', v_n,
        (select jsonb_agg(jsonb_build_array(p.item_id, p.qty)) from public.hunt_bag_pending p where p.session_id = v_s),
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;
    -- the landing (hr_hunt_carry_land) folds both into the hunt bag at the window reaching them
    update public.hunt_sessions set settled_to = (select max(p.lands_at) from public.hunt_bag_pending p where p.session_id = v_s) where id = v_s;
    if exists (select 1 from public.hunt_bag_pending p where p.session_id = v_s)
       or (select qty_left from public.hunt_bag where session_id = v_s and item_id = 'cooked_shrimp') <> 100 + 405 - v_fill
       or (select qty_left from public.hunt_bag where session_id = v_s and item_id = 'turnip_juice') <> v_fill
       or (select carry_at from public.hunt_sessions where id = v_s) is not null then
      raise exception 'hunt-restock-storage §7(d): the landing left %',
        (select jsonb_object_agg(item_id, jsonb_build_array(qty_loaded, qty_left)) from public.hunt_bag where session_id = v_s); end if;
    -- SEC-S81: the drink eaten down to 1 with Storage still holding it, on a hunt told to leave and then on one told to change: no top-up,
    -- Storage untouched (each would only have come home to the bag at the close); the line put back as it stood
    v_n := (select qty from public.account_bank where user_id = c_a and item_id = 'turnip_juice');
    update public.hunt_bag set qty_left = 1 where session_id = v_s and item_id = 'turnip_juice';
    update public.hunt_sessions set leave_at = settled_to + interval '34 seconds' where id = v_s;
    if public.hr_hunt_depot_restock(v_s) <> 0 then raise exception 'hunt-restock-storage §7(d): a hunt told to leave was topped up'; end if;
    update public.hunt_sessions set leave_at = null, change_at = settled_to + interval '34 seconds', change_to = hunt_id where id = v_s;
    if public.hr_hunt_depot_restock(v_s) <> 0 then raise exception 'hunt-restock-storage §7(d): a hunt told to change was topped up'; end if;
    if exists (select 1 from public.hunt_bag_pending p where p.session_id = v_s)
       or (select qty from public.account_bank where user_id = c_a and item_id = 'turnip_juice') is distinct from v_n then
      raise exception 'hunt-restock-storage §7(d): a leaving or changing hunt moved Storage (pending %, Storage %, was %)',
        (select jsonb_agg(jsonb_build_array(p.item_id, p.qty)) from public.hunt_bag_pending p where p.session_id = v_s),
        (select qty from public.account_bank where user_id = c_a and item_id = 'turnip_juice'), v_n; end if;
    update public.hunt_sessions set change_at = null, change_to = null where id = v_s;
    update public.hunt_bag set qty_left = v_fill where session_id = v_s and item_id = 'turnip_juice';
    -- every Cooked Shrimp counted once: 405 own, the line's fill less its 100 eaten, and the 500 put in Storage above
    if coalesce((select qty from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp'), 0)
       + coalesce((select sum(qty) from public.player_inventory where user_id = c_a and slot = 0 and item_id = 'cooked_shrimp'), 0)
       + coalesce((select sum(b.qty_left) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
                    where h.user_id = c_a and b.item_id = 'cooked_shrimp'), 0)
       <> 405 - (v_fill - 100) + 500 then
      raise exception 'hunt-restock-storage §7(d): Cooked Shrimp do not add up'; end if;

    -- (e) THE DOORS (hero 1, the start bar; only its drink in Storage)
    delete from public.account_bank where user_id = c_a and item_id <> 'turnip_juice';
    perform set_config('hr.depot_share', '', true);
    if public.hr_hunt_depot_topup(c_a, 1, null, '[{"item": "turnip_juice", "qty": 5}]'::jsonb, '{}'::jsonb)
       is distinct from '[{"item": "turnip_juice", "qty": 5}]'::jsonb then
      raise exception 'hunt-restock-storage §7(e): a Carry on door was topped up'; end if;
    perform set_config('hr.depot_share', jsonb_build_object(c_a::text, jsonb_build_object('3',
      jsonb_build_object('turnip_juice', 500 - (v_fill - 4) - 3)))::text, true);
    v := public.hr_hunt_depot_topup(c_a, 1, null, '[{"item": "turnip_juice", "qty": 5}]'::jsonb, '{"turnip_juice": 5}'::jsonb);
    if v is distinct from '[{"item": "turnip_juice", "qty": 8}]'::jsonb then
      raise exception 'hunt-restock-storage §7(e): a party seat''s top-up read %, want the 3 the press does not hold back', v; end if;
    perform set_config('hr.depot_share', '', true);

    -- (f) THE BAR'S OWN AMMO (hero 1: its stored bar empty, so the start bar and its role's default spells)
    if exists (select 1 from jsonb_each(public.hr_hunt_ammo_use()) u
                 left join public.hr_hunt_supplies q on q.item_id = u.key and q.kind = 'ammo'
                 left join public.hr_items i on i.item_id = u.key
                where q.item_id is null or jsonb_typeof(u.value->'ppm') is distinct from 'number' or (u.value->>'ppm')::numeric < 0
                   or i.req_skill is distinct from case u.value->>'by' when 'hone' then 'melee' when 'shot' then 'ranged' end
                   or (u.value->>'by' = 'hone' and (u.value->>'ppm')::numeric <= 0)
                   or (u.value->>'by' = 'shot' and not exists (select 1 from public.hr_hunt_weapon_roles w
                                                                 where jsonb_typeof(u.value->'roles') = 'array'
                                                                   and exists (select 1 from jsonb_array_elements_text(u.value->'roles') r(role) where r.role = any (w.roles)))))
       or exists (select 1 from public.hr_hunt_supplies q join public.hr_items i on i.item_id = q.item_id
                   where q.kind = 'ammo' and i.req_skill in ('melee', 'ranged') and not public.hr_hunt_ammo_use() ? q.item_id) then
      raise exception 'hunt-restock-storage §7(f): hr_hunt_ammo_use is not the server''s own ammo catalogue: %', public.hr_hunt_ammo_use(); end if;
    v_sword := (select w.item_id from public.hr_hunt_weapons w where w.weapon_type = 'sword' order by w.item_id limit 1);
    v_bow := (select w.item_id from public.hr_hunt_weapons w join public.hr_hunt_weapon_roles r on r.weapon_type = w.weapon_type
               where 'ranger' = any (r.roles) order by w.item_id limit 1);
    if v_sword is null or v_bow is null then raise exception 'hunt-restock-storage §7(f)-harness: no sword (%) or bow (%)', v_sword, v_bow; end if;
    delete from public.player_equipment where user_id = c_a and slot = 1 and equip_slot in ('weapon', 'shield', 'ammo');
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (c_a, 1, 'weapon', v_sword), (c_a, 1, 'ammo', 'iron_arrows');
    if exists (select 1 from public.hr_hunt_restock_items(c_a, 1, '{}'::jsonb) i where i.item_id = 'iron_arrows') then
      raise exception 'hunt-restock-storage §7(f): a sword (%) wearing Iron Arrows carries them', v_sword; end if;
    update public.player_equipment set item_id = v_bow where user_id = c_a and slot = 1 and equip_slot = 'weapon';
    v_n := (select i.per_hour from public.hr_hunt_restock_items(c_a, 1, '{}'::jsonb) i where i.item_id = 'iron_arrows');
    if v_n is null or v_n < 3600000 / v_tick then
      raise exception 'hunt-restock-storage §7(f): a bow (%) wearing Iron Arrows names them at % an hour, want one a swing at least', v_bow, v_n; end if;
    update public.player_equipment set item_id = v_sword where user_id = c_a and slot = 1 and equip_slot = 'weapon';
    update public.player_equipment set item_id = 'coarse_whetstone' where user_id = c_a and slot = 1 and equip_slot = 'ammo';
    v_n := (select i.per_hour from public.hr_hunt_restock_items(c_a, 1, '{}'::jsonb) i where i.item_id = 'coarse_whetstone');
    if v_n is distinct from v_hour then
      raise exception 'hunt-restock-storage §7(f): a worn Coarse Whetstone is named at % an hour, want its wear %', v_n, v_hour; end if;
    update public.player_equipment set item_id = 'carved_fire_rune' where user_id = c_a and slot = 1 and equip_slot = 'ammo';
    if exists (select 1 from public.hr_hunt_restock_items(c_a, 1, '{}'::jsonb) i where i.item_id = 'carved_fire_rune') then
      raise exception 'hunt-restock-storage §7(f): a worn rune is carried by a sword''s bar'; end if;

    raise exception using errcode = 'HRQ09', message = 'hunt-restock-storage §7 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'hunt-restock-storage §7: LEAKED a probe row'; end if;
  raise notice 'hunt-restock-storage: a hunt tops up every line it spends from Storage before the store, at the start and at the settle, only what its bar spends and at most its data rate with no record; all green';
end $chk$;
