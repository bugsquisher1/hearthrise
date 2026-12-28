-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3440-salvage.sql — SALVAGE: ONE PRESS FOR SPARE RARES, AND A SECOND TRAIT ON THE ONE KEPT
--   (claude/project-thread-eumrgx, 2026-12-28; Tyler, 2026-12-28: "Build Salvage"; it takes the place of Sell and Break Down on a Rare).
--
-- STATUS: supabase/migration-notes/3440-salvage.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3266-sell-many-rares.sql, 2950-rare-lock.sql and 2672-hearth-molds.sql. Ends by making hr_piece_sell_one again from hr_piece_sell (3266 §1).
--   No begin/commit (CLAUDE.md §2). EDGE: none. CLIENT: after this file (the client's Rares carry Salvage and no Sell).
-- MONEY SURFACE (13-security-list.md S-460): gold in and parts in for Rares out, at the store's price and Break Down's parts; gold out for a Trait.
--
-- ── THE RULE ────────────────────────────────────────────────────────────────
-- SALVAGE. A free Rare or Very Rare is destroyed for what the store pays (hr_piece_bid) AND what Break Down gives (hr_piece_break_parts), and counts toward a
--   raise: hr_salvage_rules' `rare` for a Rare, `very_rare` for a Very Rare. It stands under the store's own day count, which counts it as a sale.
--   The parts go to the account's Storage, so a hero out hunting salvages too; with Storage full they go in the bag of a hero in town.
-- ADD TRAIT. `need` of that count and hr_forge_fee's price (two rerolls, by the item's own Level and Trait, never the hero's) put a second Trait on ONE
--   Rare: two are drawn, one is chosen (hr_forge_pick, 2672, unchanged), and the Rare is a Very Rare. Never on a Very Rare: that is the Hearth Mold's.
-- NO WAY BACK. A salvaged Rare can't be bought back (its journal row is not `piece_sell:`), or one Rare would count for ever.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- Both: authenticated, bucket `hunt` once a press, one idempotency key, answered with the envelope (rule 11), refusals noted and nothing written.
-- hr_piece_salvage(p_slot, p_pieces uuid[], p_gold bigint[], p_idem)   ALL OR NONE, 1 to 100. Refusals in order: not_signed_in · pieces_dark · not_open ·
--     bad_slot · bad_idem · bad_pieces {max} · bad_quote · rate_limited · intent_mismatch · no_character · unknown_piece · then for the first Rare refused, with
--     `piece`: piece_sealed · hr_carry_piece_refusal's (signature, piece_worn, item_locked, piece_stored, piece_escrowed, no_trait) · not_salvaged ·
--     bad_trait · quote_changed {gold} · then sell_day_cap {sold, max} · bag_and_storage_full · hr_apply's own.
-- hr_salvage_raise(p_slot, p_piece, p_fee, p_idem)   THE PAID PRESS, a hero in town: hr_mold_gate's refusals · bad_quote · unknown_piece · piece_sealed ·
--     hr_carry_piece_refusal's · not_salvaged · fixed_trait · salvage_short {have, need} · quote_changed {fee} · no_other_trait · hr_apply's own.
--     The item is then held (escrow 'forge') with its two Traits, so a closed browser changes nothing.
-- THE SECTION `pieces` gains `salvage` { have, need, rare, very_rare } while the switch is on, and a Rare its `forge_fee` (none for a base that always carries its Trait).
--
-- LOCK ORDER: the hero, the account's sale key, its Storage key, the pieces in id order, the count, the purse (hr_apply) last.
-- EXPLOIT SURFACE: the client names Rares, the prices it was shown and one of its own Rares to raise. Prices, parts, counts, fee and Traits are the
--   server's. A Rare counts once: its row is deleted in the transaction that counts it, and no verb brings it back. The two Traits are drawn once a payment.
-- COST: off the settle path. A press is one key, one envelope. REVERSIBLE: the switch `piece_salvage` off; a waiting offer still comes out.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_piece_sell(integer,uuid,bigint,uuid)
-- splices: public.hr_piece_sell_many(integer,uuid[],bigint[],uuid)
-- splices: public.hr_trait_pieces_view(uuid,integer)
-- splices: public.hr_mold_facts(public.trait_pieces)

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if to_regprocedure('public.hr_piece_sell_one(uuid,integer,uuid,bigint,uuid)') is null or to_regprocedure('public.hr_piece_break_parts(public.trait_pieces)') is null
     or to_regprocedure('public.hr_forge_fee(text,integer,jsonb)') is null or to_regprocedure('public.hr_storage_land(uuid,integer,jsonb,text,text,jsonb)') is null
     or to_regprocedure('public.hr_piece_lock_refusal(public.trait_pieces)') is null then
    raise exception 'PRECONDITION: 3266, 2950, 2672, 2342 and 1408 first'; end if;
end $mig$;

insert into public.hr_flags (key, enabled, note) values
  ('piece_salvage', true, '3440-salvage.sql: Rares are salvaged for gold, parts and a count toward a second Trait. Off: neither press answers; a Trait already paid for can still be chosen.')
on conflict (key) do nothing;

-- ── §1 THE LEVERS AND THE COUNT ──
create table if not exists public.hr_salvage_rules (
  id        boolean primary key default true check (id),
  need      int not null check (need between 1 and 1000),
  rare      int not null check (rare >= 1),
  very_rare int not null check (very_rare >= rare)
);
comment on table public.hr_salvage_rules is '3440-salvage.sql: how much salvage a second Trait takes, and what a Rare and a Very Rare count for. Server only.';
insert into public.hr_salvage_rules (id, need, rare, very_rare) values (true, 20, 1, 5) on conflict (id) do nothing;
create table if not exists public.salvage_counts (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  have       bigint not null default 0 check (have >= 0),
  updated_at timestamptz not null default now()
);
comment on table public.salvage_counts is '3440-salvage.sql: what each account''s salvaged Rares count for, less what its second Traits took. Server only.';
alter table public.hr_salvage_rules enable row level security;
alter table public.salvage_counts enable row level security;
revoke all on table public.hr_salvage_rules, public.salvage_counts from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('salvage_counts', 'user_id', 'fk', 'own', '{}', '{}', 'What their salvaged Rares count for. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- a second Trait bought with salvage names no mold
alter table public.hearth_forgings alter column mold_id drop not null;

-- ── §2 THE DAY'S COUNT, one reader for the store's sales and the salvage ──
create or replace function public.hr_piece_sales_today(p_user uuid)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- SALVAGE (3440-salvage.sql): the Rares this account has had the store's gold for since the UTC day began, sold or salvaged, from the append-only ledger
  return (select coalesce(sum(case when l.intent like 'piece_salvage:%' then (l.meta->>'count')::int else 1 end), 0)::int from public.player_ledger l
           where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop'
             and (l.intent like 'piece_sell:%' or l.intent like 'piece_salvage:%'));
end $fn$;

-- ── §3 SALVAGE ──
create or replace function public.hr_piece_salvage(p_slot int, p_pieces uuid[], p_gold bigint[], p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'piece_salvage'; c_max constant int := 100;
  v_uid uuid := auth.uid(); v_key text; v_r jsonb; v_u public.hr_salvage_rules%rowtype; v_ver bigint; v_cap int; v_n int; v_max int; v_town boolean;
  v_p public.trait_pieces%rowtype; v_q record; v_bid bigint; v_one jsonb; v_gold bigint := 0; v_count int := 0; v_parts jsonb := '{}'::jsonb; v_list jsonb := '[]'::jsonb;
  v_store boolean; v_used int; v_a jsonb;
begin
  -- SALVAGE (3440-salvage.sql §3): the caller's own free Rares, all or none, for the store's gold, their parts and the count. Contract: that file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('piece_salvage') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_pieces is null or array_ndims(p_pieces) is distinct from 1 or cardinality(p_pieces) > c_max or array_position(p_pieces, null) is not null
     or (select count(distinct x) from unnest(p_pieces) x) <> cardinality(p_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_pieces', 'max', c_max)); end if;
  if p_gold is null or array_ndims(p_gold) is distinct from 1 or cardinality(p_gold) <> cardinality(p_pieces) or array_position(p_gold, null) is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- the key holds the whole list, so one key over another list is another press; read before the hero's lock and again under it
  v_key := c_verb || ':' || md5(p_pieces::text || ':' || p_gold::text);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_key);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true)); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_key);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true)); end if;
  select version, bank_cap into v_ver, v_cap from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  perform 1 from public.trait_pieces where user_id = v_uid and id = any (p_pieces) order by id for update;
  get diagnostics v_n = row_count;
  if v_n <> cardinality(p_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  select * into v_u from public.hr_salvage_rules where id;
  -- EACH RARE judged and priced by the server
  for v_q in select q.piece, q.gold from unnest(p_pieces, p_gold) q(piece, gold) order by q.piece loop
    select * into v_p from public.trait_pieces where id = v_q.piece and user_id = v_uid;
    v_r := case when v_p.unopened then jsonb_build_object('ok', false, 'error', 'piece_sealed') else public.hr_carry_piece_refusal(v_p) end;
    if v_r is null and v_p.rarity not in ('rare', 'very_rare') then v_r := jsonb_build_object('ok', false, 'error', 'not_salvaged'); end if;
    if v_r is null then
      v_one := public.hr_piece_break_parts(v_p); v_bid := public.hr_piece_bid(v_p);
      v_r := case when v_one is null or v_bid is null or v_bid < 1 then jsonb_build_object('ok', false, 'error', 'bad_trait')
                  when v_bid <> v_q.gold then jsonb_build_object('ok', false, 'error', 'quote_changed', 'gold', v_bid) end;
    end if;
    if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('piece', v_p.id)); end if;
    v_gold := v_gold + v_bid;
    v_count := v_count + case v_p.rarity when 'very_rare' then v_u.very_rare else v_u.rare end;
    v_parts := v_parts || (select jsonb_object_agg(e.key, coalesce((v_parts->>e.key)::bigint, 0) + e.value::bigint) from jsonb_each_text(v_one) e);
    v_list := v_list || jsonb_build_array(jsonb_build_object('piece', v_p.id, 'base', v_p.base, 'il', v_p.item_level, 'rarity', v_p.rarity, 'traits', v_p.traits,
                'ground', v_p.hunt_id, 'depth', v_p.depth, 'gold', v_bid, 'parts', v_one));
  end loop;
  select r.sell_day into v_max from public.hr_piece_value_rules r where r.id;
  v_n := public.hr_piece_sales_today(v_uid);
  if v_max is null or v_n + cardinality(p_pieces) > v_max then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'sell_day_cap', 'sold', v_n, 'max', v_max)); end if;
  -- WHERE THE PARTS GO: Storage, whole, by hr_room_split's own count of its room; else the bag of a hero in town, whole, if it has the room
  v_used := public.hr_storage_room_used(v_uid);
  v_store := v_used + (select count(*) from jsonb_object_keys(v_parts) k(item)
                        where not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = k.item)
                          and not exists (select 1 from public.market_listings l where l.user_id = v_uid and l.item_id = k.item))
             <= greatest(v_used, public.hr_storage_room_cap(v_uid));
  v_town := not exists (select 1 from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot and s.ended_at is null and public.hr_hunt_away(s.hunt_id));
  if not v_store and (not v_town or (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot)
       + (select count(*) from jsonb_object_keys(v_parts) k(item)
           where not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = k.item)) > coalesce(v_cap, 0)) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full')); end if;
  begin
    delete from public.trait_pieces where user_id = v_uid and id = any (p_pieces);
    insert into public.salvage_counts as c (user_id, have) values (v_uid, v_count)
      on conflict (user_id) do update set have = c.have + excluded.have, updated_at = now() where c.user_id = v_uid;
    if v_store then
      v_a := public.hr_storage_land(v_uid, p_slot, v_parts, 'shop', v_key, jsonb_build_object('reason', c_verb));
      if v_a is not null then raise exception using errcode = 'HRS40', message = 'piece_salvage: Storage refused'; end if;
    end if;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('gold', v_gold,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
               'meta', jsonb_build_object('reason', c_verb, 'count', cardinality(p_pieces), 'salvage', v_count, 'pieces', v_list, 'parts', v_parts,
                                          'to', case when v_store then 'storage' else 'bag' end)))
             || case when v_store then '{}'::jsonb else jsonb_build_object('items', v_parts) end);
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRS40', message = 'piece_salvage: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRS41', message = 'piece_salvage: replayed'; end if;
  exception
    when sqlstate 'HRS40' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRS41' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a || jsonb_build_object('salvaged', jsonb_build_object('gold', v_gold, 'parts', v_parts, 'count', v_count, 'to', case when v_store then 'storage' else 'bag' end));
