-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1390-market-wanted.sql — MARKET RELEASE 1: WANTED ORDERS. A buy order that waits on the book with its gold held,
--   fills on arrival in both directions, and takes Dispatch loot before the shop does
--   (lane/market-wanted-server, backend-architect, 2026-12-20; 13-market.md 2.2, 2.3, 2.6, 2.7; Tyler's GO 2026-12-20).
--
-- STATUS: supabase/migration-notes/1390-market-wanted.sql.json (STAGED until the Coordinator applies it). ON THE EA SECURITY LIST: player
-- trade (gold and goods between accounts). ORDER: the sequence in this file's name (CLAUDE.md rule 12). Applied as ONE transaction by the
-- apply tool; never begin/commit here. Ends with its §15 self-check. A second apply is byte-identical.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- MEASURED live (2026-12-20): 9 accounts, every one holding 200k-500k gold, ZERO market sales since the wipe. The book was sell-only, so
-- a need could never meet a seller, and nothing filled while either side was away. This file adds the other side of the book.
--
-- ── HOW IT PLAYS ─────────────────────────────────────────────────────────────
-- Say what you want and the most you will pay. If a seller already asks that or less, it is yours at once, at their ask. If not, your
-- gold waits with the order until a seller comes (a listing that meets it sells at once, at your price), or until it expires and the gold
-- comes home. Dispatch sells your loot to the players who want it before the shop, whenever they pay more than the shop.
--
-- ── THE CONTRACT (engine-only writes and reads; supabase/functions/hr-accrue/market.js is the only caller) ──
-- market_wanted (one row an order, server only): id, user_id (the ACCOUNT), slot (the posting hero, provenance), kind 'item'|'piece',
--   item_id (item), crit (piece: {slot, rarity 'rare'|'very_rare', min_rank, traits: [ids] any-of, sorted}), qty_wanted, qty_left,
--   max_each, held (= qty_left x max_each: the escrowed gold, a CHECK), fee, posted_at, expires_at (posted + listing_ttl_h).
--   Owner, slot, kind, item, crit, qty_wanted, max_each, fee and posted_at are immutable (trigger); qty_left only falls, expires_at only
--   moves earlier. A filled order is deleted. Eligibility (hr_market_eligible) and the Game Master's wall fire on every insert.
-- hr_market_config + max_wanted int (20): open orders an account may hold, items and pieces one count. min_level is set to 5.
-- hr_market_want_place(p_user, p_slot, p_intent_id, p_item, p_qty, p_max_each)                         -> envelope + wanted [+ bought_now]
--   Bounds: a listable item; max_each between its list floor (the shop's bid) and its ceiling, as hr_market_list bounds an ask; qty in
--   1..max_qty; qty x max_each <= max_gross. Storage must hold the kind (storage_full). On arrival it FILLS: the cheapest unexpired,
--   unreserved listings of other accounts with ask_each <= max_each, then the oldest, each at the LISTING's ask (the resting price). The
--   rest rests: held = rest x max_each debited from the purse, plus a fee of list_fee_bp of held (at least list_fee_min), burned. No fee on
--   what filled. A fill with nothing left resting writes no order (wanted.id null).
--   wanted {id|null, kind, item_id, crit, qty_wanted, qty_left, max_each, held, fee, expires_at}; bought_now {qty, gross, fills}.
-- hr_market_want_piece_place(p_user, p_slot, p_intent_id, p_piece_slot, p_traits text[], p_min_rank, p_rarity, p_max) -> envelope + wanted
--   [+ bought_now {qty 1, gross, piece}]. One piece. Bounds: a slot the pieces drop in, 'rare' (a Rare or a Very Rare) or 'very_rare', 0..3
--   distinct Traits of that slot, min_rank 1..hr_piece_rules.ranks; max between the store's bid for that rarity and rank at item Level 1 and
--   the day's caps (least of the spend and proceeds caps and max_gross: no piece band reaches higher). On arrival it takes the cheapest
--   matching open piece listing of another account, at its ask; else it rests with held = max plus the fee.
-- hr_market_want_cancel(p_user, p_slot, p_intent_id, p_wanted)    -> envelope + cancelled {wanted_id, kind, item_id, crit, qty_left, refunded}
--   Any hero of the owning account; held comes back to the purse (the fee stays burned), journalled. Runs whatever the switch says.
-- FILL ON A LISTING'S ARRIVAL, inside the insert's own transaction:
--   hr_market_place (RESTATED; hr_market_list's body): an open-book listing (never a reserved one) first fills the resting item orders of
--     other accounts with max_each >= ask, highest max first, then oldest, each at the ORDER's max_each (the resting price: the seller gets
--     the better price). Units go from the escrow to the buyer's Storage; gold from the order's held to the seller, less the cut (burned).
--     Only the rest is listed, and only the rest pays the listing fee. hr_market_list answers sold_now {qty, gross, cut, net} when it filled
--     anything; listed.qty is what rests and listed.listing_id is null when nothing does.
--   hr_market_piece_list (RESTATED): a piece that meets a resting piece order of another account (max >= ask, max inside the piece's own
--     band) sells at once at the order's max: no listing, no fee; the answer adds sold_now {qty 1, gross, cut, net} and listed.listing_id null.
--   An order is SKIPPED, never refused, when its buyer's Storage cannot take the kind, its buyer's Storage lock is busy this instant, the
--   fill would cross the buyer's daily spend or the seller's daily proceeds, its buyer is not eligible, not admitted or walled, or (pieces)
--   its buyer's hero holds a piece of the same kill. Never an order of the same account.
-- hr_loot_dispatch (RESTATED, a client RPC as before): units whose plan is Sell go first to resting item orders of other accounts whose
--   max_each is ABOVE the shop's bid (highest, then oldest), then the rest to the shop exactly as before (the store's day budget reads only
--   the shop's part). The answer adds to_players {item_id: {qty, gold}} (gold: net to the seller). The key decides once, as before.
-- hr_market_expire (RESTATED, cron): + a third sweep: expired orders, and item orders whose item is no longer listable, refund held.
-- hr_market_mine (RESTATED) + wanted [{id, kind, item_id, crit, qty_wanted, qty_left, max_each, held, fee, posted_at, expires_at}],
--   max_wanted, today.wanted; History reads 'wanted' (placed), 'cancelled' / 'returned' (an order's refund), and 'bought' for a fill.
-- hr_market_item (RESTATED) + bids {orders, qty, best_each} over other accounts' open orders: anonymous, never a name or an id.
-- hr_market_wants(p_user, p_slot, p_items text[] <= 50)    -> {ok, wants: {item_id: {best_each, qty, orders}}}, other accounts' only.
-- hr_market_piece_wants(p_user, p_slot, p_pieces uuid[] <= 50) -> {ok, wants: {piece_id: {best, orders}}}: of the caller's OWN pieces,
--   the ones some other account's piece order would take (it meets the order and the order's max sits inside the piece's band).
-- hr_account_quiet (RESTATED): an account set to be deleted ends its orders with its listings; the sweep refunds them.
--
-- ── ERROR TAXONOMY (NEW codes marked; every other is 2027-01-12's or 1271's) ──
--   shape:   forbidden_impersonation, not_signed_in, missing_intent_id, bad_slot, bad_qty {max}, bad_price,
--            bad_request {field: slot|rarity|traits|min_rank}, order_too_large {max_gross} NEW, not_tradeable {item_id, why}
--   gates:   market_closed, closed, pieces_dark, rate_limited, market_locked {min_level}, gm_walled
--   rules:   price_below_shop {floor}, price_above_cap {ceiling}, not_yours, gone
--   caps:    too_many_wanted {limit} NEW, storage_full {cap}
--   state:   insufficient_gold {have, need}, no_character
--   idempotency: intent_mismatch, intent_in_flight, replayed:true. Keys: market_want:<item>:<qty>:<max_each>,
--            market_want:piece:<slot>:<rarity>:<min_rank>:<traits sorted, joined by '+', or '-'>:<max>, market_want_cancel:<wanted>.
--
-- ── THE LOCK ORDER (2027-01-12's, extended; every fill path takes it in this order) ──
--   (0) the market rate counter row (a leaf)
--   (1) the acting hero: hr_hunt_lock(user, slot)
--   (2) the acting account's Storage lock: advisory hashtextextended('hr:depot:'||user, 0)
--   (3) the acting account's own escrow rows: its bag or Storage row (a listing), its piece row (a piece listing), its hunt loot rows
--   (4) THE COUNTER-ORDERS, FOR UPDATE, in the book's order: the listings an arriving order meets (ask, posted_at, id), the piece listing and
--       then its piece row; or the Wanted orders an arriving listing or Dispatch meets (max_each desc, posted_at, id). For each order's
--       buyer: its Storage lock TRIED (pg_try_advisory_xact_lock: a busy one SKIPS the order, so no filler ever waits on another account's
--       Storage) and its account_bank row FOR UPDATE when it exists; a piece's give seats.
--   (5) market_item_daily (item, today) rows, item order: the existing row FOR UPDATE, or a placeholder this transaction writes now and
--       overwrites (or deletes) before it ends, so the purses are never held while a daily row is inserted.
--   (6) the purses, LAST, every party of the fill in ascending account id (hr_market_buy's least/greatest is the two-party case).
--   hr_market_buy takes (1) (2) listing (bank row) daily purses: the same relative order. Want cancel: (1) (2) the order (its delete) the
--   purse. The expiry sweep TRIES the order row and the purse row (skip locked) and never waits.
--   Every per-account cap is read under its account lock AFTER taking it: open orders under (2), spend and proceeds under (6).
--
-- ── HOW THE DAY'S CAPS COUNT A FILL (the existing sums, unchanged, read the new rows) ──
--   A resting order's gold leaves the purse at placement (intent market_want:..., gold -(held + fee)): not spend, not a listing. At its
--   fill the escrow pays through the purse, two rows on the buyer: market_want_fill:<order>:<qty> (gold +gross, the escrow back) then
--   market_buy:want:<order>:<qty> (gold -gross): the spend cap (sum of -gold over market\_buy:%) counts exactly the gold that crossed,
--   the purse is exact on every row, and a cancel or expiry refund (market_want_cancel / market_want_expire, +held) gives no spend back.
--   An arriving order's own fills are market_buy:want:<order>:<listing>:<qty> (gold -gross), straight from the purse. The seller's side
--   is market_sold:<listing>:<qty>, or market_sold:want:<order>:<qty> from Dispatch (qty -units: the bag's), so the proceeds cap counts it.
--   A listing that sold whole on arrival journals its market_list row with gold 0 (no fee): it is no listing for the daily count.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   Every write carries its key in player_intents (the replay pre-check first, the claim under the locks; no version is read, so every
--   decision is final). An order row is the arbiter of its own gold: a fill decrements or deletes it under its lock, a cancel deletes it
--   (zero rows: gone), the sweep deletes it skip-locked. A listing row is the arbiter of its units (hr_market_buy's rule). Two arriving
--   listings meet the orders in one order (the book's); the second reads what the first left.
--
-- ── EXPLOIT SURFACE DELTA (ON THE PRE-EA SECURITY LIST: player trade) ────────
--   +5 engine verbs (link 29 of the detector): three writes, two reads; no client grant; reads anonymous (no account id, no name).
--   Gold crosses accounts only at a fill, at the RESTING order's price, from the locked row: an arriving listing's ask cannot raise what it
--   is paid above the order's max, an arriving order's max cannot raise what it pays above the listing's ask. Every price is inside the
--   item's or the piece's server band (a piece order's max is checked against the piece's own ceiling before it fills). Conserved: the
--   held gold is exactly qty_left x max_each (CHECK), a fill moves gross from held to the seller less the cut (burned), the cancel and the
--   sweep return exactly held. Self-trade refused by construction (user_id <> seller in every match). Reserved listings never fill an order.
--   Faucets: none. Funnel bounds: the daily spend and proceeds caps hold every fill; max_wanted bounds the book; the fee burns on every
--   resting order. Dispatch sells to a player only above the shop's bid, so it never pays a seller less than the shop would.
--
-- ── COST AT 100x (900 accounts) ─────────────────────────────────────────────
--   market_wanted <= 20 rows an account (18k rows, ~5 MB). A fill writes 3 ledger rows (buyer 2, seller 1) and 1 receipt; an arriving order's
--   fill 2 ledger rows; a placement, a cancel or an expiry 1. At most 50 fills a press. Dispatch with no matching order adds one indexed probe
--   an item. Reads are rate-gated, <= 50 items or pieces a call, index-bounded (market_wanted_item_idx, market_wanted_piece_idx).
--
-- ── REVERSIBLE ──────────────────────────────────────────────────────────────
--   Cancel every order (each refunds), then restate the nine bodies from their §0 pins' files, drop the five verbs, the four helpers and the
--   table, and drop market_sales.wanted_id / market_piece_sales.wanted_id (and set market_sales.listing_id not null once no Dispatch
--   receipt remains). min_level back to 10 and max_wanted dropped.
-- AFTER APPLYING (Coordinator): live-hash-drift --live --write; restore-census (this lane re-pinned it); flip this note to APPLIED.
-- EDGE: market.js gains five verbs (deploy after the apply). CLIENT: the lane/market-wanted-client half reads the shapes above.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_r record; v_src text;
begin
  if to_regclass('public.market_listings') is null or to_regclass('public.market_sales') is null or to_regclass('public.hr_market_config') is null
     or to_regclass('public.market_piece_listings') is null or to_regclass('public.market_piece_sales') is null
     or to_regclass('public.trait_pieces') is null or to_regclass('public.trait_piece_seats') is null or to_regclass('public.market_item_daily') is null
     or to_regclass('public.hr_piece_traits') is null or to_regclass('public.hr_piece_rules') is null or to_regclass('public.hr_account_data_map') is null
     or to_regclass('public.account_bank') is null or to_regclass('public.account_wallet') is null or to_regclass('public.player_intents') is null then
    raise exception 'PRECONDITION: the account market (2027-01-12), the pieces (1271), the piece catalogue or the deletion map (1322) is missing'; end if;
  if to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null or to_regprocedure('public.hr_purse_lock(uuid)') is null
     or to_regprocedure('public.hr_purse_of(uuid)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_admitted(uuid)') is null or to_regprocedure('public.hr_flag_on(text)') is null
     or to_regprocedure('public.hr_rate_ok(uuid,text,integer,interval)') is null or to_regprocedure('public.hr_rate_over(uuid,text)') is null
     or to_regprocedure('public.hr_rate_sample_weight(bigint)') is null or to_regprocedure('public.hr_reject(text,jsonb)') is null
     or to_regprocedure('public.hr_record_rejection(uuid,integer,text,text,jsonb,bigint)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null
     or to_regprocedure('public.hr_market_read_gate(uuid,integer,text)') is null or to_regprocedure('public.hr_market_rules()') is null
     or to_regprocedure('public.hr_market_eligible(uuid)') is null or to_regprocedure('public.hr_market_same_network(uuid,uuid)') is null
     or to_regprocedure('public.hr_market_listing_gate()') is null or to_regprocedure('public.hr_gm_wall_guard()') is null
     or to_regprocedure('public.hr_gm_walled(uuid)') is null or to_regprocedure('public.hr_storage_room_fits(uuid,text)') is null
     or to_regprocedure('public.hr_storage_room_cap(uuid)') is null or to_regprocedure('public.hr_market_piece_band(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_piece_store_bid(text,integer,integer)') is null or to_regprocedure('public.hr_hunt_loot_book(uuid,integer,jsonb)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a primitive this file is built from is missing (purse, hero lock, door, switches, rate, rejections, envelope, the market''s gates, the wall, Storage room, the piece band, the hunt loot book, the detector)'; end if;
  -- THE PINS: each restated body is the chain-end image it was derived from (measured on the replay of origin/main 7dfbd92e7, 2026-12-20),
  -- or this file's own (a second apply: its MARKET-WANTED marker). Anything else means another file moved it: re-derive and re-pin.
  for v_r in select * from (values
    ('public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', '276359dcb58d62901c91e734d433ab4e', '1271-market-pieces.sql'),
    ('public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', 'e1e4433f78d1fb53e5e87cac897f3921', '1271-market-pieces.sql'),
    ('public.hr_market_expire(integer,uuid)', '6e6bf353b6e549e08a04ebd0f5761895', '1271-market-pieces.sql'),
    ('public.hr_market_mine(uuid,integer)', 'd5c98ed26cfc1557f10f1e6d0c41aa4e', '1271-market-pieces.sql'),
    ('public.hr_market_item(uuid,integer,text)', '034e066c3dbbf60b764dad8dd3e01ed1', '1092-market-reserved.sql'),
    ('public.hr_loot_dispatch(integer,uuid)', '0a0c90151ec96fcb035cc890a88ee90b', '1288-store-day-budget.sql'),
    ('public.hr_account_quiet(uuid,boolean)', 'aaade6c717b1cd335c41eab2f250d9e9', '1322-account-privacy.sql'),
    ('public.hr_assert_grant_hygiene(boolean)', 'a6bfba0aa337cdd196a1bb490a61dc7d', '1275-hunt-engine-fault.sql (link 28)')
  ) t(sig, pre, src) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(v_r.sig));
    if v_src is null then raise exception 'PIN: % is missing', v_r.sig; end if;
    if md5(v_src) is distinct from v_r.pre and position('MARKET-WANTED (1390-market-wanted.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither %''s image (%) nor this file''s own (md5 %): another file moved it; re-derive and re-pin',
        v_r.sig, v_r.src, left(v_r.pre, 8), md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE NUMBERS ───────────────────────────────────────────────────────────
-- max_wanted: the open orders an account may hold (items and pieces one count; 13-market 2.7's orderSlots, Plan orders not built yet).
-- min_level 5: the market opens on the first day (Tyler 2026-12-20, "first day at least"); the bench door (min_skill_level) is unchanged.
alter table public.hr_market_config
  add column if not exists max_wanted int not null default 20 check (max_wanted between 1 and 1000);
update public.hr_market_config set min_level = 5 where min_level is distinct from 5;

-- ── §2 THE ORDERS (server only) ──────────────────────────────────────────────
-- THE ESCROW OF GOLD. A row IS the gold: it left the purse to create it, and it leaves the row only to a seller (a fill) or back to the
-- purse (a cancel, the sweep). held = qty_left x max_each, always.
create table if not exists public.market_wanted (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,   -- the ACCOUNT that owns it
  slot        int  not null check (slot between 0 and 5),                   -- the hero that posted it (provenance; a piece's finder on a fill)
  kind        text not null check (kind in ('item', 'piece')),
  item_id     text check (item_id ~ '^[a-z0-9_]{1,64}$'),
  crit        jsonb,
  qty_wanted  bigint not null check (qty_wanted > 0),
  qty_left    bigint not null check (qty_left > 0),
  max_each    bigint not null check (max_each > 0 and max_each <= 1000000000),
  held        bigint not null check (held > 0),
  fee         bigint not null check (fee >= 1),
  posted_at   timestamptz not null default now(),
  expires_at  timestamptz not null,                                       -- the server's now() + listing_ttl_h; only ever earlier
  constraint market_wanted_left check (qty_left <= qty_wanted),
  constraint market_wanted_conserved check (held::numeric = qty_left::numeric * max_each::numeric),
  constraint market_wanted_shape check (
    (kind = 'item' and item_id is not null and crit is null)
    or (kind = 'piece' and item_id is null and qty_wanted = 1 and jsonb_typeof(crit) = 'object'
        and crit ?& array['slot', 'rarity', 'min_rank', 'traits'] and jsonb_typeof(crit->'traits') = 'array'))
);
create index if not exists market_wanted_item_idx    on public.market_wanted (item_id, max_each desc, posted_at, id) where kind = 'item';
create index if not exists market_wanted_piece_idx   on public.market_wanted ((crit->>'slot'), max_each desc, posted_at, id) where kind = 'piece';
create index if not exists market_wanted_account_idx on public.market_wanted (user_id, posted_at);
create index if not exists market_wanted_expiry_idx  on public.market_wanted (expires_at);
comment on table public.market_wanted is
  '1390-market-wanted.sql: a Wanted order, the buy side of the Weighhouse (13-market 2.2, 2.3). The row IS the escrowed gold (held = '
  'qty_left x max_each). Written ONLY by hr_market_want_place / hr_market_want_piece_place / hr_market_want_cancel, the fills of '
  'hr_market_place / hr_market_piece_list / hr_loot_dispatch, and hr_market_expire; no client role can read it.';
do $mig$
begin
  alter table public.market_wanted enable row level security;
  revoke all on table public.market_wanted from public, anon, authenticated, service_role;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then revoke all on table public.market_wanted from hr_engine; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then revoke all on table public.market_wanted from hr_tick; end if;
end $mig$;

-- THE ORDER IS IMMUTABLE BUT FOR WHAT IS LEFT OF IT (only falls; held follows by the CHECK) and its expiry (only earlier).
create or replace function public.hr_market_wanted_immutable()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- MARKET-WANTED (1390-market-wanted.sql): every fill, the cancel, the sweep and the reads trust every column but these three.
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id or new.slot is distinct from old.slot
     or new.kind is distinct from old.kind or new.item_id is distinct from old.item_id or new.crit is distinct from old.crit
     or new.qty_wanted is distinct from old.qty_wanted or new.max_each is distinct from old.max_each
     or new.fee is distinct from old.fee or new.posted_at is distinct from old.posted_at then
    raise exception 'market_wanted: only qty_left (down), held (with it) and expires_at (earlier) may change after insert' using errcode = '42501';
  end if;
  if new.qty_left > old.qty_left then raise exception 'market_wanted.qty_left only falls (a fill consumes it)' using errcode = '42501'; end if;
  if new.expires_at > old.expires_at then raise exception 'market_wanted.expires_at only moves earlier' using errcode = '42501'; end if;
  return new;
end $fn$;
drop trigger if exists trg_market_wanted_immutable on public.market_wanted;
create trigger trg_market_wanted_immutable before update on public.market_wanted
  for each row execute function public.hr_market_wanted_immutable();
-- THE STACKS' OWN GATES, the same functions on the same column name: the account's eligibility (market_locked) and the Game Master's wall.
create or replace trigger trg_market_wanted_gate before insert on public.market_wanted
  for each row execute function public.hr_market_listing_gate();
create or replace trigger hr_gm_wall before insert on public.market_wanted
  for each row execute function public.hr_gm_wall_guard('user_id');

-- THE RECEIPTS NAME THE ORDER A FILL CAME FROM. A Dispatch fill and a piece that sells on arrival have no listing, so a receipt names a
-- listing, an order or both.
alter table public.market_sales add column if not exists wanted_id uuid;
alter table public.market_sales alter column listing_id drop not null;
alter table public.market_piece_sales add column if not exists wanted_id uuid;
alter table public.market_piece_sales alter column listing_id drop not null;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.market_sales'::regclass and conname = 'market_sales_from') then
    alter table public.market_sales add constraint market_sales_from check (listing_id is not null or wanted_id is not null);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.market_piece_sales'::regclass and conname = 'market_piece_sales_from') then
    alter table public.market_piece_sales add constraint market_piece_sales_from check (listing_id is not null or wanted_id is not null);
  end if;
end $mig$;
create index if not exists market_sales_wanted_idx on public.market_sales (wanted_id) where wanted_id is not null;
create index if not exists market_piece_sales_wanted_idx on public.market_piece_sales (wanted_id) where wanted_id is not null;

-- WHAT AN ACCOUNT'S DELETION AND EXPORT DO WITH THEM (1322-account-privacy.sql: an unlisted uuid column stops every deletion)
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('market_wanted', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('market_wanted', 'user_id', 'fk', 'own', '{}', '{}', 'Their orders. The request ends each one and the sweep refunds its gold; any left go with the account by its foreign key.'),
  ('market_sales', 'wanted_id', 'none', 'no', '{}', '{}', 'A row id (the order a fill came from). Names no account.'),
  ('market_piece_sales', 'wanted_id', 'none', 'no', '{}', '{}', 'A row id (the order a fill came from). Names no account.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §3 THE MATCH AND THE FILL (owner-only helpers; §13 revokes them from every role) ──
-- Does a piece meet a piece order? Its equip slot is the order's; 'rare' takes a Rare or a Very Rare, 'very_rare' only a Very Rare (a
-- Signature is never bought by an order); with Traits named, ANY one of them at min_rank or more; with none, the piece's top rank.
create or replace function public.hr_market_piece_meets(p_crit jsonb, p_slot text, p_rarity text, p_traits jsonb)
returns boolean language sql immutable set search_path = public, pg_catalog as $fn$
  -- MARKET-WANTED (1390-market-wanted.sql)
  select coalesce(
    p_crit->>'slot' = p_slot
    and ((p_crit->>'rarity' = 'rare' and p_rarity in ('rare', 'very_rare')) or (p_crit->>'rarity' = 'very_rare' and p_rarity = 'very_rare'))
    and case when jsonb_array_length(coalesce(p_crit->'traits', '[]'::jsonb)) = 0
             then (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(coalesce(p_traits, '[]'::jsonb)) t)
                  >= (p_crit->>'min_rank')::int
             else exists (select 1 from jsonb_array_elements(coalesce(p_traits, '[]'::jsonb)) t
                           where (p_crit->'traits') ? (t.value->>'id') and (t.value->>'rank')::int >= (p_crit->>'min_rank')::int)
        end, false)
$fn$;

-- PHASE (4) OF A STACK FILL: the resting item orders an arriving seller meets, LOCKED, in the book's order (highest max_each, then the
-- oldest), with what each takes. Skipped, never refused (counted by why): an order whose buyer is not eligible, not admitted or walled,
-- whose buyer's Storage lock is busy this instant (TRIED: no filler waits on another account's Storage) or cannot take the kind, or that
-- the day's caps (read unlocked here, re-read locked in the settle) leave nothing to take. p_above: Dispatch takes only orders ABOVE
-- p_min_each (the shop's bid); a listing takes orders AT or above its ask. p_max_each: the item's ceiling now (an order priced over a
-- lowered ceiling waits). Each taken buyer's Storage row of the kind is locked here, before any daily row or purse.
create or replace function public.hr_market_wanted_take(p_seller uuid, p_item text, p_qty bigint, p_min_each bigint, p_above boolean,
                                                         p_max_each bigint, p_max_fills int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_cfg  public.hr_market_config%rowtype;
  v_day0 timestamptz := public.hr_utc_day_start(now());
  v_w    record;
  v_left bigint := coalesce(p_qty, 0);
  v_n    int := 0;
  v_q    bigint;
  v_why  text;
  v_recv numeric;                    -- the seller's proceeds left today (unlocked estimate, less this press's plan)
  v_spend jsonb := '{}'::jsonb;      -- each buyer's spend left today (the same)
  v_s    numeric;
  v_net  numeric;
  v_plan jsonb := '[]'::jsonb;
  v_skip jsonb := '{}'::jsonb;
begin
  -- MARKET-WANTED (1390-market-wanted.sql)
  if v_left <= 0 or p_seller is null or p_item is null then return jsonb_build_object('plan', v_plan, 'skipped', v_skip); end if;
  select * into v_cfg from public.hr_market_config;
  v_recv := v_cfg.max_proceeds_per_day - (select coalesce(sum(l.gold), 0) from public.player_ledger l
             where l.user_id = p_seller and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_sold:%');
  if v_recv <= 0 then return jsonb_build_object('plan', v_plan, 'skipped', jsonb_build_object('daily_cap', 1)); end if;
  for v_w in
    select w.id, w.user_id, w.slot, w.max_each, w.qty_left from public.market_wanted w
     where w.kind = 'item' and w.item_id = p_item and w.user_id <> p_seller and w.expires_at > now()
       and (w.max_each > p_min_each or (not p_above and w.max_each = p_min_each)) and w.max_each <= p_max_each
     order by w.max_each desc, w.posted_at, w.id
       for update
  loop
    v_why := null;
    if not public.hr_market_eligible(v_w.user_id) then v_why := 'locked';
    elsif not public.hr_admitted(v_w.user_id) then v_why := 'closed';
    elsif public.hr_gm_walled(v_w.user_id) then v_why := 'walled';
    elsif not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_w.user_id::text, 0)) then v_why := 'busy';
    elsif not public.hr_storage_room_fits(v_w.user_id, p_item) then v_why := 'storage_full';
    else
      if not v_spend ? v_w.user_id::text then
        v_spend := v_spend || jsonb_build_object(v_w.user_id::text, v_cfg.max_spend_per_day - (select coalesce(sum(-l.gold), 0)
                     from public.player_ledger l where l.user_id = v_w.user_id and l.gold <> 0 and l.at >= v_day0
                      and l.kind = 'trade' and l.intent like 'market\_buy:%'));
      end if;
      v_s := (v_spend ->> v_w.user_id::text)::numeric;
      v_q := least(v_left, v_w.qty_left, greatest(0, floor(v_s / v_w.max_each))::bigint);
      -- the seller's net on q units is at most q x each x (1 - cut): this q cannot cross the proceeds left
      if v_cfg.house_tax_bp < 10000 then
        v_q := least(v_q, greatest(0, floor(v_recv * 10000 / (v_w.max_each::numeric * (10000 - v_cfg.house_tax_bp))))::bigint);
      end if;
      if v_q <= 0 then v_why := 'daily_cap'; end if;
    end if;
    if v_why is not null then
      v_skip := v_skip || jsonb_build_object(v_why, coalesce((v_skip ->> v_why)::int, 0) + 1);
      continue;
    end if;
    perform 1 from public.account_bank b where b.user_id = v_w.user_id and b.item_id = p_item for update;
    v_net := v_q::numeric * v_w.max_each - ceil(v_q::numeric * v_w.max_each * v_cfg.house_tax_bp / 10000);
    v_recv := v_recv - v_net;
    v_spend := v_spend || jsonb_build_object(v_w.user_id::text, v_s - v_q::numeric * v_w.max_each);
    v_plan := v_plan || jsonb_build_array(jsonb_build_object('id', v_w.id, 'user', v_w.user_id, 'slot', v_w.slot,
                                                             'each', v_w.max_each, 'qty', v_q, 'item', p_item));
    v_left := v_left - v_q;
    v_n := v_n + 1;
    exit when v_left <= 0 or v_n >= p_max_fills or v_recv <= 0;
  end loop;
  return jsonb_build_object('plan', v_plan, 'skipped', v_skip);
end $fn$;

-- PHASES (5) AND (6) OF A STACK FILL AND ITS WRITES: the plan hr_market_wanted_take locked (any items, in the order given), the daily
-- rows in item order (a placeholder where none exists yet), every purse in ascending account id, then each fill: the caps re-read
-- under the purses (a fill that would cross one is skipped whole), the units to the buyer's Storage, the order consumed, the day's
-- price row, the buyer's two rows (the escrow back to the purse, then the buy), the seller's row, the receipt. p_via 'list': an
-- arriving listing p_listing (its id, minted by the caller; the row may never exist); 'dispatch': the seller's bag (the caller takes
-- the units from it; the seller's row carries them as qty). Never bumps a hero version (the caller does its own).
create or replace function public.hr_market_wanted_settle(p_seller uuid, p_seller_slot int, p_plan jsonb, p_listing uuid, p_via text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_cfg   public.hr_market_config%rowtype;
  v_day   date := (now() at time zone 'UTC')::date;
  v_day0  timestamptz := public.hr_utc_day_start(now());
  v_ph    text[] := '{}';            -- items whose daily row is this press's placeholder
  v_item  text; v_u uuid; v_e jsonb;
  v_w     public.market_wanted%rowtype;
  v_q bigint; v_gross bigint; v_cut bigint; v_net bigint; v_purse bigint; v_used bigint;
  v_recv  bigint;
  v_spent jsonb := '{}'::jsonb;
  v_why   text;
  v_items jsonb := '{}'::jsonb; v_skip jsonb := '{}'::jsonb; v_it jsonb;
  v_fills int := 0; v_tq bigint := 0; v_tg bigint := 0; v_tc bigint := 0; v_tn bigint := 0;
begin
  -- MARKET-WANTED (1390-market-wanted.sql)
  if p_via is null or p_via not in ('list', 'dispatch') or (p_via = 'list' and p_listing is null) then
    raise exception 'hr_market_wanted_settle: bad via % / listing %', p_via, p_listing; end if;
  if p_plan is null or jsonb_typeof(p_plan) <> 'array' or jsonb_array_length(p_plan) = 0 then
    return jsonb_build_object('fills', 0, 'qty', 0, 'gross', 0, 'cut', 0, 'net', 0, 'items', v_items, 'skipped', v_skip); end if;
  select * into v_cfg from public.hr_market_config;
  -- (5) THE DAY'S PRICE ROWS, item order: the existing row locked, or a placeholder written now (overwritten by the first fill of its
  --     item, deleted at the end if none), so no purse is ever held while a daily row is inserted.
  for v_item in select distinct e ->> 'item' from jsonb_array_elements(p_plan) e order by 1 loop
    perform 1 from public.market_item_daily d where d.item_id = v_item and d.day = v_day for update;
    if not found then
      insert into public.market_item_daily (item_id, day, trades, qty, gross, low_each, high_each)
        values (v_item, v_day, 1, 1, 1, 1, 1) on conflict (item_id, day) do nothing;
      if found then v_ph := v_ph || v_item;
      else perform 1 from public.market_item_daily d where d.item_id = v_item and d.day = v_day for update; end if;
    end if;
  end loop;
  -- (6) THE PURSES, LAST, every party in ascending account id.
  for v_u in select s.u from (select p_seller as u union select (e ->> 'user')::uuid from jsonb_array_elements(p_plan) e) s order by s.u loop
    perform public.hr_purse_lock(v_u);
  end loop;
  select coalesce(sum(l.gold), 0) into v_recv from public.player_ledger l
   where l.user_id = p_seller and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_sold:%';

  for v_e in select e from jsonb_array_elements(p_plan) with ordinality as x(e, n) order by x.n loop
    v_why := null;
    v_item := v_e ->> 'item';
    v_q := (v_e ->> 'qty')::bigint;
    select * into v_w from public.market_wanted w where w.id = (v_e ->> 'id')::uuid;   -- locked since (4)
    if v_w.id is null or v_w.kind <> 'item' or v_w.item_id is distinct from v_item or v_w.user_id = p_seller
       or v_w.user_id <> (v_e ->> 'user')::uuid or v_q <= 0 or v_w.qty_left < v_q then
      v_why := 'gone';
    else
      v_gross := v_q * v_w.max_each;                                     -- <= held <= max_gross (q <= qty_left)
      v_cut   := ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint;
      v_net   := v_gross - v_cut;
      if not public.hr_storage_room_fits(v_w.user_id, v_item) then v_why := 'storage_full';
      else
        if not v_spent ? v_w.user_id::text then
          v_spent := v_spent || jsonb_build_object(v_w.user_id::text, (select coalesce(sum(-l.gold), 0) from public.player_ledger l
                       where l.user_id = v_w.user_id and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_buy:%'));
        end if;
        v_used := (v_spent ->> v_w.user_id::text)::bigint;
        if v_used + v_gross > v_cfg.max_spend_per_day or v_recv + v_net > v_cfg.max_proceeds_per_day then v_why := 'daily_cap'; end if;
      end if;
    end if;
    if v_why is not null then
      v_skip := v_skip || jsonb_build_object(v_why, coalesce((v_skip ->> v_why)::int, 0) + 1);
      continue;
    end if;
    -- THE UNITS, to the buyer's Storage (its lock was taken in (4), its row of the kind locked there).
    insert into public.account_bank as b (user_id, item_id, qty, updated_at)
      values (v_w.user_id, v_item, v_q, now())
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    -- THE ORDER, consumed under the row lock held since (4): held falls with qty_left (the CHECK), a filled order is deleted.
    if v_q = v_w.qty_left then
      delete from public.market_wanted where id = v_w.id;
    else
      update public.market_wanted set qty_left = qty_left - v_q, held = held - v_gross where id = v_w.id;
    end if;
    -- THE DAY'S PRICE ROW, before the receipt (its network stamp may rebuild it).
    if v_item = any (v_ph) then
      delete from public.market_item_daily where item_id = v_item and day = v_day;
      v_ph := array_remove(v_ph, v_item);
    end if;
    insert into public.market_item_daily as d (item_id, day, trades, qty, gross, low_each, high_each)
      values (v_item, v_day, 1, v_q, v_gross, v_w.max_each, v_w.max_each)
      on conflict (item_id, day) do update
        set trades = d.trades + 1, qty = d.qty + excluded.qty, gross = d.gross + excluded.gross,
            low_each = least(d.low_each, excluded.low_each), high_each = greatest(d.high_each, excluded.high_each);
    -- THE BUYER: the escrow comes back through the purse, then pays (the spend cap counts the buy row; the purse is exact on each).
    v_purse := public.hr_purse_move(v_w.user_id, v_gross, 0);
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_w.user_id, v_w.slot, 'trade', 'market_want_fill:' || v_w.id::text || ':' || v_q::text, v_item, null, v_gross, 0, 0, 0, 0, v_purse,
       jsonb_build_object('wanted', v_w.id, 'each', v_w.max_each, 'qty', v_q, 'escrow', 'released'));
    v_purse := public.hr_purse_move(v_w.user_id, -v_gross, 0);
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_w.user_id, v_w.slot, 'trade', 'market_buy:want:' || v_w.id::text || ':' || v_q::text, v_item, v_q, -v_gross, 0, 0, 0, 0, v_purse,
       jsonb_build_object('wanted', v_w.id, 'each', v_w.max_each, 'qty', v_q, 'deliver', 'storage', 'transfer', true, 'via', p_via));
    v_spent := v_spent || jsonb_build_object(v_w.user_id::text, v_used + v_gross);
    -- THE SELLER, paid now into the account purse; its row names the selling hero and never the buying account.
    v_purse := public.hr_purse_move(p_seller, v_net, 0);
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (p_seller, p_seller_slot, 'trade',
       case when p_via = 'list' then 'market_sold:' || p_listing::text || ':' || v_q::text
            else 'market_sold:want:' || v_w.id::text || ':' || v_q::text end,
       v_item, case when p_via = 'dispatch' then -v_q end, v_net, 0, 0, 0, 0, case when v_net <> 0 then v_purse end,
       jsonb_build_object('each', v_w.max_each, 'qty', v_q, 'cut', v_cut, 'transfer', true, 'via', p_via, 'wanted', true)
       || case when p_via = 'list' then jsonb_build_object('listing', p_listing) else jsonb_build_object('from', 'bag') end);
    v_recv := v_recv + v_net;
    -- THE RECEIPT: the only place both accounts are named (no client grant); the gate, the wall and the network stamp fire on it.
    insert into public.market_sales
      (listing_id, wanted_id, seller_user_id, seller_slot, buyer_user_id, buyer_slot, item_id, qty, gold_gross, tax, gold_net, reserved)
    values
      (case when p_via = 'list' then p_listing end, v_w.id, p_seller, p_seller_slot, v_w.user_id, v_w.slot, v_item, v_q,
       v_gross, v_cut, v_net, false);
    v_it := coalesce(v_items -> v_item, jsonb_build_object('qty', 0, 'gross', 0, 'cut', 0, 'net', 0));
    v_items := v_items || jsonb_build_object(v_item, jsonb_build_object('qty', (v_it ->> 'qty')::bigint + v_q,
                 'gross', (v_it ->> 'gross')::bigint + v_gross, 'cut', (v_it ->> 'cut')::bigint + v_cut, 'net', (v_it ->> 'net')::bigint + v_net));
    v_fills := v_fills + 1; v_tq := v_tq + v_q; v_tg := v_tg + v_gross; v_tc := v_tc + v_cut; v_tn := v_tn + v_net;
  end loop;
  -- a placeholder no fill overwrote leaves with the press
  if cardinality(v_ph) > 0 then delete from public.market_item_daily where day = v_day and item_id = any (v_ph); end if;
  return jsonb_build_object('fills', v_fills, 'qty', v_tq, 'gross', v_tg, 'cut', v_tc, 'net', v_tn, 'items', v_items, 'skipped', v_skip);
end $fn$;

-- ONE PIECE CHANGES HANDS AT p_price: an arriving piece meets a resting piece order (p_via 'list': the order's held pays, p_wanted is
-- deleted, no listing exists), or an arriving piece order meets a listing (p_via 'want': the buyer's purse pays, p_listing is deleted).
-- The caller holds, in order: its hero and Storage locks, the listing or order row, the piece row. This takes the seller's give seats
-- (locked, then the purses in ascending id), re-reads both caps under the purses and answers {ok:false, why} WITHOUT A WRITE when one
-- would cross; then it writes the purses, the journal, the piece's new owner (found by p_buyer_slot) and the receipt.
create or replace function public.hr_market_piece_fill(p_seller uuid, p_seller_slot int, p_buyer uuid, p_buyer_slot int, p_piece uuid,
                                                        p_price bigint, p_listing uuid, p_wanted uuid, p_via text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_cfg  public.hr_market_config%rowtype;
  v_p    public.trait_pieces%rowtype;
  v_day0 timestamptz := public.hr_utc_day_start(now());
  v_gross bigint := p_price; v_cut bigint; v_net bigint; v_purse bigint; v_spent bigint; v_recv bigint; v_top int; v_was jsonb;
begin
  -- MARKET-WANTED (1390-market-wanted.sql)
  if p_via is null or p_via not in ('list', 'want') or p_seller = p_buyer or p_price is null or p_price <= 0 or p_wanted is null
     or (p_via = 'want' and p_listing is null) then
    raise exception 'hr_market_piece_fill: bad call (via %, listing %, order %)', p_via, p_listing, p_wanted; end if;
  select * into v_cfg from public.hr_market_config;
  select * into v_p from public.trait_pieces where id = p_piece;                        -- locked by the caller
  if v_p.id is null or v_p.user_id <> p_seller or v_p.worn_slot is not null then
    raise exception 'hr_market_piece_fill: piece % is not the seller''s free piece', p_piece; end if;
  if v_gross > v_cfg.max_gross then return jsonb_build_object('ok', false, 'why', 'daily_cap'); end if;
  v_cut := ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint;
  v_net := v_gross - v_cut;
  perform 1 from public.trait_piece_seats s where s.user_id = p_seller and s.piece_id = p_piece for update;
  perform public.hr_purse_lock(least(p_seller, p_buyer));
  perform public.hr_purse_lock(greatest(p_seller, p_buyer));
  select coalesce(sum(-l.gold), 0) into v_spent from public.player_ledger l
   where l.user_id = p_buyer and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_buy:%';
  select coalesce(sum(l.gold), 0) into v_recv from public.player_ledger l
   where l.user_id = p_seller and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_sold:%';
  if v_spent + v_gross > v_cfg.max_spend_per_day or v_recv + v_net > v_cfg.max_proceeds_per_day then
    return jsonb_build_object('ok', false, 'why', 'daily_cap'); end if;
  if p_via = 'want' and public.hr_purse_of(p_buyer) < v_gross then
    return jsonb_build_object('ok', false, 'why', 'insufficient_gold'); end if;
  v_top := (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(v_p.traits) t);
  v_was := jsonb_build_object('id', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity, 'traits', v_p.traits,
                              'signature', v_p.signature, 'il', v_p.item_level, 'ground', v_p.hunt_id, 'depth', v_p.depth);
  -- THE BUYER: a resting order's escrow comes back through the purse first; then the buy row the spend cap counts.
  if p_via = 'list' then
    v_purse := public.hr_purse_move(p_buyer, v_gross, 0);
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (p_buyer, p_buyer_slot, 'trade', 'market_want_fill:' || p_wanted::text || ':1', v_p.base, null, v_gross, 0, 0, 0, 0, v_purse,
       jsonb_build_object('wanted', p_wanted, 'each', v_gross, 'qty', 1, 'escrow', 'released'));
  end if;
  v_purse := public.hr_purse_move(p_buyer, -v_gross, 0);
  if v_purse is null then raise exception 'hr_market_piece_fill: the buyer''s purse fell under the price under its lock'; end if;
  insert into public.player_ledger
    (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
  values
    (p_buyer, p_buyer_slot, 'trade',
     'market_buy:want:' || p_wanted::text || case when p_via = 'want' then ':' || p_listing::text else '' end || ':1',
     v_p.base, null, -v_gross, 0, 0, 0, 0, v_purse,
     jsonb_build_object('wanted', p_wanted, 'each', v_gross, 'qty', 1, 'deliver', 'piece', 'transfer', true, 'via', p_via, 'piece', v_was)
     || case when p_via = 'want' then jsonb_build_object('listing', p_listing) else '{}'::jsonb end);
  -- THE SELLER, paid now; its row names its hero and never the buying account.
  v_purse := public.hr_purse_move(p_seller, v_net, 0);
  insert into public.player_ledger
    (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
  values
    (p_seller, p_seller_slot, 'trade',
     case when p_via = 'want' then 'market_sold:' || p_listing::text || ':1' else 'market_sold:want:' || p_wanted::text || ':1' end,
     v_p.base, null, v_net, 0, 0, 0, 0, case when v_net <> 0 then v_purse end,
     jsonb_build_object('each', v_gross, 'qty', 1, 'cut', v_cut, 'transfer', true, 'via', p_via, 'wanted', true, 'piece', v_was)
     || case when p_via = 'want' then jsonb_build_object('listing', p_listing) else '{}'::jsonb end);
  -- THE ROWS: the seats end (1267), the listing or the order goes, the piece moves to the buyer's hero (free, unworn, off any hunt).
  delete from public.trait_piece_seats where user_id = p_seller and piece_id = p_piece;
  if p_via = 'want' then delete from public.market_piece_listings where id = p_listing; end if;
  if p_via = 'list' then delete from public.market_wanted where id = p_wanted; end if;
  update public.trait_pieces set escrow = null, user_id = p_buyer, found_slot = p_buyer_slot, session_id = null where id = p_piece;
  insert into public.market_piece_sales
    (listing_id, wanted_id, piece_id, seller_user_id, seller_slot, buyer_user_id, buyer_slot, base, piece_slot, rarity, item_level, top_rank,
     gold_gross, tax, gold_net, same_network)
  values
    (p_listing, p_wanted, p_piece, p_seller, p_seller_slot, p_buyer, p_buyer_slot, v_p.base, v_p.slot, v_p.rarity, v_p.item_level, v_top,
     v_gross, v_cut, v_net, public.hr_market_same_network(p_seller, p_buyer));
  return jsonb_build_object('ok', true, 'qty', 1, 'gross', v_gross, 'cut', v_cut, 'net', v_net, 'piece', v_was);
end $fn$;

-- ── §4 PLACE AN ITEM ORDER ───────────────────────────────────────────────────
create or replace function public.hr_market_want_place(p_user uuid, p_slot integer, p_intent_id uuid, p_item text, p_qty bigint, p_max_each bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_rate      constant int := 60;      -- the market's write bucket (hr_market_buy's), per account per minute
  c_max_fills constant int := 50;      -- listings one order may take on arrival
  v_uid  uuid;
  v_role text;
  v_slot int := coalesce(p_slot, 0);
  v_cfg  public.hr_market_config%rowtype;
  v_rule public.hr_market_items%rowtype;
  v_ver  bigint;
  v_wid  uuid := gen_random_uuid();    -- the order's id, named by its fills' receipts even when nothing rests
  v_day  date := (now() at time zone 'UTC')::date;
  v_day0 timestamptz := public.hr_utc_day_start(now());
  v_l    record;
  v_plan jsonb := '[]'::jsonb; v_e jsonb; v_u uuid;
  v_left bigint; v_q bigint; v_n int := 0;
  v_spend numeric; v_recv jsonb := '{}'::jsonb; v_r numeric;
  v_ph   boolean := false;
  v_row  public.market_listings%rowtype;
  v_gross bigint; v_cut bigint; v_net bigint; v_purse bigint; v_spent bigint; v_got bigint;
  v_bq bigint := 0; v_bg bigint := 0; v_bf int := 0;
  v_rest bigint; v_held bigint; v_fee bigint; v_open int; v_today int; v_exp timestamptz;
  v_wanted jsonb; v_bought jsonb;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  -- MARKET-WANTED (1390-market-wanted.sql): an item order. (0) THE IDENTITY SEAM (hr_market_buy's).
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_want', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then
    return jsonb_build_object('ok', false, 'error', 'not_tradeable', 'detail', jsonb_build_object('item_id', p_item, 'why', 'unknown_item')); end if;
  if p_qty is null or p_qty <= 0 then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
  if p_max_each is null or p_max_each <= 0 or p_max_each > 1000000000 then return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;

  -- (1) THE REPLAY PRE-CHECK, unlocked, FIRST (1123's press-key-first): a decided press answers its decision before anything can refuse it.
  v_intent := 'market_want:' || p_item || ':' || p_qty::text || ':' || p_max_each::text;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  -- (2) THE CATALOGUE AND THE BOUNDS, from the server: an order is priced inside the item's band, as a listing is.
  select * into v_cfg from public.hr_market_config;
  if p_qty > v_cfg.max_qty then
    return jsonb_build_object('ok', false, 'error', 'bad_qty', 'detail', jsonb_build_object('max', v_cfg.max_qty)); end if;
  select * into v_rule from public.hr_market_items where item_id = p_item;
  if v_rule.item_id is null or not v_rule.listable then
    return jsonb_build_object('ok', false, 'error', 'not_tradeable',
             'detail', jsonb_build_object('item_id', p_item, 'why', coalesce(v_rule.why, 'unknown_item')));
  end if;
  if p_max_each < v_rule.floor_each then
    return jsonb_build_object('ok', false, 'error', 'price_below_shop', 'detail', jsonb_build_object('floor', v_rule.floor_each)); end if;
  if p_max_each > v_rule.ceiling_each then
    return jsonb_build_object('ok', false, 'error', 'price_above_cap', 'detail', jsonb_build_object('ceiling', v_rule.ceiling_each)); end if;
  if p_qty::numeric * p_max_each::numeric > v_cfg.max_gross::numeric then
    return jsonb_build_object('ok', false, 'error', 'order_too_large', 'detail', jsonb_build_object('max_gross', v_cfg.max_gross)); end if;

  -- (3) THE GATES: the switch, closed mode, the bucket. No settle: an order touches Storage and the purse, never the bag.
  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_want', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- (4) THE LOCKS, the header's order: the acting hero, then the account's Storage lock (the units land there; the order count is read
  --     under it).
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (5) THE CLAIM, under the locks.
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_intent_id, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;

  -- ══ THE PROTECTED BLOCK ═══════════════════════════════════════════════
  begin
    -- (a) THE ACCOUNT'S OWN DOORS: eligible (the market's level door) and not walled.
    if not public.hr_market_eligible(v_uid) then
      perform public.hr_reject('market_locked', jsonb_build_object('min_level', v_cfg.min_level, 'min_skill_level', v_cfg.min_skill_level));
    end if;
    if public.hr_gm_walled(v_uid) then perform public.hr_reject('gm_walled'); end if;
    -- (b) THE ROOM THE UNITS NEED: the kind must fit Storage now (a fill later skips the order if it no longer does).
    if not public.hr_storage_room_fits(v_uid, p_item) then
      perform public.hr_reject('storage_full', jsonb_build_object('cap', public.hr_storage_room_cap(v_uid)));
    end if;
    -- (c) PHASE (4): THE LISTINGS IT MEETS, locked in the book's order (the cheapest ask, then the oldest): open-book only (never a
    --     reserved listing), other accounts only, unexpired. A walled seller is passed over; the day's caps (unlocked here, re-read
    --     under the purses) size each take.
    v_left := p_qty;
    v_spend := v_cfg.max_spend_per_day - (select coalesce(sum(-l.gold), 0) from public.player_ledger l
                 where l.user_id = v_uid and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_buy:%');
    for v_l in
      select l.id, l.user_id, l.slot, l.qty, l.ask_each from public.market_listings l
       where l.item_id = p_item and l.reserved_for is null and l.user_id <> v_uid and l.expires_at > now() and l.ask_each <= p_max_each
       order by l.ask_each, l.posted_at, l.id
         for update
    loop
      exit when v_left <= 0 or v_n >= c_max_fills or v_spend < v_l.ask_each;
      continue when public.hr_gm_walled(v_l.user_id);
      if not v_recv ? v_l.user_id::text then
        v_recv := v_recv || jsonb_build_object(v_l.user_id::text, v_cfg.max_proceeds_per_day - (select coalesce(sum(x.gold), 0)
                    from public.player_ledger x where x.user_id = v_l.user_id and x.gold <> 0 and x.at >= v_day0
                     and x.kind = 'trade' and x.intent like 'market\_sold:%'));
      end if;
      v_r := (v_recv ->> v_l.user_id::text)::numeric;
      v_q := least(v_left, v_l.qty, floor(v_spend / v_l.ask_each)::bigint);
      if v_cfg.house_tax_bp < 10000 then
        v_q := least(v_q, greatest(0, floor(v_r * 10000 / (v_l.ask_each::numeric * (10000 - v_cfg.house_tax_bp))))::bigint);
      end if;
      continue when v_q <= 0;
      v_plan := v_plan || jsonb_build_array(jsonb_build_object('id', v_l.id, 'user', v_l.user_id, 'q', v_q));
      v_spend := v_spend - v_q::numeric * v_l.ask_each;
      v_recv := v_recv || jsonb_build_object(v_l.user_id::text,
                  v_r - (v_q::numeric * v_l.ask_each - ceil(v_q::numeric * v_l.ask_each * v_cfg.house_tax_bp / 10000)));
      v_left := v_left - v_q;
      v_n := v_n + 1;
    end loop;
    if jsonb_array_length(v_plan) > 0 then
      -- (d) PHASE (5): the day's price row for the item (locked, or this press's placeholder).
      perform 1 from public.market_item_daily d where d.item_id = p_item and d.day = v_day for update;
      if not found then
        insert into public.market_item_daily (item_id, day, trades, qty, gross, low_each, high_each)
          values (p_item, v_day, 1, 1, 1, 1, 1) on conflict (item_id, day) do nothing;
        if found then v_ph := true;
        else perform 1 from public.market_item_daily d where d.item_id = p_item and d.day = v_day for update; end if;
      end if;
      -- (e) PHASE (6): the purses, LAST, ascending.
      for v_u in select s.u from (select v_uid as u union select (e ->> 'user')::uuid from jsonb_array_elements(v_plan) e) s order by s.u loop
        perform public.hr_purse_lock(v_u);
      end loop;
      select coalesce(sum(-l.gold), 0) into v_spent from public.player_ledger l
       where l.user_id = v_uid and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_buy:%';
      -- (f) THE FILLS, at each listing's ask (the resting price), in the book's order. A fill whose seller's day is full is skipped;
      --     one that would cross the buyer's day ends the fills (the rest rests).
      for v_e in select e from jsonb_array_elements(v_plan) with ordinality as x(e, n) order by x.n loop
        select * into v_row from public.market_listings where id = (v_e ->> 'id')::uuid;   -- locked in (c)
        v_q := (v_e ->> 'q')::bigint;
        continue when v_row.id is null or v_row.qty < v_q;
        v_gross := v_q * v_row.ask_each;
        v_cut   := ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint;
        v_net   := v_gross - v_cut;
        exit when v_spent + v_gross > v_cfg.max_spend_per_day;
        select coalesce(sum(x.gold), 0) into v_got from public.player_ledger x
         where x.user_id = v_row.user_id and x.gold <> 0 and x.at >= v_day0 and x.kind = 'trade' and x.intent like 'market\_sold:%';
        continue when v_got + v_net > v_cfg.max_proceeds_per_day;
        -- the listing's units, consumed under its row lock
        if v_row.qty = v_q then delete from public.market_listings where id = v_row.id;
        else update public.market_listings set qty = qty - v_q where id = v_row.id; end if;
        insert into public.account_bank as b (user_id, item_id, qty, updated_at)
          values (v_uid, p_item, v_q, now())
          on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
        if v_ph then delete from public.market_item_daily where item_id = p_item and day = v_day; v_ph := false; end if;
        insert into public.market_item_daily as d (item_id, day, trades, qty, gross, low_each, high_each)
          values (p_item, v_day, 1, v_q, v_gross, v_row.ask_each, v_row.ask_each)
          on conflict (item_id, day) do update
            set trades = d.trades + 1, qty = d.qty + excluded.qty, gross = d.gross + excluded.gross,
                low_each = least(d.low_each, excluded.low_each), high_each = greatest(d.high_each, excluded.high_each);
        v_purse := public.hr_purse_move(v_uid, -v_gross, 0);
        if v_purse is null then
          perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_gross));
        end if;
        insert into public.player_ledger
          (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
        values
          (v_uid, v_slot, 'trade', 'market_buy:want:' || v_wid::text || ':' || v_row.id::text || ':' || v_q::text, p_item, v_q, -v_gross,
           0, 0, 0, 0, v_purse,
           jsonb_build_object('listing', v_row.id, 'wanted', v_wid, 'each', v_row.ask_each, 'qty', v_q, 'deliver', 'storage', 'transfer', true));
        v_spent := v_spent + v_gross;
        v_purse := public.hr_purse_move(v_row.user_id, v_net, 0);
        insert into public.player_ledger
          (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
        values
          (v_row.user_id, v_row.slot, 'trade', 'market_sold:' || v_row.id::text || ':' || v_q::text, p_item, null, v_net, 0, 0, 0, 0,
           case when v_net <> 0 then v_purse end,
           jsonb_build_object('listing', v_row.id, 'each', v_row.ask_each, 'qty', v_q, 'cut', v_cut, 'transfer', true, 'wanted', true));
        insert into public.market_sales
          (listing_id, wanted_id, seller_user_id, seller_slot, buyer_user_id, buyer_slot, item_id, qty, gold_gross, tax, gold_net, reserved)
        values
          (v_row.id, v_wid, v_row.user_id, v_row.slot, v_uid, v_slot, p_item, v_q, v_gross, v_cut, v_net, false);
        v_bq := v_bq + v_q; v_bg := v_bg + v_gross; v_bf := v_bf + 1;
      end loop;
      if v_ph then delete from public.market_item_daily where item_id = p_item and day = v_day; v_ph := false; end if;
    end if;
    -- (g) THE REST RESTS: held = rest x max_each and the fee (list_fee_bp of held, at least list_fee_min, burned) leave the purse; the
    --     open-order and the day's posting caps apply only to a resting order (a fill that leaves nothing needs neither).
    v_rest := p_qty - v_bq;
    if v_rest > 0 then
      select count(*) into v_open from (select 1 from public.market_wanted where user_id = v_uid limit v_cfg.max_wanted) s;
      if v_open >= v_cfg.max_wanted then perform public.hr_reject('too_many_wanted', jsonb_build_object('limit', v_cfg.max_wanted)); end if;
      select count(*) into v_today from public.player_ledger
       where user_id = v_uid and gold <> 0 and at >= v_day0 and kind = 'trade' and (intent like 'market\_list:%' or intent like 'market\_want:%');
      if v_today >= v_cfg.max_lists_per_day then
        perform public.hr_reject('list_daily_cap', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day));
      end if;
      v_held := v_rest * p_max_each;
      v_fee := greatest(v_cfg.list_fee_min, ceil(v_held::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);
      insert into public.market_wanted (id, user_id, slot, kind, item_id, crit, qty_wanted, qty_left, max_each, held, fee, expires_at)
      values (v_wid, v_uid, v_slot, 'item', p_item, null, p_qty, v_rest, p_max_each, v_held, v_fee,
              now() + make_interval(hours => v_cfg.listing_ttl_h))
      returning expires_at into v_exp;
      v_purse := public.hr_purse_move(v_uid, -(v_held + v_fee), 0);
      if v_purse is null then
        perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_held + v_fee));
      end if;
      insert into public.player_ledger
        (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
      values
        (v_uid, v_slot, 'trade', v_intent, p_item, null, -(v_held + v_fee), 0, 0, 0, 0, v_purse,
         jsonb_build_object('wanted', v_wid, 'qty', v_rest, 'max_each', p_max_each, 'held', v_held, 'fee', v_fee, 'escrow', true));
    end if;
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    v_wanted := jsonb_build_object('id', case when v_rest > 0 then v_wid end, 'kind', 'item', 'item_id', p_item, 'crit', null,
                  'qty_wanted', p_qty, 'qty_left', v_rest, 'max_each', p_max_each,
                  'held', coalesce(v_held, 0), 'fee', coalesce(v_fee, 0), 'expires_at', v_exp);
    v_bought := case when v_bq > 0 then jsonb_build_object('qty', v_bq, 'gross', v_bg, 'fills', v_bf) end;
    v_out := public.hr_state_of(v_uid, v_slot) || jsonb_build_object('wanted', v_wanted)
             || case when v_bought is null then '{}'::jsonb else jsonb_build_object('bought_now', v_bought) end;
  exception
    when sqlstate 'HR000' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_out := jsonb_build_object('ok', false, 'error', v_msg) || coalesce(nullif(v_det, '')::jsonb, '{}'::jsonb);
    when invalid_text_representation or numeric_value_out_of_range
      or check_violation or not_null_violation or foreign_key_violation
      or unique_violation or datatype_mismatch then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_msg = message_text;
      v_out := jsonb_build_object('ok', false, 'error', 'bad_market_write', 'sqlstate', v_sqlstate, 'detail', v_msg);
  end;

  -- (6) RECORD THE DECISION. No hero version is read, so no answer releases its key: every decision is final.
  update public.player_intents
     set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                       then jsonb_build_object('ok', true, 'wanted', v_out->'wanted')
                            || case when v_out ? 'bought_now' then jsonb_build_object('bought_now', v_out->'bought_now') else '{}'::jsonb end
                       else v_out end
   where user_id = v_uid and intent_id = p_intent_id;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $fn$;

-- ── §5 PLACE A PIECE ORDER ───────────────────────────────────────────────────
create or replace function public.hr_market_want_piece_place(p_user uuid, p_slot integer, p_intent_id uuid, p_piece_slot text,
                                                             p_traits text[], p_min_rank integer, p_rarity text, p_max bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_rate constant int := 60;
  c_look constant int := 20;           -- listings one piece order looks at on arrival
  v_uid  uuid;
  v_role text;
  v_slot int := coalesce(p_slot, 0);
  v_cfg  public.hr_market_config%rowtype;
  v_ranks int;
  v_traits text[];
  v_rank int := coalesce(p_min_rank, 1);
  v_crit jsonb;
  v_floor bigint; v_ceil bigint; v_pf bigint; v_pc bigint;
  v_ver  bigint;
  v_wid  uuid := gen_random_uuid();
  v_day0 timestamptz := public.hr_utc_day_start(now());
  v_l    record;
  v_p    public.trait_pieces%rowtype;
  v_spend numeric; v_r numeric;
  v_fill jsonb; v_bought jsonb;
  v_held bigint; v_fee bigint; v_open int; v_today int; v_exp timestamptz; v_purse bigint;
  v_wanted jsonb;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  -- MARKET-WANTED (1390-market-wanted.sql): a piece order. (0) THE IDENTITY SEAM.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_want', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_piece_slot is null or p_piece_slot !~ '^[a-z0-9_]{1,32}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'slot')); end if;
  if p_rarity is null or p_rarity not in ('rare', 'very_rare') then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'rarity')); end if;
  if coalesce(cardinality(p_traits), 0) > 3
     or exists (select 1 from unnest(coalesce(p_traits, '{}'::text[])) t where t is null or t !~ '^[a-z0-9_]{1,64}$')
     or (select count(distinct t) from unnest(coalesce(p_traits, '{}'::text[])) t) <> coalesce(cardinality(p_traits), 0) then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'traits')); end if;
  if v_rank < 1 or v_rank > 10 then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'min_rank')); end if;
  if p_max is null or p_max <= 0 or p_max > 1000000000 then return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;
  -- sorted byte-wise (collate "C"), the order the edge's key sorts them in (JavaScript's default sort on these ASCII ids)
  v_traits := coalesce((select array_agg(t order by t collate "C") from unnest(p_traits) t), '{}'::text[]);
  v_crit := jsonb_build_object('slot', p_piece_slot, 'rarity', p_rarity, 'min_rank', v_rank, 'traits', to_jsonb(v_traits));

  -- (1) THE REPLAY PRE-CHECK, unlocked, FIRST. The key names the order whole, its Traits sorted.
  v_intent := 'market_want:piece:' || p_piece_slot || ':' || p_rarity || ':' || v_rank::text || ':'
              || coalesce(nullif(array_to_string(v_traits, '+'), ''), '-') || ':' || p_max::text;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  -- (2) THE CATALOGUE: a slot the pieces drop in, Traits of that slot, a rank the pieces reach; the band from the store's bid for this
  --     rarity and rank at item Level 1 (the least any such piece is worth) to the day's caps (no piece band reaches higher).
  select * into v_cfg from public.hr_market_config;
  if not exists (select 1 from public.hr_piece_traits t where t.slot = p_piece_slot) then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'slot')); end if;
  if exists (select 1 from unnest(v_traits) a where not exists (select 1 from public.hr_piece_traits t where t.trait_id = a and t.slot = p_piece_slot)) then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'traits')); end if;
  select r.ranks into v_ranks from public.hr_piece_rules r where r.id;
  if v_rank > coalesce(v_ranks, 1) then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'min_rank')); end if;
  v_floor := public.hr_piece_store_bid(p_rarity, 1, v_rank);
  if v_floor is null then return jsonb_build_object('ok', false, 'error', 'not_tradeable', 'detail', jsonb_build_object('why', 'no_price')); end if;
  v_ceil := least(1000000000, v_cfg.max_spend_per_day, v_cfg.max_proceeds_per_day, v_cfg.max_gross);
  if p_max < v_floor then return jsonb_build_object('ok', false, 'error', 'price_below_shop', 'detail', jsonb_build_object('floor', v_floor)); end if;
  if p_max > v_ceil then return jsonb_build_object('ok', false, 'error', 'price_above_cap', 'detail', jsonb_build_object('ceiling', v_ceil)); end if;

  -- (3) THE GATES: the switch, closed mode, the pieces' switch, the bucket.
  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_want', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- (4) THE LOCKS: the acting hero (the piece's finder, the twin probe), then the account's Storage lock (the order count).
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (5) THE CLAIM, under the locks.
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_intent_id, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;

  -- ══ THE PROTECTED BLOCK ═══════════════════════════════════════════════
  begin
    if not public.hr_market_eligible(v_uid) then
      perform public.hr_reject('market_locked', jsonb_build_object('min_level', v_cfg.min_level, 'min_skill_level', v_cfg.min_skill_level));
    end if;
    if public.hr_gm_walled(v_uid) then perform public.hr_reject('gm_walled'); end if;
    -- (a) THE LISTING IT MEETS: the cheapest open piece listing of another account that meets it (then the oldest), locked, then its
    --     piece; a piece no longer held for its listing, no longer priced, of a walled seller, or a twin of a piece this hero holds is
    --     passed over; the day's caps read unlocked here pass over what cannot fill, and the fill re-reads them under the purses.
    v_spend := v_cfg.max_spend_per_day - (select coalesce(sum(-l.gold), 0) from public.player_ledger l
                 where l.user_id = v_uid and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_buy:%');
    for v_l in
      select l.id, l.user_id, l.slot, l.ask, l.piece_id from public.market_piece_listings l
       where l.piece_slot = p_piece_slot and l.rarity in ('rare', 'very_rare') and l.user_id <> v_uid and l.expires_at > now()
         and l.ask <= p_max
       order by l.ask, l.posted_at, l.id
       limit c_look
         for update
    loop
      exit when v_spend < v_l.ask;
      select * into v_p from public.trait_pieces where id = v_l.piece_id for update;
      continue when v_p.id is null or v_p.user_id <> v_l.user_id or v_p.escrow is distinct from 'market' or v_p.worn_slot is not null;
      continue when not public.hr_market_piece_meets(v_crit, v_p.slot, v_p.rarity, v_p.traits);
      select b.floor_ask, b.ceiling_ask into v_pf, v_pc from public.hr_market_piece_band(v_p.rarity, v_p.item_level, v_p.traits) b;
      continue when v_pf is null or v_l.ask > v_pc;
      continue when public.hr_gm_walled(v_l.user_id);
      continue when exists (select 1 from public.trait_pieces q
                             where q.instance_id = v_p.instance_id and q.user_id = v_uid and q.found_slot = v_slot
                               and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit);
      v_r := v_cfg.max_proceeds_per_day - (select coalesce(sum(x.gold), 0) from public.player_ledger x
               where x.user_id = v_l.user_id and x.gold <> 0 and x.at >= v_day0 and x.kind = 'trade' and x.intent like 'market\_sold:%');
      continue when v_r < v_l.ask - ceil(v_l.ask::numeric * v_cfg.house_tax_bp / 10000);
      -- the first that passes is the one: the fill takes the purses, so no other listing is locked after it
      v_fill := public.hr_market_piece_fill(v_l.user_id, v_l.slot, v_uid, v_slot, v_p.id, v_l.ask, v_l.id, v_wid, 'want');
      exit;
    end loop;
    if coalesce(v_fill->>'ok', 'false') = 'true' then
      v_bought := jsonb_build_object('qty', 1, 'gross', (v_fill->>'gross')::bigint, 'fills', 1, 'piece', v_fill->'piece');
    else
      -- (b) IT RESTS: held = max and the fee leave the purse; the open-order and posting caps apply.
      select count(*) into v_open from (select 1 from public.market_wanted where user_id = v_uid limit v_cfg.max_wanted) s;
      if v_open >= v_cfg.max_wanted then perform public.hr_reject('too_many_wanted', jsonb_build_object('limit', v_cfg.max_wanted)); end if;
      select count(*) into v_today from public.player_ledger
       where user_id = v_uid and gold <> 0 and at >= v_day0 and kind = 'trade' and (intent like 'market\_list:%' or intent like 'market\_want:%');
      if v_today >= v_cfg.max_lists_per_day then
        perform public.hr_reject('list_daily_cap', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day));
      end if;
      v_held := p_max;
      v_fee := greatest(v_cfg.list_fee_min, ceil(v_held::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);
      insert into public.market_wanted (id, user_id, slot, kind, item_id, crit, qty_wanted, qty_left, max_each, held, fee, expires_at)
      values (v_wid, v_uid, v_slot, 'piece', null, v_crit, 1, 1, p_max, v_held, v_fee, now() + make_interval(hours => v_cfg.listing_ttl_h))
      returning expires_at into v_exp;
      v_purse := public.hr_purse_move(v_uid, -(v_held + v_fee), 0);
      if v_purse is null then
        perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_held + v_fee));
      end if;
      insert into public.player_ledger
        (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
      values
        (v_uid, v_slot, 'trade', v_intent, null, null, -(v_held + v_fee), 0, 0, 0, 0, v_purse,
         jsonb_build_object('wanted', v_wid, 'qty', 1, 'crit', v_crit, 'max_each', p_max, 'held', v_held, 'fee', v_fee, 'escrow', true));
    end if;
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    v_wanted := jsonb_build_object('id', case when v_bought is null then v_wid end, 'kind', 'piece', 'item_id', null, 'crit', v_crit,
                  'qty_wanted', 1, 'qty_left', case when v_bought is null then 1 else 0 end, 'max_each', p_max,
                  'held', coalesce(v_held, 0), 'fee', coalesce(v_fee, 0), 'expires_at', v_exp);
    v_out := public.hr_state_of(v_uid, v_slot) || jsonb_build_object('wanted', v_wanted)
             || case when v_bought is null then '{}'::jsonb else jsonb_build_object('bought_now', v_bought) end;
  exception
    when sqlstate 'HR000' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_out := jsonb_build_object('ok', false, 'error', v_msg) || coalesce(nullif(v_det, '')::jsonb, '{}'::jsonb);
    when invalid_text_representation or numeric_value_out_of_range
      or check_violation or not_null_violation or foreign_key_violation
      or unique_violation or datatype_mismatch then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_msg = message_text;
      v_out := jsonb_build_object('ok', false, 'error', 'bad_market_write', 'sqlstate', v_sqlstate, 'detail', v_msg);
  end;

  update public.player_intents
     set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                       then jsonb_build_object('ok', true, 'wanted', v_out->'wanted')
                            || case when v_out ? 'bought_now' then jsonb_build_object('bought_now', v_out->'bought_now') else '{}'::jsonb end
                       else v_out end
   where user_id = v_uid and intent_id = p_intent_id;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $fn$;

-- ── §6 CANCEL AN ORDER ───────────────────────────────────────────────────────
create or replace function public.hr_market_want_cancel(p_user uuid, p_slot integer, p_intent_id uuid, p_wanted uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_rate constant int := 60;
  v_uid  uuid;
  v_role text;
  v_slot int := coalesce(p_slot, 0);
  v_owner uuid;
  v_ver  bigint;
  v_w    public.market_wanted%rowtype;
  v_purse bigint;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  -- MARKET-WANTED (1390-market-wanted.sql): hr_market_cancel's shape. (0) THE IDENTITY SEAM.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_want_cancel', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_wanted is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  -- A cancel runs whatever the switch says: an owner can always take their gold back.
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_want_cancel', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- THE REPLAY PRE-CHECK precedes the routing read: a cancel deletes the order, so its retry is "replayed", never "gone".
  v_intent := 'market_want_cancel:' || p_wanted::text;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  -- THE ROUTING READ, unlocked (the owner is immutable).
  select w.user_id into v_owner from public.market_wanted w where w.id = p_wanted;
  if v_owner is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  if v_owner <> v_uid then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;

  -- THE LOCKS: the acting hero, then the account's Storage lock (every order of the account is placed under it).
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_intent_id, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;

  begin
    -- THE ARBITER: the delete is the read. A fill that took the last unit, the sweep or a racing cancel answers here with zero rows,
    -- and no gold comes back twice. Then the purse, LAST.
    delete from public.market_wanted where id = p_wanted and user_id = v_uid returning * into v_w;
    if not found then perform public.hr_reject('gone'); end if;
    v_purse := public.hr_purse_move(v_uid, v_w.held, 0);
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_w.item_id, null, v_w.held, 0, 0, 0, 0, v_purse,
       jsonb_build_object('wanted', v_w.id, 'kind', v_w.kind, 'crit', v_w.crit, 'qty', v_w.qty_left, 'max_each', v_w.max_each,
                          'refunded', v_w.held, 'reason', 'cancel', 'placed_by', v_w.slot, 'fee_kept', v_w.fee));
    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('cancelled', jsonb_build_object(
                  'wanted_id', v_w.id, 'kind', v_w.kind, 'item_id', v_w.item_id, 'crit', v_w.crit, 'qty_left', v_w.qty_left,
                  'refunded', v_w.held));
  exception
    when sqlstate 'HR000' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_out := jsonb_build_object('ok', false, 'error', v_msg) || coalesce(nullif(v_det, '')::jsonb, '{}'::jsonb);
    when invalid_text_representation or numeric_value_out_of_range
      or check_violation or not_null_violation or foreign_key_violation
      or unique_violation or datatype_mismatch then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_msg = message_text;
      v_out := jsonb_build_object('ok', false, 'error', 'bad_market_write', 'sqlstate', v_sqlstate, 'detail', v_msg);
  end;

  update public.player_intents
     set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                       then jsonb_build_object('ok', true, 'cancelled', v_out->'cancelled') else v_out end
   where user_id = v_uid and intent_id = p_intent_id;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $fn$;

-- ── §7 THE ARRIVING LISTING FILLS FIRST (RESTATED from the §0 pins: hr_market_place, 1271's image; hr_market_piece_list, 1271's) ──
-- hr_market_list (the stacks' identity seam) and hr_offer_send's reserved listing call hr_market_place unchanged: a reserved listing never
-- fills an order (v_may_fill is false for it). hr_market_list answers the stored decision, so sold_now reaches its caller with the envelope.
CREATE OR REPLACE FUNCTION public.hr_market_place(p_uid uuid, p_slot integer, p_version bigint, p_intent_id uuid, p_source text, p_item_id text, p_qty bigint, p_ask_each bigint, p_for uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_rate constant int := 60;     -- the market's own write bucket, per account per minute
  -- MARKET-RESERVED (1091): open listings reserved by one account for one other, a guard rail on offers, not a balance lever
  c_pair_max constant int := 10;
  v_uid  uuid := p_uid;
  v_slot int := coalesce(p_slot, 0);
  v_cfg  public.hr_market_config%rowtype;
  v_rule public.hr_market_items%rowtype;
  v_ver  bigint;
  v_have bigint;
  v_open int; v_today int; v_pair int;
  v_fee  bigint; v_purse bigint;
  v_id   uuid; v_exp timestamptz;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
  -- MARKET-WANTED (1390-market-wanted.sql): an open-book listing first fills the resting Wanted orders it meets, at each order's max_each
  -- (hr_market_wanted_take, then hr_market_wanted_settle); only the rest is listed and pays the fee. The refusals only a RESTING listing
  -- needs (the open and daily list caps, the Storage room its return keeps) wait until the fills say something rests.
  c_max_fills constant int := 50;
  v_may_fill boolean := false;
  v_refuse jsonb;
  v_take jsonb;
  v_set  jsonb := jsonb_build_object('qty', 0, 'gross', 0, 'cut', 0, 'net', 0);
  v_rest bigint;
  v_sold jsonb;
begin
  -- (0) THE ACCOUNT IS THE CALLER'S, RESOLVED BY IT (hr_market_list's seam, hr_offer_send's auth.uid()).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  -- MARKET-RESERVED (1091): never for oneself (the table's check says it too, as a write error).
  if p_for is not null and p_for = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;

  -- (0b) THE REPLAY PRE-CHECK, unlocked, FIRST (PRESS-KEY-FIRST, 1123-market-key-first.sql): a decided press answers its decision
  --      before the catalogue, the switch, the settle and the bucket can refuse its resend. Only an already-decided key short-circuits.
  v_intent := 'market_list:' || p_source || ':' || p_item_id || ':' || p_qty::text || ':' || p_ask_each::text
    -- MARKET-RESERVED (1091): the account a reserved listing is for is part of what the key decided
    || case when p_for is null then '' else ':for:' || p_for::text end;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    -- the stored decision, as it was answered (its caller adds the envelope to an ok one)
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  -- (1) SHAPE, CATALOGUE AND PRICE, BEFORE ANY LOCK: facts about the request.
  select * into v_cfg from public.hr_market_config;
  if p_source is null or p_source not in ('bag', 'storage') then
    return jsonb_build_object('ok', false, 'error', 'bad_source'); end if;
  if p_qty is null or p_qty <= 0 or p_qty > v_cfg.max_qty then
    return jsonb_build_object('ok', false, 'error', 'bad_qty', 'detail', jsonb_build_object('max', v_cfg.max_qty)); end if;
  if p_ask_each is null or p_ask_each <= 0 or p_ask_each > 1000000000 then
    return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;
  select * into v_rule from public.hr_market_items where item_id = p_item_id;
  if v_rule.item_id is null or not v_rule.listable then
    return jsonb_build_object('ok', false, 'error', 'not_tradeable',
             'detail', jsonb_build_object('item_id', p_item_id, 'why', coalesce(v_rule.why, 'unknown_item')));
  end if;
  if p_ask_each < v_rule.floor_each then
    return jsonb_build_object('ok', false, 'error', 'price_below_shop', 'detail', jsonb_build_object('floor', v_rule.floor_each)); end if;
  if p_ask_each > v_rule.ceiling_each then
    return jsonb_build_object('ok', false, 'error', 'price_above_cap', 'detail', jsonb_build_object('ceiling', v_rule.ceiling_each)); end if;
  if p_qty::numeric * p_ask_each::numeric > v_cfg.max_gross::numeric then
    return jsonb_build_object('ok', false, 'error', 'listing_too_large', 'detail', jsonb_build_object('max_gross', v_cfg.max_gross)); end if;
  -- THE LISTING FEE, burned: 1% of the whole ask, rounded UP, never under the minimum.
  v_fee := greatest(v_cfg.list_fee_min, ceil(p_qty::numeric * p_ask_each::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);

  -- (2) THE GATES: the switch, closed mode, settle-first (the BAG verb only), the bucket.
  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if p_source = 'bag' then
    declare v_settle jsonb := public.hr_settle_first_of(v_uid, v_slot);
    begin
      if v_settle is not null then return v_settle; end if;
    end;
  end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_list', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- (4) THE LOCKS, in the file's order: the hero, then the account's Storage lock.
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (5) THE CLAIM, under the locks.
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    -- the stored decision, as it was answered (its caller adds the envelope to an ok one)
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_intent_id, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;
  -- MARKET-WANTED (1390-market-wanted.sql): may this listing fill a resting order? An unlocked probe that decides only WHEN a resting
  -- listing's refusals are raised (now, or once the fills say something rests); what fills is decided under the locks.
  v_may_fill := p_for is null and exists (select 1 from public.market_wanted w
                  where w.kind = 'item' and w.item_id = p_item_id and w.user_id <> v_uid and w.expires_at > now()
                    and w.max_each >= p_ask_each and w.max_each <= v_rule.ceiling_each);

  -- ══ THE PROTECTED BLOCK ═══════════════════════════════════════════════
  begin
    -- (a) THE VERSION, on the bag verb: a delta computed against an older bag is refused.
    if p_source = 'bag' and (p_version is null or p_version <> v_ver) then
      perform public.hr_reject('version_conflict', jsonb_build_object('version', v_ver));
    end if;
    -- (b) THE PER-ACCOUNT CAPS, read under the Storage lock (every list of this account
    --     inserts under it), so four heroes listing at once see one count.
    --     MARKET-PIECES (1271-market-pieces.sql): open listings are ONE count across the stacks and the pieces (both lists take this lock).
    select count(*) into v_open from (
      select 1 from public.market_listings where user_id = v_uid
      union all
      select 1 from public.market_piece_listings where user_id = v_uid
      limit v_cfg.max_listings) s;
    if v_open >= v_cfg.max_listings then
      if v_may_fill then v_refuse := coalesce(v_refuse, jsonb_build_object('error', 'too_many_listings', 'detail', jsonb_build_object('limit', v_cfg.max_listings)));
      else perform public.hr_reject('too_many_listings', jsonb_build_object('limit', v_cfg.max_listings)); end if;
    end if;
    select count(*) into v_today from public.player_ledger
     where user_id = v_uid and gold <> 0 and at >= public.hr_utc_day_start(now())
       and kind = 'trade' and (intent like 'market\_list:%' or intent like 'market\_want:%');   -- MARKET-WANTED: one count of posts
    if v_today >= v_cfg.max_lists_per_day then
      if v_may_fill then v_refuse := coalesce(v_refuse, jsonb_build_object('error', 'list_daily_cap', 'detail', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day)));
      else perform public.hr_reject('list_daily_cap', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day)); end if;
    end if;
    -- MARKET-RESERVED (1091): offers from this account to that one, read under the same lock as the caps above.
    if p_for is not null then
      select count(*) into v_pair from (
        select 1 from public.market_listings where user_id = v_uid and reserved_for = p_for limit c_pair_max) s;
      if v_pair >= c_pair_max then
        perform public.hr_reject('too_many_offers', jsonb_build_object('limit', c_pair_max));
      end if;
    end if;
    -- (c) THE HERO'S LOCK ON THE ITEM (the bag's "Locked" rule): never listed.
    if exists (select 1 from public.player_item_rules
                where user_id = v_uid and slot = v_slot and item_id = p_item_id and locked) then
      perform public.hr_reject('item_locked', jsonb_build_object('item_id', p_item_id));
    end if;
    -- (d) THE ROOM ITS RETURN NEEDS: a listing keeps its kind free in Storage.
    if not public.hr_storage_room_fits(v_uid, p_item_id) then
      if v_may_fill then v_refuse := coalesce(v_refuse, jsonb_build_object('error', 'storage_no_room',
        'detail', jsonb_build_object('cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid))));
      else perform public.hr_reject('storage_no_room',
        jsonb_build_object('cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid))); end if;
    end if;
    -- (e) THE ESCROW: the debit IS the possession check, under the source's lock.
    if p_source = 'bag' then
      select qty into v_have from public.player_inventory
       where user_id = v_uid and slot = v_slot and item_id = p_item_id for update;
      v_have := coalesce(v_have, 0);
      if v_have < p_qty then
        perform public.hr_reject('insufficient_item', jsonb_build_object('item_id', p_item_id, 'have', v_have, 'need', p_qty));
      end if;
      if v_have = p_qty then
        delete from public.player_inventory where user_id = v_uid and slot = v_slot and item_id = p_item_id;
      else
        update public.player_inventory set qty = v_have - p_qty
         where user_id = v_uid and slot = v_slot and item_id = p_item_id;
      end if;
    else
      select qty into v_have from public.account_bank
       where user_id = v_uid and item_id = p_item_id for update;
      v_have := coalesce(v_have, 0);
      if v_have < p_qty then
        perform public.hr_reject('insufficient_item', jsonb_build_object('item_id', p_item_id, 'have', v_have, 'need', p_qty));
      end if;
      if v_have = p_qty then
        delete from public.account_bank where user_id = v_uid and item_id = p_item_id;
      else
        update public.account_bank set qty = v_have - p_qty, updated_at = now()
         where user_id = v_uid and item_id = p_item_id;
      end if;
    end if;
    -- MARKET-WANTED (1390-market-wanted.sql): (e2) THE FILLS. The seller's own doors first (when nothing rests no listing row is written to
    -- fire them), then the resting orders it meets, locked in the book's order, and their fills. v_id is minted now: the receipts name the
    -- listing that rests (or would have). A refusal held back above is raised only when something rests.
    v_id := gen_random_uuid();
    if v_may_fill then
      if not public.hr_market_eligible(v_uid) then
        perform public.hr_reject('market_locked', jsonb_build_object('min_level', v_cfg.min_level, 'min_skill_level', v_cfg.min_skill_level));
      end if;
      if public.hr_gm_walled(v_uid) then perform public.hr_reject('gm_walled'); end if;
      v_take := public.hr_market_wanted_take(v_uid, p_item_id, p_qty, p_ask_each, false, v_rule.ceiling_each, c_max_fills);
      v_set := public.hr_market_wanted_settle(v_uid, v_slot, v_take -> 'plan', v_id, 'list');
    end if;
    v_rest := p_qty - (v_set ->> 'qty')::bigint;
    if v_rest > 0 and v_refuse is not null then perform public.hr_reject(v_refuse ->> 'error', v_refuse -> 'detail'); end if;
    if v_rest < p_qty then
      v_sold := jsonb_build_object('qty', p_qty - v_rest, 'gross', (v_set ->> 'gross')::bigint, 'cut', (v_set ->> 'cut')::bigint,
                                   'net', (v_set ->> 'net')::bigint);
    end if;
    -- (f) THE LISTING: the account owns it, the hero is provenance, the clock is the server's.
    --     MARKET-RESERVED (1091): and, for a reserved listing, the one account that may buy it.
    --     MARKET-WANTED: only what rests, and its fee on what rests; a listing that sold whole writes no row and pays no fee.
    if v_rest > 0 then
    v_fee := greatest(v_cfg.list_fee_min, ceil(v_rest::numeric * p_ask_each::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);
    insert into public.market_listings (id, user_id, slot, source, item_id, qty, qty_listed, ask_each, fee, expires_at, reserved_for)
    values (v_id, v_uid, v_slot, p_source, p_item_id, v_rest, p_qty, p_ask_each, v_fee,
            now() + make_interval(hours => v_cfg.listing_ttl_h), p_for)
    returning id, expires_at into v_id, v_exp;
    else
      v_fee := 0;
    end if;
    -- (g) THE FEE, BURNED, from the account purse — the purse is the last lock taken.
    v_purse := public.hr_purse_move(v_uid, -v_fee, 0);
    if v_purse is null then
      perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_fee));
    end if;
    -- (h) THE VERSION AND THE JOURNAL: one row; qty is the units that went into escrow, gold
    --     the fee. It names no other account, now or later.
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, p_item_id, -p_qty, -v_fee, 0, 0, 0, 0, v_purse,
       jsonb_build_object('listing', v_id, 'source', p_source, 'ask_each', p_ask_each, 'fee', v_fee, 'escrow', true)
       -- MARKET-RESERVED (1091): that it was reserved, never for whom (no other account in a ledger row, threat model #1)
       || case when p_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end
       -- MARKET-WANTED: what sold on arrival and what rests
       || case when v_sold is null then '{}'::jsonb else jsonb_build_object('sold_now', v_sold, 'rest', v_rest) end);

    -- THE DECISION (its caller adds the envelope).
    v_out := jsonb_build_object('ok', true, 'listed', jsonb_build_object(
                  'listing_id', case when v_rest > 0 then v_id end, 'item_id', p_item_id, 'qty', v_rest, 'ask_each', p_ask_each,
                  'fee', v_fee, 'source', p_source, 'expires_at', v_exp)
                  || case when p_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end)
             || case when v_sold is null then '{}'::jsonb else jsonb_build_object('sold_now', v_sold) end;
  exception
    when sqlstate 'HR000' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_out := jsonb_build_object('ok', false, 'error', v_msg) || coalesce(nullif(v_det, '')::jsonb, '{}'::jsonb);
    when invalid_text_representation or numeric_value_out_of_range
      or check_violation or not_null_violation or foreign_key_violation
      or unique_violation or datatype_mismatch then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_msg = message_text;
      v_out := jsonb_build_object('ok', false, 'error', 'bad_market_write', 'sqlstate', v_sqlstate, 'detail', v_msg);
  end;

  -- (6) RECORD THE DECISION; RELEASE THE KEY ON A VERSION CONFLICT (b346).
  if v_claimed and coalesce(v_out->>'ok', 'false') <> 'true' and v_out->>'error' = 'version_conflict' then
    delete from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  else
    update public.player_intents
       set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                         then jsonb_build_object('ok', true, 'listed', v_out->'listed')
                              || case when v_out ? 'sold_now' then jsonb_build_object('sold_now', v_out->'sold_now') else '{}'::jsonb end
                         else v_out end
     where user_id = v_uid and intent_id = p_intent_id;
  end if;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_market_piece_list(p_user uuid, p_slot integer, p_intent_id uuid, p_piece uuid, p_ask bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_rate constant int := 60;     -- the market's own write bucket, per account per minute (the stacks' 'market' bucket)
  v_uid  uuid;
  v_role text;
  v_slot int := coalesce(p_slot, 0);
  v_cfg  public.hr_market_config%rowtype;
  v_p    public.trait_pieces%rowtype;
  v_ver  bigint;
  v_floor bigint; v_ceil bigint;
  v_open int; v_today int;
  v_fee  bigint; v_purse bigint;
  v_id   uuid; v_exp timestamptz;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
  -- MARKET-WANTED (1390-market-wanted.sql): a resting piece order this piece meets
  v_w record; v_fill jsonb; v_spend numeric; v_recv numeric; v_day0 timestamptz := public.hr_utc_day_start(now());
begin
  -- MARKET-PIECES (1271-market-pieces.sql): one free Rare, Very Rare or Signature of the account goes on the Weighhouse at its owner's
  -- ask, held on its own row; the stacks' fee, caps, gates and journal.
  -- (0) THE IDENTITY SEAM (hr_market_buy's): the engine names its verified subject; any other caller is auth.uid() and nobody else.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_list', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_piece is null then return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'piece')); end if;
  if p_ask is null or p_ask <= 0 or p_ask > 1000000000 then return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;

  -- (1) THE REPLAY PRE-CHECK, unlocked, FIRST (1123's press-key-first): a decided press answers its decision before the switch, closed
  --     mode and the bucket can refuse its resend. The key is a market list key whose source is 'piece'.
  v_intent := 'market_list:piece:' || p_piece::text || ':' || p_ask::text;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  -- (2) THE GATES: the switch, closed mode, the pieces' switch, the bucket. No settle: a piece is the account's, never an engine input
  --     while it is free (a worn piece is refused below).
  select * into v_cfg from public.hr_market_config;
  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_list', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- (3) THE LOCKS, the header's order: the acting hero, then the account's Storage lock (every list of the account, stacks and pieces,
  --     takes it, so the open and daily counts below are one count).
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (4) THE CLAIM, under the locks.
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_intent_id, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;

  -- ══ THE PROTECTED BLOCK ═══════════════════════════════════════════════
  begin
    -- (a) THE PIECE, under its row lock: the account's own, not worn, not held.
    select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
    if v_p.id is null then perform public.hr_reject('unknown_piece', jsonb_build_object('piece', p_piece)); end if;
    if v_p.worn_slot is not null then
      perform public.hr_reject('piece_worn', jsonb_build_object('worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot)));
    end if;
    if v_p.escrow is not null then perform public.hr_reject('piece_escrowed', jsonb_build_object('escrow', v_p.escrow)); end if;
    -- (b) THE BAND, from the server's catalogue, never the request: the store's price to the ceiling on the piece's book value.
    select b.floor_ask, b.ceiling_ask into v_floor, v_ceil from public.hr_market_piece_band(v_p.rarity, v_p.item_level, v_p.traits) b;
    if v_floor is null then perform public.hr_reject('not_tradeable', jsonb_build_object('why', 'no_price')); end if;
    if p_ask < v_floor then perform public.hr_reject('price_below_shop', jsonb_build_object('floor', v_floor)); end if;
    if p_ask > v_ceil then perform public.hr_reject('price_above_cap', jsonb_build_object('ceiling', v_ceil)); end if;
    if p_ask > v_cfg.max_gross then perform public.hr_reject('listing_too_large', jsonb_build_object('max_gross', v_cfg.max_gross)); end if;
    -- THE LISTING FEE, burned: the stacks' rule on a count of one (1% of the ask, rounded UP, never under the minimum).
    v_fee := greatest(v_cfg.list_fee_min, ceil(p_ask::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);
    -- MARKET-WANTED (1390-market-wanted.sql): (b2) A RESTING PIECE ORDER IT MEETS buys it now, at the order's max (no listing, no fee):
    --     the highest max, then the oldest, of another account, the max inside this piece's own band. An order whose buyer is not eligible,
    --     not admitted, walled or gone, or whose hero holds a piece of this kill, is passed over; the day's caps (read unlocked here, re-read
    --     by the fill under the purses) pass over what cannot fill. The first that passes is the one: the fill takes the purses.
    if public.hr_market_eligible(v_uid) and not public.hr_gm_walled(v_uid) then
      for v_w in
        select w.id, w.user_id, w.slot, w.max_each, w.crit from public.market_wanted w
         where w.kind = 'piece' and (w.crit ->> 'slot') = v_p.slot and w.user_id <> v_uid and w.expires_at > now()
           and w.max_each >= p_ask and w.max_each >= v_floor and w.max_each <= v_ceil
         order by w.max_each desc, w.posted_at, w.id
         limit 20
           for update
      loop
        continue when not public.hr_market_piece_meets(v_w.crit, v_p.slot, v_p.rarity, v_p.traits);
        continue when not public.hr_market_eligible(v_w.user_id) or not public.hr_admitted(v_w.user_id) or public.hr_gm_walled(v_w.user_id);
        continue when not exists (select 1 from public.player_state ps where ps.user_id = v_w.user_id and ps.slot = v_w.slot);
        continue when exists (select 1 from public.trait_pieces q where q.instance_id = v_p.instance_id and q.user_id = v_w.user_id
                                and q.found_slot = v_w.slot and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit);
        v_spend := v_cfg.max_spend_per_day - (select coalesce(sum(-l.gold), 0) from public.player_ledger l where l.user_id = v_w.user_id
                     and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_buy:%');
        continue when v_spend < v_w.max_each;
        v_recv := v_cfg.max_proceeds_per_day - (select coalesce(sum(l.gold), 0) from public.player_ledger l where l.user_id = v_uid
                    and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_sold:%');
        continue when v_recv < v_w.max_each - ceil(v_w.max_each::numeric * v_cfg.house_tax_bp / 10000);
        v_fill := public.hr_market_piece_fill(v_uid, v_slot, v_w.user_id, v_w.slot, v_p.id, v_w.max_each, null, v_w.id, 'list');
        exit;
      end loop;
    end if;
    if coalesce(v_fill ->> 'ok', 'false') = 'true' then
      -- SOLD ON ARRIVAL: one market_list:piece row with no gold (no listing, no fee: no listing for the day's count), the version, the answer.
      update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
      insert into public.player_ledger
        (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
      values
        (v_uid, v_slot, 'trade', v_intent, v_p.base, null, 0, 0, 0, 0, 0,
         jsonb_build_object('listing', null, 'source', 'piece', 'ask_each', p_ask, 'qty', 1, 'fee', 0, 'escrow', false,
           'sold_now', jsonb_build_object('qty', 1, 'gross', (v_fill ->> 'gross')::bigint, 'cut', (v_fill ->> 'cut')::bigint, 'net', (v_fill ->> 'net')::bigint),
           'piece', v_fill -> 'piece'));
      v_out := public.hr_state_of(v_uid, v_slot)
               || jsonb_build_object('listed', jsonb_build_object('listing_id', null, 'piece', v_p.id, 'ask', p_ask, 'fee', 0, 'expires_at', null),
                    'sold_now', jsonb_build_object('qty', 1, 'gross', (v_fill ->> 'gross')::bigint, 'cut', (v_fill ->> 'cut')::bigint,
                                                   'net', (v_fill ->> 'net')::bigint));
    else
    -- (c) THE ACCOUNT'S CAPS, read under its Storage lock: open listings (stacks and pieces, ONE count) and new listings today (the
    --     ledger's market_list rows, a piece's among them).
    select count(*) into v_open from (
      select 1 from public.market_listings where user_id = v_uid
      union all
      select 1 from public.market_piece_listings where user_id = v_uid
      limit v_cfg.max_listings) s;
    if v_open >= v_cfg.max_listings then
      perform public.hr_reject('too_many_listings', jsonb_build_object('limit', v_cfg.max_listings));
    end if;
    select count(*) into v_today from public.player_ledger
     where user_id = v_uid and gold <> 0 and at >= public.hr_utc_day_start(now())
       and kind = 'trade' and (intent like 'market\_list:%' or intent like 'market\_want:%');   -- MARKET-WANTED: one count of posts
    if v_today >= v_cfg.max_lists_per_day then
      perform public.hr_reject('list_daily_cap', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day));
    end if;
    -- (d) THE ESCROW: the row itself is held, never copied; the listing names it (its eligibility gate and the wall fire on the insert).
    update public.trait_pieces set escrow = 'market' where id = v_p.id;
    insert into public.market_piece_listings (piece_id, user_id, slot, piece_slot, rarity, ask, fee, expires_at)
    values (v_p.id, v_uid, v_slot, v_p.slot, v_p.rarity, p_ask, v_fee, now() + make_interval(hours => v_cfg.listing_ttl_h))
    returning id, expires_at into v_id, v_exp;
    -- (e) THE FEE, BURNED, from the account purse: the purse is the last lock taken.
    v_purse := public.hr_purse_move(v_uid, -v_fee, 0);
    if v_purse is null then
      perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_fee));
    end if;
    -- (f) THE VERSION AND THE JOURNAL: one row, a market listing whose source is 'piece'. No stack quantity (a piece is no stack unit);
    --     the piece as it was listed in meta. It names no other account.
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_p.base, null, -v_fee, 0, 0, 0, 0, v_purse,
       jsonb_build_object('listing', v_id, 'source', 'piece', 'ask_each', p_ask, 'qty', 1, 'fee', v_fee, 'escrow', true,
         'piece', jsonb_build_object('id', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                     'signature', v_p.signature, 'il', v_p.item_level, 'ground', v_p.hunt_id, 'depth', v_p.depth)));
    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('listed', jsonb_build_object(
                  'listing_id', v_id, 'piece', v_p.id, 'ask', p_ask, 'fee', v_fee, 'expires_at', v_exp));
    end if;   -- MARKET-WANTED: the listing path
  exception
    when sqlstate 'HR000' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_out := jsonb_build_object('ok', false, 'error', v_msg) || coalesce(nullif(v_det, '')::jsonb, '{}'::jsonb);
    when invalid_text_representation or numeric_value_out_of_range
      or check_violation or not_null_violation or foreign_key_violation
      or unique_violation or datatype_mismatch then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_msg = message_text;
      v_out := jsonb_build_object('ok', false, 'error', 'bad_market_write', 'sqlstate', v_sqlstate, 'detail', v_msg);
  end;

  -- (5) RECORD THE DECISION. No hero version is read, so no answer releases its key: every decision is final.
  update public.player_intents
     set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                       then jsonb_build_object('ok', true, 'listed', v_out->'listed')
                            || case when v_out ? 'sold_now' then jsonb_build_object('sold_now', v_out->'sold_now') else '{}'::jsonb end
                       else v_out end
   where user_id = v_uid and intent_id = p_intent_id;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $function$;

-- ── §8 DISPATCH SELLS TO PLAYERS FIRST, THE SWEEP REFUNDS, THE READS SHOW THE ORDERS, A LEAVING ACCOUNT ENDS ITS ORDERS (RESTATED) ──
-- hr_loot_dispatch (1288's image), hr_market_expire (1271's), hr_market_mine (1271's), hr_market_item (1092's), hr_account_quiet (1322's).
CREATE OR REPLACE FUNCTION public.hr_loot_dispatch(p_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- 2027-01-23-loot-dispatch.sql (Tyler 2026-10-25): run the hero's loot plans on its bag, in
-- town. Every planned stack whole: deposit -> the account's Storage while it has room (a kind
-- already there always fits; new kinds in item order), sell -> the vendor's bid through ONE
-- hr_apply. Locked stacks and start-kit items are never moved. The client names nothing.
-- STORE-DAY-BUDGET (1288-store-day-budget.sql): a town good sells its hunted units whole, its other units up to the gold the store's day has left.
declare
  c_verb       constant text   := 'loot_dispatch';
  c_max_kinds  constant int    := 200;        -- hr_apply's c_max_item_kinds: the sale's lines per press
  c_max_units  constant bigint := 1000000;    -- hr_apply's c_max_item_delta: one stack's units per press
  c_max_gold   constant bigint := 50000000;   -- hr_apply's c_max_gold_delta: the sale's gold per press
  v_uid     uuid := auth.uid();
  v_r       jsonb;
  v_s       public.hunt_sessions%rowtype;
  v_version bigint;
  v_row     record;
  v_q       bigint;
  v_stored  jsonb := '{}'::jsonb;  v_stored_n int := 0;  v_stored_u bigint := 0;
  v_unpl    jsonb := '{}'::jsonb;  v_unpl_n int := 0;
  v_sitems  jsonb := '{}'::jsonb;  v_lines jsonb := '{}'::jsonb;  v_sold jsonb := '{}'::jsonb;
  v_sold_n  int := 0;  v_sold_u bigint := 0;  v_gold bigint := 0;  v_canon text := '';
  v_locked  int := 0;  v_kit int := 0;  v_later int := 0;
  v_own     bigint;  v_hunted jsonb := '{}'::jsonb;        -- the units of a town good this hero's hunts landed
  v_left    bigint;  v_cut boolean;  v_short int := 0;     -- the gold the store still pays for town goods today (read when one asks); stacks it cut
  v_a       jsonb;
  v_refused text;
  v_sold_ok boolean := false;
  -- MARKET-WANTED (1390-market-wanted.sql): the players' orders before the shop
  c_max_fills  constant int := 50;            -- fills one press makes
  v_sell    jsonb := '[]'::jsonb;              -- the Sell stacks, item order, priced after the players took theirs
  v_plan    jsonb := '[]'::jsonb;  v_take jsonb;  v_set jsonb;  v_pfills int := 0;
  v_to      jsonb := '{}'::jsonb;  v_to_n int := 0;  v_book jsonb := '{}'::jsonb;  v_bagq bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- IDEMPOTENCY (unlocked pre-check): a decided key answers its stored result.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql): an unpaid town window is priced
  -- at the bag that existed during it, so nothing leaves the bag while one is open.
  v_r := public.hr_settle_first_noted(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;

  -- (1) THE HERO: its advisory key, its row, its open hunt (hr_hunt_lock) ...
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select version into v_version from public.player_state where user_id = v_uid and slot = p_slot;
  if v_version is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- ... the same key AGAIN, under the lock: a press racing this one on its key has committed by now.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- A hero out hunting is not in town (Storage is at home, the vendor in town).
  if v_s.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunting', 'hunt', v_s.hunt_id)); end if;
  -- (2) THE ACCOUNT'S STORAGE LOCK (hr_bank_move's key), before anything below can take the purse.
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (3) THE PLAN, read under the locks: every bag stack with a deposit or sell plan, item order.
  for v_row in
    select i.item_id, i.qty, r.loot_rule as plan, r.locked, vv.unit,
           exists (select 1 from public.hr_trade_recipes t where t.face = i.item_id) as town
      from public.player_inventory i
      join public.player_item_rules r on r.user_id = i.user_id and r.slot = i.slot and r.item_id = i.item_id
      left join public.hr_hunt_vendor_value vv on vv.item_id = i.item_id
     where i.user_id = v_uid and i.slot = p_slot and i.qty > 0 and r.loot_rule in ('deposit', 'sell')
     order by i.item_id
       for update of i
  loop
    if v_row.locked then v_locked := v_locked + 1; continue; end if;
    if public.hr_loot_plan_refusal(v_row.item_id, v_row.plan) is not null then v_kit := v_kit + 1; continue; end if;
    if v_row.plan = 'deposit' then
      -- BAG -> STORAGE, the whole stack, while the account has room (hr_bank_move's rule:
      -- the kinds in Storage + the kinds it has listed, under its own cap).
      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then
        v_unpl := v_unpl || jsonb_build_object(v_row.item_id, v_row.qty);
        v_unpl_n := v_unpl_n + 1;
        continue;
      end if;
      delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_row.item_id;
      insert into public.account_bank as b (user_id, item_id, qty, updated_at)
        values (v_uid, v_row.item_id, v_row.qty, now())
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
      v_stored := v_stored || jsonb_build_object(v_row.item_id, v_row.qty);
      v_stored_n := v_stored_n + 1;
      v_stored_u := v_stored_u + v_row.qty;
    else
      -- MARKET-WANTED (1390-market-wanted.sql): a Sell stack is priced after the players' orders take what they will (3b, 3c).
      v_sell := v_sell || jsonb_build_array(jsonb_build_object('item_id', v_row.item_id, 'qty', v_row.qty, 'unit', v_row.unit, 'town', v_row.town));
    end if;
  end loop;

  -- MARKET-WANTED (1390-market-wanted.sql): (3b) THE PLAYERS FIRST. Each Sell stack meets the resting item orders of other accounts priced
  -- ABOVE the shop's bid (the highest, then the oldest), at each order's max_each, while the market is open, the item listable and the
  -- account admitted, eligible and not walled: hr_market_wanted_take locks them (item order), one hr_market_wanted_settle pays every fill
  -- (the purses last, ascending; the caps re-read under them). The units leave the bag here. The store's day never reads a player sale.
  if jsonb_array_length(v_sell) > 0 and (select c.enabled from public.hr_market_config c) and public.hr_admitted(v_uid)
     and public.hr_market_eligible(v_uid) and not public.hr_gm_walled(v_uid) then
    for v_row in
      select x.item_id, x.qty, x.unit, m.ceiling_each
        from jsonb_to_recordset(v_sell) as x(item_id text, qty bigint, unit bigint, town boolean)
        join public.hr_market_items m on m.item_id = x.item_id and m.listable
       order by x.item_id
    loop
      exit when v_pfills >= c_max_fills;
      v_take := public.hr_market_wanted_take(v_uid, v_row.item_id, least(v_row.qty, c_max_units), v_row.unit, true, v_row.ceiling_each,
                                             c_max_fills - v_pfills);
      v_plan := v_plan || (v_take -> 'plan');
      v_pfills := v_pfills + jsonb_array_length(v_take -> 'plan');
    end loop;
    if jsonb_array_length(v_plan) > 0 then
      v_set := public.hr_market_wanted_settle(v_uid, p_slot, v_plan, null, 'dispatch');
      for v_row in
        select e.key as item_id, (e.value ->> 'qty')::bigint as qty, (e.value ->> 'net')::bigint as net, x.qty as bag, x.town
          from jsonb_each(v_set -> 'items') e
          join jsonb_to_recordset(v_sell) as x(item_id text, qty bigint, unit bigint, town boolean) on x.item_id = e.key
         order by e.key
      loop
        delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_row.item_id and qty = v_row.qty;
        if not found then
          update public.player_inventory set qty = qty - v_row.qty where user_id = v_uid and slot = p_slot and item_id = v_row.item_id;
        end if;
        v_to := v_to || jsonb_build_object(v_row.item_id, jsonb_build_object('qty', v_row.qty, 'gold', v_row.net));
        v_to_n := v_to_n + 1;
        -- (3c) A TOWN GOOD'S HUNTED UNITS: the players took its other units first, so only what they took beyond those is hunted loot
        --      gone (booked once, as a shop sale books it), and the shop's exemption below reads only the hunted units still in the bag.
        if v_row.town then
          v_bagq := v_row.qty - (v_row.bag - least(v_row.bag, public.hr_hunt_loot_unsold(v_uid, p_slot, v_row.item_id)));
          if v_bagq > 0 then v_book := v_book || jsonb_build_object(v_row.item_id, v_bagq); end if;
        end if;
      end loop;
      if v_book <> '{}'::jsonb then perform public.hr_hunt_loot_book(v_uid, p_slot, v_book); end if;
    end if;
  end if;

  -- (3d) THE SHOP, for what the players left: the stacks' own rule, as before (MARKET-WANTED: the bag's units less the players').
  for v_row in
    select x.item_id, x.qty - coalesce((v_to -> x.item_id ->> 'qty')::bigint, 0) as qty, x.unit, x.town
      from jsonb_to_recordset(v_sell) as x(item_id text, qty bigint, unit bigint, town boolean)
     order by x.item_id
  loop
    continue when v_row.qty <= 0;
      -- SELL: priced by the catalogue's bid alone; one press stays inside hr_apply's clamps
      -- (what does not fit stays in the bag for the next press, counted as `later`).
      v_q := least(v_row.qty, c_max_units);
      -- A TOWN GOOD: this hero's hunted units first, then the store's day for the rest (no lock: a sale that raced this read is hr_apply's to refuse)
      v_own := 0;  v_cut := false;
      if v_row.town then
        v_own := least(v_q, public.hr_hunt_loot_unsold(v_uid, p_slot, v_row.item_id));
        if v_left is null and v_q > v_own then v_left := greatest(0, public.hr_store_budget_of(v_uid) - public.hr_store_budget_used(v_uid)); end if;
        if v_q - v_own > v_left / v_row.unit then v_q := v_own + v_left / v_row.unit; v_cut := true; end if;
      end if;
      if v_q > 0 and (v_sold_n >= c_max_kinds or v_gold + v_q * v_row.unit > c_max_gold) then v_later := v_later + 1; continue; end if;
      if v_cut then v_short := v_short + 1; elsif v_q < v_row.qty then v_later := v_later + 1; end if;
      continue when v_q = 0;
      if v_q > v_own and v_row.town then v_left := v_left - (v_q - v_own) * v_row.unit; end if;
      if v_own > 0 then v_hunted := v_hunted || jsonb_build_object(v_row.item_id, v_own); end if;
      v_sitems := v_sitems || jsonb_build_object(v_row.item_id, -v_q);
      v_lines  := v_lines || jsonb_build_object(v_row.item_id, jsonb_build_array(v_q, v_row.unit));
      v_sold   := v_sold || jsonb_build_object(v_row.item_id, v_q);
      v_canon  := v_canon || v_row.item_id || '*' || v_q || ',';
      v_sold_n := v_sold_n + 1;
      v_sold_u := v_sold_u + v_q;
      v_gold   := v_gold + v_q * v_row.unit;
  end loop;

  -- (4) THE SALE: ONE hr_apply, the vendor_sell_many journal (kind shop, gold_kind vendor_sale,
  -- gold_in stamped, its item_locked refusal and its day budget), the purse locked last.
  if v_sold_n > 0 then
    v_a := public.hr_apply(v_uid, p_slot, v_version, md5(p_idem::text || ':loot_dispatch_sell')::uuid,
             jsonb_build_object('gold', v_gold, 'items', v_sitems,
               'journal', jsonb_build_object('kind', 'shop',
                 'intent', 'vendor_sell_many:' || v_sold_n || ':' || left(md5(v_canon), 16),
                 'meta', jsonb_build_object('lines', v_lines, 'via', c_verb)
                         || case when v_hunted = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('hunted', v_hunted) end)));
    v_sold_ok := coalesce(v_a->>'ok', '') = 'true';
    if not v_sold_ok then v_refused := coalesce(v_a->>'error', 'refused'); end if;
    -- a hunted unit is loot once
    if v_sold_ok and v_hunted <> '{}'::jsonb then perform public.hr_hunt_loot_book(v_uid, p_slot, v_hunted); end if;
  end if;

  -- NOTHING MOVED: a refusal (writes nothing, keeps the key free).
  if v_stored_n = 0 and not v_sold_ok and v_to_n = 0 then   -- MARKET-WANTED: a sale to a player moved something
    if v_refused is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_refused) || coalesce(v_a - 'ok' - 'error', '{}'::jsonb));
    end if;
    if v_unpl_n > 0 then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full',
        'cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid), 'stacks', v_unpl_n));
    end if;
    if v_short > 0 then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'store_budget',
        'limit', public.hr_store_budget_of(v_uid), 'left', v_left, 'stacks', v_short));
    end if;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'nothing_to_dispatch',
      'locked', v_locked, 'kit', v_kit, 'later', v_later));
  end if;

  -- THE DEPOSIT'S JOURNAL: one aggregate row (rule 6 - never per stack). qty is the BAG-side
  -- signed total (negative); meta.items names every stack; the other side is the account's.
  if v_stored_n > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, meta)
      values (v_uid, p_slot, 'bank', c_verb || ':deposit', -v_stored_u,
              jsonb_build_object('dir', 'deposit', 'depot', 'account', 'items', v_stored, 'stacks', v_stored_n));
  end if;
  -- ONE VERSION STEP per press: hr_apply's when it sold, else this one.
  if v_sold_ok then
    v_version := (v_a->>'version')::bigint;
  else
    v_version := v_version + 1;
    update public.player_state set version = v_version, updated_at = now() where user_id = v_uid and slot = p_slot;
  end if;

  v_r := jsonb_build_object('ok', true, 'version', v_version,
    'stored', jsonb_build_object('stacks', v_stored_n, 'units', v_stored_u, 'items', v_stored),
    'sold', case when v_sold_ok then jsonb_build_object('stacks', v_sold_n, 'units', v_sold_u, 'gold', v_gold, 'items', v_sold)
                 else jsonb_build_object('stacks', 0, 'units', 0, 'gold', 0, 'items', '{}'::jsonb) end,
    'unplaced', jsonb_build_object('stacks', v_unpl_n, 'items', v_unpl,
                  'why', case when v_unpl_n > 0 then 'storage_full' end,
                  'cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid)),
    'kept', jsonb_build_object('locked', v_locked, 'kit', v_kit, 'later', v_later, 'store', v_short),
    'store_left', case when v_short > 0 or v_refused = 'store_budget'
                       then greatest(0, public.hr_store_budget_of(v_uid) - public.hr_store_budget_used(v_uid)) end,
    'sell_refused', v_refused,
    'to_players', v_to);   -- MARKET-WANTED (1390-market-wanted.sql): {item_id: {qty, gold}}, gold the net paid in
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_market_expire(p_limit integer DEFAULT 200, p_only uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_lim int := greatest(1, least(200, coalesce(p_limit, 200)));
  v_c record; v_row public.market_listings%rowtype; v_n int := 0;
  v_prow public.market_piece_listings%rowtype; v_p public.trait_pieces%rowtype;   -- MARKET-PIECES (1271-market-pieces.sql)
  v_w public.market_wanted%rowtype; v_purse bigint;                                 -- MARKET-WANTED (1390-market-wanted.sql)
begin
  for v_c in
    select q.id, q.user_id, q.why from (
      (select l.id, l.user_id, 'expired'::text as why from public.market_listings l
        where l.expires_at <= now() and (p_only is null or l.user_id = p_only)
        order by l.expires_at limit v_lim)
      union all
      (select l.id, l.user_id, 'unlistable'::text from public.market_listings l
        where l.expires_at > now() and (p_only is null or l.user_id = p_only)
          and not exists (select 1 from public.hr_market_items m where m.item_id = l.item_id and m.listable)
        order by l.expires_at limit v_lim)) q
  loop
    begin
      if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_c.user_id::text, 0)) then continue; end if;
      perform 1 from public.market_listings where id = v_c.id for update skip locked;
      if not found then continue; end if;
      delete from public.market_listings where id = v_c.id returning * into v_row;
      if not found then continue; end if;
      insert into public.account_bank as b (user_id, item_id, qty, updated_at)
        values (v_row.user_id, v_row.item_id, v_row.qty, now())
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
      insert into public.player_ledger
        (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
      values
        (v_row.user_id, v_row.slot, 'trade', 'market_expire:' || v_row.id::text, v_row.item_id, v_row.qty, 0, 0, 0, 0, 0,
         jsonb_build_object('listing', v_row.id, 'returned', 'storage', 'reason', v_c.why, 'fee_kept', v_row.fee));
      v_n := v_n + 1;
    exception when others then
      raise warning 'hr_market_expire: listing % not returned this sweep (%: %)', v_c.id, sqlstate, sqlerrm;
    end;
  end loop;
  -- MARKET-PIECES (1271-market-pieces.sql): the piece listings past their time, or whose rarity the catalogue no longer prices (the band
  -- would answer no floor): each piece comes back FREE to its account. The listing row, then the piece row, each skip-locked: the sweep
  -- never waits on a buy or a cancel holding either, and the next run takes what this one passed over.
  for v_c in
    select q.id, q.why from (
      (select l.id, 'expired'::text as why from public.market_piece_listings l
        where l.expires_at <= now() and (p_only is null or l.user_id = p_only)
        order by l.expires_at limit v_lim)
      union all
      (select l.id, 'unlistable'::text from public.market_piece_listings l
        where l.expires_at > now() and (p_only is null or l.user_id = p_only)
          and not exists (select 1 from public.hr_piece_value_hours h where h.rarity = l.rarity)
        order by l.expires_at limit v_lim)) q
  loop
    begin
      select * into v_prow from public.market_piece_listings where id = v_c.id for update skip locked;
      if not found then continue; end if;
      perform 1 from public.trait_pieces where id = v_prow.piece_id for update skip locked;
      if not found then continue; end if;
      delete from public.market_piece_listings where id = v_prow.id;
      update public.trait_pieces set escrow = null where id = v_prow.piece_id and user_id = v_prow.user_id and escrow = 'market'
      returning * into v_p;
      if not found then raise exception 'piece % is not held for listing %', v_prow.piece_id, v_prow.id; end if;
      insert into public.player_ledger
        (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
      values
        (v_prow.user_id, v_prow.slot, 'trade', 'market_expire:' || v_prow.id::text, v_p.base, null, 0, 0, 0, 0, 0,
         jsonb_build_object('listing', v_prow.id, 'returned', 'pieces', 'reason', v_c.why, 'fee_kept', v_prow.fee, 'qty', 1,
                            'piece', jsonb_build_object('id', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity,
                                                        'traits', v_p.traits, 'signature', v_p.signature, 'il', v_p.item_level,
                                                        'ground', v_p.hunt_id, 'depth', v_p.depth)));
      v_n := v_n + 1;
    exception when others then
      raise warning 'hr_market_expire: piece listing % not returned this sweep (%: %)', v_c.id, sqlstate, sqlerrm;
    end;
  end loop;
  -- MARKET-WANTED (1390-market-wanted.sql): the Wanted orders past their time, the item orders whose item the market no longer lists and
  -- the piece orders whose rarity it no longer prices: held comes home to the purse (the fee stays burned), journalled. The order row,
  -- then the purse row, each skip-locked: the sweep never waits on a fill or a cancel, and the delete arbitrates.
  for v_c in
    select q.id, q.why from (
      (select w.id, 'expired'::text as why from public.market_wanted w
        where w.expires_at <= now() and (p_only is null or w.user_id = p_only)
        order by w.expires_at limit v_lim)
      union all
      (select w.id, 'unlistable'::text from public.market_wanted w
        where w.expires_at > now() and (p_only is null or w.user_id = p_only)
          and ((w.kind = 'item' and not exists (select 1 from public.hr_market_items m where m.item_id = w.item_id and m.listable))
            or (w.kind = 'piece' and not exists (select 1 from public.hr_piece_value_hours h where h.rarity = w.crit ->> 'rarity')))
        order by w.expires_at limit v_lim)) q
  loop
    begin
      perform 1 from public.market_wanted where id = v_c.id for update skip locked;
      if not found then continue; end if;
      perform 1 from public.account_wallet where user_id = (select w.user_id from public.market_wanted w where w.id = v_c.id) for update skip locked;
      if not found then continue; end if;
      delete from public.market_wanted where id = v_c.id returning * into v_w;
      if not found then continue; end if;
      v_purse := public.hr_purse_move(v_w.user_id, v_w.held, 0);
      insert into public.player_ledger
        (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
      values
        (v_w.user_id, v_w.slot, 'trade', 'market_want_expire:' || v_w.id::text, v_w.item_id, null, v_w.held, 0, 0, 0, 0, v_purse,
         jsonb_build_object('wanted', v_w.id, 'kind', v_w.kind, 'crit', v_w.crit, 'qty', v_w.qty_left, 'max_each', v_w.max_each,
                            'refunded', v_w.held, 'reason', v_c.why, 'fee_kept', v_w.fee));
      v_n := v_n + 1;
    exception when others then
      raise warning 'hr_market_expire: order % not refunded this sweep (%: %)', v_c.id, sqlstate, sqlerrm;
    end;
  end loop;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_market_mine(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_g jsonb; v_uid uuid; v_list jsonb; v_hist jsonb; v_day0 timestamptz := public.hr_utc_day_start(now()); v_today jsonb;
  v_pieces jsonb;   -- MARKET-PIECES (1271-market-pieces.sql)
  v_wanted jsonb;   -- MARKET-WANTED (1390-market-wanted.sql)
begin
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_mine');
  if v_g is not null then return v_g; end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'item_id', l.item_id, 'qty', l.qty, 'qty_listed', l.qty_listed,
                  'ask_each', l.ask_each, 'fee', l.fee, 'source', l.source, 'listed_by', l.slot,
                  'posted_at', l.posted_at, 'expires_at', l.expires_at,
                  'received', coalesce((select sum(x.gold_net) from public.market_sales x where x.listing_id = l.id), 0),
                  -- MARKET-RESERVED (1091): who the seller reserved it for, by the server's name for that player
                  'for', case when l.reserved_for is null then null else public.hr_social_name(l.reserved_for) end)
                  order by l.posted_at desc), '[]'::jsonb)
    into v_list
    from (select * from public.market_listings where user_id = v_uid order by posted_at desc limit 100) l;
  -- MARKET-PIECES (1271-market-pieces.sql): the account's own piece listings, beside the stacks, each with its piece (it is the account's
  -- own: its id is shown here and nowhere a buyer reads).
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'ask', l.ask, 'fee', l.fee, 'listed_by', l.slot,
                  'posted_at', l.posted_at, 'expires_at', l.expires_at,
                  'piece', jsonb_build_object('id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits,
                                              'signature', p.signature, 'il', p.item_level, 'ground', p.hunt_id, 'depth', p.depth))
                  order by l.posted_at desc), '[]'::jsonb)
    into v_pieces
    from (select * from public.market_piece_listings where user_id = v_uid order by posted_at desc limit 100) l
    join public.trait_pieces p on p.id = l.piece_id;
  -- MARKET-WANTED (1390-market-wanted.sql): the account's own open orders (its own: their ids are shown here and nowhere else).
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'kind', w.kind, 'item_id', w.item_id, 'crit', w.crit, 'qty_wanted', w.qty_wanted,
                  'qty_left', w.qty_left, 'max_each', w.max_each, 'held', w.held, 'fee', w.fee, 'placed_by', w.slot,
                  'posted_at', w.posted_at, 'expires_at', w.expires_at) order by w.posted_at desc), '[]'::jsonb)
    into v_wanted
    from (select * from public.market_wanted where user_id = v_uid order by posted_at desc limit 100) w;
  select coalesce(jsonb_agg(jsonb_build_object('at', h.at, 'hero', h.slot,
                  'what', case split_part(h.intent, ':', 1) when 'market_list' then 'listed' when 'market_buy' then 'bought'
                                when 'market_sold' then 'sold' when 'market_cancel' then 'cancelled' when 'market_expire' then 'returned'
                                when 'market_declined' then 'declined'   -- MARKET-RESERVED (1091)
                                when 'market_want' then 'wanted' when 'market_want_cancel' then 'cancelled'   -- MARKET-WANTED (1390)
                                when 'market_want_expire' then 'returned' end,
                  'item_id', h.item_id, 'qty', coalesce(h.qty, (h.meta->>'qty')::bigint), 'gold', coalesce(h.gold, 0),
                  'each', coalesce(h.meta->'each', h.meta->'ask_each'), 'fee', h.meta->'fee', 'cut', h.meta->'cut',
                  'deliver', h.meta->'deliver', 'source', h.meta->'source', 'reason', h.meta->'reason',
                  'reserved', h.meta->'reserved',   -- MARKET-RESERVED (1091)
                  'piece', h.meta->'piece',
                  -- MARKET-WANTED (1390-market-wanted.sql): an order's own rows (placed, refunded) and whether a row was one
                  'wanted', h.meta->'wanted', 'crit', h.meta->'crit', 'max_each', h.meta->'max_each', 'held', h.meta->'held',
                  'refunded', h.meta->'refunded') order by h.at desc), '[]'::jsonb)   -- MARKET-PIECES (1271-market-pieces.sql): the piece a row moved, or null
    into v_hist
    from (select at, slot, intent, item_id, qty, gold, meta from public.player_ledger
           where user_id = v_uid and kind = 'trade' and at >= now() - interval '30 days' and intent like 'market\_%'
             and intent not like 'market\_want\_fill:%'   -- MARKET-WANTED: an order's escrow back through the purse is half of its buy row
           order by at desc limit 200) h;
  select jsonb_build_object(
           'open', (select count(*) from public.market_listings where user_id = v_uid)
                   + (select count(*) from public.market_piece_listings where user_id = v_uid),   -- MARKET-PIECES (1271-market-pieces.sql)
           'listed', (select count(*) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_list:%'),
           'spent', (select coalesce(sum(-gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_buy:%'),
           'received', (select coalesce(sum(gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_sold:%'),
           -- MARKET-WANTED (1390-market-wanted.sql): open orders, and orders placed today (they share max_lists_per_day with listed)
           'orders', (select count(*) from public.market_wanted where user_id = v_uid),
           'wanted', (select count(*) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_want:%'))
    into v_today;
  return jsonb_build_object('ok', true, 'listings', v_list, 'pieces', v_pieces, 'history', v_hist, 'today', v_today, 'rules', public.hr_market_rules(),
                            'locked', not public.hr_market_eligible(v_uid),
                            'wanted', v_wanted, 'max_wanted', (select c.max_wanted from public.hr_market_config c));   -- MARKET-WANTED (1390)
end $function$;

CREATE OR REPLACE FUNCTION public.hr_market_item(p_user uuid, p_slot integer, p_item_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_g jsonb; v_uid uuid; v_sum jsonb; v_asks jsonb; v_hist jsonb; v_recent jsonb;
  v_bids jsonb;   -- MARKET-WANTED (1390-market-wanted.sql)
begin
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_item');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  v_sum := public.hr_market_item_summary(p_item_id);
  if v_sum is null then return jsonb_build_object('ok', false, 'error', 'unknown_item'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('each', g.ask_each, 'qty', g.qty, 'listings', g.ls) order by g.ask_each), '[]'::jsonb)
    into v_asks
    from (select c.ask_each, sum(c.qty) as qty,
                 jsonb_agg(jsonb_build_object('id', c.id, 'qty', c.qty, 'mine', c.user_id = v_uid) order by c.posted_at) as ls
            from (select l.id, l.user_id, l.qty, l.ask_each, l.posted_at from public.market_listings l
                   where l.item_id = p_item_id and l.expires_at > now()
                     and l.reserved_for is null   -- MARKET-RESERVED (1091): nobody sees, so nobody presses, another's offer
                   order by l.ask_each, l.posted_at limit 50) c
           group by c.ask_each) g;
  select coalesce(jsonb_agg(jsonb_build_object('day', y.day, 'trades', y.trades, 'qty', y.qty,
                            'avg_each', round(y.gross::numeric / y.qty), 'low', y.low_each, 'high', y.high_each) order by y.day), '[]'::jsonb)
    into v_hist
    from public.market_item_daily y
   where y.item_id = p_item_id and y.day >= (now() at time zone 'UTC')::date - 29;
  select coalesce(jsonb_agg(jsonb_build_object('qty', s.qty, 'each', s.gold_gross / s.qty, 'at', s.at) order by s.at desc), '[]'::jsonb)
    into v_recent
    from (select x.qty, x.gold_gross, x.at from public.market_sales x
           where x.item_id = p_item_id and not x.same_network
             and not x.reserved   -- MARKET-RESERVED (1091)
           order by x.at desc limit 10) s;
  -- MARKET-WANTED (1390-market-wanted.sql): the open orders of OTHER accounts for it, summed: anonymous (no id, no account, no name).
  select jsonb_build_object('orders', count(*), 'qty', coalesce(sum(w.qty_left), 0), 'best_each', max(w.max_each))
    into v_bids
    from public.market_wanted w
   where w.kind = 'item' and w.item_id = p_item_id and w.expires_at > now() and w.user_id <> v_uid;
  return jsonb_build_object('ok', true, 'item', v_sum, 'asks', v_asks, 'history', v_hist, 'recent', v_recent,
                            'rules', public.hr_market_rules(), 'bids', v_bids);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_account_quiet(p_user uuid, p_final boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_m record; v_o record; v_s public.hunt_sessions%rowtype; v_h record; v_p record;
  v_parties int := 0; v_waits int := 0; v_hunts int := 0; v_listings int := 0; v_jobs int := 0; v_plans int := 0;
begin
  -- (1) PARTIES, AS THE PLAYER'S OWN LEAVE PARTY (hr_hunt_party_leave): the party row, then the hero. A seat whose hero is in town goes
  --     now: the next seat leads (hr_party_drop), the seats left are told, a party left with nobody to wait for closes
  --     (hr_party_close_if_alone). A seat whose hero still hunts in that party WAITS: its hero gets its own Leave (S-90's exit window)
  --     and the seat, its lead and its hold stay as they are, because a settle reads them back to its window's start (who leads, who
  --     holds, who was removed: hr_hunt_instance_read). The next sweep takes the seat once that hunt has closed, as the player's own
  --     Leave party would. The purge takes every seat (p_final): it has ended every hunt of the account first.
  for v_m in select m.party_id, m.slot from public.hunt_party_members m where m.user_id = p_user order by m.party_id, m.seat loop
    perform 1 from public.hunt_parties where id = v_m.party_id for update;
    v_s := public.hr_hunt_lock(p_user, v_m.slot);
    if v_s.id is not null and v_s.instance_id = v_m.party_id then
      perform public.hr_hunt_leave_pending(p_user, v_m.slot);
      if not p_final then v_waits := v_waits + 1; continue; end if;
    end if;
    perform public.hr_party_drop(v_m.party_id, p_user, v_m.slot);
    for v_o in select o.user_id, o.slot from public.hunt_party_members o where o.party_id = v_m.party_id order by o.seat loop
      perform public.hr_party_notice(v_o.user_id, v_o.slot, 'left', p_user, v_m.slot);
    end loop;
    perform public.hr_party_close_if_alone(v_m.party_id);
    v_parties := v_parties + 1;
  end loop;
  -- A pinned lead names them: unpinned, party by party (keyed by its own id).
  for v_p in select p.id from public.hunt_parties p where p.lead_pin_user = p_user and p.closed_at is null order by p.id loop
    update public.hunt_parties set lead_pin_user = null, lead_pin_slot = null where id = v_p.id;
  end loop;
  delete from public.hunt_party_invites where from_user = p_user or to_user = p_user;

  -- (2) HUNTS: the player's own Leave on every hero (pending, never at once). Idempotent.
  for v_h in select ps.slot from public.player_state ps where ps.user_id = p_user order by ps.slot loop
    v_s := public.hr_hunt_leave_pending(p_user, v_h.slot);
    if v_s.id is not null then v_hunts := v_hunts + 1; end if;
  end loop;
  -- What the itinerary queued for a hunt's end (a training, a keep-going press) is waited, and a leave-then plan is dropped.
  update public.hunt_sessions set after_done = jsonb_build_object('state', 'waited', 'why', 'account_leaving', 'at', now())
   where user_id = p_user and (after_done->>'state') in ('pending', 'keep');
  update public.hunt_leave_plans set state = 'dropped', why = 'account_leaving', done_at = now()
   where user_id = p_user and state = 'waiting';
  get diagnostics v_plans = row_count;

  -- (3) THE MARKET: every stack and piece listing ends now and comes home through the expiry sweep's own path (journalled, the fee
  --     kept as on any expiry). A listing a buy holds this instant is skipped by the sweep and taken by the next one.
  update public.market_listings set expires_at = now() where user_id = p_user and expires_at > now();
  update public.market_piece_listings set expires_at = now() where user_id = p_user and expires_at > now();
  -- MARKET-WANTED (1390-market-wanted.sql): and every Wanted order, its held gold coming home through the same sweep.
  update public.market_wanted set expires_at = now() where user_id = p_user and expires_at > now();
  if exists (select 1 from public.market_listings where user_id = p_user)
     or exists (select 1 from public.market_piece_listings where user_id = p_user)
     or exists (select 1 from public.market_wanted where user_id = p_user) then
    v_listings := public.hr_market_expire(200, p_user);
  end if;

  -- (4) TOWN JOBS: each hero with no hunt idles (the pointer's own writer).
  for v_h in select ps.slot from public.player_state ps where ps.user_id = p_user and ps.active_kind is distinct from 'idle' order by ps.slot loop
    v_s := public.hr_hunt_lock(p_user, v_h.slot);
    if v_s.id is null then
      perform public.hr_hunt_point(p_user, v_h.slot, null);
      v_jobs := v_jobs + 1;
    end if;
  end loop;

  -- (5) GONE FROM THE WORLD: presence and town bodies now. The play cap's claim and network records stay while a hero of the account
  --     still hunts (its Leave's last window settles under them, Security 2026-12-17); the sweep after its last hunt closes takes them.
  delete from public.character_presence where user_id = p_user;
  delete from public.social_presence where user_id = p_user;
  delete from public.town_bodies where user_id = p_user;
  delete from public.town_positions where user_id = p_user;
  delete from public.town_seen where user_id = p_user;
  delete from public.town_moves where user_id = p_user;
  if not exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.ended_at is null) then
    delete from public.session_claims where user_id = p_user;
    delete from public.account_play_net where user_id = p_user;
    delete from public.hero_play_net where user_id = p_user;
  end if;

  -- (6) THE BOARDS, from their next refresh.
  insert into public.hr_lb_hidden (user_id, slot, reason, note)
    select p_user, null, 'leaving', 'Set to be deleted (1322-account-privacy.sql).'
     where not exists (select 1 from public.hr_lb_hidden h where h.user_id = p_user and h.slot is null);

  return jsonb_build_object('parties', v_parties, 'seats_waiting', v_waits, 'hunts', v_hunts, 'listings', v_listings, 'jobs', v_jobs, 'plans', v_plans);
end $function$;

-- ── §9 THE TWO NEW READS (engine-only; the market's read bucket; anonymous) ──
-- What other accounts want of these items: the best price and the units their open orders still take. Never an id, an account or a name.
create or replace function public.hr_market_wants(p_user uuid, p_slot integer, p_items text[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_g jsonb; v_uid uuid; v_w jsonb;
begin
  -- MARKET-WANTED (1390-market-wanted.sql)
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_wants');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  if p_items is null or cardinality(p_items) > 50
     or exists (select 1 from unnest(p_items) i where i is null or i !~ '^[a-z0-9_]{1,64}$') then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'items')); end if;
  select coalesce(jsonb_object_agg(x.item_id, jsonb_build_object('best_each', x.best, 'qty', x.qty, 'orders', x.n)), '{}'::jsonb)
    into v_w
    from (select w.item_id, max(w.max_each) as best, sum(w.qty_left) as qty, count(*) as n
            from public.market_wanted w
           where w.kind = 'item' and w.item_id = any (p_items) and w.expires_at > now() and w.user_id <> v_uid
           group by w.item_id) x;
  return jsonb_build_object('ok', true, 'wants', v_w);
end $fn$;

-- Which of the caller's OWN pieces another account's piece order would take now (it meets the order, and the order's max sits inside
-- the piece's own band): the best such max and how many orders. Keyed by the caller's own piece ids; nothing of any buyer.
create or replace function public.hr_market_piece_wants(p_user uuid, p_slot integer, p_pieces uuid[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_g jsonb; v_uid uuid; v_w jsonb;
begin
  -- MARKET-WANTED (1390-market-wanted.sql)
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_piece_wants');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  if p_pieces is null or cardinality(p_pieces) > 50 or array_position(p_pieces, null) is not null then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'pieces')); end if;
  select coalesce(jsonb_object_agg(p.id::text, jsonb_build_object('best', m.best, 'orders', m.n)), '{}'::jsonb)
    into v_w
    from public.trait_pieces p
    cross join lateral public.hr_market_piece_band(p.rarity, p.item_level, p.traits) b
    cross join lateral (select max(w.max_each) as best, count(*) as n from public.market_wanted w
                         where w.kind = 'piece' and (w.crit ->> 'slot') = p.slot and w.user_id <> v_uid and w.expires_at > now()
                           and w.max_each >= b.floor_ask and w.max_each <= b.ceiling_ask
                           and public.hr_market_piece_meets(w.crit, p.slot, p.rarity, p.traits)) m
   where p.id = any (p_pieces) and p.user_id = v_uid and p.worn_slot is null and m.n > 0;
  return jsonb_build_object('ok', true, 'wants', v_w);
end $fn$;

-- ── §10 THE GRANTS: the five verbs are the engine's alone; the four helpers and the trigger function are no role's ──
-- REVOKE FROM PUBLIC FIRST, THEN GRANT (Postgres grants EXECUTE to PUBLIC on every new function; create or replace keeps an ACL, so the
-- restated bodies keep theirs: hr_loot_dispatch the client's, hr_market_mine and hr_market_item the engine's, the rest the owner's).
-- ⚠ IF A CLIENT COULD CALL A WANT VERB IT COULD NAME ANY BUYER: the identity seam answers a non-engine caller as auth.uid(), and no client
-- role is granted one. ⚠ IF ANY ROLE COULD CALL A HELPER it could move gold between named accounts: they take no caller and check none.
revoke all on function public.hr_market_want_place(uuid, integer, uuid, text, bigint, bigint) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_want_piece_place(uuid, integer, uuid, text, text[], integer, text, bigint) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_want_cancel(uuid, integer, uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_wants(uuid, integer, text[]) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_piece_wants(uuid, integer, uuid[]) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_piece_meets(jsonb, text, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_wanted_take(uuid, text, bigint, bigint, boolean, bigint, integer) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_wanted_settle(uuid, integer, jsonb, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_piece_fill(uuid, integer, uuid, integer, uuid, bigint, uuid, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_market_wanted_immutable() from public, anon, authenticated, service_role;
-- the restated hr_account_quiet stays owner-only, as 1322-account-privacy.sql §11 left it (said again here: a no-op on that ACL)
revoke all on function public.hr_account_quiet(uuid, boolean) from public, anon, authenticated, service_role;
do $mig$
declare v_fn text;
begin
  foreach v_fn in array array['public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
                              'public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
                              'public.hr_market_want_cancel(uuid,integer,uuid,uuid)', 'public.hr_market_wants(uuid,integer,text[])',
                              'public.hr_market_piece_wants(uuid,integer,uuid[])', 'public.hr_market_piece_meets(jsonb,text,text,jsonb)',
                              'public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)',
                              'public.hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)',
                              'public.hr_market_piece_fill(uuid,integer,uuid,integer,uuid,bigint,uuid,uuid,text)',
                              'public.hr_market_wanted_immutable()', 'public.hr_account_quiet(uuid,boolean)'] loop
    if exists (select 1 from pg_roles where rolname = 'hr_tick') then execute format('revoke all on function %s from hr_tick', v_fn); end if;
    if exists (select 1 from pg_roles where rolname = 'hr_engine') then execute format('revoke all on function %s from hr_engine', v_fn); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    grant execute on function public.hr_market_want_place(uuid, integer, uuid, text, bigint, bigint) to hr_engine;
    grant execute on function public.hr_market_want_piece_place(uuid, integer, uuid, text, text[], integer, text, bigint) to hr_engine;
    grant execute on function public.hr_market_want_cancel(uuid, integer, uuid, uuid) to hr_engine;
    grant execute on function public.hr_market_wants(uuid, integer, text[]) to hr_engine;
    grant execute on function public.hr_market_piece_wants(uuid, integer, uuid[]) to hr_engine;
  end if;
end $mig$;

-- THE DETECTOR, LINK 29: tools/derive-grant-hygiene.mjs extracts 1275-hunt-engine-fault.sql's body (link 28) and INSERTS the five verbs at
-- the head of c_engine_allow, each with its claim. Insertions only: the declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is
-- empty for this link.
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
    -- ── ADDED 2026-12-20 — MARKET-WANTED (1390-market-wanted.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 29's declared
    -- removals are EMPTY. Each claim:
    --
    -- SELF-VALIDATING, a cross-account transfer: an item, a quantity and a MAX
    -- price. The item's band (the shop's bid to its ceiling) and every cap are
    -- the server's; the gold left resting is debited from the caller's OWN purse
    -- with a burned fee; what fills on arrival takes the LOCKED listings' asks
    -- (other accounts only, never a reserved one), both purses locked in account
    -- order LAST, the day's spend and proceeds caps read under them, conserved
    -- and journalled both sides. NO NEW TARGET: every seller is read off a
    -- locked row, never named by the caller.
    'hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
    -- SELF-VALIDATING, the same for one piece: a slot, Traits and a rank the
    -- server's piece catalogue knows, a rarity and a MAX between the store's bid
    -- and the day's caps. A fill takes a LOCKED listing's piece at its ask
    -- (another account's, held for that listing, inside its own band, never a
    -- twin of the caller's hero's); else the max rests, held from the purse.
    'hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
    -- SELF-VALIDATING, it moves only the caller's own gold home: an order id
    -- the caller's account owns; the delete is the arbiter; exactly the held
    -- gold returns to that account's purse (the fee stays burned), journalled.
    'hr_market_want_cancel(uuid,integer,uuid,uuid)',
    -- READ-ONLY, anonymous: at most 50 item ids; the best price, units and
    -- count of OTHER accounts' open orders. No id, account or name.
    'hr_market_wants(uuid,integer,text[])',
    -- READ-ONLY: at most 50 piece ids, answered only for the caller's OWN
    -- pieces (the best order max inside each piece's band, and a count).
    'hr_market_piece_wants(uuid,integer,uuid[])',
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

-- ── §11 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────
-- (a) THE ORDER'S REFUSALS, each moving nothing: below the shop's bid, above the ceiling, over max_gross, an unknown item, another
--     account named, the market closed, an account under the market's Level (market_locked); too_many_wanted at the cap.
-- (b) AN ORDER RESTS: held = qty x max leaves the purse with the 1% fee (burned), one market_want row; a replayed key moves nothing; the
--     item read shows it to another account as an anonymous bid and not to its owner.
-- (c) A LISTING ARRIVES AND FILLS FIRST: the highest order first, at each order's max; units to the buyers' Storage; the seller paid the
--     gross less the cut; no listing, no fee; the receipts name the orders; the day's price row counts both fills.
-- (d) A LISTING FILLS PART: the rest is listed, its fee on the rest only.
-- (e) AN ORDER ARRIVES AND FILLS AT THE ASK: from the resting listing, nothing rests.
-- (f) SELF-TRADE: an order never takes its own account's listing, a listing never fills its own account's order.
-- (g) RESERVED: a reserved listing never fills an order, an order never takes a reserved listing.
-- (h) THE DAY'S CAP: an order whose buyer's spend would cross it is skipped and the listing rests whole.
-- (i) DISPATCH: Sell units go to the order priced above the shop's bid first (never to one AT the bid), the rest to the shop.
-- (j) CANCEL AND EXPIRY: held comes back exactly, the fee stays burned; a second cancel is gone, another account's not_yours.
-- (k) PIECES BOTH WAYS: a resting piece order buys an arriving piece at its max; an arriving piece order takes a listing at its ask; the
--     piece order's refusals.
-- (l) CONSERVATION: over every step, the probes' purses plus what their open orders hold moved by exactly the fees, the cuts and the
--     shop's gold; held = qty_left x max_each on every order.
-- (m) THE BODIES AND THE GRANTS: the verbs the engine's alone, the helpers and the table no role's; RLS on, no policy; the triggers armed;
--     the sweep still tries, skips and lets the delete arbitrate; the detector strict and quiet; nothing leaked; the config as it was.
do $$
declare
  v_s   constant uuid := '000000c0-0000-4000-a000-000000139001';   -- the seller (heroes 0, 1)
  v_b   constant uuid := '000000c0-0000-4000-a000-000000139002';   -- a buyer (heroes 0, 1)
  v_c   constant uuid := '000000c0-0000-4000-a000-000000139003';   -- a second buyer (hero 0)
  v_d   constant uuid := '000000c0-0000-4000-a000-000000139004';   -- an account under the market's Level
  v_ins constant uuid := '000000c0-0000-4000-a000-000000139010';
  v_k1  constant uuid := '000000c0-0000-4000-a000-000000139020';   -- the order key replayed
  v_flags jsonb; v_cfg jsonb; v jsonb; r jsonb; v_q uuid; i int;
  v_x text; v_xf bigint; v_xc bigint; v_y text; v_yf bigint; v_yc bigint;
  v_tax int; v_fbp int; v_fmin bigint;
  m1 bigint; m2 bigint; ym bigint;
  v_w1 uuid; v_w2 uuid; v_w3 uuid; v_w4 uuid; v_l uuid; v_n int;
  v_g bigint; v_cut bigint; v_fee bigint; v_p0 jsonb; v_held0 bigint;
  v_trait text; v_p1 uuid; v_p2 uuid; v_pf bigint; v_pc bigint;
  v_drop bigint := floor(extract(epoch from now() - interval '30 minutes') * 1000)::bigint;
  v_t0 timestamptz;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms) values ($1, $2, $3, ''body'', 60, ''rare'', $4::jsonb, null, ''mill_cellar'', 0, 3, $5, $6, $7) returning id';
  -- the probes' purses, and what their open orders hold
  c_purses constant text := 'select jsonb_object_agg(w.user_id::text, w.gold) from public.account_wallet w where w.user_id = any ($1)';
begin
  select jsonb_object_agg(key, enabled) into v_flags from public.hr_flags where key in ('trait_pieces', 'closed_mode');
  select to_jsonb(c) into v_cfg from public.hr_market_config c;
  v_tax := (v_cfg->>'house_tax_bp')::int; v_fbp := (v_cfg->>'list_fee_bp')::int; v_fmin := (v_cfg->>'list_fee_min')::bigint;
  begin
    insert into auth.users (id) values (v_s), (v_b), (v_c), (v_d) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note)
      values (v_s, 'market-wanted §11 probe'), (v_b, 'market-wanted §11 probe'), (v_c, 'market-wanted §11 probe'), (v_d, 'market-wanted §11 probe')
      on conflict (user_id) do nothing;
    foreach v_q in array array[v_s, v_b, v_c, v_d] loop
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      for i in 0 .. case when v_q in (v_s, v_b) then 1 else 0 end loop
        v := public.hr_create_character(i);
        if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(a): hr_create_character(%) refused: %', i, v; end if;
      end loop;
      perform public.hr_purse_move(v_q, 1000000, 0);
    end loop;
    update public.player_state set level_xp = 100000000 where user_id in (v_s, v_b, v_c);   -- the market's Level (hr_market_eligible)
    update public.hr_market_config set enabled = true;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    -- two plain listable items (no town good, sellable), each with room for a few prices inside its band
    select m.item_id, m.floor_each, m.ceiling_each into v_x, v_xf, v_xc from public.hr_market_items m
     where m.listable and m.floor_each between 2 and 1000 and m.ceiling_each >= m.floor_each + 100
       and not exists (select 1 from public.hr_trade_recipes t where t.face = m.item_id) and public.hr_loot_plan_refusal(m.item_id, 'sell') is null
     order by m.item_id limit 1;
    select m.item_id, m.floor_each, m.ceiling_each into v_y, v_yf, v_yc from public.hr_market_items m
     where m.listable and m.floor_each between 2 and 1000 and m.ceiling_each >= m.floor_each + 100 and m.item_id <> v_x
       and not exists (select 1 from public.hr_trade_recipes t where t.face = m.item_id) and public.hr_loot_plan_refusal(m.item_id, 'sell') is null
     order by m.item_id limit 1;
    if v_x is null or v_y is null then raise exception 'VERIFY(a): no two plain listable items to probe with'; end if;
    m1 := v_xf + 5; m2 := v_xf + 3; ym := v_yf + 4;
    insert into public.account_bank (user_id, item_id, qty) values (v_s, v_x, 50), (v_s, v_y, 50);
    v_p0 := jsonb_build_object('purses', (select jsonb_object_agg(w.user_id::text, w.gold) from public.account_wallet w where w.user_id in (v_s, v_b, v_c, v_d)));
    -- the probes' rows carry the transaction's clock (now()), which a long apply leaves seconds behind the wall clock: the window opens there
    v_t0 := now() - interval '1 second';

    -- (a) the order's refusals
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    if public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 10, v_xf - 1)->>'error' is distinct from 'price_below_shop'
       or public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 10, v_xc + 1)->>'error' is distinct from 'price_above_cap'
       or public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, (v_cfg->>'max_qty')::bigint, v_xc)->>'error' is distinct from 'order_too_large'
       or public.hr_market_want_place(v_b, 0, gen_random_uuid(), 'no_such_item_here', 1, 10)->>'error' is distinct from 'not_tradeable'
       or public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 0, m1)->>'error' is distinct from 'bad_qty'
       or public.hr_market_want_place(v_s, 0, gen_random_uuid(), v_x, 10, m1)->>'error' is distinct from 'forbidden_impersonation' then
      raise exception 'VERIFY(a): an order refusal answered otherwise'; end if;
    update public.hr_market_config set enabled = false;
    if public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 10, m1)->>'error' is distinct from 'market_closed' then
      raise exception 'VERIFY(a): a closed market took an order'; end if;
    update public.hr_market_config set enabled = true;
    perform set_config('request.jwt.claim.sub', v_d::text, true);
    if public.hr_market_want_place(v_d, 0, gen_random_uuid(), v_x, 10, m1)->>'error' is distinct from 'market_locked' then
      raise exception 'VERIFY(a): an account under the market''s Level placed an order'; end if;
    if exists (select 1 from public.market_wanted where user_id in (v_b, v_d))
       or exists (select 1 from public.player_ledger where user_id in (v_b, v_d) and kind = 'trade') then
      raise exception 'VERIFY(a): a refused order moved something'; end if;

    -- (b) an order rests
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v_g := public.hr_purse_of(v_b);
    v := public.hr_market_want_place(v_b, 0, v_k1, v_x, 10, m1);
    v_w1 := (v->'wanted'->>'id')::uuid;
    v_fee := greatest(v_fmin, ceil(10 * m1 * v_fbp / 10000.0)::bigint);
    if coalesce(v->>'ok', '') <> 'true' or v_w1 is null or (v->'wanted'->>'held')::bigint <> 10 * m1 or (v->'wanted'->>'fee')::bigint <> v_fee
       or v ? 'bought_now' or public.hr_purse_of(v_b) <> v_g - 10 * m1 - v_fee
       or (select held from public.market_wanted where id = v_w1) <> 10 * m1
       or (select count(*) from public.player_ledger where user_id = v_b and intent = 'market_want:' || v_x || ':10:' || m1 and gold = -(10 * m1 + v_fee)) <> 1 then
      raise exception 'VERIFY(b): the order did not rest as written: %', v - 'state'; end if;
    v := public.hr_market_want_place(v_b, 0, v_k1, v_x, 10, m1);
    if coalesce(v->>'replayed', '') <> 'true' or public.hr_purse_of(v_b) <> v_g - 10 * m1 - v_fee
       or (select count(*) from public.market_wanted where user_id = v_b) <> 1 then
      raise exception 'VERIFY(b): a replayed order key moved something'; end if;
    update public.hr_market_config set max_wanted = 1;
    if public.hr_market_want_place(v_b, 1, gen_random_uuid(), v_y, 1, ym)->>'error' is distinct from 'too_many_wanted' then
      raise exception 'VERIFY(b): the open-order cap did not hold'; end if;
    update public.hr_market_config set max_wanted = (v_cfg->>'max_wanted')::int;
    if (public.hr_market_item(v_b, 0, v_x)->'bids'->>'orders')::int <> 0 then raise exception 'VERIFY(b): an owner reads its own order as a bid'; end if;
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    v := public.hr_market_want_place(v_c, 0, gen_random_uuid(), v_x, 5, m2);
    v_w2 := (v->'wanted'->>'id')::uuid;
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    r := public.hr_market_item(v_s, 0, v_x)->'bids';
    if v_w2 is null or (r->>'orders')::int <> 2 or (r->>'qty')::bigint <> 15 or (r->>'best_each')::bigint <> m1
       or r::text like '%' || v_b::text || '%' or r::text like '%' || v_w1::text || '%' then
      raise exception 'VERIFY(b): the item read shows the bids as %', r; end if;
    r := public.hr_market_wants(v_s, 0, array[v_x, v_y]);
    if (r->'wants'->v_x->>'best_each')::bigint <> m1 or (r->'wants'->v_x->>'qty')::bigint <> 15 or r->'wants' ? v_y then
      raise exception 'VERIFY(b): hr_market_wants reads %', r; end if;

    -- (c) a listing arrives and fills first: B's 10 at m1, then C's 2 at m2
    v_g := public.hr_purse_of(v_s);
    v := public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 12, v_xf + 1);
    v_cut := ceil(10 * m1 * v_tax / 10000.0)::bigint + ceil(2 * m2 * v_tax / 10000.0)::bigint;
    if coalesce(v->>'ok', '') <> 'true' or v->'listed'->'listing_id' <> 'null'::jsonb or (v->'listed'->>'qty')::bigint <> 0
       or (v->'listed'->>'fee')::bigint <> 0 or (v->'sold_now'->>'qty')::bigint <> 12
       or (v->'sold_now'->>'gross')::bigint <> 10 * m1 + 2 * m2 or (v->'sold_now'->>'cut')::bigint <> v_cut
       or public.hr_purse_of(v_s) <> v_g + 10 * m1 + 2 * m2 - v_cut then
      raise exception 'VERIFY(c): the arriving listing answered % (purse moved %)', v - 'state', public.hr_purse_of(v_s) - v_g; end if;
    if exists (select 1 from public.market_wanted where id = v_w1) or (select qty_left from public.market_wanted where id = v_w2) <> 3
       or (select held from public.market_wanted where id = v_w2) <> 3 * m2
       or (select qty from public.account_bank where user_id = v_b and item_id = v_x) <> 10
       or (select qty from public.account_bank where user_id = v_c and item_id = v_x) <> 2
       or (select qty from public.account_bank where user_id = v_s and item_id = v_x) <> 38
       or exists (select 1 from public.market_listings where user_id = v_s)
       or (select count(*) from public.market_sales where seller_user_id = v_s and wanted_id in (v_w1, v_w2) and listing_id is not null) <> 2
       or (select qty from public.market_item_daily where item_id = v_x and day = (now() at time zone 'UTC')::date) is distinct from 12::bigint
       or (select count(*) from public.player_ledger where user_id = v_b and intent like 'market\_want\_fill:' || v_w1 || ':10' and gold = 10 * m1) <> 1
       or (select count(*) from public.player_ledger where user_id = v_b and intent like 'market\_buy:want:' || v_w1 || ':10' and gold = -10 * m1) <> 1
       or (select count(*) from public.player_ledger where user_id = v_s and intent like 'market\_sold:%' and at >= v_t0) <> 2
       or (select count(*) from public.player_ledger where user_id = v_s and intent like 'market\_list:%' and gold = 0) <> 1 then
      raise exception 'VERIFY(c): the fills did not land as written'; end if;

    -- (d) a listing fills part: C's 3 at m2, the rest (2) is listed and pays its fee on the rest
    v := public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 5, v_xf + 1);
    v_l := (v->'listed'->>'listing_id')::uuid;
    v_fee := greatest(v_fmin, ceil(2 * (v_xf + 1) * v_fbp / 10000.0)::bigint);
    if coalesce(v->>'ok', '') <> 'true' or v_l is null or (v->'listed'->>'qty')::bigint <> 2 or (v->'listed'->>'fee')::bigint <> v_fee
       or (v->'sold_now'->>'qty')::bigint <> 3 or exists (select 1 from public.market_wanted where id = v_w2)
       or (select qty from public.market_listings where id = v_l) <> 2 or (select qty_listed from public.market_listings where id = v_l) <> 5
       or (select fee from public.market_listings where id = v_l) <> v_fee then
      raise exception 'VERIFY(d): a part fill answered %', v - 'state'; end if;

    -- (e) an order arrives and fills at the ask: one unit from the resting listing, nothing rests
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v_g := public.hr_purse_of(v_b);
    v := public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 1, m1);
    if coalesce(v->>'ok', '') <> 'true' or v->'wanted'->'id' <> 'null'::jsonb or (v->'bought_now'->>'qty')::bigint <> 1
       or (v->'bought_now'->>'gross')::bigint <> v_xf + 1 or public.hr_purse_of(v_b) <> v_g - (v_xf + 1)
       or (select qty from public.market_listings where id = v_l) <> 1 or (select qty from public.account_bank where user_id = v_b and item_id = v_x) <> 11
       or exists (select 1 from public.market_wanted where user_id = v_b) then
      raise exception 'VERIFY(e): an arriving order answered %', v - 'state'; end if;

    -- (f) self-trade: S's order never takes S's own listing; S's listing never fills S's own order
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    v := public.hr_market_want_place(v_s, 1, gen_random_uuid(), v_x, 3, m1);
    v_w3 := (v->'wanted'->>'id')::uuid;
    if v_w3 is null or v ? 'bought_now' or (select qty from public.market_listings where id = v_l) <> 1 then
      raise exception 'VERIFY(f): an order took its own account''s listing: %', v - 'state'; end if;
    v := public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 2, v_xf + 1);
    if v ? 'sold_now' or (v->'listed'->>'qty')::bigint <> 2 or (select qty_left from public.market_wanted where id = v_w3) <> 3 then
      raise exception 'VERIFY(f): a listing filled its own account''s order: %', v - 'state'; end if;
    v := public.hr_market_want_cancel(v_s, 0, gen_random_uuid(), v_w3);   -- another hero of the account may cancel it
    if coalesce(v->>'ok', '') <> 'true' or (v->'cancelled'->>'refunded')::bigint <> 3 * m1 then raise exception 'VERIFY(f): the owner''s cancel answered %', v - 'state'; end if;

    -- (g) reserved: B's order on Y rests; S's listing of Y reserved for B never fills it; B's next order never takes that listing
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_y, 3, ym);
    v_w1 := (v->'wanted'->>'id')::uuid;
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    v := public.hr_market_place(v_s, 0, null, gen_random_uuid(), 'storage', v_y, 2, v_yf + 1, v_b);
    if coalesce(v->>'ok', '') <> 'true' or v ? 'sold_now' or (select qty_left from public.market_wanted where id = v_w1) <> 3 then
      raise exception 'VERIFY(g): a reserved listing filled an order: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_market_want_place(v_b, 1, gen_random_uuid(), v_y, 1, ym);
    if v ? 'bought_now' or v->'wanted'->'id' = 'null'::jsonb then raise exception 'VERIFY(g): an order took a reserved listing: %', v - 'state'; end if;
    perform public.hr_market_want_cancel(v_b, 1, gen_random_uuid(), (v->'wanted'->>'id')::uuid);

    -- (h) the day's cap: with B's spend one unit short, S's open listing of Y skips B's order and rests whole
    update public.hr_market_config set max_spend_per_day = (select coalesce(sum(-gold), 0) from public.player_ledger
      where user_id = v_b and gold <> 0 and at >= public.hr_utc_day_start(now()) and kind = 'trade' and intent like 'market\_buy:%') + ym - 1;
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    v := public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_y, 1, v_yf + 1);
    if coalesce(v->>'ok', '') <> 'true' or v ? 'sold_now' or (v->'listed'->>'qty')::bigint <> 1 or (select qty_left from public.market_wanted where id = v_w1) <> 3 then
      raise exception 'VERIFY(h): an order over its buyer''s day filled: %', v - 'state'; end if;
    update public.hr_market_config set max_spend_per_day = (v_cfg->>'max_spend_per_day')::bigint;

    -- (i) Dispatch: S's hero 0 sells 5 Y; B's order (3 at ym, above the bid) takes 3 first; C's order AT the bid takes none; the shop the rest
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    v := public.hr_market_want_place(v_c, 0, gen_random_uuid(), v_y, 2, v_yf);
    v_w2 := (v->'wanted'->>'id')::uuid;
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_s, 0, v_y, 5)
      on conflict (user_id, slot, item_id) do update set qty = 5;
    v := public.hr_loot_rule_set(0, v_y, 'sell', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(i): the sell plan was refused: %', v - 'state'; end if;
    v_g := public.hr_purse_of(v_s);
    v := public.hr_loot_dispatch(0, gen_random_uuid());
    v_cut := ceil(3 * ym * v_tax / 10000.0)::bigint;
    if coalesce(v->>'ok', '') <> 'true' or (v->'to_players'->v_y->>'qty')::bigint <> 3 or (v->'to_players'->v_y->>'gold')::bigint <> 3 * ym - v_cut
       or (v->'sold'->>'units')::bigint <> 2 or (v->'sold'->>'gold')::bigint <> 2 * v_yf
       or public.hr_purse_of(v_s) <> v_g + 3 * ym - v_cut + 2 * v_yf
       or exists (select 1 from public.market_wanted where id = v_w1) or (select qty_left from public.market_wanted where id = v_w2) <> 2
       or exists (select 1 from public.player_inventory where user_id = v_s and slot = 0 and item_id = v_y)
       or (select qty from public.account_bank where user_id = v_b and item_id = v_y) <> 3
       or (select count(*) from public.player_ledger where user_id = v_s and intent = 'market_sold:want:' || v_w1 || ':3' and qty = -3) <> 1
       or (select count(*) from public.market_sales where wanted_id = v_w1 and listing_id is null and qty = 3) <> 1 then
      raise exception 'VERIFY(i): Dispatch answered % (purse moved %)', v, public.hr_purse_of(v_s) - v_g; end if;

    -- (j) cancel and expiry: held back exactly, the fee kept; a second cancel is gone; another account's is not_yours
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    if public.hr_market_want_cancel(v_b, 0, gen_random_uuid(), v_w2)->>'error' is distinct from 'not_yours' then
      raise exception 'VERIFY(j): another account cancelled an order'; end if;
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    v_g := public.hr_purse_of(v_c);
    v := public.hr_market_want_cancel(v_c, 0, gen_random_uuid(), v_w2);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_purse_of(v_c) <> v_g + 2 * v_yf or exists (select 1 from public.market_wanted where id = v_w2)
       or public.hr_market_want_cancel(v_c, 0, gen_random_uuid(), v_w2)->>'error' is distinct from 'gone'
       or (select count(*) from public.player_ledger where user_id = v_c and intent = 'market_want_cancel:' || v_w2 and gold = 2 * v_yf) <> 1 then
      raise exception 'VERIFY(j): the cancel answered %', v - 'state'; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 10, m1);   -- takes S's three open units of X, rests 7
    v_w4 := (v->'wanted'->>'id')::uuid;
    if (v->'bought_now'->>'qty')::bigint <> 3 or (select qty_left from public.market_wanted where id = v_w4) <> 7 then
      raise exception 'VERIFY(j): the order before the sweep answered %', v - 'state'; end if;
    update public.market_wanted set expires_at = now() - interval '1 second' where id = v_w4;
    v_g := public.hr_purse_of(v_b);
    v_n := public.hr_market_expire(200, v_b);
    if v_n <> 1 or public.hr_purse_of(v_b) <> v_g + 7 * m1 or exists (select 1 from public.market_wanted where id = v_w4)
       or (select count(*) from public.player_ledger where user_id = v_b and intent = 'market_want_expire:' || v_w4 and gold = 7 * m1 and meta->>'reason' = 'expired') <> 1 then
      raise exception 'VERIFY(j): the sweep returned % (purse moved %)', v_n, public.hr_purse_of(v_b) - v_g; end if;

    -- (k) pieces both ways
    select t.trait_id into v_trait from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    select b.floor_ask, b.ceiling_ask into v_pf, v_pc from public.hr_market_piece_band('rare', 60, jsonb_build_array(jsonb_build_object('id', v_trait, 'rank', 1))) b;
    execute ins into v_p1 using v_s, 0, (select min(b.item_id) from public.hr_item_slots b where b.equip_slot = 'body'), jsonb_build_array(jsonb_build_object('id', v_trait, 'rank', 1)), v_ins, 1, v_drop;
    execute ins into v_p2 using v_s, 0, (select min(b.item_id) from public.hr_item_slots b where b.equip_slot = 'body'), jsonb_build_array(jsonb_build_object('id', v_trait, 'rank', 1)), v_ins, 2, v_drop;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    if public.hr_market_want_piece_place(v_b, 0, gen_random_uuid(), 'no_such_slot', array[v_trait], 1, 'rare', v_pf)->'detail'->>'field' is distinct from 'slot'
       or public.hr_market_want_piece_place(v_b, 0, gen_random_uuid(), 'ring', array[v_trait], 1, 'rare', v_pf)->'detail'->>'field' is distinct from 'traits'
       or public.hr_market_want_piece_place(v_b, 0, gen_random_uuid(), 'body', array[v_trait], 9, 'rare', v_pf)->'detail'->>'field' is distinct from 'min_rank'
       or public.hr_market_want_piece_place(v_b, 0, gen_random_uuid(), 'body', array[v_trait], 1, 'signature', v_pf)->'detail'->>'field' is distinct from 'rarity'
       or public.hr_market_want_piece_place(v_b, 0, gen_random_uuid(), 'body', array[v_trait], 1, 'rare', public.hr_piece_store_bid('rare', 1, 1) - 1)->>'error' is distinct from 'price_below_shop' then
      raise exception 'VERIFY(k): a piece order refusal answered otherwise'; end if;
    v := public.hr_market_want_piece_place(v_b, 0, gen_random_uuid(), 'body', array[v_trait], 1, 'rare', v_pf + 100);
    v_w1 := (v->'wanted'->>'id')::uuid;
    if v_w1 is null or (select held from public.market_wanted where id = v_w1) <> v_pf + 100 then raise exception 'VERIFY(k): the piece order did not rest: %', v - 'state'; end if;
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    r := public.hr_market_piece_wants(v_s, 0, array[v_p1, v_p2]);
    if (r->'wants'->v_p1::text->>'best')::bigint <> v_pf + 100 then raise exception 'VERIFY(k): hr_market_piece_wants reads %', r; end if;
    v_g := public.hr_purse_of(v_s);
    v := public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_p1, v_pf);
    v_cut := ceil((v_pf + 100) * v_tax / 10000.0)::bigint;
    if coalesce(v->>'ok', '') <> 'true' or v->'listed'->'listing_id' <> 'null'::jsonb or (v->'sold_now'->>'gross')::bigint <> v_pf + 100
       or public.hr_purse_of(v_s) <> v_g + v_pf + 100 - v_cut
       or (select user_id from public.trait_pieces where id = v_p1) <> v_b or (select found_slot from public.trait_pieces where id = v_p1) <> 0
       or (select escrow from public.trait_pieces where id = v_p1) is not null or exists (select 1 from public.market_wanted where id = v_w1)
       or (select count(*) from public.market_piece_sales where piece_id = v_p1 and wanted_id = v_w1 and listing_id is null) <> 1 then
      raise exception 'VERIFY(k): an arriving piece answered % (purse moved %)', v - 'state', public.hr_purse_of(v_s) - v_g; end if;
    v := public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_p2, v_pf + 10);
    v_l := (v->'listed'->>'listing_id')::uuid;
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    v_g := public.hr_purse_of(v_c);
    v := public.hr_market_want_piece_place(v_c, 0, gen_random_uuid(), 'body', null, 1, 'rare', v_pf + 50);
    if v_l is null or coalesce(v->>'ok', '') <> 'true' or v->'wanted'->'id' <> 'null'::jsonb or (v->'bought_now'->>'gross')::bigint <> v_pf + 10
       or public.hr_purse_of(v_c) <> v_g - (v_pf + 10) or (select user_id from public.trait_pieces where id = v_p2) <> v_c
       or exists (select 1 from public.market_piece_listings where id = v_l) then
      raise exception 'VERIFY(k): an arriving piece order answered %', v - 'state'; end if;

    -- (l) conservation: the probes' purses and their orders' held moved by exactly -(fees) - (cuts) + the shop's gold
    if exists (select 1 from public.market_wanted where held::numeric <> qty_left::numeric * max_each::numeric) then
      raise exception 'VERIFY(l): an order holds other than qty_left x max_each'; end if;
    v_g := (select sum(w.gold) from public.account_wallet w where w.user_id in (v_s, v_b, v_c, v_d))
         + (select coalesce(sum(w.held), 0) from public.market_wanted w where w.user_id in (v_s, v_b, v_c, v_d))
         - (select sum(x.value::bigint) from jsonb_each_text(v_p0->'purses') x);
    v_fee := (select coalesce(sum((l.meta->>'fee')::bigint), 0) from public.player_ledger l
               where l.user_id in (v_s, v_b, v_c, v_d) and l.at >= v_t0 and l.kind = 'trade'
                 and (l.intent like 'market\_want:%' or l.intent like 'market\_list:%'));
    v_cut := (select coalesce(sum(s.tax), 0) from public.market_sales s where s.seller_user_id in (v_s, v_b, v_c, v_d) and s.at >= v_t0)
           + (select coalesce(sum(s.tax), 0) from public.market_piece_sales s where s.seller_user_id in (v_s, v_b, v_c, v_d) and s.at >= v_t0);
    v_held0 := (select coalesce(sum(l.gold), 0) from public.player_ledger l where l.user_id in (v_s, v_b, v_c, v_d) and l.at >= v_t0 and l.intent like 'vendor\_sell%');
    if v_g <> -v_fee - v_cut + v_held0 or v_cut <= 0 or v_fee <= 0 or v_held0 <= 0 then
      raise exception 'VERIFY(l): gold moved % (fees %, cuts %, the shop %)', v_g, v_fee, v_cut, v_held0; end if;

    raise exception using errcode = 'HRM69', message = 'market-wanted §11 complete - rolling back';
  exception when sqlstate 'HRM69' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);

  -- (m) the bodies, the grants, nothing leaked, the switches and the config as they were
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_want_cancel(uuid,integer,uuid,uuid)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_wants(uuid,integer,text[])', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_piece_wants(uuid,integer,uuid[])', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_piece_meets(jsonb,text,text,jsonb)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_piece_fill(uuid,integer,uuid,integer,uuid,bigint,uuid,uuid,text)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_wanted_immutable()', 'execute')
                 or has_table_privilege(g.r, 'public.market_wanted', 'select, insert, update, delete')) then
    raise exception 'VERIFY(m): a verb, a helper or the table is reachable by a client role'; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_engine')
     and (not has_function_privilege('hr_engine', 'public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)', 'execute')
       or not has_function_privilege('hr_engine', 'public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)', 'execute')
       or not has_function_privilege('hr_engine', 'public.hr_market_want_cancel(uuid,integer,uuid,uuid)', 'execute')
       or not has_function_privilege('hr_engine', 'public.hr_market_wants(uuid,integer,text[])', 'execute')
       or not has_function_privilege('hr_engine', 'public.hr_market_piece_wants(uuid,integer,uuid[])', 'execute')
       or has_function_privilege('hr_engine', 'public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)', 'execute')
       or has_function_privilege('hr_engine', 'public.hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)', 'execute')
       or has_function_privilege('hr_engine', 'public.hr_market_piece_fill(uuid,integer,uuid,integer,uuid,bigint,uuid,uuid,text)', 'execute')
       or has_table_privilege('hr_engine', 'public.market_wanted', 'select, insert, update, delete')) then
    raise exception 'VERIFY(m): the engine misses a verb, or reaches a helper or the table'; end if;
  if not exists (select 1 from pg_class where oid = 'public.market_wanted'::regclass and relrowsecurity)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'market_wanted') then
    raise exception 'VERIFY(m): market_wanted without RLS, or with a policy'; end if;
  if (select count(*) from pg_trigger where not tgisinternal and tgenabled <> 'D' and tgrelid = 'public.market_wanted'::regclass
        and tgname in ('trg_market_wanted_immutable', 'trg_market_wanted_gate', 'hr_gm_wall')) <> 3 then
    raise exception 'VERIFY(m): the immutability, the gate or the wall is not armed on market_wanted'; end if;
  -- the stacks' sweep keeps the shape 2027-01-12-market-account.sql §9 (c) refused to install without: try, skip, delete arbitrates
  declare v_txt text := (select prosrc from pg_proc where oid = 'public.hr_market_expire(integer,uuid)'::regprocedure); p_try int; p_skip int; p_del int;
  begin
    p_try  := strpos(v_txt, 'if not pg_try_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_c.user_id::text, 0)) then continue; end if;');
    p_skip := strpos(v_txt, 'perform 1 from public.market_listings where id = v_c.id for update skip locked;');
    p_del  := strpos(v_txt, 'delete from public.market_listings where id = v_c.id returning * into v_row;');
    if not (p_try > 0 and p_skip > p_try and p_del > p_skip) or v_txt ~ 'pg_advisory_xact_lock\(' then
      raise exception 'VERIFY(m): hr_market_expire must TRY the Storage lock, skip a locked row and let the delete arbitrate (% % %)', p_try, p_skip, p_del; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id in (v_s, v_b, v_c, v_d)) or exists (select 1 from public.market_wanted where user_id in (v_s, v_b, v_c, v_d))
     or exists (select 1 from public.trait_pieces where user_id in (v_s, v_b, v_c, v_d))
     or exists (select 1 from public.market_sales where seller_user_id in (v_s, v_b, v_c, v_d) or buyer_user_id in (v_s, v_b, v_c, v_d))
     or exists (select 1 from public.player_ledger where user_id in (v_s, v_b, v_c, v_d)) or exists (select 1 from public.player_intents where user_id in (v_s, v_b, v_c, v_d)) then
    raise exception 'VERIFY(m): §11 LEAKED a probe row'; end if;
  if (select jsonb_object_agg(key, enabled) from public.hr_flags where key in ('trait_pieces', 'closed_mode')) is distinct from v_flags
     or (select to_jsonb(c) from public.hr_market_config c) is distinct from v_cfg then
    raise exception 'VERIFY(m): a switch or the market''s config moved'; end if;
  raise notice 'market-wanted: an order rests with its gold held, fills on arrival both ways at the resting price, takes Dispatch''s Sell units above the shop''s bid, never trades with its own account or a reserved listing, skips at the day''s cap, refunds exactly on a cancel or an expiry, conserves gold; all green';
end $$;
