-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1251-crowns-book.sql — THE CROWNS BOOK AND THE CROWNS STORE, CLOSED: AN ACCOUNT'S BALANCE AND ITS APPEND-ONLY
--   JOURNAL, ONE BUY VERB, AND THE FIRST STORE ROWS, THE 16 WARDROBE LOOKS THE ACCOUNT KEEPS FOR EVERY HERO
--   (lane/crowns-book, backend-architect, 2026-12-14; docs/design/redesign/10-premium.md section 4; the wardrobe calls of 2026-12-14;
--   CLAUDE.md section 1: Crowns are bought with real money or from players for gold, never earned in play, a server-owned journalled
--   currency).
--
-- STATUS: supabase/migration-notes/1251-crowns-book.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1250-crown-store-catalogue.generated.sql (hr_crown_store_items,
--   hr_crown_store_rule) and after 1068-faction-company.sql (the hr_outfit_owned this file restates). Applied as ONE transaction by the
--   apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: none (no engine module reads a look or a Crown).
--   CLIENT: none has to land first (a client that does not read `crowns` ignores it; the Shop tab lane builds the reader, the buy press
--   and the Wardrobe shelves on this contract).
-- ON THE PRE-EA SECURITY LIST (S-112, docs/design/redesign/13-security-list.md): REAL MONEY, the first Crowns surface.
--
-- ── WHAT THIS FILE IS, AND WHAT IT IS NOT ─────────────────────────────────────
--   IT IS the book every Crown will move through and the one verb that spends from it. IT IS CLOSED: the server switch `crowns`
--   (hr_feature_switches, 2027-03-21-feature-switches.sql's house pattern) lands OFF, and the verb refuses `crowns_closed` for every
--   account the switch does not name. NOTHING HERE CREDITS A CROWN: no credit verb, no grant, no beta allowance, no Steam hook. The
--   journal's own CHECK admits only a spend (a negative movement), so no row this database can hold raises a balance; no function on
--   the chain writes account_crowns but the buy, which only lowers it. The Steam purchase lane adds the credit (a verified purchase,
--   kind widened in the same file) and opens the switch, with its own Security review.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   account_crowns (user_id, balance, version, updated_at)  NEW. One row an account that ever held Crowns; no row is a balance of 0.
--       balance >= 0 (CHECK). version rises by one with every movement. RLS on, no policy, no privilege for any client role. Written ONLY
--       by hr_crown_store_buy (a debit, under the row's lock). Goes with the account (auth.users on delete cascade).
--   crowns_journal (id, user_id, slot, kind, delta, balance, ref, idem, at)  NEW, APPEND-ONLY. One row a movement of an account's Crowns:
--       kind 'spend' only today (delta < 0, CHECK), the balance after it, ref (what it bought: the store item), idem (the press's key,
--       unique an account), slot (the hero that pressed), at (the server's clock). A trigger refuses every UPDATE, DELETE and TRUNCATE,
--       with no retention window: a real-money record is kept. No foreign key to the account, so it outlives an account's deletion as a
--       payments record does. RLS on, no policy, no client privilege.
--   account_looks (user_id, look, item, crowns, slot, journal_id, bought_at)  NEW. One row a look an ACCOUNT bought for Crowns, pk
--       (user_id, look): every hero of the account wears it, with or without Premium, for good; never traded. journal_id is the
--       journal row that paid for it (unique, foreign key): the database refuses a kept look no spend paid for. RLS on, no policy, no
--       client privilege. Written ONLY by hr_crown_store_buy. Goes with the account (auth.users on delete cascade).
--   hr_feature_switches 'crowns'  NEW ROW, scope off. The store's door, the server's alone (no client constant): moved only by a
--       Coordinator-applied migration (off | accounts | testers | everyone), so the Steam lane can open it for QA accounts first.
--   hr_crown_store_offers() -> setof (item, kind, look, crowns, ordinal)  internal: the store rows a player can buy NOW, the ONE list the
--       section and the verb read: a catalogue row whose look is a premium hr_outfits row (a look no hero can wear is never sold; the
--       wardrobe lane lands the 16 outfit rows, until then the list is empty). A premium row is never a bundle's or a faction look:
--       hr_outfits_bundle_shape and hr_outfits_pieces_shape refuse it, and §0 pins both.
--   hr_outfit_owned(user, slot)  RESTATED (1068-faction-company.sql's image + ONE door): a look in account_looks for the user is owned by
--       every slot. Every other door exactly as before.
--   THE SECTION `crowns` (hr_state_sections -> hr_crowns_view(user, slot)), the same on every hero of the account:
--       { open (the switch, for this account), balance, version (the book's: a client keeps the newest across its heroes), owned: [looks
--         the account keeps, oldest first], store: [{ item, kind, look, crowns }] (hr_crown_store_offers, shelf order), per_day,
--         today (store buys this UTC day) }
--   hr_crown_store_buy(p_slot, p_item, p_price_seen, p_idem) -> jsonb   NEW, REAL MONEY, client (authenticated). The signed-in account buys
--       store item p_item, pressed from its hero in p_slot, at p_price_seen, which must be the server's price. On success: the ENVELOPE
--       (hr_state_of of the pressing hero, rule 11) || { charged: { item, look, crowns, balance } }. A refusal a reload would answer
--       differently (closed, not sellable, owned, the day, the price, the balance) carries the envelope with ok false, so the client
--       re-renders the server's.
--   ERRORS: not_signed_in, bad_slot, bad_idem, bad_item (a malformed id, or none the catalogue holds), bad_quote (no price, or not a
--     whole number 1 to 100,000), rate_limited (hr_rpc_gate 'outfit'), no_character, crowns_closed, catalogue_missing (a catalogue row
--     no hero can wear yet), owned, crowns_daily_cap { per_day, today }, quote_changed { price, sent }, short_crowns { price, balance },
--     intent_mismatch (hr_intent_replay's), intent_in_flight. hr_closed / hr_banned / hr_gm_walled (hr_access_check, via the gate).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   Lock order hero -> book: hr_hunt_lock (the settle's per-hero lock: the pressing hero's version and envelope), then the account's
--   account_crowns row FOR UPDATE (the book's lock, held to commit). Ownership, the day's count and the balance are read UNDER the book
--   lock, so two heroes of one account pressing at once serialise on that row and the second reads the first's look (owned) and its
--   balance; account_looks' primary key and the journal's (user_id, idem) are the database's second line. No account_crowns row is a
--   balance of 0: nothing can be bought, so no lock is needed to refuse it. Nothing here locks in the other order (a settle never reads
--   the book; a future credit takes the book row alone).
--   THE KEY: read before the lock (a replay answers at once) and again under it (a second press that waited answers the first one's
--   decision, 2027-04-19-key-under-lock.sql); hr_intent_replay holds the key's own lock (1130-keys-under-lock.sql). It names the item
--   and the price, so a key never buys another item or a price the player was not shown. It is claimed (player_intents, {ok:true}) in
--   the debit's transaction before the balance moves; a balance too short deletes the claim, so the same key may be pressed again once
--   Crowns are there. A success replays as the envelope with `replayed`, spending nothing. A NEW key for a kept look is `owned`.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   One client verb; Crowns move OUT only (a spend), into a look that gives no power and never crosses to another player. The price,
--   the item, the look, the ownership, the day and the clock are the server's: p_price_seen is compared, never charged; p_item is a
--   catalogue id checked against ^[a-z0-9_]{1,40}$ before any lock, so no client text reaches the key, the journal or a log but a short
--   word. Bounds: one item a call; per_day (10) store buys an account a UTC day (a blast radius against a runaway client); the `outfit`
--   rate bucket (20 a minute). While the switch is off the verb moves nothing for anyone. The book cannot be raised by any code here.
--   What crosses to other players is the worn look's id, through hr_outfit_owned and the town look, as every outfit's.
--
-- ── COST (rows and bytes at 100x players: ~10,000 accounts, ~40,000 heroes) ──
--   account_crowns: one row a paying account (~60 bytes). crowns_journal: one row a movement, ~100 bytes; the store's at most per_day an
--   account a day, in practice a few a month: 10,000 accounts x 5 a month = 50,000 rows a month, ~5 MB a month, kept (index on
--   (user_id, at) for the day's count). account_looks: at most one row an account a look (16 today: 160,000 rows, ~15 MB at the cap).
--   Per envelope: the section is one pk read of the book, one of the rule, one of the switch, one index range count of today's spends,
--   the account's kept looks (pk prefix) and the store (16 rows joined to hr_outfits by pk). hr_outfit_owned gains one pk-prefix read
--   of account_looks a call (it is called once a hero a look: the outfit section, a town look touch, a party view seat). No settle
--   writes or reads the book; no per-tick row.
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Revoke and drop hr_crown_store_buy (and its hr_client_rpc_baseline row), delete the `crowns` section row and the switch row, drop
--   hr_crowns_view and hr_crown_store_offers, and restate hr_outfit_owned from its pre-image (1068-faction-company.sql's, §0's md5).
--   account_crowns, crowns_journal and account_looks hold what players paid for: keep them (dropping them is a refund decision, never a
--   rollback). While the switch is off and no credit exists all three are empty.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_crown_store_items') is null or to_regclass('public.hr_crown_store_rule') is null then
    raise exception 'PRECONDITION: apply 1250-crown-store-catalogue.generated.sql first (hr_crown_store_items, hr_crown_store_rule)'; end if;
  if to_regclass('public.player_state') is null or to_regclass('public.player_intents') is null or to_regclass('public.hr_outfits') is null
     or to_regclass('public.hr_faction_company_claims') is null or to_regclass('public.player_cosmetics') is null
     or to_regclass('public.hr_feature_switches') is null or to_regclass('public.hr_state_sections') is null
     or to_regclass('public.hr_client_rpc_baseline') is null or to_regclass('public.hr_access_allowlist') is null then
    raise exception 'PRECONDITION: a table this file reads or writes is absent'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_outfits' and column_name = 'pieces')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_outfits' and column_name = 'bundle') then
    raise exception 'PRECONDITION: hr_outfits.bundle and hr_outfits.pieces (2027-04-30-sweeps-coat.sql, 2027-05-19-faction-outfit-path.sql)'; end if;
  -- The store sells premium rows only and trusts the TABLE to keep a bundle's look and a faction look off them: both CHECKs must stand.
  if not exists (select 1 from pg_constraint where conrelid = 'public.hr_outfits'::regclass and conname = 'hr_outfits_bundle_shape'
                    and pg_get_constraintdef(oid) like '%NOT premium%')
     or not exists (select 1 from pg_constraint where conrelid = 'public.hr_outfits'::regclass and conname = 'hr_outfits_pieces_shape'
                    and pg_get_constraintdef(oid) like '%NOT premium%') then
    raise exception 'PRECONDITION: hr_outfits_bundle_shape and hr_outfits_pieces_shape keep a bundle and a faction look off premium rows'; end if;
  if to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_feature_on(text,uuid)') is null
     or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null
     or to_regprocedure('public.hr_premium_active(uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_outfit_set(integer,text,jsonb,uuid)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a helper this file calls is absent'; end if;
  -- THE PIN: hr_outfit_owned is 1068-faction-company.sql's image (pre) or this file's own (post, a second apply); anything else is a
  -- body another lane moved, and restating over it would drop that change.
  select md5(prosrc) into v_md5 from pg_proc where oid = 'public.hr_outfit_owned(uuid,integer)'::regprocedure;
  if v_md5 is null or v_md5 not in ('c22dee908e7f696a004348b4503f91aa', '8c92e0f5031c06ea44e96d3f580bd51a') then
    raise exception 'PRECONDITION: hr_outfit_owned is not 1068-faction-company.sql''s image nor this file''s (md5 %): re-derive the restatement', v_md5; end if;
end $mig$;

-- ── §1 THE BOOK, ITS JOURNAL AND THE ACCOUNT'S LOOKS ─────────────────────────
create table if not exists public.account_crowns (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  balance    bigint      not null default 0 check (balance >= 0),
  version    bigint      not null default 0 check (version >= 0),
  updated_at timestamptz not null default now()
);
comment on table public.account_crowns is
  '1251-crowns-book.sql (10-premium section 4): an ACCOUNT''s Crowns, one row an account that ever held any (no row is 0); balance >= 0, '
  'version up one a movement. Written ONLY by hr_crown_store_buy (a debit, under this row''s lock); every movement is a crowns_journal row. '
  'Nothing in this file credits a Crown.';
alter table public.account_crowns enable row level security;
revoke all on public.account_crowns from public, anon, authenticated, service_role;

create table if not exists public.crowns_journal (
  id      bigint      generated always as identity primary key,
  user_id uuid        not null,
  slot    smallint    check (slot is null or slot between 0 and 5),
  kind    text        not null,
  delta   bigint      not null,
  balance bigint      not null check (balance >= 0),
  ref     text        not null check (ref ~ '^[a-z0-9_]{1,40}$'),
  idem    uuid        not null,
  at      timestamptz not null default now(),
  -- ONLY A SPEND, today: a row that raises a balance cannot be written (the Steam lane widens this with its verified credit)
  constraint crowns_journal_movement check (kind = 'spend' and delta < 0),
  constraint crowns_journal_key unique (user_id, idem)
);
create index if not exists crowns_journal_user_at on public.crowns_journal (user_id, at);
comment on table public.crowns_journal is
  '1251-crowns-book.sql (10-premium section 4): every movement of an account''s Crowns, APPEND-ONLY (hr_crowns_journal_frozen refuses '
  'UPDATE, DELETE and TRUNCATE, no retention window): kind (spend only today), delta, the balance after, ref (what it bought), idem (the '
  'press''s key), slot (the hero that pressed), at (the server''s clock). No foreign key to the account: a payments record outlives it.';
alter table public.crowns_journal enable row level security;
revoke all on public.crowns_journal from public, anon, authenticated, service_role;

create or replace function public.hr_crowns_journal_frozen()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- CROWNS-BOOK (1251-crowns-book.sql): the Crowns journal is a real-money record. A movement is corrected by a new row, never an edit.
  raise exception 'crowns_journal is append-only (attempted %)', tg_op using errcode = 'check_violation';
end $fn$;
drop trigger if exists hr_crowns_journal_frozen on public.crowns_journal;
create trigger hr_crowns_journal_frozen
  before update or delete on public.crowns_journal
  for each row execute function public.hr_crowns_journal_frozen();
drop trigger if exists hr_crowns_journal_no_truncate on public.crowns_journal;
create trigger hr_crowns_journal_no_truncate
  before truncate on public.crowns_journal
  for each statement execute function public.hr_crowns_journal_frozen();

create table if not exists public.account_looks (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  look       text        not null check (look ~ '^[a-z0-9_]{1,32}$'),
  item       text        not null check (item ~ '^[a-z0-9_]{1,40}$'),
  crowns     bigint      not null check (crowns > 0),
  slot       smallint    not null check (slot between 0 and 5),
  journal_id bigint      not null unique references public.crowns_journal (id),
  bought_at  timestamptz not null default now(),
  primary key (user_id, look)
);
comment on table public.account_looks is
  '1251-crowns-book.sql (the wardrobe, 2026-12-14): a look an ACCOUNT bought for Crowns, kept for good by every hero of it with or without '
  'Premium (hr_outfit_owned''s account door), never traded. journal_id is the crowns_journal spend that paid for it. Written ONLY by '
  'hr_crown_store_buy under the book''s lock.';
alter table public.account_looks enable row level security;
revoke all on public.account_looks from public, anon, authenticated, service_role;

-- THE DOOR: off. Moved only by a Coordinator-applied migration (2027-03-21-feature-switches.sql: off | accounts | testers | everyone).
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('crowns', 'off', '1251-crowns-book.sql: the Crowns store and book (hr_crown_store_buy; the `crowns` section''s open); off = crowns_closed for everyone, nothing moves')
  on conflict (switch_id) do nothing;

-- ── §2 THE OFFERS AND THE SECTION ────────────────────────────────────────────
create or replace function public.hr_crown_store_offers()
returns table (item text, kind text, look text, crowns bigint, ordinal int)
language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin
  -- CROWNS-BOOK (1251-crowns-book.sql): the store rows a player can buy NOW, the one list the section and the verb read. A catalogue row
  -- is sold only while its look is a premium outfit row (the table keeps bundles and faction looks off those, §0): a look no hero can
  -- wear is never sold.
  return query
    select c.item, c.kind, c.look, c.crowns, c.ordinal
      from public.hr_crown_store_items c
      join public.hr_outfits o on o.outfit_id = c.look
     where o.premium
     order by c.ordinal;
end $fn$;

create or replace function public.hr_crowns_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_b public.account_crowns%rowtype; v_per int; v_today int;
begin
  -- THE SECTION `crowns` (1251-crowns-book.sql): the ACCOUNT's book and store, the same on every hero (p_slot names none of it).
  if p_user is null then return null; end if;
  select * into v_b from public.account_crowns a where a.user_id = p_user;
  select r.per_day into v_per from public.hr_crown_store_rule r;
  select count(*)::int into v_today from public.crowns_journal j
   where j.user_id = p_user and j.kind = 'spend' and j.at >= public.hr_utc_day_start(now());
  return jsonb_build_object(
    'open', public.hr_feature_on('crowns', p_user),
    'balance', coalesce(v_b.balance, 0),
    'version', coalesce(v_b.version, 0),
    'owned', coalesce((select jsonb_agg(a.look order by a.bought_at, a.look) from public.account_looks a where a.user_id = p_user), '[]'::jsonb),
    'store', coalesce((select jsonb_agg(jsonb_build_object('item', s.item, 'kind', s.kind, 'look', s.look, 'crowns', s.crowns) order by s.ordinal)
                         from public.hr_crown_store_offers() s), '[]'::jsonb),
    'per_day', v_per,
    'today', v_today);
end $fn$;

-- ── §3 THE VERB ──────────────────────────────────────────────────────────────
create or replace function public.hr_crown_store_buy(p_slot int, p_item text, p_price_seen bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb  constant text := 'crown_store_buy';
  v_uid   uuid := auth.uid();
  v_verb  text;
  v_r     jsonb;
  v_o     record;
  v_bal   bigint;
  v_per   int;
  v_today int;
  v_after bigint;
  v_jid   bigint;
begin
  -- CROWN-STORE-BUY (1251-crowns-book.sql): one press, one store item, at the server's price, from the ACCOUNT's Crowns.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,40}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_item')); end if;
  if p_price_seen is null or p_price_seen < 1 or p_price_seen > 100000 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE KEY names the item and the price, so a key can never buy another item or a price the player was not shown.
  v_verb := 'crown_store:' || p_item || ':' || p_price_seen;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE LOCK: the hero (the book comes next, under it).
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  -- THE DOOR: the server's switch for this account, never a client flag.
  if not public.hr_feature_on('crowns', v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'crowns_closed')); end if;
  -- THE ITEM, from the server's offers: never the client's words.
  select s.item, s.kind, s.look, s.crowns into v_o from public.hr_crown_store_offers() s where s.item = p_item;
  if not found then
    if not exists (select 1 from public.hr_crown_store_items c where c.item = p_item) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_item')); end if;
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'catalogue_missing', 'detail', jsonb_build_object('item', p_item)));
  end if;
  -- THE BOOK'S LOCK: the account's row, held to commit. No row is a balance of 0 (nothing can be bought, nothing to lock).
  select a.balance into v_bal from public.account_crowns a where a.user_id = v_uid for update;
  v_bal := coalesce(v_bal, 0);
  -- UNDER IT: what the account keeps, the day's buys and the price.
  if exists (select 1 from public.account_looks l where l.user_id = v_uid and l.look = v_o.look) then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'owned', 'detail', jsonb_build_object('item', p_item, 'look', v_o.look))); end if;
  select r.per_day into v_per from public.hr_crown_store_rule r;
  select count(*)::int into v_today from public.crowns_journal j
   where j.user_id = v_uid and j.kind = 'spend' and j.at >= public.hr_utc_day_start(now());
  if v_per is null or v_today >= v_per then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'crowns_daily_cap', 'detail', jsonb_build_object('per_day', v_per, 'today', v_today))); end if;
  if v_o.crowns <> p_price_seen then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'quote_changed', 'detail', jsonb_build_object('price', v_o.crowns, 'sent', p_price_seen))); end if;
  -- THE CLAIM, in this transaction, before the book moves (a refusal above claimed nothing).
  insert into public.player_intents (user_id, intent_id, slot, intent, result)
  values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true))
  on conflict (user_id, intent_id) do nothing;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'intent_in_flight')); end if;
  -- THE DEBIT: only while the balance holds the price (the row is locked, so this is the one check).
  update public.account_crowns set balance = balance - v_o.crowns, version = version + 1, updated_at = now()
   where user_id = v_uid and balance >= v_o.crowns
  returning balance into v_after;
  if not found then
    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'short_crowns', 'detail', jsonb_build_object('price', v_o.crowns, 'balance', v_bal)));
  end if;
  -- THE JOURNAL: one row, the movement and the balance after it, on the server's clock.
  insert into public.crowns_journal (user_id, slot, kind, delta, balance, ref, idem)
  values (v_uid, p_slot, 'spend', -v_o.crowns, v_after, p_item, p_idem)
  returning id into v_jid;
  -- THE LOOK, the account's for good, tied to the row that paid for it.
  insert into public.account_looks (user_id, look, item, crowns, slot, journal_id)
  values (v_uid, v_o.look, p_item, v_o.crowns, p_slot, v_jid);
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  -- rule 11 (CLAUDE.md §6): the hero as the purchase left it, and what the server charged.
  return public.hr_state_of(v_uid, p_slot)
         || jsonb_build_object('charged', jsonb_build_object('item', p_item, 'look', v_o.look, 'crowns', v_o.crowns, 'balance', v_after));
