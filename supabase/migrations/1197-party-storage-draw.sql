-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1197-party-storage-draw.sql — EACH HERO DRAWS ITS OWN SHARE OF STORAGE: THE ACCOUNT'S FOOD AND DRINK SPLIT EVENLY
--   AMONG ITS HEROES IN TOWN, EACH UP TO ITS OWN TARGET, AND THE TOWN BAR COUNTS EXACTLY THAT SHARE (lane/party-storage-draw,
--   backend-architect, 2026-12-10; the 12-11 blind QA, P2).
--
-- STATUS: supabase/migration-notes/1197-party-storage-draw.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It restates hr_hunt_storage_draw
--   (1132-storage-share.sql's image) and hr_hunt_draw_wants (1132's), splices hr_hunt_depot_topup (1176-hunt-restock-storage.sql's) and
--   hr_hunt_settings_view (1195-bar-counts-storage.sql's), and restates hr_hunt_preset_project (1181-prep-bar-one-rule.sql's image, 1195's
--   line folded in), all PINNED in §0. 1195-bar-counts-storage.sql (STAGED) is AMENDED IN PLACE so its second apply accepts this file's
--   images and it leaves the projector to §6b. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4
--   self-check (§8 below).
-- AMENDED IN PLACE (lane/patch-chain-restate, 2026-12-10, while STAGED): hr_hunt_preset_project is RESTATED WHOLE (§6b) instead of
--   spliced over 1195's splice (a 2-deep chain, tests/patch-chain-guard.mjs PATCH-3). The body is byte for byte the splices' (prosrc md5
--   146bdcbd; the replay's pg_get_functiondef, grants and every other public function unchanged).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): it moves items (the account's own Storage into its own heroes' hunts), beside S-68 and S-81.
--
-- ── THE BUG (the 12-11 blind QA) ─────────────────────────────────────────────
-- Brenna cooked 292 Cooked Shrimp. The hotbar read "Cooked Shrimp 292" on all four heroes (1195 counted the bag plus ALL of Storage). The
-- party's Start gave Sol 266, Mab 21 and Brenna, who leads slot 0, none: she bought store shrimp under "Out of Cooked Shrimp". A solo
-- start after she put 150 back in Storage gave her none too. ROOT CAUSE: 1127/1132 split Storage by each hero's WANT, its own use an hour
--   on its newest hunt of 10 min or more times its stamina. Brenna's newest hunt ate no food, so she wanted none and took none of a short
--   Storage, and a line a hunt never set out with is never restocked mid-hunt (1176's settle tops up only lines it has spent from). The
--   split was also the PRESS's (the party start's free seats), so a solo Enter by a party member gave her seated heroes the Storage she
--   would draw. The bar knew none of this.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- THE RULE (one rule for every start door and the town bar): a hero's SHARE of each own food and drink its bar names is the account's
--   Storage of that item split EVENLY among the account's heroes IN TOWN (no open hunt; the hero whose share it is always counts) whose
--   bars name it, each capped by its own TARGET, the units left over one each to the lowest slots the level holds (hr_hunt_draw_even).
-- THE TARGET (hr_hunt_draw_claim): for the first line of each kind (food, drink) in slot order, the hunt's worth (1127's hr_hunt_draw_target:
--   its own use an hour of the kind times its stamina, else the kit hour) but NEVER UNDER THE LINE'S FILL MARK (1176's hr_hunt_restock_need:
--   what a hunt keeps in hand, the consumable lane's most in 10 minutes, 301); for a later line of the kind, its fill mark; less what the
--   bag holds of it; never a line past 100,000. A line the bag holds none of needs a free bag stack (the hero's bank_cap, the withdraw's
--   fuse) and a free hunt-bag line (bag_lines past the bag's supply stacks), taken in item order as the door draws; with none it claims nothing.
--   So a hero whose bar names a food always claims a share of it, whatever its last hunt ate.
-- WHY EVEN, CAPPED: every hero that sets out holds some of its own (the settle then keeps a line it is spending topped up from what
--   Storage still holds, 1176), and a hero that needs less takes less. The shares never move with who starts or in what order: a hero that
--   draws its share leaves every other hero's share as it was (water-filling: the level and the left-over units are unchanged), so a party
--   start, a solo Enter, Hunt again, Carry on and the town bar all say the same number for a hero.
-- THE DOORS: hr_hunt_storage_draw (RESTATED WHOLE) draws, at a door whose press decided nothing for its hero (hr.depot_share, Carry on's
--   card), this hero's share (hr_hunt_draw_share) and only its own: the seats of its party draw theirs at their own doors. Carry on's card
--   (hr_carry_on_plan_of, unchanged) asks hr_hunt_draw_wants (RESTATED: the hero's share) and so takes the same. The start's top-up
--   (hr_hunt_depot_topup, SPLICED) keeps runes, arrows and whetstones and leaves food and drink to the share (a top-up past the share took
--   Storage another hero's bar counts on).
-- THE BAR: hr_hunt_settings_view (SPLICED, 1195's line) and hr_hunt_preset_project (RESTATED WHOLE, the same lines) count an own food or
--   drink slot in town as the bag plus this hero's share (with the bar they place); any other own item (ammo) stays the bag plus all of
--   Storage, as 1195 has it.
-- REFUSAL CODES NEW: none.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged from 1127/1132/1176: the door draws only under the account's Storage key TRIED (hr_hunt_enter_for, not restated), each Storage
--   row under hr_bank_move_stack's lock and fuse, one bank_withdraw row a line. The share is read under that key, so no Storage write lands
--   between it and the draw. A party start's seats are doors in one transaction: each reads Storage after the seats before it drew and
--   the claimants without them (they hold open sessions now), so each draws what the bar said (the property above): nothing is held back
--   on the transaction for a seat still to start (1132 kept a split there; its one writer of a non-empty entry is restated away, Carry on's
--   card still marks its heroes' empty entries and the door spends its own as before). Idempotent: the doors' keys and receipts, as before.
--
-- ── WHAT CROSSES TO ANOTHER PLAYER (CLAUDE.md §1) ─────────────────────────────
-- Nothing. Every read is the account's own (its heroes, its Storage, its bars, its tallies); no client value reaches the rule.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No verb, argument, grant, table or column. Four new internal helpers (hr_hunt_draw_bar, hr_hunt_draw_claim, hr_hunt_draw_even,
--   hr_hunt_draw_share) and the two restated (hr_hunt_draw_wants, hr_hunt_storage_draw) run for no client role and no engine (§7, asserted
--   in §8). The share never exceeds Storage or a target; the account's own items move to its own heroes, journalled. A player can raise a
--   hero's share only by naming the item on its bar (the fill mark, at most 100,000 a line, the account's own goods).
--
-- ── COST (100x: 2,000 accounts x 4 heroes) ───────────────────────────────────
-- Writes: none new (the ledger rows are 1127's: one bank_withdraw a hero line drawn). Reads: the TOWN BAR of a hero whose bar names a food
--   or drink Storage holds now places every town hero's bar and reads each one's stamina, bag and newest tally (about 4 x 6 indexed reads,
--   a few ms) per envelope of a hero in town; one indexed read and out for every other envelope. A door the same, once. The settle path
--   is untouched (a hunting hero's bar counts its hunt bag).
--
-- KNOWN EDGES: (1) the bar shows the current Setup; a start on another Setup (a ground's own) draws for the bar that hunt runs. (2) A hunt
--   already out tops itself up from Storage at its settles (1176), first come: a town hero's share is what Storage holds when it starts.
--   (3) A bar that names a drink its hero never drinks claims its share (turn the slot off and it claims none). (4) A door whose Storage key
--   is busy (another of the account's Storage writes that instant) draws nothing, as since 1127. (5) The share is what a START draws, not
--   an allowance: a hero that withdraws its share by hand (Before you go's Withdraw, the Storage window) stays in town with a smaller
--   claim, and Storage is split again among the town, so every bar moves to what each start would now carry.
-- EDGE: none. CLIENT: src/shell/hunt-go.js reads the town count as the bag plus this share (Before you go: "12 Cooked Shrimp (73 in Storage)").
-- GUARDS: tests/party-storage-draw.mjs (PD-EVEN, PD-QA, PD-SOLO, PD-CARRY, PD-BOTH both paths; --mutate); tests/storage-first.mjs,
--   tests/hunt-restock-storage.mjs, tests/carry-on.mjs and tests/hunt-preset-read.mjs restated to the share; this file's §8.
-- REVERSIBLE: restate hr_hunt_storage_draw (md5 3afefad3) and hr_hunt_draw_wants (5cc9c8fe) from the replay of 1132, splice the top-up
--   and the view back (drop the PARTY-STORAGE-DRAW lines: 1195's line for the view), restate hr_hunt_preset_project as 1181's image with
--   1195's line (the view's twin, ae7bcbd1), drop the four helpers, restate hr_hunt_draw_items
--   from 1127-storage-first.sql (§5c drops it: no caller is left). Post images: draw 7d6eef3c,
--   wants 3e8f60a4, top-up b007500a, view 7ce1334e, Setup read 146bdcbd. Drawn goods stay where they lie (a bag or a hunt bag,
--   journalled). No begin/commit. No cron.* write.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the chain end this file was written against (origin/set/v0.3.7 a68267d21d), or its own.
do $mig$
declare v_r record; v_md5 text; v_src text;
begin
  if to_regprocedure('public.hr_hunt_draw_target(uuid,integer,text,bigint)') is null
     or to_regprocedure('public.hr_hunt_restock_need(uuid,integer,uuid,text,bigint)') is null
     or to_regprocedure('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)') is null
     or to_regprocedure('public.hr_hunt_weapon_of(uuid,integer)') is null or to_regprocedure('public.hr_hunt_active_set(uuid,integer)') is null
     or to_regprocedure('public.hr_stamina_of(uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)') is null
     or to_regprocedure('public.hr_hunt_draw_split(uuid,jsonb,jsonb)') is null then
    raise exception 'PRECONDITION: apply 1127-storage-first.sql, 1132-storage-share.sql and 1176-hunt-restock-storage.sql first'; end if;
  for v_r in select * from (values
    ('public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)', '3afefad32d32607050802e878fdfd2e2', '7d6eef3cf40d4e78d96b90af78f32127'),
    ('public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)', '5cc9c8fe2756eafa2fccfb8b4a06747e', '3e8f60a4d2c64aec78778cf4a2a3302e'),
    ('public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)', 'fe8b43accd9e63d7e812be0689b4eae2', 'b007500a2c61320b6565588b9b8ce7a9'),
    ('public.hr_hunt_settings_view(uuid,integer)', 'c63e199bb197791ab1af85a7de4248b0', '7ce1334ea2c4d5de9cdc8cdfe5901be5'),
    ('public.hr_hunt_preset_project(uuid,integer,integer)', '5ec96bfb7f3c76dcc4fe6355b63224f5', '146bdcbd37a50c64d27862fb9c8b7fa0')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null or v_md5 not in (v_r.pre, v_r.post) then
      raise exception 'PIN: % is md5 %, neither the chain end this file was written against (%) nor its own (%). Re-derive this file.',
        v_r.fn, v_md5, v_r.pre, v_r.post; end if;
  end loop;
  -- the door still draws through hr_hunt_storage_draw, then tops up, under the TRIED Storage key; Carry on's card still asks the wants
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure;
  if strpos(v_src, 'pg_try_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_uid::text, 0))') = 0
     or strpos(v_src, 'p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->''bag'';') = 0
     or strpos(v_src, 'p_bag := public.hr_hunt_depot_topup(v_uid, p_slot, v_id, p_bag, v_pre);') = 0 then
    raise exception 'PIN: hr_hunt_enter_for no longer draws, then tops up, through the two helpers this file restates'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_carry_on_plan_of(uuid,integer[])'::regprocedure;
  if strpos(v_src, 'v_bw := public.hr_hunt_draw_wants(p_uid, v_st.slot, v_ms,') = 0
     or strpos(v_src, 'v_split := public.hr_hunt_draw_split(p_uid, v_wants, ''{}''::jsonb);') = 0 then
    raise exception 'PIN: hr_carry_on_plan_of no longer asks hr_hunt_draw_wants and splits once'; end if;
end $mig$;

-- ── §1 THE BAR A HERO'S START DRAWS FOR (internal) ────────────────────────────
create or replace function public.hr_hunt_draw_bar(p_uid uuid, p_slot int)
returns jsonb
language plpgsql
stable
set search_path = public, pg_catalog
as $fn$
-- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): the bar a hero in town would set out with, placed as hr_hunt_settings_view places it
-- there (hr_hunt_place_bar over its current Setup, with the role its options and worn weapon give and the worn discipline); at a door, the
-- Setup the session it just opened runs. Never counted: the share reads it without the view (the view counts the share).
declare
  v_preset int;
  v_slots  jsonb;
  v_opt    jsonb;
  v_role   text;
  v_disc   text;
begin
  v_preset := coalesce((select h.preset from public.hunt_sessions h where h.user_id = p_uid and h.slot = p_slot and h.ended_at is null
                         order by h.entered_at desc limit 1), public.hr_hunt_active_set(p_uid, p_slot));
  select a.slots, a.options into v_slots, v_opt from public.player_action_sets a
   where a.user_id = p_uid and a.slot = p_slot and a.preset = v_preset;
  v_opt := coalesce(v_opt, '{}'::jsonb);
  select case when v_opt->>'role' = any (w.roles) then v_opt->>'role' else w.roles[1] end, w.discipline into v_role, v_disc
    from public.hr_hunt_weapon_roles w where w.weapon_type = public.hr_hunt_weapon_of(p_uid, p_slot);
  return public.hr_hunt_place_bar(p_uid, p_slot, v_slots, v_role, v_disc);
end $fn$;

-- ── §2 WHAT ONE HERO CLAIMS (internal) ───────────────────────────────────────
create or replace function public.hr_hunt_draw_claim(p_uid uuid, p_slot int, p_bar jsonb, p_items text[])
returns jsonb
language plpgsql
stable
set search_path = public, pg_catalog
as $fn$
-- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): { item: want } of the own food and drink of p_items (the ones Storage holds) that this
-- hero's bar (p_bar placed, else hr_hunt_draw_bar) names in an enabled consume slot. The TARGET: the first line of each kind in slot order
-- its hunt's worth (hr_hunt_draw_target over its stamina) but never under the line's fill mark (hr_hunt_restock_need), a later line its
-- fill mark; the want is the target less what the bag holds, never a line past 100,000. A line the bag holds none of needs a free bag
-- stack (bank_cap) and a free hunt-bag line (bag_lines past the bag's supply stacks), taken in item order as the door draws.
declare
  c_max   constant bigint := 100000;
  v_lines int := coalesce(public.hr_hunt_limit('bag_lines'), 0);
  v_cap   int;
  v_bar   jsonb;
  v_ms    bigint;
  v_l     record;
  v_t     bigint;
  v_held  bigint;
  v_want  bigint;
  v_stk   int;
  v_lns   int;
  v_out   jsonb := '{}'::jsonb;
begin
  if p_uid is null or p_slot is null or coalesce(cardinality(p_items), 0) = 0 then return v_out; end if;
  select coalesce(ps.bank_cap, 0) into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  if not found then return v_out; end if;
  v_bar := case when jsonb_typeof(p_bar) = 'array' then p_bar else public.hr_hunt_draw_bar(p_uid, p_slot) end;
  v_ms := greatest(coalesce(public.hr_stamina_of(p_uid, p_slot, now()), 0), 0);
  select count(*)::int, least(count(*) filter (where q.item_id is not null and pi.qty > 0), v_lines)::int into v_stk, v_lns
    from public.player_inventory pi left join public.hr_hunt_supplies q on q.item_id = pi.item_id
   where pi.user_id = p_uid and pi.slot = p_slot;
  for v_l in select x.item, bool_or(x.first) as first
               from (select q.item_id as item, row_number() over (partition by q.kind order by s.n) = 1 as first
                       from jsonb_array_elements(case when jsonb_typeof(v_bar) = 'array' then v_bar else '[]'::jsonb end) with ordinality s(e, n)
                       join public.hr_hunt_supplies q on q.item_id = (case when jsonb_typeof(s.e) = 'object' then s.e->'action'->>'id' end)
                                                     and q.kind in ('heal', 'mana')
                      where jsonb_typeof(s.e) = 'object' and s.e->'action'->>'type' = 'consume'
                        and coalesce(s.e->>'enabled', 'true') <> 'false') x
              where x.item = any (p_items)
              group by x.item order by x.item loop
    v_t := coalesce((public.hr_hunt_restock_need(p_uid, p_slot, null, v_l.item, null)->>'fill')::bigint, 0);
    if v_l.first then v_t := greatest(v_t, public.hr_hunt_draw_target(p_uid, p_slot, v_l.item, v_ms)); end if;
    v_held := least(coalesce((select pi.qty from public.player_inventory pi
                                where pi.user_id = p_uid and pi.slot = p_slot and pi.item_id = v_l.item), 0), c_max);
    v_want := least(greatest(v_t - v_held, 0), c_max - v_held);
    continue when v_want <= 0;
    if v_held = 0 then
      continue when v_stk >= v_cap or v_lns >= v_lines;
      v_stk := v_stk + 1; v_lns := v_lns + 1;
    end if;
    v_out := v_out || jsonb_build_object(v_l.item, v_want);
  end loop;
  return v_out;
end $fn$;

-- ── §3 THE EVEN SPLIT, CAPPED (internal, pure) ───────────────────────────────
create or replace function public.hr_hunt_draw_even(p_wants jsonb, p_stock bigint)
returns jsonb
language plpgsql
immutable
set search_path = public, pg_catalog
as $fn$
-- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): ONE item's stock split evenly among p_wants { slot: want } (wants of 1 or more), each
-- capped by its want: the smallest wants that fit under the level are taken whole, the rest share the level, and the units left over go
-- one each to the lowest slots among them. Answers { slot: share } with every share above 0. Never past the stock or a want; a hero that
-- draws its share leaves every other share as it was.
declare
  v_slots int[];
  v_ws    bigint[];
  v_n     int;
  v_rest  bigint := greatest(coalesce(p_stock, 0), 0);
  v_cnt   int;
  v_i     int := 1;
  v_lv    bigint;
  v_left  bigint;
  v_sh    bigint;
  v_give  int[];
  v_j     int;
  v_out   jsonb := '{}'::jsonb;
begin
  select coalesce(array_agg(x.slot order by x.want, x.slot), '{}'::int[]), coalesce(array_agg(x.want order by x.want, x.slot), '{}'::bigint[])
    into v_slots, v_ws
    from (select k.key::int as slot, floor((k.value #>> '{}')::numeric)::bigint as want
            from jsonb_each(case when jsonb_typeof(p_wants) = 'object' then p_wants else '{}'::jsonb end) k
           where k.key ~ '^[0-9]$' and jsonb_typeof(k.value) = 'number' and (k.value #>> '{}')::numeric >= 1) x;
  v_n := cardinality(v_slots);
  v_cnt := v_n;
  while v_i <= v_n and v_ws[v_i] * v_cnt <= v_rest loop
    v_out := v_out || jsonb_build_object(v_slots[v_i]::text, v_ws[v_i]);
    v_rest := v_rest - v_ws[v_i];
    v_cnt := v_cnt - 1;
    v_i := v_i + 1;
  end loop;
  if v_i > v_n then return v_out; end if;
  v_lv := v_rest / v_cnt;
  v_left := v_rest - v_lv * v_cnt;
  select array_agg(x order by x) into v_give from unnest(v_slots[v_i:v_n]) x;
  for v_j in 1 .. cardinality(v_give) loop
    v_sh := v_lv + (case when v_j <= v_left then 1 else 0 end);
    if v_sh > 0 then v_out := v_out || jsonb_build_object(v_give[v_j]::text, v_sh); end if;
  end loop;
  return v_out;
end $fn$;

-- ── §4 A HERO'S SHARE (internal) ─────────────────────────────────────────────
create or replace function public.hr_hunt_draw_share(p_uid uuid, p_slot int, p_bar jsonb)
returns jsonb
language plpgsql
stable
set search_path = public, pg_catalog
as $fn$
-- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): { item: share } for hero p_slot: of each own food and drink Storage holds that its bar
-- (p_bar placed, else hr_hunt_draw_bar) names, Storage split evenly among the account's heroes in town that claim it (no open hunt;
-- p_slot always counts), each capped by its claim (hr_hunt_draw_claim, hr_hunt_draw_even). Every start door draws exactly this, and the
-- town bar counts it. Nothing is held back for a hero still to start: a hero's share never moves when another draws its own first.
declare
  v_items text[];
  v_mine  jsonb;
  v_all   jsonb;
  v_h     record;
  v_c     jsonb;
  v_item  text;
  v_n     bigint;
  v_out   jsonb := '{}'::jsonb;
begin
  if p_uid is null or p_slot is null then return v_out; end if;
  select coalesce(array_agg(b.item_id order by b.item_id), '{}'::text[]) into v_items
    from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id and q.kind in ('heal', 'mana')
   where b.user_id = p_uid and b.qty > 0;
  if cardinality(v_items) = 0 then return v_out; end if;
  v_mine := public.hr_hunt_draw_claim(p_uid, p_slot, p_bar, v_items);
  if v_mine = '{}'::jsonb then return v_out; end if;
  v_all := jsonb_build_object(p_slot::text, v_mine);
  for v_h in select ps.slot from public.player_state ps
              where ps.user_id = p_uid and ps.slot <> p_slot
                and not exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = ps.slot and h.ended_at is null)
              order by ps.slot loop
    v_c := public.hr_hunt_draw_claim(p_uid, v_h.slot, null, v_items);
    if v_c <> '{}'::jsonb then v_all := v_all || jsonb_build_object(v_h.slot::text, v_c); end if;
  end loop;
  for v_item in select k.key from jsonb_each(v_mine) k order by k.key loop
    v_n := coalesce((public.hr_hunt_draw_even(
             (select jsonb_object_agg(c.key, c.value->v_item) from jsonb_each(v_all) c where jsonb_typeof(c.value->v_item) = 'number'),
             (select b.qty from public.account_bank b where b.user_id = p_uid and b.item_id = v_item))->>(p_slot::text))::bigint, 0);
    if v_n > 0 then v_out := v_out || jsonb_build_object(v_item, v_n); end if;
  end loop;
  return v_out;
end $fn$;

-- ── §5a CARRY ON'S CARD ASKS THE SHARE (RESTATED WHOLE: 1132-storage-share.sql's body) ──
create or replace function public.hr_hunt_draw_wants(p_uid uuid, p_slot int, p_ms bigint, p_held jsonb)
returns jsonb
language plpgsql
stable
set search_path = public, pg_catalog
as $fn$
-- STORAGE-SHARE (1132-storage-share.sql): what Carry on's card (hr_carry_on_plan_of) takes from Storage for this hero's own food and drink.
-- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): this hero's SHARE (hr_hunt_draw_share), the number every start door draws and the
-- town bar counts. p_ms and p_held are the card's own reads of the hero's stamina and bag: the share reads both itself, so they move nothing.
begin
  if p_uid is null or p_slot is null then return '{}'::jsonb; end if;
  return public.hr_hunt_draw_share(p_uid, p_slot, null);
end $fn$;

-- ── §5b THE DOOR'S DRAW (RESTATED WHOLE: 1132-storage-share.sql's body; the caller holds the hero's lock and the Storage key) ──
create or replace function public.hr_hunt_storage_draw(p_uid uuid, p_slot int, p_bag jsonb, p_hours int)
returns jsonb
language plpgsql
set search_path = public, pg_catalog
as $fn$
-- STORAGE-FIRST (1127-storage-first.sql): Storage -> bag, added to the line the hunt packs (hr_bank_move_stack: the account's row
-- locked, the bag's stack fuse, one bank_withdraw row), never a new line past bag_lines. Answers { bag: the bag to pack, drawn: [{item, qty}] }.
-- STORAGE-SHARE (1132-storage-share.sql): a share this transaction's press already decided (hr.depot_share: Carry on's card, which
-- withdrew it itself and leaves an empty entry) is drawn as it stands, and this door spends its hero's entry.
-- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): else this door draws its own hero's SHARE (hr_hunt_draw_share: Storage split evenly
-- among the account's heroes in town whose bars name it, each up to its target), and only its own: a party's seats draw theirs at their
-- own doors, and no seat's share moves with the order they start in. p_hours moves no share (the town bar says it before any pick).
declare
  v_lines  int := coalesce(public.hr_hunt_limit('bag_lines'), 0);
  v_bag    jsonb := case when jsonb_typeof(p_bag) = 'array' then p_bag else '[]'::jsonb end;
  v_drawn  jsonb := '[]'::jsonb;
  v_g      jsonb;                              -- the transaction's decided shares: { account: { slot: { item: qty } } }
  v_acct   jsonb;                              -- this account's part of it
  v_mine   jsonb;                              -- this hero's share
  v_e      record;
  v_cap    int;
  v_line   bigint;
  v_i      int;
  v_take   bigint;
begin
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  if jsonb_typeof(v_g) is distinct from 'object' then v_g := '{}'::jsonb; end if;
  v_acct := case when jsonb_typeof(v_g->(p_uid::text)) = 'object' then v_g->(p_uid::text) else '{}'::jsonb end;
  v_mine := case when v_acct ? p_slot::text then v_acct->(p_slot::text) else public.hr_hunt_draw_share(p_uid, p_slot, null) end;
  -- this hero's entry is spent by this door
  perform set_config('hr.depot_share', (v_g || jsonb_build_object(p_uid::text, v_acct - p_slot::text))::text, true);
  if jsonb_typeof(v_mine) is distinct from 'object' or v_mine = '{}'::jsonb then
    return jsonb_build_object('bag', v_bag, 'drawn', v_drawn);
  end if;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  for v_e in select x.key as item, floor((x.value #>> '{}')::numeric)::bigint as qty from jsonb_each(v_mine) x
              where jsonb_typeof(x.value) = 'number' order by x.key loop
    v_line := null; v_i := null;
    select (x.e->>'qty')::bigint, (x.n - 1)::int into v_line, v_i
      from jsonb_array_elements(v_bag) with ordinality x(e, n) where x.e->>'item' = v_e.item limit 1;
    v_take := least(v_e.qty, coalesce((select b.qty from public.account_bank b where b.user_id = p_uid and b.item_id = v_e.item), 0),
                    greatest(0, 100000 - coalesce(v_line, 0)));
    continue when v_take <= 0;
    continue when v_line is null and jsonb_array_length(v_bag) >= v_lines;   -- the hunt bag has no line left for it
    continue when public.hr_bank_move_stack(p_uid, p_slot, v_e.item, v_take, 'withdraw', coalesce(v_cap, 0)) is not null;   -- no bag room
    v_bag := case when v_line is null then v_bag || jsonb_build_array(jsonb_build_object('item', v_e.item, 'qty', v_take))
                  else jsonb_set(v_bag, array[v_i::text, 'qty'], to_jsonb(v_line + v_take)) end;
    v_drawn := v_drawn || jsonb_build_array(jsonb_build_object('item', v_e.item, 'qty', v_take));
  end loop;
  return jsonb_build_object('bag', v_bag, 'drawn', v_drawn);
end $fn$;

-- ── §5c 1127'S FIRST-LINE PICK HAS NO CALLER LEFT ────────────────────────────
-- hr_hunt_draw_items (1127-storage-first.sql) named the first own line of each kind for 1132's wants and door; hr_hunt_draw_claim reads
-- the first line of each kind itself (§2), and nothing else calls it.
drop function if exists public.hr_hunt_draw_items(jsonb);

-- ── §6 THE SPLICES (marker PARTY-STORAGE-DRAW; each anchor once) ──────────────
-- Each anchor and its replacement are dollar-quoted, so the text a body holds after the splice is written here verbatim. A second apply
-- finds every replacement in place and moves nothing.
do $mig$
declare v_r record; v_def text; v_n int; v_find text; v_repl text;
begin
  for v_r in select * from (values
    -- (1) the start's top-up: food and drink are the share's
    (1, 'public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)',
     $a$    v_have := coalesce((v_held->>v_r.item_id)::bigint, 0);
$a$,
     $b$    -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): a food or drink is the share's (hr_hunt_storage_draw drew it), never topped up here
    continue when exists (select 1 from public.hr_hunt_supplies q where q.item_id = v_r.item_id and q.kind in ('heal', 'mana'));
    v_have := coalesce((v_held->>v_r.item_id)::bigint, 0);
$b$),
    -- (2..4) the town bar in the view: a local, the share once, the count (the Setup read holds the same three, restated in §6b)
    (2, 'public.hr_hunt_settings_view(uuid,integer)',
     $a$
begin
$a$,
     $b$
  v_share jsonb;   -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): in town, this hero's share of Storage (hr_hunt_draw_share)
begin
$b$),
    (3, 'public.hr_hunt_settings_view(uuid,integer)',
     $a$  for v_e in select value from jsonb_array_elements(v_list) loop
$a$,
     $b$  v_share := case when s.id is null then public.hr_hunt_draw_share(p_user, p_slot, v_list) end;
  for v_e in select value from jsonb_array_elements(v_list) loop
$b$),
    (4, 'public.hr_hunt_settings_view(uuid,integer)',
     $a$                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too (a start draws it first)
                       + coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end;
$a$,
     $b$                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too, as a start draws it: PARTY-STORAGE-DRAW
                       -- (1197-party-storage-draw.sql) of a food or drink this hero's share (v_share, every door's draw), of any other item all of it
                       + case when v_e->'action'->>'type' = 'consume' then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)
                              else coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end end;
$b$)) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_find := replace(v_r.find, chr(13), ''); v_repl := replace(v_r.repl, chr(13), '');   -- the file's line endings never reach the bodies
    if strpos(v_def, v_repl) > 0 then continue; end if;   -- a second apply
    v_n := (length(v_def) - length(replace(v_def, v_find, ''))) / length(v_find);
    if v_n <> 1 then raise exception 'PARTY-STORAGE-DRAW splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_find, v_repl);
  end loop;
end $mig$;

-- ── §6b THE SETUP READ'S PROJECTOR, RESTATED WHOLE (1181-prep-bar-one-rule.sql's image, 1195's line folded in) ──
-- 1195-bar-counts-storage.sql spliced the view's town count into this body too, and §6's three splices on top of it left the read Hunt
-- prep answers from in no file (tests/patch-chain-guard.mjs PATCH-3). So 1195 splices only the view and the projector is written out
-- here: 1181's body with the same lines the view holds after §6 (BAR-COUNTS-STORAGE's count of Storage in town; PARTY-STORAGE-DRAW's
-- v_share local, the share read once, a food or drink counted at this hero's share), byte for byte what the splices made (prosrc md5
-- 146bdcbd, §8(a)).
create or replace function public.hr_hunt_preset_project(p_user uuid, p_slot integer, p_preset integer)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_catalog'
as $function$
declare
  s        public.hunt_sessions%rowtype;
  a        public.player_action_sets%rowtype;
  hp       public.player_hunt_presets%rowtype;
  v_opt    jsonb;
  v_wpn    text;     -- the item the setup fights with: its snapshot's, else the worn one
  v_shd    text;
  v_wtype  text;
  v_from   text;
  v_role   text;
  v_disc   text;
  v_party  text[];
  v_rdef   jsonb;
  v_eff    jsonb := '{}'::jsonb;
  v_o      record;
  v_val    jsonb;
  v_list   jsonb := '[]'::jsonb;
  v_slots  jsonb := '[]'::jsonb;
  v_e      jsonb;
  v_ab     public.hr_hunt_abilities%rowtype;
  v_n      bigint;
  v_own    boolean;
  v_on     boolean;
  v_rune   text;
  v_store  text;
  v_can    boolean;
  v_rs     jsonb;    -- RUNE-SUPPLY (2027-03-24-rune-supply.sql): the slot's rune supply (hr_hunt_rune_supply), as the view projects it
  v_share  jsonb;   -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): in town, this hero's share of Storage on this Setup's bar
begin
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null
   order by h.entered_at desc limit 1;
  select * into a from public.player_action_sets x where x.user_id = p_user and x.slot = p_slot and x.preset = p_preset;
  select * into hp from public.player_hunt_presets x where x.user_id = p_user and x.slot = p_slot and x.preset = p_preset;
  v_opt := coalesce(a.options, '{}'::jsonb);
  -- THE SETUP'S WEAPON KEY (hr_hunt_weapon_of's rule over the setup's own gear): the snapshot's weapon and shield where it
  -- names them, the worn ones where it does not (hr_hunt_preset_apply wears only the named slots and leaves the rest on).
  v_wpn := coalesce(case when hp.user_id is not null and jsonb_typeof(hp.gear->'weapon') = 'string' then hp.gear->>'weapon' end,
                    (select pe.item_id from public.player_equipment pe where pe.user_id = p_user and pe.slot = p_slot and pe.equip_slot = 'weapon'));
  v_shd := coalesce(case when hp.user_id is not null and jsonb_typeof(hp.gear->'shield') = 'string' then hp.gear->>'shield' end,
                    (select pe.item_id from public.player_equipment pe where pe.user_id = p_user and pe.slot = p_slot and pe.equip_slot = 'shield'));
  v_from := case when hp.user_id is not null and jsonb_typeof(hp.gear->'weapon') = 'string' then 'gear' else 'worn' end;
  v_wtype := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_wpn), 'neutral');
  v_wtype := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                        where r.weapon_type = v_wtype and r.with_shield is not null
                          and exists (select 1 from public.hr_hunt_shields sh where sh.item_id = v_shd)), v_wtype);
  select case when v_opt->>'role' = any (w.roles) then v_opt->>'role' else w.roles[1] end, w.discipline
    into v_role, v_disc
    from public.hr_hunt_weapon_roles w where w.weapon_type = v_wtype;
  -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): the role default for the hero's party, the view's own rule.
  v_party := case when s.id is not null
                  then array(select public.hr_hunt_role_of(h.user_id, h.slot) from public.hunt_sessions h
                              where h.instance_id = s.instance_id and h.ended_at is null order by h.user_id, h.slot)
                  else array(select public.hr_hunt_role_of(m.user_id, m.slot) from public.hunt_party_members m
                              where m.party_id = public.hr_hunt_party_of(p_user, p_slot) order by m.seat) end;
  v_rdef := coalesce(public.hr_hunt_role_default(v_role, v_party), '{}'::jsonb)
            || jsonb_build_object('gold_floor', public.hr_hunt_limit('gold_floor_default'));
  for v_o in select o.opt, o.dflt from public.hr_hunt_set_options o order by o.opt loop
    v_val := coalesce(nullif(v_opt->v_o.opt, 'null'::jsonb), v_o.dflt, v_rdef->v_o.opt);
    v_eff := v_eff || jsonb_build_object(v_o.opt, v_val);
  end loop;
  -- THE BAR (PREP-BAR-ONE-RULE, 1181-prep-bar-one-rule.sql): the view's own rule, hr_hunt_place_bar, never a copy of it (the copy kept
  -- 2026-11-07's starter bar while the view moved on: 1120, 1125, 1180), with THIS SETUP's role and discipline (its gear snapshot's key).
  v_list := public.hr_hunt_place_bar(p_user, p_slot, a.slots, v_role, v_disc);
  -- THE DISPLAY FIELDS, the server's struck state (the view's rules, verbatim).
  v_on := v_eff->>'supply_source' = 'store' or v_eff->>'on_empty' = 'switch';
  v_share := case when s.id is null then public.hr_hunt_draw_share(p_user, p_slot, v_list) end;
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
    if v_e->'action'->>'type' = 'ability' then
      select * into v_ab from public.hr_hunt_abilities ab where ab.ability_id = v_e->'action'->>'id';
      -- RUNE-SUPPLY (the view's four splices, verbatim): only the runes the slot ticked count, the store only when the slot buys on
      -- empty, and a rune spell's slot projects its supply whole (own, onEmpty, store), a default slot's too.
      v_rs := public.hr_hunt_rune_supply(v_e->'action');
      if v_rs is not null then v_e := jsonb_set(v_e, '{action}', (v_e->'action') || jsonb_strip_nulls(jsonb_build_object('own', v_rs->'own', 'onEmpty', v_rs->'onEmpty', 'store', v_rs->'store'))); end if;
      v_rune := case when v_ab.rune is null then 'ready' else public.hr_hunt_rune_state(p_user, p_slot, s.id, v_ab.ability_id, v_rs->'own') end;
      v_store := case when v_rune <> 'ready' and v_on and v_rs->>'onEmpty' = 'store' and v_e->'action' ? 'store'
                      then public.hr_hunt_rune_store_state(p_user, p_slot, v_ab.ability_id, v_e->'action'->>'store') else 'none' end;
      v_can := coalesce(v_ab.active, false) and v_disc = any (v_ab.disciplines) and (v_rune = 'ready' or v_store = 'ready');
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('mana', v_ab.mana, 'usable', v_can,
        'why', case when v_can is false and v_rune = 'none' and v_rs->>'onEmpty' = 'leave' then 'runes_out'
                    when v_can is false and v_store = 'locked' then 'store_level' when v_can is false and v_rune = 'locked' then 'rune_level' end));
    elsif v_e->'action'->>'type' = 'consume'
          and exists (select 1 from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') then
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on, 'count', null,
        'why', case when v_on then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then (select coalesce(sum(b.qty_left), 0) from public.hunt_bag b where b.session_id = s.id and b.item_id = v_e->'action'->>'id')
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id')
                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too, as a start draws it: PARTY-STORAGE-DRAW
                       -- (1197-party-storage-draw.sql) of a food or drink this hero's share (v_share, every door's draw), of any other item all of it
                       + case when v_e->'action'->>'type' = 'consume' then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)
                              else coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end end;
      v_own := v_e->'action'->>'type' = 'consume';
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', not v_own or v_n > 0, 'count', v_n,
        'why', case when v_own and v_n = 0 then 'none_left' end));
    end if;
  end loop;
  return jsonb_build_object(
    'preset', p_preset,
    'saved', (a.user_id is not null or hp.user_id is not null),
    'name', coalesce(hp.name, a.name),
    'in_use', p_preset = public.hr_hunt_active_set(p_user, p_slot),
    'hunt_open', (s.id is not null and s.preset = p_preset),
    'locked', public.hr_setup_locked(p_user, p_slot, p_preset) is not null,
    'role', v_role, 'discipline', v_disc, 'weapon_type', v_wtype, 'role_from', v_from,
    'gear', case when hp.user_id is null then null else hp.gear end,
    'target_mode', v_eff->'target_mode', 'stance', v_eff->'stance', 'distance', v_eff->'distance', 'chase', v_eff->'chase',
    'gold_floor', v_eff->'gold_floor',
    'supply_source', v_eff->'supply_source', 'on_empty', v_eff->'on_empty', 'action_set', v_eff->'action_set',
    'gather_share', v_eff->'gather_share',
    'defaults', v_rdef,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    'bar', a.slots, 'options', a.options);
