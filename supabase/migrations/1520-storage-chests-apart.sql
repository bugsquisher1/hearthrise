-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1520-storage-chests-apart.sql — EACH STORAGE CHEST HOLDS ITS OWN ITEMS AND CAN BE RENAMED (owner, 2026-12-22, on the
--   Storage prototype: "love it.").
--
-- STATUS: supabase/migration-notes/1520-storage-chests-apart.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-148.
-- ORDER: after 1512-rare-storage.sql (it restates that file's section).
--
-- THE RULE. Storage stays ONE store for the account: one row a kind, spent, sold and counted as before. A row now also says which chest it is
--   in, so a kind is in one chest only and a stack never splits.
--   CHESTS    the starter chest (100 kinds; `starter_chest` to a caller, null in a row) and each chest built (hr_storage_chests).
--   CAPACITY  each chest holds its own number of kinds. Their sum is the capacity Storage had, and a listed kind still keeps its place in that sum.
--   DEPOSIT   a kind already stored joins its stack, wherever that is. A new kind goes into the chest named, else the first with room, in order.
--             One press into a full chest refuses chest_full; a bulk press spills into the first chest with room.
--   OTHERS    every other way in (a job's goods, a market return, the loot rules, ...) names no chest: the first with room. Nothing is ever
--             refused or lost for want of a chest: with every chest full the row is the starter chest's.
--   MOVE      a stack between chests in town; a Rare any time. A Rare takes no space in any chest.
--   NAMES     3 to 20 characters by the hero-name rule (hr_validate_display_name). Only the account reads them.
-- Until a client names a chest the player sees no change: every count, cap and refusal of today is the same.
--
-- FOR THE CLIENT
--   hr_bank_move(p_slot, p_item, p_qty, p_dir, p_idem, p_chest default null)   new refusals: unknown_chest, chest_full { chest }
--   hr_bank_move_many(p_slot, p_items, p_idem)   a deposit line may carry `chest`; new refusal: unknown_chest { item_id, index }
--   hr_storage_chest_put(p_slot, p_chest, p_items text[], p_pieces uuid[]) -> the envelope (rule 11). Stored stacks and the account's free Rares
--     (from the Inventory too) into one chest, all or none. The same press again changes nothing, so it takes no key.
--     refuses: not_signed_in, bad_slot, bad_items { max }, pieces_dark, rate_limited, no_character, hunt_open (stacks only), unknown_chest,
--              insufficient_bank { item_id }, chest_full { chest, room }, unknown_piece, and with { piece }: piece_worn, piece_escrowed, piece_sealed.
--     A bag stack dropped on another chest than its own: put first, then deposit, so a full chest stops both.
--   hr_storage_chest_name(p_slot, p_chest, p_name) -> the envelope. A null name restores the chest's own.
--     refuses: not_signed_in, bad_slot, rate_limited, no_character, unknown_chest, bad_name { reason }.
--   the section `depot` gains `names` and `in`; a piece in `pieces` gains `chest` (each says only what is not the starter's or the default).
-- LOCKS: the hero, the account's Storage key, the stacks, the pieces: hr_bank_move's and Carry Over's order. NOT JOURNALLED: no value moves.
-- COST: a settle that lands a kind new to Storage reads the starter chest's count (one index range). EDGE: none.
-- REVERSIBLE: drop the two verbs, the triggers, the helper functions, the names table and the two columns; drop hr_bank_move and restate it and
--   the other three bodies from the images §0 names.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trait_pieces' and column_name = 'stored') then
    raise exception 'PRECONDITION: apply 1512-rare-storage.sql first'; end if;
  for r in select * from (values
    ('public.hr_bank_move(integer,text,bigint,text,uuid)', 'public.hr_bank_move(integer,text,bigint,text,uuid,text)', 'f8ae099836b49910911500d9b8d37fac'),
    ('public.hr_bank_move_many(integer,jsonb,uuid)', null, '1a5fc40bf092c5b99c9650f7fa564284'),
    ('public.hr_depot_view(uuid,integer)', null, '78dabff8a892158b148954daf15c5afe'),
    ('public.hr_trait_pieces_view(uuid,integer)', null, 'bb6d2155d5c09c7bdece522b6ea45ad4')) p(sig, own, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.own)); end if;
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('CHESTS-APART (1520-storage-chests-apart.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 WHERE A ROW IS. A chest is the account's own built one (the key), so nothing can stand in a chest it does not have ──
create table if not exists public.account_chest_names (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  chest_id   text        not null check (chest_id ~ '^[a-z0-9_]{1,40}$'),
  name       text        not null check (length(name) between 3 and 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, chest_id)
);
alter table public.account_chest_names enable row level security;
revoke all on public.account_chest_names from public, anon, authenticated, service_role;
comment on table public.account_chest_names is '1520-storage-chests-apart.sql: the names a player gave their Storage chests (hr_storage_chest_name), `starter_chest` included. No row: the chest''s own name. Read through the depot section, by its account alone.';

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_chest_names', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

do $mig$
begin
  -- THE FIRST APPLY ALONE PLACES WHAT IS THERE (a later one would undo what players moved): like kinds together, each chest to its own size,
  -- the starter chest first. An account inside the starter's 100 kinds has nothing to place.
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'account_bank' and column_name = 'chest_id') then
    alter table public.account_bank add column chest_id text;
    with r as (
      select b.user_id, b.item_id, row_number() over (partition by b.user_id order by coalesce(i.kind, ''), b.item_id) as n
        from public.account_bank b left join public.hr_items i on i.item_id = b.item_id
    ), c as (
      select a.user_id, a.chest_id, s.stacks,
             (select base_stacks from public.hr_depot_config where only_row) + sum(s.stacks) over (partition by a.user_id order by s.ord) as upto
        from public.account_storage_chests a join public.hr_storage_chests s on s.chest_id = a.chest_id
    )
    update public.account_bank b set chest_id = c.chest_id
      from r join c on c.user_id = r.user_id and r.n > c.upto - c.stacks and r.n <= c.upto
     where b.user_id = r.user_id and b.item_id = r.item_id;
  end if;
end $mig$;
alter table public.trait_pieces add column if not exists chest_id text;
comment on column public.account_bank.chest_id is '1520-storage-chests-apart.sql: the built chest this kind is in; null: the starter chest.';
comment on column public.trait_pieces.chest_id is '1520-storage-chests-apart.sql: the built chest a stored piece is in; null: the starter chest, or not stored.';
alter table public.account_bank drop constraint if exists account_bank_chest;
alter table public.account_bank add constraint account_bank_chest foreign key (user_id, chest_id)
  references public.account_storage_chests (user_id, chest_id) on delete set null (chest_id);
alter table public.trait_pieces drop constraint if exists trait_pieces_chest;
alter table public.trait_pieces add constraint trait_pieces_chest foreign key (user_id, chest_id)
  references public.account_storage_chests (user_id, chest_id) on delete set null (chest_id);
alter table public.trait_pieces drop constraint if exists trait_pieces_chest_stored;
alter table public.trait_pieces add constraint trait_pieces_chest_stored check (chest_id is null or stored);

-- THE ROOM LEFT in one chest, in kinds; null: the account has no such chest. Below zero: a row that found every chest full.
create or replace function public.hr_storage_chest_room(p_user uuid, p_chest text)
returns int language sql stable security definer set search_path = public, pg_catalog as $fn$
  select case when p_chest = 'starter_chest'
    then (select base_stacks from public.hr_depot_config where only_row)
         - (select count(*) from public.account_bank b where b.user_id = p_user and b.chest_id is null)::int
    else (select s.stacks from public.account_storage_chests a join public.hr_storage_chests s on s.chest_id = a.chest_id
           where a.user_id = p_user and a.chest_id = p_chest)
         - (select count(*) from public.account_bank b where b.user_id = p_user and b.chest_id = p_chest)::int end
$fn$;

-- A KIND NEW TO STORAGE GOES INTO THE FIRST CHEST WITH ROOM, whoever wrote the row (the Market, a job's goods, the loot rules and more store a kind, and none of them knows a chest)
create or replace function public.hr_bank_row_chest()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if exists (select 1 from public.account_bank b where b.user_id = new.user_id and b.item_id = new.item_id) then return new; end if;   -- it joins its stack
  if public.hr_storage_chest_room(new.user_id, 'starter_chest') > 0 then return new; end if;
  new.chest_id := (select a.chest_id from public.account_storage_chests a join public.hr_storage_chests s on s.chest_id = a.chest_id
                    where a.user_id = new.user_id and public.hr_storage_chest_room(new.user_id, a.chest_id) > 0 order by s.ord limit 1);
  return new;
end $fn$;
drop trigger if exists hr_bank_row_chest on public.account_bank;
create trigger hr_bank_row_chest before insert on public.account_bank
  for each row when (new.chest_id is null) execute function public.hr_bank_row_chest();

-- A PIECE OUT OF STORAGE IS IN NO CHEST, whichever verb took it out. Its name sorts after hr_piece_stored_used, whose answer it reads.
create or replace function public.hr_piece_unchest()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  new.chest_id := null;
  return new;
end $fn$;
drop trigger if exists hr_piece_unchest on public.trait_pieces;
create trigger hr_piece_unchest before update on public.trait_pieces
  for each row when (new.chest_id is not null and not new.stored) execute function public.hr_piece_unchest();

-- ── §2 THE DEPOSITS TAKE A CHEST (each its installed image and this file's lines) ──
drop function if exists public.hr_bank_move(integer, text, bigint, text, uuid);
CREATE OR REPLACE FUNCTION public.hr_bank_move(p_slot integer, p_item text, p_qty bigint, p_dir text, p_idem uuid, p_chest text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- hr_bank_move restated WHOLE by 2026-11-27-account-depot.sql (chain depth 0) from the
-- 2026-09-28-settle-before-mutate.sql image: the depot is public.account_bank, ONE per
-- account, under the ACCOUNT DEPOT LOCK taken after the character lock. Restated again
-- by 2026-11-28-storage-chests.sql: a deposit that opens a new stack fits the account's
-- capacity (hr_depot_cap: the base + its storage chests), never above the fuse. Restated
-- by 2027-01-12-market-account.sql: the room a new kind needs counts the kinds the
-- account has LISTED on the market too (their units come back here). Restated by
-- 2027-04-13-bank-move-many.sql: the deposit / withdraw block and its journal row are
-- hr_bank_move_stack, the one body hr_bank_move_many runs a stack at a time.
-- CHESTS-APART (1520-storage-chests-apart.sql): RESTATED WHOLE. A deposit may name the chest a NEW kind goes into (p_chest);
-- a kind already stored joins its own stack and the chest is not read. None named: the first chest with room.
declare
  c_max_move        constant bigint := 1000000;  -- per-call blast radius (matches hr_apply c_max_item_delta)
  v_uid    uuid := auth.uid();
  v_state  public.player_state%rowtype;
  v_cached jsonb;
  v_new_version bigint;
  v_room   int;
  v_place  boolean;   -- CHESTS-APART: this deposit opens a new stack in a chest the player named
begin
  if v_uid is null then return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;

  -- IDEMPOTENCY: a replayed idem returns the first call's exact result, no re-move.
  -- IDEMPOTENCY IS PER (KEY, INTENT, SLOT), NOT PER KEY (hr_intent_replay is the one
  -- copy of the rule). A NULL answer means "no cached decision".
  select public.hr_intent_replay(v_uid, p_slot, p_idem, 'bank_' || p_dir) into v_cached;
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('bank_move', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted('bank_move', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;

  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited'));
  end if;

  -- INPUT VALIDATION — the client value is only a request; re-checked below.
  if p_dir is null or p_dir not in ('deposit', 'withdraw') then
    return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'bad_direction'));
  end if;
  if p_qty is null or p_qty < 1 then
    return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'bad_qty'));
  end if;
  if p_qty > c_max_move then
    return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'qty_clamp', 'limit', c_max_move));
  end if;
  -- Unknown ids refused against the SERVER catalogue (hr_items).
  if not exists (select 1 from public.hr_items where item_id = p_item) then
    return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item));
  end if;

  -- THE CHARACTER LOCK (its bag and version) ...
  select * into v_state from public.player_state
    where user_id = v_uid and slot = p_slot for update;
  if v_state.user_id is null then return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- ... THEN THE ACCOUNT DEPOT LOCK. Every character of the account moves through
  -- this one key, so the stack count and the withdraw's check-then-write below are
  -- exact under concurrency. Order: character -> depot -> account_bank rows; nothing
  -- takes a character lock after it (2026-11-27-account-depot.sql header).
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- KEY-UNDER-LOCK (1129-press-keys-hold.sql; Security review 2026-12-04 Part A F3): the key read again under the hero's row and the
  -- depot's key. A resend of this key that raced the first press read it before that press committed, then waited here: it answers
  -- that press's decision and moves nothing.
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, 'bank_' || p_dir);
  if v_cached is not null then
    return case when v_cached ->> 'error' = 'intent_mismatch' then public.hr_note_rejection('bank_move', p_slot, v_cached) else v_cached end; end if;

  -- CHESTS-APART (1520-storage-chests-apart.sql): the named chest, read under the depot's key: built, and with room for one more kind.
  v_place := p_dir = 'deposit' and p_chest is not null
             and not exists (select 1 from public.account_bank where user_id = v_uid and item_id = p_item);
  if v_place then
    v_room := public.hr_storage_chest_room(v_uid, p_chest);
    if v_room is null then return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_chest')); end if;
    if v_room < 1 then return public.hr_note_rejection('bank_move', p_slot, jsonb_build_object('ok', false, 'error', 'chest_full', 'chest', p_chest)); end if;
  end if;

  -- THE MOVE: the one per-stack body (hr_bank_move_stack), its refusal returned as it stands.
  v_cached := public.hr_bank_move_stack(v_uid, p_slot, p_item, p_qty, p_dir, v_state.bank_cap);
  if v_cached is not null then return public.hr_note_rejection('bank_move', p_slot, v_cached); end if;
  if v_place then
    update public.account_bank set chest_id = nullif(p_chest, 'starter_chest') where user_id = v_uid and item_id = p_item; end if;

  -- VERSION BUMP of the ACTING character (the clock its client reconciles on). The
  -- account's other characters are not bumped: their clients re-read after a move.
  v_new_version := v_state.version + 1;
  update public.player_state set version = v_new_version, updated_at = now()
    where user_id = v_uid and slot = p_slot;

  v_cached := jsonb_build_object('ok', true, 'item', p_item, 'qty', p_qty,
    'direction', p_dir, 'version', v_new_version);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, 'bank_' || p_dir, v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return v_cached;