end $fn$;

-- ── §3a WHO OWNS AN OUTFIT: + the account's kept looks ───────────────────────
create or replace function public.hr_outfit_owned(p_user uuid, p_slot integer)
 returns text[]
 language plpgsql
 stable
 set search_path = public, pg_catalog
as $plc$
-- SWEEPS-COAT (2027-04-30-sweeps-coat.sql): a bundle outfit is the hero's only once it used the bundle. plpgsql, planned once a backend
-- (2027-02-10-settle-plan-cache.generated.sql's reason).
-- FACTION-OUTFIT-PATH (2027-05-19-faction-outfit-path.sql): a faction look is the hero's while it holds every piece the look names.
-- FACTION-COMPANY (1068-faction-company.sql): the pieces are the COMPANY's, so one claim dresses every hero of the account.
-- CROWNS-BOOK (1251-crowns-book.sql): a look the ACCOUNT bought for Crowns (account_looks) is every one of its heroes', for good.
#variable_conflict use_column
declare
  v_held text[];
  v_kept text[];
begin
  -- THE COMPANY'S CLAIMS, read once (the primary key's prefix): never taken back, so a swap keeps every look they own
  select coalesce(array_agg(c.piece_id), '{}') into v_held
    from public.hr_faction_company_claims c where c.user_id = p_user;
  -- THE ACCOUNT'S KEPT LOOKS, read once (the primary key's prefix): bought for Crowns, never taken back, every slot's
  select coalesce(array_agg(a.look), '{}') into v_kept
    from public.account_looks a where a.user_id = p_user;
  return (select coalesce(array_agg(o.outfit_id order by o.sort), '{}')
            from public.hr_outfits o
           where o.outfit_id = any (v_kept)
              or case when o.bundle is not null
                      then exists (select 1 from public.player_cosmetics c
                                    where c.user_id = p_user and c.slot = p_slot and c.kind = 'outfit' and c.code = o.outfit_id)
                      when o.pieces is not null
                      then o.pieces <@ v_held
                      else not o.premium or public.hr_premium_active(p_user, p_slot, now()) end);
