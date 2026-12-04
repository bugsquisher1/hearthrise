-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1130-unlock-shown-price.sql — A HOUSE, A WORKER, A PLOT OR A BAG RUNG IS BOUGHT AT THE PRICE THE PLAYER WAS SHOWN
--   (lane/sec-fix-b, backend-architect, 2026-12-04; pre-EA Security review part B, .claude/coordination/security-review-2026-12-04/part-b.md:
--   B-4 LOW "two gold verbs charge the current price with no shown-price echo").
--
-- STATUS: supabase/migration-notes/1130-unlock-shown-price.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list
--   (a gold spend: docs/design/redesign/13-security-list.md S-63).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2027-01-10-house-from-storage.sql (hr_unlock_buy's live image) and
--   1032-approved-cuts.sql (the detector, link 25, whose c_engine_allow names this file's function), every file on its base. EDGE FIRST is
--   safe: the release's edge calls the six-argument door only for a body carrying `shown`, which only the new client sends, and the client
--   is pushed after every apply; until then an old client's body runs the five-argument verb, unchanged (EDGE-ORDER: after).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- hr_unlock_buy charges the offer row's gold under the hero's lock, and no client can lower it. But it never learned what the player SAW:
-- a House deed, a room rung, a worker, a plot or a bag rung re-priced by a catalogue apply (S-56 raised them: Homestead 26,000, Manor
-- 440,000, Castle 2,500,000) was charged at the new price to a screen still showing the old. Every money verb since L-1 echoes the shown
-- price and refuses `quote_changed` (hr_storage_chest_build, hr_trade_job_start, hr_training_start, hr_farm_tend): this one joins them.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- hr_unlock_buy(p_user uuid, p_slot int, p_version bigint, p_intent_id uuid, p_offer_id text, p_price bigint) -> jsonb   NEW OVERLOAD,
--   SECURITY DEFINER, hr_engine only (the edge's unlock_buy; supabase/functions/hr-accrue/unlock-buy.js BUY_SQL binds it, request.js
--   reads `price`, the client sends the gold its window showed). Under the hero's advisory lock (the five-argument verb's own first lock;
--   advisory locks are re-entrant in one transaction) it reads the offer row FOR SHARE, so no catalogue apply can move that row until this
--   purchase commits, and compares:
--     a key already decided (player_intents has it)  -> the five-argument verb, which answers the decision it stored (a replay is never
--                                                       re-priced: a bought rung answers bought even after a re-price)
--     an offer row whose gold <> p_price (or p_price null) -> {ok false, error 'quote_changed', offer, price: the row's gold}, journalled to
--                                                       hr_rejections; nothing claimed, locked beyond the transaction or moved
--     otherwise                                        -> the five-argument verb, UNCHANGED: every gate, the materials, the purse, the rung
--   An unknown offer, a missing key or slot falls through to the five-argument verb's own refusals (unknown_offer, missing_intent_id, ...).
-- hr_unlock_buy(uuid,int,bigint,uuid,text): UNCHANGED body and grants (owner and hr_engine). It stays the engine's for its own self-checks
--   and guards; the shipping edge calls only the six-argument door (tests/unlock-buy.mjs pins BUY_SQL to it).
-- REFUSAL CODES NEW to unlock_buy: quote_changed (already a word: src/data/refusal-words.js).
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- The comparison and the charge read the same offer row under one FOR SHARE lock held to the commit, so they cannot disagree. A catalogue
-- re-render that already committed is read here (refused with the new price); one that starts after waits for this purchase. The hero's
-- advisory lock is taken first, as the inner verb takes it, so the lock order (hero -> [home] -> depot -> purse) is unchanged; the offer
-- row's share lock is a catalogue lock no player verb writes. A key already decided bypasses the comparison and is answered by the inner
-- verb's stored decision; a refused comparison stores no decision (the key stays free for the press at the new price).
--
-- ── EXPLOIT SURFACE DELTA ──────────────────────────────────────────────────
-- None for an attacker: p_price can only REFUSE (an equal price charges the server's row, a different one charges nothing). No client role
-- reaches either overload (§4). The detector's c_engine_allow gains the six-argument entry (link 25, tools/derive-grant-hygiene.mjs).
--
-- ── COST (100x players) ────────────────────────────────────────────────────
-- One primary-key read of a ~100-row catalogue a purchase (FOR SHARE), one player_intents probe. No row, table, column or index.
--
-- EDGE: unlock-buy.js BUY_SHOWN_SQL (six scalars, still no jsonb), request.js `shown`, index.ts. CLIENT: the House window, the key ring and the
--   bag's Expand send the gold they show (src/session/home-intents.js, src/shell/windows/inventory/key-ring.js, src/shell/windows/storage.js).
-- REVERSIBLE: drop function public.hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint) and point the edge back at the five-argument verb.
-- WIPE: nothing to wipe.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_unlock_buy(uuid,integer,bigint,uuid,text)') is null or to_regclass('public.hr_unlock_offers') is null
     or to_regprocedure('public.hr_record_rejection(uuid,integer,text,text,jsonb,bigint)') is null then
    raise exception 'PRECONDITION: hr_unlock_buy, hr_unlock_offers or hr_record_rejection is missing'; end if;
  if strpos((select prosrc from pg_proc where oid = 'public.hr_assert_grant_hygiene(boolean)'::regprocedure),
            '''hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)''') = 0 then
    raise exception 'PRECONDITION: hr_assert_grant_hygiene''s c_engine_allow lacks hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint): apply 1032-approved-cuts.sql (link 25) first'; end if;
end $mig$;

-- ── §1 THE SHOWN PRICE, UNDER THE LOCK ───────────────────────────────────────
create or replace function public.hr_unlock_buy(p_user uuid, p_slot int, p_version bigint, p_intent_id uuid, p_offer_id text, p_price bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid  uuid := coalesce(p_user, auth.uid());
  v_slot int := coalesce(p_slot, 0);
  v_gold bigint;
begin
  -- SHOWN-PRICE (1130-unlock-shown-price.sql; Security B-4): the gold the player was shown, compared with the offer row's under the hero's
  -- lock and the row's FOR SHARE lock, then the five-argument verb, unchanged. p_price can only refuse.
  if v_uid is null or p_intent_id is null or p_offer_id is null then
    return public.hr_unlock_buy(p_user, p_slot, p_version, p_intent_id, p_offer_id); end if;   -- its own refusals, by its own codes
  -- A KEY ALREADY DECIDED answers its decision (the inner verb's replay), never a fresh price
  if exists (select 1 from public.player_intents i where i.user_id = v_uid and i.intent_id = p_intent_id) then
    return public.hr_unlock_buy(p_user, p_slot, p_version, p_intent_id, p_offer_id); end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || v_slot::text, 0));
  select coalesce(o.gold, 0) into v_gold from public.hr_unlock_offers o where o.offer_id = p_offer_id for share;
  if found and p_price is distinct from v_gold then
    perform public.hr_record_rejection(v_uid, v_slot, 'unlock_buy', 'quote_changed',
      jsonb_build_object('offer', p_offer_id, 'shown', p_price, 'price', v_gold));
    return jsonb_build_object('ok', false, 'error', 'quote_changed', 'offer', p_offer_id, 'price', v_gold);
  end if;
  return public.hr_unlock_buy(p_user, p_slot, p_version, p_intent_id, p_offer_id);
end $fn$;
revoke all on function public.hr_unlock_buy(uuid, integer, bigint, uuid, text, bigint) from public, anon, authenticated, service_role;
grant execute on function public.hr_unlock_buy(uuid, integer, bigint, uuid, text, bigint) to hr_engine;
comment on function public.hr_unlock_buy(uuid, integer, bigint, uuid, text, bigint) is
  '1130-unlock-shown-price.sql: the edge''s unlock_buy door. Refuses quote_changed when the shown gold is not the offer row''s (compared under the hero lock, the row FOR SHARE), else the five-argument verb unchanged.';

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE GRANTS: hr_engine runs the new door, no client role runs either overload; the detector is clean.
-- (b) ★ B-4: a bag rung shown at its price less one is refused quote_changed with the row's price, nothing moves (purse, cap, rung, key);
--     at its price it buys exactly as the five-argument verb does (the purse less the row's gold, the rung up), and the same key pressed
--     again after the row is re-priced answers its stored decision, never quote_changed.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000c5e01130';
  v jsonb; v_off text; v_gold bigint; v_ver bigint; v_key uuid := gen_random_uuid(); v_snap text; v_r text;
begin
  -- (a)
  if not has_function_privilege('hr_engine', 'public.hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)', 'execute') then
    raise exception 'unlock-shown-price §4(a): hr_engine cannot run the new door'; end if;
  foreach v_r in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_r, 'public.hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)', 'execute')
       or has_function_privilege(v_r, 'public.hr_unlock_buy(uuid,integer,bigint,uuid,text)', 'execute') then
      raise exception 'unlock-shown-price §4(a): % reaches hr_unlock_buy', v_r; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  -- (b)
  select o.offer_id, o.gold into v_off, v_gold from public.hr_unlock_offers o
   where o.offer_id like 'bank.%' and o.refusal is null and coalesce(o.gold, 0) > 0 and coalesce(o.items, '{}'::jsonb) = '{}'::jsonb
   order by o.value limit 1;
  if v_off is null then raise exception 'unlock-shown-price §4-harness: no priced bag rung to buy'; end if;
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'unlock-shown-price §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'unlock-shown-price §4-harness: hr_create_character refused: %', v; end if;
    insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
      on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v_snap := (select jsonb_build_array((select gold from public.account_wallet where user_id = c_u),
                 (select bank_cap from public.player_state where user_id = c_u and slot = 0),
                 (select count(*) from public.player_intents where user_id = c_u),
                 (select count(*) from public.player_ledger where user_id = c_u))::text);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_unlock_buy(c_u, 0, v_ver, v_key, v_off, v_gold - 1);
    if v->>'error' is distinct from 'quote_changed' or (v->>'price')::bigint is distinct from v_gold
       or v_snap <> (select jsonb_build_array((select gold from public.account_wallet where user_id = c_u),
                       (select bank_cap from public.player_state where user_id = c_u and slot = 0),
                       (select count(*) from public.player_intents where user_id = c_u),
                       (select count(*) from public.player_ledger where user_id = c_u))::text) then
      raise exception 'unlock-shown-price §4(b): % shown at % (the row says %) answered % or moved something', v_off, v_gold - 1, v_gold, v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_unlock_buy(c_u, 0, v_ver, v_key, v_off, v_gold);
    if coalesce(v->>'ok', '') <> 'true' or (select gold from public.account_wallet where user_id = c_u) <> 100000000 - v_gold then
      raise exception 'unlock-shown-price §4(b): % at its price answered % (purse %)', v_off, v - 'envelope', (select gold from public.account_wallet where user_id = c_u); end if;
    update public.hr_unlock_offers set gold = gold + 1 where offer_id = v_off;   -- a re-price applied after the purchase
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_unlock_buy(c_u, 0, v_ver, v_key, v_off, v_gold);
    if v->>'error' = 'quote_changed' or coalesce(v->>'replayed', 'false') <> 'true'
       or (select gold from public.account_wallet where user_id = c_u) <> 100000000 - v_gold then
      raise exception 'unlock-shown-price §4(b): the same key after a re-price answered %', v - 'envelope'; end if;
    raise exception using errcode = 'HR130', message = 'unlock-shown-price §4 complete - rolling back';
  exception when sqlstate 'HR130' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u) then
    raise exception 'unlock-shown-price §4: a probe row outlived the check'; end if;
  raise notice 'unlock-shown-price: a rung is bought at the price shown, a stale price refused quote_changed; all green';
end $chk$;
