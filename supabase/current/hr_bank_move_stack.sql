-- supabase/current/hr_bank_move_stack.sql: hr_bank_move_stack AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_bank_move_stack

CREATE OR REPLACE FUNCTION public.hr_bank_move_stack(p_user uuid, p_slot integer, p_item text, p_qty bigint, p_dir text, p_bag_cap integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_cap    int;
  v_have   bigint;
  v_stacks int;
begin
  if p_dir = 'deposit' then
    -- ── BAG → DEPOT ─────────────────────────────────────────────────────────
    -- DEBIT the bag (this select-for-update IS the ownership check).
    select qty into v_have from public.player_inventory
      where user_id = p_user and slot = p_slot and item_id = p_item for update;
    if coalesce(v_have, 0) < p_qty then
      return jsonb_build_object('ok', false, 'error', 'insufficient_item',
        'item_id', p_item, 'have', coalesce(v_have, 0), 'need', p_qty);
    end if;
    -- THE DEPOT'S ROOM: only when this deposit adds a NEW kind to the account's room
    -- (kinds in Storage + kinds it has listed on the market, which come back here).
    -- The account's own capacity (base + storage chests), never above the fuse.
    if not public.hr_storage_room_fits(p_user, p_item) then
      v_cap := public.hr_storage_room_cap(p_user);
      v_stacks := public.hr_storage_room_used(p_user);
      return jsonb_build_object('ok', false, 'error', 'bank_full', 'cap', v_cap,
        'listed', v_stacks - (select count(*)::int from public.account_bank where user_id = p_user));
    end if;
    if v_have = p_qty then
      delete from public.player_inventory
        where user_id = p_user and slot = p_slot and item_id = p_item;
    else
      update public.player_inventory set qty = qty - p_qty
        where user_id = p_user and slot = p_slot and item_id = p_item;
    end if;
    insert into public.account_bank as b (user_id, item_id, qty, updated_at)
      values (p_user, p_item, p_qty, now())
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  else
    -- ── DEPOT → BAG ─────────────────────────────────────────────────────────
    -- DEBIT the depot (ownership check: the account's own row, locked).
    select qty into v_have from public.account_bank
      where user_id = p_user and item_id = p_item for update;
    if coalesce(v_have, 0) < p_qty then
      return jsonb_build_object('ok', false, 'error', 'insufficient_bank',
        'item_id', p_item, 'have', coalesce(v_have, 0), 'need', p_qty);
    end if;
    -- BAG STACK FUSE: mirror hr_apply's bank_cap ceiling on player_inventory
    -- stacks (bank_cap is the BAG's stack cap, per character), only when this
    -- withdraw opens a NEW bag stack.
    -- KEY-RING (2027-04-27-tower-chest.sql): a chest key withdrawn by a hero who owns a Key Ring opens no bag stack (hr_key_ring_on_bag puts
    -- it on the ring as it is written), so the fuse is not asked for it; without a ring it is a bag stack like any other.
    if not exists (select 1 from public.player_inventory
                    where user_id = p_user and slot = p_slot and item_id = p_item)
       and not (exists (select 1 from public.hr_chest_keys k where k.item_id = p_item) and public.hr_key_ring_owned(p_user, p_slot)) then
      select count(*) into v_stacks from (
        select 1 from public.player_inventory
         where user_id = p_user and slot = p_slot limit p_bag_cap + 1) s;
      if v_stacks >= p_bag_cap then
        return jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', p_bag_cap);
      end if;
    end if;
    if v_have = p_qty then
      delete from public.account_bank
        where user_id = p_user and item_id = p_item;
    else
      update public.account_bank set qty = qty - p_qty, updated_at = now()
        where user_id = p_user and item_id = p_item;
    end if;
    insert into public.player_inventory as pi (user_id, slot, item_id, qty)
      values (p_user, p_slot, p_item, p_qty)
      on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
  end if;

  -- JOURNAL: one aggregate row per move (rule 6 — never per-tick). qty carries
  -- the BAG-side signed delta (deposit removes from bag = negative); the slot is
  -- the acting character's, meta.depot says the other side is the account's.
  -- BANK-JOURNAL (2122-bank-journal.sql): a press of many stacks writes the row for all of them itself (hr_bank_move_many)
  if coalesce(current_setting('hr.bank_press', true), '') = 'on' then return null; end if;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
    values (p_user, p_slot, 'bank', 'bank_' || p_dir, p_item,
            case when p_dir = 'deposit' then -p_qty else p_qty end,
            jsonb_build_object('dir', p_dir, 'qty', p_qty, 'depot', 'account'));
  return null;
end $function$;
