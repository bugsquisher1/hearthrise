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
-- A PICK WORTH MAKING (lane/cache-picks, blind player 2026-12-20: the first pick felt weak): where a gear row is an UPGRADE for a hero of
--   the opener's company (hr_cache_upgrade_for: worn by the hero's role, its Level met, nothing worn in its slot or a plain piece of a lower
--   item Level, never over a worn Trait piece), the gear offer is always drawn and is such a row, the opener's own first; the other offers
--   are drawn from the other kinds. Coin is then offered less often, never more: no gold is added. A bench row the opener's Level cannot use
--   yet (an imbuement of a higher band) is drawn only where the ground has no other.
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
-- LOCK ORDER: the hero (hr_hunt_lock) -> the account's cache day row -> hr_apply (the purse). The key: hr_cache_replayed before each verb's rate gate and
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
  v_up jsonb; v_lv int;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): one cache's offers, drawn here and nowhere else: gen_random_uuid() is the server's
  -- cryptographic source. Null for an item that is no cache, so a press fails closed.
  select * into g from public.hr_cache_grounds c where c.item_id = p_item;
  select * into t from public.hr_cache_terms where id;
  if g.item_id is null or t.id is null then return null; end if;
  -- a gear row that is an upgrade for a hero of the company, the opener's own first: then the gear offer always stands, and is it
  v_key := public.hr_hunt_weapon_of(p_user, p_slot);
  select jsonb_build_object('kind', 'gear', 'item', u.item_id, 'qty', u.qty) into v_up
    from (select c.item_id, c.qty, public.hr_cache_upgrade_for(p_user, p_slot, c.item_id, c.keys) as hero
            from public.hr_cache_rows c where c.cache = p_item and c.kind = 'gear') u
   where u.hero is not null order by (u.hero = p_slot) desc, gen_random_uuid() limit 1;
  if v_up is not null then
    select array['gear'] || coalesce(array_agg(d.k), '{}') into v_kinds from (select x.k from (select distinct c.kind as k from public.hr_cache_rows c
                                            where c.cache = p_item and c.kind <> 'gear' union all select 'coin') x order by gen_random_uuid() limit t.offers - 1) d;
  else
    select array_agg(d.k) into v_kinds from (select x.k from (select distinct c.kind as k from public.hr_cache_rows c where c.cache = p_item union all select 'coin') x
                                              order by gen_random_uuid() limit t.offers) d;
  end if;
  if public.hr_flag_on('trait_pieces') and ('x' || substr(md5(gen_random_uuid()::text), 1, 8))::bit(32)::bigint % t.trait_one_in = 0 then
    select jsonb_build_object('kind', 'trait', 'trait', c.trait_id, 'rank', 1, 'slot', c.slot, 'base', c.base) into v_trait
      from public.hr_cache_traits c where c.cache = p_item order by gen_random_uuid() limit 1;
  end if;
  -- the Trait piece stands where the gear was drawn, else where the first offer that is not coin was
  if v_trait is not null then
    v_at := coalesce(array_position(v_kinds, 'gear'), (select min(x.i)::int from unnest(v_kinds) with ordinality x(k, i) where x.k <> 'coin'), 1); end if;
  v_lv := public.hr_level_of(p_user, p_slot);
  for i in 1 .. array_length(v_kinds, 1) loop
    if i = v_at then v_one := v_trait;
    elsif v_kinds[i] = 'coin' then v_one := jsonb_build_object('kind', 'coin', 'qty', g.coin);
    elsif v_kinds[i] = 'gear' and v_up is not null then v_one := v_up;
    else
      select jsonb_build_object('kind', c.kind, 'item', c.item_id, 'qty', c.qty) into strict v_one from public.hr_cache_rows c
       where c.cache = p_item and c.kind = v_kinds[i]
       order by (c.kind <> 'gear' or v_key = any (c.keys)) desc,
                (c.kind <> 'bench' or not exists (select 1 from public.hr_imbue_rules r where r.item_id = c.item_id and r.band > v_lv)) desc,
                gen_random_uuid() limit 1;
    end if;
    v_out := v_out || jsonb_build_array(v_one);
  end loop;
  return v_out;
end $fn$;

