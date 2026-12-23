-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1824-return-lamplighters-wand.sql — ONE LAMPLIGHTER'S WAND BACK TO THE ACCOUNT SELL SPARE GEAR TOOK IT FROM
--
-- STATUS: supabase/migration-notes/1824-return-lamplighters-wand.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-268.
-- ORDER: none. It reads and writes rows of tables live since long before, and moves no function: it can be applied on its own, before or after anything.
--
-- WHO SAID SO: CLAUDE.md §2 forbids changing a real player's belongings. The owner made this one exception on 2026-12-23 ("yes", asked by name about this
--   wand). It covers this wand and nothing else.
--
-- WHAT HAPPENED (read from the journal): 2026-12-20 14:51:03 UTC a Great Hearth chest gave the hero in seat 2 one lamplighters_wand. 29 seconds later one
--   press of Sell Spare Gear sold it with two other pieces: ledger row 655844, 181 gold in all, 57 of it for the wand. The account has had none since.
-- WHAT IT DOES: puts one lamplighters_wand in that account's Storage and journals it. A wand is a plain item with no rolls of its own, so one of it is the
--   same wand. Storage, never the bag: every hero of the account reaches it, and a full bag cannot refuse it (an expired Market listing comes home the same way).
-- WHAT IT DOES NOT: the 57 gold stays with the player (taking it back could meet an empty purse, and the sale was not their choice). The two adept_body
--   pieces of the same press stay sold. No table, function, grant or price moves.
-- WHOM: named by the sale's own ledger row, every part of it checked (id, time, intent, one wand out). No account id or player name stands here. On a database
--   without that row (the replay, a copy) it does nothing.
-- ONCE: the return's own ledger row names the sale. Under the account's Storage lock, the file does nothing when that row is there. The journal is
--   append-only and is pruned oldest first, so the sale's row is always gone before the return's: once the return is forgotten there is nothing left to return.
-- UNDO: hr_bank_move and the shop can take the wand away like any other; nothing else to undo.
-- ════════════════════════════════════════════════════════════════════════
do $return$
declare
  c_item constant text := 'lamplighters_wand';
  c_sale constant bigint := 655844;
  c_at constant timestamptz := '2026-12-20 14:51:32.823379+00';
  c_sold constant text := 'vendor_sell_many:3:cadaca3bb113f4a9';
  c_back constant text := 'item_return:655844:lamplighters_wand';
  v_user uuid; v_slot integer; v_had bigint; v_gold bigint;
begin
  select l.user_id, l.slot into v_user, v_slot from public.player_ledger l
   where l.id = c_sale and l.at = c_at and l.kind = 'shop' and l.intent = c_sold
     and l.meta->'delta'->'i'->>c_item = '-1' and l.meta->'lines'->c_item = '[1, 57]'::jsonb;
  if v_user is null then raise notice 'item_return: the sale is not in this journal, nothing to return'; return; end if;

  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_user::text, 0));   -- the account's Storage lock, as every other writer of it
  if exists (select 1 from public.player_ledger l where l.user_id = v_user and l.intent = c_back) then
    raise notice 'item_return: already returned, nothing done'; return; end if;
  if not exists (select 1 from public.hr_items i where i.item_id = c_item) then raise exception 'item_return: % is not in the catalogue', c_item; end if;

  select coalesce((select b.qty from public.account_bank b where b.user_id = v_user and b.item_id = c_item), 0),
         (select w.gold from public.account_wallet w where w.user_id = v_user) into v_had, v_gold;
  insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (v_user, c_item, 1, now())
    on conflict (user_id, item_id) do update set qty = b.qty + 1, updated_at = now();
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values (v_user, v_slot, 'admin', c_back, c_item, 1, 0, 0, 0, 1, 0,
      jsonb_build_object('reason', 'sell_spare_gear', 'returned', 'storage', 'sale', c_sale, 'sold_at', c_at, 'gold_kept', 57));

  if (select b.qty from public.account_bank b where b.user_id = v_user and b.item_id = c_item) is distinct from v_had + 1
     or (select count(*) from public.player_ledger l where l.user_id = v_user and l.intent = c_back) <> 1
     or (select w.gold from public.account_wallet w where w.user_id = v_user) is distinct from v_gold then
    raise exception 'item_return: Storage, the journal or the purse is not as it should be, nothing kept'; end if;
  raise notice 'item_return: one % is in the account''s Storage', c_item;
end $return$;
