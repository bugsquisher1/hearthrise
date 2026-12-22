-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1490-hunt-equip-pieces.sql — A HUNTING HERO PUTS ON A RARE, A VERY RARE OR A SIGNATURE
--   (Tyler 2026-12-21: "lets get rid of this concept where you cant equip rares in combat").
--
-- STATUS: supabase/migration-notes/1490-hunt-equip-pieces.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-142 (a piece moves between the account, a pending line and a worn set).
-- EDGE: none. The engine reads a hero's worn Traits and Signature fresh at every settle (hr_worn_traits_of, hr_worn_signature_of), writes
--   them on the unit at every boundary (combat-sim.js syncUnit) and already cuts a window at carry_at, which a piece on its way sets.
--
-- WHY THE RULE STOOD: 1175-hunt-equip.sql let a hunting hero equip from its bag. A Trait or Signature piece is no bag stack but its own row
-- (trait_pieces), and the pending line had no way to name one, so pieces stayed town-only (hr_piece_wear). Nothing in combat needed it.
--
-- WHAT CHANGES
--   hr_hunt_equip       an op may be { "piece": <id> }: one of the account's free pieces. Every rule of 1175 reads its base, so a piece is held
--                       to what a plain piece is (the weapon's type, the role, two hands, max health and mana, the Level) and no more.
--                       New refusals, hr_apply's own: pieces_dark | unknown_piece | piece_escrowed | piece_worn.
--   hunt_equip_pending  + piece_id (unique: a piece is on its way to one slot; ON DELETE CASCADE). item_id stays its base.
--   THE HOLD            from the press until it lands or comes home the piece's escrow is 'hunt_equip', so every verb that already refuses
--                       an escrowed piece (sell, list, fill a Wanted, give, carry over, reroll, break down, wear) refuses this one, and its
--                       Traits play for nobody. Any delete of its line frees it (trigger hunt_equip_pending_piece_free): an end, a
--                       catalogue sweep, a hero's removal. The market frees only escrow = 'market', so neither hold can end the other.
--   hr_hunt_carry_land  a landed piece goes on (worn_slot, worn_equip_slot, worn_at) and its hold ends in one statement; its base never
--                       reaches the bag, at a landing or at an end.
--   hr_hunt_equip_view  each line names its `piece`.
-- Still at the seed horizon (hr_hunt_lever_at), as every mid-hunt change is: a Rare pressed at a death the browser was shown goes on after it.
-- hr_piece_wear is unchanged: it is the town's verb, and still refuses an open hunt.
--
-- LOCKS: the hero (hr_hunt_lock), then the free pieces named in id order, then the bag rows. A landing (the hero's lock) touches only pieces
--   worn by or on their way to that hero, which a press by another hero never holds beside a free one.
-- COST: one probe of an almost empty table a line, as 1175. No row a settle.
-- REVERSIBLE: once no line has a piece_id, restate the three functions from 1175-hunt-equip.sql (§0 holds their md5) and drop the trigger,
--   its function and the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS (prosrc md5, carriage returns removed: 1175's image, or this file's own on a second apply) ──
do $mig$
declare v record; v_md5 text;
begin
  if to_regclass('public.hunt_equip_pending') is null or to_regclass('public.trait_pieces') is null
     or to_regprocedure('public.hr_worn_traits_of(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1175-hunt-equip.sql (and the chain under it) first'; end if;
  for v in select * from (values
      ('public.hr_hunt_carry_land()',              'd2fe8ac9059b6dc577ef144b0bfbaed1', '405c99b55416dfecb2e829f254ca6309'),
      ('public.hr_hunt_equip(integer,jsonb,uuid)', 'da807f15bf7633631fe09b41eff1a7eb', '6ca4a55b3548de9594a685da9406ab8a'),
      ('public.hr_hunt_equip_view(uuid,integer)',  'b98afaf68f9040e97696dca44ed78a1e', '971030ab0a18c72a90f36e3f301b0f37')) t(sig, was, own) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v.sig);
    if v_md5 is null or v_md5 not in (v.was, v.own) then
      raise exception 'PIN: % prosrc md5 is %, neither 1175-hunt-equip.sql''s nor this file''s: another file moved it; re-derive', v.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE PIECE ON ITS LINE, AND ITS RELEASE ────────────────────────────────
alter table public.hunt_equip_pending add column if not exists piece_id uuid references public.trait_pieces (id) on delete cascade;
create unique index if not exists hunt_equip_pending_piece_once on public.hunt_equip_pending (piece_id) where piece_id is not null;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_equip_pending_piece_base' and conrelid = 'public.hunt_equip_pending'::regclass) then
    alter table public.hunt_equip_pending add constraint hunt_equip_pending_piece_base check (piece_id is null or item_id is not null);
  end if;
end $mig$;
comment on column public.hunt_equip_pending.piece_id is '1490-hunt-equip-pieces.sql: the account''s Trait or Signature piece on its way (item_id is its base), held by trait_pieces.escrow = ''hunt_equip'' until this line is deleted; null for a piece from the bag.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hunt_equip_pending', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
  on conflict (tbl, col) do nothing;

create or replace function public.hr_hunt_equip_piece_free()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- HUNT-PIECES (1490-hunt-equip-pieces.sql): the line is gone, so the piece is free again. A landing has already ended the hold and put the
  -- piece on (hr_hunt_carry_land), so this finds nothing to do; no other escrow is ever touched.
  update public.trait_pieces set escrow = null where id = old.piece_id and escrow = 'hunt_equip';
  return null;
end $fn$;
revoke execute on function public.hr_hunt_equip_piece_free() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function public.hr_hunt_equip_piece_free() from %I', v_role); end if;
  end loop;
end $mig$;
drop trigger if exists hunt_equip_pending_piece_free on public.hunt_equip_pending;
create trigger hunt_equip_pending_piece_free after delete on public.hunt_equip_pending
  for each row when (old.piece_id is not null) execute function public.hr_hunt_equip_piece_free();

-- ── §2 THE LANDING (1175's, restated: a line may be a piece) ─────────────────
create or replace function public.hr_hunt_carry_land()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_r record; v_n int; v_upto timestamptz; v_cur text; v_was public.trait_pieces%rowtype; v_ops jsonb;
begin
  -- CARRY-HORIZON (1129-carry-horizon.sql): fired only on a session holding a carry on its way (WHEN new.carry_at is not null).
  -- HUNT-EQUIP (1175-hunt-equip.sql): or a piece on its way (hunt_equip_pending); carry_at is the earliest of either.
  -- HUNT-PIECES (1490-hunt-equip-pieces.sql): a line with a piece_id is one of the account's Trait or Signature pieces, its own unit: it is
  -- never a bag stack. Deleting its line frees it (hr_hunt_equip_piece_free); a landing puts it on.
  if new.ended_at is not null then
    -- AN END BEFORE THE CARRY LANDED: every pending line comes home whole, journalled as the close journals the bag (hunt_return).
    for v_r in with d as (delete from public.hunt_bag_pending p where p.session_id = new.id returning p.item_id, p.qty)
               select d.item_id, sum(d.qty)::bigint as qty from d group by d.item_id order by d.item_id loop
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_r.item_id, v_r.qty)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
      perform public.hr_hunt_ledger_pair(new.user_id, new.slot, new.id, null, v_r.item_id, v_r.qty, 'hunt_return');
    end loop;
    -- HUNT-EQUIP: AN END BEFORE A PIECE WENT ON: every piece on its way comes home to the bag whole, one journal row.
    v_ops := null;
    for v_r in with d as (delete from public.hunt_equip_pending p where p.session_id = new.id returning p.equip_slot, p.item_id, p.piece_id)
               select d.equip_slot, d.item_id, d.piece_id from d order by d.equip_slot loop
      if v_r.item_id is not null and v_r.piece_id is null then
        insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_r.item_id, 1)
          on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
      end if;
      v_ops := coalesce(v_ops, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('slot', v_r.equip_slot, 'item', v_r.item_id)
                                                                || case when v_r.piece_id is not null then jsonb_build_object('put', v_r.piece_id) else '{}'::jsonb end);
    end loop;
    if v_ops is not null then
      insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
        values (new.user_id, new.slot, 'equip', 'hunt_equip_return', 0, 0, 0, 0,
                jsonb_build_object('side', 'inventory', 'session', new.id, 'ops', v_ops));
    end if;
    new.carry_at := null;
    return new;
  end if;
  -- THE INSTANT THE NEXT WINDOW STARTS: a line lands only when it is at or before it (never at the press: lands_at is the seed horizon).
  v_upto := new.settled_to;
  if v_upto is null or v_upto < new.carry_at then return new; end if;
  -- THE LANDING: the windows from new.settled_to on play every line whose lands_at it has reached. A kind already in the hunt bag grows its
  -- line (an UPDATE: hunt_bag's line fuse is an INSERT trigger); a new kind is a new line (hr_hunt_restock counted it under the fuse).
  for v_r in with d as (delete from public.hunt_bag_pending p where p.session_id = new.id and p.lands_at <= v_upto returning p.item_id, p.qty)
             select d.item_id, sum(d.qty)::bigint as qty from d group by d.item_id order by d.item_id loop
    update public.hunt_bag set qty_loaded = qty_loaded + v_r.qty, qty_left = qty_left + v_r.qty
     where session_id = new.id and item_id = v_r.item_id;
    get diagnostics v_n = row_count;
    if v_n = 0 then
      insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
        values (new.id, new.user_id, new.slot, v_r.item_id, v_r.qty, v_r.qty,
                coalesce((select s.essential from public.hr_hunt_supplies s where s.item_id = v_r.item_id), false));
    end if;
  end loop;
  -- HUNT-EQUIP: THE PIECES GO ON, in the order they were pressed. What the slot held goes back to the bag; a worn Trait piece goes back to
  -- the account's free pieces and its base never reaches the bag (hr_apply's PIECE-VERBS rule, 1072-piece-verbs.sql). The windows from
  -- new.settled_to on read the worn set this leaves (hr_hunt_member_state); the window that ends here played the one before it.
  v_ops := null;
  for v_r in with d as (delete from public.hunt_equip_pending p where p.session_id = new.id and p.lands_at <= v_upto
                        returning p.id, p.equip_slot, p.item_id, p.piece_id)
             select d.equip_slot, d.item_id, d.piece_id from d order by d.id loop
    select e.item_id into v_cur from public.player_equipment e
     where e.user_id = new.user_id and e.slot = new.slot and e.equip_slot = v_r.equip_slot for update;
    select * into v_was from public.trait_pieces t
     where t.user_id = new.user_id and t.worn_slot = new.slot and t.worn_equip_slot = v_r.equip_slot for update;
    if v_was.id is not null then
      update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = v_was.id;
    end if;
    if v_cur is not null and (v_was.id is null or v_was.base is distinct from v_cur) then
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_cur, 1)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
    end if;
    if v_r.item_id is null then
      delete from public.player_equipment where user_id = new.user_id and slot = new.slot and equip_slot = v_r.equip_slot;
    else
      insert into public.player_equipment as pe (user_id, slot, equip_slot, item_id) values (new.user_id, new.slot, v_r.equip_slot, v_r.item_id)
        on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    end if;
    -- HUNT-PIECES: the piece itself goes on, in the same statement that ends its hold
    if v_r.piece_id is not null then
      update public.trait_pieces set escrow = null, worn_slot = new.slot, worn_equip_slot = v_r.equip_slot, worn_at = now()
       where id = v_r.piece_id and user_id = new.user_id;
    end if;
    v_ops := coalesce(v_ops, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('slot', v_r.equip_slot, 'item', v_r.item_id, 'was', v_cur)
                                                                || case when v_was.id is not null then jsonb_build_object('piece', v_was.id) else '{}'::jsonb end
                                                                || case when v_r.piece_id is not null then jsonb_build_object('put', v_r.piece_id) else '{}'::jsonb end);
  end loop;
  if v_ops is not null then
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
      values (new.user_id, new.slot, 'equip', 'hunt_equip_land', 0, 0, 0, 0,
              jsonb_build_object('side', 'worn', 'session', new.id, 'at', v_upto, 'ops', v_ops));
  end if;
  new.carry_at := (select min(x.at) from (select min(p.lands_at) as at from public.hunt_bag_pending p where p.session_id = new.id
                                          union all select min(q.lands_at) from public.hunt_equip_pending q where q.session_id = new.id) x);
  return new;
