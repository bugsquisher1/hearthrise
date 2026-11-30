-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1099-hall-work-buy.sql — THE HALL'S WORKS, SOLD BY THE SERVER: A GOLD SINK FOR A COMPANY WHOSE HALL IS WHOLE
--   (lane/sw2-hall-work-buy, backend-architect, 2026-11-30; docs/design/redesign/12-targets.md section 9.5, 11-build-audit.md SW-2;
--   Tyler: "don't we need more gold sinks?").
--
-- STATUS: supabase/migration-notes/1099-hall-work-buy.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1098-hall-works-catalogue.generated.sql (hr_hall_works,
--   hr_hall_work_price) and after 1068-faction-company.sql (hr_faction_top_level, the company's top hero Level). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: none. CLIENT: none has to land first
--   (a client that does not read `hall_works` ignores it; SW-3 builds the House section and the plan rule on this contract).
-- ON THE PRE-EA SECURITY LIST (S-43, docs/design/redesign/13-security-list.md): MONEY, an account-wide gold sink sold to the client.
--
-- ── THE DESIGN (12-targets 9.5, ruled) ──────────────────────────────────────
--   Once the hall holds every deed and rung, it keeps growing through works, bought in order. Work n (from 0) costs hr_hall_works.hours_pm
--   milli-hours of the wage at the company's top hero's Level (40 h x 1.25^n for n = 0 to 19, generated from src/data/hall-works.js
--   HALL_WORKS, whose 20 rows are the works: their names and looks stay in the data, keyed by the same ordinal). A work gives no power:
--   it is a look the town sees (SW-3 shows them). One purse, one hall, one row of works per account. Past the last row nothing is sold.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   account_hall_works (user_id, ordinal, price, level, slot, bought_at)  NEW. One row a work the account owns, pk (user_id, ordinal);
--       ordinals are 0 .. owned - 1 (the verb only ever inserts the next one). price and level are what the server charged and read;
--       slot the hero that pressed; bought_at the server's clock. RLS on, no policy, no privilege for any client role: the envelope
--       projects it. Written ONLY by hr_hall_work_buy. Deleted only with the account (auth.users cascade) or the declared wipe.
--   hr_hall_missing(user) -> int     internal: the deeds and room rungs the account's hall still lacks, read the way hr_home_view reads
--       the House (every SELLABLE room/property offer of hr_unlock_offers above what the account holds: the property tier is
--       hr_account_property_tier, a room the account's highest rung over its heroes). 0 is a whole hall. A rung the catalogue holds
--       back (refusal `held:...`) is not for sale, so it is not missing.
--   hr_hall_work_quote(user) -> jsonb  internal, the ONE quote both the section and the verb read:
--       { owned, count, open (missing = 0), missing, level (hr_faction_top_level: the account's highest hero Level now), per_day,
--         bought_today, available, why, next: { work, hours_pm, price } | null (null once every work is owned), last: { work, at } | null }
--       why: works_complete | hall_incomplete | work_daily_cap | catalogue_missing | null. The price is quoted even while the hall is
--       incomplete, so the House can say what the first work will cost.
--   THE SECTION `hall_works` (hr_state_sections -> hr_hall_works_view(user, slot)): the quote, the same on every hero of the account.
--   hr_hall_work_buy(p_slot, p_work, p_price, p_idem) -> jsonb   NEW, MONEY, client (authenticated). The signed-in account buys work
--       p_work, which must be the next one, at p_price, which must be the server's quote. On success: the ENVELOPE (hr_state_of of the
--       pressing hero, rule 11) || { charged: { work, gold, level } }. A refusal that a reload would answer differently (the quote moved,
--       the order, the hall, the day, the purse) carries the envelope with ok false, so the client re-renders the server's price.
--   ERRORS: not_signed_in, bad_slot, bad_idem, bad_work, bad_quote, rate_limited (hr_rpc_gate 'hunt'), no_character, catalogue_missing,
--     works_complete, hall_incomplete, work_daily_cap, work_out_of_order, quote_changed, insufficient_gold (with price and purse),
--     intent_mismatch (hr_intent_replay's), intent_in_flight. hr_closed / hr_banned / hr_gm_walled (hr_access_check, via the gate).
--
-- ── WHY NOT hr_apply ────────────────────────────────────────────────────────
--   Every other sink verb pays through hr_apply, whose per-call gold clamp is 50,000,000 (a blast radius against a compromised EDGE
--   proposing a delta). A work's price is the server's own arithmetic, and the ruled ladder passes that clamp: the last work is
--   2,776 hours of wage, past 50M from Level 85 and 177M at Level 400. So this verb debits the way the House's own purchase
--   (hr_unlock_buy) does: hr_purse_move under the purse's row lock (never below 0), one ledger row it writes itself (kind shop,
--   gold_kind house, the purse after), the hero's version bumped, its own key on player_intents. Nothing here is a number a client sent.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   Lock order hero -> account sink key -> purse, as every account sink verb (2027-02-27-gold-sinks-seams.sql): hr_hunt_lock (the
--   settle's own per-hero lock), then hr_sink_lock (hr:sink:<uid>: two heroes of one account read one count and one next work), then
--   hr_purse_move (the purse row, held to commit). The quote is read UNDER both locks; the client's price and work are only compared.
--   THE KEY: read before the locks (a replay answers at once) and again under them (a second press that waited answers the first one's
--   decision, 2027-04-19-key-under-lock.sql). The key is claimed (player_intents, result {ok:true}) in the same transaction as the debit,
--   the row and the ledger, before the purse moves; a purse too short deletes the claim it just made. A refusal claims nothing, so the
--   same key may be pressed again once the purse holds the price. A success replays as the envelope with `replayed`, charging nothing.
--   A second press with a NEW key re-quotes: the work it names is now owned (work_out_of_order), never charged twice.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   One new client verb, gold OUT only (gold never comes back; a work gives no power, nothing crosses to another player). The price,
--   the Level, the order, the hall and the clock are the server's. Clamps: one work a call; at most per_day works an account a UTC day
--   (a BLAST RADIUS against a runaway client or plan rule, not balance: the next work is weeks of saving for any honest company); the
--   rate gate. KNOWN: the price reads the highest Level among the account's LIVING heroes, so deleting every high hero would lower it;
--   that costs the heroes' whole progress for a cheaper look, and the works give no power.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
--   account_hall_works: at most count (20) rows an account, ever: 10,000 accounts x 20 = 200,000 rows (~70 bytes each, ~14 MB with the
--   pk). player_ledger: one row a work bought (~ 1 a few weeks an account). The section is four small reads a projection: the account's
--   works (pk prefix, <= 20 rows), the catalogue count, the hall (the 15 sellable home offers against the account's progress rows, pk
--   prefix) and the top Level (<= 4 heroes).
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Revoke and drop hr_hall_work_buy (and its hr_client_rpc_baseline row), delete the `hall_works` section row, drop hr_hall_works_view,
--   hr_hall_work_quote, hr_hall_missing; account_hall_works holds what players paid for: keep it (or drop it only with a declared wipe).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hall_works') is null or to_regprocedure('public.hr_hall_work_price(integer,integer)') is null then
    raise exception 'PRECONDITION: apply 1098-hall-works-catalogue.generated.sql first (hr_hall_works, hr_hall_work_price)'; end if;
  if to_regprocedure('public.hr_faction_top_level(uuid)') is null then
    raise exception 'PRECONDITION: hr_faction_top_level (1068-faction-company.sql), the company''s top hero Level, is absent'; end if;
  if to_regclass('public.account_wallet') is null or to_regclass('public.player_state') is null or to_regclass('public.player_intents') is null
     or to_regclass('public.player_ledger') is null or to_regclass('public.player_progress') is null
     or to_regclass('public.hr_unlock_offers') is null or to_regclass('public.hr_unlocks') is null
     or to_regclass('public.hr_state_sections') is null or to_regclass('public.hr_client_rpc_baseline') is null then
    raise exception 'PRECONDITION: a table this file reads or writes is absent'; end if;
  if to_regprocedure('public.hr_account_property_tier(uuid)') is null or to_regprocedure('public.hr_sink_lock(uuid)') is null
     or to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null or to_regprocedure('public.hr_purse_of(uuid)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a helper this file calls is absent'; end if;
  -- the journal row this file writes: kind shop, gold_kind house (2026-12-15-account-gold.sql)
  if strpos((select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.player_ledger'::regclass and conname = 'player_ledger_gold_kind'), '''house''') = 0
     or strpos((select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.player_ledger'::regclass and conname = 'player_ledger_kind_check'), '''shop''') = 0 then
    raise exception 'PRECONDITION: player_ledger no longer takes kind shop with gold_kind house'; end if;
end $mig$;

-- ── §1 THE ACCOUNT'S WORKS ───────────────────────────────────────────────────
create table if not exists public.account_hall_works (
  user_id   uuid        not null references auth.users (id) on delete cascade,
  ordinal   int         not null check (ordinal >= 0),
  price     bigint      not null check (price > 0),
  level     int         not null check (level >= 1),
  slot      smallint    not null check (slot between 0 and 5),
  bought_at timestamptz not null default now(),
  primary key (user_id, ordinal)
);
comment on table public.account_hall_works is
  '1099-hall-work-buy.sql (12-targets 9.5): the hall''s works an ACCOUNT owns, one row a work by ordinal (0 .. owned - 1, bought in order), '
  'with the gold the server charged, the top hero Level it read, the hero that pressed and the server''s clock. Written ONLY by '
  'hr_hall_work_buy under the account sink key; projected by the `hall_works` section; character wipe: the account''s rows go with it.';
alter table public.account_hall_works enable row level security;
revoke all on public.account_hall_works from public, anon, authenticated, service_role;

-- ── §2 THE HALL, THE QUOTE, THE SECTION ──────────────────────────────────────
-- The deeds and rungs the account's hall still lacks: hr_home_view's own reading of the House (a sellable tier above the account's
-- property tier, a sellable room rung above the account's highest rung of that room over its heroes). 0 is a whole hall.
create or replace function public.hr_hall_missing(p_user uuid)
returns int language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_tier int := public.hr_account_property_tier(p_user);
begin
  -- HALL-WORK-BUY (1099-hall-work-buy.sql): every deed and rung on sale (refusal is null) that the account does not hold.
  return (
    with held as (
      select pp.key, max(pp.value) as v
        from public.player_progress pp
        join public.hr_unlocks u on u.unlock_id = pp.key and u.progress_kind = pp.kind
       where pp.user_id = p_user and pp.period_key = '' and pp.value > 0 and u.namespace = 'room'
       group by pp.key)
    select count(*)::int
      from public.hr_unlock_offers o
      join public.hr_unlocks u on u.unlock_id = o.unlock_id
     where o.refusal is null and u.namespace in ('room', 'property')
       and o.value > case when u.namespace = 'property' then v_tier
                          else coalesce((select h.v from held h where h.key = o.unlock_id), 0) end);
end $fn$;

create or replace function public.hr_hall_work_quote(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  -- BLAST RADIUS, NOT BALANCE: works an account may buy in one UTC day. The next work is weeks of saving for any honest company
  -- (12-targets 9.5); this bounds a runaway client or plan rule, and a hoard simply takes a few days.
  c_per_day constant int := 5;
  v_owned int; v_today int; v_count int; v_missing int; v_level int; v_hours bigint; v_last jsonb; v_why text;
begin
  -- HALL-WORK-BUY (1099-hall-work-buy.sql): the next work as the server prices it, read by the section and, under its locks, the verb.
  if p_user is null or not exists (select 1 from public.player_state ps where ps.user_id = p_user) then return null; end if;
  select count(*)::int, (count(*) filter (where w.bought_at >= public.hr_utc_day_start(now())))::int into v_owned, v_today
    from public.account_hall_works w where w.user_id = p_user;
  select jsonb_build_object('work', w.ordinal, 'at', w.bought_at) into v_last
    from public.account_hall_works w where w.user_id = p_user order by w.ordinal desc limit 1;
  select count(*)::int into v_count from public.hr_hall_works;
  select h.hours_pm into v_hours from public.hr_hall_works h where h.ordinal = v_owned;
  v_missing := public.hr_hall_missing(p_user);
  v_level := public.hr_faction_top_level(p_user);
  v_why := case when v_count = 0 then 'catalogue_missing'
                when v_owned >= v_count or v_hours is null then 'works_complete'
                when v_missing > 0 then 'hall_incomplete'
                when v_today >= c_per_day then 'work_daily_cap' end;
  return jsonb_build_object(
    'owned', v_owned, 'count', v_count, 'open', v_missing = 0, 'missing', v_missing, 'level', v_level,
    'per_day', c_per_day, 'bought_today', v_today, 'available', v_why is null, 'why', v_why,
    'next', case when v_hours is not null then
                   jsonb_build_object('work', v_owned, 'hours_pm', v_hours, 'price', public.hr_hall_work_price(v_owned, v_level)) end,
    'last', v_last);
end $fn$;

-- THE SECTION `hall_works`: the account's works and the next one's quote, the same on every hero (null with no hero).
create or replace function public.hr_hall_works_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return public.hr_hall_work_quote(p_user);
end $fn$;

-- ── §3 THE VERB ──────────────────────────────────────────────────────────────
create or replace function public.hr_hall_work_buy(p_slot int, p_work int, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb  constant text := 'hall_work_buy';
  v_uid   uuid := auth.uid();
  v_verb  text;
  v_r     jsonb;
  v_q     jsonb;
  v_price bigint;
  v_level int;
  v_purse bigint;
begin
  -- HALL-WORK-BUY (1099-hall-work-buy.sql): one press, one work, the next in order, at the server's quote, from the account purse.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_work is null or p_work < 0 or p_work > 9999 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_work')); end if;
  -- a safe integer: the number the client shows and the server's bigint agree to the gold
  if p_price is null or p_price < 1 or p_price > 9007199254740991 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE KEY names the work and the price, so a key can never buy a second work or a price the player was not shown.
  v_verb := 'hall_work:' || p_work || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE LOCKS: the hero, then the account's sink key (every account sink verb's; the purse comes last, in hr_purse_move).
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_sink_lock(v_uid);
  -- A SECOND PRESS OF ONE KEY that waited on those locks answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  -- THE QUOTE, under the locks, from the server's rows: never the client's number.
  v_q := public.hr_hall_work_quote(v_uid);
  if v_q is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot) || jsonb_build_object('ok', false, 'error', v_q->>'why')); end if;
  if (v_q #>> '{next,work}')::int is distinct from p_work then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'work_out_of_order', 'detail', jsonb_build_object('next', v_q #> '{next,work}', 'sent', p_work))); end if;
  v_price := (v_q #>> '{next,price}')::bigint;
  v_level := (v_q->>'level')::int;
  if v_price is null or v_price < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if v_price <> p_price then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'quote_changed', 'detail', jsonb_build_object('price', v_price, 'sent', p_price))); end if;
  -- THE CLAIM, in this transaction, before the purse moves (a refusal above claimed nothing).
  insert into public.player_intents (user_id, intent_id, slot, intent, result)
  values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true))
  on conflict (user_id, intent_id) do nothing;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'intent_in_flight')); end if;
  -- THE PURSE, LAST: its row lock held to commit, the debit lands only when the purse stays >= 0.
  v_purse := public.hr_purse_move(v_uid, -v_price, 0);
  if v_purse is null then
    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'detail', jsonb_build_object('price', v_price, 'purse', public.hr_purse_of(v_uid))));
  end if;
  insert into public.account_hall_works (user_id, ordinal, price, level, slot) values (v_uid, p_work, v_price, v_level, p_slot);
  -- THE JOURNAL: one row, the value that moved, the purse after it (the account's gold chain), filed as the house's.
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)
  values (v_uid, p_slot, 'shop', v_verb, -v_price, 0, 0, 0, v_purse, 'house',
          jsonb_build_object('reason', 'hall_work', 'work', p_work, 'level', v_level, 'hours_pm', (v_q #>> '{next,hours_pm}')::bigint));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  -- rule 11 (CLAUDE.md §6): the hero as the purchase left it, and what the server charged.
  return public.hr_state_of(v_uid, p_slot)
         || jsonb_build_object('charged', jsonb_build_object('work', p_work, 'gold', v_price, 'level', v_level));
end $fn$;

-- ── §3b GRANTS: revoke from PUBLIC first; the client gets exactly the verb; everything else owner-only ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_hall_missing(uuid)', 'public.hr_hall_work_quote(uuid)', 'public.hr_hall_works_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  revoke all on function public.hr_hall_work_buy(integer, integer, bigint, uuid) from public, anon, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hall_work_buy(integer, integer, bigint, uuid) from %I', v_role); end if;
  end loop;
  grant execute on function public.hr_hall_work_buy(integer, integer, bigint, uuid) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hall_work_buy', 'p_slot integer, p_work integer, p_price bigint, p_idem uuid', 'authenticated',
   'added 1099-hall-work-buy.sql (lane/sw2-hall-work-buy): MONEY (an account gold sink, 12-targets 9.5) - buys the next of the hall''s works once the hall holds every deed and rung, at the server''s price (hours of wage at the top hero''s Level); refuses quote_changed and work_out_of_order; pre-EA Security list S-43')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;
insert into public.hr_state_sections (key, fn, note) values
  ('hall_works', 'hr_hall_works_view', '1099-hall-work-buy.sql: the hall''s works the account owns and the next one as the server prices it (owned, count, open, missing, level, per_day, bought_today, available, why, next {work, hours_pm, price}, last {work, at})')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: the verb is exactly the signed-in client's, SECURITY DEFINER with a pinned search_path, on the baseline with its exact
--     identity; the three internals owner-only; account_hall_works RLS on with no client privilege; the section registered; the hygiene
--     detector quiet.
-- (b) THE HALL: a new account's hall lacks every sellable deed and rung; one deed short is still incomplete; a buy before it is whole is
--     hall_incomplete and moves nothing.
-- (c) THE BUY, as the client makes it: a wrong work is work_out_of_order, a wrong price quote_changed (carrying the server's price), both
--     with the envelope and nothing moved; the right press debits exactly the quote (the top hero's Level, the catalogue's hours), writes
--     one row, one ledger row (shop, house, the purse after) and the envelope, which carries the work; the same key replays and charges
--     nothing; the same key for another work is intent_mismatch.
-- (d) THE ACCOUNT: a second hero reads the same works; raised above the first, its Level prices the next work; it buys work 1.
-- (e) THE PURSE AND THE DAY: one gold short is insufficient_gold (nothing moved, the key free again); the day's cap refuses
--     work_daily_cap; every work owned is works_complete with no next.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2109901';
  k    constant text := '000000c0-0000-4000-b000-00a21099';
  v    jsonb; v_q jsonb; v_price bigint; v_g0 bigint; v_n int; v_sell int; v_top text; v_txt text; v_role text; v_ver bigint;
begin
  -- (a) THE SURFACE
  if not has_function_privilege('authenticated', 'public.hr_hall_work_buy(integer,integer,bigint,uuid)', 'execute') then
    raise exception '1099 §4(a): the signed-in client cannot buy a work'; end if;
  foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_hall_work_buy(integer,integer,bigint,uuid)', 'execute') then
      raise exception '1099 §4(a): % can execute hr_hall_work_buy', v_role; end if;
  end loop;
  foreach v_txt in array array['public.hr_hall_missing(uuid)', 'public.hr_hall_work_quote(uuid)', 'public.hr_hall_works_view(uuid,integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
        raise exception '1099 §4(a): % can execute %', v_role, v_txt; end if;
    end loop;
  end loop;
  if not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated' and b.proname = 'hr_hall_work_buy'
                  and b.identity_args = pg_get_function_identity_arguments('public.hr_hall_work_buy(integer,integer,bigint,uuid)'::regprocedure)) then
    raise exception '1099 §4(a): hr_hall_work_buy is not on the client baseline with its exact identity'; end if;
  if not (select p.prosecdef from pg_proc p where p.oid = 'public.hr_hall_work_buy(integer,integer,bigint,uuid)'::regprocedure)
     or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = 'public.hr_hall_work_buy(integer,integer,bigint,uuid)'::regprocedure and c like 'search_path=%') then
    raise exception '1099 §4(a): hr_hall_work_buy is not SECURITY DEFINER with a pinned search_path'; end if;
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.account_hall_works'::regclass)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'account_hall_works') then
    raise exception '1099 §4(a): account_hall_works is not RLS on with no policy'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.account_hall_works', 'select') or has_table_privilege(v_role, 'public.account_hall_works', 'insert')
       or has_table_privilege(v_role, 'public.account_hall_works', 'update') or has_table_privilege(v_role, 'public.account_hall_works', 'delete') then
      raise exception '1099 §4(a): % holds a privilege on account_hall_works', v_role; end if;
  end loop;
  if not exists (select 1 from public.hr_state_sections where key = 'hall_works' and fn = 'hr_hall_works_view') then
    raise exception '1099 §4(a): the hall_works section is not registered'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select count(*)::int into v_sell from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
   where o.refusal is null and u.namespace in ('room', 'property');
  select o.unlock_id into v_top from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
   where o.refusal is null and u.namespace = 'property' order by o.value desc limit 1;
  if v_sell < 1 or v_top is null or (select count(*) from public.hr_hall_works) < 1 then
    raise exception '1099 §4: the catalogue holds no sellable deed or no work to probe with'; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1099 hall-work-buy probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1099 §4: hr_create_character(0) refused: %', v; end if;

    -- (b) THE HALL
    v_q := public.hr_hall_work_quote(c_u);
    if (v_q->>'missing')::int <> v_sell or (v_q->>'open')::boolean or (v_q->>'why') is distinct from 'hall_incomplete'
       or (v_q #>> '{next,work}')::int is distinct from 0 or (v_q->>'owned')::int <> 0
       or (v_q #>> '{next,price}')::bigint is distinct from public.hr_hall_work_price(0, (v_q->>'level')::int) then
      raise exception '1099 §4(b): a new account''s quote reads %', v_q; end if;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key)
    select c_u, 0, u.progress_kind, o.unlock_id, max(o.value), ''
      from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
     where o.refusal is null and u.namespace in ('room', 'property') and o.unlock_id <> v_top
     group by u.progress_kind, o.unlock_id
    on conflict (user_id, slot, kind, key, period_key) do update set value = greatest(player_progress.value, excluded.value);
    v_q := public.hr_hall_work_quote(c_u);
    if (v_q->>'missing')::int <> 1 or (v_q->>'why') is distinct from 'hall_incomplete' then
      raise exception '1099 §4(b): one deed short reads %', v_q; end if;
    update public.account_wallet set gold = 9000000000000000 where user_id = c_u;
    v_price := (v_q #>> '{next,price}')::bigint;
    v := public.hr_hall_work_buy(0, 0, v_price, (k || '0001')::uuid);
    if v->>'error' is distinct from 'hall_incomplete' or v->>'ok' <> 'false' or not (v ? 'state')
       or exists (select 1 from public.account_hall_works where user_id = c_u) or public.hr_purse_of(c_u) <> 9000000000000000
       or exists (select 1 from public.player_intents where user_id = c_u and intent like 'hall\_work:%') then
      raise exception '1099 §4(b): a buy before the hall is whole answered % and moved something', v - 'state'; end if;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key)
    select c_u, 0, u.progress_kind, o.unlock_id, o.value, ''
      from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id where o.unlock_id = v_top and o.refusal is null;

    -- (c) THE BUY
    update public.account_wallet set gold = 5000000000 where user_id = c_u;
    v_q := public.hr_hall_work_quote(c_u);
    v_price := (v_q #>> '{next,price}')::bigint;
    if not (v_q->>'available')::boolean or (v_q->>'missing')::int <> 0 or v_price is distinct from public.hr_hall_work_price(0, public.hr_faction_top_level(c_u)) then
      raise exception '1099 §4(c): a whole hall''s quote reads %', v_q; end if;
    v := public.hr_hall_work_buy(0, 1, v_price, (k || '0002')::uuid);
    if v->>'error' is distinct from 'work_out_of_order' or not (v ? 'state') then raise exception '1099 §4(c): work 1 first answered %', v - 'state'; end if;
    v := public.hr_hall_work_buy(0, 0, v_price - 1, (k || '0003')::uuid);
    if v->>'error' is distinct from 'quote_changed' or (v #>> '{detail,price}')::bigint <> v_price or (v #>> '{hall_works,next,price}')::bigint <> v_price then
      raise exception '1099 §4(c): a forged price answered %', v - 'state'; end if;
    if exists (select 1 from public.account_hall_works where user_id = c_u) or public.hr_purse_of(c_u) <> 5000000000 then
      raise exception '1099 §4(c): a refused press moved something'; end if;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v := public.hr_hall_work_buy(0, 0, v_price, (k || '0004')::uuid);
    if v->>'ok' <> 'true' or (v #>> '{hall_works,owned}')::int <> 1 or (v #>> '{charged,gold}')::bigint <> v_price
       or (v #>> '{state,gold}')::bigint <> 5000000000 - v_price or (v->>'version')::bigint <> v_ver + 1 then
      raise exception '1099 §4(c): the buy answered %', v - 'state'; end if;
    if public.hr_purse_of(c_u) <> 5000000000 - v_price
       or (select count(*) from public.account_hall_works where user_id = c_u and ordinal = 0 and price = v_price and slot = 0) <> 1
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.kind = 'shop' and l.intent = 'hall_work:0:' || v_price
             and l.gold = -v_price and l.purse = 5000000000 - v_price and l.gold_kind = 'house' and l.meta->>'reason' = 'hall_work') <> 1 then
      raise exception '1099 §4(c): the purse, the row or the journal is not the one purchase'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hall_work_buy(0, 0, v_price, (k || '0004')::uuid);
    if v->>'ok' <> 'true' or v->>'replayed' <> 'true' or public.hr_purse_of(c_u) <> 5000000000 - v_price
       or (select count(*) from public.account_hall_works where user_id = c_u) <> 1 then
      raise exception '1099 §4(c): the replayed key answered % and charged', v - 'state'; end if;
    v := public.hr_hall_work_buy(0, 1, v_price, (k || '0004')::uuid);
    if v->>'error' is distinct from 'intent_mismatch' then raise exception '1099 §4(c): one key for another work answered %', v - 'state'; end if;

    -- (d) THE ACCOUNT
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1099 §4(d): hr_create_character(1) refused: %', v; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(public.hr_faction_top_level(c_u) + 40) where user_id = c_u and slot = 1;
    v_q := public.hr_hall_works_view(c_u, 1);
    v_price := (v_q #>> '{next,price}')::bigint;
    if (v_q->>'owned')::int <> 1 or (v_q #>> '{next,work}')::int <> 1 or (v_q->>'level')::int <> public.hr_level_of(c_u, 1)
       or v_price is distinct from public.hr_hall_work_price(1, public.hr_level_of(c_u, 1))
       or public.hr_hall_works_view(c_u, 0) is distinct from v_q then
      raise exception '1099 §4(d): the second hero reads %', v_q; end if;
    v_g0 := public.hr_purse_of(c_u);
    v := public.hr_hall_work_buy(1, 1, v_price, (k || '0005')::uuid);
    if v->>'ok' <> 'true' or (v #>> '{hall_works,owned}')::int <> 2 or public.hr_purse_of(c_u) <> v_g0 - v_price
       or (public.hr_state_of(c_u, 0) #>> '{hall_works,owned}')::int <> 2 then
      raise exception '1099 §4(d): the second hero''s buy answered %', v - 'state'; end if;

    -- (e) THE PURSE AND THE DAY
    v_q := public.hr_hall_work_quote(c_u);
    v_price := (v_q #>> '{next,price}')::bigint;
    update public.account_wallet set gold = v_price - 1 where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hall_work_buy(0, 2, v_price, (k || '0006')::uuid);
    if v->>'error' is distinct from 'insufficient_gold' or (v #>> '{detail,price}')::bigint <> v_price
       or public.hr_purse_of(c_u) <> v_price - 1 or (select count(*) from public.account_hall_works where user_id = c_u) <> 2
       or exists (select 1 from public.player_intents where user_id = c_u and intent_id = (k || '0006')::uuid) then
      raise exception '1099 §4(e): one gold short answered % and moved something', v - 'state'; end if;
    update public.account_wallet set gold = 9000000000000000 where user_id = c_u;
    v := public.hr_hall_work_buy(0, 2, v_price, (k || '0006')::uuid);
    if v->>'ok' <> 'true' then raise exception '1099 §4(e): the same key with the gold answered %', v - 'state'; end if;
    v_n := 3;
    while v_n < (v_q->>'per_day')::int and v_n < (select count(*) from public.hr_hall_works) loop
      v_q := public.hr_hall_work_quote(c_u);
      v := public.hr_hall_work_buy(0, v_n, (v_q #>> '{next,price}')::bigint, (k || lpad(to_hex(16 + v_n), 4, '0'))::uuid);
      if v->>'ok' <> 'true' then raise exception '1099 §4(e): work % answered %', v_n, v - 'state'; end if;
      v_n := v_n + 1;
    end loop;
    v_q := public.hr_hall_work_quote(c_u);
    if v_n < (select count(*) from public.hr_hall_works) then
      if (v_q->>'why') is distinct from 'work_daily_cap' or (v_q->>'bought_today')::int <> (v_q->>'per_day')::int then
        raise exception '1099 §4(e): the day''s cap reads %', v_q; end if;
      v := public.hr_hall_work_buy(0, v_n, (v_q #>> '{next,price}')::bigint, (k || '00ff')::uuid);
      if v->>'error' is distinct from 'work_daily_cap' then raise exception '1099 §4(e): a press past the day''s cap answered %', v - 'state'; end if;
    end if;
    insert into public.account_hall_works (user_id, ordinal, price, level, slot, bought_at)
    select c_u, h.ordinal, 1, 1, 0, now() - interval '2 days' from public.hr_hall_works h
     where not exists (select 1 from public.account_hall_works w where w.user_id = c_u and w.ordinal = h.ordinal);
    v_q := public.hr_hall_work_quote(c_u);
    if (v_q->>'why') is distinct from 'works_complete' or jsonb_typeof(v_q->'next') <> 'null' then
      raise exception '1099 §4(e): every work owned reads %', v_q; end if;
    v := public.hr_hall_work_buy(0, (v_q->>'count')::int, 1, (k || '00fe')::uuid);
    if v->>'error' is distinct from 'works_complete' then raise exception '1099 §4(e): a press past the last work answered %', v - 'state'; end if;
    raise exception using errcode = 'HRW99', message = '1099 §4: probe rolled back';
  exception when sqlstate 'HRW99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.account_hall_works where user_id = c_u) or exists (select 1 from public.player_ledger where user_id = c_u) then
    raise exception '1099 §4: LEAKED a probe row'; end if;
end $chk$;