end $fn$;

-- ── §4 THE SECOND TRAIT ──
create or replace function public.hr_salvage_raise(p_slot int, p_piece uuid, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'salvage_raise';
  v_uid uuid := auth.uid(); v_verb text := 'salvage_raise:' || p_piece; v_r jsonb; v_ver bigint; v_p public.trait_pieces%rowtype;
  v_need int; v_have bigint; v_fee bigint; v_rank int; v_offer text[]; v_a jsonb;
begin
  -- SALVAGE (3440-salvage.sql §4): THE PAID PRESS: the count and the fee for two Traits to choose from on one Rare. hr_forge_pick (2672) puts one on it.
  if v_uid is not null and not public.hr_flag_on('piece_salvage') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_mold_gate(c_verb, v_verb, p_slot, p_idem, true);
  if v_r is not null then return v_r; end if;
  if p_fee is null or p_fee < 1 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.unopened then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_sealed')); end if;
  v_r := public.hr_carry_piece_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if v_p.rarity <> 'rare' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_salvaged')); end if;
  if exists (select 1 from public.hr_piece_fixed f where f.item_id = v_p.base) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'fixed_trait')); end if;
  select r.need into v_need from public.hr_salvage_rules r where r.id;
  select c.have into v_have from public.salvage_counts c where c.user_id = v_uid for update;
  if v_need is null or coalesce(v_have, 0) < v_need then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'salvage_short', 'have', coalesce(v_have, 0), 'need', v_need)); end if;
  -- THE PRICE IS THE SERVER'S; FAIL CLOSED on one it cannot state
  v_fee := public.hr_forge_fee(v_p.rarity, v_p.item_level, v_p.traits);
  if v_fee is null or v_fee < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee <> p_fee then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee)); end if;
  select array_agg(d.t) into v_offer from (select x.t from unnest(public.hr_forge_pool(v_p)) x(t) order by gen_random_uuid() limit (select r.offers from public.hr_mold_rules r where r.id)) d;
  if v_offer is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_other_trait')); end if;
  v_rank := (select max((t.value->>'rank')::int) from jsonb_array_elements(v_p.traits) t);
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  begin
    update public.salvage_counts set have = have - v_need, updated_at = now() where user_id = v_uid;
    insert into public.hearth_forgings as f (piece_id, user_id, slot, mold_id, from_rarity, rank, offer, fee, at)
      values (v_p.id, v_uid, p_slot, null, v_p.rarity, v_rank, v_offer, v_fee, now())
      on conflict (piece_id) do update set user_id = excluded.user_id, slot = excluded.slot, mold_id = null, from_rarity = excluded.from_rarity,
        rank = excluded.rank, offer = excluded.offer, fee = excluded.fee, at = excluded.at;
    update public.trait_pieces set escrow = 'forge' where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('gold', -v_fee, 'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
             'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'base', v_p.base, 'il', v_p.item_level, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                        'salvage', -v_need, 'offer', to_jsonb(v_offer), 'rank', v_rank, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRS40', message = 'salvage_raise: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRS41', message = 'salvage_raise: replayed'; end if;
  exception
    when sqlstate 'HRS40' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRS41' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the count and the fee spent, the Rare holding its two Traits
end $fn$;

-- ── §5 THE SPLICES, each old line found exactly once, a block a body ──
do $mig$
declare v_def text := replace(pg_get_functiondef('public.hr_piece_sell(integer,uuid,bigint,uuid)'::regprocedure), chr(13), ''); v_e jsonb; v_n int;
begin
  if position('SALVAGE (3440-salvage.sql)' in v_def) > 0 then return; end if;
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
jsonb_build_array($o$  select count(*)::int into v_n from public.player_ledger l
   where l.user_id = v_uid and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%';$o$,
$n$  v_n := public.hr_piece_sales_today(v_uid);   -- SALVAGE (3440-salvage.sql)$n$))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_piece_sell holds the line % times: %', v_n, left(v_e->>0, 120); end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;
do $mig$
declare v_def text := replace(pg_get_functiondef('public.hr_piece_sell_many(integer,uuid[],bigint[],uuid)'::regprocedure), chr(13), ''); v_e jsonb; v_n int;
begin
  if position('SALVAGE (3440-salvage.sql)' in v_def) > 0 then return; end if;
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
jsonb_build_array($o$  select count(*)::int into v_n from public.player_ledger l
   where l.user_id = v_uid and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%';$o$,
$n$  v_n := public.hr_piece_sales_today(v_uid);   -- SALVAGE (3440-salvage.sql)$n$))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_piece_sell_many holds the line % times: %', v_n, left(v_e->>0, 120); end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;
do $mig$
declare v_def text := replace(pg_get_functiondef('public.hr_trait_pieces_view(uuid,integer)'::regprocedure), chr(13), ''); v_e jsonb; v_n int;
begin
  if position('SALVAGE (3440-salvage.sql)' in v_def) > 0 then return; end if;
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
jsonb_build_array($o$      - (select count(*) from public.player_ledger l
          where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%')::int);$o$,
$n$      - public.hr_piece_sales_today(p_user));   -- SALVAGE (3440-salvage.sql)$n$),
jsonb_build_array($o$    || case when public.hr_flag_on('hearth_molds') then jsonb_build_object('molds', true) else '{}'::jsonb end;$o$,
$n$    || case when public.hr_flag_on('hearth_molds') then jsonb_build_object('molds', true) else '{}'::jsonb end
    || case when public.hr_flag_on('piece_salvage') then (select jsonb_build_object('salvage', jsonb_build_object('need', r.need, 'rare', r.rare, 'very_rare', r.very_rare,
         'have', coalesce((select c.have from public.salvage_counts c where c.user_id = p_user), 0))) from public.hr_salvage_rules r where r.id) else '{}'::jsonb end;$n$))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_trait_pieces_view holds the line % times: %', v_n, left(v_e->>0, 120); end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;