end
$plc$;

-- ── §3b GRANTS: revoke from PUBLIC first; the client gets exactly the verb; everything else owner-only ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_crown_store_offers()', 'public.hr_crowns_view(uuid,integer)', 'public.hr_crowns_journal_frozen()',
                               'public.hr_outfit_owned(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  revoke all on function public.hr_crown_store_buy(integer, text, bigint, uuid) from public, anon, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_crown_store_buy(integer, text, bigint, uuid) from %I', v_role); end if;
  end loop;
  grant execute on function public.hr_crown_store_buy(integer, text, bigint, uuid) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_crown_store_buy', 'p_slot integer, p_item text, p_price_seen bigint, p_idem uuid', 'authenticated',
   'added 1251-crowns-book.sql (lane/crowns-book): REAL MONEY (the Crowns store, 10-premium section 4) - spends the account''s Crowns on one store item (a wardrobe look the account keeps) at the server''s price; refuses crowns_closed while the switch is off, owned, quote_changed, short_crowns, crowns_daily_cap; credits nothing; pre-EA Security list S-112')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;
insert into public.hr_state_sections (key, fn, note) values
  ('crowns', 'hr_crowns_view', '1251-crowns-book.sql: the account''s Crowns book and store, the same on every hero (open, balance, version, owned [looks], store [{item, kind, look, crowns}], per_day, today)')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: the verb is exactly the signed-in client's, SECURITY DEFINER with a pinned search_path, on the baseline with its exact