end $fn$;

-- ── §3 THE VERB (1175's, restated: an op may name a piece) ───────────────────
create or replace function public.hr_hunt_equip(p_slot int, p_ops jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  -- HUNT-EQUIP (1175-hunt-equip.sql; Tyler 2026-12-06): a hunting hero puts on pieces from its own bag; each goes on at the seed horizon.
  -- HUNT-PIECES (1490-hunt-equip-pieces.sql; Tyler 2026-12-21): or one of the account's free Rare, Very Rare or Signature pieces, { piece: id }.
  c_verb  constant text := 'hunt_equip';
  v_uid   uuid := auth.uid();
  v_r     jsonb;
  v_s     public.hunt_sessions%rowtype;
  v_k     text;
  v_v     jsonb;
  v_item  text;
  v_ops   jsonb := '{}'::jsonb;   -- the ops that change something, each the item id it leaves in the slot (a piece: its base)
  v_pcs   jsonb := '{}'::jsonb;   -- HUNT-PIECES: { equip slot: piece id }, the ops that put on one of the account's pieces
  v_pc    public.trait_pieces%rowtype;
  v_base  jsonb;                  -- the worn set once every piece already on its way is on
  v_after jsonb;                  -- ... and this press's
  v_need  bigint;
  v_have  bigint;
  v_wk0   text; v_wk1 text; v_rk0 text; v_rk1 text;
  v_h0    int;  v_l0  int;  v_h1  int;  v_l1  int;
  v_at    timestamptz;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- THE SHAPE: { <equip slot>: <item id> | { piece: <piece id> } | null }, 1 to 14 slots, no piece twice. Nothing else is read off the request.
  if p_ops is null or jsonb_typeof(p_ops) <> 'object' or (select count(*) from jsonb_object_keys(p_ops)) not between 1 and 14
     or exists (select 1 from jsonb_each(p_ops) e
                 where e.key !~ '^[a-z0-9_]{1,32}$'
                    or not (jsonb_typeof(e.value) = 'null'
                            or (jsonb_typeof(e.value) = 'string' and (e.value #>> '{}') ~ '^[a-z0-9_]{1,64}$')
                            or (jsonb_typeof(e.value) = 'object' and jsonb_typeof(e.value->'piece') = 'string' and e.value - 'piece' = '{}'::jsonb
                                and (e.value->>'piece') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')))
     or exists (select 1 from jsonb_each(p_ops) e where jsonb_typeof(e.value) = 'object' group by e.value->>'piece' having count(*) > 1) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_ops')); end if;
  -- THE KEY: hr_intent_replay claims its lock (held to the end of this press) and answers a key already decided: a replay answers the
  -- hero's state again and moves nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE CHARACTER LOCK and the caller's own open session: never another hero's, never an ended one.
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if v_s.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_hunt')); end if;
  -- THE YARD stays town-only for gear (its training gear plays a bought budget: hr_training_gear_budget).
  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'training_open', 'hunt', v_s.hunt_id)); end if;
  if v_s.leave_at is not null or v_s.change_at is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_leaving')); end if;

  -- THE BASE: the worn set, then every piece already on its way, in the order it goes on.
  select coalesce(jsonb_object_agg(e.equip_slot, e.item_id), '{}'::jsonb) into v_base
    from public.player_equipment e where e.user_id = v_uid and e.slot = p_slot;
  for v_k, v_item in select p.equip_slot, p.item_id from public.hunt_equip_pending p where p.session_id = v_s.id order by p.id loop
    v_base := case when v_item is null then v_base - v_k else v_base || jsonb_build_object(v_k, v_item) end;
  end loop;

  -- HUNT-PIECES: THE FREE PIECES NAMED, locked in id order (two heroes of one account pressing at once take them in one order). A piece worn
  -- or held elsewhere is not locked here: it is refused below, so this press never waits on a landing while it holds another piece.
  perform 1 from public.trait_pieces t
    where t.user_id = v_uid and t.escrow is null and t.worn_slot is null
      and t.id in (select (e.value->>'piece')::uuid from jsonb_each(p_ops) e where jsonb_typeof(e.value) = 'object')
    order by t.id for update;

  -- EACH OP, in slot order, against the server's catalogues and the hero's Level.
  for v_k, v_v in select e.key, e.value from jsonb_each(p_ops) e order by e.key loop
    if not exists (select 1 from public.hr_equip_slots where equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_equip_slot', 'equip_slot', v_k)); end if;
    if v_k = 'ammo' then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_ammo', 'equip_slot', v_k)); end if;
    if exists (select 1 from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'equip_pending', 'equip_slot', v_k)); end if;
    if jsonb_typeof(v_v) = 'null' then
      -- nothing comes off alone: only the off-hand, beside a two-handed weapon this press puts on
      if v_k <> 'shield' or jsonb_typeof(p_ops->'weapon') is distinct from 'string'
         or not exists (select 1 from public.hr_items i where i.item_id = p_ops->>'weapon' and i.two_handed) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_take_off', 'equip_slot', v_k)); end if;
      if v_base ? v_k then v_ops := v_ops || jsonb_build_object(v_k, null); end if;
      continue;
    end if;
    -- HUNT-PIECES: one of the account's pieces, by hr_apply's rules (1072-piece-verbs.sql): its own, held by nothing, worn by nobody. Worn in
    -- this slot already is no change. Its base then passes every check a bag piece does.
    v_pc := null;
    if jsonb_typeof(v_v) = 'object' then
      if not public.hr_flag_on('trait_pieces') then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'pieces_dark')); end if;
      select * into v_pc from public.trait_pieces where id = (v_v->>'piece')::uuid and user_id = v_uid for update;
      if v_pc.id is null then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece', 'piece', v_v->'piece')); end if;
      if v_pc.escrow is not null then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed', 'piece', v_pc.id, 'escrow', v_pc.escrow)); end if;
      if v_pc.worn_slot = p_slot and v_pc.worn_equip_slot = v_k then continue; end if;
      if v_pc.worn_slot is not null then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn', 'piece', v_pc.id,
                                                         'worn', jsonb_build_object('slot', v_pc.worn_slot, 'equip_slot', v_pc.worn_equip_slot))); end if;
      v_item := v_pc.base;
    else
      v_item := v_v #>> '{}';
    end if;
    if not exists (select 1 from public.hr_items where item_id = v_item) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_item)); end if;
    if not exists (select 1 from public.hr_item_slots where item_id = v_item and equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'wrong_slot', 'item_id', v_item, 'equip_slot', v_k)); end if;
    if public.hr_item_requirement_unmet(v_uid, p_slot, v_item) is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'requirement_not_met', 'item_id', v_item)
                                                       || public.hr_item_requirement_unmet(v_uid, p_slot, v_item)); end if;
    -- (a piece over its own plain base is a change: its Traits are the gain)
    if v_pc.id is not null then
      v_pcs := v_pcs || jsonb_build_object(v_k, v_pc.id);
      v_ops := v_ops || jsonb_build_object(v_k, v_item);
    elsif (v_base->>v_k) is distinct from v_item then v_ops := v_ops || jsonb_build_object(v_k, v_item); end if;
  end loop;
  if v_ops = '{}'::jsonb then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_change')); end if;
  v_after := v_base;
  for v_k, v_v in select e.key, e.value from jsonb_each(v_ops) e loop
    v_after := case when jsonb_typeof(v_v) = 'null' then v_after - v_k else v_after || jsonb_build_object(v_k, v_v) end;
  end loop;

  -- THE HUNT'S RULES (Tyler 2026-12-06), base against after.
  -- (1) THE WEAPON'S TYPE: its key (hr_hunt_weapons; none = neutral) never changes.
  v_wk0 := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_base->>'weapon'), 'neutral');
  v_wk1 := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_after->>'weapon'), 'neutral');
  if v_wk1 is distinct from v_wk0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_weapon_type', 'wears', v_wk0,
                                                     'item_id', v_after->>'weapon')); end if;
  -- (2) THE ROLE: hr_hunt_weapon_of's rule over each pair (the weapon's key; its shield arm when the off-hand is a shield).
  v_rk0 := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                      where r.weapon_type = v_wk0 and r.with_shield is not null
                        and exists (select 1 from public.hr_hunt_shields s where s.item_id = v_base->>'shield')), v_wk0);
  v_rk1 := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                      where r.weapon_type = v_wk1 and r.with_shield is not null
                        and exists (select 1 from public.hr_hunt_shields s where s.item_id = v_after->>'shield')), v_wk1);
  if v_rk1 is distinct from v_rk0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_role', 'wears', v_rk0, 'would', v_rk1)); end if;
  -- (3) TWO HANDS (hr_apply's rule on the worn set): a two-handed weapon wears no off-hand.
  if exists (select 1 from public.hr_items i where i.item_id = v_after->>'weapon' and i.two_handed) and v_after ? 'shield' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'two_handed', 'equip_slot', 'shield')); end if;
  -- (4) MAX HEALTH AND MANA NEVER FALL (hr_vitals_of counts the heavy and the light pieces worn; the engine holds both raise-only in a hunt).
  select count(*) filter (where i.armour_weight = 'heavy')::int, count(*) filter (where i.armour_weight = 'light')::int into v_h0, v_l0
    from jsonb_each_text(v_base) w join public.hr_items i on i.item_id = w.value;
  select count(*) filter (where i.armour_weight = 'heavy')::int, count(*) filter (where i.armour_weight = 'light')::int into v_h1, v_l1
    from jsonb_each_text(v_after) w join public.hr_items i on i.item_id = w.value;
  if v_h1 < v_h0 or v_l1 < v_l0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_vitals',
                                                     'lost', case when v_h1 < v_h0 then 'health' else 'mana' end)); end if;

  -- THE BAG: every piece named is one unit of this hero's own bag, read under its row lock (the ownership check; never Storage).
  -- A piece is its own row, locked and proved above: nothing of it is in the bag.
  for v_item, v_need in select e.value #>> '{}', count(*) from jsonb_each(v_ops) e where jsonb_typeof(e.value) = 'string' and not v_pcs ? e.key
                         group by 1 order by 1 loop
    select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item for update;
    if coalesce(v_have, 0) < v_need then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item',
                                                       'item_id', v_item, 'have', coalesce(v_have, 0), 'need', v_need)); end if;
  end loop;

  -- THE MOVE. Each piece leaves the bag now and waits on its pending line until the seed horizon, the instant every lever pulled now counts
  -- from (hr_hunt_lever_at), rounded UP to the hunt's whole millisecond as a carry's is (1129-carry-horizon.sql). The session's carry_at
  -- takes the earliest, so the edge cuts the window there and the piece goes on at its first swing on both doors.
  v_at := public.hr_hunt_lever_at(v_uid, p_slot);
  v_at := date_trunc('milliseconds', v_at) + case when v_at > date_trunc('milliseconds', v_at) then interval '1 millisecond' else interval '0' end;
  for v_item, v_need in select e.value #>> '{}', count(*) from jsonb_each(v_ops) e where jsonb_typeof(e.value) = 'string' and not v_pcs ? e.key
                         group by 1 order by 1 loop
    -- (the stack was read under its lock above and holds at least v_need: a stack of exactly that many leaves whole)
    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty <= v_need;
    if not found then
      update public.player_inventory set qty = qty - v_need where user_id = v_uid and slot = p_slot and item_id = v_item;
    end if;
  end loop;
  insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, piece_id, lands_at, intent_id)
    select v_s.id, v_uid, p_slot, e.key, e.value #>> '{}', (v_pcs->>e.key)::uuid, v_at, p_idem from jsonb_each(v_ops) e order by e.key;
  -- a piece on its way is held: nothing sells, lists, gives, breaks, carries or wears it until it lands or comes home
  update public.trait_pieces set escrow = 'hunt_equip' where user_id = v_uid and id in (select x.value::uuid from jsonb_each_text(v_pcs) x);
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
    values (v_uid, p_slot, 'equip', c_verb, 0, 0, 0, 0,
            jsonb_build_object('side', 'pending', 'session', v_s.id, 'lands_at', v_at,
              'ops', (select jsonb_agg(jsonb_build_object('slot', e.key, 'item', e.value, 'was', v_base->e.key)
                                || case when v_pcs ? e.key then jsonb_build_object('put', v_pcs->e.key) else '{}'::jsonb end order by e.key) from jsonb_each(v_ops) e)));
  update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at), version = version + 1 where id = v_s.id;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, jsonb_build_object('ok', true, 'lands_at', v_at, 'ops', v_ops, 'pieces', v_pcs), now())
    on conflict (user_id, intent_id) do nothing;
  -- RULE 11: the answer IS the hero's envelope (the bag without the pieces, the `hunt_equip` section listing them).
  return public.hr_state_of(v_uid, p_slot);