do $mig$
declare v_def text := replace(pg_get_functiondef('public.hr_mold_facts(public.trait_pieces)'::regprocedure), chr(13), ''); v_e jsonb; v_n int;
begin
  if position('SALVAGE (3440-salvage.sql)' in v_def) > 0 then return; end if;
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
jsonb_build_array($o$  if p_piece.rarity not in ('rare', 'very_rare') or not public.hr_flag_on('hearth_molds') then return '{}'::jsonb; end if;$o$,
$n$  -- SALVAGE (3440-salvage.sql): a Rare's second Trait has the same price
  if p_piece.rarity not in ('rare', 'very_rare') or not (public.hr_flag_on('hearth_molds') or (p_piece.rarity = 'rare' and public.hr_flag_on('piece_salvage')))
     or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_piece.base) then return '{}'::jsonb; end if;$n$))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_mold_facts holds the line % times: %', v_n, left(v_e->>0, 120); end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;

-- 3266 §1 again: hr_piece_sell_one is hr_piece_sell's own body
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_piece_sell(integer,uuid,bigint,uuid)'::regprocedure), chr(13), '');
  v_e jsonb; v_n int;
begin
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
      jsonb_build_array('public.hr_piece_sell(p_slot integer, ', 'public.hr_piece_sell_one(p_uid uuid, p_slot integer, '),
      jsonb_build_array(E'\n SECURITY DEFINER\n', E'\n'),
      jsonb_build_array('v_uid uuid := auth.uid();', 'v_uid uuid := p_uid;'),
      jsonb_build_array(E'  if not public.hr_rpc_gate(''hunt'') then return jsonb_build_object(''ok'', false, ''error'', ''rate_limited''); end if;\n', ''))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_piece_sell holds the line % times: %', v_n, v_e->>0; end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;

