-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1129-press-keys-hold.sql — A STORAGE MOVE'S KEY IS READ AGAIN UNDER ITS LOCKS, AND A DECIDED OFFER'S KEY
--   ANSWERS NOTHING ABOUT A NAME FOR FREE (lane/sec-fix-a, backend-architect, 2026-12-04; the pre-EA Security review, Part A, F3 and F2:
--   .claude/coordination/security-review-2026-12-04/part-a.md).
--
-- STATUS: supabase/migration-notes/1129-press-keys-hold.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list
--   (13-security-list.md S-55, amended): it moves where a key is read on the Storage verbs and the friend offer.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- F3 (LOW). hr_bank_move read its key once, BEFORE the hero's row lock, and wrote its decision `on conflict do nothing` after the move.
--   A resend of one key that raced the first press (two tabs, a client retry) read no decision, waited on the hero's row, then moved
--   the stack a second time; its own write of the key was dropped silently. Own goods only, conserved (bag to Storage), nothing minted,
--   but a replay must be safe on every keyed verb (2027-04-19-key-under-lock.sql is the house rule). hr_bank_move_many held by state
--   (the raced press found the whole stack gone) but answered `insufficient_item` for a press that had landed.
-- F2 (LOW). 1121's early read in hr_offer_send resolved the typed name BESIDE a key already decided for one recipient, before the
--   'market_read' budget. With the budget spent, any name of that recipient's account (another hero, the account id) answered
--   `replayed` and every other name `rate_limited`: an unbounded, silent "is this name one of that player's heroes?" oracle.
--
-- ── THE CONTRACT (signatures, grants and every answer an honest client sees: unchanged) ────────────────────────────────────────
--   hr_bank_move(p_slot int, p_item text, p_qty bigint, p_dir text, p_idem uuid) -> jsonb        authenticated
--   hr_bank_move_many(p_slot int, p_items jsonb, p_idem uuid) -> jsonb                          authenticated
--     §1 and §1b (marker KEY-UNDER-LOCK; hr_bank_move one splice, hr_bank_move_many restated whole): the key is read AGAIN right
--     after the hero's row and the account's depot key, before any stack moves. A resend that waited there answers the first press's decision (the stored receipt) and moves nothing; a key decided for
--     another request is intent_mismatch, as at the first read.
--   hr_offer_send(p_slot int, p_idem uuid, p_item_id text, p_qty bigint, p_ask_each bigint, p_to text) -> jsonb  authenticated
--     §2 restated WHOLE (marker PRESS-KEYS-HOLD): a key already decided for exactly this item, count and price is found WITHOUT
--     resolving the name typed. Every call spends ONE 'market_read' token (as a fresh press already did). With it, the name is
--     resolved and must be the account the key was decided for (its decision, the envelope with it); another name goes on to the
--     unchanged path (no_player / self / unavailable / hr_market_place's intent_mismatch), the token already spent. With no token,
--     the decision alone, the SAME answer whatever name was typed, `to` the server's name of the account it was decided for.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- No lock and no lock order moves: hero row -> depot key -> stacks (bank verbs), as 2027-04-13-bank-move-many.sql M10 pins. The read
-- under the locks sees every decision committed before the lock was granted (READ COMMITTED: a fresh snapshot per statement), so of
-- two racing presses of one key exactly one moves. The offer's claim stays hr_market_place's, under its own locks (1123).
--
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- Smaller. No client grant, table, column or row. A decided offer key now reads no name without a token, so a spent budget answers
-- every name alike; with a token, whose name is whose costs it, as any look-up does.
--
-- EDGE: none. CLIENT: none (src/session/offer-intents.js and press-keys.js read the same answers).
-- ORDER: 1129 in its name, after 1121-press-key-first.sql (whose three post images §0 pins as this file's pre-images; 1121's own retry
--   accepts this file's images) and 1123-market-key-first.sql (hr_market_place, which this file calls unchanged). After apply:
--   live-hash-drift --live --write (the three bodies move).
-- COST (100x players): one primary-key read of player_intents more on an accepted Storage move (under locks already held); none on
--   an offer. No table, column or row.
-- REVERSIBLE: restate the three bodies from §0's pre-images (1121's post images).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: 1121-press-key-first.sql's image (the pre-image), or this file's own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)') is null
     or to_regprocedure('public.hr_social_resolve(text)') is null or to_regprocedure('public.hr_social_name(uuid)') is null then
    raise exception 'PRECONDITION: a helper this file calls is missing (hr_intent_replay, hr_note_rejection, hr_market_place, hr_social_resolve, hr_social_name)'; end if;
  for v_r in select * from (values
    ('public.hr_bank_move(integer,text,bigint,text,uuid)', '4fd85be13622b01d53ef9028c5361db1', 'f8ae099836b49910911500d9b8d37fac'),
    ('public.hr_bank_move_many(integer,jsonb,uuid)', 'dfcd1f2d2601029d0b2250b93bac62b6', '1a5fc40bf092c5b99c9650f7fa564284'),
    ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', 'b696cd70ab4a30052d6d3c1f2e9c3ea3', '4ea70180e5ca2bec7dbea502bbeb5af7')
  ) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE STORAGE MOVE: THE KEY READ AGAIN UNDER THE LOCKS (marker KEY-UNDER-LOCK; one anchor; the bulk move is §1b) ──────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    (1, 'public.hr_bank_move(integer,text,bigint,text,uuid)',
     $a$  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- THE MOVE: the one per-stack body (hr_bank_move_stack), its refusal returned as it stands.
$a$,
     $b$  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- KEY-UNDER-LOCK (1129-press-keys-hold.sql; Security review 2026-12-04 Part A F3): the key read again under the hero's row and the
  -- depot's key. A resend of this key that raced the first press read it before that press committed, then waited here: it answers
  -- that press's decision and moves nothing.
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, 'bank_' || p_dir);
  if v_cached is not null then
    return case when v_cached ->> 'error' = 'intent_mismatch' then public.hr_note_rejection('bank_move', p_slot, v_cached) else v_cached end; end if;

  -- THE MOVE: the one per-stack body (hr_bank_move_stack), its refusal returned as it stands.
