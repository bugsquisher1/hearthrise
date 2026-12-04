-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1092-market-reserved.sql — TRADE BETWEEN PLAYERS: A WEIGHHOUSE LISTING RESERVED FOR ONE NAMED PLAYER.
--
-- STATUS: supabase/migration-notes/1092-market-reserved.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check (§8).
-- ON THE PRE-EA SECURITY LIST: docs/design/redesign/13-security-list.md S-38 (gold and items between two accounts).
--
-- ── THE RULE (docs/design/redesign/13-market.md 2.10, the designer, 2026-11-22; audit 2026-11-29 R-08) ──────
--   "Reserved orders. A sell order can be reserved for one named account or for the clan. Same fees, caps and journal.
--    That is 'list for a friend', and it means no second trade window exists outside the book."
--   So a trade IS a Weighhouse listing with one more column: the account it is reserved for. Only that account sees it
--   and only that account can buy it, through the live market_buy verb, at the listing's own price. Everything else is
--   the book's: the listable rule, the price band (the shop's bid to the ceiling), the 1% listing fee and the 4% cut
--   burned, every per-account cap (open listings, new listings a day, gold spent and received a day), the eligibility
--   gate, the same-network flag, the 7-day life and the expiry back to the seller's Storage. A GIVE is the same press at
--   the floor price: nothing leaves an account for nothing, because the band's floor holds for a reserved listing too
--   (13-market 3.4 "treasure for nothing"). Gold never moves player to player outside a sale (CLAUDE.md §1: Crowns for
--   gold is the Crowns book's, not built). The clan half waits for clans (13-market 5, wave 6). Recorded:
--   .claude/coordination/CONFLICTS.md 2026-11-29 "Give and trade between players".
--   How it plays: open the Weighhouse, Trade, pick a stack in Storage, type your friend's name and a price, press Offer.
--   Your friend sees it under Offers for you with your name and presses Take or Decline. Nobody else ever sees it.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
--   market_listings.reserved_for uuid null      the one account that may buy the row; immutable (the trigger); never the
--                                               owner (check); NO foreign key on purpose: a deleted recipient must neither
--                                               cascade the seller's escrow away nor publish it, so the row just expires home
--   market_sales.reserved boolean               the receipt of a reserved fill: kept OUT of the price history (the daily
--                                               row is not written, the last-sold and recent reads skip it). A pair of
--                                               accounts could otherwise print any price no third player can take
--   hr_market_place(...9, p_for uuid)           OWNER-ONLY. THE one body of a listing (hr_market_list's, moved here whole
--                                               with one argument more): every rule, lock, cap and journal row of a list.
--   hr_market_list(...8)                        restated: the identity seam, then hr_market_place(..., null). Same signature,
--                                               same grants (hr_engine), same answers
--   hr_market_buy(...8)                         restated: a reserved listing exists only for its account (anyone else: gone,
--                                               the owner: own_listing as before); a reserved fill writes no daily row and
--                                               stamps market_sales.reserved. Every other line is 2027-01-12's
--   hr_market_item_summary / hr_market_item / hr_market_browse   restated: the public book never shows a reserved row
--   hr_market_mine                              restated: a reserved listing names who it is for; History says declined
--   hr_market_sale_network (the trigger)        restated: the flagged-sale rebuild skips reserved sales (they never
--                                               touched the daily row, so it does not rebuild for one either)
--   CLIENT (authenticated, auth.uid() only, on hr_client_rpc_baseline):
--     hr_offer_send(p_slot, p_idem, p_item_id, p_qty, p_ask_each, p_to)  -> envelope || {listed, to}
--         p_to is a character name (or an account id, the friend list's) the SERVER resolves (hr_social_resolve); from
--         the account's Storage only (no bag, so no settle is owed and no hero version is checked); the listing is
--         hr_market_place's. The recipient's name in the answer is the server's (hr_social_name), never the typed text.
--     hr_offer_decline(p_slot, p_idem, p_listing) -> envelope || {declined}   the recipient sends it back to the seller's
--         Storage; the seller's fee is kept (as on a cancel)
--     hr_offer_view(p_slot) -> {for_you, yours, rules, locked}   the account's reserved rows both ways, names the server's
--   The take is the LIVE engine verb market_buy (supabase/functions/hr-accrue/market.js -> hr_market_buy): no edge change.
--   The seller's cancel is the live market_cancel. The expiry sweep is unchanged.
--
-- ── ERROR TAXONOMY (new codes; every other code is 2027-01-12's) ─────────────
--   hr_offer_send:   bad_request {field:'to'}, no_player, self, unavailable (blocked either way, or not admitted),
--                     too_many_offers {limit} (open reserved listings from this account to that one), rate_limited
--                     (the 'market_read' bucket spent by the name look-up), then hr_market_place's codes
--   hr_offer_decline: not_signed_in, missing_intent_id, bad_slot, no_character, closed, rate_limited, gone (no such row,
--                     or not reserved for the caller), intent_mismatch, intent_in_flight, replayed:true
--   hr_market_buy:    gone also for a listing reserved for another account (indistinguishable from none, on purpose)
--
-- ── THE LOCK ORDER (2027-01-12's, unchanged; asserted on every body in §8) ────
--   offer:   the market rate counter -> the acting hero (hr_hunt_lock) -> the account's Storage lock -> the purse, last.
--            The per-pair cap is read under the Storage lock, beside the open and the daily caps.
--   take:    hr_market_buy's order; a reserved fill skips the daily row, so it takes one lock fewer.
--   decline: the rate counter -> the OWNER's Storage lock -> the listing row through its delete. The decliner's hero and
--            purse are never locked (nothing of theirs moves); the owner's hero is never locked (a decline never waits on
--            the seller's hunt). A prefix of cancel's order, so no new edge in the graph.
--
-- ── IDEMPOTENCY ─────────────────────────────────────────────────────────────
--   offer:   player_intents, name market_list:storage:<item>:<qty>:<ask>:for:<account> (the account the name resolved
--            to is in the name: the same key for another friend, or a name that now resolves elsewhere, is intent_mismatch).
--            It begins market_list: so the new-listings-a-day cap and History count it as the listing it is.
--   take:    market_buy:<listing>:<qty>:<max_each>:<deliver>, the live verb's.
--   decline: offer_decline:<listing>; the pre-check precedes the routing read, so a retry after the delete is replayed.
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────
--   NEW CLIENT RPCs: three (offer, decline, view), each auth.uid() only, no account argument. No engine allowlist entry:
--   the engine's market surface is the six verbs it held. No table grant, no policy. hr_market_place is owner-only.
--   What crosses to another player and why each is bounded: the GOODS (escrowed from the seller's own Storage under its
--   lock, by the listable rule); the PRICE (the seller's own ask for their own goods, inside the band; the buyer pays the
--   LOCKED row's ask and can only refuse with max_each); the NAME (the server's, from the character tables, never the
--   typed text); the TIME (now(), the server's). A stranger cannot see, buy or decline a reserved row; the recipient
--   cannot change its price, count or life. Griefing by offers: 10 open from one account to one, 50 open and 200 a day
--   for any account (the book's), a 1% fee each, Decline, and a block refuses new offers (unavailable).
--   A Game Master's walled account neither offers nor is offered to: the wall's row guard on market_listings names both people.
--   RESIDUAL (the review's): a reserved listing at the floor is a gift of the floor's worth a day up to the account caps
--   (2M out, 2M in); the same-network flag is stamped on the take as on any sale (evidence, never a refusal).
--
-- ── COST AT 100x ────────────────────────────────────────────────────────────
--   No new table. A reserved listing is a market_listings row (<= 50 an account). An offer writes what a list writes
--   (1 ledger row); a take what a buy writes (2 ledger rows, 1 receipt) minus the daily row; a decline 1 ledger row.
--   hr_offer_view is two index reads (market_listings_reserved_idx, market_listings_account_idx), <= 50 rows each, on
--   the 'market_read' bucket. The public reads gain one predicate on rows they already scan. Nothing runs per tick.
--
-- ── REVERSIBLE ──────────────────────────────────────────────────────────────
--   Re-apply the restated bodies from their pinned sources (2027-01-12-market-account.sql list, buy, browse, the
--   trigger; 2027-01-21-market-same-network.sql summary, item, the sale trigger; 2027-02-13-market-eligibility.sql mine),
--   drop the three hr_offer_* functions, their baseline rows and hr_market_place, cancel every reserved listing (each
--   returns to its seller's Storage), then drop market_listings.reserved_for and market_sales.reserved.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare r record; v_md5 text;
begin
  if to_regclass('public.market_listings') is null or to_regclass('public.market_sales') is null
     or to_regclass('public.market_item_daily') is null or to_regclass('public.hr_market_config') is null
     or to_regclass('public.hr_market_items') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regclass('public.player_intents') is null or to_regclass('public.account_bank') is null then
    raise exception 'PRECONDITION: the account market (2027-01-12-market-account.sql) and its relations are missing'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'market_sales' and column_name = 'same_network') then
    raise exception 'PRECONDITION: apply 2027-01-21-market-same-network.sql first'; end if;
  if to_regprocedure('public.hr_market_eligible(uuid)') is null or to_regprocedure('public.hr_market_read_gate(uuid,integer,text)') is null
     or to_regprocedure('public.hr_market_rules()') is null or to_regprocedure('public.hr_social_resolve(text)') is null
     or to_regprocedure('public.hr_social_blocked(uuid,uuid)') is null or to_regprocedure('public.hr_social_name(uuid)') is null
     or to_regprocedure('public.hr_admitted(uuid)') is null or to_regprocedure('public.hr_rate_ok(uuid,text,integer,interval)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null
     or to_regprocedure('public.hr_gm_wall_guard()') is null or to_regclass('public.hr_gm_accounts') is null then
    raise exception 'PRECONDITION: a primitive this file is built from is missing (eligibility, read gate, rules, social resolve / blocked / name, closed mode, rate, envelope, the detector, the Game Master wall)'; end if;
  -- Each restated body is its chain-end image (pre: measured on the replay of this lane's base, 2026-11-29) or this file's
  -- own (post). Anything else means another file moved it: re-derive the body from the chain end and re-pin.
  for r in select * from (values
    ('public.hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)', '2dc5e03b4a32dfda44ff357e81796642', 'de9c955ad8e95c4909c9b4d135db72f9', '2027-01-12-market-account.sql'),
    ('public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)', '74dec0b52b1673c619299417f73192cd', 'a2bb5066d0aa766cf668f84973a67c4b', '2027-01-12-market-account.sql'),
    ('public.hr_market_item_summary(text)', '7f8817a67124f9b2392745f89a0fafb5', '71ad19ee9601141d9f6ebb7f071accac', '2027-01-21-market-same-network.sql'),
    ('public.hr_market_item(uuid,integer,text)', 'd8413b6d99f8cd7a4c3a9a029a39e2d2', '034e066c3dbbf60b764dad8dd3e01ed1', '2027-01-21-market-same-network.sql'),
    ('public.hr_market_browse(uuid,integer,text[],text,integer)', '21e12ce444a24095d3af082016cde8fb', '9882bff066c2d905ca50b3714fbbe929', '2027-01-12-market-account.sql'),
    ('public.hr_market_mine(uuid,integer)', 'de3c54ec7e847c19198f5ddc56267dce', 'effd16fd6e55c1f30f1deea69edd8a0c', '2027-02-13-market-eligibility.sql'),
    ('public.hr_market_listing_immutable()', 'c5423989985a91f5be4c3b919efc1d45', '784afe88a4afdace84e007e0a1f07747', '2027-01-12-market-account.sql'),
    ('public.hr_market_sale_network()', 'cabfa52ca74d59dfa4ee1e9b9c7eabd8', '95febbb8ca6a93bcf6a829ee95c8c30f', '2027-01-21-market-same-network.sql')
  ) p(sig, pre, post, src) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null then raise exception 'PIN: % is missing', r.sig; end if;
    if v_md5 is distinct from r.pre and v_md5 is distinct from r.post
       -- a retry after 1123-market-key-first.sql: its hr_market_buy reads the key first; this file restates its own and 1123 splices again
       and not (r.sig = 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)' and v_md5 = '543e98c805a4243078c7f9bc4991d42f') then
      raise exception 'PIN: % is neither %''s image (%) nor this file''s (%) - md5 %: another file moved it; re-derive and re-pin',
        r.sig, r.src, left(r.pre, 8), left(r.post, 8), v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE COLUMNS ───────────────────────────────────────────────────────────
-- THE RESERVATION. Null on every listing of the open book. No foreign key (the header's contract): the row is the seller's
-- escrow, and nothing that happens to the recipient's account may delete it or put it on the open book.
alter table public.market_listings add column if not exists reserved_for uuid;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.market_listings'::regclass
                  and conname = 'market_listings_reserved_not_owner') then
    alter table public.market_listings add constraint market_listings_reserved_not_owner
      check (reserved_for is null or reserved_for <> user_id);
  end if;
end $mig$;
-- "Offers for you": the recipient's rows, newest first. Partial: the open book carries no reserved index entry.
create index if not exists market_listings_reserved_idx on public.market_listings (reserved_for, posted_at)
  where reserved_for is not null;
comment on column public.market_listings.reserved_for is
  '1091 (market-reserved, 13-market 2.10): the ONE account that may buy this listing (hr_market_buy), or null for the open book. '
  'Immutable (trg_market_listing_immutable). Written only by hr_market_place for hr_offer_send. No foreign key on purpose.';
-- THE GAME MASTER'S WALL (2027-03-13-gm-tools.sql §3: one guard, each shared table naming its person columns) names both people
-- of an offer: a walled account neither offers nor is offered to, whatever path writes the row. A null reservation names nobody.
create or replace trigger hr_gm_wall before insert on public.market_listings
  for each row execute function public.hr_gm_wall_guard('user_id', 'reserved_for');
-- THE RECEIPT OF A RESERVED FILL, kept out of the price history (the daily row, last sold, recent sales).
alter table public.market_sales add column if not exists reserved boolean not null default false;
comment on column public.market_sales.reserved is
  '1091 (market-reserved): the sale filled a listing reserved for its buyer. Stamped by hr_market_buy. Such a sale is a price '
  'two accounts set between themselves, so it never writes market_item_daily and the last-sold and recent reads skip it.';

-- ── §2 THE LISTING IS IMMUTABLE BUT FOR ITS COUNT AND ITS EXPIRY, ITS RESERVATION INCLUDED ──
-- hr_market_listing_immutable RESTATED WHOLE from 2027-01-12-market-account.sql §1 (pin c5423989): + reserved_for.
create or replace function public.hr_market_listing_immutable()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id
     or new.slot is distinct from old.slot or new.source is distinct from old.source
     or new.item_id is distinct from old.item_id or new.ask_each is distinct from old.ask_each
     or new.qty_listed is distinct from old.qty_listed or new.fee is distinct from old.fee
     or new.posted_at is distinct from old.posted_at
     -- MARKET-RESERVED (1091): who a listing is for is part of what it is. A reserved row never joins the open book.
     or new.reserved_for is distinct from old.reserved_for then
    raise exception 'market_listings: only qty (down) and expires_at (earlier) may change after insert'
      using errcode = '42501';
  end if;
  if new.qty > old.qty then
    raise exception 'market_listings.qty only falls (a sale consumes it)' using errcode = '42501';
  end if;
  if new.expires_at > old.expires_at then
    raise exception 'market_listings.expires_at only moves earlier' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.hr_market_listing_immutable() from public, anon, authenticated, service_role, hr_engine;

-- ── §3 THE ONE BODY OF A LISTING, AND THE ENGINE'S VERB ON IT ────────────────
-- hr_market_place is hr_market_list's body (2027-01-12-market-account.sql 4a, pin 2dc5e03b) moved WHOLE, its identity
-- seam left to its callers (they pass the account), its envelope left to its callers (each answers its own), plus one
-- argument, p_for: the account the listing is reserved for, or null for the open book. With p_for null every statement,
-- answer and journal row is 2027-01-12's. The lines marked MARKET-RESERVED are the only others.
-- ⚠ OWNER-ONLY (§7, asserted in §8): it trusts p_uid. Its two callers resolve it: hr_market_list's identity seam (the
--   engine's verified JWT subject, or auth.uid()) and hr_offer_send (auth.uid() alone).
create or replace function public.hr_market_place(
  p_uid uuid, p_slot int, p_version bigint, p_intent_id uuid,
  p_source text, p_item_id text, p_qty bigint, p_ask_each bigint, p_for uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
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

  -- (3) THE REPLAY PRE-CHECK, unlocked: short-circuits only an already-decided key.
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
    select count(*) into v_open from (
      select 1 from public.market_listings where user_id = v_uid limit v_cfg.max_listings) s;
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
end $$;

-- hr_market_list RESTATED (2027-01-12-market-account.sql 4a, pin 2dc5e03b): the identity seam, line for line, then the one
-- body. Same signature, grants and answers; the envelope is added here to an ok decision, fresh or replayed, as before.
create or replace function public.hr_market_list(
  p_user uuid, p_slot int, p_version bigint, p_intent_id uuid,
  p_source text, p_item_id text, p_qty bigint, p_ask_each bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_uid  uuid;
  v_role text;
  v_slot int := coalesce(p_slot, 0);
  v_out  jsonb;
begin
  -- (0) THE IDENTITY SEAM. The engine acts for the user whose JWT it verified; anyone else
  --     is themselves (auth.uid()) and may not name another user.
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
  -- THE ONE BODY, for the open book (no reservation).
  v_out := public.hr_market_place(v_uid, p_slot, p_version, p_intent_id, p_source, p_item_id, p_qty, p_ask_each, null);
  if coalesce(v_out->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, v_slot) || v_out; end if;
  return v_out;
end $$;

-- ── §4 THE BUY: A RESERVED LISTING EXISTS ONLY FOR ITS ACCOUNT ───────────────
-- hr_market_buy RESTATED WHOLE from 2027-01-12-market-account.sql 4c (pin 74dec0b5): the whole trade in one transaction,
-- account to account. The lines marked MARKET-RESERVED are the only changes; with no reservation every statement, answer,
-- journal row and receipt is that file's (the receipt's new column is false).
create or replace function public.hr_market_buy(
  p_user uuid, p_slot int, p_version bigint, p_intent_id uuid,
  p_listing_id uuid, p_qty bigint, p_max_each bigint, p_deliver text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_rate constant int := 60;
  v_uid   uuid;
  v_role  text;
  v_slot  int := coalesce(p_slot, 0);
  v_cfg   public.hr_market_config%rowtype;
  v_rule  public.hr_market_items%rowtype;
  v_route_user uuid; v_route_ask bigint;
  v_route_for uuid;   -- MARKET-RESERVED (1091): the one account a reserved listing is for
  v_row   public.market_listings%rowtype;
  v_ver   bigint; v_bag_cap int;
  v_gross_n numeric;
  v_gross bigint; v_cut bigint; v_net bigint;
  v_stacks int;
  v_day0  timestamptz; v_spent bigint; v_recv bigint;
  v_bpurse bigint; v_spurse bigint;
  v_prev  jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out   jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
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
  select * into v_cfg from public.hr_market_config;
  if p_qty is null or p_qty <= 0 or p_qty > v_cfg.max_qty then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
  if p_max_each is null or p_max_each <= 0 or p_max_each > 1000000000 then
    return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;
  if p_deliver is null or p_deliver not in ('storage', 'bag') then
    return jsonb_build_object('ok', false, 'error', 'bad_deliver'); end if;

  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if p_deliver = 'bag' then
    declare v_settle jsonb := public.hr_settle_first_of(v_uid, v_slot);
    begin
      if v_settle is not null then return v_settle; end if;
    end;
  end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- THE REPLAY PRE-CHECK, ahead of the routing read (a buy that took the whole listing
  -- deleted it; its retry is "replayed", never "gone").
  v_intent := 'market_buy:' || p_listing_id::text || ':' || p_qty::text || ':' || p_max_each::text || ':' || p_deliver;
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

  -- ROUTING READ, unlocked (owner and price are immutable): refusals that need no lock.
  select l.user_id, l.ask_each, l.reserved_for into v_route_user, v_route_ask, v_route_for from public.market_listings l where l.id = p_listing_id;
  if v_route_user is null then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'routing'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  -- THE SAME ACCOUNT, ANY HERO (threat model #5): Storage moves goods between one's own heroes
  -- for free, so a self-buy is only a fake price. Journalled every time: it is the wash signature.
  if v_route_user = v_uid then
    perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'own_listing',
      jsonb_build_object('listing', p_listing_id, 'qty', p_qty));
    return jsonb_build_object('ok', false, 'error', 'own_listing');
  end if;
  -- MARKET-RESERVED (1091): a listing reserved for one account does not exist for any other. The same answer as no listing
  -- (nothing about it, not even its price, reaches a stranger); journalled at the routing sample's rate like any gone.
  if v_route_for is not null and v_route_for is distinct from v_uid then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'reserved'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  if v_route_ask > p_max_each then
    return jsonb_build_object('ok', false, 'error', 'price_above_max', 'detail', jsonb_build_object('ask_each', v_route_ask));
  end if;

  -- (1) THE LOCKS, in the file's order: the buying hero; the buyer's Storage lock when the
  --     goods go there; the listing row. The seller's hero is never locked.
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version, bank_cap into v_ver, v_bag_cap from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if p_deliver = 'storage' then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  end if;
  select * into v_row from public.market_listings where id = p_listing_id for update;
  if v_row.id is null then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'locked'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  if v_row.user_id <> v_route_user or v_row.user_id = v_uid then
    -- Unreachable (the owner column is immutable, trigger + §9): refused and recorded as an incident.
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'listing_moved', jsonb_build_object('listing', p_listing_id));
    return jsonb_build_object('ok', false, 'error', 'listing_moved');
  end if;
  if v_row.reserved_for is distinct from v_route_for then
    -- MARKET-RESERVED (1091): unreachable as above (reserved_for is immutable too), refused and recorded the same way.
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
  if v_row.qty < p_qty then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'not_enough',
        jsonb_build_object('listing', p_listing_id, 'available', v_row.qty, 'need', p_qty),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'not_enough', 'detail', jsonb_build_object('available', v_row.qty));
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
    -- (3) THE VERSION, on the bag delivery only.
    if p_deliver = 'bag' and (p_version is null or p_version <> v_ver) then
      perform public.hr_reject('version_conflict', jsonb_build_object('version', v_ver));
    end if;
    -- (4) THE LISTABLE RULE, re-read under the lock: an item made unlistable since it was
    --     posted is not sold (the expiry sweep returns it), and the price is the LOCKED row's.
    if v_row.ask_each > p_max_each then
      perform public.hr_reject('price_above_max', jsonb_build_object('ask_each', v_row.ask_each));
    end if;
    select * into v_rule from public.hr_market_items where item_id = v_row.item_id;
    if v_rule.item_id is null or not v_rule.listable then
      perform public.hr_reject('not_tradeable', jsonb_build_object('item_id', v_row.item_id, 'why', coalesce(v_rule.why, 'unknown_item')));
    end if;
    -- (5) THE ARITHMETIC, in numeric, bounded before any cast; the cut rounds UP (the sink).
    v_gross_n := p_qty::numeric * v_row.ask_each::numeric;
    if v_gross_n > v_cfg.max_gross::numeric then
      perform public.hr_reject('trade_too_large', jsonb_build_object('gross', v_gross_n, 'max_gross', v_cfg.max_gross));
    end if;
    v_gross := v_gross_n::bigint;
    v_cut   := ceil(v_gross_n * v_cfg.house_tax_bp::numeric / 10000)::bigint;
    v_net   := v_gross - v_cut;
    -- (6) THE DELIVERY, under the lock its destination needs (taken above).
    if p_deliver = 'storage' then
      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then
        perform public.hr_reject('storage_full', jsonb_build_object('cap', public.hr_storage_room_cap(v_uid)));
      end if;
      insert into public.account_bank as b (user_id, item_id, qty, updated_at)
        values (v_uid, v_row.item_id, p_qty, now())
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    else
      if not exists (select 1 from public.player_inventory where user_id = v_uid and slot = v_slot and item_id = v_row.item_id) then
        select count(*) into v_stacks from (
          select 1 from public.player_inventory where user_id = v_uid and slot = v_slot limit v_bag_cap + 1) s;
        if v_stacks >= v_bag_cap then
          perform public.hr_reject('bag_full', jsonb_build_object('cap', v_bag_cap));
        end if;
      end if;
      insert into public.player_inventory as pi (user_id, slot, item_id, qty)
        values (v_uid, v_slot, v_row.item_id, p_qty)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
    end if;
    -- (7) THE PRICE HISTORY ROW for (item, today), before the purses.
    --     MARKET-RESERVED (1091): not for a reserved fill. Two accounts set its price between themselves, and no third
    --     player could take it, so it is no price the book may show; it takes no daily row lock either.
    if v_row.reserved_for is null then
    insert into public.market_item_daily as d (item_id, day, trades, qty, gross, low_each, high_each)
      values (v_row.item_id, (now() at time zone 'UTC')::date, 1, p_qty, v_gross, v_row.ask_each, v_row.ask_each)
      on conflict (item_id, day) do update
        set trades = d.trades + 1, qty = d.qty + excluded.qty, gross = d.gross + excluded.gross,
            low_each = least(d.low_each, excluded.low_each), high_each = greatest(d.high_each, excluded.high_each);
    end if;
    -- (8) BOTH PURSES, IN USER ORDER, LAST (two different accounts by construction).
    perform public.hr_purse_lock(least(v_uid, v_row.user_id));
    perform public.hr_purse_lock(greatest(v_uid, v_row.user_id));
    -- (9) THE PER-ACCOUNT DAILY GOLD CAPS, read under both purse locks (every market gold row
    --     of either account is written under its purse lock), the UTC day served by the gold index.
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
    -- (10) THE BUYER PAYS, from the account purse; its journal row states the purse after.
    v_bpurse := public.hr_purse_move(v_uid, -v_gross, 0);
    if v_bpurse is null then
      perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_gross));
    end if;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_row.item_id, p_qty, -v_gross, 0, 0, 0, 0,
       case when v_gross <> 0 then v_bpurse end,
       jsonb_build_object('listing', p_listing_id, 'each', v_row.ask_each, 'qty', p_qty, 'deliver', p_deliver, 'transfer', true)
       || case when v_row.reserved_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    -- (11) THE SELLER IS PAID NOW, into the account purse (online or not, no collect step).
    --      Its row names the listing hero (provenance) and never the buying account.
    v_spurse := public.hr_purse_move(v_row.user_id, v_net, 0);
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_row.user_id, v_row.slot, 'trade', 'market_sold:' || p_listing_id::text || ':' || p_qty::text,
       v_row.item_id, null, v_net, 0, 0, 0, 0,
       case when v_net <> 0 then v_spurse end,
       jsonb_build_object('listing', p_listing_id, 'each', v_row.ask_each, 'qty', p_qty, 'cut', v_cut, 'transfer', true)
       || case when v_row.reserved_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);
    -- (12) THE LISTING IS CONSUMED under the row lock held since (1).
    if v_row.qty = p_qty then
      delete from public.market_listings where id = p_listing_id;
    else
      update public.market_listings set qty = qty - p_qty where id = p_listing_id;
    end if;
    -- (13) THE RECEIPT TABLE: the ONLY place both accounts are named (no client grant).
    insert into public.market_sales
      (listing_id, seller_user_id, seller_slot, buyer_user_id, buyer_slot, item_id, qty, gold_gross, tax, gold_net, reserved)
    values
      (p_listing_id, v_row.user_id, v_row.slot, v_uid, v_slot, v_row.item_id, p_qty, v_gross, v_cut, v_net,
       v_row.reserved_for is not null);   -- MARKET-RESERVED (1091): the stamp that keeps it out of the price history

    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('bought', jsonb_build_object(
                  'listing_id', p_listing_id, 'item_id', v_row.item_id, 'qty', p_qty, 'each', v_row.ask_each,
                  'gold_gross', v_gross, 'cut', v_cut, 'deliver', p_deliver)
                  || case when v_row.reserved_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);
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

  if v_claimed and coalesce(v_out->>'ok', 'false') <> 'true' and v_out->>'error' = 'version_conflict' then
    delete from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  else
    update public.player_intents
       set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                         then jsonb_build_object('ok', true, 'bought', v_out->'bought') else v_out end
     where user_id = v_uid and intent_id = p_intent_id;
  end if;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $$;

-- ── §5 THE PUBLIC BOOK NEVER SHOWS A RESERVED ROW; THE OWNER'S BOOK SAYS WHO IT IS FOR ──
-- hr_market_item_summary RESTATED WHOLE from 2027-01-21-market-same-network.sql §4 (pin 7f8817a6).
create or replace function public.hr_market_item_summary(p_item text)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $$
  select jsonb_build_object('item_id', m.item_id, 'listable', m.listable, 'why', m.why,
           'floor', m.floor_each, 'ceiling', m.ceiling_each,
           'lowest', a.lowest, 'for_sale', coalesce(a.qty, 0), 'listings', coalesce(a.n, 0),
           'last_each', s.each, 'last_at', s.at,
           'typical_7d', d.typical, 'volume_7d', coalesce(d.qty, 0))
    from public.hr_market_items m
    left join lateral (select min(l.ask_each) as lowest, sum(l.qty) as qty, count(*) as n
                         from public.market_listings l where l.item_id = m.item_id and l.expires_at > now()
                          and l.reserved_for is null) a on true   -- MARKET-RESERVED (1091): the open book only
    left join lateral (select x.gold_gross / x.qty as each, x.at
                         from public.market_sales x where x.item_id = m.item_id and not x.same_network
                          and not x.reserved   -- MARKET-RESERVED (1091): a reserved fill is no market price
                        order by x.at desc limit 1) s on true
    left join lateral (select percentile_disc(0.5) within group (order by y.gross / y.qty) as typical, sum(y.qty) as qty
                         from public.market_item_daily y
                        where y.item_id = m.item_id and y.day >= (now() at time zone 'UTC')::date - 6) d on true
   where m.item_id = p_item
$$;

-- hr_market_item RESTATED WHOLE from 2027-01-21-market-same-network.sql §4 (pin d8413b6d).
create or replace function public.hr_market_item(p_user uuid, p_slot int, p_item_id text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare v_g jsonb; v_uid uuid; v_sum jsonb; v_asks jsonb; v_hist jsonb; v_recent jsonb;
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
  return jsonb_build_object('ok', true, 'item', v_sum, 'asks', v_asks, 'history', v_hist, 'recent', v_recent,
                            'rules', public.hr_market_rules());
end $$;

-- hr_market_browse RESTATED WHOLE from 2027-01-12-market-account.sql §5 (pin 21e12ce4).
create or replace function public.hr_market_browse(
  p_user uuid, p_slot int, p_items text[] default null, p_after text default null, p_limit int default 50)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare v_g jsonb; v_lim int := least(50, greatest(1, coalesce(p_limit, 50))); v_items jsonb; v_next text; v_n int;
begin
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_browse');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if p_items is not null then
    if cardinality(p_items) > 50 then return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('max', 50)); end if;
    select coalesce(jsonb_agg(public.hr_market_item_summary(x.id) order by x.o), '[]'::jsonb) into v_items
      from (select distinct on (u.id) u.id, u.o from unnest(p_items) with ordinality as u(id, o)
             where u.id ~ '^[a-z0-9_]{1,64}$' and exists (select 1 from public.hr_items i where i.item_id = u.id)
             order by u.id, u.o) x;
  else
    select coalesce(jsonb_agg(public.hr_market_item_summary(g.item_id) order by g.item_id), '[]'::jsonb), max(g.item_id), count(*)
      into v_items, v_next, v_n
      from (select distinct l.item_id from public.market_listings l
             where l.item_id > coalesce(p_after, '') and l.expires_at > now()
               and l.reserved_for is null   -- MARKET-RESERVED (1091): an item only reserved is not for sale
             order by l.item_id limit v_lim) g;
    if v_n < v_lim then v_next := null; end if;
  end if;
  return jsonb_build_object('ok', true, 'items', v_items, 'next', v_next, 'rules', public.hr_market_rules());
end $$;

-- hr_market_mine RESTATED WHOLE from 2027-02-13-market-eligibility.sql §4 (pin de3c54ec).
create or replace function public.hr_market_mine(p_user uuid, p_slot int)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare v_g jsonb; v_uid uuid; v_list jsonb; v_hist jsonb; v_day0 timestamptz := public.hr_utc_day_start(now()); v_today jsonb;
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
  select coalesce(jsonb_agg(jsonb_build_object('at', h.at, 'hero', h.slot,
                  'what', case split_part(h.intent, ':', 1) when 'market_list' then 'listed' when 'market_buy' then 'bought'
                                when 'market_sold' then 'sold' when 'market_cancel' then 'cancelled' when 'market_expire' then 'returned'
                                when 'market_declined' then 'declined' end,   -- MARKET-RESERVED (1091)
                  'item_id', h.item_id, 'qty', coalesce(h.qty, (h.meta->>'qty')::bigint), 'gold', coalesce(h.gold, 0),
                  'each', coalesce(h.meta->'each', h.meta->'ask_each'), 'fee', h.meta->'fee', 'cut', h.meta->'cut',
                  'deliver', h.meta->'deliver', 'source', h.meta->'source', 'reason', h.meta->'reason',
                  'reserved', h.meta->'reserved') order by h.at desc), '[]'::jsonb)   -- MARKET-RESERVED (1091)
    into v_hist
    from (select at, slot, intent, item_id, qty, gold, meta from public.player_ledger
           where user_id = v_uid and kind = 'trade' and at >= now() - interval '30 days' and intent like 'market\_%'
           order by at desc limit 200) h;
  select jsonb_build_object(
           'open', (select count(*) from public.market_listings where user_id = v_uid),
           'listed', (select count(*) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_list:%'),
           'spent', (select coalesce(sum(-gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_buy:%'),
           'received', (select coalesce(sum(gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_sold:%'))
    into v_today;
  return jsonb_build_object('ok', true, 'listings', v_list, 'history', v_hist, 'today', v_today, 'rules', public.hr_market_rules(),
                            'locked', not public.hr_market_eligible(v_uid));
end $$;

-- hr_market_sale_network RESTATED WHOLE from 2027-01-21-market-same-network.sql §3 (pin cabfa52c).
create or replace function public.hr_market_sale_network()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
-- MARKET-SAME-NETWORK (2027-01-21). BEFORE INSERT on market_sales (hr_market_buy step 13). Stamps
-- same_network; on a flagged sale rebuilds today's (item, UTC day) market_item_daily row — which
-- the buy itself locked and wrote at its step (7) — from the day's UNFLAGGED sales, so no read of
-- the price history ever counts it. The new row is not in the table yet, so it is left out by
-- construction. Writes nothing on an unflagged sale.
-- MARKET-RESERVED (1091): nor on a reserved sale, flagged or not: hr_market_buy wrote no daily row for it, so there is
-- nothing to wash out (and a rebuild here would take the daily row after the purses, out of the lock order). The
-- rebuild reads the day's open-book sales only.
declare v_day date; v_t0 timestamptz;
begin
  new.same_network := public.hr_market_same_network(new.seller_user_id, new.buyer_user_id);
  if new.same_network and not new.reserved then
    v_day := (now() at time zone 'UTC')::date;
    v_t0  := v_day::timestamp at time zone 'UTC';
    delete from public.market_item_daily where item_id = new.item_id and day = v_day;
    insert into public.market_item_daily (item_id, day, trades, qty, gross, low_each, high_each)
      select new.item_id, v_day, count(*)::int, sum(s.qty), sum(s.gold_gross),
             min(s.gold_gross / s.qty), max(s.gold_gross / s.qty)
        from public.market_sales s
       where s.item_id = new.item_id and s.at >= v_t0 and s.at < v_t0 + interval '1 day' and not s.same_network
         and not s.reserved
      having count(*) > 0;
  end if;
  return new;
end $$;

-- ── §6 THE CLIENT'S THREE VERBS (auth.uid() only; no account argument anywhere) ──
-- 6a OFFER: a listing from the account's Storage, reserved for the player p_to names. The recipient is the SERVER's
--    resolution of the name (a character name, any case, or an account id from the friend list: hr_social_resolve, the
--    friend list's one resolver), and every rule after that is hr_market_place's.
create or replace function public.hr_offer_send(
  p_slot int, p_idem uuid, p_item_id text, p_qty bigint, p_ask_each bigint, p_to text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare
  c_read constant int := 120;   -- the 'market_read' bucket's own size (hr_market_read_gate): the look-up is a read
  v_uid  uuid := auth.uid();
  v_slot int  := coalesce(p_slot, 0);
  v_to   text := btrim(coalesce(p_to, ''));
  v_for  uuid;
  v_out  jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if length(v_to) < 1 or length(v_to) > 40 then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'to')); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  -- WHO THE NAME IS. Spends a read token first: whether a name is a player is bounded like any read.
  if not public.hr_rate_ok(v_uid, 'market_read', c_read, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_for := public.hr_social_resolve(v_to);
  if v_for is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_for = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  -- A block either way, or a recipient the game does not admit: no offer (the friend request's rule and word).
  if public.hr_social_blocked(v_uid, v_for) or not public.hr_admitted(v_for) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  -- THE ONE BODY: from Storage (no bag, so no settle is owed and no hero version is read), reserved for v_for.
  v_out := public.hr_market_place(v_uid, v_slot, null, p_idem, 'storage', p_item_id, p_qty, p_ask_each, v_for);
  if coalesce(v_out->>'ok', 'false') = 'true' then
    -- The recipient by the server's name for that player, never the text that was typed.
    return public.hr_state_of(v_uid, v_slot) || v_out || jsonb_build_object('to', public.hr_social_name(v_for));
  end if;
  return v_out;
end $$;

-- 6b DECLINE: the recipient sends a reserved listing back to its seller's Storage. The seller's fee is kept (a cancel's
--    rule). Nothing of the decliner's moves, so its hero and purse are never locked; the owner's hero is never locked
--    either (a decline never waits on the seller's hunt). The lock is the owner's Storage lock, then the row through its
--    delete: a prefix of hr_market_cancel's order.
create or replace function public.hr_offer_decline(p_slot int, p_idem uuid, p_listing uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare
  c_rate constant int := 60;    -- the market's write bucket (hr_market_cancel's)
  v_uid  uuid := auth.uid();
  v_slot int  := coalesce(p_slot, 0);
  v_owner uuid; v_for uuid;
  v_row  public.market_listings%rowtype;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_listing is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  -- Like a cancel, a decline runs whatever the switch says: it only sends goods home.
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE REPLAY PRE-CHECK precedes the routing read: a decline deletes the row, so its retry is replayed, not gone.
  v_intent := 'offer_decline:' || p_listing::text;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_idem;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || v_prev || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  -- ROUTING READ, unlocked (owner and reservation are immutable): a row not reserved for the caller does not exist for it.
  select l.user_id, l.reserved_for into v_owner, v_for from public.market_listings l where l.id = p_listing;
  if v_owner is null or v_for is distinct from v_uid then return jsonb_build_object('ok', false, 'error', 'gone'); end if;

  -- THE LOCK: the OWNER's Storage lock (the units go back there).
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_owner::text, 0));

  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_idem;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || v_prev || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_idem, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;

  begin
    -- THE ARBITER: the delete is the read. A take of the last unit, the sweep, the owner's cancel or a racing decline
    -- answers here with zero rows, and nothing goes home twice.
    delete from public.market_listings where id = p_listing and reserved_for = v_uid returning * into v_row;
    if not found then perform public.hr_reject('gone'); end if;
    -- THE RETURN, to the owner's Storage, never refused: its kind was kept free while it was listed.
    insert into public.account_bank as b (user_id, item_id, qty, updated_at)
      values (v_row.user_id, v_row.item_id, v_row.qty, now())
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    -- THE JOURNAL: one row, on the OWNER (the only account whose goods moved), under the listing hero. It names no other
    -- account; the decliner's own record is its intent row.
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values
      (v_row.user_id, v_row.slot, 'trade', 'market_declined:' || p_listing::text, v_row.item_id, v_row.qty, 0, 0, 0, 0, 0,
       jsonb_build_object('listing', p_listing, 'returned', 'storage', 'reason', 'declined', 'reserved', true,
                          'listed_by', v_row.slot, 'fee_kept', v_row.fee));
    v_out := jsonb_build_object('ok', true, 'declined', jsonb_build_object(
               'listing_id', p_listing, 'item_id', v_row.item_id, 'qty', v_row.qty));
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

  update public.player_intents set result = v_out where user_id = v_uid and intent_id = p_idem;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
    return v_out;
  end if;
  -- Rule 11: the answer carries the caller's envelope, so the client never re-reads.
  return public.hr_state_of(v_uid, v_slot) || v_out;
end $$;

-- 6c THE VIEW: the account's reserved rows both ways, open ones only, newest first, 50 each. Names are the server's
--    (hr_social_name). Like hr_market_mine it answers with the switch off, so a player can always see and send home.
create or replace function public.hr_offer_view(p_slot int)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare
  c_read constant int := 120;   -- the 'market_read' bucket (hr_market_read_gate's size and key)
  v_uid uuid := auth.uid(); v_for jsonb; v_yours jsonb; v_n int;
begin
  -- THE READ GATE, hr_market_read_gate's three steps for the signed-in caller (no account argument to check).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if coalesce(p_slot, 0) < 0 or coalesce(p_slot, 0) > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_rate_ok(v_uid, 'market_read', c_read, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'item_id', l.item_id, 'qty', l.qty, 'each', l.ask_each,
                  'from', public.hr_social_name(l.user_id), 'posted_at', l.posted_at, 'expires_at', l.expires_at)
                  order by l.posted_at desc), '[]'::jsonb)
    into v_for
    from (select * from public.market_listings where reserved_for = v_uid and expires_at > now()
           order by posted_at desc limit 50) l;
  select count(*) into v_n from public.market_listings where reserved_for = v_uid and expires_at > now();
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'item_id', l.item_id, 'qty', l.qty, 'each', l.ask_each,
                  'to', public.hr_social_name(l.reserved_for), 'posted_at', l.posted_at, 'expires_at', l.expires_at)
                  order by l.posted_at desc), '[]'::jsonb)
    into v_yours
    from (select * from public.market_listings where user_id = v_uid and reserved_for is not null and expires_at > now()
           order by posted_at desc limit 50) l;
  return jsonb_build_object('ok', true, 'for_you', v_for, 'for_you_total', v_n, 'yours', v_yours,
                            'rules', public.hr_market_rules(), 'locked', not public.hr_market_eligible(v_uid));
end $$;

-- ── §7 GRANTS: revoke from PUBLIC first; the engine keeps exactly its six verbs; the client gets exactly three ──
do $mig$
declare v_sig text; v_role text;
begin
  -- OWNER-ONLY: the one body (it trusts its account argument), the summary, the two triggers.
  foreach v_sig in array array['public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)',
                               'public.hr_market_item_summary(text)', 'public.hr_market_listing_immutable()',
                               'public.hr_market_sale_network()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  -- THE ENGINE'S VERBS, restated: the grants they held (create or replace keeps an ACL; said here so the file holds it).
  foreach v_sig in array array['public.hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)',
                               'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
                               'public.hr_market_item(uuid,integer,text)', 'public.hr_market_browse(uuid,integer,text[],text,integer)',
                               'public.hr_market_mine(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    execute format('grant execute on function %s to hr_engine', v_sig);
  end loop;
  -- THE CLIENT'S THREE: the signed-in player and nobody else.
  foreach v_sig in array array['public.hr_offer_send(integer,uuid,text,bigint,bigint,text)',
                               'public.hr_offer_decline(integer,uuid,uuid)', 'public.hr_offer_view(integer)'] loop
    execute format('revoke all on function %s from public, anon, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_offer_send', 'p_slot integer, p_idem uuid, p_item_id text, p_qty bigint, p_ask_each bigint, p_to text', 'authenticated',
   'added 1092-market-reserved.sql (lane/a29-trade): MONEY (items and gold between two accounts) - a Weighhouse listing from the account''s Storage reserved for the player the server resolves p_to to; every rule, cap, fee and journal row is hr_market_place''s (the open book''s); the price is the seller''s own ask inside the band'),
  ('hr_offer_decline', 'p_slot integer, p_idem uuid, p_listing uuid', 'authenticated',
   'added 1092-market-reserved.sql (lane/a29-trade): MONEY (items home) - the recipient sends a listing reserved for it back to the seller''s Storage; idempotent on its key; nothing of the caller''s moves'),
  ('hr_offer_view', 'p_slot integer', 'authenticated',
   'added 1092-market-reserved.sql (lane/a29-trade): a read - the caller''s reserved listings both ways, names the server''s, on the market_read bucket')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §8 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back by a sentinel ──
-- (a) THE SURFACE: the one body owner-only; the client's three exactly the signed-in player's, on the baseline with their
--     exact identity; the engine's market surface the six verbs it held; no market function client-executable; the
--     detector quiet.
-- (b) THE COLUMNS: reserved_for with no foreign key and the not-the-owner check; market_sales.reserved false by default;
--     the immutability trigger attached and holding the reservation.
-- (c) THE LOCK ORDER on the source: hr_market_place is hr_market_list's order with the pair cap after the Storage lock;
--     hr_market_list delegates and locks nothing itself; hr_market_buy keeps its order; a decline takes the owner's
--     Storage lock before its arbiter and never a hero or a purse lock.
-- (d) THE BEHAVIOUR on three probe accounts, A the seller, B the friend, C a stranger:
--     d1 an offer by B's character name: the envelope, the reserved row, the Storage debit, the fee, one ledger row that
--        says reserved and names no account; d2 the public book (browse, the item page, the summary) shows none of it to
--        C or to B; d3 C's buy and C's decline are gone, A's own buy own_listing; d4 the view both ways, names the
--        server's; d5 B takes part: gold and goods conserved (purses + cut + fee, Storage + escrow), the cut, the receipt
--        reserved, no daily row; d6 B declines the rest: home to A's Storage, one ledger row on A, its retry replayed and
--        moving nothing; d7 the refusals: self, no_player, the same key for another friend, a block, a Game Master's walled
--        account, the floor, the pair cap at 10; d8 the trigger refuses a reservation changed or cleared; d9 hr_market_list still lists to the
--        open book with no reservation.
do $$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-0000a2910a01';   -- the seller
  v_b constant uuid := '000000c0-0000-4000-a000-0000a2910a02';   -- the friend
  v_c constant uuid := '000000c0-0000-4000-a000-0000a2910a03';   -- a stranger
  v_d constant uuid := '000000c0-0000-4000-a000-0000a2910a04';   -- a Game Master's walled account
  k   constant text := '000000c0-0000-4000-b000-0000a291';
  v jsonb; v_txt text; v_bad int; v_n int; v_role text; v_name text;
  v_item text; v_floor bigint; v_lid uuid; v_lid2 uuid;
  v_ga bigint; v_gb bigint; v_sa bigint; v_sb bigint; v_fee_bp int; v_cut_bp int; v_fee bigint; v_gross bigint; v_cut bigint;
  v_daily int; v_open0 bigint;
  p_hero int; p_depot int; p_open int; p_day int; p_pair int; p_room int; p_move int; p_row int; p_purse int; p_cap int; p_daily int;
begin
  -- (a) THE SURFACE.
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
    if has_function_privilege(v_role, 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', 'execute') then
      raise exception 'VERIFY(a): % can execute hr_market_place (it trusts its account argument)', v_role; end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_tick')
     and has_function_privilege('hr_tick', 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', 'execute') then
    raise exception 'VERIFY(a): hr_tick can execute hr_market_place'; end if;
  foreach v_txt in array array['public.hr_offer_send(integer,uuid,text,bigint,bigint,text)',
                               'public.hr_offer_decline(integer,uuid,uuid)', 'public.hr_offer_view(integer)'] loop
    if not has_function_privilege('authenticated', v_txt, 'execute') or has_function_privilege('anon', v_txt, 'execute')
       or has_function_privilege('service_role', v_txt, 'execute') or has_function_privilege('hr_engine', v_txt, 'execute') then
      raise exception 'VERIFY(a): % is not exactly the signed-in client''s', v_txt; end if;
    if not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated'
                    and b.proname = split_part(replace(v_txt, 'public.', ''), '(', 1)
                    and b.identity_args = pg_get_function_identity_arguments(v_txt::regprocedure)) then
      raise exception 'VERIFY(a): % is not on the client baseline with its exact identity', v_txt; end if;
    if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
       or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%') then
      raise exception 'VERIFY(a): % is not SECURITY DEFINER with a pinned search_path', v_txt; end if;
  end loop;
  select count(*) into v_bad from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\_market\_%'
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')
       or has_function_privilege('service_role', p.oid, 'execute'));
  if v_bad > 0 then raise exception 'VERIFY(a): % market function(s) are client-executable', v_bad; end if;
  select string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text collate "C") into v_txt from pg_proc p
   where p.pronamespace = 'public'::regnamespace and (p.proname like 'hr\_market\_%' or p.proname like 'hr\_offer\_%')
     and has_function_privilege('hr_engine', p.oid, 'execute');
  if v_txt is distinct from 'hr_market_browse(uuid,integer,text[],text,integer), hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text), '
       || 'hr_market_cancel(uuid,integer,uuid,uuid), hr_market_item(uuid,integer,text), hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint), '
       || 'hr_market_mine(uuid,integer)' then
    raise exception 'VERIFY(a): the engine''s market surface is %', v_txt; end if;
  perform public.hr_assert_grant_hygiene(true);

  -- (b) THE COLUMNS.
  if exists (select 1 from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
              where c.conrelid = 'public.market_listings'::regclass and c.contype = 'f' and a.attname = 'reserved_for') then
    raise exception 'VERIFY(b): market_listings.reserved_for carries a foreign key (a recipient''s deletion must not touch the escrow)'; end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.market_listings'::regclass
                  and conname = 'market_listings_reserved_not_owner' and contype = 'c') then
    raise exception 'VERIFY(b): the not-the-owner check on reserved_for is missing'; end if;
  if (select column_default || ':' || is_nullable from information_schema.columns where table_schema = 'public'
        and table_name = 'market_sales' and column_name = 'reserved') is distinct from 'false:NO' then
    raise exception 'VERIFY(b): market_sales.reserved is not boolean not null default false'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.market_listings'::regclass and not tgisinternal
                  and tgname = 'trg_market_listing_immutable' and tgenabled = 'O')
     or strpos((select prosrc from pg_proc where oid = 'public.hr_market_listing_immutable()'::regprocedure),
               'new.reserved_for is distinct from old.reserved_for') = 0 then
    raise exception 'VERIFY(b): the immutability trigger does not hold the reservation'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.market_listings'::regclass and not tgisinternal and tgname = 'hr_gm_wall'
                  and pg_get_triggerdef(oid) like '%hr_gm_wall_guard(''user_id'', ''reserved_for'')%') then
    raise exception 'VERIFY(b): the Game Master wall does not name an offer''s recipient'; end if;

  -- (c) THE LOCK ORDER, ON THE SOURCE.
  select prosrc into v_txt from pg_proc where oid = 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)'::regprocedure;
  p_hero  := strpos(v_txt, 'perform public.hr_hunt_lock(v_uid, v_slot);');
  p_depot := strpos(v_txt, 'perform pg_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_uid::text, 0));');
  p_open  := strpos(v_txt, 'limit v_cfg.max_listings');
  p_day   := strpos(v_txt, 'intent like ''market\_list:%''');
  p_pair  := strpos(v_txt, 'reserved_for = p_for limit c_pair_max');
  p_room  := strpos(v_txt, 'public.hr_storage_room_fits(v_uid, p_item_id)');
  p_move  := strpos(v_txt, 'v_purse := public.hr_purse_move(v_uid, -v_fee, 0);');
  if not (p_hero > 0 and p_depot > p_hero and p_open > p_depot and p_day > p_depot and p_pair > p_depot
          and p_room > p_pair and p_move > p_room) then
    raise exception 'VERIFY(c): hr_market_place order hero % depot % open % day % pair % room % fee %',
      p_hero, p_depot, p_open, p_day, p_pair, p_room, p_move; end if;
  select prosrc into v_txt from pg_proc where oid = 'public.hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)'::regprocedure;
  if strpos(v_txt, 'public.hr_market_place(v_uid, p_slot, p_version, p_intent_id, p_source, p_item_id, p_qty, p_ask_each, null)') = 0
     or v_txt ~ 'hr_hunt_lock|pg_advisory_xact_lock|hr_purse_lock|hr_purse_move|insert into|update public|delete from' then
    raise exception 'VERIFY(c): hr_market_list is not the identity seam over the one body'; end if;
  select prosrc into v_txt from pg_proc where oid = 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)'::regprocedure;
  p_hero  := strpos(v_txt, 'perform public.hr_hunt_lock(v_uid, v_slot);');
  p_depot := strpos(v_txt, 'perform pg_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_uid::text, 0));');
  p_row   := strpos(v_txt, 'select * into v_row from public.market_listings where id = p_listing_id for update;');
  p_daily := strpos(v_txt, 'insert into public.market_item_daily');
  p_purse := strpos(v_txt, 'perform public.hr_purse_lock(least(v_uid, v_row.user_id));');
  p_cap   := strpos(v_txt, 'intent like ''market\_buy:%''');
  p_move  := strpos(v_txt, 'v_bpurse := public.hr_purse_move(v_uid, -v_gross, 0);');
  if not (p_hero > 0 and p_depot > p_hero and p_row > p_depot and p_daily > p_row and p_purse > p_daily
          and p_cap > p_purse and p_move > p_cap) then
    raise exception 'VERIFY(c): hr_market_buy lock order hero % depot % row % daily % purse % cap % move %',
      p_hero, p_depot, p_row, p_daily, p_purse, p_cap, p_move; end if;
  if strpos(v_txt, 'if v_route_for is not null and v_route_for is distinct from v_uid then') = 0
     or strpos(v_txt, 'if v_route_for is not null and v_route_for is distinct from v_uid then') > p_hero then
    raise exception 'VERIFY(c): hr_market_buy does not refuse another account''s reserved listing before any lock'; end if;
  select prosrc into v_txt from pg_proc where oid = 'public.hr_offer_decline(integer,uuid,uuid)'::regprocedure;
  p_depot := strpos(v_txt, 'perform pg_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_owner::text, 0));');
  p_row   := strpos(v_txt, 'delete from public.market_listings where id = p_listing and reserved_for = v_uid returning * into v_row;');
  if not (p_depot > 0 and p_row > p_depot) or v_txt ~ 'hr_hunt_lock|hr_purse_lock|hr_purse_move|v_uid::text, 0\)' then
    raise exception 'VERIFY(c): hr_offer_decline order depot % arbiter %, or it locks a hero, a purse or its own Storage', p_depot, p_row; end if;

  -- (d) THE BEHAVIOUR, rolled back.
  select m.item_id, m.floor_each into v_item, v_floor from public.hr_market_items m
   where m.listable and m.floor_each > 1 and m.ceiling_each < 1000000000
     and m.item_id not in (select item_id from public.hr_item_slots) order by m.item_id limit 1;
  if v_item is null then raise exception 'VERIFY(d): no listable stackable good in the catalogue to trade'; end if;
  select list_fee_bp, house_tax_bp into v_fee_bp, v_cut_bp from public.hr_market_config;
  loop
    v_name := 'Zt' || translate(substr(md5(gen_random_uuid()::text), 1, 8), '0123456789', 'ghijklmnop');
    exit when not exists (select 1 from public.character_names where canonical = public.hr_canon_display_name(v_name))
          and not exists (select 1 from public.profiles where public.hr_canon_display_name(display_name) = public.hr_canon_display_name(v_name));
  end loop;
  begin
    update public.hr_market_config set enabled = true, min_level = 1 where only_row;
    foreach v_txt in array array[v_a::text, v_b::text, v_c::text] loop
      insert into auth.users (id) values (v_txt::uuid) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_txt::uuid, 'market-reserved §8 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_txt, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(d): hr_create_character for % refused: %', v_txt, left(v::text, 300); end if;
      update public.account_wallet set gold = 1000000 where user_id = v_txt::uuid;
    end loop;
    -- D: a Game Master's walled account (no hero: an offer names an account, and the wall refuses it by its row).
    insert into auth.users (id) values (v_d) on conflict (id) do nothing;
    insert into public.profiles (id) values (v_d) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_d, 'market-reserved §8 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (v_d, 'market-reserved §8 probe');
    insert into public.character_names (user_id, slot, name, canonical, updated_at)
      values (v_b, 0, v_name, public.hr_canon_display_name(v_name), now())
      on conflict do nothing;
    if public.hr_social_resolve(v_name) is distinct from v_b then raise exception 'VERIFY(d): the probe name does not resolve to B'; end if;
    insert into public.account_bank (user_id, item_id, qty) values (v_a, v_item, 40)
      on conflict (user_id, item_id) do update set qty = 40;
    -- What the open book already holds of the good (a real database may list it): the reads below must not move it.
    select count(*) into v_daily from public.market_item_daily where item_id = v_item;
    v_open0 := (public.hr_market_item_summary(v_item)->>'for_sale')::bigint;

    -- d1 THE OFFER, by B's character name in another case, from A's Storage.
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v_ga := public.hr_purse_of(v_a);
    v := public.hr_offer_send(0, (k || '0001')::uuid, v_item, 6, v_floor, upper(v_name));
    if coalesce(v->>'ok', '') <> 'true' or not (v ? 'version') or (v->'listed'->>'reserved') is distinct from 'true'
       or v->>'to' is distinct from public.hr_social_name(v_b) then
      raise exception 'VERIFY(d1): the offer answered %', left(v::text, 400); end if;
    v_lid := (v->'listed'->>'listing_id')::uuid;
    v_fee := greatest((select list_fee_min from public.hr_market_config),
                      ceil(6::numeric * v_floor::numeric * v_fee_bp::numeric / 10000)::bigint);
    if (select reserved_for from public.market_listings where id = v_lid) is distinct from v_b
       or (select qty from public.account_bank where user_id = v_a and item_id = v_item) <> 34
       or public.hr_purse_of(v_a) <> v_ga - v_fee then
      raise exception 'VERIFY(d1): the reserved row, the Storage debit or the fee is wrong'; end if;
    select count(*) into v_n from public.player_ledger
     where user_id = v_a and kind = 'trade' and intent = 'market_list:storage:' || v_item || ':6:' || v_floor || ':for:' || v_b
       and meta->>'reserved' = 'true' and gold = -v_fee and qty = -6;
    if v_n <> 1 then raise exception 'VERIFY(d1): % ledger row(s) for the offer (want 1, reserved, the fee, the units)', v_n; end if;
    if exists (select 1 from public.player_ledger where user_id = v_a and meta::text ~ v_b::text) then
      raise exception 'VERIFY(d1): a ledger row of the seller names the friend''s account'; end if;

    -- d2 THE PUBLIC BOOK shows none of it, to a stranger or to the friend.
    foreach v_txt in array array[v_c::text, v_b::text] loop
      perform set_config('request.jwt.claim.sub', v_txt, true);
      delete from public.hr_rate_counters where user_id = v_txt::uuid;
      v := public.hr_market_item(v_txt::uuid, 0, v_item);
      if coalesce(v->>'ok', '') <> 'true' or v::text ~ v_lid::text or (v->'item'->>'for_sale')::bigint <> v_open0 then
        raise exception 'VERIFY(d2): the item page shows the reserved listing to %: %', v_txt, left(v::text, 400); end if;
      v := public.hr_market_browse(v_txt::uuid, 0, null, null, 50);
      if coalesce(v->>'ok', '') <> 'true' or (v_open0 = 0 and exists (select 1 from jsonb_array_elements(v->'items') e where e->>'item_id' = v_item)) then
        raise exception 'VERIFY(d2): browse lists an item that is only reserved'; end if;
    end loop;

    -- d3 A STRANGER CANNOT BUY OR DECLINE IT; ITS OWNER STILL GETS own_listing.
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    v := public.hr_market_buy(v_c, 0, null, (k || '0002')::uuid, v_lid, 1, v_floor, 'storage');
    if v->>'error' is distinct from 'gone' or v::text ~ v_floor::text then
      raise exception 'VERIFY(d3): a stranger''s buy of a reserved listing answered %', left(v::text, 300); end if;
    v := public.hr_offer_decline(0, (k || '0003')::uuid, v_lid);
    if v->>'error' is distinct from 'gone' then raise exception 'VERIFY(d3): a stranger''s decline answered %', left(v::text, 300); end if;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_market_buy(v_a, 0, null, (k || '0004')::uuid, v_lid, 1, v_floor, 'storage');
    if v->>'error' is distinct from 'own_listing' then raise exception 'VERIFY(d3): the owner''s buy answered %', left(v::text, 300); end if;

    -- d4 THE VIEW, both ways, names the server's; nothing for the stranger.
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v := public.hr_offer_view(0);
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v->'for_you') <> 1 or (v->'for_you'->0->>'id')::uuid <> v_lid
       or v->'for_you'->0->>'from' is distinct from public.hr_social_name(v_a) or (v->'for_you'->0->>'each')::bigint <> v_floor
       or jsonb_array_length(v->'yours') <> 0 or v::text ~ v_a::text then
      raise exception 'VERIFY(d4): the friend''s view is %', left(v::text, 400); end if;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_offer_view(0);
    if jsonb_array_length(v->'yours') <> 1 or v->'yours'->0->>'to' is distinct from public.hr_social_name(v_b)
       or jsonb_array_length(v->'for_you') <> 0 or v::text ~ v_b::text then
      raise exception 'VERIFY(d4): the seller''s view is %', left(v::text, 400); end if;
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    v := public.hr_offer_view(0);
    if jsonb_array_length(v->'yours') <> 0 or jsonb_array_length(v->'for_you') <> 0 then
      raise exception 'VERIFY(d4): a stranger''s view shows a reserved listing'; end if;

    -- d5 THE FRIEND TAKES 4 OF THE 6, at the listing's price: conserved, the cut burned, the receipt reserved, no daily row.
    perform set_config('request.jwt.claim.sub', v_b::text, true);
    v_ga := public.hr_purse_of(v_a); v_gb := public.hr_purse_of(v_b);
    v_sb := coalesce((select qty from public.account_bank where user_id = v_b and item_id = v_item), 0);
    v := public.hr_market_buy(v_b, 0, null, (k || '0005')::uuid, v_lid, 4, v_floor, 'storage');
    if coalesce(v->>'ok', '') <> 'true' or (v->'bought'->>'reserved') is distinct from 'true' then
      raise exception 'VERIFY(d5): the friend''s take answered %', left(v::text, 400); end if;
    v_gross := 4 * v_floor;
    v_cut := ceil(v_gross::numeric * v_cut_bp::numeric / 10000)::bigint;
    if public.hr_purse_of(v_b) <> v_gb - v_gross or public.hr_purse_of(v_a) <> v_ga + v_gross - v_cut
       or coalesce((select qty from public.account_bank where user_id = v_b and item_id = v_item), 0) <> v_sb + 4
       or (select qty from public.market_listings where id = v_lid) <> 2 then
      raise exception 'VERIFY(d5): the take moved the wrong gold or goods'; end if;
    if not exists (select 1 from public.market_sales where listing_id = v_lid and reserved and buyer_user_id = v_b
                    and seller_user_id = v_a and qty = 4 and tax = v_cut) then
      raise exception 'VERIFY(d5): the receipt is not the reserved fill'; end if;
    if (select count(*) from public.market_item_daily where item_id = v_item) <> v_daily then
      raise exception 'VERIFY(d5): a reserved fill wrote the price history'; end if;
    if (select count(*) from public.player_ledger where kind = 'trade' and meta->>'reserved' = 'true'
          and ((user_id = v_b and intent like 'market\_buy:' || v_lid || ':%' and gold = -v_gross)
            or (user_id = v_a and intent like 'market\_sold:' || v_lid || ':%' and gold = v_gross - v_cut))) <> 2 then
      raise exception 'VERIFY(d5): the take is not one ledger row on each side'; end if;

    -- d6 THE FRIEND DECLINES THE REST: home to A's Storage, one row on A; the retry is replayed and moves nothing.
    v_sa := (select qty from public.account_bank where user_id = v_a and item_id = v_item);
    v := public.hr_offer_decline(0, (k || '0006')::uuid, v_lid);
    if coalesce(v->>'ok', '') <> 'true' or not (v ? 'version') or (v->'declined'->>'qty')::bigint <> 2 then
      raise exception 'VERIFY(d6): the decline answered %', left(v::text, 400); end if;
    if exists (select 1 from public.market_listings where id = v_lid)
       or (select qty from public.account_bank where user_id = v_a and item_id = v_item) <> v_sa + 2
       or (select count(*) from public.player_ledger where user_id = v_a and intent = 'market_declined:' || v_lid and qty = 2) <> 1 then
      raise exception 'VERIFY(d6): the decline did not send exactly the rest home, journalled once'; end if;
    v := public.hr_offer_decline(0, (k || '0006')::uuid, v_lid);
    if coalesce(v->>'replayed', '') <> 'true' or coalesce(v->>'ok', '') <> 'true'
       or (select qty from public.account_bank where user_id = v_a and item_id = v_item) <> v_sa + 2 then
      raise exception 'VERIFY(d6): the decline''s retry answered % or moved goods', left(v::text, 300); end if;

    -- d7 THE REFUSALS.
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_offer_send(0, (k || '0007')::uuid, v_item, 1, v_floor, v_a::text);
    if v->>'error' is distinct from 'self' then raise exception 'VERIFY(d7): an offer to oneself answered %', v; end if;
    v := public.hr_offer_send(0, (k || '0008')::uuid, v_item, 1, v_floor, v_name || 'x');
    if v->>'error' is distinct from 'no_player' then raise exception 'VERIFY(d7): an offer to nobody answered %', v; end if;
    v := public.hr_offer_send(0, (k || '0009')::uuid, v_item, 1, v_floor - 1, v_name);
    if v->>'error' is distinct from 'price_below_shop' then raise exception 'VERIFY(d7): an offer under the floor answered %', v; end if;
    v := public.hr_offer_send(0, (k || '000a')::uuid, v_item, 1, v_floor, v_name);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(d7): an offer answered %', left(v::text, 300); end if;
    v := public.hr_offer_send(0, (k || '000a')::uuid, v_item, 1, v_floor, v_c::text);
    if v->>'error' is distinct from 'intent_mismatch' then
      raise exception 'VERIFY(d7): the same key for another friend answered %', v; end if;
    insert into public.chat_blocks (blocker_id, blocked_id) values (v_c, v_a);
    v := public.hr_offer_send(0, (k || '000b')::uuid, v_item, 1, v_floor, v_c::text);
    if v->>'error' is distinct from 'unavailable' then raise exception 'VERIFY(d7): an offer to a player who blocked the seller answered %', v; end if;
    v := public.hr_offer_send(0, (k || '000c')::uuid, v_item, 1, v_floor, v_d::text);
    if v->>'error' is distinct from 'gm_walled' then raise exception 'VERIFY(d7): an offer to a Game Master''s walled account answered %', v; end if;
    for v_n in 1..9 loop
      delete from public.hr_rate_counters where user_id = v_a;
      v := public.hr_offer_send(0, (k || lpad(to_hex(256 + v_n), 4, '0'))::uuid, v_item, 1, v_floor, v_name);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(d7): offer % of 10 answered %', v_n + 1, left(v::text, 300); end if;
    end loop;
    v := public.hr_offer_send(0, (k || '0200')::uuid, v_item, 1, v_floor, v_name);
    if v->>'error' is distinct from 'too_many_offers' or (v->>'limit')::int <> 10 then
      raise exception 'VERIFY(d7): an 11th open offer to one player answered %', v; end if;

    -- d8 THE RESERVATION IS IMMUTABLE.
    select id into v_lid2 from public.market_listings where user_id = v_a and reserved_for = v_b limit 1;
    begin
      update public.market_listings set reserved_for = null where id = v_lid2;
      raise exception 'VERIFY(d8): a reservation was cleared (the listing joined the open book)';
    exception when insufficient_privilege then null;
    end;
    begin
      update public.market_listings set reserved_for = v_c where id = v_lid2;
      raise exception 'VERIFY(d8): a reservation was moved to another account';
    exception when insufficient_privilege then null;
    end;

    -- d9 THE ENGINE'S LIST STILL LISTS TO THE OPEN BOOK.
    v := public.hr_market_list(v_a, 0, null, (k || '0201')::uuid, 'storage', v_item, 1, v_floor);
    if coalesce(v->>'ok', '') <> 'true' or not (v ? 'version') or (v->'listed' ? 'reserved')
       or (select reserved_for from public.market_listings where id = (v->'listed'->>'listing_id')::uuid) is not null then
      raise exception 'VERIFY(d9): hr_market_list answered %', left(v::text, 300); end if;
    v := public.hr_market_list(v_a, 0, null, (k || '0201')::uuid, 'storage', v_item, 1, v_floor);
    if coalesce(v->>'replayed', '') <> 'true' or not (v ? 'version') then
      raise exception 'VERIFY(d9): hr_market_list''s retry answered %', left(v::text, 300); end if;

    raise exception using errcode = 'HR912', message = 'market-reserved §8 complete - rolling back';
  exception when sqlstate 'HR912' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (v_a, v_b, v_c, v_d))
     or exists (select 1 from public.hr_gm_accounts where user_id = v_d) or exists (select 1 from public.profiles where id = v_d)
     or exists (select 1 from public.market_listings where user_id in (v_a, v_b, v_c) or reserved_for = v_d)
     or exists (select 1 from public.market_sales where seller_user_id in (v_a, v_b, v_c) or buyer_user_id in (v_a, v_b, v_c))
     or exists (select 1 from public.account_bank where user_id in (v_a, v_b, v_c)) then
    raise exception 'VERIFY(e): §8 LEAKED a probe row'; end if;
  raise notice 'market-reserved: a listing reserved for one player (seen, taken and declined by that player only, kept off '
               'the public book and its price history, every rule the open book''s); all green';
end $$;
