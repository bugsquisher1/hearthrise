-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1438-ground-caches.sql — A GROUND'S CACHE OPENED FOR A FEE: THE SERVER DRAWS THREE OFFERS, THE PLAYER KEEPS ONE
--   (lane/hunt-drops-3, 2026-12-20; the approved drops redesign, release 3; 13-security-list.md S-140; the catalogue is
--   1437-ground-caches-catalogue.generated.sql, the rule src/data/ground-caches.js).
--
-- STATUS: supabase/migration-notes/1438-ground-caches.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1437. It restates two bodies: hr_loot_rule_set (1130-lever-sweep.sql's image) and
--   hr_loot_plan_refusal (2027-01-23-loot-dispatch.sql's), each with the open plans added and nothing else. Applied as ONE transaction by
--   the apply tool; never begin/commit here. Ends with its §7 self-check.
--
-- ── THE SWITCH ───────────────────────────────────────────────────────────────
-- `ground_caches` (this file's; off, not_open), read on every call. LIVE AT APPLY: inserted true (on conflict do nothing, so a re-apply never
--   flips a switch someone moved). `trait_pieces` (1071) off: a cache offers no Trait piece and the rest goes on.
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- A CACHE is an item a hunt drops (the engine's personal loot, held by 1436's bounds) and the market trades sealed. Opening one takes it and
--   its ground's fee and draws `offers` offers of different kinds, uniformly among the ground's kinds: gear (a Fine plain piece the opener's
--   role wears, any of the ground's where it drops none), parts, bench, coin. One cache in `trait_one_in` offers a rank 1 Trait piece of the
--   ground in the gear offer's place (in the first other that is not coin where gear was not drawn), uniform over hr_cache_traits. Nothing of
--   an offer is the client's to name.
-- ONE OPEN OFFER A HERO: the next cache waits (offer_open) until the last is answered. The offer stands until then; it is never redrawn.
-- BY PLAN (hr_cache_open_many): a stack whose loot rule is an open plan (hr_cache_plans) is opened without asking, at most press_max a press:
--   each cache is drawn as above, a Trait piece is taken if offered, else the plan's first kind. Same fee, same draw, same odds.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_cache_quote(p_slot int) -> jsonb   authenticated, READ-ONLY (its rate counter aside, 30 a minute). { ok, at, version, caches: { item:
--   { fee, coin } } for the kinds in this hero's bag, offer: { id, item, offers } or null, day: { done, max }, press }.
-- hr_cache_open(p_slot int, p_item text, p_fee bigint, p_idem uuid) -> jsonb   authenticated, MONEY (burns the fee), one cache gone.
--   Ok: hr_apply's envelope (rule 11) || { cache: the quote }. A replay answers the envelope and the open offer and takes nothing.
-- hr_cache_pick(p_slot int, p_offer uuid, p_n int, p_idem uuid) -> jsonb   authenticated, MINTS the offer picked (items, gold, or one Trait
--   piece). Ok: hr_apply's envelope || { cache: the quote, took: the offer }.
-- hr_cache_open_many(p_slot int, p_item text, p_fee bigint, p_idem uuid) -> jsonb   authenticated, MONEY, the planned stack.
--   Ok: hr_apply's envelope || { cache: the quote, opened: { item, n, fee, items, coin, pieces: [{ trait, rank, slot, base }], left } }.
-- An offer is { kind: gear|parts|bench, item, qty } · { kind: coin, qty } · { kind: trait, trait, rank, slot, base }.
-- REFUSALS: not_signed_in · not_open · bad_slot · bad_idem · bad_intent · bad_quote · rate_limited · intent_in_flight / intent_mismatch ·
--   no_character · hunt_open · settle_first · unknown_cache · quote_changed (with fee) · offer_open (with the quote) · no_offer · not_offered ·
--   no_cache · no_plan · cache_day_cap · hr_apply's own (insufficient_gold, daily_budget, ...). Each journals (hr_note_rejection).
-- JOURNAL: one player_ledger row a press through hr_apply, kind shop, intent cache_open:<item> (gold -fee), cache_pick:<offer>:<n> or
--   cache_open_many:<item> (the net gold; meta holds the fee, the coin and every offer drawn), and one row a Trait piece, kind trait, intent
--   cache_piece.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- LOCK ORDER: the hero (hr_hunt_lock) -> the account's cache day row -> hr_apply (the purse). The key: hr_intent_replay before the gate and
--   again under the hero's lock (hr_cache_enter, the three verbs' one door); hr_apply claims it on the verb name. The offer, the pieces, the
--   day's count and the purse are ONE subtransaction: a refused payment takes the draw back and its answer never names it, so a press that
--   cannot pay never shows what it would have drawn.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Three authenticated verbs naming a slot, an item, a number and a key, reaching only the caller's own hero (auth.uid()). GOLD IN: the coin
--   offer, a third of an hour's wage at most once a cache; a cache comes only from the engine's own roll (or a trade of one), and the fee burns
--   a tenth of an hour. A day fuse (day_max an account a UTC day) caps what a duplicated stack could be worth. ITEMS AND PIECES IN: the
--   catalogue's rows alone. Reopening for a better draw is not possible: the cache is spent before the draw is seen. ON THE PRE-EA SECURITY
--   LIST (S-140).
-- COST: off the settle path. A press is one hero lock, one key, at most press_max small draws and one hr_apply.
-- EDGE: none. CLIENT: src/session/ground-caches.js, src/shell/windows/inventory/cache.js.
-- REVERSIBLE: flip `ground_caches` false: sealed caches stay in bags and still sell and trade; an open offer waits.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_cache_terms') is null or to_regclass('public.hr_cache_grounds') is null or to_regclass('public.hr_cache_rows') is null
     or to_regclass('public.hr_cache_traits') is null or to_regclass('public.hr_cache_plans') is null then
    raise exception 'PRECONDITION: the catalogue first (1437-ground-caches-catalogue.generated.sql)'; end if;
  if to_regclass('public.trait_pieces') is null or to_regclass('public.player_item_rules') is null or to_regclass('public.hr_account_data_map') is null
     or to_regprocedure('public.hr_apply(uuid,integer,bigint,uuid,jsonb)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_weapon_of(uuid,integer)') is null or to_regprocedure('public.hr_settle_first_noted(text,uuid,integer)') is null
     or to_regprocedure('public.hr_loot_plan_refusal(text,text)') is null or to_regprocedure('public.hr_rpc_gate(text)') is null then
    raise exception 'PRECONDITION: a helper or table this file calls is missing'; end if;
end $mig$;

-- ── §1 THE SWITCH AND THE TABLES ─────────────────────────────────────────────
insert into public.hr_flags (key, enabled, note) values
  ('ground_caches', true, '1438-ground-caches.sql: opening a ground''s cache (hr_cache_open, hr_cache_pick, hr_cache_open_many). LIVE AT APPLY. Off holds the verbs at not_open.')
  on conflict (key) do nothing;

create table if not exists public.cache_offers (
  user_id uuid not null,
  slot    int  not null,
  id      uuid not null unique,
  item_id text not null check (item_id ~ '^[a-z0-9_]{1,64}$'),
  offers  jsonb not null check (jsonb_typeof(offers) = 'array' and jsonb_array_length(offers) between 1 and 8),
  at      timestamptz not null default now(),
  primary key (user_id, slot),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
create table if not exists public.cache_days (
  user_id uuid primary key references auth.users (id) on delete cascade,
  day     date not null,
  opened  int not null check (opened >= 0)
);
do $mig$
declare t text;
begin
  foreach t in array array['cache_offers', 'cache_days'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $mig$;
comment on table public.cache_offers is '1438-ground-caches.sql: the one opened cache a hero has not answered yet: what the server drew. The row goes when one is picked. Server only.';
comment on table public.cache_days is '1438-ground-caches.sql: how many caches an account opened on its last UTC day with one, for the day fuse. One row an account. Server only.';

-- WHAT AN ACCOUNT'S DELETION AND EXPORT DO WITH THEM (1322-account-privacy.sql: an unlisted uuid column stops every deletion)
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('cache_offers', 'user_id', 'fk', 'own', '{}', '{}', 'The open cache of one of their heroes. Goes with the hero by its foreign key.'),
  ('cache_offers', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('cache_days', 'user_id', 'fk', 'own', '{}', '{}', 'How many caches they opened on one day. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE DRAW (internal) ───────────────────────────────────────────────────
create or replace function public.hr_cache_draw(p_user uuid, p_slot int, p_item text)
returns jsonb language plpgsql volatile set search_path = public, pg_catalog as $fn$
declare
  g public.hr_cache_grounds%rowtype; t public.hr_cache_terms%rowtype; v_key text; v_kinds text[]; v_at int := 0; v_one jsonb; v_out jsonb := '[]'::jsonb; v_trait jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): one cache's offers, drawn here and nowhere else: gen_random_uuid() is the server's
  -- cryptographic source. Null for an item that is no cache, so a press fails closed.
  select * into g from public.hr_cache_grounds c where c.item_id = p_item;
  select * into t from public.hr_cache_terms where id;
  if g.item_id is null or t.id is null then return null; end if;
  select array_agg(d.k) into v_kinds from (select x.k from (select distinct c.kind as k from public.hr_cache_rows c where c.cache = p_item union all select 'coin') x
                                            order by gen_random_uuid() limit t.offers) d;
  if public.hr_flag_on('trait_pieces') and ('x' || substr(md5(gen_random_uuid()::text), 1, 8))::bit(32)::bigint % t.trait_one_in = 0 then
    select jsonb_build_object('kind', 'trait', 'trait', c.trait_id, 'rank', 1, 'slot', c.slot, 'base', c.base) into v_trait
      from public.hr_cache_traits c where c.cache = p_item order by gen_random_uuid() limit 1;
  end if;
  -- the Trait piece stands where the gear was drawn, else where the first offer that is not coin was
  if v_trait is not null then
    v_at := coalesce(array_position(v_kinds, 'gear'), (select min(x.i)::int from unnest(v_kinds) with ordinality x(k, i) where x.k <> 'coin'), 1); end if;
  v_key := public.hr_hunt_weapon_of(p_user, p_slot);
  for i in 1 .. array_length(v_kinds, 1) loop
    if i = v_at then v_one := v_trait;
    elsif v_kinds[i] = 'coin' then v_one := jsonb_build_object('kind', 'coin', 'qty', g.coin);
    else
      select jsonb_build_object('kind', c.kind, 'item', c.item_id, 'qty', c.qty) into strict v_one from public.hr_cache_rows c
       where c.cache = p_item and c.kind = v_kinds[i]
       order by (c.kind <> 'gear' or v_key = any (c.keys)) desc, gen_random_uuid() limit 1;
    end if;
    v_out := v_out || jsonb_build_array(v_one);
  end loop;
  return v_out;
end $fn$;

create or replace function public.hr_cache_piece(p_user uuid, p_slot int, p_item text, p_offer jsonb, p_instance uuid, p_unit int)
returns uuid language plpgsql set search_path = public, pg_catalog as $fn$
declare v_row public.hr_cache_traits%rowtype; v_hunt text; v_traits jsonb; v_id uuid;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): the Trait piece of an offer, written from the catalogue's row (an offer names it, never states
  -- it), once an opening: (the opening's id, the unit) is in the piece table's own unique key.
  select * into v_row from public.hr_cache_traits c where c.cache = p_item and c.trait_id = p_offer->>'trait' and c.base = p_offer->>'base';
  select g.hunt_id into v_hunt from public.hr_cache_grounds g where g.item_id = p_item;
  if v_row.cache is null or v_hunt is null then raise exception using errcode = 'HRC03', message = 'cache_piece: no such row'; end if;
  v_traits := jsonb_build_array(jsonb_build_object('id', v_row.trait_id, 'rank', 1));
  insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
    values (p_user, p_slot, v_row.base, v_row.slot, v_row.item_level, 'rare', v_traits, v_hunt, v_row.step, 1, p_instance, p_unit,
            floor(extract(epoch from now()) * 1000)::bigint) returning id into v_id;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
    values (p_user, p_slot, 'trait', 'cache_piece', v_row.base, jsonb_build_object('reason', 'cache_piece', 'piece', v_id, 'rarity', 'rare',
            'traits', v_traits, 'ground', v_hunt, 'cache', p_item, 'instance', p_instance));
  return v_id;
end $fn$;

create or replace function public.hr_cache_quote_of(p_user uuid, p_slot int)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- GROUND-CACHES (1438-ground-caches.sql §2): the one statement of a hero's caches, for the read and every press.
  select jsonb_build_object('ok', true,
    'caches', coalesce((select jsonb_object_agg(g.item_id, jsonb_build_object('fee', g.fee, 'coin', g.coin)) from public.hr_cache_grounds g
                          join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = g.item_id and i.qty > 0), '{}'::jsonb),
    'offer', (select jsonb_build_object('id', o.id, 'item', o.item_id, 'offers', o.offers) from public.cache_offers o where o.user_id = p_user and o.slot = p_slot),
    'day', jsonb_build_object('done', coalesce((select d.opened from public.cache_days d where d.user_id = p_user and d.day = (now() at time zone 'utc')::date), 0),
                              'max', (select t.day_max from public.hr_cache_terms t where t.id)),
    'press', (select t.press_max from public.hr_cache_terms t where t.id));
$fn$;

create or replace function public.hr_cache_day_left(p_user uuid)
returns int language plpgsql set search_path = public, pg_catalog as $fn$
declare v_done int; v_max int;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): what the account may still open this UTC day, its day row made and LOCKED (the fuse is an
  -- account's: two heroes pressing at once count one after the other). No terms, no openings.
  insert into public.cache_days as d (user_id, day, opened) values (p_user, (now() at time zone 'utc')::date, 0)
    on conflict (user_id) do update set opened = case when d.day = excluded.day then d.opened else 0 end, day = excluded.day returning opened into v_done;
  select t.day_max into v_max from public.hr_cache_terms t where t.id;
  return greatest(0, coalesce(v_max, 0) - v_done);
end $fn$;

create or replace function public.hr_cache_enter(p_verb text, p_user uuid, p_slot int, p_idem uuid, p_key text)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_r jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): THE DOOR OF THE THREE PRESSES: null once the hero is LOCKED, in town and the key is new; else
  -- the answer to give: a replay (the envelope and the standing offer, nothing moved) or a refusal.
  for v_pass in 1 .. 2 loop
    v_r := public.hr_intent_replay(p_user, p_slot, p_idem, p_key);
    if v_r is not null then
      if coalesce(v_r->>'ok', 'false') = 'true' then
        return public.hr_state_of(p_user, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(p_user, p_slot)); end if;
      return public.hr_note_rejection(p_verb, p_slot, v_r || jsonb_build_object('replayed', true));
    end if;
    exit when v_pass = 2;
    -- an unpaid town window is priced at the bag that existed during it (2026-09-28-settle-before-mutate.sql)
    v_r := public.hr_settle_first_noted(p_verb, p_user, p_slot);
    if v_r is not null then return v_r; end if;
    if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
    -- the second pass: a second press of one key that waited on this lock answers the first one's decision
    perform public.hr_hunt_lock(p_user, p_slot);
  end loop;
  if not exists (select 1 from public.player_state where user_id = p_user and slot = p_slot) then
    return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): a hero with a hunt open has its bag in the hunt
  return public.hr_hunt_open_refusal(p_verb, p_user, p_slot);
end $fn$;

do $mig$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_cache_draw(uuid,integer,text)', 'public.hr_cache_piece(uuid,integer,text,jsonb,uuid,integer)',
                               'public.hr_cache_quote_of(uuid,integer)', 'public.hr_cache_day_left(uuid)', 'public.hr_cache_enter(text,uuid,integer,uuid,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
end $mig$;

-- ── §3 THE READ ──────────────────────────────────────────────────────────────
create or replace function public.hr_cache_quote(p_slot int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_limit constant int := 30; v_uid uuid := auth.uid(); v_ver bigint;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §3): what opening each cache in the hero's bag costs, and the offer it has open; writes only its
  -- rate counter.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'cache_quote', c_limit, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select ps.version into v_ver from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  return public.hr_cache_quote_of(v_uid, p_slot) || jsonb_build_object('at', now(), 'version', v_ver);
end $fn$;

-- ── §4 OPEN ONE, PICK ONE ────────────────────────────────────────────────────
create or replace function public.hr_cache_open(p_slot int, p_item text, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'cache_open';
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_fee bigint; v_offers jsonb; v_id uuid := gen_random_uuid(); v_a jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §4): THE PAID PRESS. Contract and refusals: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_key := 'cache_open:' || p_item;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select g.fee into v_fee from public.hr_cache_grounds g where g.item_id = p_item;
  if v_fee is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  if exists (select 1 from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'offer_open', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item and i.qty > 0) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_cache')); end if;
  -- THE FEE IS THE SERVER'S: what the player saw is compared and never used
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  if public.hr_cache_day_left(v_uid) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap')); end if;
  v_offers := public.hr_cache_draw(v_uid, p_slot, p_item);
  if v_offers is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  /* ALL OR NOTHING: the offer and the day's count, then the cache and the fee through hr_apply. A refused payment takes the draw back, unnamed. */
  begin
    insert into public.cache_offers (user_id, slot, id, item_id, offers) values (v_uid, p_slot, v_id, p_item, v_offers);
    update public.cache_days set opened = opened + 1 where user_id = v_uid;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem, jsonb_build_object(
             'gold', -v_fee, 'items', jsonb_build_object(p_item, -1),
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', p_item, 'offer', v_id, 'offers', v_offers, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_open: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_open: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_cache_pick(p_slot int, p_offer uuid, p_n int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'cache_pick';
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_o public.cache_offers%rowtype; v_one jsonb; v_a jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §4): THE FREE PRESS: offer p_n (from 0) of the hero's open cache, and the cache is done.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_offer is null or p_n is null or p_n < 0 or p_n > 7 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_key := 'cache_pick:' || p_offer || ':' || p_n;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select * into v_o from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot and o.id = p_offer for update;
  if v_o.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_offer', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  v_one := v_o.offers->p_n;
  if v_one is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  begin
    delete from public.cache_offers where id = v_o.id;
    if v_one->>'kind' = 'trait' then perform public.hr_cache_piece(v_uid, p_slot, v_o.item_id, v_one, v_o.id, 0); end if;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem,
             case v_one->>'kind' when 'trait' then '{}'::jsonb when 'coin' then jsonb_build_object('gold', (v_one->>'qty')::bigint)
                  else jsonb_build_object('items', jsonb_build_object(v_one->>'item', (v_one->>'qty')::bigint)) end
             || jsonb_build_object('journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', v_o.item_id, 'offer', v_o.id, 'took', v_one))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_pick: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_pick: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot), 'took', v_one);