end
$function$;

CREATE OR REPLACE FUNCTION public.hr_bank_move_many(p_slot integer, p_items jsonb, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
  v_chest  text;
  v_room   int;
  v_place  boolean;
begin
  -- CHESTS-APART (1520-storage-chests-apart.sql): RESTATED WHOLE. A deposit line may also name a chest: a NEW kind goes into it while it has room, else into the
  -- first chest with room (a bulk press spills, it never stops for one full chest). A kind already stored joins its own stack.
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;

  -- INPUT VALIDATION: a list of {item, dir, chest?}, nothing else, no item twice. The client value is only a request.
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  if jsonb_array_length(p_items) > c_max_items then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many_items', 'max', c_max_items)); end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
              where jsonb_typeof(e) <> 'object'
                 or jsonb_typeof(e -> 'item') <> 'string' or (e ->> 'item') !~ '^[a-z0-9_]{1,64}$'
                 or jsonb_typeof(e -> 'dir') <> 'string' or (e ->> 'dir') not in ('deposit', 'withdraw')
                 or (e ? 'chest' and (jsonb_typeof(e -> 'chest') <> 'string' or e ->> 'dir' <> 'deposit'))
                 or (e - 'item' - 'dir' - 'chest') <> '{}'::jsonb)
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
    for v_item, v_dir, v_chest in
      select e.v ->> 'item', e.v ->> 'dir', e.v ->> 'chest' from jsonb_array_elements(p_items) with ordinality as e(v, i) order by e.i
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
      v_place := v_chest is not null and not exists (select 1 from public.account_bank where user_id = v_uid and item_id = v_item);
      if v_chest is not null then
        v_room := public.hr_storage_chest_room(v_uid, v_chest);
        if v_room is null then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'unknown_chest', 'item_id', v_item, 'index', v_n)::text; end if;
      end if;
      v_r := public.hr_bank_move_stack(v_uid, p_slot, v_item, v_qty, v_dir, v_state.bank_cap);
      if v_r is not null then
        raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
          detail = (v_r || jsonb_build_object('item_id', v_item, 'index', v_n))::text; end if;
      if v_place and v_room > 0 then
        update public.account_bank set chest_id = nullif(v_chest, 'starter_chest') where user_id = v_uid and item_id = v_item; end if;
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
end $function$;

