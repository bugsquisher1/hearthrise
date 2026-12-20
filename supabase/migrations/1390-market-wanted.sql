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

-- THE RECEIPTS NAME THE ORDER A FILL CAME FROM. A Dispatch fill has no listing, so a stack receipt names a listing, an order or both.
alter table public.market_sales add column if not exists wanted_id uuid;
alter table public.market_sales alter column listing_id drop not null;
alter table public.market_piece_sales add column if not exists wanted_id uuid;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.market_sales'::regclass and conname = 'market_sales_from') then
    alter table public.market_sales add constraint market_sales_from check (listing_id is not null or wanted_id is not null);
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