end $fn$;
comment on function public.hr_hunt_equip(integer, jsonb, uuid) is '1175-hunt-equip.sql, restated by 1490-hunt-equip-pieces.sql (Tyler 2026-12-21): a hunting hero puts on pieces from its own bag or the account''s free Trait and Signature pieces, armor freely and the weapon only for one of its type (role, range, ammo and max HP/mana never fall); each is held now and goes on at the seed horizon (hunt_equip_pending, hr_hunt_carry_land). Answers the hero''s envelope.';

-- ── §4 THE SECTION ───────────────────────────────────────────────────────────
create or replace function public.hr_hunt_equip_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- HUNT-EQUIP (1175-hunt-equip.sql): the pieces this hero put on in its hunt that have not gone on yet, each with the instant it does
  -- (the seed horizon at the press); null with none. plpgsql, not sql: hr_state_of reads every section every envelope, and PostgreSQL 17
  -- plans a SET-clause SQL body again on every call (tests/settle-budget.mjs SB-3).
  -- HUNT-PIECES (1490-hunt-equip-pieces.sql): `piece` names the account's piece on its way, null for one from the bag.
  return (select case when count(*) = 0 then null
                      else jsonb_build_object('pending', jsonb_agg(jsonb_build_object('equip_slot', p.equip_slot, 'item', p.item_id, 'piece', p.piece_id,
                             'lands_at_ms', ceil(extract(epoch from p.lands_at) * 1000)::bigint) order by p.equip_slot)) end
            from public.hunt_equip_pending p where p.user_id = p_user and p.slot = p_slot);