-- the hero of p_user's company (p_slot first, then by slot) for whom gear row p_item is an upgrade, or null: a hero whose role wears it
-- (hr_hunt_weapon_of among the row's keys), whose Level meets it, and who wears in one of its equip slots nothing, or a plain piece of a
-- lower item Level. A slot wearing a Trait piece is never offered over (the Rare is kept: core/upgrade-pick.js weighs it whole).
create or replace function public.hr_cache_upgrade_for(p_user uuid, p_slot int, p_item text, p_keys text[])
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select h.slot from public.player_state h
   where h.user_id = p_user and public.hr_hunt_weapon_of(p_user, h.slot) = any (p_keys)
     and public.hr_item_requirement_unmet(p_user, h.slot, p_item) is null
     and exists (select 1 from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
                  where s.item_id = p_item
                    and not exists (select 1 from public.trait_pieces tp where tp.user_id = p_user and tp.worn_slot = h.slot and tp.worn_equip_slot = s.equip_slot)
                    and coalesce((select wl.item_level from public.player_equipment pe join public.hr_item_levels wl on wl.item_id = pe.item_id
                                   where pe.user_id = p_user and pe.slot = h.slot and pe.equip_slot = s.equip_slot), -1) < l.item_level)
   order by (h.slot = p_slot) desc, h.slot limit 1
$fn$;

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

create or replace function public.hr_cache_replayed(p_verb text, p_user uuid, p_slot int, p_idem uuid, p_key text)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_r jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): a decided key's answer (the envelope and the standing offer, nothing moved, or its refusal),
  -- or null for a new key. Asked before the rate gate and again under the hero's lock (hr_cache_enter).
  -- the house shape key-under-lock's KL-KEYED reads: a non-null answer (the in-flight refusal among them) ends the press here
  v_r := public.hr_intent_replay(p_user, p_slot, p_idem, p_key);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return public.hr_state_of(p_user, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(p_user, p_slot)); end if;
    return public.hr_note_rejection(p_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  return null;
end $fn$;

create or replace function public.hr_cache_enter(p_verb text, p_user uuid, p_slot int, p_idem uuid, p_key text)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_r jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §2): THE DOOR OF THE THREE PRESSES, past the verb's own rate gate: null once the hero is LOCKED,
  -- in town and the key is new; else the answer to give.
  -- an unpaid town window is priced at the bag that existed during it (2026-09-28-settle-before-mutate.sql)
  v_r := public.hr_settle_first_noted(p_verb, p_user, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(p_user, p_slot);
  -- a second press of one key that waited on this lock answers the first one's decision
  v_r := public.hr_cache_replayed(p_verb, p_user, p_slot, p_idem, p_key);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state where user_id = p_user and slot = p_slot) then
    return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): a hero with a hunt open has its bag in the hunt
  return public.hr_hunt_open_refusal(p_verb, p_user, p_slot);
end $fn$;

