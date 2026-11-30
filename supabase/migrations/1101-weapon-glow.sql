-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1101-weapon-glow.sql — THE WEAPON GLOW, SOLD BY THE SERVER: A HERO BUYS ITS GOLD TIERS IN ORDER AT ITS OWN LEVEL,
--   KEEPS THEM AND SHOWS ONE OR NONE (lane/gl2-glow-buy, backend-architect, 2026-11-30; docs/design/redesign/12-targets.md section 9.5a,
--   11-build-audit.md GL-2; Tyler: "top glows for Crowns, base glow for gold", "keep it subtle").
--
-- STATUS: supabase/migration-notes/1101-weapon-glow.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1100-weapon-glow-catalogue.generated.sql (hr_weapon_glows,
--   hr_weapon_glow_price). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--   EDGE: none. CLIENT: none has to land first (a client that does not read `weapon_glow` ignores it; GL-3 builds the Character window
--   list and the drawing on this contract).
-- ON THE PRE-EA SECURITY LIST (S-44, docs/design/redesign/13-security-list.md): MONEY, a per-hero gold sink sold to the client.
--
-- ── THE DESIGN (12-targets 9.5a, ruled) ─────────────────────────────────────
--   A hero's weapon can glow. The gold tiers (src/data/hall-works.js WEAPON_GLOW.gold: Ember 150 h, then Steel 300 h) are bought once a
--   hero, in order, each at hr_weapon_glow_price(tier, the hero's own server Level) (wagePrice of its hours), and stay owned. The glow shows
--   on whatever weapon the hero holds, so a new weapon never asks for it again. The hero shows one owned tier or none; a purchase shows the
--   tier just bought, and the pick is free. A glow gives no power. The Crowns tiers are not sold here (the Crowns store, bound to the
--   account, never for gold); the owned table is keyed by tier id with a `paid_in` column so they can be held later.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   hero_weapon_glows (user_id, slot, tier, paid_in, price, level, bought_at)  NEW. One row a tier a HERO owns, pk (user_id, slot, tier),
--       keyed on the hero (player_state, on delete cascade). paid_in 'gold' (the Crowns lane widens the check); price and level are what
--       the server charged and read; bought_at the server's clock. RLS on, no policy, no privilege for any client role: the envelope
--       projects it. Written ONLY by hr_weapon_glow_buy. Deleted only with the hero (cascade) or the declared wipe.
--   hero_weapon_glow_pick (user_id, slot, tier, picked_at)  NEW. The tier a hero shows, pk (user_id, slot); no row is none. Its foreign
--       key is the owned row (user_id, slot, tier), so the database itself refuses a shown tier the hero does not own. Written only by
--       hr_weapon_glow_buy (the tier just bought) and hr_weapon_glow_pick.
--   hr_weapon_glow_quote(user, slot) -> jsonb  internal, the ONE quote both the section and the verb read:
--       { owned: [tier ids, buying order], shown: tier | null, count (gold tiers), level (hr_level_of: this hero's Level now), available,
--         why, next: { tier, hours_pm, price } | null (null once every gold tier is owned) }
--       why: glows_complete | catalogue_missing | null. Null for no such hero.
--   THE SECTION `weapon_glow` (hr_state_sections -> hr_weapon_glow_view(user, slot)): this hero's quote; every hero carries its own.
--   hr_weapon_glow_buy(p_slot, p_tier, p_price, p_idem) -> jsonb   NEW, MONEY, client (authenticated). The signed-in account buys gold
--       tier p_tier for its hero in p_slot; it must be that hero's next tier, at p_price, which must be the server's quote. On success: the
--       ENVELOPE (hr_state_of of that hero, rule 11) || { charged: { tier, gold, level } }. A refusal that a reload would answer
--       differently (owned, the order, the quote, the purse) carries the envelope with ok false, so the client re-renders the server's.
--   hr_weapon_glow_pick(p_slot, p_tier | null) -> jsonb   NEW, client (authenticated), moves no value. Shows an owned tier, or none. On
--       success the envelope; the same choice again writes nothing, bumps nothing and answers the envelope (a set, so a replay is safe
--       without a key).
--   ERRORS (buy): not_signed_in, bad_slot, bad_idem, bad_tier, bad_quote, rate_limited (hr_rpc_gate 'outfit'), no_character,
--     catalogue_missing, glow_owned, unknown_tier, glow_out_of_order, quote_changed, insufficient_gold (with price and purse),
--     intent_mismatch (hr_intent_replay's), intent_in_flight. (pick): not_signed_in, bad_slot, bad_tier, rate_limited, no_character,
--     glow_not_owned. hr_closed / hr_banned / hr_gm_walled (hr_access_check, via the gate).
--
-- ── WHY NOT hr_apply ────────────────────────────────────────────────────────
--   As 1099-hall-work-buy.sql: hr_apply's per-call gold clamp (50,000,000) is a blast radius against an EDGE's proposed delta, and the
--   ruled price passes it (Steel is 300 h of wage: over 50M from Level 642, 209M at Level 1000). The price here is the server's own
--   arithmetic, so the verb debits through hr_purse_move under the purse's row lock (never below 0), writes its one ledger row (kind shop,
--   gold_kind shop, the purse after), bumps the hero's version and claims its own key on player_intents. No number a client sent is used.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   Lock order hero -> purse: hr_hunt_lock (the settle's own per-hero lock; every read of what this hero owns and its Level is under it),
--   then hr_purse_move (the account purse row, held to commit). A glow is the hero's, so no account sink key is taken: two heroes of one
--   account buying at once serialise on the purse row alone, and neither reads the other's rows. The pick takes the same hero lock.
--   THE KEY: read before the lock (a replay answers at once) and again under it (a second press that waited answers the first one's
--   decision, 2027-04-19-key-under-lock.sql). It names the tier and the price, so a key can never buy another tier or a price the player
--   was not shown. It is claimed (player_intents, result {ok:true}) in the debit's transaction, before the purse moves; a purse too short
--   deletes the claim it just made, so the same key may be pressed again once the purse holds the price. A success replays as the
--   envelope with `replayed`, charging nothing. A second press with a NEW key re-quotes: the tier is now owned (glow_owned).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   One new client verb moves gold OUT only (a glow gives no power and nothing crosses to another player); one new client verb moves no
--   value. The price, the Level, the order, the ownership and the clock are the server's. Bounds: one tier a call; the catalogue's tiers
--   (2) a hero, ever; the `outfit` rate bucket (20 a minute). The tier id is checked against ^[a-z0-9_]{1,32}$ before any lock, so the key
--   and the journal's intent hold no client text but a short word. KNOWN: the price reads the hero's Level now, so a low hero buys
--   cheaper than a high one; that is the ruled design (the hero's own wage), and a glow gives no power.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
--   hero_weapon_glows: at most 2 rows a hero, ever: 10,000 accounts x 4 heroes x 2 = 80,000 rows (~90 bytes each, ~10 MB with the pk).
--   hero_weapon_glow_pick: at most 1 row a hero (40,000). player_ledger: one row a tier bought (2 a hero, ever). The section is four pk
--   reads a projection (the hero's Level, its <= 2 owned rows, its pick, the 2 catalogue rows), no scan.
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Revoke and drop hr_weapon_glow_buy and hr_weapon_glow_pick (and their hr_client_rpc_baseline rows), delete the `weapon_glow` section
--   row, drop hr_weapon_glow_view and hr_weapon_glow_quote; hero_weapon_glows holds what players paid for: keep it and the pick (or drop
--   them only with a declared wipe).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_weapon_glows') is null or to_regprocedure('public.hr_weapon_glow_price(text,integer)') is null then
    raise exception 'PRECONDITION: apply 1100-weapon-glow-catalogue.generated.sql first (hr_weapon_glows, hr_weapon_glow_price)'; end if;
  if to_regclass('public.account_wallet') is null or to_regclass('public.player_state') is null or to_regclass('public.player_intents') is null
     or to_regclass('public.player_ledger') is null or to_regclass('public.hr_state_sections') is null
     or to_regclass('public.hr_client_rpc_baseline') is null then
    raise exception 'PRECONDITION: a table this file reads or writes is absent'; end if;
  if to_regprocedure('public.hr_level_of(uuid,integer)') is null or to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null
     or to_regprocedure('public.hr_purse_of(uuid)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_rpc_gate(text)') is null
     or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a helper this file calls is absent'; end if;
  -- the journal row this file writes: kind shop, gold_kind shop (2026-12-15-account-gold.sql)
  if strpos((select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.player_ledger'::regclass and conname = 'player_ledger_gold_kind'), '''shop''') = 0
     or strpos((select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.player_ledger'::regclass and conname = 'player_ledger_kind_check'), '''shop''') = 0 then
    raise exception 'PRECONDITION: player_ledger no longer takes kind shop with gold_kind shop'; end if;
end $mig$;

-- ── §1 THE HERO'S GLOWS AND ITS CHOICE ───────────────────────────────────────
create table if not exists public.hero_weapon_glows (
  user_id   uuid        not null,
  slot      int         not null check (slot between 0 and 5),
  tier      text        not null check (tier ~ '^[a-z0-9_]{1,32}$'),
  paid_in   text        not null check (paid_in in ('gold')),
  price     bigint      not null check (price > 0),
  level     int         not null check (level >= 1),
  bought_at timestamptz not null default now(),
  primary key (user_id, slot, tier),
  constraint hero_weapon_glows_hero_fk foreign key (user_id, slot)
    references public.player_state (user_id, slot) on delete cascade
);
comment on table public.hero_weapon_glows is
  '1101-weapon-glow.sql (12-targets 9.5a): the weapon glow tiers a HERO owns, one row a tier by id (the gold tiers bought in order), '
  'with how it was paid, the gold the server charged, the hero''s Level it read and the server''s clock. Written ONLY by '
  'hr_weapon_glow_buy under the hero lock; projected by the `weapon_glow` section; goes with the hero and with the character wipe.';
alter table public.hero_weapon_glows enable row level security;
revoke all on public.hero_weapon_glows from public, anon, authenticated, service_role;

create table if not exists public.hero_weapon_glow_pick (
  user_id   uuid        not null,
  slot      int         not null,
  tier      text        not null,
  picked_at timestamptz not null default now(),
  primary key (user_id, slot),
  constraint hero_weapon_glow_pick_owned_fk foreign key (user_id, slot, tier)
    references public.hero_weapon_glows (user_id, slot, tier) on delete cascade
);
comment on table public.hero_weapon_glow_pick is
  '1101-weapon-glow.sql (12-targets 9.5a): the glow tier a hero shows on its weapon, one row a hero; no row shows none. Its key is an '
  'owned row of hero_weapon_glows, so a tier the hero does not own cannot be shown. Written only by hr_weapon_glow_buy and hr_weapon_glow_pick.';
alter table public.hero_weapon_glow_pick enable row level security;
revoke all on public.hero_weapon_glow_pick from public, anon, authenticated, service_role;

-- ── §2 THE QUOTE AND THE SECTION ─────────────────────────────────────────────
create or replace function public.hr_weapon_glow_quote(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_owned jsonb; v_shown text; v_count int; v_level int; v_tier text; v_hours bigint; v_why text;
begin
  -- WEAPON-GLOW (1101-weapon-glow.sql): this hero's glows and its next gold tier as the server prices it, read by the section and,
  -- under the hero lock, by the verbs.
  if p_user is null or p_slot is null or not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then
    return null; end if;
  v_level := public.hr_level_of(p_user, p_slot);
  select coalesce(jsonb_agg(w.tier order by c.ordinal nulls last, w.bought_at, w.tier), '[]'::jsonb) into v_owned
    from public.hero_weapon_glows w left join public.hr_weapon_glows c on c.tier = w.tier
   where w.user_id = p_user and w.slot = p_slot;
  select p.tier into v_shown from public.hero_weapon_glow_pick p where p.user_id = p_user and p.slot = p_slot;
  select count(*)::int into v_count from public.hr_weapon_glows;
  select c.tier, c.hours_pm into v_tier, v_hours from public.hr_weapon_glows c
   where not exists (select 1 from public.hero_weapon_glows w where w.user_id = p_user and w.slot = p_slot and w.tier = c.tier)
   order by c.ordinal limit 1;
  v_why := case when v_count = 0 then 'catalogue_missing' when v_tier is null then 'glows_complete' end;
  return jsonb_build_object(
    'owned', v_owned, 'shown', v_shown, 'count', v_count, 'level', v_level, 'available', v_why is null, 'why', v_why,
    'next', case when v_tier is not null then
                   jsonb_build_object('tier', v_tier, 'hours_pm', v_hours, 'price', public.hr_weapon_glow_price(v_tier, v_level)) end);
end $fn$;

-- THE SECTION `weapon_glow`: this hero's glows, what it shows and its next tier's price (null with no hero).
create or replace function public.hr_weapon_glow_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return public.hr_weapon_glow_quote(p_user, p_slot);
end $fn$;

-- ── §3 THE VERBS ─────────────────────────────────────────────────────────────
create or replace function public.hr_weapon_glow_buy(p_slot int, p_tier text, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb  constant text := 'weapon_glow_buy';
  v_uid   uuid := auth.uid();
  v_verb  text;
  v_r     jsonb;
  v_q     jsonb;
  v_price bigint;
  v_level int;
  v_purse bigint;
begin
  -- WEAPON-GLOW-BUY (1101-weapon-glow.sql): one press, one tier, the hero's next in order, at the server's quote, from the account purse.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_tier is null or p_tier !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_tier')); end if;
  -- a safe integer: the number the client shows and the server's bigint agree to the gold
  if p_price is null or p_price < 1 or p_price > 9007199254740991 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE KEY names the tier and the price, so a key can never buy another tier or a price the player was not shown.
  v_verb := 'weapon_glow:' || p_tier || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE LOCK: the hero (the purse comes last, in hr_purse_move).
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  -- THE QUOTE, under the lock, from the server's rows: never the client's number.
  v_q := public.hr_weapon_glow_quote(v_uid, p_slot);
  if v_q is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if (v_q->>'why') = 'catalogue_missing' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if (v_q->'owned') ? p_tier then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'glow_owned', 'detail', jsonb_build_object('tier', p_tier))); end if;
  if not exists (select 1 from public.hr_weapon_glows c where c.tier = p_tier) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_tier')); end if;
  if (v_q #>> '{next,tier}') is distinct from p_tier then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'glow_out_of_order', 'detail', jsonb_build_object('next', v_q #> '{next,tier}', 'sent', p_tier))); end if;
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
  insert into public.hero_weapon_glows (user_id, slot, tier, paid_in, price, level) values (v_uid, p_slot, p_tier, 'gold', v_price, v_level);
  -- the tier just bought is the one shown (the pick is free to change it back)
  insert into public.hero_weapon_glow_pick (user_id, slot, tier) values (v_uid, p_slot, p_tier)
  on conflict (user_id, slot) do update set tier = excluded.tier, picked_at = now();
  -- THE JOURNAL: one row, the value that moved, the purse after it (the account's gold chain), filed as a shop purchase.
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)
  values (v_uid, p_slot, 'shop', v_verb, -v_price, 0, 0, 0, v_purse, 'shop',
          jsonb_build_object('reason', 'weapon_glow', 'tier', p_tier, 'level', v_level, 'hours_pm', (v_q #>> '{next,hours_pm}')::bigint));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  -- rule 11 (CLAUDE.md §6): the hero as the purchase left it, and what the server charged.
  return public.hr_state_of(v_uid, p_slot)
         || jsonb_build_object('charged', jsonb_build_object('tier', p_tier, 'gold', v_price, 'level', v_level));
end $fn$;

create or replace function public.hr_weapon_glow_pick(p_slot int, p_tier text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'weapon_glow_pick';
  v_uid  uuid := auth.uid();
  v_cur  text;
begin
  -- WEAPON-GLOW-PICK (1101-weapon-glow.sql): the hero shows one tier it owns, or none. A set, not a delta: the same choice again
  -- writes nothing and answers the same envelope, so a replay needs no key. Moves no value, so it journals nothing.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_tier is not null and p_tier !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_tier')); end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_tier is not null and not exists (select 1 from public.hero_weapon_glows w where w.user_id = v_uid and w.slot = p_slot and w.tier = p_tier) then
    return public.hr_note_rejection(c_verb, p_slot, public.hr_state_of(v_uid, p_slot)
             || jsonb_build_object('ok', false, 'error', 'glow_not_owned', 'detail', jsonb_build_object('tier', p_tier))); end if;
  select p.tier into v_cur from public.hero_weapon_glow_pick p where p.user_id = v_uid and p.slot = p_slot;
  if v_cur is distinct from p_tier then
    if p_tier is null then
      delete from public.hero_weapon_glow_pick where user_id = v_uid and slot = p_slot;
    else
      insert into public.hero_weapon_glow_pick (user_id, slot, tier) values (v_uid, p_slot, p_tier)
      on conflict (user_id, slot) do update set tier = excluded.tier, picked_at = now();
    end if;
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  end if;
  -- rule 11 (CLAUDE.md §6): the hero as the choice left it.
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- ── §3b GRANTS: revoke from PUBLIC first; the client gets exactly the two verbs; everything else owner-only ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_weapon_glow_quote(uuid,integer)', 'public.hr_weapon_glow_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  foreach v_sig in array array['public.hr_weapon_glow_buy(integer,text,bigint,uuid)', 'public.hr_weapon_glow_pick(integer,text)'] loop
    execute format('revoke all on function %s from public, anon, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_weapon_glow_buy', 'p_slot integer, p_tier text, p_price bigint, p_idem uuid', 'authenticated',
   'added 1101-weapon-glow.sql (lane/gl2-glow-buy): MONEY (a per-hero gold sink, 12-targets 9.5a) - buys the hero''s next gold glow tier at the server''s price (hours of wage at the hero''s own Level); refuses glow_owned, glow_out_of_order and quote_changed; pre-EA Security list S-44'),
  ('hr_weapon_glow_pick', 'p_slot integer, p_tier text', 'authenticated',
   'added 1101-weapon-glow.sql (lane/gl2-glow-buy): moves no value - shows one glow tier the hero owns, or none (refuses glow_not_owned); pre-EA Security list S-44')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;
insert into public.hr_state_sections (key, fn, note) values
  ('weapon_glow', 'hr_weapon_glow_view', '1101-weapon-glow.sql: this hero''s weapon glows, the tier it shows and its next gold tier as the server prices it (owned, shown, count, level, available, why, next {tier, hours_pm, price})')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: both verbs exactly the signed-in client's, SECURITY DEFINER with a pinned search_path, on the baseline with their exact
--     identities; the two internals owner-only; both tables RLS on with no policy and no client privilege; the section registered; the
--     hygiene detector quiet.
-- (b) THE BUY, as the client makes it: a new hero quotes the first tier at its own Level; the second tier first is glow_out_of_order, a
--     forged price quote_changed (carrying the server's price), an unknown tier unknown_tier, each moving nothing; the right press debits
--     exactly the quote, writes one row, shows it, writes one ledger row (shop, shop, the purse after) and answers the envelope carrying
--     the glow at the hero's next version; the same key replays and charges nothing; a new key for the same tier is glow_owned.
-- (c) THE PICK: none, then an unowned tier (glow_not_owned), then the owned one; the same choice again bumps nothing.
-- (d) THE HERO: a second hero of the account owns nothing and quotes at its own Level; raised, the first hero's next tier is priced at
--     its new Level.
-- (e) THE PURSE: one gold short is insufficient_gold (nothing moved, the key free again); the same key with the price buys; every tier
--     owned is glows_complete with no next.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2110101';
  k    constant text := '000000c0-0000-4000-b000-00a21101';
  v    jsonb; v_q jsonb; v_price bigint; v_first text; v_second text; v_n int; v_txt text; v_role text; v_ver bigint;
begin
  -- (a) THE SURFACE
  foreach v_txt in array array['public.hr_weapon_glow_buy(integer,text,bigint,uuid)', 'public.hr_weapon_glow_pick(integer,text)'] loop
    if not has_function_privilege('authenticated', v_txt, 'execute') then
      raise exception '1101 §4(a): the signed-in client cannot run %', v_txt; end if;
    foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
        raise exception '1101 §4(a): % can execute %', v_role, v_txt; end if;
    end loop;
    if not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated' and b.proname = split_part(split_part(v_txt, '.', 2), '(', 1)
                    and b.identity_args = pg_get_function_identity_arguments(v_txt::regprocedure)) then
      raise exception '1101 §4(a): % is not on the client baseline with its exact identity', v_txt; end if;
    if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
       or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%') then
      raise exception '1101 §4(a): % is not SECURITY DEFINER with a pinned search_path', v_txt; end if;
  end loop;
  foreach v_txt in array array['public.hr_weapon_glow_quote(uuid,integer)', 'public.hr_weapon_glow_view(uuid,integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
        raise exception '1101 §4(a): % can execute %', v_role, v_txt; end if;
    end loop;
  end loop;
  foreach v_txt in array array['public.hero_weapon_glows', 'public.hero_weapon_glow_pick'] loop
    if not (select c.relrowsecurity from pg_class c where c.oid = v_txt::regclass)
       or exists (select 1 from pg_policies where schemaname = 'public' and tablename = split_part(v_txt, '.', 2)) then
      raise exception '1101 §4(a): % is not RLS on with no policy', v_txt; end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_table_privilege(v_role, v_txt, 'select') or has_table_privilege(v_role, v_txt, 'insert')
         or has_table_privilege(v_role, v_txt, 'update') or has_table_privilege(v_role, v_txt, 'delete') then
        raise exception '1101 §4(a): % holds a privilege on %', v_role, v_txt; end if;
    end loop;
  end loop;
  if not exists (select 1 from public.hr_state_sections where key = 'weapon_glow' and fn = 'hr_weapon_glow_view') then
    raise exception '1101 §4(a): the weapon_glow section is not registered'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select c.tier into v_first from public.hr_weapon_glows c order by c.ordinal limit 1;
  select c.tier into v_second from public.hr_weapon_glows c order by c.ordinal offset 1 limit 1;
  if v_first is null or v_second is null then raise exception '1101 §4: the catalogue holds fewer than two gold tiers to probe with'; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1101 weapon-glow probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1101 §4: hr_create_character(0) refused: %', v; end if;

    -- (b) THE BUY
    update public.account_wallet set gold = 5000000000 where user_id = c_u;
    v_q := public.hr_weapon_glow_quote(c_u, 0);
    v_price := (v_q #>> '{next,price}')::bigint;
    if v_q->'owned' <> '[]'::jsonb or jsonb_typeof(v_q->'shown') <> 'null' or not (v_q->>'available')::boolean
       or (v_q #>> '{next,tier}') is distinct from v_first or (v_q->>'level')::int <> public.hr_level_of(c_u, 0)
       or v_price is distinct from public.hr_weapon_glow_price(v_first, public.hr_level_of(c_u, 0)) then
      raise exception '1101 §4(b): a new hero''s quote reads %', v_q; end if;
    v := public.hr_weapon_glow_buy(0, v_second, v_price, (k || '0001')::uuid);
    if v->>'error' is distinct from 'glow_out_of_order' or not (v ? 'state') then raise exception '1101 §4(b): the second tier first answered %', v - 'state'; end if;
    v := public.hr_weapon_glow_buy(0, v_first, v_price - 1, (k || '0002')::uuid);
    if v->>'error' is distinct from 'quote_changed' or (v #>> '{detail,price}')::bigint <> v_price or (v #>> '{weapon_glow,next,price}')::bigint <> v_price then
      raise exception '1101 §4(b): a forged price answered %', v - 'state'; end if;
    v := public.hr_weapon_glow_buy(0, 'no_such_glow', v_price, (k || '0003')::uuid);
    if v->>'error' is distinct from 'unknown_tier' then raise exception '1101 §4(b): an unknown tier answered %', v - 'state'; end if;
    if exists (select 1 from public.hero_weapon_glows where user_id = c_u) or public.hr_purse_of(c_u) <> 5000000000
       or exists (select 1 from public.player_intents where user_id = c_u and intent like 'weapon\_glow:%') then
      raise exception '1101 §4(b): a refused press moved something'; end if;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_weapon_glow_buy(0, v_first, v_price, (k || '0004')::uuid);
    if v->>'ok' <> 'true' or (v #> '{weapon_glow,owned}') <> jsonb_build_array(v_first) or (v #>> '{weapon_glow,shown}') is distinct from v_first
       or (v #>> '{charged,gold}')::bigint <> v_price or (v #>> '{state,gold}')::bigint <> 5000000000 - v_price or (v->>'version')::bigint <> v_ver + 1 then
      raise exception '1101 §4(b): the buy answered %', v - 'state'; end if;
    if public.hr_purse_of(c_u) <> 5000000000 - v_price
       or (select count(*) from public.hero_weapon_glows where user_id = c_u and slot = 0 and tier = v_first and price = v_price and paid_in = 'gold') <> 1
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.kind = 'shop' and l.intent = 'weapon_glow:' || v_first || ':' || v_price
             and l.gold = -v_price and l.purse = 5000000000 - v_price and l.gold_kind = 'shop' and l.meta->>'reason' = 'weapon_glow') <> 1 then
      raise exception '1101 §4(b): the purse, the row or the journal is not the one purchase'; end if;
    v := public.hr_weapon_glow_buy(0, v_first, v_price, (k || '0004')::uuid);
    if v->>'ok' <> 'true' or v->>'replayed' <> 'true' or public.hr_purse_of(c_u) <> 5000000000 - v_price
       or (select count(*) from public.hero_weapon_glows where user_id = c_u) <> 1 then
      raise exception '1101 §4(b): the replayed key answered % and charged', v - 'state'; end if;
    v := public.hr_weapon_glow_buy(0, v_first, v_price, (k || '0005')::uuid);
    if v->>'error' is distinct from 'glow_owned' then raise exception '1101 §4(b): a new key for an owned tier answered %', v - 'state'; end if;

    -- (c) THE PICK
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_weapon_glow_pick(0, null);
    if v->>'ok' <> 'true' or jsonb_typeof(v #> '{weapon_glow,shown}') <> 'null' or exists (select 1 from public.hero_weapon_glow_pick where user_id = c_u) then
      raise exception '1101 §4(c): a pick of none answered %', v - 'state'; end if;
    v := public.hr_weapon_glow_pick(0, v_second);
    if v->>'error' is distinct from 'glow_not_owned' or not (v ? 'state') then raise exception '1101 §4(c): an unowned tier answered %', v - 'state'; end if;
    v := public.hr_weapon_glow_pick(0, v_first);
    if v->>'ok' <> 'true' or (v #>> '{weapon_glow,shown}') is distinct from v_first then raise exception '1101 §4(c): the owned tier answered %', v - 'state'; end if;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v := public.hr_weapon_glow_pick(0, v_first);
    if v->>'ok' <> 'true' or (v->>'version')::bigint <> v_ver then raise exception '1101 §4(c): the same choice again moved the version: %', v - 'state'; end if;

    -- (d) THE HERO
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1101 §4(d): hr_create_character(1) refused: %', v; end if;
    v_q := public.hr_weapon_glow_view(c_u, 1);
    if v_q->'owned' <> '[]'::jsonb or (v_q #>> '{next,tier}') is distinct from v_first
       or (v_q #>> '{next,price}')::bigint is distinct from public.hr_weapon_glow_price(v_first, public.hr_level_of(c_u, 1)) then
      raise exception '1101 §4(d): the second hero reads %', v_q; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(public.hr_level_of(c_u, 0) + 40) where user_id = c_u and slot = 0;
    v_q := public.hr_weapon_glow_quote(c_u, 0);
    v_price := (v_q #>> '{next,price}')::bigint;
    if (v_q #>> '{next,tier}') is distinct from v_second or (v_q->>'level')::int <> public.hr_level_of(c_u, 0)
       or v_price is distinct from public.hr_weapon_glow_price(v_second, public.hr_level_of(c_u, 0)) then
      raise exception '1101 §4(d): the raised hero''s next tier reads %', v_q; end if;

    -- (e) THE PURSE
    update public.account_wallet set gold = v_price - 1 where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_weapon_glow_buy(0, v_second, v_price, (k || '0006')::uuid);
    if v->>'error' is distinct from 'insufficient_gold' or (v #>> '{detail,price}')::bigint <> v_price
       or public.hr_purse_of(c_u) <> v_price - 1 or (select count(*) from public.hero_weapon_glows where user_id = c_u) <> 1
       or exists (select 1 from public.player_intents where user_id = c_u and intent_id = (k || '0006')::uuid) then
      raise exception '1101 §4(e): one gold short answered % and moved something', v - 'state'; end if;
    update public.account_wallet set gold = v_price where user_id = c_u;
    v := public.hr_weapon_glow_buy(0, v_second, v_price, (k || '0006')::uuid);
    if v->>'ok' <> 'true' or public.hr_purse_of(c_u) <> 0 or (v #>> '{weapon_glow,shown}') is distinct from v_second then
      raise exception '1101 §4(e): the same key with the gold answered %', v - 'state'; end if;
    select count(*)::int into v_n from public.hr_weapon_glows;
    insert into public.hero_weapon_glows (user_id, slot, tier, paid_in, price, level)
    select c_u, 0, c.tier, 'gold', 1, 1 from public.hr_weapon_glows c
     where not exists (select 1 from public.hero_weapon_glows w where w.user_id = c_u and w.slot = 0 and w.tier = c.tier);
    v_q := public.hr_weapon_glow_quote(c_u, 0);
    if (v_q->>'why') is distinct from 'glows_complete' or jsonb_typeof(v_q->'next') <> 'null' or jsonb_array_length(v_q->'owned') <> v_n then
      raise exception '1101 §4(e): every tier owned reads %', v_q; end if;
    raise exception using errcode = 'HRG99', message = '1101 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.hero_weapon_glows where user_id = c_u) or exists (select 1 from public.player_ledger where user_id = c_u) then
    raise exception '1101 §4: LEAKED a probe row'; end if;
end $chk$;
