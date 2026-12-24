-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1971-bag-supplies-to-storage.sql — THE FOOD AND DRINK ALREADY IN BAGS GO TO STORAGE, ONCE
--   (feat/shared-supplies, 2026-12-23; the third part of what the owner approved for his review, 22:52Z).
--
-- STATUS: supabase/migration-notes/1971-bag-supplies-to-storage.sql.json (STAGED: the owner reviews it first).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): docs/design/redesign/13-security-list.md S-290.
-- ORDER: after 1970-supplies-home-to-storage.sql (its rule, for what earlier hunts brought home). One transaction; never begin/commit.
--
-- WHAT MOVES: every stack of a hero's own food or drink (hr_hunt_supplies, heal and mana) in a bag, to that account's Storage, by hr_bank_move_stack (one
--   bank_deposit row a stack). WHAT STAYS, as in 1970: a locked stack; arrows, bolts, whetstones and runes; a new kind Storage
--   has no room for. A hunt's own bag is not touched: a hero that is out keeps what it carries. Nothing is made, lost or priced.
-- ONCE: hr_hunt_supplies_home's comment records that this ran, so a second apply moves nothing (a stack a player put in a bag since is theirs).
-- LOCKS: an account at a time in id order, its heroes in slot order (the settle's order), then its Storage key: character before Storage, as
--   every verb. All are held to the commit (about 3 ms an account): apply at a quiet minute; a party start across accounts locks in seat
--   order and can deadlock with it, which rolls one side back whole: apply again. EXPLOIT SURFACE: none (no verb, no client value). EDGE-ORDER: either. CLIENT: either.
-- REVERSIBLE: no data is lost; a stack is one Withdraw away, and its bank_deposit rows say which hero held it.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare
  v_u     record;
  v_r     record;
  v_moved int := 0;
  v_left  int := 0;
  v_was   numeric;
  v_is    numeric;
  v_locks bigint;
  v_room  bigint;
begin
  if to_regprocedure('public.hr_hunt_supplies_home(uuid)') is null then
    raise exception '1971 PRECONDITION: 1970-supplies-home-to-storage.sql has not run'; end if;
  if coalesce(obj_description('public.hr_hunt_supplies_home(uuid)'::regprocedure, 'pg_proc'), '') like '%1971-bag-supplies-to-storage.sql ran%' then
    raise notice '1971: already ran, nothing moved'; return; end if;
  -- LOCK ROOM (security review 2026-12-23): one lock a hero and one an account stand to the commit, in the table every player's transaction shares. More
  -- than a quarter of it and nothing moves: a player's own press could fail for want of a lock. Then this has to be cut into batches first.
  select count(*) + count(distinct ps.user_id) into v_locks from public.player_state ps
   where exists (select 1 from public.player_inventory i join public.hr_hunt_supplies q on q.item_id = i.item_id
                  where i.user_id = ps.user_id and i.qty > 0 and q.kind in ('heal', 'mana'));
  v_room := current_setting('max_locks_per_transaction')::bigint * (current_setting('max_connections')::bigint + current_setting('max_prepared_transactions')::bigint) / 4;
  if v_locks > v_room then
    raise exception '1971: % locks to hold, over the % this may take at once; move the accounts in batches', v_locks, v_room; end if;
  for v_u in select distinct i.user_id from public.player_inventory i join public.hr_hunt_supplies q on q.item_id = i.item_id
              where i.qty > 0 and q.kind in ('heal', 'mana') order by i.user_id loop
    for v_r in select ps.slot from public.player_state ps where ps.user_id = v_u.user_id order by ps.slot loop
      perform public.hr_hunt_lock(v_u.user_id, v_r.slot);
    end loop;
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_u.user_id::text, 0));
    v_was := (select coalesce(sum(x.qty), 0) from (select i.qty from public.player_inventory i where i.user_id = v_u.user_id
                                                   union all select a.qty from public.account_bank a where a.user_id = v_u.user_id) x);
    for v_r in select i.slot, i.item_id, i.qty from public.player_inventory i join public.hr_hunt_supplies q on q.item_id = i.item_id
                where i.user_id = v_u.user_id and i.qty > 0 and q.kind in ('heal', 'mana')
                  and not public.hr_item_locked(i.user_id, i.slot, i.item_id) order by i.slot, i.item_id loop
      if public.hr_bank_move_stack(v_u.user_id, v_r.slot, v_r.item_id, v_r.qty, 'deposit', 0) is null then v_moved := v_moved + 1;
      else v_left := v_left + 1; end if;
    end loop;
    v_is := (select coalesce(sum(x.qty), 0) from (select i.qty from public.player_inventory i where i.user_id = v_u.user_id
                                                  union all select a.qty from public.account_bank a where a.user_id = v_u.user_id) x);
    if v_is is distinct from v_was then raise exception '1971: an account held % items and holds % after the move', v_was, v_is; end if;
    -- SELF-CHECK (CLAUDE.md §4), under this account's locks (players are on: another account's bag may gain food meanwhile, and keeps it):
    -- what is left in its bags is locked, or its Storage has no room for the kind
    if exists (select 1 from public.player_inventory i join public.hr_hunt_supplies q on q.item_id = i.item_id
                where i.user_id = v_u.user_id and i.qty > 0 and q.kind in ('heal', 'mana') and not public.hr_item_locked(i.user_id, i.slot, i.item_id)
                  and public.hr_storage_room_fits(i.user_id, i.item_id)) then
      raise exception '1971: food or drink Storage has room for is still in an account''s bag'; end if;
  end loop;
  comment on function public.hr_hunt_supplies_home(uuid) is '1970-supplies-home-to-storage.sql. 1971-bag-supplies-to-storage.sql ran: the food and drink already in bags went to Storage once.';
  raise notice '1971: % stacks moved to Storage, % left in bags for want of room', v_moved, v_left;
end $mig$;