$b$)
  ) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    -- a second apply: the body already holds the replacement
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    if v_n <> 1 then raise exception 'KEY-UNDER-LOCK splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §1b THE BULK STORAGE MOVE, RESTATED WHOLE (marker KEY-UNDER-LOCK; tests/patch-chain-guard.mjs: its chain was 2 anchored edits deep) ──
-- hr_bank_move_many: 2027-04-13-bank-move-many.sql's body, 1121-press-key-first.sql's key-first splice and this file's key read again
-- under the hero's lock and the depot key, as ONE body, byte for byte the spliced image (md5 1a5fc40bf092c5b99c9650f7fa564284, §0's post
-- pin): nothing it does moves. A retry restates the same text (§0 refuses any third body). Grants and owner are kept by `create or replace`.
create or replace function public.hr_bank_move_many(p_slot integer, p_items jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_max_move  constant bigint := 1000000;   -- the single verb's per-call blast radius, a stack
  c_max_items constant int := 1000;         -- the depot fuse: more stacks than any bag or Storage holds
  c_verb      constant text := 'bank_move_many';
  v_uid    uuid := auth.uid();
  v_state  public.player_state%rowtype;
  v_s      public.hunt_sessions%rowtype;
  v_cached jsonb;
  v_verb   text;
  v_item   text;
  v_dir    text;
  v_qty    bigint;
  v_r      jsonb;
  v_n      int := 0;
  v_detail text;
  v_new_version bigint;
begin
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;

  -- INPUT VALIDATION: a list of {item, dir}, nothing else, no item twice. The client value is only a request.
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  if jsonb_array_length(p_items) > c_max_items then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many_items', 'max', c_max_items)); end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
              where jsonb_typeof(e) <> 'object'
                 or jsonb_typeof(e -> 'item') <> 'string' or (e ->> 'item') !~ '^[a-z0-9_]{1,64}$'
                 or jsonb_typeof(e -> 'dir') <> 'string' or (e ->> 'dir') not in ('deposit', 'withdraw')
                 or (e - 'item' - 'dir') <> '{}'::jsonb)
     or (select count(distinct e ->> 'item') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;

  -- IDEMPOTENCY: the intent names its canonical list (jsonb text is canonical); a replayed key returns the first
  -- answer and moves nothing; a different list under the same key is intent_mismatch.
  v_verb := c_verb || ':' || left(md5(p_items::text), 16);
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;

  -- ONE token of the single verb's bucket for the whole call.
  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;

  -- Unknown ids refused against the SERVER catalogue, the first named.
  select e.v ->> 'item' into v_item
    from jsonb_array_elements(p_items) with ordinality as e(v, i)
   where not exists (select 1 from public.hr_items where item_id = e.v ->> 'item')
   order by e.i limit 1;
  if v_item is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_item)); end if;

  -- THE CHARACTER LOCK: its advisory key, its row, its open hunt (hr_hunt_lock) ...
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select * into v_state from public.player_state where user_id = v_uid and slot = p_slot for update;
  if v_state.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- A hero out hunting is not at home: Storage is (the Dispatch rule; CONFLICTS.md 2026-10-18 item 1).
  if v_s.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id)); end if;
  -- ... THEN THE ACCOUNT DEPOT LOCK (hr_bank_move's key, the same order: character -> depot -> rows).
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- KEY-UNDER-LOCK (1129-press-keys-hold.sql; Security review 2026-12-04 Part A F3): the key read again under the hero's lock and the
  -- depot's key. A resend that raced the first press waited here: it answers that press's decision (not the empty stack it would find).
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_cached is not null then
    return case when v_cached ->> 'error' = 'intent_mismatch' then public.hr_note_rejection(c_verb, p_slot, v_cached) else v_cached end; end if;

  -- THE STACKS, in list order, each seeing the state the ones before it left: exactly N single calls, in one
  -- subtransaction, so the first refusal unwinds every earlier stack and nothing is kept.
  begin
    for v_item, v_dir in
      select e.v ->> 'item', e.v ->> 'dir' from jsonb_array_elements(p_items) with ordinality as e(v, i) order by e.i
    loop
      if v_dir = 'deposit' then
        -- A lock keeps a stack in the bag: nothing bulk takes it (the vendor, the market, the loot filter, and this).
        if public.hr_item_locked(v_uid, p_slot, v_item) then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', v_item, 'index', v_n)::text; end if;
        select qty into v_qty from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item for update;
        if coalesce(v_qty, 0) < 1 then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'insufficient_item', 'item_id', v_item, 'have', 0, 'need', 1, 'index', v_n)::text; end if;
      else
        select qty into v_qty from public.account_bank where user_id = v_uid and item_id = v_item for update;
        if coalesce(v_qty, 0) < 1 then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'insufficient_bank', 'item_id', v_item, 'have', 0, 'need', 1, 'index', v_n)::text; end if;
      end if;
      -- THE WHOLE STACK, the server's own count, inside the single verb's blast radius.
      if v_qty > c_max_move then
        raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
          detail = jsonb_build_object('ok', false, 'error', 'qty_clamp', 'item_id', v_item, 'limit', c_max_move, 'index', v_n)::text; end if;
      v_r := public.hr_bank_move_stack(v_uid, p_slot, v_item, v_qty, v_dir, v_state.bank_cap);
      if v_r is not null then
        raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
          detail = (v_r || jsonb_build_object('item_id', v_item, 'index', v_n))::text; end if;
      v_n := v_n + 1;
    end loop;
  exception when sqlstate 'HR881' then
    -- Every stack above is unwound; the refusal names the one that stopped it. The key stays free.
    get stacked diagnostics v_detail = pg_exception_detail;
    return public.hr_note_rejection(c_verb, p_slot, v_detail::jsonb);
  end;

  -- VERSION BUMP of the ACTING character, once for the whole press.
  v_new_version := v_state.version + 1;
  update public.player_state set version = v_new_version, updated_at = now()
    where user_id = v_uid and slot = p_slot;

  v_cached := jsonb_build_object('ok', true, 'count', v_n, 'version', v_new_version);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return v_cached;
