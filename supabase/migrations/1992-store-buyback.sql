-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1992-store-buyback.sql — BUY BACK WHAT THE STORE JUST BOUGHT, AT THE PRICE IT PAID
--   (claude/full-inventory, 2026-12-23; Tyler: "if i accidentally sell it can i buy it back?", "yes as long as it's not much work".)
--
-- STATUS: supabase/migration-notes/1992-store-buyback.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1512-rare-storage.sql (hr_piece_sell's body, pinned in §0) and 1368-trait-reroll.sql. Applied as ONE transaction by the apply tool;
--   never begin/commit here. Ends with its self-check. EDGE: none. CLIENT: src/session/buyback-intents.js (the All Heroes window).
--
-- MONEY SURFACE (pre-EA Security list): gold out, the same units in. Never more than one sale took, never twice, never at another price.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- §1 hr_store_sales_of(user) -> the account's last 10 lines sold to the store in the last hour and not bought back, newest first. The engine's own read.
--      [{ sale, slot, item, qty, gold, at_ms, left_ms, piece: null | { base, slot, rarity, traits, il } }]     sale: the ledger row's id, as text; slot: the seller
--    A sale is a player_ledger row of kind shop that the store's own doors wrote (vendor_sell, vendor_sell_many, piece_sell). Its lines and prices are read
--    from that append-only row, so the client names a sale and an item and never a count or a price.
-- §2 hr_buyback_view() -> { ok, sales }                                                     authenticated, read only, bucket `hunt_read`
-- §3 hr_store_buyback(p_slot, p_sale, p_item, p_idem) -> jsonb                              authenticated, bucket `bank_move`
--      the whole line back into hero p_slot's bag (a Rare back among the account's Rares) for exactly the gold it was sold for, through hr_apply.
--      Refusals, in order, each noted under store_buyback, nothing written: settle_first / party_hunt_running · not_signed_in · bad_slot · bad_idem ·
--        bad_sale · intent_mismatch / intent_in_flight · rate_limited · hunt_open {hunt} · no_character · buyback_gone (older than the hour, past the last ten,
--        bought back already, another account's) · unknown_item (cut from the game since) · hr_apply's own: insufficient_gold, bag_full, daily_budget
--      Answer: hr_apply's envelope || { sales }.
-- §4 hr_piece_sell RESTATED WHOLE (1512): its journal row also keeps the piece's step, instance, kill unit and reroll count. Nothing else moves. §5 hr_life_rare RESTATED
--      (1533): a buyback's own insert counts nothing.
--
-- ── ONCE ────────────────────────────────────────────────────────────────────
-- A buyback is itself a journal row, intent store_buyback:<sale>:<item>, on the same append-only ledger; a line with one is gone. Read and written under
-- the account's key, so two heroes, two tabs or two devices buy a line back once. No new table. A row's `at` is its transaction's START: a buyback that waited
-- on a lock while a sale landed would be the older of the two and leave the window first, so a sale newer than the caller's transaction is not listed, and
-- buybacks are read over two hours, sales over one (security review 2026-12-23).
--
-- ── A RARE COMES BACK AS IT WAS ─────────────────────────────────────────────
-- The same id (a saved setup still finds it), base, item Level, Traits, drop and REROLL COUNT: a sale and a buyback never make the next reroll cheaper.
-- It comes back with no seats: the right to give it to a hunt's friends does not return, so a changed Trait can't be made giveable by selling it (1410).
-- A Signature's lifetime count is not counted twice.
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- Sale and buyback net to zero gold and zero items. The store's day budget (1288), the Rares' day count and gold_in are NOT given back, so a loop only
-- spends them. Units bought back count into the day's qty budget like any other. A hunting hero is refused, so no hunt is resupplied by it.
-- LOCK ORDER: the hero, the account's sale key (hr_piece_sell's own), for a Rare the piece's own new row, then hr_apply (the bag, the purse last). The finder's
--   lifetime row is not touched (§5): it belongs to another hero, whose settle may hold it (security review 2026-12-23).
-- COST: one read of the account's gold rows of two hours (player_ledger_gold_idx), when the window opens and after a sale; the newest 50 sales are opened.
-- REVERSIBLE: 1533's hr_life_rare again; drop hr_store_buyback, hr_buyback_view, hr_store_sales_of and their hr_client_rpc_baseline rows; 1512's hr_piece_sell again.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ──
do $mig$
declare v_src text;
begin
  if to_regprocedure('public.hr_apply(uuid,integer,bigint,uuid,jsonb)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_settle_first_noted(text,uuid,integer)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regclass('public.trait_rerolls') is null or to_regclass('public.trait_piece_seats') is null or to_regclass('public.player_ledger_gold_idx') is null then
    raise exception 'PRECONDITION: hr_apply / hr_hunt_lock / hr_settle_first_noted / hr_intent_replay / hr_rpc_gate / hr_note_rejection / trait_rerolls / trait_piece_seats / player_ledger_gold_idx are absent'; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_piece_sell(integer,uuid,bigint,uuid)'));
  if v_src is null then raise exception 'PIN: hr_piece_sell is missing'; end if;
  if md5(v_src) is distinct from 'db7ea78feade71ca97cb81a24caefb24' and position('STORE-BUYBACK (1992-store-buyback.sql)' in v_src) = 0 then
    raise exception 'PIN: hr_piece_sell is neither the image this file was written over nor its own: md5 % - another file moved it; re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 WHAT THE STORE BOUGHT IN THE LAST HOUR ──
create or replace function public.hr_store_sales_of(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $$
declare
  c_keep constant interval := interval '1 hour';
  c_most constant int := 10;
  c_rows constant int := 50;   -- the newest sales read; each may hold 64 lines
begin
  -- STORE-BUYBACK (1992-store-buyback.sql)
  return coalesce((select jsonb_agg(jsonb_build_object('sale', s.id::text, 'slot', s.slot, 'item', s.item, 'qty', s.qty, 'gold', s.gold,
      'at_ms', (extract(epoch from s.at) * 1000)::bigint, 'left_ms', greatest(0, (extract(epoch from (s.at + c_keep - now())) * 1000)::bigint), 'piece', s.piece)
      order by s.at desc, s.id desc, s.item)
    from (
      with led as materialized (
        select l.id, l.slot, l.at, l.intent, l.gold, l.meta from public.player_ledger l
         where l.user_id = p_user and l.gold <> 0 and l.at > now() - 2 * c_keep and l.kind = 'shop' and l.folded is null),
      -- a sale this transaction began before is not its to buy back: a buyback's own row is then never older than its sale's, and outlives it here
      sold as materialized (
        select l.* from led l where l.gold > 0 and l.at > now() - c_keep and l.at <= now()
           and (l.intent like 'vendor\_sell\_many:%' or l.intent like 'vendor\_sell:%' or l.intent like 'piece\_sell:%')
         order by l.at desc, l.id desc limit c_rows),
      line as (
        select l.id, l.slot, l.at, e.key as item, (e.value ->> 0)::bigint as qty, (e.value ->> 0)::bigint * (e.value ->> 1)::bigint as gold, null::jsonb as piece
          from sold l cross join lateral jsonb_each(l.meta -> 'lines') e
         where l.intent like 'vendor\_sell\_many:%' and jsonb_typeof(l.meta -> 'lines') = 'object'
        union all
        select l.id, l.slot, l.at, l.meta ->> 'item', (l.meta ->> 'qty')::bigint, l.gold, null
          from sold l where l.intent like 'vendor\_sell:%' and l.meta ? 'item' and l.meta ? 'qty'
        union all
        select l.id, l.slot, l.at, l.meta ->> 'base', 1, l.gold, jsonb_build_object('id', l.meta -> 'piece', 'base', l.meta -> 'base', 'slot', l.meta -> 'slot', 'rarity', l.meta -> 'rarity',
                 'traits', l.meta -> 'traits', 'signature', l.meta -> 'signature', 'il', l.meta -> 'il')
          from sold l where l.intent like 'piece\_sell:%' and l.meta ? 'inst')
      select n.* from line n
       where n.qty > 0 and n.gold > 0
         and not exists (select 1 from led b where b.intent = 'store_buyback:' || n.id || ':' || n.item)
       order by n.at desc, n.id desc, n.item limit c_most) s), '[]'::jsonb);
end $$;
revoke all on function public.hr_store_sales_of(uuid) from public, anon, authenticated, service_role;

-- ── §2 THE LIST ──
create or replace function public.hr_buyback_view()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_uid uuid := auth.uid();
begin
  -- STORE-BUYBACK (1992-store-buyback.sql)
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return jsonb_build_object('ok', true, 'sales', public.hr_store_sales_of(v_uid));
end $$;

-- ── §3 THE BUYBACK ──
create or replace function public.hr_store_buyback(p_slot integer, p_sale bigint, p_item text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_verb constant text := 'store_buyback';
  v_uid  uuid := auth.uid();
  v_verb text;
  v_r    jsonb;
  v_hunt public.hunt_sessions%rowtype;
  v_st   public.player_state%rowtype;
  v_line jsonb;
  v_m    jsonb;
  v_a    jsonb;
  v_id   uuid;
  v_why  text;
begin
  -- STORE-BUYBACK (1992-store-buyback.sql). SETTLE-BEFORE-MUTATE (hr_item_give's prelude).
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_sale is null or p_sale < 1 or p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_sale')); end if;
  v_verb := c_verb || ':' || p_sale || ':' || p_item;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'sales', public.hr_store_sales_of(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  v_hunt := public.hr_hunt_lock(v_uid, p_slot);
  if v_hunt.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_hunt.hunt_id, 'slot', p_slot)); end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;

  -- THE ACCOUNT'S SALE KEY (hr_piece_sell's), then the list as it stands under it: a line bought back by another hero is no longer on it
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  select e into v_line from jsonb_array_elements(public.hr_store_sales_of(v_uid)) e where e ->> 'sale' = p_sale::text and e ->> 'item' = p_item;
  if v_line is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'buyback_gone')); end if;
  if not exists (select 1 from public.hr_items i where i.item_id = p_item) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item)); end if;

  begin
    if jsonb_typeof(v_line -> 'piece') = 'object' then
      -- A RARE, from its own sale's row: the piece first (the envelope holds it), then the gold; a refused debit undoes it
      select l.meta into v_m from public.player_ledger l
       where l.user_id = v_uid and l.id = p_sale and l.gold > 0 and l.at > now() - interval '2 hours' and l.intent like 'piece\_sell:%';
      v_id := (v_m ->> 'piece')::uuid;
      perform set_config('hr.buyback', 'on', true);   -- hr_life_rare counts every Signature that lands; this one was counted when it was found (§5)
      insert into public.trait_pieces (id, user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values (v_id, v_uid, (v_m ->> 'found_by')::int, v_m ->> 'base', v_m ->> 'slot', (v_m ->> 'il')::int, v_m ->> 'rarity', v_m -> 'traits', v_m ->> 'signature',
                v_m ->> 'ground', (v_m ->> 'step')::int, (v_m ->> 'depth')::int, (v_m ->> 'inst')::uuid, (v_m ->> 'unit')::int, (v_m ->> 'at_ms')::bigint);
      perform set_config('hr.buyback', 'off', true);
      delete from public.trait_piece_seats where piece_id = v_id;
      if coalesce((v_m ->> 'rerolls')::int, 0) > 0 then
        insert into public.trait_rerolls (piece_id, user_id, times) values (v_id, v_uid, (v_m ->> 'rerolls')::int); end if;
    end if;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_strip_nulls(jsonb_build_object(
             'gold', -(v_line ->> 'gold')::bigint,
             'items', case when v_id is null then jsonb_build_object(p_item, (v_line ->> 'qty')::bigint) end,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', c_verb, 'sale', p_sale, 'item', p_item, 'qty', (v_line ->> 'qty')::bigint, 'piece', v_id)))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRP92', message = 'store_buyback: hr_apply refused'; end if;
  exception when sqlstate 'HRP92' then
    return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
  when unique_violation or foreign_key_violation then
    get stacked diagnostics v_why = constraint_name;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'buyback_gone', 'state', sqlstate, 'constraint', v_why));
  end;
  return v_a || jsonb_build_object('sales', public.hr_store_sales_of(v_uid));   -- hr_apply's envelope (rule 11)
end $$;

-- ── §4 THE RARE'S SALE KEEPS WHAT A BUYBACK NEEDS (1512's body and this file's lines) ──
CREATE OR REPLACE FUNCTION public.hr_piece_sell(p_slot integer, p_piece uuid, p_gold bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype;
  v_bid bigint; v_max int; v_n int; v_a jsonb;
begin
  -- PIECE-VERBS (1072-piece-verbs.sql): the store buys one free piece of the account at the server's price; the row is deleted and
  -- the gold credited in one transaction (hr_apply { gold }), journalled through hero p_slot with the piece as it was.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_gold is null or p_gold < 0 or p_gold > 1000000000000 then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'piece_sell:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_sell', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_sell', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE ACCOUNT'S SALE KEY: the day's count below is exact across the account's heroes (taken after the hero, before the piece)
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.worn_slot is not null then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn',
      'worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot))); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out before it is sold
  if v_p.stored then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_stored')); end if;
  if v_p.escrow is not null then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed')); end if;
  v_bid := public.hr_piece_store_bid(v_p.rarity, v_p.item_level,
             (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(v_p.traits) t));
  if v_bid is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'not_sellable')); end if;
  if v_bid <> p_gold then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'gold', v_bid)); end if;
  -- THE DAY FUSE: the account's piece sales since the UTC day began, from the append-only ledger (its gold index)
  select r.sell_day into v_max from public.hr_piece_value_rules r where r.id;
  select count(*)::int into v_n from public.player_ledger l
   where l.user_id = v_uid and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%';
  if v_max is null or v_n >= v_max then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'sell_day_cap', 'sold', v_n, 'max', v_max)); end if;
  v_n := coalesce((select t.times from public.trait_rerolls t where t.piece_id = v_p.id), 0);   -- the delete below takes the count with it
  -- THE SALE: the row first (so the envelope hr_apply answers no longer holds it), then the gold; a refused credit undoes the delete
  begin
    delete from public.trait_pieces where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', v_bid,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'piece_sell', 'piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot,
                                                                      'rarity', v_p.rarity, 'traits', v_p.traits, 'signature', v_p.signature,
                                                                      'il', v_p.item_level, 'ground', v_p.hunt_id, 'depth', v_p.depth,
                                                                      'found_by', v_p.found_slot, 'at_ms', v_p.at_ms, 'unit_gold', v_bid,
                                                                      -- STORE-BUYBACK (1992-store-buyback.sql): what a buyback needs beside it
                                                                      'step', v_p.step, 'inst', v_p.instance_id, 'unit', v_p.kill_unit, 'rerolls', v_n))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRP72', message = 'piece_sell: hr_apply refused'; end if;
  exception when sqlstate 'HRP72' then
    return public.hr_note_rejection('piece_sell', p_slot, v_a || jsonb_build_object('ok', false));
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the piece gone, the purse paid
end $function$;