-- ── §6 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_piece_sales_today(uuid)', 'public.hr_piece_sell_one(uuid,integer,uuid,bigint,uuid)', 'public.hr_piece_salvage(integer,uuid[],bigint[],uuid)',
                               'public.hr_salvage_raise(integer,uuid,bigint,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_piece_salvage(int, uuid[], bigint[], uuid), public.hr_salvage_raise(int, uuid, bigint, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_piece_salvage', 'hr_salvage_raise');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_salvage', 'p_slot integer, p_pieces uuid[], p_gold bigint[], p_idem uuid', 'authenticated',
   '3440-salvage.sql: MONEY, ITEMS - destroys the caller''s own free Rares, all or none, for the store''s gold, Break Down''s parts and a count; under the store''s day count'),
  ('hr_salvage_raise', 'p_slot integer, p_piece uuid, p_fee bigint, p_idem uuid', 'authenticated',
   '3440-salvage.sql: MONEY - burns the server''s fee and the count, holds the caller''s own Rare and draws two Traits once; refuses quote_changed');

-- ── §7 THE SELF-CHECK (CLAUDE.md §4), on a throwaway account, rolled back ──
--   (a) two salvaged: gone, the store's gold, the parts in Storage, the count, one journal row that the day's count reads as two, no buyback line; again: nothing
--   (b) a locked one, a wrong price, the switch off, past the day: each refuses and nothing moves
--   (c) short of the count refused; then paid once, held with two Traits, and a Very Rare once one is chosen
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000003440001';
  v jsonb; v_ids uuid[] := '{}'; v_g bigint[]; v_x uuid; v_t text; v_hunt text; v_base text; v_p0 bigint; v_key uuid := gen_random_uuid(); v_fee bigint; v_row public.trait_pieces%rowtype; v_day int; i int;
