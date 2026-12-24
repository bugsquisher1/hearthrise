-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1804-market-word-push.sql — A FILLED WANTED REACHES ITS BUYER, AND GOODS BACK FROM AN EXPIRY OR A DECLINED OFFER THEIR SELLER, AT ONCE
--
-- STATUS: supabase/migration-notes/1804-market-word-push.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1803-market-sale-push.sql (the same event, for sales) and 1550 (hr_market_mine's body).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-260.
--
-- WHY. A resting Wanted is filled by the seller's press, and its buyer was never told: the goods stood in Storage in silence. Goods an expiry brings back, and
--   the gold of a Wanted that expires, were said at the page's next read of hr_market_mine, up to ten minutes later (1803 made that read rare).
--   A declined offer's goods came home with no word at all: the sender's page was only told to read its offers again (1092).
-- WHAT. One AFTER INSERT trigger on player_ledger, for five of the Market's own rows and no other (its WHEN clause):
--     market_buy:want:…, met by a listing or by Dispatch (meta.via 'list' or 'dispatch')   the Wanted's buyer, who pressed nothing
--     market_expire:…          a listing's goods, or a Rare, back in Storage or in Rares
--     market_declined:…        an offer to one player, sent back to its seller's Storage by that player (hr_offer_decline, 1092)
--     market_want_expire:…     a Wanted's held gold back in the purse
--   An arriving Wanted that takes listings itself is not told: the player pressed it and reads the answer.
--   The message is 1803's: event 'market' on the account's private inbox, { t:'market', row, gold, gold_v }, the row as History says it (hr_market_mine), the
--   purse as it stands after the row with its version. It is journalled first and told second, so nothing is told that History does not hold.
--   hr_market_mine's History gains `via`, the ledger row's own: a page whose socket was down learns from its next read which purchases were a Wanted met.
-- WHAT IT NEVER SAYS: the other player, and a piece's id.
-- A FAILED SEND NEVER FAILS THE SALE OR THE SWEEP: one exception block, as in 1803; what rolls back tells nobody.
-- COST: the WHEN clause on every ledger row (five text prefixes after an equality; player_ledger already runs one such trigger for parties), and for a row it
--   takes: one row in realtime.messages and one read of the wallet by its key. No statement, row write or ledger row on any settle.
-- LOCK: create trigger holds player_ledger against writes until this file commits, its self-check included (0.2 to 0.6 s on a test database): apply at a quiet minute; a second apply finds the trigger and takes no lock.
-- EDGE: none (market_mine's answer is handed on whole). CLIENT: after this file; an older page takes the event for a sale only when the row says so.
-- REVERSIBLE: drop the trigger and the function, and take `via` out of hr_market_mine. No table, column, price or player value is touched.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE MESSAGE ──
create or replace function public.hr_market_word_tell()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_gold bigint; v_ver bigint;
begin
  begin
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return null; end if;
    select w.gold, w.version into v_gold, v_ver from public.account_wallet w where w.user_id = new.user_id;
    perform realtime.send(jsonb_build_object('t', 'market', 'gold', v_gold, 'gold_v', v_ver, 'row', jsonb_strip_nulls(jsonb_build_object(
        'at', new.at, 'hero', new.slot, 'what', case split_part(new.intent, ':', 1) when 'market_buy' then 'bought' when 'market_declined' then 'declined' else 'returned' end,
        'item_id', new.item_id, 'qty', coalesce(new.qty, (new.meta->>'qty')::bigint), 'gold', coalesce(new.gold, 0), 'each', new.meta->'each',
        'deliver', new.meta->'deliver', 'reason', new.meta->'reason', 'wanted', new.meta->'wanted', 'crit', new.meta->'crit',
        'via', new.meta->'via', 'piece', (new.meta->'piece') - 'id'))),
      'market', public.hr_chat_inbox_topic(new.user_id), true);
  exception when others then
    raise warning 'hr_market_word_tell: a Market row was not told to its account (%)', sqlerrm;
  end;
  return null;
end $fn$;

do $grants$
declare v_role text;
begin
  foreach v_role in array array['public', 'anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when v_role <> 'public' and not exists (select 1 from pg_roles where rolname = v_role);
    execute format('revoke all on function public.hr_market_word_tell() from %s', v_role);
  end loop;
end $grants$;

do $trg$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.player_ledger'::regclass and tgname = 'trg_market_word_tell') then
    create trigger trg_market_word_tell after insert on public.player_ledger for each row
      when (new.kind = 'trade' and (new.intent like 'market\_expire:%' or new.intent like 'market\_want\_expire:%' or new.intent like 'market\_declined:%'
            or (new.intent like 'market\_buy:want:%' and new.meta->>'via' in ('list', 'dispatch'))))
      execute function public.hr_market_word_tell();
  end if;
end $trg$;

-- ── §2 HISTORY SAYS HOW A ROW CAME ABOUT: `via`, spliced into 1550's body ──
do $mig$
declare
  c_find constant text := '''refunded'', h.meta->''refunded'')';
  c_repl constant text := '''refunded'', h.meta->''refunded'', ''via'', h.meta->''via'')';   -- MARKET-WORD (1804-market-word-push.sql)
  v_def text := pg_get_functiondef('public.hr_market_mine(uuid,integer)'::regprocedure);
begin
  if position(c_repl in v_def) > 0 then return; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_market_mine(uuid,integer)'::regprocedure) is distinct from 'a625bba6a7df2531216ba623f11e0adf' then
    raise exception '1804 PIN: hr_market_mine is neither 1550''s image nor this file''s - another file moved it; re-derive'; end if;
  if length(v_def) - length(replace(v_def, c_find, '')) <> length(c_find) then raise exception '1804 SPLICE: the anchor is not there once'; end if;
  execute replace(v_def, c_find, c_repl);
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED through the players' own verbs, every probe rolled back ──
-- S sells, B wants. (a) no role may call the function. (b) a resting Wanted met by a listing: one message to B. (c) an arriving Wanted that takes a listing: none
-- to B. (d) S's listing and S's Rare swept, one message each. (e) B's Wanted swept: one, its gold the purse. (g) S's offer declined by B: one to S. Every message is private, on its owner's inbox, its
-- row held in the History hr_market_mine answers, its gold and version the wallet's, and names neither the other account nor a piece. (f) with the transport
-- down (the replay's probe only) the sweep still returns the goods.
do $check$
declare
  v_s constant uuid := '000000c0-0000-4000-a000-000000180401';
  v_b constant uuid := '000000c0-0000-4000-a000-000000180402';
  v_ins constant uuid := '000000c0-0000-4000-a000-000000180410';
  v_rt text := 'absent'; v_role text; v_q uuid; v_who uuid; v_other uuid; v jsonb; v_m record; v_n int; v_x text; v_each bigint; v_piece uuid; v_trait text;
  v_pf bigint; v_step text; v_w record; v_had bigint;
begin
  foreach v_role in array array['public', 'anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when v_role <> 'public' and not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_market_word_tell()', 'EXECUTE') then raise exception 'VERIFY(a): % can call hr_market_word_tell', v_role; end if;
  end loop;
  begin
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
      v_rt := 'probe';
    else
      perform realtime.send(jsonb_build_object('t', 'hr1804-control'), 'hr1804-control', 'hr1804-control:' || v_s, true);
      if (select count(*) from realtime.messages where topic = 'hr1804-control:' || v_s) = 1 then v_rt := 'live'; end if;
    end if;
    if v_rt = 'absent' then raise exception 'VERIFY: realtime.messages does not round-trip from this session'; end if;

    foreach v_q in array array[v_s, v_b] loop
      insert into auth.users (id) values (v_q) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_q, '1804 self-check') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused: %', v; end if;
      perform public.hr_purse_move(v_q, 1000000, 0);
    end loop;
    update public.player_state set level_xp = 100000000 where user_id in (v_s, v_b);   -- the market's Level
    update public.hr_market_config set enabled = true;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select m.item_id, m.floor_each + 5 into v_x, v_each from public.hr_market_items m
     where m.listable and m.floor_each between 2 and 1000 and m.ceiling_each >= m.floor_each + 100
       and not exists (select 1 from public.hr_trade_recipes t where t.face = m.item_id) order by m.item_id limit 1;
    insert into public.account_bank (user_id, item_id, qty) values (v_s, v_x, 20);
    select t.trait_id into v_trait from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    v := jsonb_build_array(jsonb_build_object('id', v_trait, 'rank', 1));
    v_pf := (select b.floor_ask from public.hr_market_piece_band('rare', 60, v) b);
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_s, 0, (select min(b.item_id) from public.hr_item_slots b where b.equip_slot = 'body'), 'body', 60, 'rare', v, null, 'mill_cellar', 0, 3, v_ins, 1,
              floor(extract(epoch from now() - interval '30 minutes') * 1000)::bigint) returning id into v_piece;

    foreach v_step in array array['met', 'arriving', 'back', 'declined', 'rare back', 'gold back', 'down'] loop
      continue when v_step = 'down' and v_rt <> 'probe';   -- the real transport is never replaced
      delete from public.hr_rate_counters where user_id in (v_s, v_b);
      v_who := case when v_step in ('met', 'arriving', 'gold back') then v_b else v_s end;
      v_other := case when v_who = v_b then v_s else v_b end;
      -- what stands before the moment
      if v_step in ('met', 'gold back') then
        perform set_config('request.jwt.claim.sub', v_b::text, true);
        v := public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 3, v_each);
      else
        perform set_config('request.jwt.claim.sub', v_s::text, true);
        if v_step = 'rare back' then v := public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_piece, v_pf);
        elsif v_step = 'declined' then v := public.hr_market_place(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 3, v_each, v_b);   -- hr_offer_send's own body
        else v := public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 3, v_each); end if;
      end if;
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(%): the order before it answered %', v_step, v - 'state'; end if;
      delete from realtime.messages where topic in (public.hr_chat_inbox_topic(v_s), public.hr_chat_inbox_topic(v_b));
      if v_step = 'down' then
        create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as
          'begin raise exception ''hr1804 probe: transport down''; end';
      end if;
      v_had := (select b.qty from public.account_bank b where b.user_id = v_s and b.item_id = v_x);
      -- the moment
      if v_step = 'met' then
        perform set_config('request.jwt.claim.sub', v_s::text, true);
        v := public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 3, v_each);
      elsif v_step = 'arriving' then
        perform set_config('request.jwt.claim.sub', v_b::text, true);
        v := public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 3, v_each);
      elsif v_step = 'declined' then
        perform set_config('request.jwt.claim.sub', v_b::text, true);
        v := public.hr_offer_decline(0, gen_random_uuid(), (select l.id from public.market_listings l where l.user_id = v_s and l.reserved_for = v_b));
      else
        update public.market_listings set expires_at = posted_at where user_id = v_s;
        update public.market_piece_listings set expires_at = posted_at where user_id = v_s;
        update public.market_wanted set expires_at = posted_at where user_id = v_b;
        v := jsonb_build_object('ok', public.hr_market_expire(200, v_who) = 1);
      end if;
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(%): it answered %', v_step, v - 'state'; end if;
      if v_step = 'down' and (select b.qty from public.account_bank b where b.user_id = v_s and b.item_id = v_x) is distinct from v_had + 3 then
        raise exception 'VERIFY(down): the goods did not come back'; end if;
      select count(*) into v_n from realtime.messages where topic in (public.hr_chat_inbox_topic(v_s), public.hr_chat_inbox_topic(v_b)) and event = 'market'
        and payload->'row'->>'what' <> 'sold';   -- a sale is 1803's
      if v_n <> (case when v_step in ('arriving', 'down') then 0 else 1 end) then raise exception 'VERIFY(%): % messages were sent', v_step, v_n; end if;
      continue when v_step in ('arriving', 'down');
      select topic, payload, private into v_m from realtime.messages where topic in (public.hr_chat_inbox_topic(v_s), public.hr_chat_inbox_topic(v_b))
        and event = 'market' and payload->'row'->>'what' <> 'sold';
      select gold, version into v_w from public.account_wallet where user_id = v_who;
      if v_m.topic <> public.hr_chat_inbox_topic(v_who) or v_m.private is distinct from true or v_m.payload->>'t' is distinct from 'market'
         or v_m.payload->'row'->>'what' is distinct from (case v_step when 'met' then 'bought' when 'declined' then 'declined' else 'returned' end)
         or (v_m.payload->>'gold')::bigint is distinct from v_w.gold or (v_m.payload->>'gold_v')::bigint is distinct from v_w.version then
        raise exception 'VERIFY(%): the message reads % (private %, the purse % v%)', v_step, v_m.payload, v_m.private, v_w.gold, v_w.version; end if;
      if v_m.payload::text like '%' || v_other || '%' or v_m.payload::text like '%' || v_who || '%' or v_m.payload::text like '%' || v_piece || '%' then
        raise exception 'VERIFY(%): the message names an account or a piece: %', v_step, v_m.payload; end if;
      perform set_config('request.jwt.claim.sub', v_who::text, true);
      v := public.hr_market_mine(v_who, 0);
      if not exists (select 1 from jsonb_array_elements(v->'history') h where h @> (v_m.payload->'row'))
         or (v_step = 'met' and v_m.payload->'row'->>'via' is distinct from 'list')
         or (v_step = 'rare back') is distinct from (v_m.payload->'row' ? 'piece')
         or (v_step in ('met', 'gold back')) is distinct from (v_m.payload->'row' ? 'wanted') then
        raise exception 'VERIFY(%): History holds no row like %', v_step, v_m.payload->'row'; end if;
    end loop;
    raise exception using errcode = 'HRM69', message = '1804 self-check complete - rolling back';
  exception when sqlstate 'HRM69' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $check$;