end $function$;

-- ── §7 PRIVILEGES: internal helpers, never a client's or the engine's ────────
-- (the restated projector too, as 1181-prep-bar-one-rule.sql revoked it: a SECURITY DEFINER read of any p_user)
do $mig$
declare v_f text; v_r text;
begin
  foreach v_f in array array['public.hr_hunt_draw_bar(uuid,integer)', 'public.hr_hunt_draw_claim(uuid,integer,jsonb,text[])',
                             'public.hr_hunt_draw_even(jsonb,bigint)', 'public.hr_hunt_draw_share(uuid,integer,jsonb)',
                             'public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)', 'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)',
                             'public.hr_hunt_preset_project(uuid,integer,integer)'] loop
    execute format('revoke all on function %s from public', v_f);
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) then execute format('revoke all on function %s from %I', v_f, v_r); end if;
    end loop;
  end loop;
end $mig$;

-- ── §8 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: every restated and spliced body is this file's; the helpers and the restated Setup read run for no client role and no
--     engine, and the Setup read is still a stable SECURITY DEFINER read; the two bar reads still reach no anon; hygiene STRICT green
-- (b) THE EVEN SPLIT: wants that fit are taken whole; a short stock is split evenly, capped by each want, the units left over to the lowest
--     slots; a hero that draws its share leaves the others' as they were
-- (c) ★ THE QA REPRO through the real verbs: Brenna (slot 0, the leader; her newest hunt ate no food), Sol (300 an hour), Mab (30 an hour)
--     and Wren (no hunt yet), one party, 292 Cooked Shrimp in Storage and none in a bag: each one's town bar counts its share, Brenna's
--     above 0; the party's Start gives each exactly its bar's count, Storage ends at what no bar counted, one bank_withdraw a hero
-- (d) ★ THE SOLO START: Brenna alone in town (the other three out hunting), 150 back in Storage: her bar and her Setup read count 150 and
--     her Enter carries 150
-- (e) CARRY ON: home again, 292 in Storage: the card's lines are each hero's bar count, and the press withdraws exactly them
do $chk$
declare
  c_a  constant uuid := '000000d7-0000-4000-a000-0000001197a1';
  k    constant text := '000000d7-0000-4000-b000-0000';
  v jsonb; v_hunt text; v_n int; v_s uuid; v_f text; v_r text; v_p record; v_bar jsonb; v_bags jsonb; v_plan jsonb; v_sum bigint;