-- ── §5 A RARE BOUGHT BACK IS NOT FOUND AGAIN (1533's body and this file's lines) ──
do $mig$
declare v_src text := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_life_rare()'));
begin
  if v_src is null then raise exception 'PIN: hr_life_rare is missing'; end if;
  if md5(v_src) is distinct from '74628abe1458f0de063f6ac218c8a60a' and position('STORE-BUYBACK (1992-store-buyback.sql)' in v_src) = 0 then
    raise exception 'PIN: hr_life_rare is neither the image this file was written over nor its own: md5 % - another file moved it; re-derive', md5(v_src); end if;
end $mig$;
create or replace function public.hr_life_rare()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  -- LIFETIME (1533-lifetime-hunting.sql): a piece found on a kill (its session) or in a boss's chest (always a Signature), by the hero that found it.
  -- STORE-BUYBACK (1992-store-buyback.sql): one bought back was counted when it was found
  if current_setting('hr.buyback', true) = 'on' then return null; end if;
  insert into public.player_progress as pp (user_id, slot, kind, key, period_key, value, state, updated_at)
    values (new.user_id, new.found_slot, 'stat', 'life:rares', '', 1, 'active', now())
    on conflict (user_id, slot, kind, key, period_key) do update set value = pp.value + 1, updated_at = now();
  return null;
