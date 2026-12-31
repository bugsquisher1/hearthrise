-- supabase/current/hr_tally_claim.sql: hr_tally_claim AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_tally_claim

CREATE OR REPLACE FUNCTION public.hr_tally_claim(p_user uuid, p_slot integer, p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_cfg public.hr_tally_config%rowtype;
  v_day date := (now() at time zone 'UTC')::date;
  v_n int; v_r record; v_pick jsonb; v_id uuid; v_cap int; v_stacks int; v_purse bigint;
  v_paid jsonb := '[]'::jsonb; v_why text;
  v_o record; v_released jsonb := '[]'::jsonb; v_freed boolean := false; v_lesson text; v_free boolean;
  v_cache text; v_new text[]; v_stored text[];
begin
  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): an open task on a ground the hero has outgrown (the door's rule, hr_tally_outgrown) is let go
  -- here, journalled (tally_release:<task>) and said (`released`); a finished one there is still paid, a kept one not taken again.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11): a place this pay or let-go frees (a task paid and not kept, or
  -- let go) goes to the hero's standing takes (hr_tally_own_land) once every kept task is taken again in its own place: Repeat goes
  -- first. A paid task's own standing take is spent with it, so the freed place never takes the same task again.
  -- TALLY-LESSON (1420-tally-lesson-free.sql): the board's first task (the lowest ord: the Cellar's rats, every hero's lesson) takes none of
  -- the day's pays the first time this hero is ever paid for it. Its claim is ordinal 0, which the day's count leaves out.
  -- TALLY-DAILY (1555-tally-daily-board.sql): a task taken on a day its ground pays a sealed cache pays that cache too, ONE a hero a UTC day (the first such
  -- pay of the day; a later one pays its gold and her pick). The cache is the take's (hr_tally_task_terms), its own journal row
  -- (tally_cache:<task>) and its column on the claim.
  -- TALLY-STORAGE (2340-tally-to-storage.sql; the owner, 2026-12-24: "just send it to storage if there's no room"): what the bag has no slot for goes to the
  -- account's Storage, the bag's last slot going to a kind Storage does not have yet, her pick before the cache; the claim and the paid row name it (stored_items). Only with Storage full too
  -- does the whole pay wait (bag_full). The Storage key is TRIED and a held Storage row is not waited for (the settle calls this under other
  -- heroes' locks and the purses): busy, the pay waits for the next ask and nothing is written. hr_tally_collect holds the key before it calls.
  select * into v_cfg from public.hr_tally_config where only_row;
  select q.task_id into v_lesson from public.hr_tally_tasks q order by q.ord limit 1;
  if not found then return jsonb_build_object('paid', v_paid, 'wait', 'catalogue_missing'); end if;
  for v_o in select t.place, t.task_id, t.kills, t.target, c.hunt_id
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is null
                and exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = c.hunt_id and g.ends_at_level is not null)
              order by t.place for update of t loop
    continue when not public.hr_tally_outgrown(p_user, p_slot, v_o.hunt_id);
    delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_o.place;
    v_freed := true;
    perform public.hr_tally_journal(p_user, p_slot, 'tally_release:' || v_o.task_id, jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id,
      'kills', v_o.kills, 'target', v_o.target, 'why', 'outgrown'));
    v_released := v_released || jsonb_build_array(jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id, 'kills', v_o.kills, 'target', v_o.target));
  end loop;
  select count(*) into v_n from public.hero_tally_claims k where k.user_id = p_user and k.slot = p_slot and k.day = v_day and k.ordinal > 0;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): the gold is the held task's, frozen at its take
  for v_r in select t.place, t.task_id, t.kills, t.keep, c.hunt_id, t.gold, c.target as now_target,
                    (select i.item_id from public.hr_items i where i.item_id = t.cache_item) as cache_item   -- a cache cut since the take is never paid
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is not null
              order by t.done_at, t.place for update of t loop
    v_free := v_r.task_id = v_lesson and not exists (select 1 from public.hero_tally_claims k
                where k.user_id = p_user and k.slot = p_slot and k.task_id = v_lesson);
    if not v_free and v_n >= v_cfg.paid_per_day then v_why := 'cap'; continue; end if;
    v_pick := public.hr_tally_held_pick(p_user, p_slot, v_r.task_id);   -- TALLY-TERMS (1131): a material is the take's
    if v_pick is null then v_why := coalesce(v_why, 'catalogue_missing'); continue; end if;
    v_cache := case when not exists (select 1 from public.hero_tally_claims k where k.user_id = p_user and k.slot = p_slot
                                       and k.day = v_day and k.cache_item is not null) then v_r.cache_item end;
    -- THE BAG: a new stack needs a slot (a stack already held always takes more).
    v_new := array(select n.item from (values (1, v_pick->>'item'), (2, nullif(v_cache, v_pick->>'item'))) n(ord, item)
                    where n.item is not null
                      and not exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot and i.item_id = n.item)
                    -- a kind Storage already has a place for goes last, so the bag's slots are left to what may have none there
                    order by exists (select 1 from public.account_bank a where a.user_id = p_user and a.item_id = n.item)
                          or exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = n.item), n.ord);
    v_stored := '{}';
    if cardinality(v_new) > 0 then
      select count(*) into v_stacks from (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                            limit coalesce(v_cap, 0) + 1) s;
      -- CARRY-ON-ROOM (2341-carry-on-tally-room.sql): less the spaces Carry On keeps for the start it is making
      v_stored := v_new[greatest(0, coalesce(v_cap, 0) - v_stacks - coalesce(nullif(current_setting('hr.tally_spare', true), ''), '0')::int) + 1 : ];
    end if;
    -- STORAGE: what is left over, every kind of it or none.
    if cardinality(v_stored) > 0 then
      if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then v_why := 'storage_busy'; continue; end if;
      if (select count(*) from public.account_bank a where a.user_id = p_user and a.item_id = any (v_stored))
         <> (select count(*) from (select 1 from public.account_bank a where a.user_id = p_user and a.item_id = any (v_stored) for update skip locked) h) then
        v_why := 'storage_busy'; continue; end if;
      if public.hr_storage_room_used(p_user)
            + (select count(*) from unnest(v_stored) x(item)
                where not exists (select 1 from public.account_bank a where a.user_id = p_user and a.item_id = x.item)
                  and not exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = x.item))
            > greatest(public.hr_storage_room_cap(p_user), public.hr_storage_room_used(p_user)) then
        update public.hero_tally_tasks set wait = 'bag_full' where user_id = p_user and slot = p_slot and place = v_r.place;
        v_why := 'bag_full';
        continue;
      end if;
    end if;
    if not v_free then v_n := v_n + 1; end if;
    insert into public.hero_tally_claims (user_id, slot, day, ordinal, task_id, hunt_id, kills, gold, pick, item_id, qty, session_id, cache_item, stored_items)
      values (p_user, p_slot, v_day, case when v_free then 0 else v_n end, v_r.task_id, v_r.hunt_id, v_r.kills, v_r.gold, v_pick->>'pick', v_pick->>'item',
              (v_pick->>'qty')::int, p_session, v_cache, nullif(v_stored, '{}'))
      returning id into v_id;
    if v_pick->>'pick' = 'piece' then
      insert into public.hero_tally_given (user_id, slot, item_id, task_id, claim_id) values (p_user, p_slot, v_pick->>'item', v_r.task_id, v_id);
    end if;
    if v_pick->>'item' = any (v_stored) then
      insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (p_user, v_pick->>'item', (v_pick->>'qty')::int, now())
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    else
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_pick->>'item', (v_pick->>'qty')::int)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
    end if;
    v_purse := public.hr_purse_move(p_user, v_r.gold, 0);
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, qty_in, meta, session_id, purse, gold_kind)
      values (p_user, p_slot, 'hunt', 'tally_pay:' || v_r.task_id, v_pick->>'item', (v_pick->>'qty')::int, v_r.gold, v_r.gold,
              (v_pick->>'qty')::int,
              jsonb_build_object('reason', 'tally', 'claim', v_id, 'task', v_r.task_id, 'hunt', v_r.hunt_id, 'kills', v_r.kills,
                                 'pick', v_pick->>'pick', 'day', v_day, 'ordinal', case when v_free then 0 else v_n end, 'kept', v_r.keep)
                || case when v_pick->>'item' = any (v_stored) then jsonb_build_object('to', 'storage') else '{}'::jsonb end,
              p_session, v_purse, 'tally');
    if v_cache is not null then
      if v_cache = any (v_stored) then
        insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (p_user, v_cache, 1, now())
          on conflict (user_id, item_id) do update set qty = b.qty + 1, updated_at = now();
      else
        insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_cache, 1)
          on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
      end if;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta, session_id)
        values (p_user, p_slot, 'hunt', 'tally_cache:' || v_r.task_id, v_cache, 1, 0, 1,
                jsonb_build_object('reason', 'tally', 'claim', v_id, 'task', v_r.task_id, 'hunt', v_r.hunt_id, 'day', v_day)
                || case when v_cache = any (v_stored) then jsonb_build_object('to', 'storage') else '{}'::jsonb end, p_session);
    end if;
    -- TALLY-OUTGROWN: a kept task is taken again only on a ground the hero has not outgrown
    if v_r.keep and not public.hr_tally_outgrown(p_user, p_slot, v_r.hunt_id) then
      update public.hero_tally_tasks set kills = 0, target = v_r.now_target, taken_at = now(), done_at = null, wait = null
       where user_id = p_user and slot = p_slot and place = v_r.place;
    else
      delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_r.place;
      delete from public.hero_tally_asks a where a.user_id = p_user and a.slot = p_slot and a.task_id = v_r.task_id and a.from_user = p_user;
      v_freed := true;
    end if;
    v_paid := v_paid || jsonb_build_array(jsonb_build_object('claim', v_id, 'task', v_r.task_id, 'gold', v_r.gold,
                'item', v_pick->>'item', 'qty', (v_pick->>'qty')::int, 'pick', v_pick->>'pick')
                || case when v_cache is null then '{}'::jsonb else jsonb_build_object('cache', v_cache) end
                || case when cardinality(v_stored) = 0 then '{}'::jsonb else jsonb_build_object('stored', to_jsonb(v_stored)) end);
  end loop;
  if v_freed then perform public.hr_tally_own_land(p_user, p_slot); end if;
  -- The hero's envelope version moves with its bag and its tally (the client keeps the newest it has read).
  if jsonb_array_length(v_paid) > 0 or jsonb_array_length(v_released) > 0 then
    update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;
  end if;
  return jsonb_build_object('paid', v_paid, 'wait', v_why)
      || case when jsonb_array_length(v_released) > 0 then jsonb_build_object('released', v_released) else '{}'::jsonb end;
end $function$;
