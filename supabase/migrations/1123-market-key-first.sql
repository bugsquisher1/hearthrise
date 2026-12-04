-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1123-market-key-first.sql — A DECIDED LIST OR BUY ANSWERS ITS DECISION BEFORE THE MARKET CAN REFUSE IT
--   (lane/set-reds-1204a, backend-architect, 2026-12-04; next run 47240334179, db-replay-15 market-edge E1).
--
-- STATUS: supabase/migration-notes/1123-market-key-first.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list
--   (13-security-list.md S-55): it moves where a key is read on the two market verbs that move goods and gold.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- 1121-press-key-first.sql had hr-accrue ask hr_press_decided after EVERY refused engine press, so a resend whose answer was lost and
-- that met a gate ahead of its key got its decision. That cost one statement on every refusal, the common fresh one too (a closed
-- market's list: the gate, the RPC and the ask; E1 wants two), and it re-read a fresh refusal the key's own RPC had just journalled and
-- answered it as a replay, its words stripped. The engine now asks only for a press refused before any statement read its key, or
-- rate_limited (supabase/functions/hr-accrue/press-decided.js). That is whole only if the RPC that takes the key answers a decided key
-- before anything of its own can refuse it. hr_apply and hr_unlock_buy do (ahead of their key: their budget, and the offer the edge has
-- already resolved). These two did
-- not: hr_market_place (hr_market_list's and hr_offer_send's one body) read the key after the catalogue, the switch, closed mode, the
-- settle and the 'market' bucket; hr_market_buy after the switch, closed mode, the settle and the bucket. hr_market_cancel reads it after
-- closed mode (refused 403, never a decided key's answer) and the bucket (rate_limited, which the engine asks about): unchanged.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- §1 THE SPLICES (marker PRESS-KEY-FIRST, 1123-market-key-first.sql): each body's own replay pre-check, unchanged, moves ahead of its
--    shape and catalogue checks; nothing else moves. A decided key answers its decision (an ok list's envelope added by hr_market_list as
--    before; an ok buy's by hr_market_buy as before); a key decided for another request is intent_mismatch; a key still out is
--    intent_in_flight. A NEW key meets every check in its old order and gets every answer it got.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- No lock and no order of locks moves. The pre-check stays unlocked and answers only a committed decision; each body's claim under its
-- locks (the second read of the key) stands, so two racing presses still land once.
--
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- No grant moves: hr_market_place stays owner-only, hr_market_list and hr_market_buy hr_engine's. A decided key read again spends no
-- 'market' token now; the engine's gate token (the 'shop' bucket, hr-accrue market.js) is spent before either is called, and
-- hr_offer_send spends its 'market_read' token before hr_market_place, so the envelope of a replayed ok is never a free read. A key reused
-- for another request writes its rejection row before the 'market' bucket, behind the same upstream token. Closed mode is not read ahead
-- of the key: the answer is this account's own past decision, and the engine refuses a closed account at the request (closed-gate.js).
--
-- EDGE: either order. An old engine asks hr_press_decided once more on a refusal (answer unchanged); a new engine over the old bodies
--   answers a decided market press closed or settle_first, as it did until 1121.
-- CLIENT: none.
-- ORDER: 1123 in its name, after 1092-market-reserved.sql (the images §0 pins; its retry pin accepts this file's hr_market_buy) and
--   1121-press-key-first.sql. After apply: live-hash-drift --live --write (two bodies move).
-- COST (100x players): no statement, row or column. A fresh key that passes every gate reads the key once, as before; one refused ahead
--   of the old pre-check now pays that one primary-key read inside its own statement.
-- REVERSIBLE: restate the two bodies from §0's pre-images (1092-market-reserved.sql's own text).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (1092's), or its own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regprocedure('public.hr_press_decided(uuid,integer,uuid,text)') is null then
    raise exception 'PRECONDITION: hr_press_decided is missing: apply 1121-press-key-first.sql first'; end if;
  for v_r in select * from (values
    ('public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', '3ff95442caa4d045e612530e80f11571', 'a082af66c7b02e7827bc12e601ce1458'),
    ('public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)', 'a2bb5066d0aa766cf668f84973a67c4b', '543e98c805a4243078c7f9bc4991d42f')
  ) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE SPLICES (marker PRESS-KEY-FIRST, 1123-market-key-first.sql; one anchor each) ──────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    (1, 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)',
     $a$  -- (3) THE REPLAY PRE-CHECK, unlocked: short-circuits only an already-decided key.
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

$a$, ''),
    (2, 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)',
     $a$  -- (1) SHAPE, CATALOGUE AND PRICE, BEFORE ANY LOCK: facts about the request.
$a$,
     $b$  -- (0b) THE REPLAY PRE-CHECK, unlocked, FIRST (PRESS-KEY-FIRST, 1123-market-key-first.sql): a decided press answers its decision
  --      before the catalogue, the switch, the settle and the bucket can refuse its resend. Only an already-decided key short-circuits.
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

  -- (1) SHAPE, CATALOGUE AND PRICE, BEFORE ANY LOCK: facts about the request.
$b$),
    (3, 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
     $a$  -- THE REPLAY PRE-CHECK, ahead of the routing read (a buy that took the whole listing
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

$a$, ''),
    (4, 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
     $a$  select * into v_cfg from public.hr_market_config;
  if p_qty is null or p_qty <= 0 or p_qty > v_cfg.max_qty then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
$a$,
     $b$  -- THE REPLAY PRE-CHECK, FIRST (PRESS-KEY-FIRST, 1123-market-key-first.sql): a decided press answers its decision before the
  -- switch, the settle, the bucket and the routing read can refuse its resend (a buy that took the whole listing deleted it; its retry
  -- is "replayed", never "gone"). Only an already-decided key short-circuits.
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

  select * into v_cfg from public.hr_market_config;
  if p_qty is null or p_qty <= 0 or p_qty > v_cfg.max_qty then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
$b$)
  ) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement (one that keeps its anchor's text, or one whose anchor is gone)
    if (v_n = 0 and (v_r.repl = '' or strpos(v_def, v_r.repl) > 0)) or (strpos(v_r.repl, v_r.find) > 0 and strpos(v_def, v_r.repl) > 0) then continue; end if;
    if v_n <> 1 then raise exception 'PRESS-KEY-FIRST (1123) splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE SURFACE: hr_market_place is no role's; hr_market_list and hr_market_buy are hr_engine's alone; each body is its post pin
-- (b) THE ORDER: in each body the key is read before the switch, the settle and the bucket (and hr_market_place's catalogue)
-- (c) THE LIST: a decided Storage list, the market closed and its bucket dry, answers its decision with nothing moved; a NEW key is
--     market_closed; the key for another list is intent_mismatch
-- (d) THE BUY: a decided buy, the market closed and the bucket dry, answers its decision with nothing moved; a NEW key is market_closed
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-0000f1c60001';
  c_b constant uuid := '000000c0-0000-4000-a000-0000f1c60002';
  k   constant text := '000000c0-0000-4000-b000-0000f1c6';
  v jsonb; v2 jsonb; v_fn text; v_md5 text; v_role text; v_def text; v_key int; v_item text; v_floor bigint; v_lid uuid;
  v_ga bigint; v_gb bigint; v_sa bigint; v_sb bigint; v_n bigint;
begin
  -- (a)
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role)
       and has_function_privilege(v_role, 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', 'execute') then
      raise exception 'market-key-first §4(a): % runs hr_market_place (it trusts its account argument)', v_role; end if;
  end loop;
  foreach v_fn in array array['public.hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)',
                              'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute')
       or (exists (select 1 from pg_roles where rolname = 'hr_engine') and not has_function_privilege('hr_engine', v_fn, 'execute')) then
      raise exception 'market-key-first §4(a): % is not hr_engine''s alone', v_fn; end if;
  end loop;
  for v_fn, v_md5 in select * from (values
    ('public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', 'a082af66c7b02e7827bc12e601ce1458'),
    ('public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)', '543e98c805a4243078c7f9bc4991d42f')
  ) t(f, m) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure) is distinct from v_md5 then
      raise exception 'market-key-first §4(a): % did not land on its post pin %', v_fn, v_md5; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  -- (b)
  foreach v_fn in array array['public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)',
                              'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)'] loop
    select replace(prosrc, chr(13), '') into v_def from pg_proc where oid = v_fn::regprocedure;
    v_key := strpos(v_def, 'from public.player_intents where user_id = v_uid and intent_id = p_intent_id');
    if v_key = 0 or v_key > strpos(v_def, '''market_closed''') or v_key > strpos(v_def, 'hr_settle_first_of(')
       or v_key > strpos(v_def, 'hr_rate_ok(v_uid, ''market''') or v_key > strpos(v_def, 'from public.hr_market_config')
       or (v_fn like '%hr_market_place%' and v_key > strpos(v_def, '''not_tradeable''')) then
      raise exception 'market-key-first §4(b): % does not read the key before every check that could refuse a resend', v_fn; end if;
  end loop;

  begin
    select m.item_id, m.floor_each into v_item, v_floor from public.hr_market_items m
     where m.listable and m.floor_each > 1 and m.ceiling_each < 1000000000
       and m.item_id not in (select item_id from public.hr_item_slots) order by m.item_id limit 1;
    if v_item is null then raise exception 'market-key-first §4-harness: no listable stackable good in the catalogue'; end if;
    update public.hr_market_config set enabled = true, min_level = 1 where only_row;
    foreach v_fn in array array[c_a::text, c_b::text] loop
      insert into auth.users (id) values (v_fn::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_fn::uuid, 'Probe Market ' || right(v_fn, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_fn::uuid, 'market-key-first §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_fn, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'market-key-first §4-harness: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.account_wallet as w (user_id, gold) values (c_a, 1000000), (c_b, 1000000) on conflict (user_id) do update set gold = excluded.gold;
    insert into public.account_bank (user_id, item_id, qty) values (c_a, v_item, 40) on conflict (user_id, item_id) do update set qty = 40;
    delete from public.hr_rate_counters where user_id in (c_a, c_b);

    -- (c) THE LIST
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_market_list(c_a, 0, null, (k || '0001')::uuid, 'storage', v_item, 6, v_floor);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'market-key-first §4(c)-harness: the list answered %', left(v::text, 300); end if;
    v_lid := (v->'listed'->>'listing_id')::uuid;
    v_ga := public.hr_purse_of(c_a); v_sa := (select qty from public.account_bank where user_id = c_a and item_id = v_item);
    update public.hr_market_config set enabled = false where only_row;
    update public.hr_rate_counters set n = 100000, window_start = now() where user_id = c_a;
    v2 := public.hr_market_list(c_a, 0, null, (k || '0001')::uuid, 'storage', v_item, 6, v_floor);
    if coalesce(v2->>'ok', '') <> 'true' or v2->>'replayed' is distinct from 'true' or v2->'listed' is distinct from v->'listed'
       or (select count(*) from public.market_listings where user_id = c_a) <> 1 or public.hr_purse_of(c_a) <> v_ga
       or (select qty from public.account_bank where user_id = c_a and item_id = v_item) <> v_sa then
      raise exception 'market-key-first §4(c): the decided list, market closed and bucket dry, answered % (first %)', left(v2::text, 300), left(v::text, 300); end if;
    v2 := public.hr_market_list(c_a, 0, null, (k || '0002')::uuid, 'storage', v_item, 6, v_floor);
    if v2->>'error' is distinct from 'market_closed' then raise exception 'market-key-first §4(c): a new key, market closed, answered %', left(v2::text, 300); end if;
    v2 := public.hr_market_list(c_a, 0, null, (k || '0001')::uuid, 'storage', v_item, 5, v_floor);
    if v2->>'error' is distinct from 'intent_mismatch' then raise exception 'market-key-first §4(c): the key for another list answered %', left(v2::text, 300); end if;

    -- (d) THE BUY
    update public.hr_market_config set enabled = true where only_row;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_market_buy(c_b, 0, null, (k || '0003')::uuid, v_lid, 1, v_floor, 'storage');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'market-key-first §4(d)-harness: the buy answered %', left(v::text, 300); end if;
    v_gb := public.hr_purse_of(c_b); v_sb := (select qty from public.account_bank where user_id = c_b and item_id = v_item);
    v_n := (select qty from public.market_listings where id = v_lid);
    update public.hr_market_config set enabled = false where only_row;
    update public.hr_rate_counters set n = 100000, window_start = now() where user_id = c_b;
    v2 := public.hr_market_buy(c_b, 0, null, (k || '0003')::uuid, v_lid, 1, v_floor, 'storage');
    if coalesce(v2->>'ok', '') <> 'true' or v2->>'replayed' is distinct from 'true' or v2->'bought' is distinct from v->'bought'
       or public.hr_purse_of(c_b) <> v_gb or (select qty from public.account_bank where user_id = c_b and item_id = v_item) is distinct from v_sb
       or (select qty from public.market_listings where id = v_lid) is distinct from v_n then
      raise exception 'market-key-first §4(d): the decided buy, market closed and bucket dry, answered % (first %)', left(v2::text, 300), left(v::text, 300); end if;
    v2 := public.hr_market_buy(c_b, 0, null, (k || '0004')::uuid, v_lid, 1, v_floor, 'storage');
    if v2->>'error' is distinct from 'market_closed' then raise exception 'market-key-first §4(d): a new key, market closed, answered %', left(v2::text, 300); end if;

    raise exception using errcode = 'HR123', message = 'market-key-first §4 complete - rolling back';
  exception when sqlstate 'HR123' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b)) or exists (select 1 from public.player_intents where user_id in (c_a, c_b))
     or exists (select 1 from public.market_listings where user_id in (c_a, c_b)) then
    raise exception 'market-key-first §4: a probe row outlived the check'; end if;
end $chk$;