begin
  begin
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'salvage §7 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'salvage §7: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_salvage');
    select t.trait_id, t.source into v_t, v_hunt from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    select min(b.item_id) into v_base from public.hr_item_slots b where b.equip_slot = 'body' and not exists (select 1 from public.hr_piece_fixed f where f.item_id = b.item_id);
    for i in 1..4 loop
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values (v_u, 0, v_base, 'body', 60, 'rare', jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1)), v_hunt, 0, 1, gen_random_uuid(), i, 1000) returning id into v_x;
      v_ids := v_ids || v_x;
    end loop;
    select array_agg(public.hr_piece_bid(p)) into v_g from public.trait_pieces p where p.user_id = v_u;
    v_p0 := public.hr_purse_of(v_u); v_day := public.hr_piece_sales_today(v_u);
    -- (b)
    update public.trait_pieces set locked = true where id = v_ids[2];
    if public.hr_piece_salvage(0, v_ids[1:2], v_g[1:2], v_key)->>'error' is distinct from 'item_locked' then raise exception 'salvage §7(b): a locked Rare'; end if;
    update public.trait_pieces set locked = false where id = v_ids[2];
    if public.hr_piece_salvage(0, v_ids[1:2], array[v_g[1], v_g[2] + 1], v_key)->>'error' is distinct from 'quote_changed' then raise exception 'salvage §7(b): a wrong price'; end if;
    update public.hr_flags set enabled = false where key = 'piece_salvage';
    if public.hr_piece_salvage(0, v_ids[1:2], v_g[1:2], v_key)->>'error' is distinct from 'not_open' then raise exception 'salvage §7(b): off, it answered'; end if;
    update public.hr_flags set enabled = true where key = 'piece_salvage';
    if (select count(*) from public.trait_pieces where user_id = v_u) <> 4 or public.hr_purse_of(v_u) <> v_p0 or exists (select 1 from public.salvage_counts where user_id = v_u) then
      raise exception 'salvage §7(b): a refused press moved something'; end if;
    -- (a)
    v := public.hr_piece_salvage(0, v_ids[1:2], v_g[1:2], v_key);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.trait_pieces where user_id = v_u) <> 2 or public.hr_purse_of(v_u) <> v_p0 + v_g[1] + v_g[2]
       or (select have from public.salvage_counts where user_id = v_u) is distinct from 2 or v->'pieces'->'salvage'->>'have' is distinct from '2'
       or (select sum(b.qty) from public.account_bank b where b.user_id = v_u) is distinct from (select sum(x.value::int) from jsonb_each_text(v->'salvaged'->'parts') x)
       or public.hr_piece_sales_today(v_u) <> v_day + 2 or jsonb_array_length(public.hr_store_sales_of(v_u)) <> 0 then
      raise exception 'salvage §7(a): it answered %', left(v::text, 300); end if;
    v := public.hr_piece_salvage(0, v_ids[1:2], v_g[1:2], v_key);
    if v->>'replayed' is distinct from 'true' or (select have from public.salvage_counts where user_id = v_u) <> 2 or public.hr_purse_of(v_u) <> v_p0 + v_g[1] + v_g[2] then
      raise exception 'salvage §7(a): the same press again answered %', left(v::text, 200); end if;
    -- (c)
    select * into v_row from public.trait_pieces where id = v_ids[3];
    v_fee := public.hr_forge_fee(v_row.rarity, v_row.item_level, v_row.traits);
    if public.hr_salvage_raise(0, v_ids[3], v_fee, gen_random_uuid())->>'error' is distinct from 'salvage_short' then raise exception 'salvage §7(c): two Rares bought a Trait'; end if;
    update public.salvage_counts c set have = (select r.need from public.hr_salvage_rules r where r.id) where c.user_id = v_u;
    perform public.hr_purse_move(v_u, v_fee, 0);
    v_p0 := public.hr_purse_of(v_u);
    if public.hr_salvage_raise(0, v_ids[3], v_fee - 1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'salvage §7(c): another price was taken'; end if;
    v := public.hr_salvage_raise(0, v_ids[3], v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or public.hr_purse_of(v_u) <> v_p0 - v_fee or (select have from public.salvage_counts where user_id = v_u) <> 0
       or (select cardinality(f.offer) from public.hearth_forgings f where f.piece_id = v_ids[3]) <> 2 then raise exception 'salvage §7(c): the raise answered %', left(v::text, 300); end if;
    select f.offer[1] into v_t from public.hearth_forgings f where f.piece_id = v_ids[3];
    v := public.hr_forge_pick(0, v_ids[3], v_t, gen_random_uuid());
    select * into v_row from public.trait_pieces where id = v_ids[3];
    if coalesce(v->>'ok', '') <> 'true' or v_row.rarity <> 'very_rare' or v_row.escrow is not null or v_row.traits->1->>'id' is distinct from v_t then
      raise exception 'salvage §7(c): the Rare reads % after %', to_jsonb(v_row), left(v::text, 200); end if;
    raise exception using errcode = 'HR944', message = 'salvage §7 complete - rolling back';
  exception when sqlstate 'HR944' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) or exists (select 1 from public.salvage_counts where user_id = v_u) then raise exception 'salvage §7: a probe row leaked'; end if;
  if exists (select 1 from public.hr_account_unmapped()) then raise exception 'salvage §7: a uuid column no account deletion knows'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'salvage: gold, parts and the count for Rares, a second Trait once; all green';
end $chk$;