end $fn$;
update public.hr_state_sections set note = '1175-hunt-equip.sql, 1490-hunt-equip-pieces.sql: the pieces a hunting hero put on that go on at the seed horizon, { pending: [{ equip_slot, item, piece, lands_at_ms }] } or null' where key = 'hunt_equip';

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) grants and hygiene. (b) refusals, each moving nothing: one piece in two slots, an unknown piece, another account's, a listed one, one
-- another hero wears, a Rare of another weapon type. (c) the press: a Rare over its own plain base is held and listed, the bag untouched, its
-- Traits not yet played; it cannot be sold or worn meanwhile. (d) the landing: it is worn, its Traits are the engine's read, the plain one is
-- back in the bag, no copy of its base was made. (e) an end first: free again, never in the bag. (f) a deleted line frees it.
do $$
declare
  c_u    constant uuid := '000000c0-0000-4000-a000-0000a2e51490';
  c_o    constant uuid := '000000c0-0000-4000-a000-0000a2e51491';
  k      constant text := '000000c0-0000-4000-b000-00000014900';
  c_hunt constant text := 'mill_cellar';
  c_food constant text := 'cooked_shrimp';
  v jsonb; v_sid uuid; v_at timestamptz; v_r uuid; v_bow uuid; v_mate uuid; v_listed uuid; v_theirs uuid; v_trait text;
  mk constant text := $q$insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow)
     values ($1, 0, $2, $3, 5, 'rare', jsonb_build_array(jsonb_build_object('id', $4::text, 'rank', 1)), 'mill_cellar', 0, 1, gen_random_uuid(), 0, 1, $5) returning id$q$;