-- ── §3 THE TWO VERBS ──
create or replace function public.hr_storage_chest_put(p_slot int, p_chest text, p_items text[], p_pieces uuid[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'storage_chest_put'; c_max constant int := 200;
  v_uid uuid := auth.uid(); v_items text[] := coalesce(p_items, '{}'); v_pieces uuid[] := coalesce(p_pieces, '{}');
  v_s public.hunt_sessions%rowtype; v_to text := nullif(p_chest, 'starter_chest'); v_room int; v_in int; v_item text; v_p record; v_why text;
  v_n int := 0; v_moved int := 0;
begin
  -- CHESTS-APART (1520-storage-chests-apart.sql): the caller's own stored stacks and free Rares into one of its chests, all or none.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if cardinality(v_items) + cardinality(v_pieces) not between 1 and c_max or coalesce(array_ndims(v_items), 1) <> 1 or coalesce(array_ndims(v_pieces), 1) <> 1
     or array_position(v_items, null) is not null or array_position(v_pieces, null) is not null
     or (select count(distinct x) from unnest(v_items) x) <> cardinality(v_items) or (select count(distinct x) from unnest(v_pieces) x) <> cardinality(v_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items', 'max', c_max)); end if;
  if cardinality(v_pieces) > 0 and not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_rpc_gate('bank_move') then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- a hero out hunting is not at home, where the stacks are (hr_bank_move_many's rule); a Rare is in no hero's bag (1512)
  if cardinality(v_items) > 0 and v_s.id is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id)); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_room := public.hr_storage_chest_room(v_uid, p_chest);
  if v_room is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_chest')); end if;
  -- EVERY STACK AND EVERY PIECE, locked and proved before any moves
  perform 1 from public.account_bank where user_id = v_uid and item_id = any (v_items) order by item_id for update;
  select x into v_item from unnest(v_items) with ordinality t(x, i)
   where not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = x) order by i limit 1;
  if found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_bank', 'item_id', left(v_item, 64))); end if;
  select count(*)::int into v_in from public.account_bank where user_id = v_uid and item_id = any (v_items) and chest_id is distinct from v_to;
  if v_in > 0 and v_in > v_room then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'chest_full', 'chest', p_chest, 'room', greatest(0, v_room))); end if;
  for v_p in select id, worn_slot, escrow, unopened from public.trait_pieces where user_id = v_uid and id = any (v_pieces) order by id for update loop
    v_n := v_n + 1;
    v_why := case when v_p.worn_slot is not null then 'piece_worn' when v_p.escrow is not null then 'piece_escrowed' when v_p.unopened then 'piece_sealed' end;
    if v_why is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_why, 'piece', v_p.id)); end if;
  end loop;
  if v_n <> cardinality(v_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  update public.account_bank set chest_id = v_to where user_id = v_uid and item_id = any (v_items) and chest_id is distinct from v_to;
  get diagnostics v_moved = row_count;
  update public.trait_pieces set stored = true, chest_id = v_to where user_id = v_uid and id = any (v_pieces) and (not stored or chest_id is distinct from v_to);
  get diagnostics v_n = row_count;
  if v_moved + v_n > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $fn$;

create or replace function public.hr_storage_chest_name(p_slot int, p_chest text, p_name text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'storage_chest_name'; v_uid uuid := auth.uid(); v_ok jsonb; v_n int;
begin
  -- CHESTS-APART (1520-storage-chests-apart.sql): one of the caller's own chests named, or its own name back (p_name null).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if not public.hr_rpc_gate('bank_move') then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  if p_name is not null then
    v_ok := public.hr_validate_display_name(left(p_name, 200));
    if coalesce(v_ok->>'ok', '') <> 'true' then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_name', 'reason', v_ok->>'reason')); end if;
  end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  if public.hr_storage_chest_room(v_uid, p_chest) is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_chest')); end if;
  if p_name is null then
    delete from public.account_chest_names where user_id = v_uid and chest_id = p_chest;
  else
    insert into public.account_chest_names as n (user_id, chest_id, name) values (v_uid, p_chest, v_ok->>'name')
      on conflict (user_id, chest_id) do update set name = excluded.name, updated_at = now() where n.name is distinct from excluded.name;
  end if;
  get diagnostics v_n = row_count;
  if v_n > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $fn$;

-- ── §4 THE SECTIONS `depot` AND `pieces`, RESTATED WHOLE ──
CREATE OR REPLACE FUNCTION public.hr_depot_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-11-settle-plan-cache-2.generated.sql): the SQL body below, verbatim, planned once per backend.
-- CHESTS-APART (1520-storage-chests-apart.sql): RESTATED WHOLE. `names` { chest: the player's name } holds only renamed chests, `in` { chest: [items] }
-- only the kinds outside the starter chest: a kind it does not list is in 'starter_chest'.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  with ch as (
    select c.*, (a.chest_id is not null) as built
      from public.hr_storage_chests c
      left join public.account_storage_chests a on a.user_id = p_user and a.chest_id = c.chest_id),
  nx as (select * from ch where not built order by ord limit 1),
  t as (select public.hr_account_property_tier(p_user) as tier),
  rm as (select (select count(*) from public.account_bank where user_id = p_user) as used,
                public.hr_storage_room_used(p_user) as room_used)
  select jsonb_build_object(
    'used', (select used from rm),
    'reserved', (select room_used - used from rm),
    'room_used', (select room_used from rm),
    'cap', public.hr_depot_cap(p_user),
    'base', (select base_stacks from public.hr_depot_config where only_row),
    'tier', (select tier from t),
    'chests', coalesce((select jsonb_agg(jsonb_build_object('chest', chest_id, 'name', name, 'stacks', stacks,
        'tier', req_property_tier, 'gold', gold, 'items', items, 'built', built) order by ord) from ch), '[]'::jsonb),
    'next', (select jsonb_build_object('chest', nx.chest_id, 'name', nx.name, 'stacks', nx.stacks, 'tier', nx.req_property_tier,
        'gold', nx.gold, 'items', nx.items,
        'can_build', nx.req_property_tier <= (select tier from t),
        'why', case when nx.req_property_tier > (select tier from t) then 'needs_property_tier' end)
      from nx),
    'names', coalesce((select jsonb_object_agg(n.chest_id, n.name) from public.account_chest_names n where n.user_id = p_user), '{}'::jsonb),
    'in', coalesce((select jsonb_object_agg(g.chest_id, g.kinds)
        from (select b.chest_id, jsonb_agg(b.item_id order by b.item_id) as kinds from public.account_bank b
               where b.user_id = p_user and b.chest_id is not null group by b.chest_id) g), '{}'::jsonb))
   where exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot)
  ) as hr_q(v) limit 1);