end $fn$;

-- ── §5 OPEN THE PLANNED STACK ────────────────────────────────────────────────
create or replace function public.hr_cache_open_many(p_slot int, p_item text, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'cache_open_many';
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_fee bigint; v_rule public.player_item_rules%rowtype; v_have bigint; v_n int; v_id uuid := gen_random_uuid();
  v_offers jsonb; v_one jsonb; v_all jsonb := '[]'::jsonb; v_items jsonb := '{}'::jsonb; v_coin bigint := 0; v_pieces jsonb := '[]'::jsonb; v_a jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §5): the stack whose loot rule opens it, as many as the purse, the day and one press allow; the rule
  -- picks.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_key := 'cache_open_many:' || p_item;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select g.fee into v_fee from public.hr_cache_grounds g where g.item_id = p_item;
  if v_fee is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  select * into v_rule from public.player_item_rules r where r.user_id = v_uid and r.slot = p_slot and r.item_id = p_item;
  if v_rule.item_id is null or v_rule.locked or not exists (select 1 from public.hr_cache_plans p where p.plan = v_rule.loot_rule) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_plan')); end if;
  select i.qty into v_have from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item;
  if coalesce(v_have, 0) < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_cache')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  -- EVERY FEE IS PAID FROM WHAT THE PURSE HOLDS NOW, never from what a cache might pay
  v_n := least(v_have, public.hr_purse_of(v_uid) / v_fee, (select t.press_max from public.hr_cache_terms t where t.id))::int;
  if coalesce(v_n, 0) < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_gold')); end if;
  v_n := least(v_n, public.hr_cache_day_left(v_uid));
  if v_n < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap')); end if;
  begin
    for i in 1 .. v_n loop
      v_offers := public.hr_cache_draw(v_uid, p_slot, p_item);
      select x.o into v_one from jsonb_array_elements(v_offers) x(o) left join public.hr_cache_plans p on p.plan = v_rule.loot_rule and p.kind = x.o->>'kind'
       order by (x.o->>'kind' = 'trait') desc, p.n limit 1;
      v_all := v_all || jsonb_build_array(jsonb_build_object('offers', v_offers, 'took', v_one));
      if v_one->>'kind' = 'trait' then
        perform public.hr_cache_piece(v_uid, p_slot, p_item, v_one, v_id, i);
        v_pieces := v_pieces || jsonb_build_array(v_one - 'kind');
      elsif v_one->>'kind' = 'coin' then v_coin := v_coin + (v_one->>'qty')::bigint;
      else v_items := v_items || jsonb_build_object(v_one->>'item', coalesce((v_items->>(v_one->>'item'))::bigint, 0) + (v_one->>'qty')::bigint); end if;
    end loop;
    update public.cache_days set opened = opened + v_n where user_id = v_uid;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem, jsonb_build_object(
             'gold', v_coin - v_n * v_fee, 'items', v_items || jsonb_build_object(p_item, -v_n),
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', p_item, 'n', v_n, 'plan', v_rule.loot_rule, 'fee', v_fee, 'coin', v_coin,
                                                                      'opening', v_id, 'opened', v_all))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_open_many: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_open_many: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot),
    'opened', jsonb_build_object('item', p_item, 'n', v_n, 'fee', v_n * v_fee, 'items', v_items, 'coin', v_coin, 'pieces', v_pieces, 'left', v_have - v_n));
end $fn$;