begin
  -- (a)
  if not has_function_privilege('authenticated', 'public.hr_hunt_equip(integer,jsonb,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_equip(integer,jsonb,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_equip_view(uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_carry_land()', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_equip_piece_free()', 'execute')
     or has_table_privilege('authenticated', 'public.hunt_equip_pending', 'insert') or has_table_privilege('authenticated', 'public.hunt_equip_pending', 'update')
     or has_table_privilege('authenticated', 'public.hunt_equip_pending', 'delete') then
    raise exception 'hunt-pieces §5(a): a grant is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select trait_id into v_trait from public.hr_piece_traits order by trait_id limit 1;
  begin
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u), (c_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'hunt-pieces §5') on conflict (user_id) do nothing;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-pieces §5: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u;
    delete from public.player_inventory where user_id = c_u;
    delete from public.player_equipment where user_id = c_u;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (c_u, 0, 'weapon', 'practice_sword'), (c_u, 0, 'helmet', 'bronze_helm');
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, c_food, 20);
    execute mk into v_r      using c_u, 'bronze_helm', 'helmet', v_trait, null::text;
    execute mk into v_bow    using c_u, 'practice_bow', 'weapon', v_trait, null::text;
    execute mk into v_listed using c_u, 'bronze_helm', 'helmet', v_trait, 'market';
    execute mk into v_mate   using c_u, 'bronze_helm', 'helmet', v_trait, null::text;
    execute mk into v_theirs using c_o, 'bronze_helm', 'helmet', v_trait, null::text;
    update public.trait_pieces set worn_slot = 1, worn_equip_slot = 'helmet', worn_at = now() where id = v_mate;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_enter(0, c_hunt, jsonb_build_array(jsonb_build_object('item', c_food, 'qty', 20)), 0, null, (k || '1')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-pieces §5: the probe could not enter: %', v; end if;
    v_sid := (v->'session'->>'id')::uuid;
    -- (b)
    v := public.hr_hunt_equip(0, jsonb_build_object('ring1', jsonb_build_object('piece', v_r), 'ring2', jsonb_build_object('piece', v_r)), (k || '2')::uuid);
    if v->>'error' is distinct from 'bad_ops' then raise exception 'hunt-pieces §5(b): one piece in two slots answered %', v; end if;
    v := public.hr_hunt_equip(0, jsonb_build_object('helmet', jsonb_build_object('piece', gen_random_uuid())), (k || '3')::uuid);
    if v->>'error' is distinct from 'unknown_piece' then raise exception 'hunt-pieces §5(b): an unknown piece answered %', v; end if;
    v := public.hr_hunt_equip(0, jsonb_build_object('helmet', jsonb_build_object('piece', v_theirs)), (k || '4')::uuid);
    if v->>'error' is distinct from 'unknown_piece' then raise exception 'hunt-pieces §5(b): another account''s piece answered %', v; end if;
    v := public.hr_hunt_equip(0, jsonb_build_object('helmet', jsonb_build_object('piece', v_listed)), (k || '5')::uuid);
    if v->>'error' is distinct from 'piece_escrowed' then raise exception 'hunt-pieces §5(b): a listed piece answered %', v; end if;
    v := public.hr_hunt_equip(0, jsonb_build_object('helmet', jsonb_build_object('piece', v_mate)), (k || '6')::uuid);
    if v->>'error' is distinct from 'piece_worn' then raise exception 'hunt-pieces §5(b): a piece another hero wears answered %', v; end if;
    v := public.hr_hunt_equip(0, jsonb_build_object('weapon', jsonb_build_object('piece', v_bow)), (k || '7')::uuid);
    if v->>'error' is distinct from 'hunt_weapon_type' then raise exception 'hunt-pieces §5(b): a Rare bow for a sword answered %', v; end if;
    if exists (select 1 from public.hunt_equip_pending where user_id = c_u) or exists (select 1 from public.trait_pieces where user_id = c_u and escrow = 'hunt_equip') then
      raise exception 'hunt-pieces §5(b): a refusal moved something'; end if;
    -- (c)
    v := public.hr_hunt_equip(0, jsonb_build_object('helmet', jsonb_build_object('piece', v_r)), (k || '8')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v->'hunt_equip'->'pending'->0->>'piece' is distinct from v_r::text
       or (select escrow from public.trait_pieces where id = v_r) is distinct from 'hunt_equip' or public.hr_worn_traits_of(c_u, 0) is not null then
      raise exception 'hunt-pieces §5(c): the press answered %', left(v::text, 400); end if;
    select lands_at into v_at from public.hunt_equip_pending where piece_id = v_r;
    if v_at < public.hr_hunt_seed_horizon(v_sid) or (select carry_at from public.hunt_sessions where id = v_sid) is distinct from v_at then
      raise exception 'hunt-pieces §5(c): the piece lands at %, short of the seed horizon', v_at; end if;
    v := public.hr_piece_sell(0, v_r, coalesce(public.hr_piece_store_bid('rare', 5, 1), 0), (k || '9')::uuid);
    if v->>'error' is distinct from 'piece_escrowed' then raise exception 'hunt-pieces §5(c): a piece on its way was sold: %', v; end if;
    -- (d)
    update public.hunt_sessions set settled_to = v_at where id = v_sid;
    if (select worn_slot::text || worn_equip_slot || coalesce(escrow, '-') from public.trait_pieces where id = v_r) is distinct from '0helmet-'
       or public.hr_worn_traits_of(c_u, 0) is distinct from jsonb_build_array(jsonb_build_object('id', v_trait, 'rank', 1))
       or (select qty from public.player_inventory where user_id = c_u and item_id = 'bronze_helm') is distinct from 1::bigint
       or exists (select 1 from public.hunt_equip_pending where session_id = v_sid) then
      raise exception 'hunt-pieces §5(d): the landing left the piece %, its Traits %', (select to_jsonb(t) from public.trait_pieces t where id = v_r), public.hr_worn_traits_of(c_u, 0); end if;
    -- (e), (f): the plain helm back on, then the piece on its way again: a deleted line, then an end, each frees it and puts nothing in the bag
    update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = v_r;
    v := public.hr_hunt_equip(0, jsonb_build_object('helmet', jsonb_build_object('piece', v_r)), (k || 'a')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-pieces §5(f): the press answered %', left(v::text, 200); end if;
    delete from public.hunt_equip_pending where session_id = v_sid;
    if (select escrow from public.trait_pieces where id = v_r) is not null then raise exception 'hunt-pieces §5(f): a deleted line left the piece held'; end if;
    v := public.hr_hunt_equip(0, jsonb_build_object('helmet', jsonb_build_object('piece', v_r)), (k || 'b')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-pieces §5(e): the press answered %', left(v::text, 200); end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sid;
    if (select escrow is null and worn_slot is null from public.trait_pieces where id = v_r) is distinct from true
       or (select qty from public.player_inventory where user_id = c_u and item_id = 'bronze_helm') is distinct from 1::bigint then
      raise exception 'hunt-pieces §5(e): an end first left the piece %', (select to_jsonb(t) from public.trait_pieces t where id = v_r); end if;
    raise exception using errcode = 'HR490', message = 'hunt-pieces §5 complete - rolling back';
  exception when sqlstate 'HR490' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.trait_pieces where user_id in (c_u, c_o)) or exists (select 1 from public.player_state where user_id = c_u) then
    raise exception 'hunt-pieces §5: LEAKED a probe row'; end if;
  raise notice 'hunt-pieces: a hunting hero puts on a Rare at the seed horizon; it is held on its way, plays once worn, and never leaves a copy';
end $$;