end $$;

-- ── §6 THE GRANTS AND THE CLIENT SURFACE ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_buyback_view()', 'public.hr_store_buyback(integer,bigint,text,uuid)'] loop
    execute format('revoke execute on function %s from public, anon, service_role', v_sig);
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
  foreach v_sig in array array['public.hr_buyback_view()', 'public.hr_store_buyback(integer,bigint,text,uuid)', 'public.hr_store_sales_of(uuid)'] loop
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_buyback_view', '', 'authenticated', 'added 1992-store-buyback.sql (claude/full-inventory): the caller''s own store sales of the last hour; read only'),
  ('hr_store_buyback', 'p_slot integer, p_sale bigint, p_item text, p_idem uuid', 'authenticated',
   'added 1992-store-buyback.sql (claude/full-inventory): MONEY (gold out, the same units in) - one line the caller sold to the store in the last hour, back once at the price it was sold for; pre-EA Security list')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §7 SELF-CHECK ──
do $mig$
begin
  if not has_function_privilege('authenticated', 'public.hr_store_buyback(integer,bigint,text,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_buyback_view()', 'execute')
     or has_function_privilege('anon', 'public.hr_store_buyback(integer,bigint,text,uuid)', 'execute') or has_function_privilege('anon', 'public.hr_buyback_view()', 'execute')
     or has_function_privilege('authenticated', 'public.hr_store_sales_of(uuid)', 'execute') then
    raise exception '1992 self-check: the buyback''s grants are not as written'; end if;
  if strpos(pg_get_functiondef('public.hr_store_buyback(integer,bigint,text,uuid)'::regprocedure), 'hr_rpc_gate') = 0 then
    raise exception '1992 self-check: hr_store_buyback names no rate gate'; end if;
  if strpos(pg_get_functiondef('public.hr_piece_sell(integer,uuid,bigint,uuid)'::regprocedure), 'v_p.stored then return') = 0
     or strpos(pg_get_functiondef('public.hr_piece_sell(integer,uuid,bigint,uuid)'::regprocedure), 'STORE-BUYBACK') = 0 then
    raise exception '1992 self-check: hr_piece_sell lost a line'; end if;
end $mig$;