begin
  -- (a)
  for v_p in select * from (values
    ('public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)', '7d6eef3cf40d4e78d96b90af78f32127'), ('public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)', '3e8f60a4d2c64aec78778cf4a2a3302e'),
    ('public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)', 'b007500a2c61320b6565588b9b8ce7a9'), ('public.hr_hunt_settings_view(uuid,integer)', '7ce1334ea2c4d5de9cdc8cdfe5901be5'),
    ('public.hr_hunt_preset_project(uuid,integer,integer)', '146bdcbd37a50c64d27862fb9c8b7fa0')) t(fn, post) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_p.fn::regprocedure) <> v_p.post then
      raise exception 'party-storage-draw §8(a): % is not this file''s body (md5 %)', v_p.fn,
        (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_p.fn::regprocedure); end if;
  end loop;
  foreach v_f in array array['public.hr_hunt_draw_bar(uuid,integer)', 'public.hr_hunt_draw_claim(uuid,integer,jsonb,text[])',
                             'public.hr_hunt_draw_even(jsonb,bigint)', 'public.hr_hunt_draw_share(uuid,integer,jsonb)',
                             'public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)', 'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)',
                             'public.hr_hunt_preset_project(uuid,integer,integer)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_f, 'execute') then
        raise exception 'party-storage-draw §8(a): % is executable by %', v_f, v_r; end if;
    end loop;
  end loop;
  -- the restated projector kept its shape (§6b): a stable SECURITY DEFINER read on the house search_path
  if (select not p.prosecdef or p.provolatile <> 's' or p.proconfig is distinct from array['search_path=public, pg_catalog']
        from pg_proc p where p.oid = 'public.hr_hunt_preset_project(uuid,integer,integer)'::regprocedure) then
    raise exception 'party-storage-draw §8(a): the restated Setup read lost its shape (stable, SECURITY DEFINER, search_path public, pg_catalog)'; end if;
  if has_function_privilege('anon', 'public.hr_hunt_settings_view(uuid,integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_preset_project(uuid,integer,integer)', 'execute') then
    raise exception 'party-storage-draw §8(a): anon reaches a bar read'; end if;
  if to_regprocedure('public.hr_hunt_draw_items(jsonb)') is not null then
    raise exception 'party-storage-draw §8(a): 1127''s hr_hunt_draw_items outlived its last caller'; end if;
  perform public.hr_assert_grant_hygiene(true);

  -- (b) THE EVEN SPLIT
  if public.hr_hunt_draw_even('{"0": 301, "1": 3000, "2": 301, "3": 1460}', 292) is distinct from '{"0": 73, "1": 73, "2": 73, "3": 73}'::jsonb
     or public.hr_hunt_draw_even('{"0": 301, "1": 3000, "2": 301, "3": 1460}', 2000) is distinct from '{"0": 301, "1": 699, "2": 301, "3": 699}'::jsonb
     or public.hr_hunt_draw_even('{"0": 50, "1": 96}', 146) is distinct from '{"0": 50, "1": 96}'::jsonb
     or public.hr_hunt_draw_even('{"2": 10, "0": 10, "1": 10}', 5) is distinct from '{"0": 2, "1": 2, "2": 1}'::jsonb
     or public.hr_hunt_draw_even('{"0": 1, "3": 5}', 4) is distinct from '{"0": 1, "3": 3}'::jsonb
     or public.hr_hunt_draw_even('{"0": 7, "1": 9}', 0) is distinct from '{}'::jsonb
     or public.hr_hunt_draw_even('{"0": 10, "1": 10, "2": 10}', 2) is distinct from '{"0": 1, "1": 1}'::jsonb then
    raise exception 'party-storage-draw §8(b): the even split reads %', public.hr_hunt_draw_even('{"0": 301, "1": 3000, "2": 301, "3": 1460}', 2000); end if;
  -- a hero that draws its share leaves the rest as they were: slot 1 of (2, 4, 3) out of 9 first, then slot 0 of what is left
  if public.hr_hunt_draw_even('{"0": 2, "1": 10, "2": 10}', 9) is distinct from '{"0": 2, "1": 4, "2": 3}'::jsonb
     or public.hr_hunt_draw_even('{"0": 2, "2": 10}', 5) is distinct from '{"0": 2, "2": 3}'::jsonb
     or public.hr_hunt_draw_even('{"2": 10}', 3) is distinct from '{"2": 3}'::jsonb then
    raise exception 'party-storage-draw §8(b): a share moved when another hero drew first'; end if;

  begin
    update public.hr_hunt_config set enabled = true where id;
    v_hunt := 'mill_cellar';
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'party-storage-draw §8 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);

    -- (c) THE QA REPRO: four heroes made by the real verb, each newest hunt an hour long eating 0, 300 and 30 Cooked Shrimp; Wren none
    for v_n in 0..3 loop
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-storage-draw §8-harness: hero % refused: %', v_n, v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.player_inventory where user_id = c_a and item_id = 'cooked_shrimp';
    for v_n in 0..2 loop
      delete from public.hr_rate_counters where user_id = c_a;
      v := public.hr_hunt_enter(v_n, v_hunt, '[]'::jsonb, 0, null, (k || '0000e19' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-storage-draw §8-harness: hero %''s enter: %', v_n, v; end if;
      select id into v_s from public.hunt_sessions where user_id = c_a and slot = v_n and ended_at is null;
      perform public.hr_hunt_close(v_s, 'stamina', now(), true);
      update public.hunt_session_tally set paid_ms = 3600000, bought = '{}'::jsonb,
             supplies = case v_n when 0 then '{}'::jsonb else jsonb_build_object('cooked_shrimp', case v_n when 1 then 300 else 30 end) end
       where session_id = v_s;
    end loop;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is not null;
    delete from public.player_inventory where user_id = c_a and item_id = 'cooked_shrimp';
    for v_n in 1..3 loop
      delete from public.hr_rate_counters where user_id = c_a;
      v := public.hr_hunt_party_invite_own(0, v_n, (k || '0000e1a' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-storage-draw §8-harness: the own invite of %: %', v_n, v; end if;
    end loop;
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'cooked_shrimp', 292, now());
    if public.hr_hunt_draw_target(c_a, 0, 'cooked_shrimp', 3600000) <> 0 then
      raise exception 'party-storage-draw §8-harness: Brenna''s newest hunt should read no food eaten'; end if;
    -- each hero's town bar: its d_food slot, the view and the Setup read alike
    v_bar := '{}'::jsonb;
    for v_n in 0..3 loop
      select e into v from jsonb_array_elements(public.hr_hunt_settings_view(c_a, v_n)->'slots') e where e->>'id' = 'd_food';
      if v is null then raise exception 'party-storage-draw §8-harness: hero %''s bar names no Cooked Shrimp', v_n; end if;
      if (select e from jsonb_array_elements(public.hr_hunt_preset_project(c_a, v_n, public.hr_hunt_active_set(c_a, v_n))->'slots') e
           where e->>'id' = 'd_food') is distinct from v then
        raise exception 'party-storage-draw §8(c): hero %''s Setup read counts otherwise than its bar (%)', v_n, v; end if;
      v_bar := v_bar || jsonb_build_object(v_n::text, (v->>'count')::bigint);
    end loop;
    if v_bar is distinct from '{"0": 73, "1": 73, "2": 73, "3": 73}'::jsonb then
      raise exception 'party-storage-draw §8(c): the four town bars count % Cooked Shrimp, want 73 each (292 split evenly)', v_bar; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_start(0, v_hunt, (k || '0000e1b0')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 4 then raise exception 'party-storage-draw §8(c): the party start answered %', v - 'envelopes'; end if;
    select coalesce(jsonb_object_agg(h.slot::text, b.qty_loaded), '{}'::jsonb) into v_bags from public.hunt_bag b
      join public.hunt_sessions h on h.id = b.session_id where h.user_id = c_a and h.ended_at is null and b.item_id = 'cooked_shrimp';
    if v_bags is distinct from v_bar or exists (select 1 from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp') then
      raise exception 'party-storage-draw §8(c): the party start carried % (the bars said %), Storage holds %', v_bags, v_bar,
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;
    if (select count(*) from public.player_ledger where user_id = c_a and intent = 'bank_withdraw' and item_id = 'cooked_shrimp') <> 4 then
      raise exception 'party-storage-draw §8(c): the draws were not journalled one a hero'; end if;

    -- (d) THE SOLO START: Brenna comes home, the other three hunt on; 150 back in Storage; her own Enter (she joins the party's hunt)
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.slot = 0 and h.ended_at is null;
    delete from public.player_inventory where user_id = c_a and slot = 0 and item_id = 'cooked_shrimp';
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'cooked_shrimp', 150, now())
      on conflict (user_id, item_id) do update set qty = excluded.qty;
    select (e->>'count')::bigint into v_sum from jsonb_array_elements(public.hr_hunt_settings_view(c_a, 0)->'slots') e
     where e->>'id' = 'd_food';
    if v_sum is distinct from 150 then raise exception 'party-storage-draw §8(d): alone in town Brenna''s bar counts %, want all 150', v_sum; end if;
    -- the Setup read (§6b) says the same: 1195's town count of Storage, folded into the restatement
    select (e->>'count')::bigint into v_sum from jsonb_array_elements(public.hr_hunt_preset_project(c_a, 0, public.hr_hunt_active_set(c_a, 0))->'slots') e
     where e->>'id' = 'd_food';
    if v_sum is distinct from 150 then raise exception 'party-storage-draw §8(d): alone in town Brenna''s Setup read counts %, want all 150', v_sum; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a and slot = 0;
    v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0000e1c0')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-storage-draw §8(d): the solo Enter answered %', v; end if;
    if (select b.qty_loaded from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
         where h.user_id = c_a and h.slot = 0 and h.ended_at is null and b.item_id = 'cooked_shrimp') is distinct from 150 then
      raise exception 'party-storage-draw §8(d): the solo start carried % Cooked Shrimp, want the 150 its bar counted',
        (select b.qty_loaded from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
          where h.user_id = c_a and h.slot = 0 and h.ended_at is null and b.item_id = 'cooked_shrimp'); end if;

    -- (e) CARRY ON: every hero home, 292 in Storage: the card takes each hero's bar count, the press exactly that
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    update public.hunt_sessions set entered_at = entered_at - interval '2 hours' where user_id = c_a and ended_at is not null;
    delete from public.player_inventory where user_id = c_a and item_id = 'cooked_shrimp';
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'cooked_shrimp', 292, now())
      on conflict (user_id, item_id) do update set qty = excluded.qty;
    v_bar := '{}'::jsonb;
    for v_n in 0..3 loop
      select e into v from jsonb_array_elements(public.hr_hunt_settings_view(c_a, v_n)->'slots') e where e->>'id' = 'd_food';
      v_bar := v_bar || jsonb_build_object(v_n::text, coalesce((v->>'count')::bigint, 0));
    end loop;
    delete from public.hr_rate_counters where user_id = c_a;
    v_plan := public.hr_carry_on_plan_of(c_a, array[0, 1, 2, 3]);
    select coalesce(jsonb_object_agg(h->>'slot', coalesce((select (l->>'qty')::bigint from jsonb_array_elements(h->'storage') l
                                                            where l->>'item' = 'cooked_shrimp'), 0)), '{}'::jsonb) into v_bags
      from jsonb_array_elements(v_plan->'heroes') h where h->>'state' = 'go';
    if v_bags is distinct from v_bar or (select sum(x.value::bigint) from jsonb_each_text(v_bar) x) <> 292 then
      raise exception 'party-storage-draw §8(e): the Carry on card takes % Cooked Shrimp, the bars count %', v_bags, v_bar; end if;
    v := public.hr_carry_on(array[0, 1, 2, 3], (v_plan->>'gold')::bigint, (k || '0000e1d0')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'went')::int <> 4 then raise exception 'party-storage-draw §8(e): the press answered %', v - 'envelopes'; end if;
    select coalesce(jsonb_object_agg(h.slot::text, b.qty_loaded), '{}'::jsonb) into v_bags from public.hunt_bag b
      join public.hunt_sessions h on h.id = b.session_id where h.user_id = c_a and h.ended_at is null and b.item_id = 'cooked_shrimp';
    if v_bags is distinct from v_bar or exists (select 1 from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp') then
      raise exception 'party-storage-draw §8(e): the press''s hunts carry % (the bars said %)', v_bags, v_bar; end if;

    raise exception using errcode = 'HRQ19', message = 'party-storage-draw §8 complete - rolling back';
  exception when sqlstate 'HRQ19' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.depot_share', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'party-storage-draw §8: LEAKED a probe row'; end if;
  raise notice 'party-storage-draw: each hero draws its own share of Storage, evenly, and its town bar counts it; all green';
end $chk$;
