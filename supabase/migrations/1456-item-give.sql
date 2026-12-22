-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1456-item-give.sql — GIVE A STACK TO ANOTHER OF YOUR OWN HEROES IN ONE CALL
--   (lane/give-to-hero, 2026-12-21; the middle-game plan Tyler OK'd: playtest loop 20 took about 8 steps to pass a drop to the hero who
--   can wear it: deposit, switch hero, open Storage, withdraw).
--
-- STATUS: supabase/migration-notes/1456-item-give.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2027-04-13-bank-move-many.sql (hr_hunt_lock, the bag fuse's shape). Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its self-check. EDGE: none. CLIENT: src/session/storage-intents.js giveItem (Inventory item menu "Give to <hero>"), tests/client-intent-surface.mjs
--   CLIENT_RPCS, src/data/refusal-words.js. Where the press stands in the menus is the UI overhaul's.
--
-- MONEY SURFACE (value-neutral, pre-EA Security list): hr_item_give moves units between two heroes of ONE account, the same reach as a deposit
-- by the one and a withdraw by the other (hr_bank_move), never between accounts. It does not pass through Storage, so a full Storage never
-- refuses it.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- hr_item_give(p_slot integer, p_to_slot integer, p_item text, p_qty bigint, p_idem uuid) -> jsonb       authenticated
--   p_slot the giving hero, p_to_slot the taking hero (both the caller's own), p_qty the units (1..1,000,000, the bank verb's blast radius).
--   Refusals, in order (each names the verb item_give in hr_rejections, nothing written):
--     settle_first / party_hunt_running   either hero has an unpaid window (the bank verb's prelude, for each)
--     not_signed_in · bad_slot · same_hero · bad_idem · bad_qty · qty_clamp {limit}
--     intent_mismatch                     the key is held by another intent / slot
--     rate_limited                        one token of the `bank_move` bucket (60/min)
--     unknown_item {item_id}              not in the server catalogue (hr_items)
--     no_character · no_target            either hero is missing
--     hunt_open {hunt, slot}              either hero is out hunting (Storage's rule: items change hands at home)
--     insufficient_item {have, need}      the giver holds fewer
--     bag_full {cap}                      the taker would open a NEW stack past its bank_cap
--   Answer: the giver's envelope (hr_state_of, CLAUDE.md §6 rule 11) || {ok: true, item, qty, to_slot, version, to_version}. Both heroes'
--   versions bump once. The taker's own session re-reads (its version moved).
--   JOURNAL: two player_ledger rows, kind bank: the giver's (intent bank_give, qty -n) and the taker's (intent bank_take, qty +n), each
--   meta {give: true, from_slot, to_slot, qty}.
--   IDEMPOTENT: intent item_give:<to_slot>:<item>:<qty>; a replayed key moves nothing and answers the giver's envelope now || the first
--   answer's {ok, item, qty, to_slot} || {replayed: true} (the house replay, 1072-piece-verbs.sql); a refusal never consumes it.
--
-- ── CONCURRENCY ─────────────────────────────────────────────────────────────
-- The two heroes are locked in SLOT ORDER (hr_hunt_lock: the advisory key, the player_state row, the open session; then the row FOR UPDATE),
-- lower slot first, whichever gives: two gives between the same pair, either way round, serialise and cannot deadlock. The account depot key
-- is never taken (Storage is not touched); every other verb takes a character before the depot, so nothing waits on this one in reverse.
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────
-- No client value prices anything: the id is checked against hr_items, the count against the giver's own row FOR UPDATE, both slots are the
-- caller's (auth.uid()). Nothing reaches another account. Worn gear and Trait pieces' seats are not touched (bag rows only).
-- REVERSIBLE: drop function public.hr_item_give(integer, integer, text, bigint, uuid) and its hr_client_rpc_baseline row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_settle_first_noted(text,uuid,integer)') is null
     or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_rpc_gate(text)') is null
     or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null then
    raise exception 'PRECONDITION: hr_hunt_lock / hr_settle_first_noted / hr_intent_replay / hr_rpc_gate / hr_note_rejection / hr_client_rpc_baseline / hr_state_of are absent'; end if;
end $mig$;

-- ── §1 THE VERB ──
create or replace function public.hr_item_give(p_slot integer, p_to_slot integer, p_item text, p_qty bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_max_move constant bigint := 1000000;   -- hr_bank_move's per-call blast radius
  c_verb     constant text := 'item_give';
  v_uid    uuid := auth.uid();
  v_lo     int;
  v_hi     int;
  v_s      public.hunt_sessions%rowtype;
  v_from   public.player_state%rowtype;
  v_to     public.player_state%rowtype;
  v_cached jsonb;
  v_intent text;
  v_have   bigint;
  v_stacks int;
begin
  -- ITEM-GIVE (1456-item-give.sql). SETTLE-BEFORE-MUTATE for each hero (the bank verb's prelude).
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_to_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or p_to_slot is null or p_to_slot < 0 or p_to_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_slot = p_to_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'same_hero')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_qty is null or p_qty < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_qty')); end if;
  if p_qty > c_max_move then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'qty_clamp', 'limit', c_max_move)); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item)); end if;

  -- IDEMPOTENCY: the intent names the taker, the item and the count; another ask under the same key is intent_mismatch.
  v_intent := c_verb || ':' || p_to_slot || ':' || p_item || ':' || p_qty;
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_intent);
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return public.hr_state_of(v_uid, p_slot) || (v_cached - 'version' - 'to_version') || jsonb_build_object('replayed', true); end if;

  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  if not exists (select 1 from public.hr_items where item_id = p_item) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item)); end if;

  -- THE TWO HEROES, LOWER SLOT FIRST: each its advisory key, its row and its open hunt (hr_hunt_lock), then the row FOR UPDATE.
  v_lo := least(p_slot, p_to_slot);
  v_hi := greatest(p_slot, p_to_slot);
  v_s := public.hr_hunt_lock(v_uid, v_lo);
  if v_s.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id, 'slot', v_lo)); end if;
  v_s := public.hr_hunt_lock(v_uid, v_hi);
  if v_s.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id, 'slot', v_hi)); end if;
  perform 1 from public.player_state where user_id = v_uid and slot in (v_lo, v_hi) order by slot for update;
  select * into v_from from public.player_state where user_id = v_uid and slot = p_slot;
  if v_from.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_to from public.player_state where user_id = v_uid and slot = p_to_slot;
  if v_to.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_target')); end if;

  -- THE GIVER'S ROW (this select-for-update IS the ownership check)
  select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item for update;
  if coalesce(v_have, 0) < p_qty then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item', 'item_id', p_item,
      'have', coalesce(v_have, 0), 'need', p_qty)); end if;
  -- THE TAKER'S BAG FUSE (hr_bank_move_stack's withdraw rule): only when this opens a NEW stack
  if not exists (select 1 from public.player_inventory where user_id = v_uid and slot = p_to_slot and item_id = p_item) then
    select count(*) into v_stacks from (
      select 1 from public.player_inventory where user_id = v_uid and slot = p_to_slot limit v_to.bank_cap + 1) s;
    if v_stacks >= v_to.bank_cap then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_to.bank_cap)); end if;
  end if;

  -- THE MOVE: nothing can refuse from here
  if v_have = p_qty then
    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item;
  else
    update public.player_inventory set qty = qty - p_qty where user_id = v_uid and slot = p_slot and item_id = p_item;
  end if;
  insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, p_to_slot, p_item, p_qty)
    on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta) values
    (v_uid, p_slot, 'bank', 'bank_give', p_item, -p_qty, jsonb_build_object('give', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', p_qty)),
    (v_uid, p_to_slot, 'bank', 'bank_take', p_item, p_qty, jsonb_build_object('give', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', p_qty));

  -- BOTH HEROES' VERSIONS (each client reconciles on its own clock)
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot in (p_slot, p_to_slot);
  v_cached := jsonb_build_object('ok', true, 'item', p_item, 'qty', p_qty, 'to_slot', p_to_slot,
    'version', v_from.version + 1, 'to_version', v_to.version + 1);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_intent, v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(v_uid, p_slot) || v_cached;
end $$;
revoke execute on function public.hr_item_give(integer, integer, text, bigint, uuid) from public;
revoke execute on function public.hr_item_give(integer, integer, text, bigint, uuid) from anon, service_role;
grant  execute on function public.hr_item_give(integer, integer, text, bigint, uuid) to authenticated;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke execute on function public.hr_item_give(integer, integer, text, bigint, uuid) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §2 THE CLIENT BASELINE ──
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_item_give', 'p_slot integer, p_to_slot integer, p_item text, p_qty bigint, p_idem uuid', 'authenticated',
   'added 1456-item-give.sql (lane/give-to-hero): MONEY SURFACE (value-neutral) - units of one bag stack from one of the caller''s heroes to another, never across accounts; pre-EA Security list')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §3 SELF-CHECK ──
do $mig$
begin
  if not has_function_privilege('authenticated', 'public.hr_item_give(integer,integer,text,bigint,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_item_give(integer,integer,text,bigint,uuid)', 'execute') then
    raise exception '1456 self-check: hr_item_give is not authenticated-only'; end if;
  if strpos(pg_get_functiondef('public.hr_item_give(integer,integer,text,bigint,uuid)'::regprocedure), 'hr_rpc_gate') = 0 then
    raise exception '1456 self-check: hr_item_give names no rate gate'; end if;
  if strpos(pg_get_functiondef('public.hr_item_give(integer,integer,text,bigint,uuid)'::regprocedure), 'hr_state_of(v_uid, p_slot) || v_cached') = 0 then
    raise exception '1456 self-check: hr_item_give answers without the giver''s envelope (rule 11)'; end if;
end $mig$;