end $fn$;

-- ── §2 THE FRIEND OFFER: A DECIDED KEY READ BY NO NAME (marker PRESS-KEYS-HOLD; restated whole) ──────────────────────
create or replace function public.hr_offer_send(p_slot integer, p_idem uuid, p_item_id text, p_qty bigint, p_ask_each bigint, p_to text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_read constant int := 120;   -- the 'market_read' bucket's own size (hr_market_read_gate): the look-up is a read
  v_uid  uuid := auth.uid();
  v_slot int  := coalesce(p_slot, 0);
  v_to   text := btrim(coalesce(p_to, ''));
  v_for  uuid;
  v_head text;      -- PRESS-KEYS-HOLD (1129-press-keys-hold.sql): a decided key's stored name for this item, count and price, up to its account
  v_key  text;      -- that stored name, whole
  v_was  uuid;      -- the account it was decided for: the server's own row, never the text typed
  v_read boolean;   -- this call's one 'market_read' token
  v_out  jsonb;
  v_said jsonb;   -- PRESS-KEY-FIRST (1121-press-key-first.sql): what a press already decided was told
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if length(v_to) < 1 or length(v_to) > 40 then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'to')); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  -- PRESS-KEY-FIRST (1121-press-key-first.sql): a decided press answers its decision before the market's switch and its rules.
  -- PRESS-KEYS-HOLD (1129-press-keys-hold.sql; Security review 2026-12-04 Part A F2): the key is found by this item, count and price
  -- alone, never by resolving the name typed, and who a name is costs this call's one read token. With it, the name must be the account
  -- the key was decided for (another goes on below, to the mismatch); with none, the decision alone, the SAME answer whatever name was
  -- typed, so a spent budget tells nothing about any name.
  v_head := 'market_list:storage:' || p_item_id || ':' || p_qty::text || ':' || p_ask_each::text || ':for:';
  select i.result, i.intent into v_said, v_key from public.player_intents i
   where i.user_id = v_uid and i.intent_id = p_idem and i.slot = v_slot and i.result is not null
     and left(i.intent, length(v_head)) = v_head;
  v_read := public.hr_rate_ok(v_uid, 'market_read', c_read, interval '1 minute');
  if v_said is not null then
    v_was := case when substr(v_key, length(v_head) + 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  then substr(v_key, length(v_head) + 1)::uuid end;
    if v_read then v_for := public.hr_social_resolve(v_to); end if;
    if not v_read or v_for = v_was then
      if v_said->>'ok' = 'true' then
        return case when v_read then public.hr_state_of(v_uid, v_slot) else '{}'::jsonb end
               || v_said || jsonb_build_object('replayed', true, 'to', public.hr_social_name(v_was)); end if;
      return v_said || jsonb_build_object('replayed', true);
    end if;
  end if;
  -- WHO THE NAME IS. A read: this call's one token (above), so whether a name is a player is bounded like any read.
  if not v_read then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_for := public.hr_social_resolve(v_to);
  if v_for is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_for = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  -- A block either way, or a recipient the game does not admit: no offer (the friend request's rule and word).
  if public.hr_social_blocked(v_uid, v_for) or not public.hr_admitted(v_for) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  -- THE ONE BODY: from Storage (no bag, so no settle is owed and no hero version is read), reserved for v_for.
  v_out := public.hr_market_place(v_uid, v_slot, null, p_idem, 'storage', p_item_id, p_qty, p_ask_each, v_for);
  if coalesce(v_out->>'ok', 'false') = 'true' then
    -- The recipient by the server's name for that player, never the text that was typed.
    return public.hr_state_of(v_uid, v_slot) || v_out || jsonb_build_object('to', public.hr_social_name(v_for));
  end if;
  return v_out;
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE GRANTS AND PINS: the three verbs authenticated's alone, each on its post pin; grant hygiene clean
-- (b) THE RACED STORAGE PRESS, as tests/key-under-lock.mjs KL-BANK plays it (PGlite and an apply are one backend): the press that
--     waited is the live body with its FIRST key read cut out, run after the first press: it answers the first's decision and moves
--     nothing, one verb at a time
-- (c) THE OFFER: a decided key with the budget spent answers the same for the recipient's name, another hero of that account, the
--     account id and a name nobody has (no oracle), and moves nothing; inside the budget the recipient's name is replayed with the
--     envelope, another player's name is intent_mismatch, a name nobody has no_player; a new key over the budget is rate_limited
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-0000f1290001';
  c_b constant uuid := '000000c0-0000-4000-a000-0000f1290002';
  c_c constant uuid := '000000c0-0000-4000-a000-0000f1290003';
  k   constant text := '000000c0-0000-4000-b000-0000f129';
  v jsonb; v2 jsonb; v_fn text; v_md5 text; v_def text; v_cut text; v_item text; v_floor bigint; v_name text; v_alt text; v_g bigint; v_ans text; v_bag bigint; v_st bigint;
begin
  -- (a)
  for v_fn, v_md5 in select * from (values
    ('public.hr_bank_move(integer,text,bigint,text,uuid)', 'f8ae099836b49910911500d9b8d37fac'),
    ('public.hr_bank_move_many(integer,jsonb,uuid)', '1a5fc40bf092c5b99c9650f7fa564284'),
    ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', '4ea70180e5ca2bec7dbea502bbeb5af7')
  ) t(f, m) loop
    if not has_function_privilege('authenticated', v_fn, 'execute') or has_function_privilege('anon', v_fn, 'execute') then
      raise exception 'press-keys-hold §4(a): % is not authenticated''s alone', v_fn; end if;
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure) is distinct from v_md5 then
      raise exception 'press-keys-hold §4(a): % did not land on its post pin %', v_fn, v_md5; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_fn in array array[c_a::text, c_b::text, c_c::text] loop
      insert into auth.users (id) values (v_fn::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_fn::uuid, 'Probe Hold' || right(v_fn, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_fn::uuid, 'press-keys-hold §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_fn, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-keys-hold §4-harness: hr_create_character refused: %', v; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-keys-hold §4-harness: B''s second hero refused: %', v; end if;
    select m.item_id, m.floor_each into v_item, v_floor from public.hr_market_items m
     where m.listable and m.floor_each > 1 and m.ceiling_each < 1000000000
       and m.item_id not in (select item_id from public.hr_item_slots) order by m.item_id limit 1;
    if v_item is null then raise exception 'press-keys-hold §4-harness: no listable stackable good in the catalogue'; end if;

    -- (b) THE RACED STORAGE PRESS
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    delete from public.hr_rate_counters where user_id = c_c;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_c, 0, v_item, 300) on conflict (user_id, slot, item_id) do update set qty = 300;
    v := public.hr_bank_move(0, v_item, 100, 'deposit', (k || '0001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-keys-hold §4(b)-harness: the deposit answered %', left(v::text, 300); end if;
    v_def := replace(pg_get_functiondef('public.hr_bank_move(integer,text,bigint,text,uuid)'::regprocedure), chr(13), '');
    v_cut := $c$  select public.hr_intent_replay(v_uid, p_slot, p_idem, 'bank_' || p_dir) into v_cached;
$c$;
    if (length(v_def) - length(replace(v_def, v_cut, ''))) / length(v_cut) <> 1 then
      raise exception 'press-keys-hold §4(b)-harness: hr_bank_move''s first key read is not found once'; end if;
    execute replace(v_def, v_cut, '');
    v2 := public.hr_bank_move(0, v_item, 100, 'deposit', (k || '0001')::uuid);
    select qty into v_bag from public.player_inventory where user_id = c_c and slot = 0 and item_id = v_item;
    if v2 is distinct from v or v_bag <> 200 then
      raise exception 'press-keys-hold §4(b): the press that waited on the lock answered % (first %), bag % of 200', left(v2::text, 200), left(v::text, 200), v_bag; end if;
    v := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', v_item, 'dir', 'deposit')), (k || '0002')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-keys-hold §4(b)-harness: the bulk deposit answered %', left(v::text, 300); end if;
    v_def := replace(pg_get_functiondef('public.hr_bank_move_many(integer,jsonb,uuid)'::regprocedure), chr(13), '');
    v_cut := $c$  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
$c$;
    if (length(v_def) - length(replace(v_def, v_cut, ''))) / length(v_cut) <> 1 then
      raise exception 'press-keys-hold §4(b)-harness: hr_bank_move_many''s first key read is not found once'; end if;
    execute replace(v_def, v_cut, '');
    v2 := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', v_item, 'dir', 'deposit')), (k || '0002')::uuid);
    select qty into v_st from public.account_bank where user_id = c_c and item_id = v_item;
    if v2 is distinct from v or v_st <> 300 then
      raise exception 'press-keys-hold §4(b): the bulk press that waited on the lock answered % (first %), Storage % of 300', left(v2::text, 200), left(v::text, 200), v_st; end if;

    -- (c) THE OFFER
    update public.hr_market_config set enabled = true, min_level = 1 where only_row;
    loop
      v_name := 'Zh' || translate(substr(md5(gen_random_uuid()::text), 1, 8), '0123456789', 'ghijklmnop');
      v_alt  := 'Zi' || translate(substr(md5(gen_random_uuid()::text), 1, 8), '0123456789', 'ghijklmnop');
      exit when not exists (select 1 from public.character_names where canonical in (public.hr_canon_display_name(v_name), public.hr_canon_display_name(v_alt)))
            and not exists (select 1 from public.profiles where public.hr_canon_display_name(display_name) in (public.hr_canon_display_name(v_name), public.hr_canon_display_name(v_alt)));
    end loop;
    insert into public.character_names (user_id, slot, name, canonical, updated_at) values
      (c_b, 0, v_name, public.hr_canon_display_name(v_name), now()), (c_b, 1, v_alt, public.hr_canon_display_name(v_alt), now())
      on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical;
    insert into public.account_bank (user_id, item_id, qty) values (c_a, v_item, 40) on conflict (user_id, item_id) do update set qty = 40;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, v_name);
    if coalesce(v->>'ok', '') <> 'true' or not (v ? 'version') then raise exception 'press-keys-hold §4(c)-harness: the offer answered %', left(v::text, 300); end if;
    v_g := public.hr_purse_of(c_a);
    -- the budget spent: one answer for every name
    update public.hr_rate_counters set n = 100000, window_start = now() where user_id = c_a;
    v_ans := null;
    foreach v_fn in array array[v_name, v_alt, c_b::text, 'Nobodyzz' || right(v_name, 6), c_c::text] loop
      v2 := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, v_fn);
      if coalesce(v2->>'ok', '') <> 'true' or v2->>'replayed' is distinct from 'true' or v2->'listed' is distinct from v->'listed'
         or v2->>'to' is distinct from v->>'to' or v2 ? 'version' then
        raise exception 'press-keys-hold §4(c): the decided key, budget spent, answered % for the name % (first %)', left(v2::text, 300), v_fn, left(v::text, 300); end if;
      if v_ans is not null and v2::text is distinct from v_ans then
        raise exception 'press-keys-hold §4(c): the decided key, budget spent, answered two names differently: % and %', v_ans, v2::text; end if;
      v_ans := v2::text;
    end loop;
    if (select count(*) from public.market_listings where user_id = c_a) <> 1 or public.hr_purse_of(c_a) <> v_g
       or (select qty from public.account_bank where user_id = c_a and item_id = v_item) <> 34 then
      raise exception 'press-keys-hold §4(c): a replay past the budget moved something'; end if;
    v2 := public.hr_offer_send(0, (k || '0004')::uuid, v_item, 6, v_floor, v_name);
    if v2->>'error' is distinct from 'rate_limited' then raise exception 'press-keys-hold §4(c): a new key over the budget answered %', left(v2::text, 300); end if;
    -- inside the budget: the name must be the account the key was decided for
    delete from public.hr_rate_counters where user_id = c_a;
    v2 := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, v_alt);
    if coalesce(v2->>'ok', '') <> 'true' or v2->>'replayed' is distinct from 'true' or v2->'listed' is distinct from v->'listed' or not (v2 ? 'version') then
      raise exception 'press-keys-hold §4(c): the decided key inside the budget, another hero of the same account, answered %', left(v2::text, 300); end if;
    v2 := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, c_c::text);
    if v2->>'error' is distinct from 'intent_mismatch' then raise exception 'press-keys-hold §4(c): the key for another player answered %', left(v2::text, 300); end if;
    v2 := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, 'Nobodyzz' || right(v_name, 6));
    if v2->>'error' is distinct from 'no_player' then raise exception 'press-keys-hold §4(c): the key for a name nobody has answered %', left(v2::text, 300); end if;
    if (select count(*) from public.market_listings where user_id = c_a) <> 1 or public.hr_purse_of(c_a) <> v_g then
      raise exception 'press-keys-hold §4(c): a press inside the budget moved something'; end if;

    raise exception using errcode = 'HR129', message = 'press-keys-hold §4 complete - rolling back';
  exception when sqlstate 'HR129' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c)) or exists (select 1 from public.player_intents where user_id in (c_a, c_b, c_c))
     or exists (select 1 from public.market_listings where user_id in (c_a, c_b, c_c)) then
    raise exception 'press-keys-hold §4: a probe row outlived the check'; end if;
  -- the raced bodies were installed inside the rolled-back block: the live ones are back on their post pins
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_bank_move(integer,text,bigint,text,uuid)'::regprocedure) is distinct from 'f8ae099836b49910911500d9b8d37fac'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_bank_move_many(integer,jsonb,uuid)'::regprocedure) is distinct from '1a5fc40bf092c5b99c9650f7fa564284' then
    raise exception 'press-keys-hold §4: a raced body outlived the check'; end if;
end $chk$;