end
$function$;

CREATE OR REPLACE FUNCTION public.hr_trait_pieces_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_left int; v_give_left int; v_give jsonb; v_given jsonb;
begin
  -- THE SECTION `pieces` (1071-trait-pieces.sql): the account's Trait and Signature pieces as the server holds them, newest first. Each
  -- names its session (the return card's line: what that hunt found), where it was found and who wears it. null while trait_pieces is off.
  -- PIECE-VERBS (1072-piece-verbs.sql): RESTATED WHOLE. Each piece also carries `sell`, what the store pays for it now (hr_piece_store_bid,
  -- null where it buys none: the Sell press sends exactly this back), and the section `sell_left`, the sales the account has left today.
  -- PIECE-GIVE (1267-piece-give.sql): RESTATED WHOLE. Each piece also carries `give` { until_ms, to: [{ user, slot, name }] } while it
  -- can be given now (free, a live seat of another account's hero, the piece still the base and item Level it dropped with, no piece of the
  -- same kill on that hero; one hero an account, its
  -- lowest seated slot), else null, and `given` { by, at_ms } on a piece this account received; the section `give_left`, the gives left
  -- today. Friendship is the verb's to check and the client's friend list's to show (friend_links stays off the envelope: rule 11).
  -- RARE-OPEN (1510-rare-open.sql): RESTATED WHOLE. A piece the account has not opened yet carries `unopened` true (absent otherwise), and
  -- the section `auto_open`: true, false, or null while the account has never chosen.
  -- RARE-SEALED (1511-rare-sealed.sql): RESTATED WHOLE. A piece not opened yet is { id, rarity, found_by, session, at_ms, unopened } and no
  -- more: its item, slot, Traits, numbers, ground, price and who may have it are told once it is opened.
  -- RARE-STORAGE (1512-rare-storage.sql): RESTATED WHOLE. A piece in Storage carries `stored` true (absent otherwise) and offers no give.
  -- CHESTS-APART (1520-storage-chests-apart.sql): RESTATED WHOLE. A stored piece outside the starter chest names its `chest` (absent: the starter chest).
  if not public.hr_flag_on('trait_pieces') then return null; end if;
  if exists (select 1 from public.trait_pieces p where p.user_id = p_user) then
    v_left := greatest(0, coalesce((select r.sell_day from public.hr_piece_value_rules r where r.id), 0)
      - (select count(*) from public.player_ledger l
          where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%')::int);
    v_give_left := greatest(0, (select r.day_max from public.hr_piece_give_rules() r)
      - (select count(*) from public.trait_piece_gifts g where g.from_user = p_user and g.at >= public.hr_utc_day_start(now()))::int);
    -- WHO EACH PIECE CAN GO TO NOW: the account's live seats (trait_piece_seats_by_finder), no twin on the hero
    select jsonb_object_agg(t.piece_id::text, t.give) into v_give from (
      select x.piece_id, jsonb_build_object(
               'until_ms', floor(extract(epoch from min(x.until_at)) * 1000)::bigint,
               'to', jsonb_agg(jsonb_build_object('user', x.to_user, 'slot', x.to_slot, 'name', public.hr_character_name(x.to_user, x.to_slot))
                               order by x.to_slot, x.to_user)) as give
        from (select distinct on (s.piece_id, s.to_user) s.piece_id, s.to_user, s.to_slot, s.until_at
                from public.trait_piece_seats s
                join public.trait_pieces p on p.id = s.piece_id and p.user_id = p_user and p.base = s.base and p.item_level = s.item_level
               where s.user_id = p_user and s.until_at > now() and p.worn_slot is null and p.escrow is null and not p.stored
                 and not exists (select 1 from public.trait_pieces q
                                  where q.instance_id = p.instance_id and q.user_id = s.to_user and q.found_slot = s.to_slot
                                    and q.at_ms = p.at_ms and q.kill_unit = p.kill_unit)
               order by s.piece_id, s.to_user, s.to_slot) x
       group by x.piece_id) t;
    -- WHO GAVE THIS ACCOUNT A PIECE IT STILL HOLDS (trait_piece_gifts_by_receiver)
    select jsonb_object_agg(g.piece_id::text, jsonb_build_object('by', public.hr_character_name(g.from_user, g.from_slot),
             'at_ms', floor(extract(epoch from g.at) * 1000)::bigint)) into v_given
      from public.trait_piece_gifts g join public.trait_pieces p on p.id = g.piece_id and p.user_id = p_user
     where g.to_user = p_user;
  end if;
  return jsonb_build_object('pieces', coalesce((select jsonb_agg(case when p.unopened then jsonb_build_object('id', p.id, 'rarity', p.rarity,
        'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms, 'unopened', true) else jsonb_build_object(
      'id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits, 'signature', p.signature, 'il', p.item_level,
      'ground', p.hunt_id, 'depth', p.depth, 'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms,
      'worn', case when p.worn_slot is null then null else jsonb_build_object('slot', p.worn_slot, 'equip_slot', p.worn_equip_slot) end,
      'escrow', p.escrow,
      'sell', public.hr_piece_store_bid(p.rarity, p.item_level,
                (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p.traits) t)),
      'give', v_give -> (p.id::text),
      'given', v_given -> (p.id::text)) || case when p.stored then jsonb_build_object('stored', true) else '{}'::jsonb end
        || case when p.chest_id is not null then jsonb_build_object('chest', p.chest_id) else '{}'::jsonb end end order by p.at_ms desc, p.id)
    from public.trait_pieces p where p.user_id = p_user), '[]'::jsonb),
    'sell_left', coalesce(v_left, 0),
    'give_left', coalesce(v_give_left, 0),
    'auto_open', (select c.rares_auto_open from public.company_plans c where c.user_id = p_user));
end $function$;

-- ── §5 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_storage_chest_room(uuid,text)', 'public.hr_bank_row_chest()', 'public.hr_piece_unchest()',
      'public.hr_bank_move(integer,text,bigint,text,uuid,text)', 'public.hr_storage_chest_put(integer,text,text[],uuid[])', 'public.hr_storage_chest_name(integer,text,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_bank_move(int, text, bigint, text, uuid, text) to authenticated;
grant execute on function public.hr_storage_chest_put(int, text, text[], uuid[]) to authenticated;
grant execute on function public.hr_storage_chest_name(int, text, text) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_bank_move', 'hr_storage_chest_put', 'hr_storage_chest_name');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_bank_move', 'p_slot integer, p_item text, p_qty bigint, p_dir text, p_idem uuid, p_chest text', 'authenticated',
   '1520-storage-chests-apart.sql: the bag <-> Storage move, value-neutral and journalled; p_chest names the chest a new kind goes into'),
  ('hr_storage_chest_put', 'p_slot integer, p_chest text, p_items text[], p_pieces uuid[]', 'authenticated',
   'added 1520-storage-chests-apart.sql: moves the caller''s own stored stacks and free Rares into one of its chests; no gold, item, count or owner moves'),
  ('hr_storage_chest_name', 'p_slot integer, p_chest text, p_name text', 'authenticated',
   'added 1520-storage-chests-apart.sql: names one of the caller''s own chests by the hero-name rule; only its account reads it');

-- ── §6 THE SELF-CHECK, on a throwaway account, rolled back ──
--   (a) a row with no chest named fills the starter chest, then the built one; a deposit goes where it is told, or refuses a full or missing chest
--   (b) a stack moves between chests with its count, once, inside each chest's size; a Rare moves with it and, out of Storage, is in none
--   (c) a chest is named, told in the section, and gets its own name back; no kind stands in a chest the account did not build
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001520001';
  v jsonb; v_c text; v_cap int; v_base int; v_new text; v_two text; v_p uuid; v_t text; v_h text; v_b text; v_ver bigint;
begin
  begin
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'chests-apart §6 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'chests-apart §6: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select base_stacks into v_base from public.hr_depot_config where only_row;
    select chest_id, stacks into v_c, v_cap from public.hr_storage_chests order by ord limit 1;
    insert into public.account_storage_chests (user_id, chest_id, built_slot) values (v_u, v_c, 0);
    -- (a)
    insert into public.account_bank (user_id, item_id, qty) select v_u, i.item_id, 3 from public.hr_items i order by i.item_id limit v_base + 1;
    if (select count(*) from public.account_bank where user_id = v_u and chest_id is null) <> v_base
       or (select count(*) from public.account_bank where user_id = v_u and chest_id = v_c) <> 1 then raise exception 'chests-apart §6(a): the rows did not fill the chests in order'; end if;
    select min(i.item_id) into v_new from public.hr_items i where not exists (select 1 from public.account_bank b where b.user_id = v_u and b.item_id = i.item_id);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_new, 5) on conflict (user_id, slot, item_id) do update set qty = 5;
    v := public.hr_bank_move(0, v_new, 1, 'deposit', gen_random_uuid(), 'starter_chest');
    if v->>'error' is distinct from 'chest_full' then raise exception 'chests-apart §6(a): a full chest answered %', v; end if;
    v := public.hr_bank_move(0, v_new, 1, 'deposit', gen_random_uuid(), 'no_such_chest');
    if v->>'error' is distinct from 'unknown_chest' then raise exception 'chests-apart §6(a): a missing chest answered %', v; end if;
    v := public.hr_bank_move(0, v_new, 1, 'deposit', gen_random_uuid(), v_c);
    if coalesce(v->>'ok', '') <> 'true' or (select chest_id from public.account_bank where user_id = v_u and item_id = v_new) is distinct from v_c then
      raise exception 'chests-apart §6(a): the named chest answered %', v; end if;
    v := public.hr_bank_move(0, v_new, 4, 'deposit', gen_random_uuid());
    if (select qty from public.account_bank where user_id = v_u and item_id = v_new and chest_id = v_c) is distinct from 5 then raise exception 'chests-apart §6(a): more of a stored kind did not join its stack: %', v; end if;
    -- (b)
    select min(item_id) into v_two from public.account_bank where user_id = v_u and chest_id is null;
    if public.hr_storage_chest_put(0, 'starter_chest', array[v_new], null)->>'error' is distinct from 'chest_full' then raise exception 'chests-apart §6(b): a stack went into a full chest'; end if;
    select t.trait_id, t.source into v_t, v_h from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    select min(b.item_id) into v_b from public.hr_item_slots b where b.equip_slot = 'body';
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_b, 'body', 60, 'rare', jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1)), v_h, 0, 1, gen_random_uuid(), 1, 1000) returning id into v_p;
    v := public.hr_storage_chest_put(0, v_c, array[v_two], array[v_p]);
    if coalesce(v->>'ok', '') <> 'true' or not (v->'depot'->'in'->v_c ? v_two) or (select qty from public.account_bank where user_id = v_u and item_id = v_two) <> 3
       or (select e.value->>'chest' from jsonb_array_elements(v->'pieces'->'pieces') e where e.value->>'id' = v_p::text) is distinct from v_c then
      raise exception 'chests-apart §6(b): the move answered %', coalesce(v->>'error', (v->'depot'->'in')::text); end if;
    select version into v_ver from public.player_state where user_id = v_u and slot = 0;
    v := public.hr_storage_chest_put(0, v_c, array[v_two], array[v_p]);
    if (select version from public.player_state where user_id = v_u and slot = 0) <> v_ver then raise exception 'chests-apart §6(b): the same press again changed something'; end if;
    v := public.hr_piece_store(0, array[v_p], false);
    if (select stored or chest_id is not null from public.trait_pieces where id = v_p) then raise exception 'chests-apart §6(b): a Rare out of Storage is still in a chest'; end if;
    -- (c)
    v := public.hr_storage_chest_name(0, 'starter_chest', '  War   Supplies ');
    if v->'depot'->'names' is distinct from '{"starter_chest": "War Supplies"}'::jsonb then raise exception 'chests-apart §6(c): the name answered %', coalesce(v->>'error', (v->'depot'->'names')::text); end if;
    if public.hr_storage_chest_name(0, v_c, 'ab')->>'error' is distinct from 'bad_name' or public.hr_storage_chest_name(0, 'no_such_chest', 'Herbs')->>'error' is distinct from 'unknown_chest' then
      raise exception 'chests-apart §6(c): a name that may not be was taken'; end if;
    v := public.hr_storage_chest_name(0, 'starter_chest', null);
    if v->'depot'->'names' is distinct from '{}'::jsonb then raise exception 'chests-apart §6(c): the chest''s own name did not come back'; end if;
    begin
      update public.account_bank set chest_id = (select chest_id from public.hr_storage_chests order by ord desc limit 1) where user_id = v_u and item_id = v_new;
      raise exception 'chests-apart §6(c): a kind stands in a chest the account did not build';
    exception when foreign_key_violation then null; end;
    raise exception using errcode = 'HR520', message = 'chests-apart §6: rolled back';
  exception when sqlstate 'HR520' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) then raise exception 'chests-apart §6: the probe account was left behind'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'chests-apart: every chest holds its own kinds inside its own size, a move keeps every count, a name is its account''s alone; all green';
end $chk$;
