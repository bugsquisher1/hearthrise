-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1269-market-pieces.sql — A RARE, VERY RARE OR SIGNATURE TRADES ON THE WEIGHHOUSE AS ITSELF: LISTED AS A SELL
--   LISTING OF COUNT ONE THAT NAMES THE PIECE, THE PIECE HELD ON ITS OWN ROW, BOUGHT AT THE LOCKED PRICE, EVERY GATE AND CAP THE STACKS
--   HAVE (lane/market-pieces, backend-architect, 2026-12-15; 13-market.md 2.3 and 3, the designer's rulings; 13-security-list.md S-117).
--
-- STATUS: supabase/migration-notes/1269-market-pieces.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 1269-market-pieces-piece-value-catalogue.generated.sql (the piece's book
--   value it prices the ceiling with; name order puts it first). Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §12 self-check.
--
-- ── HOW IT PLAYS ─────────────────────────────────────────────────────────────
-- A Rare that dropped for the wrong build is no longer dead. In the Weighhouse a free Rare, Very Rare or Signature of the account goes up
-- at a price between what the store pays for it and its ceiling, for the same 1% fee the stacks pay. Another account finds it under its
-- slot and rarity, cheapest first, reads its base, item Level, Traits and ranks, Signature and where it was found, and buys it in one
-- press. The gold, less the 4% cut, lands in the seller's purse at once, online or not; the piece lands in the buyer's pieces, unworn.
-- Nobody sees who sold it. Unsold, it comes back free when the listing ends; the seller can take it back at any time.
--
-- ── THE SHAPE: ONE MARKET, A SECOND KIND OF LISTING ─────────────────────────
-- A piece is ONE server row (trait_pieces, 1071), never a stack, so it cannot ride market_listings (item_id, qty) without every stack verb,
-- read and trigger learning to tell the two apart: one forgotten `piece_id is null` in a stack path and a listed Rare is bought as its plain
-- base (a minted base, a stranded piece). So the piece listing is its own table, and the MARKET is shared where the rules say it is:
--   · ONE book of caps per account. Open listings count both tables (hr_market_place is restated to read the piece table too, and the piece
--     verb reads both), under the account's Storage lock that every list of the account takes. New listings a day, gold spent a day and
--     proceeds a day are the stacks' own ledger reads: a piece's rows are journalled in the market's vocabulary, so those reads count
--     them with no restatement (market_list:piece:<piece>:<ask>, market_buy:<listing>:1:<max>:piece, market_sold:<listing>:1).
--   · ONE key vocabulary. The idempotency key of a piece list IS a market list key (its source is 'piece'), of a piece buy a market buy key
--     (count 1, delivered to 'piece'), so hr_press_decided, History, the refusal journal and tools/economy-watch read them as what they are.
--   · ONE cancel, ONE expiry sweep, ONE History: hr_market_cancel takes a piece listing id, hr_market_expire returns pieces too,
--     hr_market_mine lists them in `pieces` beside the stacks and its History rows carry the piece.
--   · The stack verbs and reads are UNTOUCHED: hr_market_buy, hr_market_list, browse, item, the offers, the Storage room and the price
--     history never see a piece (a piece listing id is `gone` to hr_market_buy), and a piece's sale never prints a price on its base's line.
--
-- ── THE CONTRACT (engine-only; supabase/functions/hr-accrue/market.js is the only caller) ──
-- TABLE market_piece_listings (server only: RLS on, no policy, every client role revoked): the listing. id · piece_id -> trait_pieces
--   (UNIQUE: a piece is listed once; on delete cascade: a piece a catalogue cut deletes takes its listing) · user_id -> auth.users (the
--   ACCOUNT, on delete cascade) · slot (the listing hero, provenance) · piece_slot, rarity (the piece's, copied for the browse index; a held
--   piece cannot change, every piece verb refuses `piece_escrowed`) · ask (1..1e9) · fee (>= 1, burned) · posted_at · expires_at (only
--   ever earlier). Immutable but for expires_at (trg_market_piece_listing_immutable). Eligibility (hr_market_listing_gate) and the Game
--   Master's wall (hr_gm_wall_guard) on insert, as market_listings.
-- TABLE market_piece_sales (server only, append-only in practice, pruned at 180 days with market_sales): the receipt and the ONLY place both
--   accounts of a piece sale are named. listing_id, piece_id (no foreign key: the receipt outlives the piece), seller and buyer (account,
--   hero), the piece's class (base, piece_slot, rarity, item_level, top_rank: the comparables guide's seam, a later wave), gold_gross = gold_net
--   + tax (a constraint), same_network (hr_market_same_network, stamped by the buy), at. The buyer's eligibility (hr_market_sale_gate) and the
--   wall on insert, as market_sales.
-- trait_pieces.escrow = 'market' while listed (1071's reserved column; the trait_pieces_escrow_unworn check holds). Every piece verb
--   already refuses a held piece: wear (hr_apply's equip op), the store sale, carry-over, the give (piece_escrowed).
-- hr_market_piece_band(rarity, item_level, traits) -> (floor_ask, ceiling_ask)   owner-only: the store's price for the piece
--   (hr_piece_store_bid, hr_piece_sell's own) to least(1e9, greatest(ceiling_min, ceiling_mult x V)), V = hr_piece_book (the piece's book
--   value, 13-market 3.2): the stacks' rule on a piece. null where the catalogue prices none.
-- hr_market_piece_list(p_user, p_slot, p_intent_id, p_piece, p_ask) -> envelope || { listed: { listing_id, piece, ask, fee, expires_at } }
-- hr_market_piece_buy(p_user, p_slot, p_intent_id, p_listing_id, p_max) -> envelope || { bought: { listing_id, piece, ask, gold_gross, cut } }
--   p_max only refuses (price_above_max); the buyer pays the LOCKED listing's ask. The piece's row moves: user_id := the buyer, found_slot :=
--   the buying hero (as the give names the receiving hero), escrow := null, never worn. Its give seats end (a sold piece leaves its finder).
--   Proceeds go to the seller's purse in the same transaction: no collect step (13-market 5 #8). Temper and imbuements stay on the hero.
-- hr_market_pieces(p_user, p_slot, p_piece_slot, p_rarity, p_after, p_limit) -> { ok, pieces: [row], next, rules }   the open piece
--   listings, cheapest first, then by listing id; p_piece_slot and p_rarity filter; p_after is the `next` of the page before; a page is
--   1..50 (default 50). ROW: { listing_id, ask, expires_at, mine, piece: { base, slot, rarity, il, traits: [{ id, rank }], signature,
--   ground, depth } }. No account, hero, name or piece id of the seller (`mine` marks the caller's own).
-- hr_market_cancel (RESTATED): a piece listing id takes the piece branch: the delete is the arbiter, the piece comes back free
--   -> envelope || { cancelled: { listing_id, piece, to: 'pieces' } }. The stack branch is the old body's, line for line.
-- hr_market_expire (RESTATED): after the stacks' loop, the piece listings past their time (or whose rarity the catalogue no longer prices)
--   come back free; skip-locked, never waits.
-- hr_market_mine (RESTATED): + `pieces` [{ id, ask, fee, listed_by, posted_at, expires_at, piece: { id, base, slot, rarity, il, traits,
--   signature, ground, depth } }]; each History row + `piece` (null for a stack); today.open counts both kinds.
-- hr_market_place (RESTATED): its open-listings count reads both tables (MARKET-PIECES). Nothing else moves.
-- market_sales_prune (RESTATED): prunes market_piece_sales on the same 180 days.
--
-- ── ERROR TAXONOMY (each new code marked NEW; every other is 2027-01-12's or a piece verb's) ──
--   list:   forbidden_impersonation, not_signed_in, missing_intent_id, bad_slot, bad_request {detail.field 'piece'}, bad_price,
--           intent_mismatch, intent_in_flight, replayed:true, market_closed, closed, pieces_dark (1072's), rate_limited, no_character,
--           unknown_piece {piece} (not the account's, or none), piece_worn {worn}, piece_escrowed {escrow} (listed already, or held),
--           not_tradeable {why:'no_price'}, price_below_shop {floor}, price_above_cap {ceiling}, listing_too_large {max_gross},
--           too_many_listings {limit}, list_daily_cap {used, limit}, market_locked {min_level, min_skill_level}, insufficient_gold {have, need}
--   buy:    forbidden_impersonation, not_signed_in, missing_intent_id, bad_slot, gone (no listing id), bad_price, intent_mismatch,
--           intent_in_flight, replayed:true, market_closed, closed, pieces_dark, rate_limited, gone, own_listing,
--           price_above_max {ask} (routing: detail.ask; locked: top-level ask), no_character, expired, listing_moved (unreachable,
--           recorded), not_tradeable {why:'no_price'}, piece_twin (the buying hero holds a piece of that very kill: buy with another hero),
--           trade_too_large {gross, max_gross}, market_spend_daily_cap {used, need, limit}, market_proceeds_daily_cap {need, limit},
--           insufficient_gold {have, need}, market_locked
--   cancel: 2027-01-12's codes; a piece listing answers `gone` (taken, expired, cancelled) and `not_yours` as a stack's does.
--   browse: the read gate's (forbidden_impersonation, not_signed_in, bad_slot, closed, rate_limited), market_closed, pieces_dark,
--           bad_request {detail.field 'slot' | 'rarity' | 'after'}
--   NEW to the market: pieces_dark, unknown_piece, piece_worn, piece_escrowed, piece_twin (the piece verbs' own words, 1072 / 1267).
--
-- ── THE LOCK ORDER (2027-01-12's, extended; the settle's is hero -> purse) ──
--   list:   (0) the 'market' rate counter (a leaf) -> (1) the acting hero (hr_hunt_lock) -> (2) the account's Storage lock
--           ('hr:depot:<account>', every list of the account, stacks and pieces, so the open and daily counts are one) -> (3) the piece
--           row FOR UPDATE -> (4) the new listing row (insert) -> (5) the account's purse (the fee), LAST.
--   buy:    (0) -> (1) the buying hero (the twin probe and found_slot are read under it) -> (3') the listing row FOR UPDATE -> (3) the piece
--           row FOR UPDATE -> its give seats (delete) -> (5) both purses in user order, LAST. After (5) only rows already held are written
--           (the listing's delete, the piece's update, both heroes' rows are not touched: the SELLER'S hero is never locked) plus appends
--           (the ledger, the receipt). No Storage lock: a piece never enters Storage.
--   cancel: (0) -> (1) -> (2) -> the listing row (its delete) -> the piece row. expiry: the listing row then the piece row, each
--           FOR UPDATE SKIP LOCKED: the sweep never waits.
--   AGAINST THE OTHER PIECE VERBS (each locks the piece row LAST of its own locks): wear and the store sale hero -> (sale key) -> piece;
--   the give hero -> give key -> piece -> seats; carry-over hero -> carry key -> Storage -> piece; the company's wear heroes -> Storage ->
--   hr_apply's equip op -> piece. Every one meets a held piece AFTER its row lock and refuses piece_escrowed, never waiting on a market lock.
--   Listing -> piece is the one order both the buy and the cancel take; the list holds the piece and only INSERTS a listing (and refuses
--   on the escrow it reads before that), and lists and cancels of one account serialise on its Storage lock first.
--   AGAINST THE SETTLE (heroes -> purses -> the land, whose seat prune passes over held rows: 1267 FOR UPDATE SKIP LOCKED): the buy takes
--   the buying hero first (a settle holding it finishes first), the seats before any purse, the purses last in user order. A settle never
--   waits on a listing, a held piece or its seats, so no cycle closes through an account's settle and its own market press.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   Two buyers of one piece: the listing row is the arbiter (FOR UPDATE, deleted by the winner): the loser reads `gone`, nothing moves.
--   A buy racing a cancel or the sweep: the same row, the same answer. A list racing a list of the same piece: the piece row lock, then
--   piece_escrowed (and the unique piece_id fences it). Every write carries a client key in player_intents (hr_apply's rules): the replay
--   pre-check FIRST, unlocked (1123's press-key-first), the claim under the locks, the decision stored; a decided key answers it with the
--   current envelope, the same key for another request is intent_mismatch, a key still out is intent_in_flight. No verb reads a hero
--   version (a piece is the account's, not a bag's), so none releases its key: every decision is final. Key names: list
--   market_list:piece:<piece>:<ask>; buy market_buy:<listing>:1:<max>:piece; cancel market_cancel:<listing> (unchanged).
--
-- ── EXPLOIT SURFACE DELTA (ON THE PRE-EA SECURITY LIST: 13-security-list.md S-117) ──
--   Three engine-only verbs (c_engine_allow link 27, derived) and no client RPC, no client grant, no policy. What crosses to another
--   player and why each is bounded: THE PIECE (the seller's own, free, escrowed on its row under its lock; the buyer gets that row, never
--   a copy); THE PRICE (the seller's ask for their own piece, inside the band the server reads from its catalogue under the lock; the buyer
--   pays the LOCKED listing's ask, max only refuses); NO NAME (no read names a seller account, hero or the piece's id before it is yours);
--   THE TIME (now(), the server's). Conserved: buyer -ask, seller +ask - cut, the cut (4%, rounded up) burned; gold_in = 0 on every row.
--   Caps shared with the stacks: 50 open listings, 200 new a day, 2M spent and 2M received a day an account, the 1% fee kept if unsold.
--   A self-buy (any hero of the account) is refused and journalled (the wash signature); a sale between accounts on one network is
--   flagged on its receipt (evidence, never a refusal). A Game Master's walled account neither lists nor buys (the wall's row guard on both
--   tables). RESIDUAL (the review's): a piece listed at its floor is a gift of the store's price a day up to the account caps, the same
--   as a reserved stack listing at its floor (S-38); a compromised hr-accrue can name any account inside those caps, as on every engine verb.
--
-- ── COST AT 100x (2,000 accounts) ───────────────────────────────────────────
--   market_piece_listings <= 50 an account with the stacks (one count): ~100 k rows at the very worst, ~120 B each; the realistic stock is
--   the Rares nobody wears, a few a company. market_piece_sales: one ~200 B row a sale, pruned at 180 days. The ledger: list 1 row, buy 2
--   rows, cancel or expiry 1 row (aggregates of a press, never a tick). The sweep: one indexed range read of the piece listings past their
--   time every 5 minutes, <= 200 a run. The browse: one index range (piece_slot, rarity, ask, id), <= 51 rows and their pieces by primary
--   key, on the 'market_read' bucket. Nothing on the settle path: a piece's escrow is a column the settle never reads (a held piece is unworn).
--
-- ── REVERSIBLE ──────────────────────────────────────────────────────────────
--   Cancel every piece listing first (each comes back free), then restate the five bodies from their §0 pins (hr_market_place:
--   1092-market-reserved.sql + 1123-market-key-first.sql; hr_market_cancel and hr_market_expire: 2027-01-12-market-account.sql;
--   hr_market_mine: 1092-market-reserved.sql; market_sales_prune: 2026-08-17-market-v2.sql), the detector from 1129-gm-wall-shared.sql,
--   and drop the three verbs, the band, the trigger function and the two tables.
-- EDGE: hr-accrue market.js (market_piece_list, market_piece_buy, market_pieces). Apply BEFORE the edge deploy: an older engine never calls
--   the new verbs, and the restated cancel and mine answer an older client as before (a new key only). CLIENT: the client lane's.
-- AFTER APPLYING (Coordinator): live-hash-drift --live --write (the five restated bodies, the three verbs, the band, the trigger function,
--   the detector); flip this note to APPLIED.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_r record; v_src text;
begin
  if to_regclass('public.market_listings') is null or to_regclass('public.market_sales') is null or to_regclass('public.hr_market_config') is null
     or to_regclass('public.trait_pieces') is null or to_regclass('public.trait_piece_seats') is null or to_regclass('public.player_intents') is null
     or to_regclass('public.player_ledger') is null or to_regclass('public.hr_piece_value_hours') is null then
    raise exception 'PRECONDITION: the account market (2027-01-12), the pieces (1071), the give (1267) or the piece price (1072) is missing'; end if;
  if to_regprocedure('public.hr_piece_store_bid(text,integer,integer)') is null or to_regprocedure('public.hr_piece_book(text,integer,integer)') is null then
    raise exception 'PRECONDITION: the piece price and book value (1269-market-pieces-piece-value-catalogue.generated.sql) first'; end if;
  if to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null or to_regprocedure('public.hr_purse_lock(uuid)') is null
     or to_regprocedure('public.hr_purse_of(uuid)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_admitted(uuid)') is null or to_regprocedure('public.hr_flag_on(text)') is null
     or to_regprocedure('public.hr_rate_ok(uuid,text,integer,interval)') is null or to_regprocedure('public.hr_rate_over(uuid,text)') is null
     or to_regprocedure('public.hr_rate_sample_weight(bigint)') is null or to_regprocedure('public.hr_reject(text,jsonb)') is null
     or to_regprocedure('public.hr_record_rejection(uuid,integer,text,text,jsonb,bigint)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null
     or to_regprocedure('public.hr_market_read_gate(uuid,integer,text)') is null or to_regprocedure('public.hr_market_rules()') is null
     or to_regprocedure('public.hr_market_eligible(uuid)') is null or to_regprocedure('public.hr_market_same_network(uuid,uuid)') is null
     or to_regprocedure('public.hr_market_listing_gate()') is null or to_regprocedure('public.hr_market_sale_gate()') is null
     or to_regprocedure('public.hr_gm_wall_guard()') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a primitive this file is built from is missing (purse, hero lock, closed mode, switches, rate, rejections, envelope, the market''s gates, the wall, the detector)'; end if;
  -- THE PINS: each restated body is the chain-end image it was derived from (measured on the replay of origin/main add761d755, 2026-12-15),
  -- or this file's own (a second apply: its MARKET-PIECES marker). Anything else means another file moved it: re-derive and re-pin.
  for v_r in select * from (values
    ('public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', 'a082af66c7b02e7827bc12e601ce1458', '1092-market-reserved.sql + 1123-market-key-first.sql'),
    ('public.hr_market_cancel(uuid,integer,uuid,uuid)', '071c61e8b61869f961021cfe40cf26ec', '2027-01-12-market-account.sql'),
    ('public.hr_market_expire(integer,uuid)', '9066e00fb35342b94970bff5bb556729', '2027-01-12-market-account.sql'),
    ('public.hr_market_mine(uuid,integer)', 'effd16fd6e55c1f30f1deea69edd8a0c', '1092-market-reserved.sql'),
    ('public.market_sales_prune(interval)', 'a0ffbe2079e2c9e01c9379c871b529dd', '2026-08-17-market-v2.sql'),
    ('public.hr_assert_grant_hygiene(boolean)', '1d7b551f96f62932740fcefbfe73c866', '1129-gm-wall-shared.sql (link 26)')
  ) t(sig, pre, src) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(v_r.sig));
    if v_src is null then raise exception 'PIN: % is missing', v_r.sig; end if;
    if md5(v_src) is distinct from v_r.pre and position('MARKET-PIECES (1269-market-pieces.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither %''s image (%) nor this file''s own (md5 %): another file moved it; re-derive and re-pin',
        v_r.sig, v_r.src, left(v_r.pre, 8), md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE TWO TABLES (server only) ──────────────────────────────────────────
-- THE LISTING. The piece is held on its own row (trait_pieces.escrow = 'market'); this row names it, its price and its life.
create table if not exists public.market_piece_listings (
  id          uuid primary key default gen_random_uuid(),
  piece_id    uuid not null unique references public.trait_pieces (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,   -- the ACCOUNT that owns it
  slot        int  not null check (slot between 0 and 5),                   -- the hero that listed it (provenance only)
  piece_slot  text not null check (piece_slot ~ '^[a-z0-9_]{1,32}$'),     -- the piece's equip slot (the browse's filter)
  rarity      text not null check (rarity in ('rare', 'very_rare', 'signature')),
  ask         bigint not null check (ask > 0 and ask <= 1000000000),
  fee         bigint not null check (fee >= 1),
  posted_at   timestamptz not null default now(),
  expires_at  timestamptz not null                                          -- the server's now() + listing_ttl_h; only ever earlier
);
create index if not exists market_piece_listings_browse_idx  on public.market_piece_listings (piece_slot, rarity, ask, id);
create index if not exists market_piece_listings_price_idx   on public.market_piece_listings (ask, id);
create index if not exists market_piece_listings_account_idx on public.market_piece_listings (user_id, posted_at);
create index if not exists market_piece_listings_expiry_idx  on public.market_piece_listings (expires_at);
comment on table public.market_piece_listings is
  '1269-market-pieces.sql: a single piece on the Weighhouse, a sell listing of count one that names the piece (13-market 2.3). The piece is held '
  'on its own row (trait_pieces.escrow = ''market''). Written ONLY by hr_market_piece_list / hr_market_piece_buy / hr_market_cancel / '
  'hr_market_expire; no client role can read it.';

-- THE RECEIPT: the ONLY place both accounts of a piece sale are named. No client role can read it.
create table if not exists public.market_piece_sales (
  id             bigint generated always as identity primary key,
  listing_id     uuid   not null,
  piece_id       uuid   not null,                 -- no foreign key: the receipt outlives the piece
  seller_user_id uuid   not null,
  seller_slot    int    not null,
  buyer_user_id  uuid   not null,
  buyer_slot     int    not null,
  base           text   not null,
  piece_slot     text   not null,
  rarity         text   not null,
  item_level     int    not null,
  top_rank       int    not null,
  gold_gross     bigint not null check (gold_gross >= 0),
  tax            bigint not null check (tax >= 0),
  gold_net       bigint not null check (gold_net >= 0),
  same_network   boolean not null default false,
  at             timestamptz not null default now(),
  constraint market_piece_sales_conserved check (gold_gross = gold_net + tax),
  constraint market_piece_sales_two check (seller_user_id <> buyer_user_id)
);
create index if not exists market_piece_sales_seller_idx  on public.market_piece_sales (seller_user_id, at desc);
create index if not exists market_piece_sales_buyer_idx   on public.market_piece_sales (buyer_user_id, at desc);
create index if not exists market_piece_sales_class_idx   on public.market_piece_sales (piece_slot, rarity, at desc);
create index if not exists market_piece_sales_at_idx      on public.market_piece_sales (at);
comment on table public.market_piece_sales is
  '1269-market-pieces.sql: one row a piece sold on the Weighhouse, the piece''s class, the gross, the cut and the net, and the same-network '
  'flag. The ONLY place both accounts are named. Written ONLY by hr_market_piece_buy; pruned at 180 days (market_sales_prune). No client role.';

do $mig$
declare t text; v_seq text;
begin
  foreach t in array array['market_piece_listings', 'market_piece_sales'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
    if exists (select 1 from pg_roles where rolname = 'hr_engine') then execute format('revoke all on table public.%I from hr_engine', t); end if;
    if exists (select 1 from pg_roles where rolname = 'hr_tick') then execute format('revoke all on table public.%I from hr_tick', t); end if;
  end loop;
  v_seq := pg_get_serial_sequence('public.market_piece_sales', 'id');
  execute format('revoke all on sequence %s from public, anon, authenticated, service_role', v_seq);
end $mig$;

-- THE LISTING IS IMMUTABLE BUT FOR ITS EXPIRY (which only moves earlier): a piece listing is count one, so nothing else ever changes.
create or replace function public.hr_market_piece_listing_immutable()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- MARKET-PIECES (1269-market-pieces.sql): the buy, the routing reads and the History trust every column but the expiry.
  if new.id is distinct from old.id or new.piece_id is distinct from old.piece_id or new.user_id is distinct from old.user_id
     or new.slot is distinct from old.slot or new.piece_slot is distinct from old.piece_slot or new.rarity is distinct from old.rarity
     or new.ask is distinct from old.ask or new.fee is distinct from old.fee or new.posted_at is distinct from old.posted_at then
    raise exception 'market_piece_listings: only expires_at (earlier) may change after insert' using errcode = '42501';
  end if;
  if new.expires_at > old.expires_at then
    raise exception 'market_piece_listings.expires_at only moves earlier' using errcode = '42501';
  end if;
  return new;
end $fn$;
revoke execute on function public.hr_market_piece_listing_immutable() from public, anon, authenticated, service_role;
drop trigger if exists trg_market_piece_listing_immutable on public.market_piece_listings;
create trigger trg_market_piece_listing_immutable
  before update on public.market_piece_listings
  for each row execute function public.hr_market_piece_listing_immutable();
-- THE STACKS' OWN GATES, the same functions on the same column names: the account's eligibility on a listing (market_locked), the buyer's
-- on a sale, and the Game Master's wall on both (a walled account neither lists nor buys, whatever path writes the row).
create or replace trigger trg_market_piece_listing_gate before insert on public.market_piece_listings
  for each row execute function public.hr_market_listing_gate();
create or replace trigger hr_gm_wall before insert on public.market_piece_listings
  for each row execute function public.hr_gm_wall_guard('user_id');
create or replace trigger trg_market_piece_sale_gate before insert on public.market_piece_sales
  for each row execute function public.hr_market_sale_gate();
create or replace trigger hr_gm_wall before insert on public.market_piece_sales
  for each row execute function public.hr_gm_wall_guard('seller_user_id', 'buyer_user_id');

-- ── §2 THE BAND: what the server lets a piece be listed at ───────────────────
create or replace function public.hr_market_piece_band(p_rarity text, p_item_level int, p_traits jsonb, out floor_ask bigint, out ceiling_ask bigint)
language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_top int; v_book bigint; v_min bigint; v_mult int;
begin
  -- MARKET-PIECES (1269-market-pieces.sql): the floor is what the store pays for this piece (hr_piece_store_bid, hr_piece_sell's own price),
  -- the ceiling the stacks' rule on the piece's book value: least(1e9, greatest(ceiling_min, ceiling_mult x V)), V = hr_piece_book
  -- (13-market 3.2). Both from the server's catalogue; null (not tradeable) where it prices none. The rank is the piece's highest Trait's.
  v_top := (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(coalesce(p_traits, '[]'::jsonb)) t);
  floor_ask := public.hr_piece_store_bid(p_rarity, p_item_level, v_top);
  v_book := public.hr_piece_book(p_rarity, p_item_level, v_top);
  select c.ceiling_min, c.ceiling_mult into v_min, v_mult from public.hr_market_config c;
  if floor_ask is null or v_book is null or v_min is null then floor_ask := null; ceiling_ask := null; return; end if;
  ceiling_ask := least(1000000000::numeric, greatest(v_min::numeric, v_book::numeric * v_mult))::bigint;
end $fn$;
revoke execute on function public.hr_market_piece_band(text, int, jsonb) from public, anon, authenticated, service_role;

-- ── §3 THE LIST ──────────────────────────────────────────────────────────────
create or replace function public.hr_market_piece_list(p_user uuid, p_slot int, p_intent_id uuid, p_piece uuid, p_ask bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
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
begin
  -- MARKET-PIECES (1269-market-pieces.sql): one free Rare, Very Rare or Signature of the account goes on the Weighhouse at its owner's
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
       and kind = 'trade' and intent like 'market\_list:%';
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
                       then jsonb_build_object('ok', true, 'listed', v_out->'listed') else v_out end
   where user_id = v_uid and intent_id = p_intent_id;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $fn$;

-- ── §4 THE BUY ───────────────────────────────────────────────────────────────
create or replace function public.hr_market_piece_buy(p_user uuid, p_slot int, p_intent_id uuid, p_listing_id uuid, p_max bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_rate constant int := 60;
  v_uid   uuid;
  v_role  text;
  v_slot  int := coalesce(p_slot, 0);
  v_cfg   public.hr_market_config%rowtype;
  v_route_user uuid; v_route_ask bigint;
  v_row   public.market_piece_listings%rowtype;
  v_p     public.trait_pieces%rowtype;
  v_ver   bigint;
  v_floor bigint; v_ceil bigint; v_top int;
  v_gross bigint; v_cut bigint; v_net bigint;
  v_day0  timestamptz; v_spent bigint; v_recv bigint;
  v_bpurse bigint; v_spurse bigint;
  v_was   jsonb;
  v_prev  jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out   jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  -- MARKET-PIECES (1269-market-pieces.sql): one listed piece of ANOTHER account, at the LOCKED listing's ask (p_max only refuses). The
  -- piece's row moves to the buyer, unworn and free; the seller is paid now, less the cut; the stacks' caps, gates and journal.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_listing_id is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  if p_max is null or p_max <= 0 or p_max > 1000000000 then return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;

  -- THE REPLAY PRE-CHECK, FIRST (1123's press-key-first), ahead of the routing read: a buy deleted its listing, so its retry is
  -- "replayed", never "gone". The key is a market buy key of count 1 delivered to 'piece'.
  v_intent := 'market_buy:' || p_listing_id::text || ':1:' || p_max::text || ':piece';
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

  select * into v_cfg from public.hr_market_config;
  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- ROUTING READ, unlocked (owner and ask are immutable): the refusals that need no lock.
  select l.user_id, l.ask into v_route_user, v_route_ask from public.market_piece_listings l where l.id = p_listing_id;
  if v_route_user is null then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'routing'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  -- THE SAME ACCOUNT, ANY HERO: the account moves its own pieces between its heroes for free, so a self-buy is only a fake price.
  -- Journalled every time: it is the wash signature.
  if v_route_user = v_uid then
    perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'own_listing', jsonb_build_object('listing', p_listing_id, 'piece', true));
    return jsonb_build_object('ok', false, 'error', 'own_listing');
  end if;
  if v_route_ask > p_max then
    return jsonb_build_object('ok', false, 'error', 'price_above_max', 'detail', jsonb_build_object('ask', v_route_ask));
  end if;

  -- (1) THE LOCKS, the header's order: the buying hero (found_slot and the twin probe are read under it), then the listing row. The
  --     seller's hero is never locked; no Storage lock (a piece never enters Storage).
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  select * into v_row from public.market_piece_listings where id = p_listing_id for update;
  if v_row.id is null then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'locked'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  if v_row.user_id <> v_route_user or v_row.user_id = v_uid then
    -- Unreachable (the owner column is immutable: the trigger, and §12): refused and recorded as an incident.
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'listing_moved', jsonb_build_object('listing', p_listing_id));
    return jsonb_build_object('ok', false, 'error', 'listing_moved');
  end if;
  if v_row.expires_at <= now() then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'expired', jsonb_build_object('listing', p_listing_id),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  -- (2) THE CLAIM, under the locks.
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
    -- (3) THE PRICE IS THE LOCKED ROW'S.
    if v_row.ask > p_max then perform public.hr_reject('price_above_max', jsonb_build_object('ask', v_row.ask)); end if;
    -- (4) THE PIECE, under its row lock: still the seller's, still held for this listing, never worn (unreachable otherwise: every piece
    --     verb refuses a held piece; recorded as an incident).
    select * into v_p from public.trait_pieces where id = v_row.piece_id for update;
    if v_p.id is null or v_p.user_id <> v_row.user_id or v_p.escrow is distinct from 'market' or v_p.worn_slot is not null then
      perform public.hr_reject('listing_moved', jsonb_build_object('listing', p_listing_id));
    end if;
    -- (5) THE CATALOGUE, re-read under the lock: a piece the server no longer prices is not sold (the sweep returns it).
    select b.floor_ask, b.ceiling_ask into v_floor, v_ceil from public.hr_market_piece_band(v_p.rarity, v_p.item_level, v_p.traits) b;
    if v_floor is null then perform public.hr_reject('not_tradeable', jsonb_build_object('why', 'no_price')); end if;
    -- (6) ONE PIECE OF A KILL A HERO (trait_pieces_kill_once): the buying hero must not hold a piece of the very kill this one dropped from.
    if exists (select 1 from public.trait_pieces q
                where q.instance_id = v_p.instance_id and q.user_id = v_uid and q.found_slot = v_slot
                  and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit) then
      perform public.hr_reject('piece_twin', jsonb_build_object('piece', v_p.id));
    end if;
    -- (7) THE ARITHMETIC, bounded before any cast; the cut rounds UP (the sink).
    if v_row.ask > v_cfg.max_gross then
      perform public.hr_reject('trade_too_large', jsonb_build_object('gross', v_row.ask, 'max_gross', v_cfg.max_gross));
    end if;
    v_gross := v_row.ask;
    v_cut   := ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint;
    v_net   := v_gross - v_cut;
    v_top   := (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(v_p.traits) t);
    v_was   := jsonb_build_object('id', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                  'signature', v_p.signature, 'il', v_p.item_level, 'ground', v_p.hunt_id, 'depth', v_p.depth);
    -- (8) A SOLD PIECE LEAVES ITS FINDER: its give seats end (1267), taken BEFORE the purses (rows locked after them are only held ones).
    delete from public.trait_piece_seats where piece_id = v_p.id;
    -- (9) BOTH PURSES, IN USER ORDER, LAST (two different accounts by construction).
    perform public.hr_purse_lock(least(v_uid, v_row.user_id));
    perform public.hr_purse_lock(greatest(v_uid, v_row.user_id));
    -- (10) THE PER-ACCOUNT DAILY GOLD CAPS, the stacks' own reads under both purse locks (a piece's rows are market_buy / market_sold).
    v_day0 := public.hr_utc_day_start(now());
    select coalesce(sum(-gold), 0) into v_spent from public.player_ledger
     where user_id = v_uid and gold <> 0 and at >= v_day0 and kind = 'trade' and intent like 'market\_buy:%';
    if v_spent + v_gross > v_cfg.max_spend_per_day then
      perform public.hr_reject('market_spend_daily_cap',
        jsonb_build_object('used', v_spent, 'need', v_gross, 'limit', v_cfg.max_spend_per_day));
    end if;
    select coalesce(sum(gold), 0) into v_recv from public.player_ledger
     where user_id = v_row.user_id and gold <> 0 and at >= v_day0 and kind = 'trade' and intent like 'market\_sold:%';
    if v_recv + v_net > v_cfg.max_proceeds_per_day then
      perform public.hr_reject('market_proceeds_daily_cap', jsonb_build_object('need', v_net, 'limit', v_cfg.max_proceeds_per_day));
    end if;
    -- (11) THE BUYER PAYS, from the account purse; its journal row states the purse after.
    v_bpurse := public.hr_purse_move(v_uid, -v_gross, 0);
    if v_bpurse is null then
      perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_gross));
    end if;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_p.base, null, -v_gross, 0, 0, 0, 0,
       case when v_gross <> 0 then v_bpurse end,
       jsonb_build_object('listing', p_listing_id, 'each', v_row.ask, 'qty', 1, 'deliver', 'piece', 'transfer', true, 'piece', v_was));
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    -- (12) THE SELLER IS PAID NOW, into the account purse (online or not, no collect step). Its row names the listing hero (provenance)
    --      and never the buying account.
    v_spurse := public.hr_purse_move(v_row.user_id, v_net, 0);
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_row.user_id, v_row.slot, 'trade', 'market_sold:' || p_listing_id::text || ':1', v_p.base, null, v_net, 0, 0, 0, 0,
       case when v_net <> 0 then v_spurse end,
       jsonb_build_object('listing', p_listing_id, 'each', v_row.ask, 'qty', 1, 'cut', v_cut, 'transfer', true, 'piece', v_was));
    -- (13) THE LISTING IS CONSUMED and THE PIECE MOVES: both rows held since (1) and (4). The row itself changes owner: found by the buying
    --      hero (as the give names the receiving hero), free, unworn. Temper and imbuements stay on the seller's heroes' slots.
    delete from public.market_piece_listings where id = p_listing_id;
    update public.trait_pieces set escrow = null, user_id = v_uid, found_slot = v_slot where id = v_p.id;
    -- (14) THE RECEIPT: the ONLY place both accounts are named (no client grant); the buyer's eligibility and the wall fire on it.
    insert into public.market_piece_sales
      (listing_id, piece_id, seller_user_id, seller_slot, buyer_user_id, buyer_slot, base, piece_slot, rarity, item_level, top_rank,
       gold_gross, tax, gold_net, same_network)
    values
      (p_listing_id, v_p.id, v_row.user_id, v_row.slot, v_uid, v_slot, v_p.base, v_p.slot, v_p.rarity, v_p.item_level, v_top,
       v_gross, v_cut, v_net, public.hr_market_same_network(v_row.user_id, v_uid));

    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('bought', jsonb_build_object(
                  'listing_id', p_listing_id, 'piece', v_p.id, 'ask', v_row.ask, 'gold_gross', v_gross, 'cut', v_cut));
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

  -- No hero version is read, so no answer releases its key: every decision is final.
  update public.player_intents
     set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                       then jsonb_build_object('ok', true, 'bought', v_out->'bought') else v_out end
   where user_id = v_uid and intent_id = p_intent_id;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $fn$;

-- ── §5 THE BROWSE ────────────────────────────────────────────────────────────
create or replace function public.hr_market_pieces(p_user uuid, p_slot int, p_piece_slot text default null, p_rarity text default null,
                                                   p_after text default null, p_limit int default 50)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_g jsonb; v_uid uuid; v_lim int := least(50, greatest(1, coalesce(p_limit, 50)));
  v_after_ask bigint; v_after_id uuid; v_rows jsonb; v_n int; v_next text;
begin
  -- MARKET-PIECES (1269-market-pieces.sql): the open piece listings, cheapest first (then by listing id), filtered by the piece's equip slot
  -- and rarity, a page at a time. Each row is the piece as a buyer needs it and nothing of its seller: no account, hero, name or piece id.
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_pieces');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  if p_piece_slot is not null and p_piece_slot !~ '^[a-z0-9_]{1,32}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'slot')); end if;
  if p_rarity is not null and p_rarity not in ('rare', 'very_rare', 'signature') then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'rarity')); end if;
  -- THE CURSOR: '<ask>_<listing id, 32 hex>', the `next` of the page before (catalogue-shaped, so the edge's reader passes it untouched).
  if p_after is not null then
    if p_after !~ '^[0-9]{1,10}_[0-9a-f]{32}$' then
      return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'after')); end if;
    v_after_ask := split_part(p_after, '_', 1)::bigint;
    v_after_id  := split_part(p_after, '_', 2)::uuid;
  end if;
  -- one row past the page tells whether a next page exists (no empty last page)
  select coalesce(jsonb_agg(jsonb_build_object(
           'listing_id', x.id, 'ask', x.ask, 'expires_at', x.expires_at, 'mine', x.user_id = v_uid,
           'piece', jsonb_build_object('base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'il', p.item_level, 'traits', p.traits,
                                       'signature', p.signature, 'ground', p.hunt_id, 'depth', p.depth))
           order by x.ask, x.id) filter (where x.rn <= v_lim), '[]'::jsonb),
         count(*)::int,
         max(x.ask::text || '_' || replace(x.id::text, '-', '')) filter (where x.rn = v_lim)
    into v_rows, v_n, v_next
    from (select l.*, row_number() over (order by l.ask, l.id) as rn
            from public.market_piece_listings l
           where l.expires_at > now()
             and (p_piece_slot is null or l.piece_slot = p_piece_slot)
             and (p_rarity is null or l.rarity = p_rarity)
             and (v_after_ask is null or (l.ask, l.id) > (v_after_ask, v_after_id))
           order by l.ask, l.id
           limit v_lim + 1) x
    join public.trait_pieces p on p.id = x.piece_id;
  if v_n <= v_lim then v_next := null; end if;
  return jsonb_build_object('ok', true, 'pieces', v_rows, 'next', v_next, 'rules', public.hr_market_rules());
end $fn$;

-- ── §6 hr_market_place RESTATED WHOLE (1092's body with 1123's splice, the replay's text; §0 pins it): ONE line moves, the open count
--    reads the piece listings too, so the account's max_listings is one cap across both kinds. Nothing else moves. ──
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

  -- ══ THE PROTECTED BLOCK ═══════════════════════════════════════════════
  begin
    -- (a) THE VERSION, on the bag verb: a delta computed against an older bag is refused.
    if p_source = 'bag' and (p_version is null or p_version <> v_ver) then
      perform public.hr_reject('version_conflict', jsonb_build_object('version', v_ver));
    end if;
    -- (b) THE PER-ACCOUNT CAPS, read under the Storage lock (every list of this account
    --     inserts under it), so four heroes listing at once see one count.
    --     MARKET-PIECES (1269-market-pieces.sql): open listings are ONE count across the stacks and the pieces (both lists take this lock).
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
       and kind = 'trade' and intent like 'market\_list:%';
    if v_today >= v_cfg.max_lists_per_day then
      perform public.hr_reject('list_daily_cap', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day));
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
      perform public.hr_reject('storage_no_room',
        jsonb_build_object('cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid)));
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
    -- (f) THE LISTING: the account owns it, the hero is provenance, the clock is the server's.
    --     MARKET-RESERVED (1091): and, for a reserved listing, the one account that may buy it.
    insert into public.market_listings (user_id, slot, source, item_id, qty, qty_listed, ask_each, fee, expires_at, reserved_for)
    values (v_uid, v_slot, p_source, p_item_id, p_qty, p_qty, p_ask_each, v_fee,
            now() + make_interval(hours => v_cfg.listing_ttl_h), p_for)
    returning id, expires_at into v_id, v_exp;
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
       || case when p_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);

    -- THE DECISION (its caller adds the envelope).
    v_out := jsonb_build_object('ok', true, 'listed', jsonb_build_object(
                  'listing_id', v_id, 'item_id', p_item_id, 'qty', p_qty, 'ask_each', p_ask_each,
                  'fee', v_fee, 'source', p_source, 'expires_at', v_exp)
                  || case when p_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);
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
                         then jsonb_build_object('ok', true, 'listed', v_out->'listed') else v_out end
     where user_id = v_uid and intent_id = p_intent_id;
  end if;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $function$;

-- ── §7 hr_market_cancel RESTATED WHOLE (2027-01-12-market-account.sql's body, the replay's text; §0 pins it): a piece listing id takes the
--    piece branch (MARKET-PIECES); the stack branch is the old body's, line for line. Same signature, same grant (hr_engine). ──
CREATE OR REPLACE FUNCTION public.hr_market_cancel(p_user uuid, p_slot integer, p_intent_id uuid, p_listing_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_rate constant int := 60;
  v_uid  uuid;
  v_role text;
  v_slot int := coalesce(p_slot, 0);
  v_owner uuid;
  v_ver  bigint;
  v_row  public.market_listings%rowtype;
  v_piece boolean := false;                        -- MARKET-PIECES (1269-market-pieces.sql): a piece listing id
  v_prow public.market_piece_listings%rowtype;
  v_p    public.trait_pieces%rowtype;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_cancel', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_listing_id is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  -- A cancel runs whatever the switch says: an owner can always take their goods back.
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_cancel', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- THE REPLAY PRE-CHECK precedes the routing read: a successful cancel deletes the listing,
  -- so a retry must be answered "replayed", not "gone" (v2's M6 finding).
  v_intent := 'market_cancel:' || p_listing_id::text;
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

  -- ROUTING READ, unlocked (the owner column is immutable): fail fast and confirm the owner.
  select l.user_id into v_owner from public.market_listings l where l.id = p_listing_id;
  -- MARKET-PIECES (1269-market-pieces.sql): a listing id the stacks do not hold may be a piece listing's; the same owner rule, the same answers.
  if v_owner is null then
    select l.user_id into v_owner from public.market_piece_listings l where l.id = p_listing_id;
    v_piece := v_owner is not null;
  end if;
  if v_owner is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  if v_owner <> v_uid then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;

  -- THE LOCKS: the acting hero, then the account's Storage lock (the units come back there).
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
    if v_piece then
    -- MARKET-PIECES (1269-market-pieces.sql): THE PIECE BRANCH. The delete is the arbiter (a buy, the sweep or a racing cancel answers
    -- here with zero rows); the piece comes back FREE to the account's pieces, never to Storage. Lock order: the hero and the
    -- Storage lock above, the listing row (its delete), then the piece row, the buy's order.
    delete from public.market_piece_listings where id = p_listing_id and user_id = v_uid returning * into v_prow;
    if not found then perform public.hr_reject('gone'); end if;
    update public.trait_pieces set escrow = null
     where id = v_prow.piece_id and user_id = v_uid and escrow = 'market'
    returning * into v_p;
    if not found then perform public.hr_reject('listing_moved', jsonb_build_object('listing', p_listing_id)); end if;
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_p.base, null, 0, 0, 0, 0, 0,
       jsonb_build_object('listing', p_listing_id, 'returned', 'pieces', 'reason', 'cancel', 'qty', 1,
                          'listed_by', v_prow.slot, 'fee_kept', v_prow.fee,
                          'piece', jsonb_build_object('id', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity,
                                                      'traits', v_p.traits, 'signature', v_p.signature, 'il', v_p.item_level,
                                                      'ground', v_p.hunt_id, 'depth', v_p.depth)));
    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('cancelled', jsonb_build_object(
                  'listing_id', p_listing_id, 'piece', v_p.id, 'to', 'pieces'));
    else
    -- THE ARBITER: the delete is the read. A buy that took the last unit, the expiry sweep or
    -- a racing cancel answers here with zero rows, and nothing is returned twice.
    delete from public.market_listings where id = p_listing_id and user_id = v_uid returning * into v_row;
    if not found then perform public.hr_reject('gone'); end if;
    -- THE RETURN, to Storage, never refused: its kind was kept free while it was listed.
    insert into public.account_bank as b (user_id, item_id, qty, updated_at)
      values (v_uid, v_row.item_id, v_row.qty, now())
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_row.item_id, v_row.qty, 0, 0, 0, 0, 0,
       jsonb_build_object('listing', p_listing_id, 'returned', 'storage', 'reason', 'cancel',
                          'listed_by', v_row.slot, 'fee_kept', v_row.fee));
    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('cancelled', jsonb_build_object(
                  'listing_id', p_listing_id, 'item_id', v_row.item_id, 'qty', v_row.qty, 'to', 'storage'));
    end if;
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
end $function$;

-- ── §8 hr_market_expire RESTATED WHOLE (2027-01-12-market-account.sql's body, the replay's text; §0 pins it): the stacks' loop unchanged,
--    then the pieces' (MARKET-PIECES). Same signature, owner-only (the cron hr-market-expire calls hr_market_expire(200)). ──
CREATE OR REPLACE FUNCTION public.hr_market_expire(p_limit integer DEFAULT 200, p_only uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_lim int := greatest(1, least(200, coalesce(p_limit, 200)));
  v_c record; v_row public.market_listings%rowtype; v_n int := 0;
  v_prow public.market_piece_listings%rowtype; v_p public.trait_pieces%rowtype;   -- MARKET-PIECES (1269-market-pieces.sql)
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
  -- MARKET-PIECES (1269-market-pieces.sql): the piece listings past their time, or whose rarity the catalogue no longer prices (the band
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
  return v_n;
end $function$;

-- ── §9 hr_market_mine RESTATED WHOLE (1092-market-reserved.sql's body, the replay's text; §0 pins it): + `pieces`, each History row's
--    `piece`, and today's open count across both kinds (MARKET-PIECES). Same signature, same grant (hr_engine). ──
CREATE OR REPLACE FUNCTION public.hr_market_mine(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_g jsonb; v_uid uuid; v_list jsonb; v_hist jsonb; v_day0 timestamptz := public.hr_utc_day_start(now()); v_today jsonb;
  v_pieces jsonb;   -- MARKET-PIECES (1269-market-pieces.sql)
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
  -- MARKET-PIECES (1269-market-pieces.sql): the account's own piece listings, beside the stacks, each with its piece (it is the account's
  -- own: its id is shown here and nowhere a buyer reads).
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'ask', l.ask, 'fee', l.fee, 'listed_by', l.slot,
                  'posted_at', l.posted_at, 'expires_at', l.expires_at,
                  'piece', jsonb_build_object('id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits,
                                              'signature', p.signature, 'il', p.item_level, 'ground', p.hunt_id, 'depth', p.depth))
                  order by l.posted_at desc), '[]'::jsonb)
    into v_pieces
    from (select * from public.market_piece_listings where user_id = v_uid order by posted_at desc limit 100) l
    join public.trait_pieces p on p.id = l.piece_id;
  select coalesce(jsonb_agg(jsonb_build_object('at', h.at, 'hero', h.slot,
                  'what', case split_part(h.intent, ':', 1) when 'market_list' then 'listed' when 'market_buy' then 'bought'
                                when 'market_sold' then 'sold' when 'market_cancel' then 'cancelled' when 'market_expire' then 'returned'
                                when 'market_declined' then 'declined' end,   -- MARKET-RESERVED (1091)
                  'item_id', h.item_id, 'qty', coalesce(h.qty, (h.meta->>'qty')::bigint), 'gold', coalesce(h.gold, 0),
                  'each', coalesce(h.meta->'each', h.meta->'ask_each'), 'fee', h.meta->'fee', 'cut', h.meta->'cut',
                  'deliver', h.meta->'deliver', 'source', h.meta->'source', 'reason', h.meta->'reason',
                  'reserved', h.meta->'reserved',   -- MARKET-RESERVED (1091)
                  'piece', h.meta->'piece') order by h.at desc), '[]'::jsonb)   -- MARKET-PIECES (1269-market-pieces.sql): the piece a row moved, or null
    into v_hist
    from (select at, slot, intent, item_id, qty, gold, meta from public.player_ledger
           where user_id = v_uid and kind = 'trade' and at >= now() - interval '30 days' and intent like 'market\_%'
           order by at desc limit 200) h;
  select jsonb_build_object(
           'open', (select count(*) from public.market_listings where user_id = v_uid)
                   + (select count(*) from public.market_piece_listings where user_id = v_uid),   -- MARKET-PIECES (1269-market-pieces.sql)
           'listed', (select count(*) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_list:%'),
           'spent', (select coalesce(sum(-gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_buy:%'),
           'received', (select coalesce(sum(gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_sold:%'))
    into v_today;
  return jsonb_build_object('ok', true, 'listings', v_list, 'pieces', v_pieces, 'history', v_hist, 'today', v_today, 'rules', public.hr_market_rules(),
                            'locked', not public.hr_market_eligible(v_uid));
end $function$;

-- ── §10 market_sales_prune RESTATED WHOLE (2026-08-17-market-v2.sql's body; §0 pins it): the piece receipts pruned on the same days
--    (MARKET-PIECES). Owner-only, as before. ──
CREATE OR REPLACE FUNCTION public.market_sales_prune(p_older interval DEFAULT '180 days'::interval)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_n int; v_m int;
begin
  delete from public.market_sales
   where at < now() - greatest(interval '31 days', coalesce(p_older, interval '180 days'));
  get diagnostics v_n = row_count;
  -- MARKET-PIECES (1269-market-pieces.sql): the piece receipts on the same days (the cron hr-market-sales-prune).
  delete from public.market_piece_sales
   where at < now() - greatest(interval '31 days', coalesce(p_older, interval '180 days'));
  get diagnostics v_m = row_count;
  return v_n + v_m;
end $function$;

-- ── §11 THE GRANTS: the three verbs are the engine's alone; the band and the trigger function are no role's ──
-- REVOKE FROM PUBLIC FIRST, THEN GRANT (Postgres grants EXECUTE to PUBLIC on every new function; create or replace keeps an ACL, so the
-- restated bodies keep theirs: hr_market_cancel and hr_market_mine hr_engine's, hr_market_place, hr_market_expire and market_sales_prune
-- the owner's). ⚠ IF A CLIENT COULD CALL hr_market_piece_buy IT COULD NAME ANY BUYER: the identity seam answers a non-engine caller as
-- auth.uid(), and no client role is granted it.
do $mig$
declare v_fn text;
begin
  foreach v_fn in array array['public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', 'public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)',
                              'public.hr_market_pieces(uuid,integer,text,text,text,integer)', 'public.hr_market_piece_band(text,integer,jsonb)',
                              'public.hr_market_piece_listing_immutable()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_fn);
    if exists (select 1 from pg_roles where rolname = 'hr_tick') then execute format('revoke all on function %s from hr_tick', v_fn); end if;
    if exists (select 1 from pg_roles where rolname = 'hr_engine') then execute format('revoke all on function %s from hr_engine', v_fn); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    grant execute on function public.hr_market_piece_list(uuid, integer, uuid, uuid, bigint) to hr_engine;
    grant execute on function public.hr_market_piece_buy(uuid, integer, uuid, uuid, bigint) to hr_engine;
    grant execute on function public.hr_market_pieces(uuid, integer, text, text, text, integer) to hr_engine;
  end if;
end $mig$;

-- THE DETECTOR, LINK 27: tools/derive-grant-hygiene.mjs extracts 1129-gm-wall-shared.sql's body (link 26) and INSERTS the three verbs at
-- the head of c_engine_allow, each with its claim. Insertions only: the declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is
-- empty for this link.
revoke execute on function public.hr_assert_grant_hygiene(boolean)
  from public, anon, authenticated, service_role;
-- ⟦DERIVED hr_assert_grant_hygiene — tools/derive-grant-hygiene.mjs, do not hand-edit⟧
-- ⟦/DERIVED hr_assert_grant_hygiene⟧
revoke execute on function public.hr_assert_grant_hygiene(boolean)
  from public, anon, authenticated, service_role;

-- ── §12 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────
-- (a) THE BAND: a Rare's floor is the store's price for it, its ceiling the stacks' rule on its book value.
-- (b) THE LIST'S REFUSALS, each moving nothing: worn, another account's, below the floor, above the ceiling, the pieces dark, the market
--     closed, an account under the market's Level (market_locked).
-- (c) THE LIST: the piece is held on its row, the listing names it, the 1% fee burned from the purse, one market_list:piece row; the
--     same piece again is piece_escrowed; a replayed key moves nothing; the stacks' list counts the piece against max_listings.
-- (d) THE BUY: a self-buy is own_listing, a max under the ask price_above_max, a piece listing id is `gone` to the stack buy; the buyer pays
--     the ask, the seller is paid the ask less the 4% cut (rounded up), the piece is the buyer's (found by the buying hero, free, unworn),
--     the listing gone, one receipt, one ledger row a side; a replay moves nothing, a second buy is gone; a twin of the buying hero's is
--     piece_twin and another hero buys it.
-- (e) CANCEL AND EXPIRY: the piece comes back free; another account's cancel is not_yours.
-- (f) THE READS: the browse row is the piece as a buyer needs it and nothing of its seller; mine lists the account's pieces and its History
--     carries each piece; a bad cursor is bad_request.
-- (g) THE BODIES AND THE GRANTS: the verbs are the engine's alone; the band, the trigger function and both tables no client's; RLS on, no
--     policy; the gates and the wall armed; the detector strict and quiet; no probe row leaked; the switches and the market's config as
--     they were.
do $$
declare
  v_s   constant uuid := '000000c0-0000-4000-a000-000000126901';   -- the seller (heroes 0, 1)
  v_b   constant uuid := '000000c0-0000-4000-a000-000000126902';   -- the buyer (heroes 0, 1)
  v_c   constant uuid := '000000c0-0000-4000-a000-000000126903';   -- an account under the market's Level
  v_ins constant uuid := '000000c0-0000-4000-a000-000000126910';
  v_k1  constant uuid := '000000c0-0000-4000-a000-000000126920';   -- the list key replayed
  v_k2  constant uuid := '000000c0-0000-4000-a000-000000126921';   -- the buy key replayed
  v_flags jsonb; v_cfg jsonb; v jsonb; r jsonb; v_q uuid; i int;
  v_base text; v_p uuid; v_worn uuid; v_vr uuid; v_sig uuid; v_exp uuid; v_twin uuid; v_cp uuid;
  v_l uuid; v_l2 uuid; v_l3 uuid; v_l4 uuid;
  v_floor bigint; v_ceil bigint; v_sp0 bigint; v_bp0 bigint; v_item text; v_item_ask bigint; v_n int;
  v_drop bigint := floor(extract(epoch from now() - interval '30 minutes') * 1000)::bigint;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms) values ($1, $2, $3, ''body'', 60, $4, $5::jsonb, $6, ''mill_cellar'', 0, 3, $7, $8, $9) returning id';
begin
  select jsonb_object_agg(key, enabled) into v_flags from public.hr_flags where key in ('trait_pieces', 'closed_mode');
  select to_jsonb(c) into v_cfg from public.hr_market_config c;
  begin
    insert into auth.users (id) values (v_s), (v_b), (v_c) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_s, 'market-pieces §12 probe'), (v_b, 'market-pieces §12 probe'), (v_c, 'market-pieces §12 probe')
      on conflict (user_id) do nothing;
    foreach v_q in array array[v_s, v_b, v_c] loop
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      for i in 0 .. case when v_q = v_c then 0 else 1 end loop
        v := public.hr_create_character(i);
        if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(a): hr_create_character(%) refused: %', i, v; end if;
      end loop;
      perform public.hr_purse_move(v_q, 1000000, 0);
    end loop;
    update public.player_state set level_xp = 100000000 where user_id in (v_s, v_b);   -- the market's Level (hr_market_eligible)
    update public.hr_market_config set enabled = true, max_listings = 50;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select min(b.item_id) into v_base from public.hr_item_slots b where b.equip_slot = 'body';
    execute ins into v_p    using v_s, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_ins, 1, v_drop;
    execute ins into v_worn using v_s, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_ins, 2, v_drop;
    execute ins into v_vr   using v_s, 1, v_base, 'very_rare', '[{"id": "first_rank", "rank": 2}, {"id": "second_rank", "rank": 1}]', null::text, v_ins, 3, v_drop;
    execute ins into v_sig  using v_s, 0, v_base, 'signature', '[]', 'cairn_belt', v_ins, 4, v_drop;
    execute ins into v_exp  using v_s, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_ins, 5, v_drop;
    execute ins into v_twin using v_b, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_ins, 3, v_drop;   -- the VR's kill, B's hero 0
    execute ins into v_cp   using v_c, 0, v_base, 'rare', '[{"id": "first_rank", "rank": 1}]', null::text, v_ins, 6, v_drop;
    update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = v_worn;

    -- (a) the band
    select b.floor_ask, b.ceiling_ask into v_floor, v_ceil from public.hr_market_piece_band('rare', 60, '[{"id": "first_rank", "rank": 1}]'::jsonb) b;
    if v_floor is distinct from public.hr_piece_store_bid('rare', 60, 1)
       or v_ceil is distinct from least(1000000000::bigint, greatest((v_cfg->>'ceiling_min')::bigint, public.hr_piece_book('rare', 60, 1) * (v_cfg->>'ceiling_mult')::bigint))
       or not (v_floor > 0 and v_floor < v_ceil) then
      raise exception 'VERIFY(a): the Rare''s band reads % .. % (store % book %)', v_floor, v_ceil, public.hr_piece_store_bid('rare', 60, 1), public.hr_piece_book('rare', 60, 1); end if;

    -- (b) the list's refusals
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    if public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_worn, v_floor)->>'error' is distinct from 'piece_worn'
       or public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_twin, v_floor)->>'error' is distinct from 'unknown_piece'
       or public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_p, v_floor - 1)->>'error' is distinct from 'price_below_shop'
       or public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_p, v_ceil + 1)->>'error' is distinct from 'price_above_cap'
       or public.hr_market_piece_list(v_b, 0, gen_random_uuid(), v_p, v_floor)->>'error' is distinct from 'forbidden_impersonation' then
      raise exception 'VERIFY(b): a list refusal answered otherwise'; end if;
    update public.hr_flags set enabled = false where key = 'trait_pieces';
    if public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_p, v_floor)->>'error' is distinct from 'pieces_dark' then
      raise exception 'VERIFY(b): a dark list answered otherwise'; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    update public.hr_market_config set enabled = false;
    if public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_p, v_floor)->>'error' is distinct from 'market_closed' then
      raise exception 'VERIFY(b): a closed market''s list answered otherwise'; end if;
    update public.hr_market_config set enabled = true;
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    if public.hr_market_piece_list(v_c, 0, gen_random_uuid(), v_cp, v_floor)->>'error' is distinct from 'market_locked' then
      raise exception 'VERIFY(b): an account under the market''s Level listed'; end if;
    if exists (select 1 from public.market_piece_listings where user_id in (v_s, v_c))
       or exists (select 1 from public.trait_pieces where user_id in (v_s, v_c) and escrow is not null)
       or exists (select 1 from public.player_ledger where user_id in (v_s, v_c) and kind = 'trade') then
      raise exception 'VERIFY(b): a refused list moved something'; end if;

    -- (c) the list
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    v_sp0 := public.hr_purse_of(v_s);
    v := public.hr_market_piece_list(v_s, 0, v_k1, v_p, 20000);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the list refused %', v - 'pieces'; end if;
    v_l := (v->'listed'->>'listing_id')::uuid;
    if (v->'listed'->>'fee')::bigint <> 200 or (v->'listed'->>'piece')::uuid <> v_p or (v->'listed'->>'ask')::bigint <> 20000
       or public.hr_purse_of(v_s) <> v_sp0 - 200
       or (select escrow from public.trait_pieces where id = v_p) is distinct from 'market'
       or (select count(*) from public.market_piece_listings where id = v_l and piece_id = v_p and user_id = v_s and slot = 0 and piece_slot = 'body'
             and rarity = 'rare' and ask = 20000 and fee = 200 and expires_at > now()) <> 1
       or (select count(*) from public.player_ledger where user_id = v_s and slot = 0 and kind = 'trade'
             and intent = 'market_list:piece:' || v_p || ':20000' and gold = -200 and qty is null and meta->'piece'->>'id' = v_p::text) <> 1 then
      raise exception 'VERIFY(c): the listing, the escrow, the fee or the journal reads wrong'; end if;
    v := public.hr_market_piece_list(v_s, 0, v_k1, v_p, 20000);
    if coalesce(v->>'replayed', '') <> 'true' or public.hr_purse_of(v_s) <> v_sp0 - 200
       or (select count(*) from public.market_piece_listings where user_id = v_s) <> 1 then
      raise exception 'VERIFY(c): a replayed list moved something'; end if;
    if public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_p, 20000)->>'error' is distinct from 'piece_escrowed'
       or public.hr_market_piece_list(v_s, 0, v_k1, v_p, 20001)->>'error' is distinct from 'intent_mismatch' then
      raise exception 'VERIFY(c): the same piece listed twice, or a key reused for another ask'; end if;
    v := public.hr_market_piece_list(v_s, 1, gen_random_uuid(), v_vr, public.hr_piece_store_bid('very_rare', 60, 2) + 1000);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the Very Rare list refused %', v->>'error'; end if;
    v_l2 := (v->'listed'->>'listing_id')::uuid;
    -- ONE COUNT: two pieces open, max_listings 2, the stacks' own list is too_many_listings
    update public.hr_market_config set max_listings = 2;
    select m.item_id, m.floor_each into v_item, v_item_ask from public.hr_market_items m where m.listable and m.floor_each > 0 order by m.item_id limit 1;
    if public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_item, 1, v_item_ask)->>'error' is distinct from 'too_many_listings'
       or public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_sig, public.hr_piece_store_bid('signature', 60, 1))->>'error' is distinct from 'too_many_listings' then
      raise exception 'VERIFY(c): the open listings are not one count across stacks and pieces'; end if;
    update public.hr_market_config set max_listings = 50;

    -- (d) the buy
    if public.hr_market_piece_buy(v_s, 0, gen_random_uuid(), v_l, 20000)->>'error' is distinct from 'own_listing' then
      raise exception 'VERIFY(d): a self-buy answered otherwise'; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v_bp0 := public.hr_purse_of(v_b); v_sp0 := public.hr_purse_of(v_s);
    if public.hr_market_piece_buy(v_b, 0, gen_random_uuid(), v_l, 19999)->>'error' is distinct from 'price_above_max'
       or public.hr_market_buy(v_b, 0, null, gen_random_uuid(), v_l, 1, 20000, 'storage')->>'error' is distinct from 'gone'
       or public.hr_market_piece_buy(v_b, 0, gen_random_uuid(), gen_random_uuid(), 20000)->>'error' is distinct from 'gone' then
      raise exception 'VERIFY(d): a buy refusal answered otherwise'; end if;
    v := public.hr_market_piece_buy(v_b, 0, v_k2, v_l, 25000);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(d): the buy refused %', v->>'error'; end if;
    if (v->'bought'->>'gold_gross')::bigint <> 20000 or (v->'bought'->>'cut')::bigint <> 800 or (v->'bought'->>'piece')::uuid <> v_p
       or public.hr_purse_of(v_b) <> v_bp0 - 20000 or public.hr_purse_of(v_s) <> v_sp0 + 19200 then
      raise exception 'VERIFY(d): the gold did not move as the locked ask says (buyer %, seller %)', public.hr_purse_of(v_b) - v_bp0, public.hr_purse_of(v_s) - v_sp0; end if;
    if (select user_id::text || ':' || found_slot || ':' || coalesce(worn_slot::text, '-') || ':' || coalesce(escrow, '-') from public.trait_pieces where id = v_p)
         <> v_b::text || ':0:-:-'
       or exists (select 1 from public.market_piece_listings where id = v_l)
       or (select count(*) from public.market_piece_sales where listing_id = v_l and piece_id = v_p and seller_user_id = v_s and buyer_user_id = v_b
             and gold_gross = 20000 and tax = 800 and gold_net = 19200 and rarity = 'rare' and top_rank = 1) <> 1
       or (select count(*) from public.player_ledger where user_id = v_b and slot = 0 and kind = 'trade' and intent = 'market_buy:' || v_l || ':1:25000:piece'
             and gold = -20000 and meta->'piece'->>'id' = v_p::text and (meta->>'transfer')::boolean) <> 1
       or (select count(*) from public.player_ledger where user_id = v_s and kind = 'trade' and intent = 'market_sold:' || v_l || ':1'
             and gold = 19200 and (meta->>'cut')::bigint = 800 and meta ? 'piece') <> 1
       or exists (select 1 from public.player_ledger where user_id in (v_s, v_b) and kind = 'trade' and (meta::text like '%' || v_b::text || '%' and user_id = v_s
                    or meta::text like '%' || v_s::text || '%' and user_id = v_b)) then
      raise exception 'VERIFY(d): the piece, the listing, the receipt or the journal reads wrong (or a ledger row names the other account)'; end if;
    if exists (select 1 from jsonb_array_elements(v->'pieces'->'pieces') p where p->>'id' = v_p::text and p->>'escrow' is null) is not true then
      raise exception 'VERIFY(d): the buyer''s envelope does not hold the piece, free'; end if;
    v := public.hr_market_piece_buy(v_b, 0, v_k2, v_l, 25000);
    if coalesce(v->>'replayed', '') <> 'true' or public.hr_purse_of(v_b) <> v_bp0 - 20000
       or (select count(*) from public.market_piece_sales where buyer_user_id = v_b) <> 1 then
      raise exception 'VERIFY(d): a replayed buy moved something'; end if;
    if public.hr_market_piece_buy(v_b, 1, gen_random_uuid(), v_l, 25000)->>'error' is distinct from 'gone' then
      raise exception 'VERIFY(d): a second buy of a sold piece answered otherwise'; end if;
    -- one piece of a kill a hero: B's hero 0 holds the Very Rare's twin; hero 1 buys it
    if public.hr_market_piece_buy(v_b, 0, gen_random_uuid(), v_l2, 1000000000)->>'error' is distinct from 'piece_twin' then
      raise exception 'VERIFY(d): a twin of the buying hero''s piece answered otherwise'; end if;
    v := public.hr_market_piece_buy(v_b, 1, gen_random_uuid(), v_l2, 1000000000);
    if coalesce(v->>'ok', '') <> 'true' or (select user_id::text || ':' || found_slot from public.trait_pieces where id = v_vr) <> v_b::text || ':1' then
      raise exception 'VERIFY(d): another hero''s buy of the twin answered %', v->>'error'; end if;

    -- (e) cancel and expiry
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    v := public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_sig, public.hr_piece_store_bid('signature', 60, 1));
    v_l3 := (v->'listed'->>'listing_id')::uuid;
    v := public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_exp, v_floor);
    v_l4 := (v->'listed'->>'listing_id')::uuid;
    if v_l3 is null or v_l4 is null then raise exception 'VERIFY(e): a list refused'; end if;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    if public.hr_market_cancel(v_b, 0, gen_random_uuid(), v_l3)->>'error' is distinct from 'not_yours' then
      raise exception 'VERIFY(e): another account''s cancel answered otherwise'; end if;
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    v := public.hr_market_cancel(v_s, 1, gen_random_uuid(), v_l3);
    if coalesce(v->>'ok', '') <> 'true' or v->'cancelled'->>'to' is distinct from 'pieces' or (v->'cancelled'->>'piece')::uuid <> v_sig
       or (select coalesce(escrow, '-') || ':' || user_id from public.trait_pieces where id = v_sig) <> '-:' || v_s::text
       or exists (select 1 from public.market_piece_listings where id = v_l3)
       or (select count(*) from public.player_ledger where user_id = v_s and slot = 1 and intent = 'market_cancel:' || v_l3 and meta->>'returned' = 'pieces') <> 1 then
      raise exception 'VERIFY(e): the cancel did not bring the Signature back free (%)', v->>'error'; end if;
    update public.market_piece_listings set expires_at = now() - interval '1 second' where id = v_l4;
    v_n := public.hr_market_expire(200, v_s);
    if v_n <> 1 or (select escrow from public.trait_pieces where id = v_exp) is not null or exists (select 1 from public.market_piece_listings where id = v_l4)
       or (select count(*) from public.player_ledger where user_id = v_s and intent = 'market_expire:' || v_l4 and meta->>'reason' = 'expired') <> 1 then
      raise exception 'VERIFY(e): the sweep returned % (want the expired piece back free)', v_n; end if;

    -- (f) the reads
    v := public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_exp, v_floor + 7);
    v_l4 := (v->'listed'->>'listing_id')::uuid;
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_market_pieces(v_b, 0, 'body', 'rare', null, 50);
    r := v->'pieces'->0;
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v->'pieces') <> 1 or (r->>'listing_id')::uuid <> v_l4 or (r->>'ask')::bigint <> v_floor + 7
       or (r->>'mine')::boolean or v->'next' <> 'null'::jsonb
       or (select array_agg(k order by k) from jsonb_object_keys(r) k) <> array['ask', 'expires_at', 'listing_id', 'mine', 'piece']
       or (select array_agg(k order by k) from jsonb_object_keys(r->'piece') k) <> array['base', 'depth', 'ground', 'il', 'rarity', 'signature', 'slot', 'traits']
       or r::text like '%' || v_s::text || '%' or r::text like '%' || v_exp::text || '%' then
      raise exception 'VERIFY(f): the browse row reads % (want the piece and nothing of its seller)', r; end if;
    if public.hr_market_pieces(v_b, 0, null, 'legendary', null, 50)->>'error' is distinct from 'bad_request'
       or public.hr_market_pieces(v_b, 0, null, null, 'not-a-cursor', 50)->>'error' is distinct from 'bad_request'
       or jsonb_array_length(public.hr_market_pieces(v_b, 0, 'ring', null, null, 50)->'pieces') <> 0 then
      raise exception 'VERIFY(f): a browse filter or cursor answered otherwise'; end if;
    perform set_config('request.jwt.claim.sub', v_s::text, true);
    v := public.hr_market_mine(v_s, 0);
    if jsonb_array_length(v->'pieces') <> 1 or (v->'pieces'->0->>'id')::uuid <> v_l4 or (v->'pieces'->0->'piece'->>'id')::uuid <> v_exp
       or (v->'today'->>'open')::int <> 1
       or not exists (select 1 from jsonb_array_elements(v->'history') h where h->>'what' = 'sold' and h->'piece'->>'id' = v_p::text) then
      raise exception 'VERIFY(f): mine reads %', v - 'history' - 'rules'; end if;

    raise exception using errcode = 'HRM69', message = 'market-pieces §12 complete - rolling back';
  exception when sqlstate 'HRM69' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);

  -- (g) the bodies, the grants, nothing leaked, the switches and the config as they were
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_pieces(uuid,integer,text,text,text,integer)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_piece_band(text,integer,jsonb)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_market_piece_listing_immutable()', 'execute')
                 or has_function_privilege(g.r, 'public.hr_piece_book(text,integer,integer)', 'execute')
                 or has_table_privilege(g.r, 'public.market_piece_listings', 'select, insert, update, delete')
                 or has_table_privilege(g.r, 'public.market_piece_sales', 'select, insert, update, delete')) then
    raise exception 'VERIFY(g): a verb, a helper or a table is reachable by a client role'; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_engine')
     and (not has_function_privilege('hr_engine', 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', 'execute')
       or not has_function_privilege('hr_engine', 'public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)', 'execute')
       or not has_function_privilege('hr_engine', 'public.hr_market_pieces(uuid,integer,text,text,text,integer)', 'execute')
       or has_function_privilege('hr_engine', 'public.hr_market_piece_band(text,integer,jsonb)', 'execute')
       or has_table_privilege('hr_engine', 'public.market_piece_listings', 'select, insert, update, delete')
       or has_table_privilege('hr_engine', 'public.market_piece_sales', 'select, insert, update, delete')) then
    raise exception 'VERIFY(g): the engine misses a verb, or reaches a helper or a table'; end if;
  if not exists (select 1 from pg_class where oid = 'public.market_piece_listings'::regclass and relrowsecurity)
     or not exists (select 1 from pg_class where oid = 'public.market_piece_sales'::regclass and relrowsecurity)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename in ('market_piece_listings', 'market_piece_sales')) then
    raise exception 'VERIFY(g): a table without RLS, or with a policy'; end if;
  if (select count(*) from pg_trigger where not tgisinternal and tgenabled <> 'D'
        and ((tgrelid = 'public.market_piece_listings'::regclass and tgname in ('trg_market_piece_listing_immutable', 'trg_market_piece_listing_gate', 'hr_gm_wall'))
          or (tgrelid = 'public.market_piece_sales'::regclass and tgname in ('trg_market_piece_sale_gate', 'hr_gm_wall')))) <> 5 then
    raise exception 'VERIFY(g): the immutability, a gate or the wall is not armed on the piece tables'; end if;
  if position('market_piece_listings' in (select prosrc from pg_proc where oid = 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)'::regprocedure)) = 0
     or position('market_piece_listings' in (select prosrc from pg_proc where oid = 'public.hr_market_cancel(uuid,integer,uuid,uuid)'::regprocedure)) = 0
     or position('market_piece_listings' in (select prosrc from pg_proc where oid = 'public.hr_market_expire(integer,uuid)'::regprocedure)) = 0
     or position('market_piece_listings' in (select prosrc from pg_proc where oid = 'public.hr_market_mine(uuid,integer)'::regprocedure)) = 0
     or position('market_piece_sales' in (select prosrc from pg_proc where oid = 'public.market_sales_prune(interval)'::regprocedure)) = 0
     or position('market_piece' in (select prosrc from pg_proc where oid = 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)'::regprocedure)) > 0 then
    raise exception 'VERIFY(g): a restated body does not read the pieces, or the stack buy does'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id in (v_s, v_b, v_c)) or exists (select 1 from public.trait_pieces where user_id in (v_s, v_b, v_c))
     or exists (select 1 from public.market_piece_listings where user_id in (v_s, v_b, v_c))
     or exists (select 1 from public.market_piece_sales where seller_user_id in (v_s, v_b, v_c) or buyer_user_id in (v_s, v_b, v_c))
     or exists (select 1 from public.player_ledger where user_id in (v_s, v_b, v_c)) or exists (select 1 from public.player_intents where user_id in (v_s, v_b, v_c)) then
    raise exception 'VERIFY(g): §12 LEAKED a probe row'; end if;
  if (select jsonb_object_agg(key, enabled) from public.hr_flags where key in ('trait_pieces', 'closed_mode')) is distinct from v_flags
     or (select to_jsonb(c) from public.hr_market_config c) is distinct from v_cfg then
    raise exception 'VERIFY(g): a switch or the market''s config moved'; end if;
  raise notice 'market-pieces: a piece lists held on its row inside the server''s band, buys at the locked ask with the cut burned, moves whole to the buyer, comes back free on a cancel or an expiry, shares every cap with the stacks, reads anonymously; all green';
end $$;