do $mig$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_cache_draw(uuid,integer,text)', 'public.hr_cache_upgrade_for(uuid,integer,text,text[])', 'public.hr_cache_piece(uuid,integer,text,jsonb,uuid,integer)',
                               'public.hr_cache_quote_of(uuid,integer)', 'public.hr_cache_day_left(uuid)', 'public.hr_cache_enter(text,uuid,integer,uuid,text)', 'public.hr_cache_replayed(text,uuid,integer,uuid,text)'] loop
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
  v_r := public.hr_cache_replayed(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select g.fee into v_fee from public.hr_cache_grounds g where g.item_id = p_item;
  if v_fee is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  if exists (select 1 from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'offer_open', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  -- A LOCKED cache opens by hand (the player pressed Open on it): the lock keeps it from a sale, Dispatch and a plan (hr_cache_open_many), never from this
  if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item and i.qty > 0) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_cache')); end if;
  -- THE FEE IS THE SERVER'S: what the player saw is compared and never used
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  v_offers := public.hr_cache_draw(v_uid, p_slot, p_item);
  if v_offers is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  /* ALL OR NOTHING: the day's count, the offer, then the cache and the fee through hr_apply. A refusal takes all of it back, the draw unnamed. */
  begin
    if public.hr_cache_day_left(v_uid) < 1 then raise exception using errcode = 'HRC04', message = 'cache_open: the day is spent'; end if;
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
    when sqlstate 'HRC04' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap'));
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
  v_r := public.hr_cache_replayed(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select * into v_o from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot and o.id = p_offer for update;
  if v_o.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_offer', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  v_one := v_o.offers->p_n;
  if v_one is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  -- the Trait pieces' switch holds for an offer drawn before it was thrown (hr_reroll_pick's pieces_dark): the other offers stay open
  if v_one->>'kind' = 'trait' and not public.hr_flag_on('trait_pieces') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'pieces_dark', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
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
    -- a Trait row a later catalogue dropped: that offer refuses, the others stay open
    when sqlstate 'HRC03' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered', 'quote', public.hr_cache_quote_of(v_uid, p_slot)));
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
  v_r := public.hr_cache_replayed(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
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
  begin
    v_n := least(v_n, public.hr_cache_day_left(v_uid));
    if v_n < 1 then raise exception using errcode = 'HRC04', message = 'cache_open_many: the day is spent'; end if;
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
    when sqlstate 'HRC04' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap'));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot),
    'opened', jsonb_build_object('item', p_item, 'n', v_n, 'fee', v_n * v_fee, 'items', v_items, 'coin', v_coin, 'pieces', v_pieces, 'left', v_have - v_n));
end $fn$;

-- ── §6 THE LOOT PLANS ADMIT THE OPEN PLANS ───────────────────────────────────
-- hr_loot_dispatch moves `deposit` and `sell` stacks alone and the pickup filter acts on `ignore` alone, so neither touches a stack with an open
-- plan. hr_loot_plan_copy asks hr_loot_plan_refusal, so it carries one over.
alter table public.player_item_rules drop constraint if exists player_item_rules_loot_rule_check;
alter table public.player_item_rules drop constraint if exists player_item_rules_loot_rule_ck;
alter table public.player_item_rules add constraint player_item_rules_loot_rule_ck
  check (loot_rule in ('keep', 'deposit', 'sell', 'ignore', 'open_gear', 'open_parts', 'open_coin'));

CREATE OR REPLACE FUNCTION public.hr_loot_plan_refusal(p_item text, p_plan text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  select case
    when p_plan is null or p_plan in ('keep', 'ignore') then null
    -- an open plan (1438-ground-caches.sql) is for a ground's cache alone
    when p_plan in (select p.plan from public.hr_cache_plans p) then case when exists (select 1 from public.hr_cache_grounds g where g.item_id = p_item) then null else 'not_a_cache' end
    -- the hero's starting kit (generated from src/data/start-kit.js) is never SOLD by a plan (no
    -- minting from the kit; the market's listable rule, 2027-01-12, refuses it too); it may be
    -- DEPOSITED, as Storage already takes it one stack at a time (Coordinator 2026-10-25).
    when p_plan = 'sell' and (exists (select 1 from public.hr_start_inventory k where k.item_id = p_item)
      or exists (select 1 from public.hr_start_equipment k where k.item_id = p_item)) then 'start_kit'
    -- sell only what the vendor prices (the catalogue vendor_sell and the pickup sale priced with).
    when p_plan = 'sell' and not exists (select 1 from public.hr_hunt_vendor_value v where v.item_id = p_item and v.unit > 0)
      then 'item_not_sellable'
    else null end
$function$;

CREATE OR REPLACE FUNCTION public.hr_loot_rule_set(p_slot integer, p_item text, p_rule text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- Restated by 2027-01-23-loot-dispatch.sql: the item's loot plan (keep | deposit | sell, run by
-- hr_loot_dispatch in town) or the pickup filter (ignore). The plan's refusals by item are
-- hr_loot_plan_refusal's (start_kit, item_not_sellable, not_a_cache), the one answer Dispatch asks too.
-- 1438-ground-caches.sql: a cache may hold an open plan, run by hr_cache_open_many.
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_why text; v_row public.player_item_rules%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' or p_rule is null or p_rule not in ('keep', 'deposit', 'sell', 'ignore', 'open_gear', 'open_parts', 'open_coin') then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'loot_rule_set:' || p_item || ':' || p_rule;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('loot_rule_set', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.hr_items where item_id = p_item) then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item', p_item)); end if;
  v_why := public.hr_loot_plan_refusal(p_item, p_rule);
  if v_why is not null then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', v_why, 'item', p_item)); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2, E-2): the commit reads the loot rule (the pickup filter): set in town only.
  v_r := public.hr_hunt_open_refusal('loot_rule_set', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_row from public.player_item_rules where user_id = v_uid and slot = p_slot and item_id = p_item for update;
  perform public.hr_item_rule_put(v_uid, p_slot, p_item, v_row.locked, p_rule, v_row.restock);
  v_r := jsonb_build_object('ok', true, 'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

-- ── §6b THE GRANTS AND THE CLIENT SURFACE ────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_cache_quote(integer)', 'public.hr_cache_open(integer,text,bigint,uuid)', 'public.hr_cache_pick(integer,uuid,integer,uuid)',
                               'public.hr_cache_open_many(integer,text,bigint,uuid)'] loop
    execute format('revoke execute on function %s from public, anon, service_role', v_sig);
    execute format('grant execute on function %s to authenticated', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  if to_regclass('public.hr_gm_wall_allow') is not null then
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_cache_quote', 'its own caches'), ('hr_cache_open', 'its own caches'), ('hr_cache_pick', 'its own caches'),
      ('hr_cache_open_many', 'its own caches') on conflict (rpc) do update set why = excluded.why;
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_cache_quote', 'hr_cache_open', 'hr_cache_pick', 'hr_cache_open_many');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_cache_quote', 'p_slot integer', 'authenticated',
   'added 1438-ground-caches.sql (lane/hunt-drops-3): read-only - the fee of each cache in the hero''s bag and the offer it has open, 30 a minute'),
  ('hr_cache_open', 'p_slot integer, p_item text, p_fee bigint, p_idem uuid', 'authenticated',
   'added 1438-ground-caches.sql (lane/hunt-drops-3): MONEY - takes one cache and the server''s fee and draws its offers; refuses quote_changed, a day fuse an account'),
  ('hr_cache_pick', 'p_slot integer, p_offer uuid, p_n integer, p_idem uuid', 'authenticated',
   'added 1438-ground-caches.sql (lane/hunt-drops-3): MINTS one of the server''s own offers (goods, gold or a rank 1 Trait piece), once an opened cache'),
  ('hr_cache_open_many', 'p_slot integer, p_item text, p_fee bigint, p_idem uuid', 'authenticated',
   'added 1438-ground-caches.sql (lane/hunt-drops-3): MONEY - opens a stack whose loot rule opens it, the rule picking, at most one press'' worth');

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the draw: over many draws every offer is the catalogue's, the kinds are distinct, and a Trait piece shows at about one in trait_one_in.
-- (b) the paid press: one cache and the fee leave once, a replay moves nothing, a second cache waits (offer_open), another fee, an empty
--     purse, no cache, no cache item and another account's offer are refused and move nothing.
-- (c) the pick: each kind pays what it says once; a Trait piece lands at rank 1 on the ground's own base; a closed offer pays nothing.
-- (d) the plan: an open plan on a cache alone; no plan no opening; the stack opens, the rule's kind is taken; the day fuse holds.
-- (e) the dark switch, the grants, nothing leaked.
do $$
declare
  v_u uuid := gen_random_uuid(); v_o uuid := gen_random_uuid(); v jsonb; v_k uuid := gen_random_uuid(); v_c text; v_fee bigint; v_coin bigint; v_g bigint; v_one jsonb;
  v_id uuid; v_t int := 0; v_n int; v_on boolean; c_draws constant int := 600; v_terms public.hr_cache_terms%rowtype; v_trait jsonb; v_row public.trait_pieces%rowtype;
begin
  select f.enabled into v_on from public.hr_flags f where f.key = 'ground_caches';
  select * into v_terms from public.hr_cache_terms where id;
  select g.item_id, g.fee, g.coin into v_c, v_fee, v_coin from public.hr_cache_grounds g where exists (select 1 from public.hr_cache_traits t where t.cache = g.item_id)
    order by g.step, g.item_id limit 1;
  begin
    insert into auth.users (id) values (v_u), (v_o);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_o, 0);
    update public.hr_flags set enabled = true where key in ('ground_caches', 'trait_pieces');
    insert into public.account_wallet (user_id, gold) values (v_u, 10000000), (v_o, 10000000) on conflict (user_id) do update set gold = excluded.gold;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_c, 60), (v_o, 0, v_c, 2);
    -- (a)
    for i in 1 .. c_draws loop
      v := public.hr_cache_draw(v_u, 0, v_c);
      if jsonb_array_length(v) <> v_terms.offers or (select count(distinct x->>'kind') from jsonb_array_elements(v) x) <> v_terms.offers then
        raise exception 'VERIFY(a): a draw of the wrong shape: %', v; end if;
      if exists (select 1 from jsonb_array_elements(v) x where not case x->>'kind'
           when 'coin' then (x->>'qty')::bigint = v_coin
           when 'trait' then (x->>'rank')::int = 1 and exists (select 1 from public.hr_cache_traits t where t.cache = v_c and t.trait_id = x->>'trait' and t.base = x->>'base' and t.slot = x->>'slot')
           else exists (select 1 from public.hr_cache_rows r where r.cache = v_c and r.kind = x->>'kind' and r.item_id = x->>'item' and r.qty = (x->>'qty')::int) end) then
        raise exception 'VERIFY(a): an offer off the catalogue: %', v; end if;
      if exists (select 1 from jsonb_array_elements(v) x where x->>'kind' = 'trait') then v_t := v_t + 1; end if;
    end loop;
    -- five standard deviations either side
    if abs(v_t - c_draws::numeric / v_terms.trait_one_in) > 5 * sqrt(c_draws::numeric / v_terms.trait_one_in) then
      raise exception 'VERIFY(a): % of % caches offered a Trait piece, one in % expected', v_t, c_draws, v_terms.trait_one_in; end if;
    if public.hr_cache_draw(v_u, 0, 'bones') is not null then raise exception 'VERIFY(a): bones drew a cache'; end if;
    -- (b)
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_cache_quote(0);
    if coalesce(v->>'ok', 'false') <> 'true' or (v->'caches'->v_c->>'fee')::bigint is distinct from v_fee or v->>'offer' is not null then raise exception 'VERIFY(b): the quote answered %', v; end if;
    if public.hr_cache_open(0, v_c, v_fee - 1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(b): another fee was taken'; end if;
    if public.hr_cache_open(0, 'bones', v_fee, gen_random_uuid())->>'error' is distinct from 'unknown_cache' then raise exception 'VERIFY(b): bones were opened'; end if;
    v := public.hr_cache_open(0, v_c, v_fee, v_k);
    if coalesce(v->>'ok', 'false') <> 'true' or jsonb_array_length(v->'cache'->'offer'->'offers') <> v_terms.offers then raise exception 'VERIFY(b): the press answered %', v->>'error'; end if;
    v_id := (v->'cache'->'offer'->>'id')::uuid;
    if public.hr_purse_of(v_u) <> 10000000 - v_fee or (select i.qty from public.player_inventory i where i.user_id = v_u and i.slot = 0 and i.item_id = v_c) <> 59 then
      raise exception 'VERIFY(b): the fee or the cache left otherwise'; end if;
    v := public.hr_cache_open(0, v_c, v_fee, v_k);
    if v->>'replayed' is distinct from 'true' or (v->'cache'->'offer'->>'id')::uuid is distinct from v_id or public.hr_purse_of(v_u) <> 10000000 - v_fee then
      raise exception 'VERIFY(b): a replayed key moved something'; end if;
    if public.hr_cache_open(0, v_c, v_fee, gen_random_uuid())->>'error' is distinct from 'offer_open' then raise exception 'VERIFY(b): a second cache opened over a standing offer'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_cache_pick(0, v_id, 0, gen_random_uuid())->>'error' is distinct from 'no_offer' then raise exception 'VERIFY(b): another account''s offer was picked'; end if;
    update public.account_wallet set gold = v_fee - 1 where user_id = v_o;
    v := public.hr_cache_open(0, v_c, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'insufficient_gold' or v ? 'cache' or exists (select 1 from public.cache_offers where user_id = v_o)
       or (select i.qty from public.player_inventory i where i.user_id = v_o and i.slot = 0 and i.item_id = v_c) <> 2
       or coalesce((select d.opened from public.cache_days d where d.user_id = v_o), 0) <> 0 then raise exception 'VERIFY(b): an empty purse opened a cache: %', v; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_cache_pick(0, v_id, v_terms.offers, gen_random_uuid())->>'error' is distinct from 'not_offered' then raise exception 'VERIFY(c): a place past the offers was picked'; end if;
    select jsonb_build_object('kind', 'trait', 'trait', t.trait_id, 'rank', 1, 'slot', t.slot, 'base', t.base) into v_trait from public.hr_cache_traits t where t.cache = v_c order by t.trait_id, t.base limit 1;
    for v_one in select * from (select jsonb_build_object('kind', r.kind, 'item', r.item_id, 'qty', r.qty) from (select distinct on (kind) * from public.hr_cache_rows where cache = v_c order by kind, item_id) r
                                union all select jsonb_build_object('kind', 'coin', 'qty', v_coin) union all select v_trait) q(o) loop
      delete from public.cache_offers where user_id = v_u;
      v_id := gen_random_uuid(); v_k := gen_random_uuid();
      insert into public.cache_offers (user_id, slot, id, item_id, offers) values (v_u, 0, v_id, v_c, jsonb_build_array(v_one));
      v_g := public.hr_purse_of(v_u);
      select coalesce(sum(i.qty), 0) into v_n from public.player_inventory i where i.user_id = v_u and i.slot = 0 and i.item_id = v_one->>'item';
      v := public.hr_cache_pick(0, v_id, 0, v_k);
      if coalesce(v->>'ok', 'false') <> 'true' or v->'took' is distinct from v_one or v->'cache'->>'offer' is not null then raise exception 'VERIFY(c): picking % answered %', v_one, v->>'error'; end if;
      if public.hr_cache_pick(0, v_id, 0, v_k)->>'replayed' is distinct from 'true' or public.hr_cache_pick(0, v_id, 0, gen_random_uuid())->>'error' is distinct from 'no_offer' then
        raise exception 'VERIFY(c): a closed offer was picked again'; end if;
      if public.hr_purse_of(v_u) - v_g <> (case when v_one->>'kind' = 'coin' then v_coin else 0 end) then raise exception 'VERIFY(c): picking % moved the purse otherwise', v_one; end if;
      if v_one ? 'item' and (select sum(i.qty) from public.player_inventory i where i.user_id = v_u and i.slot = 0 and i.item_id = v_one->>'item') <> v_n + (v_one->>'qty')::int then
        raise exception 'VERIFY(c): picking % landed otherwise', v_one; end if;
      if (select count(*) from public.trait_pieces p where p.user_id = v_u) <> (case when v_one->>'kind' = 'trait' then 1 else 0 end) then raise exception 'VERIFY(c): % left the wrong pieces', v_one; end if;
    end loop;
    select * into v_row from public.trait_pieces p where p.user_id = v_u;
    if v_row.base <> v_trait->>'base' or v_row.traits <> jsonb_build_array(jsonb_build_object('id', v_trait->>'trait', 'rank', 1)) or v_row.rarity <> 'rare' or v_row.escrow is not null then
      raise exception 'VERIFY(c): the Trait piece was written otherwise: %', to_jsonb(v_row); end if;
    -- (d)
    if public.hr_cache_open_many(0, v_c, v_fee, gen_random_uuid())->>'error' is distinct from 'no_plan' then raise exception 'VERIFY(d): a stack with no plan was opened'; end if;
    if public.hr_loot_rule_set(0, 'bones', 'open_gear', gen_random_uuid())->>'error' is distinct from 'not_a_cache' then raise exception 'VERIFY(d): bones took an open plan'; end if;
    if coalesce(public.hr_loot_rule_set(0, v_c, 'open_coin', gen_random_uuid())->>'ok', 'false') <> 'true' then raise exception 'VERIFY(d): a cache refused its open plan'; end if;
    v_g := public.hr_purse_of(v_u); v_k := gen_random_uuid();
    select i.qty into v_n from public.player_inventory i where i.user_id = v_u and i.slot = 0 and i.item_id = v_c;
    v := public.hr_cache_open_many(0, v_c, v_fee, v_k);
    if coalesce(v->>'ok', 'false') <> 'true' or (v->'opened'->>'n')::int <> least(v_n, v_terms.press_max) or (v->'opened'->>'left')::int <> v_n - (v->'opened'->>'n')::int
       or public.hr_purse_of(v_u) <> v_g + (v->'opened'->>'coin')::bigint - (v->'opened'->>'n')::int * v_fee then raise exception 'VERIFY(d): the stack answered % (%)', v->'opened', v->>'error'; end if;
    v_g := public.hr_purse_of(v_u);
    if public.hr_cache_open_many(0, v_c, v_fee, v_k)->>'replayed' is distinct from 'true' or public.hr_purse_of(v_u) <> v_g then raise exception 'VERIFY(d): a replayed stack opened again'; end if;
    update public.cache_days set opened = v_terms.day_max - 1 where user_id = v_u;
    if (public.hr_cache_open_many(0, v_c, v_fee, gen_random_uuid())->'opened'->>'n')::int is distinct from 1
       or public.hr_cache_open_many(0, v_c, v_fee, gen_random_uuid())->>'error' is distinct from 'cache_day_cap'
       or public.hr_cache_open(0, v_c, v_fee, gen_random_uuid())->>'error' is distinct from 'cache_day_cap' then raise exception 'VERIFY(d): the day fuse let one past'; end if;
    -- (e)
    update public.hr_flags set enabled = false where key = 'ground_caches';
    if public.hr_cache_quote(0)->>'error' is distinct from 'not_open' or public.hr_cache_open(0, v_c, v_fee, gen_random_uuid())->>'error' is distinct from 'not_open'
       or public.hr_cache_pick(0, v_id, 0, gen_random_uuid())->>'error' is distinct from 'not_open' or public.hr_cache_open_many(0, v_c, v_fee, gen_random_uuid())->>'error' is distinct from 'not_open' then
      raise exception 'VERIFY(e): a dark verb answered'; end if;
    raise exception using errcode = 'HRT62', message = 'ground-caches §7 complete - rolling back';
  exception when sqlstate 'HRT62' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from unnest(array['anon', 'service_role']) g(r), unnest(array['public.hr_cache_quote(integer)', 'public.hr_cache_open(integer,text,bigint,uuid)',
       'public.hr_cache_pick(integer,uuid,integer,uuid)', 'public.hr_cache_open_many(integer,text,bigint,uuid)']) f(s) where has_function_privilege(g.r, f.s, 'execute'))
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(array['public.hr_cache_draw(uuid,integer,text)', 'public.hr_cache_upgrade_for(uuid,integer,text,text[])', 'public.hr_cache_piece(uuid,integer,text,jsonb,uuid,integer)',
       'public.hr_cache_quote_of(uuid,integer)', 'public.hr_cache_day_left(uuid)', 'public.hr_cache_enter(text,uuid,integer,uuid,text)', 'public.hr_cache_replayed(text,uuid,integer,uuid,text)']) f(s) where has_function_privilege(g.r, f.s, 'execute'))
     or has_table_privilege('authenticated', 'public.cache_offers', 'select') or has_table_privilege('authenticated', 'public.cache_days', 'select') then
    raise exception 'VERIFY(e): a verb, a helper or a table is reachable by the wrong role'; end if;
  if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_cache_quote', 'hr_cache_open', 'hr_cache_pick', 'hr_cache_open_many')) <> 4 then
    raise exception 'VERIFY(e): the client surface does not name the four verbs'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id in (v_u, v_o)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o))
     or exists (select 1 from public.player_ledger where user_id in (v_u, v_o)) or exists (select 1 from public.cache_offers where user_id in (v_u, v_o))
     or exists (select 1 from public.cache_days where user_id in (v_u, v_o)) then raise exception 'VERIFY(e): §7 LEAKED a probe row'; end if;
  if (select f.enabled from public.hr_flags f where f.key = 'ground_caches') is distinct from v_on then raise exception 'VERIFY(e): the switch moved'; end if;
  raise notice 'ground-caches: the cache and the fee leave once, the server draws and pays one offer, the plan opens a stack, refusals move nothing; all green';
end $$;