--     identity; the internals owner-only; the three tables RLS on with no policy and no client privilege; the journal's triggers
--     attached; the switch row there; the section registered; hr_outfit_owned on its post pin; the hygiene detector quiet.
-- (b) CLOSED: a funded account pressing the right item at the right price with the switch off is crowns_closed, carrying the envelope,
--     and nothing moves (the book, the journal, the looks, the keys).
-- (c) OPEN (the switch naming only the probe account; Premium off on both heroes, so the account door alone can own a look): a store look
--     is owned by neither hero; a forged item, a malformed one and a forged price move nothing (bad_item, bad_item, quote_changed with the
--     server's price); the right press spends exactly the price, writes one journal row (spend, the balance after, the item, the key),
--     one kept look tied to it and the envelope (crowns.owned, crowns.balance, the hero's next version); both heroes own the look and the
--     OTHER hero wears it through hr_outfit_set; the same key replays and spends nothing; a new key is owned.
-- (d) SHORT AND THE DAY: one Crown short is short_crowns (nothing moved, the key free again); per_day buys a day, then crowns_daily_cap.
-- (e) THE JOURNAL: an UPDATE, a DELETE and a crediting row are refused; the book's balance is the journal's last balance.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2125101';
  k    constant text := '000000c0-0000-4000-b000-00a21251';
  v    jsonb; v_txt text; v_role text; v_ver bigint; v_n int; v_i int; v_per int;
  v_a  record; v_b record; v_items text[]; v_fund bigint;
begin
  -- (a) THE SURFACE
  v_txt := 'public.hr_crown_store_buy(integer,text,bigint,uuid)';
  if not has_function_privilege('authenticated', v_txt, 'execute') then raise exception '1251 §4(a): the signed-in client cannot run %', v_txt; end if;
  foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
      raise exception '1251 §4(a): % can execute %', v_role, v_txt; end if;
  end loop;
  if not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated' and b.proname = 'hr_crown_store_buy'
                  and b.identity_args = pg_get_function_identity_arguments(v_txt::regprocedure)) then
    raise exception '1251 §4(a): % is not on the client baseline with its exact identity', v_txt; end if;
  if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
     or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%') then
    raise exception '1251 §4(a): % is not SECURITY DEFINER with a pinned search_path', v_txt; end if;
  foreach v_txt in array array['public.hr_crown_store_offers()', 'public.hr_crowns_view(uuid,integer)', 'public.hr_crowns_journal_frozen()',
                               'public.hr_outfit_owned(uuid,integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
        raise exception '1251 §4(a): % can execute %', v_role, v_txt; end if;
    end loop;
  end loop;
  foreach v_txt in array array['public.account_crowns', 'public.crowns_journal', 'public.account_looks'] loop
    if not (select c.relrowsecurity from pg_class c where c.oid = v_txt::regclass)
       or exists (select 1 from pg_policies where schemaname = 'public' and tablename = split_part(v_txt, '.', 2)) then
      raise exception '1251 §4(a): % is not RLS on with no policy', v_txt; end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_table_privilege(v_role, v_txt, 'select') or has_table_privilege(v_role, v_txt, 'insert')
         or has_table_privilege(v_role, v_txt, 'update') or has_table_privilege(v_role, v_txt, 'delete')
         or has_table_privilege(v_role, v_txt, 'truncate') then
        raise exception '1251 §4(a): % holds a privilege on %', v_role, v_txt; end if;
    end loop;
  end loop;
  if (select count(*) from pg_trigger t where t.tgrelid = 'public.crowns_journal'::regclass and not t.tgisinternal
        and t.tgfoid = 'public.hr_crowns_journal_frozen()'::regprocedure and t.tgenabled <> 'D') <> 2 then
    raise exception '1251 §4(a): the journal''s two append-only triggers are not both attached and enabled'; end if;
  if not exists (select 1 from public.hr_feature_switches where switch_id = 'crowns') then
    raise exception '1251 §4(a): the crowns switch row is absent'; end if;
  if not exists (select 1 from public.hr_state_sections where key = 'crowns' and fn = 'hr_crowns_view') then
    raise exception '1251 §4(a): the crowns section is not registered'; end if;
  if (select md5(prosrc) from pg_proc where oid = 'public.hr_outfit_owned(uuid,integer)'::regprocedure) is distinct from '8c92e0f5031c06ea44e96d3f580bd51a' then
    raise exception '1251 §4(a): hr_outfit_owned is not on this file''s post pin'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select r.per_day into v_per from public.hr_crown_store_rule r;
  if v_per is null or (select count(*) from public.hr_crown_store_items) < v_per + 1 then
    raise exception '1251 §4: the catalogue holds fewer than per_day + 1 items to probe the day with'; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1251 crowns-book probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1251 §4: hr_create_character(0) refused: %', v; end if;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1251 §4: hr_create_character(1) refused: %', v; end if;
    -- FIXTURES (rolled back): every store look an outfit row a hero could wear while Premium runs (the wardrobe lane lands the real
    -- rows; a row it landed already stays as it is), Premium off on both heroes, and a balance.
    insert into public.hr_outfits (outfit_id, premium, regions, sort)
    select c.look, true, '{}', 9000 + c.ordinal from public.hr_crown_store_items c on conflict (outfit_id) do nothing;
    update public.hr_flags set enabled = false where key = 'beta_premium';
    update public.player_state set premium_until = null where user_id = c_u;
    v_fund := 1000000;
    insert into public.account_crowns (user_id, balance) values (c_u, v_fund);
    -- the first probe look one hero 1 can wear (1253-outfit-versions.sql: a look only for a role it has a version for; read through
    -- to_jsonb so the file still runs before hr_outfits.roles exists), then the shelf order
    select array_agg(s.item order by (select coalesce(to_jsonb(o)->'roles', 'null'::jsonb) = 'null'::jsonb
                                             or to_jsonb(o)->'roles' ? coalesce(public.hr_role_view(c_u, 1)->>'id', '')
                                        from public.hr_outfits o where o.outfit_id = s.look) desc, s.ordinal)
      into v_items from public.hr_crown_store_offers() s;
    if coalesce(array_length(v_items, 1), 0) < v_per + 1 then raise exception '1251 §4: the probe looks are not all on offer: %', v_items; end if;
    select s.item, s.look, s.crowns into v_a from public.hr_crown_store_offers() s where s.item = v_items[1];

    -- (b) CLOSED
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'crowns';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_crown_store_buy(0, v_a.item, v_a.crowns, (k || '0001')::uuid);
    if v->>'error' is distinct from 'crowns_closed' or not (v ? 'state') or (v #>> '{crowns,open}')::boolean then
      raise exception '1251 §4(b): a press while closed answered %', v - 'state'; end if;
    if (select balance from public.account_crowns where user_id = c_u) <> v_fund or exists (select 1 from public.crowns_journal where user_id = c_u)
       or exists (select 1 from public.account_looks where user_id = c_u)
       or exists (select 1 from public.player_intents where user_id = c_u and intent like 'crown\_store:%') then
      raise exception '1251 §4(b): a press while closed moved something'; end if;

    -- (c) OPEN, for the probe account only
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_u] where switch_id = 'crowns';
    if v_a.look = any (public.hr_outfit_owned(c_u, 0)) or v_a.look = any (public.hr_outfit_owned(c_u, 1)) then
      raise exception '1251 §4(c): a hero with no Premium owns a store look before it is bought'; end if;
    v := public.hr_crown_store_buy(0, 'look_no_such_look', v_a.crowns, (k || '0002')::uuid);
    if v->>'error' is distinct from 'bad_item' then raise exception '1251 §4(c): a forged item answered %', v - 'state'; end if;
    v := public.hr_crown_store_buy(0, 'Look''s', v_a.crowns, (k || '0003')::uuid);
    if v->>'error' is distinct from 'bad_item' then raise exception '1251 §4(c): a malformed item answered %', v - 'state'; end if;
    v := public.hr_crown_store_buy(0, v_a.item, v_a.crowns - 1, (k || '0004')::uuid);
    if v->>'error' is distinct from 'quote_changed' or (v #>> '{detail,price}')::bigint <> v_a.crowns or not (v ? 'state') then
      raise exception '1251 §4(c): a forged price answered %', v - 'state'; end if;
    if (select balance from public.account_crowns where user_id = c_u) <> v_fund or exists (select 1 from public.crowns_journal where user_id = c_u)
       or exists (select 1 from public.account_looks where user_id = c_u) then
      raise exception '1251 §4(c): a refused press moved something'; end if;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_crown_store_buy(0, v_a.item, v_a.crowns, (k || '0005')::uuid);
    if v->>'ok' <> 'true' or (v #> '{crowns,owned}') <> jsonb_build_array(v_a.look) or (v #>> '{crowns,balance}')::bigint <> v_fund - v_a.crowns
       or (v #>> '{charged,crowns}')::bigint <> v_a.crowns or (v->>'version')::bigint <> v_ver + 1 or not (v #>> '{crowns,open}')::boolean then
      raise exception '1251 §4(c): the buy answered %', v - 'state'; end if;
    select * into v_b from public.crowns_journal where user_id = c_u;
    if (select count(*) from public.crowns_journal where user_id = c_u) <> 1 or v_b.kind <> 'spend' or v_b.delta <> -v_a.crowns
       or v_b.balance <> v_fund - v_a.crowns or v_b.ref <> v_a.item or v_b.idem <> (k || '0005')::uuid or v_b.slot <> 0
       or (select balance from public.account_crowns where user_id = c_u) <> v_fund - v_a.crowns
       or (select count(*) from public.account_looks l where l.user_id = c_u and l.look = v_a.look and l.journal_id = v_b.id and l.crowns = v_a.crowns) <> 1 then
      raise exception '1251 §4(c): the book, the journal or the kept look is not the one purchase'; end if;
    if not (v_a.look = any (public.hr_outfit_owned(c_u, 0))) or not (v_a.look = any (public.hr_outfit_owned(c_u, 1))) then
      raise exception '1251 §4(c): the look the account bought is not every hero''s'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_outfit_set(1, v_a.look, '{}'::jsonb, (k || '0006')::uuid);
    if v->>'ok' <> 'true' or (v #>> '{outfit,worn}') is distinct from v_a.look then
      raise exception '1251 §4(c): the other hero could not wear the kept look: %', v; end if;
    v := public.hr_crown_store_buy(0, v_a.item, v_a.crowns, (k || '0005')::uuid);
    if v->>'ok' <> 'true' or v->>'replayed' <> 'true' or (select balance from public.account_crowns where user_id = c_u) <> v_fund - v_a.crowns
       or (select count(*) from public.crowns_journal where user_id = c_u) <> 1 then
      raise exception '1251 §4(c): the replayed key answered % and spent', v - 'state'; end if;
    v := public.hr_crown_store_buy(1, v_a.item, v_a.crowns, (k || '0007')::uuid);
    if v->>'error' is distinct from 'owned' or not (v ? 'state') then raise exception '1251 §4(c): a new key for a kept look answered %', v - 'state'; end if;

    -- (d) SHORT AND THE DAY
    select s.item, s.look, s.crowns into v_b from public.hr_crown_store_offers() s where s.item = v_items[2];
    update public.account_crowns set balance = v_b.crowns - 1 where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_crown_store_buy(0, v_b.item, v_b.crowns, (k || '0008')::uuid);
    if v->>'error' is distinct from 'short_crowns' or (v #>> '{detail,price}')::bigint <> v_b.crowns
       or (select balance from public.account_crowns where user_id = c_u) <> v_b.crowns - 1
       or exists (select 1 from public.account_looks where user_id = c_u and look = v_b.look)
       or exists (select 1 from public.player_intents where user_id = c_u and intent_id = (k || '0008')::uuid) then
      raise exception '1251 §4(d): one Crown short answered % and moved something', v - 'state'; end if;
    update public.account_crowns set balance = v_fund where user_id = c_u;
    v_n := 1;
    for v_i in 2 .. v_per loop
      delete from public.hr_rate_counters where user_id = c_u;
      select s.item, s.crowns into v_b from public.hr_crown_store_offers() s where s.item = v_items[v_i];
      v := public.hr_crown_store_buy(0, v_b.item, v_b.crowns, (k || lpad(to_hex(256 + v_i), 4, '0'))::uuid);
      if v->>'ok' <> 'true' then raise exception '1251 §4(d): buy % of the day answered %', v_i, v - 'state'; end if;
      v_n := v_n + 1;
    end loop;
    select s.item, s.crowns into v_b from public.hr_crown_store_offers() s where s.item = v_items[v_per + 1];
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_crown_store_buy(0, v_b.item, v_b.crowns, (k || '0f00')::uuid);
    if v_n <> v_per or v->>'error' is distinct from 'crowns_daily_cap' or (v #>> '{detail,today}')::int <> v_per
       or (v #>> '{crowns,today}')::int <> v_per then
      raise exception '1251 §4(d): buy % of a %-a-day store answered %', v_per + 1, v_per, v - 'state'; end if;

    -- (e) THE JOURNAL
    if (select balance from public.account_crowns where user_id = c_u)
       <> (select j.balance from public.crowns_journal j where j.user_id = c_u order by j.id desc limit 1) then
      raise exception '1251 §4(e): the book''s balance is not its journal''s last'; end if;
    begin
      update public.crowns_journal set delta = -1 where user_id = c_u;
      raise exception '1251 §4(e): the journal took an UPDATE';
    exception when check_violation then null;
    end;
    begin
      delete from public.crowns_journal where user_id = c_u;
      raise exception '1251 §4(e): the journal took a DELETE';
    exception when check_violation then null;
    end;
    begin
      insert into public.crowns_journal (user_id, slot, kind, delta, balance, ref, idem) values (c_u, 0, 'spend', 500, 500, 'look_grave_warden', gen_random_uuid());
      raise exception '1251 §4(e): the journal took a row that raises a balance';
    exception when check_violation then null;
    end;
    raise exception using errcode = 'HRG99', message = '1251 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.account_crowns where user_id = c_u) or exists (select 1 from public.crowns_journal where user_id = c_u)
     or exists (select 1 from public.account_looks where user_id = c_u) then
    raise exception '1251 §4: LEAKED a probe row'; end if;
end $chk$;
