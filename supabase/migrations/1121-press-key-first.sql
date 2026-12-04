-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1121-press-key-first.sql — A DECIDED PRESS ANSWERS ITS DECISION BEFORE ANYTHING CAN REFUSE IT
--   (lane/qa13-server2, backend-architect, 2026-12-03; QA pass 13, the server half of lane/qa13-net).
--
-- STATUS: supabase/migration-notes/1121-press-key-first.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list
--   (13-security-list.md S-55): it moves where a key is read on verbs that take gold, goods and a clan's name.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- The client sends one press under one key and asks again with it until the answer is known (src/session/press-keys.js). 110 keyed verbs
-- read the key first. These read it after something that can refuse a resend, so a press already PAID could be told no:
--   hr_clan_found      the 'clan_create' bucket, and every name and tag check
--   hr_offer_send      the 'market_read' bucket, and the market's switch, rules and write bucket (hr_market_place)
--   hr_offer_decline   the 'market' bucket
--   hr_bank_move, hr_bank_move_many, hr_farm_harvest   settle_first (a window that opened after the press landed)
--   and every engine verb (hr-accrue): hr_rate_gate, the settle, `hunt_open`, `already_full`, a Shop gate, the market's own gates; the key
--   is read inside hr_apply, hr_unlock_buy or hr_market_*.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- §1 hr_press_decided(p_user, p_slot, p_idem, p_intent) -> jsonb   NEW. STABLE, SECURITY DEFINER, EXECUTE for hr_engine only. The stored
--    decision of that account's key when it was decided for that hero AND that very request (the journal name; a house rung's name carries
--    its rung after the offer), else null: not decided, still out, another request, another hero, another account, a caller the game does
--    not admit. One primary-key read; no write, no budget, no state. The engine asks it only for a press it is about to refuse
--    (hr-accrue press-decided.js decidedFirst), so an accepted press pays nothing for it.
-- §2 THE SPLICES (marker PRESS-KEY-FIRST): the key read moves ahead of the refusal on the six RPCs above; nothing else of them moves. A
--    decided clan answers with its card. A decided offer (sent or declined) answers its decision, with the envelope while the verb's own
--    bucket allows the read (the state read is what that budget bounds; without it the client re-reads its hero).
-- A key decided for another request is still refused intent_mismatch; a new key is still rate-limited, settled and gated as before.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- No lock and no order moves. The early read is unlocked and answers only a COMMITTED decision (player_intents.result of a landed
-- transaction); the claim under each verb's locks stands as it was, so two racing presses still land once.
--
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- No client grant. A decided key read again is one indexed read and a stored row: no rate token, so it must read no state for free, and it
-- reads none (§2). hr_offer_send resolves the typed name only beside a key already decided for exactly that item, count and price, and
-- answers nothing about it (a name that is not the one the key was decided for is the mismatch it was).
--
-- EDGE: either order: the engine asks hr_press_decided only for a refused press and keeps the refusal on 42883 (no such function); this file alone changes no engine answer.
-- CLIENT: src/session/edge-intents.js reads a replay's `decided` for the words.
-- ORDER: 1121 in its name, after 1032-approved-cuts.sql (link 25 of the detector allows hr_press_decided; tools/derive-grant-hygiene.mjs
--   press_decided), 1041-social-clans.sql (hr_clan_found) and 1092-market-reserved.sql (hr_offer_send, hr_offer_decline), whose images §0 pins. After apply: live-hash-drift --live --write (the six bodies move, hr_press_decided is new).
-- COST (100x players): nothing on an accepted press. A refused keyed engine press pays one primary-key read. No table, column or row.
-- REVERSIBLE: restate the six bodies from §0's pre-images, drop hr_press_decided.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against, or its own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  -- the detector already allows the grant §1 makes (1032's link 25): without it the grant would read engine_execute_outside_allowlist
  if strpos((select prosrc from pg_proc where oid = 'public.hr_assert_grant_hygiene(boolean)'::regprocedure),
            '''hr_press_decided(uuid,integer,uuid,text)''') = 0 then
    raise exception 'PRECONDITION: hr_assert_grant_hygiene''s c_engine_allow lacks hr_press_decided(uuid,integer,uuid,text): apply 1032-approved-cuts.sql (link 25) first'; end if;
  for v_r in select * from (values
    ('public.hr_clan_found(integer,text,text,text,bigint,uuid)', '0c0365818df90b6d422b3daff815e719', '0c983691fb79140a47d30336e116132f'),
    ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', 'eeb8a7ca9db98629f077e93d84245487', 'b696cd70ab4a30052d6d3c1f2e9c3ea3'),
    ('public.hr_offer_decline(integer,uuid,uuid)', '65e5f8c4ea41290dacf67b0d4cc9b995', '10db948d304f98641b005bcdc76929a5'),
    ('public.hr_bank_move(integer,text,bigint,text,uuid)', 'ae80f79be800cd89b0b42f4087243997', '4fd85be13622b01d53ef9028c5361db1'),
    ('public.hr_bank_move_many(integer,jsonb,uuid)', 'ccda0156ebf30bc6119c86ad0254d083', 'dfcd1f2d2601029d0b2250b93bac62b6'),
    ('public.hr_farm_harvest(integer,integer,uuid)', '5d33f48f5b940a206467943ba7e1e587', 'a11abe237a9f1899b39ef0a8f3077fe6')
  ) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post
       -- a retry after 1123-farm-press-tries.sql (1079's retry keeps a harvest carrying this file's splice): it holds this file's splice and
       -- the Press tries; the splices below find their post text and move nothing (or after 1129-terms-at-start.sql, fafbe9c9: the same,
       -- with the plot's own per_try and the bag's room in it)
       and not (v_r.fn = 'public.hr_farm_harvest(integer,integer,uuid)' and v_md5 in ('6be89bbe82955bafb6d7e83d208d6c01', 'fafbe9c94386a55812af8010ca9da778'))
       -- a retry after 1129-press-keys-hold.sql (the Storage verbs' key read again under their locks, the offer's early read bound to
       -- no name): it holds this file's splices or replaces them; §2 leaves its three bodies as they stand
       and (v_r.fn, v_md5) not in (('public.hr_bank_move(integer,text,bigint,text,uuid)', 'f8ae099836b49910911500d9b8d37fac'),
                                   ('public.hr_bank_move_many(integer,jsonb,uuid)', '1a5fc40bf092c5b99c9650f7fa564284'),
                                   ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', '4ea70180e5ca2bec7dbea502bbeb5af7')) then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE DECISION (hr_engine only) ─────────────────────────────────────────
create or replace function public.hr_press_decided(p_user uuid, p_slot integer, p_idem uuid, p_intent text)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- PRESS-KEY-FIRST (1121-press-key-first.sql): the decision of this account's key, for this hero and this very request, or null.
  select i.result
    from public.player_intents i
   where i.user_id = p_user and i.intent_id = p_idem and i.slot = p_slot and i.result is not null
     -- hr_unlock_buy's name is the offer's and its rung's; the engine's request names the offer
     and (i.intent = p_intent or (left(p_intent, 11) = 'unlock_buy:' and i.intent ~ ('^' || replace(p_intent, '.', '\.') || ':[0-9]+$')))
     and public.hr_admitted(p_user)
$fn$;
comment on function public.hr_press_decided(uuid, integer, uuid, text) is
  '1121-press-key-first.sql: what a press already decided was told (hr-accrue press-decided.js decidedFirst asks it for a press it is about to refuse). hr_engine only; no write, no budget, no state.';
do $mig$
declare v_role text;
begin
  revoke all on function public.hr_press_decided(uuid, integer, uuid, text) from public;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_press_decided(uuid, integer, uuid, text) from %I', v_role); end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    grant execute on function public.hr_press_decided(uuid, integer, uuid, text) to hr_engine; end if;
end $mig$;

-- ── §2 THE SPLICES (marker PRESS-KEY-FIRST; one anchor each) ─────────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    (1, 'public.hr_clan_found(integer,text,text,text,bigint,uuid)',
     $a$  if not public.hr_rpc_gate('clan_create') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
$a$,
     $b$  -- PRESS-KEY-FIRST (1121-press-key-first.sql): a decided press answers its decision (its clan with it) before any budget or check.
  v_verb := c_verb || ':' || lower(v_name);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r->>'ok' = 'true' then
    return v_r || jsonb_build_object('replayed', true, 'clan', public.hr_clan_card((select m.clan_id from public.clan_members m where m.user_id = v_uid))); end if;
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('clan_create') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
$b$),
    (2, 'public.hr_clan_found(integer,text,text,text,bigint,uuid)',
     $a$  v_verb := c_verb || ':' || lower(v_name);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE ACCOUNT'S CLAN KEY, then THE HERO'S LOCK: one account founds one clan, and the purse moves under hr_apply's version.
$a$,
     $b$  -- THE ACCOUNT'S CLAN KEY, then THE HERO'S LOCK: one account founds one clan, and the purse moves under hr_apply's version.
$b$),
    (3, 'public.hr_offer_send(integer,uuid,text,bigint,bigint,text)',
     $a$  v_out  jsonb;
begin
$a$,
     $b$  v_out  jsonb;
  v_said jsonb;   -- PRESS-KEY-FIRST (1121-press-key-first.sql): what a press already decided was told
begin
$b$),
    (4, 'public.hr_offer_send(integer,uuid,text,bigint,bigint,text)',
     $a$  -- WHO THE NAME IS. Spends a read token first: whether a name is a player is bounded like any read.
$a$,
     $b$  -- PRESS-KEY-FIRST (1121-press-key-first.sql): a decided press answers its decision before the bucket, the market's switch and its rules.
  -- The name typed is resolved only beside a key already decided for exactly this item, count and price, and must be the account the key
  -- was decided for (any other is the mismatch below, after the budget). The state is the read token's: without one, the decision alone.
  select i.result, public.hr_social_resolve(v_to) into v_said, v_for from public.player_intents i
   where i.user_id = v_uid and i.intent_id = p_idem and i.slot = v_slot and i.result is not null
     and i.intent = 'market_list:storage:' || p_item_id || ':' || p_qty::text || ':' || p_ask_each::text || ':for:' || public.hr_social_resolve(v_to)::text;
  if v_said->>'ok' = 'true' then
    return case when public.hr_rate_ok(v_uid, 'market_read', c_read, interval '1 minute') then public.hr_state_of(v_uid, v_slot) else '{}'::jsonb end
           || v_said || jsonb_build_object('replayed', true, 'to', public.hr_social_name(v_for)); end if;
  if v_said is not null then return v_said || jsonb_build_object('replayed', true); end if;
  -- WHO THE NAME IS. Spends a read token first: whether a name is a player is bounded like any read.
$b$),
    (5, 'public.hr_offer_decline(integer,uuid,uuid)',
     $a$  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE REPLAY PRE-CHECK precedes the routing read: a decline deletes the row, so its retry is replayed, not gone.
$a$,
     $b$  -- THE REPLAY PRE-CHECK precedes the routing read: a decline deletes the row, so its retry is replayed, not gone.
  -- PRESS-KEY-FIRST (1121-press-key-first.sql): and the bucket. The state is the bucket's token: without one, the decision alone.
$b$),
    (6, 'public.hr_offer_decline(integer,uuid,uuid)',
     $a$    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || v_prev || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  -- ROUTING READ, unlocked$a$,
     $b$    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return case when public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then public.hr_state_of(v_uid, v_slot) else '{}'::jsonb end
             || v_prev || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- ROUTING READ, unlocked$b$),
    (7, 'public.hr_bank_move(integer,text,bigint,text,uuid)',
     $a$  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2). An
  -- unpaid window is priced at the state that existed during it, so nothing that
  -- moves a priced input lands while one is open. Refuses before anything else
  -- and writes nothing to the character. (A nested block, not an exception
  -- block: no subtransaction on the accepted path.)
  declare v_settle jsonb := public.hr_settle_first_noted('bank_move', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
$a$,
     $b$$b$),
    (8, 'public.hr_bank_move(integer,text,bigint,text,uuid)',
     $a$  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('bank_move', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
$a$,
     $b$  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('bank_move', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted('bank_move', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
$b$),
    (9, 'public.hr_bank_move_many(integer,jsonb,uuid)',
     $a$  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2): the single verb's prelude.
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
$a$,
     $b$$b$),
    (10, 'public.hr_bank_move_many(integer,jsonb,uuid)',
     $a$  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;

  -- ONE token$a$,
     $b$  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;

  -- ONE token$b$),
    (11, 'public.hr_farm_harvest(integer,integer,uuid)',
     $a$  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2). An
  -- unpaid window is priced at the state that existed during it, so nothing that
  -- moves a priced input lands while one is open. Refuses before anything else
  -- and writes nothing to the character. (A nested block, not an exception
  -- block: no subtransaction on the accepted path.)
  declare v_settle jsonb := public.hr_settle_first_noted('farm_harvest', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
$a$,
     $b$$b$),
    (12, 'public.hr_farm_harvest(integer,integer,uuid)',
     $a$  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('farm_harvest', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
$a$,
     $b$  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('farm_harvest', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted('farm_harvest', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
$b$)
  ) t(n, fn, find, repl)
    order by n loop
    -- a retry after 1129-press-keys-hold.sql: its three bodies carry this file's decision first in their own form (§0 accepts them)
    continue when (v_r.fn, (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_r.fn::regprocedure)) in
      (('public.hr_bank_move(integer,text,bigint,text,uuid)', 'f8ae099836b49910911500d9b8d37fac'),
       ('public.hr_bank_move_many(integer,jsonb,uuid)', '1a5fc40bf092c5b99c9650f7fa564284'),
       ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', '4ea70180e5ca2bec7dbea502bbeb5af7'));
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement (one that keeps its anchor's text, or one whose anchor is gone)
    if (v_n = 0 and (v_r.repl = '' or strpos(v_def, v_r.repl) > 0)) or (strpos(v_r.repl, v_r.find) > 0 and strpos(v_def, v_r.repl) > 0) then continue; end if;
    if v_n <> 1 then raise exception 'PRESS-KEY-FIRST splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE GRANTS: hr_engine alone runs the read; the six verbs stay authenticated's; every body is its post pin
-- (b) THE CLAN: the same key twice is one charge, one clan and the same card, with the bucket spent dry; a NEW key is rate_limited; the key
--     under another name is intent_mismatch; another account's press of that key is not answered its decision
-- (c) THE OFFER: the same key twice is one listing and the same answer, bucket dry and market closed; a new key is rate_limited; the same
--     key for another friend is intent_mismatch, never the first's
-- (d) THE DECLINE: the same key twice sends the goods home once, bucket dry; a new key is rate_limited
-- (e) STORAGE AND THE FIELD: a decided key answers its decision on a hero that owes a settle; a new key is settle_first
-- (f) THE ENGINE'S READ: the decision for the hero and the request; null for another hero, request, account, a key still out, a caller not admitted
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-0000f1c50001';
  c_b constant uuid := '000000c0-0000-4000-a000-0000f1c50002';
  c_c constant uuid := '000000c0-0000-4000-a000-0000f1c50003';
  k   constant text := '000000c0-0000-4000-b000-0000f1c5';
  v jsonb; v2 jsonb; v_fn text; v_md5 text; v_role text; v_price bigint; v_g bigint; v_lid uuid; v_item text; v_floor bigint; v_name text; v_n int; v_kind text; v_id text;
begin
  -- (a)
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_press_decided(uuid,integer,uuid,text)', 'execute') then
      raise exception 'press-key-first §4(a): % runs hr_press_decided', v_role; end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine')
     and not has_function_privilege('hr_engine', 'public.hr_press_decided(uuid,integer,uuid,text)', 'execute') then
    raise exception 'press-key-first §4(a): hr_engine cannot run hr_press_decided'; end if;
  for v_fn, v_md5 in select * from (values
    ('public.hr_clan_found(integer,text,text,text,bigint,uuid)', '0c983691fb79140a47d30336e116132f'),
    ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', 'b696cd70ab4a30052d6d3c1f2e9c3ea3'),
    ('public.hr_offer_decline(integer,uuid,uuid)', '10db948d304f98641b005bcdc76929a5'),
    ('public.hr_bank_move(integer,text,bigint,text,uuid)', '4fd85be13622b01d53ef9028c5361db1'),
    ('public.hr_bank_move_many(integer,jsonb,uuid)', 'dfcd1f2d2601029d0b2250b93bac62b6'),
    ('public.hr_farm_harvest(integer,integer,uuid)', 'a11abe237a9f1899b39ef0a8f3077fe6')
  ) t(f, m) loop
    if not has_function_privilege('authenticated', v_fn, 'execute') or has_function_privilege('anon', v_fn, 'execute') then
      raise exception 'press-key-first §4(a): % is not authenticated''s alone', v_fn; end if;
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure) is distinct from v_md5
       -- (a retry after 1123-farm-press-tries.sql or 1129-terms-at-start.sql: the harvest kept with this file's splice in it, as §0 reads)
       and not (v_fn = 'public.hr_farm_harvest(integer,integer,uuid)'
                and (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure)
                    in ('6be89bbe82955bafb6d7e83d208d6c01', 'fafbe9c94386a55812af8010ca9da778'))
       -- (a retry after 1129-press-keys-hold.sql: its three bodies, as §0 reads)
       and (v_fn, (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure)) not in
           (('public.hr_bank_move(integer,text,bigint,text,uuid)', 'f8ae099836b49910911500d9b8d37fac'),
            ('public.hr_bank_move_many(integer,jsonb,uuid)', '1a5fc40bf092c5b99c9650f7fa564284'),
            ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', '4ea70180e5ca2bec7dbea502bbeb5af7')) then
      raise exception 'press-key-first §4(a): % did not land on its post pin %', v_fn, v_md5; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_fn in array array[c_a::text, c_b::text, c_c::text] loop
      insert into auth.users (id) values (v_fn::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_fn::uuid, 'Probe Press' || right(v_fn, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_fn::uuid, 'press-key-first §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_fn, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-key-first §4-harness: hr_create_character refused: %', v; end if;
    end loop;
    select r.found_gold into v_price from public.hr_clan_rules r where r.id;
    insert into public.account_wallet as w (user_id, gold) values (c_a, v_price * 3 + 1000000), (c_b, v_price * 3 + 1000000), (c_c, v_price * 3 + 1000000)
      on conflict (user_id) do update set gold = excluded.gold;
    delete from public.hr_rate_counters where user_id in (c_a, c_b, c_c);

    -- (b) THE CLAN
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_clan_found(0, 'Zq Press Hall', 'zqr', 'open', v_price, (k || '0001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-key-first §4(b)-harness: the founding refused: %', v; end if;
    v_g := public.hr_purse_of(c_a);
    update public.hr_rate_counters set n = 100000, window_start = now() where user_id = c_a;
    v2 := public.hr_clan_found(0, 'Zq Press Hall', 'zqr', 'open', v_price, (k || '0001')::uuid);
    if coalesce(v2->>'ok', '') <> 'true' or v2->>'replayed' is distinct from 'true' or v2->'clan' is distinct from v->'clan' or public.hr_purse_of(c_a) <> v_g
       or (select count(*) from public.clan_members m where m.user_id = c_a) <> 1 then
      raise exception 'press-key-first §4(b): the same key answered % (first %), purse % of %', v2, v, public.hr_purse_of(c_a), v_g; end if;
    v2 := public.hr_clan_found(0, 'Zq Other Hall', 'zqo', 'open', v_price, (k || '0001')::uuid);
    if v2->>'error' is distinct from 'intent_mismatch' then raise exception 'press-key-first §4(b): the key under another name answered %', v2; end if;
    v2 := public.hr_clan_found(0, 'Zq Other Hall', 'zqo', 'open', v_price, (k || '0002')::uuid);
    if v2->>'error' is distinct from 'rate_limited' then raise exception 'press-key-first §4(b): a new key over the budget answered %', v2; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v2 := public.hr_clan_found(0, 'Zq Press Hall', 'zqr', 'open', v_price, (k || '0001')::uuid);
    if v2->>'error' is distinct from 'name_taken' then raise exception 'press-key-first §4(b): another account''s press of the key answered %', v2; end if;

    -- (c) THE OFFER
    select m.item_id, m.floor_each into v_item, v_floor from public.hr_market_items m
     where m.listable and m.floor_each > 1 and m.ceiling_each < 1000000000
       and m.item_id not in (select item_id from public.hr_item_slots) order by m.item_id limit 1;
    if v_item is null then raise exception 'press-key-first §4(c)-harness: no listable stackable good in the catalogue'; end if;
    update public.hr_market_config set enabled = true, min_level = 1 where only_row;
    loop
      v_name := 'Zp' || translate(substr(md5(gen_random_uuid()::text), 1, 8), '0123456789', 'ghijklmnop');
      exit when not exists (select 1 from public.character_names where canonical = public.hr_canon_display_name(v_name))
            and not exists (select 1 from public.profiles where public.hr_canon_display_name(display_name) = public.hr_canon_display_name(v_name));
    end loop;
    insert into public.character_names (user_id, slot, name, canonical, updated_at) values (c_b, 0, v_name, public.hr_canon_display_name(v_name), now())
      on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical;
    insert into public.account_bank (user_id, item_id, qty) values (c_a, v_item, 40) on conflict (user_id, item_id) do update set qty = 40;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, v_name);
    if coalesce(v->>'ok', '') <> 'true' or not (v ? 'version') then raise exception 'press-key-first §4(c)-harness: the offer answered %', left(v::text, 300); end if;
    v_lid := (v->'listed'->>'listing_id')::uuid;
    v_g := public.hr_purse_of(c_a);
    v2 := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, v_name);
    if coalesce(v2->>'ok', '') <> 'true' or v2->'listed' is distinct from v->'listed' or v2->>'to' is distinct from v->>'to' or not (v2 ? 'version') then
      raise exception 'press-key-first §4(c): the same key inside the budget answered %', left(v2::text, 300); end if;
    update public.hr_rate_counters set n = 100000, window_start = now() where user_id = c_a;
    update public.hr_market_config set enabled = false where only_row;
    v2 := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, v_name);
    if coalesce(v2->>'ok', '') <> 'true' or v2->>'replayed' is distinct from 'true' or v2->'listed' is distinct from v->'listed' or v2->>'to' is distinct from v->>'to'
       or v2 ? 'version' or (select count(*) from public.market_listings where user_id = c_a) <> 1 or public.hr_purse_of(c_a) <> v_g
       or (select qty from public.account_bank where user_id = c_a and item_id = v_item) <> 34 then
      raise exception 'press-key-first §4(c): the same key, bucket dry and market closed, answered % (first %)', left(v2::text, 300), left(v::text, 300); end if;
    v2 := public.hr_offer_send(0, (k || '0004')::uuid, v_item, 6, v_floor, v_name);
    if v2->>'error' is distinct from 'rate_limited' then raise exception 'press-key-first §4(c): a new key over the budget answered %', left(v2::text, 300); end if;
    update public.hr_market_config set enabled = true where only_row;
    delete from public.hr_rate_counters where user_id = c_a;
    v2 := public.hr_offer_send(0, (k || '0003')::uuid, v_item, 6, v_floor, c_c::text);
    if v2->>'error' is distinct from 'intent_mismatch' then raise exception 'press-key-first §4(c): the key for another friend answered %', left(v2::text, 300); end if;

    -- (d) THE DECLINE
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_offer_decline(0, (k || '0005')::uuid, v_lid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-key-first §4(d)-harness: the decline answered %', left(v::text, 300); end if;
    update public.hr_rate_counters set n = 100000, window_start = now() where user_id = c_b;
    v2 := public.hr_offer_decline(0, (k || '0005')::uuid, v_lid);
    if coalesce(v2->>'ok', '') <> 'true' or v2->>'replayed' is distinct from 'true' or v2->'declined' is distinct from v->'declined' or v2 ? 'version'
       or (select qty from public.account_bank where user_id = c_a and item_id = v_item) <> 40 then
      raise exception 'press-key-first §4(d): the same key, bucket dry, answered %', left(v2::text, 300); end if;
    v2 := public.hr_offer_decline(0, (k || '0006')::uuid, v_lid);
    if v2->>'error' is distinct from 'rate_limited' then raise exception 'press-key-first §4(d): a new key over the budget answered %', left(v2::text, 300); end if;

    -- (e) STORAGE AND THE FIELD: a deposit lands, then the hero owes a settle (a job's window open for an hour)
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    delete from public.hr_rate_counters where user_id = c_c;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_c, 0, v_item, 9) on conflict (user_id, slot, item_id) do update set qty = 9;
    v := public.hr_bank_move(0, v_item, 2, 'deposit', (k || '0007')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-key-first §4(e)-harness: the deposit answered %', left(v::text, 300); end if;
    v := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', v_item, 'dir', 'withdraw')), (k || '0008')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'press-key-first §4(e)-harness: the withdrawal answered %', left(v::text, 300); end if;
    -- a window the engine owes: whichever activity kind the settle-first rule prices (null when this database prices none in town)
    select a.kind, a.activity_id into v_kind, v_id from public.hr_activities a
     where a.kind = 'artisan' and a.activity_id like 'fuel\_%' order by a.activity_id limit 1;
    if v_id is not null then
      update public.player_state set active_kind = v_kind, active_id = v_id, active_since = now() - interval '2 hours', accrued_to = now() - interval '1 hour'
       where user_id = c_c and slot = 0;
      if public.hr_settle_first_of(c_c, 0) is null then raise exception 'press-key-first §4(e)-harness: the planted window owes no settle'; end if;
      v2 := public.hr_bank_move(0, v_item, 2, 'deposit', (k || '0007')::uuid);
      if coalesce(v2->>'ok', '') <> 'true' then raise exception 'press-key-first §4(e): a decided deposit on a hero that owes a settle answered %', left(v2::text, 300); end if;
      v2 := public.hr_bank_move(0, v_item, 2, 'deposit', (k || '0009')::uuid);
      if coalesce(v2->>'error', '') = '' or v2->>'error' is distinct from (public.hr_settle_first_of(c_c, 0)->>'error') then
        raise exception 'press-key-first §4(e): a new deposit on a hero that owes a settle answered %', left(v2::text, 300); end if;
      v2 := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', v_item, 'dir', 'withdraw')), (k || '0008')::uuid);
      if v2 is distinct from v then raise exception 'press-key-first §4(e): a decided withdrawal answered % (first %)', left(v2::text, 300), left(v::text, 300); end if;
      v2 := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', v_item, 'dir', 'withdraw')), (k || '000a')::uuid);
      if v2->>'error' is distinct from (public.hr_settle_first_of(c_c, 0)->>'error') then
        raise exception 'press-key-first §4(e): a new withdrawal on a hero that owes a settle answered %', left(v2::text, 300); end if;
      insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (c_c, (k || '000b')::uuid, 0, 'farm_harvest', '{"ok": true, "qty": 3}', now());
      v2 := public.hr_farm_harvest(0, 0, (k || '000b')::uuid);
      if v2 is distinct from '{"ok": true, "qty": 3}'::jsonb then raise exception 'press-key-first §4(e): a decided harvest answered %', left(v2::text, 300); end if;
      v2 := public.hr_farm_harvest(0, 0, (k || '000c')::uuid);
      if v2->>'error' is distinct from (public.hr_settle_first_of(c_c, 0)->>'error') then
        raise exception 'press-key-first §4(e): a new harvest on a hero that owes a settle answered %', left(v2::text, 300); end if;
    end if;

    -- (f) THE ENGINE'S READ
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values
      (c_c, (k || '00f1')::uuid, 0, 'shop_buy:potion.mana:3', '{"ok": true}', now()),
      (c_c, (k || '00f2')::uuid, 0, 'unlock_buy:house.kitchen:2', '{"ok": true}', now()),
      (c_c, (k || '00f3')::uuid, 0, 'shop_buy:potion.mana:3', null, now()),
      (c_c, (k || '00f4')::uuid, 0, 'shop_buy:potion.mana:3', '{"ok": false, "error": "insufficient_gold"}', now());
    select count(*) into v_n from (values
      (c_c, 0, '00f1', 'shop_buy:potion.mana:3',    '{"ok": true}'::jsonb),
      (c_c, 0, '00f4', 'shop_buy:potion.mana:3',    '{"ok": false, "error": "insufficient_gold"}'::jsonb),
      (c_c, 0, '00f2', 'unlock_buy:house.kitchen',  '{"ok": true}'::jsonb),
      (c_c, 0, '00f2', 'unlock_buy:houseXkitchen',  null),  -- a dot is a dot
      (c_c, 0, '00f2', 'unlock_buy:house',          null),  -- a shorter offer is another offer
      (c_c, 0, '00f1', 'shop_buy:potion.mana:30',   null),  -- another count
      (c_c, 0, '00f1', 'shop_buy:potion.mana',      null),  -- a prefix of another verb's name is not it
      (c_c, 1, '00f1', 'shop_buy:potion.mana:3',    null),  -- another hero
      (c_b, 0, '00f1', 'shop_buy:potion.mana:3',    null),  -- another account
      (c_c, 0, '00f3', 'shop_buy:potion.mana:3',    null),  -- still out
      (c_c, 0, '00f9', 'shop_buy:potion.mana:3',    null)   -- never sent
    ) t(u, s, id, name, want) where public.hr_press_decided(t.u, t.s, (k || t.id)::uuid, t.name) is distinct from t.want;
    if v_n <> 0 then raise exception 'press-key-first §4(f): % of 11 reads answered wrong', v_n; end if;
    if not public.hr_admitted(c_c) then raise exception 'press-key-first §4(f)-harness: the probe account is not admitted'; end if;
    update public.hr_flags set enabled = true where key = 'closed_mode';
    delete from public.hr_access_allowlist where user_id = c_c;
    if not public.hr_admitted(c_c) and public.hr_press_decided(c_c, 0, (k || '00f1')::uuid, 'shop_buy:potion.mana:3') is not null then
      raise exception 'press-key-first §4(f): an account the game does not admit is answered'; end if;

    raise exception using errcode = 'HR121', message = 'press-key-first §4 complete - rolling back';
  exception when sqlstate 'HR121' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c)) or exists (select 1 from public.player_intents where user_id in (c_a, c_b, c_c))
     or exists (select 1 from public.market_listings where user_id in (c_a, c_b, c_c)) or exists (select 1 from public.clans where created_by in (c_a, c_b, c_c)) then
    raise exception 'press-key-first §4: a probe row outlived the check'; end if;
end $chk$;
