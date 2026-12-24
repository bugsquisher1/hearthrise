-- ════════════════════════════════════════════════════════════════════════
-- 2340-tally-to-storage.sql — A TALLY REWARD THE BAG HAS NO ROOM FOR GOES TO STORAGE.
--   (the owner, 2026-12-24, on "Complete. Free an inventory slot to collect.": "just send it to storage if there's no room")
--
-- STATUS: supabase/migration-notes/2340-tally-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-341.
-- ORDER: after 1555-tally-daily-board.sql (hr_tally_claim, hr_tally_section) and 1540-storage-chests-apart.sql. One transaction by the apply tool;
--   never begin/commit here. EDGE: none. CLIENT: after this file (it reads a wait as Storage full too; an older
--   client ignores `stored`). 1555 applied again after this file puts the old rule back: apply this one again after it.
--
-- THE RULE. Her pick and the Daily Cache go in the bag while it has room: a stack already there, or a free slot (a kind Storage does not have yet first, then the pick). What is left
--   over goes to the account's Storage under Storage's own room rule (hr_storage_room_fits, asked for both at once: its chests, and the kinds listed on the Market).
--   With no room there either, the whole pay waits as before (`bag_full`), gold included: never half a pay, never a lost item.
--   The claim, its ledger rows (meta.to = 'storage') and the `recent` list say what went there.
-- EXPLOIT SURFACE: no new verb, argument or grant, and no client value is read. The same items, the same caps, once a claim: only where they land
--   changes, within one account. A full bag no longer holds a pay back.
-- LOCKS: hero, purse, then Storage's key TRIED (the settle's order: hr_hunt_depot_restock); hr_tally_collect waits for the key before it holds a purse.
-- COST: nothing while the bag has room. REVERSIBLE: restate the three bodies §0 pins and drop the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS: each body is the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if to_regprocedure('public.hr_storage_room_used(uuid)') is null
     or to_regprocedure('public.hr_storage_room_cap(uuid)') is null then raise exception 'PRECONDITION: 2027-01-12-market-account.sql first'; end if;
  for r in select * from (values
    ('public.hr_tally_claim(uuid,integer,uuid)', '5c188f0ac0369f4251c7ebdd87cf548e'),
    ('public.hr_tally_section(uuid,integer)', '008d78b4a6b91abd7462ef7202bd36ae'),
    ('public.hr_tally_collect(integer,uuid)', '1a8893eee975d170a07f20899fcea96e')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('TALLY-STORAGE (2340-tally-to-storage.sql' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 %; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 WHAT OF A PAY WENT TO STORAGE ──
alter table public.hero_tally_claims add column if not exists stored_items text[];
comment on column public.hero_tally_claims.stored_items is '2340-tally-to-storage.sql: the item ids of this pay that went to the account''s Storage because the bag had no slot; null: all of it went in the bag.';
-- a pay waiting on the old rule is due again; the next claim says afresh whether it must wait
update public.hero_tally_tasks set wait = null where wait = 'bag_full';

-- ── §2 THE THREE BODIES, RESTATED WHOLE ──
create or replace function public.hr_tally_claim(p_user uuid, p_slot integer, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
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
      v_stored := v_new[greatest(0, coalesce(v_cap, 0) - v_stacks) + 1 : ];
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
end $fn$;

create or replace function public.hr_tally_section(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-LESSON (1420-tally-lesson-free.sql): the day's count leaves out ordinal 0, a hero's first pay for her lesson task
  select jsonb_build_object(
    'held', coalesce((select jsonb_agg(jsonb_build_object('place', t.place, 'task', t.task_id, 'hunt', c.hunt_id,
                        'monster', c.monster_id, 'kills', t.kills, 'target', t.target, 'keep', t.keep,
                        'done', t.done_at is not null, 'done_at', t.done_at, 'wait', t.wait) order by t.place)
                        from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
                       where t.user_id = p_user and t.slot = p_slot), '[]'::jsonb),
    'paid_today', (select count(*) from public.hero_tally_claims k
                    where k.user_id = p_user and k.slot = p_slot and k.day = (now() at time zone 'UTC')::date and k.ordinal > 0),
    'per_day', cfg.paid_per_day,
    'held_max', cfg.held_max,
    'weight', (select h.weight from public.hero_tally h where h.user_id = p_user and h.slot = p_slot),
    'order', to_jsonb(coalesce((select nullif(h.slot_order, '{}'::text[]) from public.hero_tally h
                                 where h.user_id = p_user and h.slot = p_slot), cfg.slot_order)),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('claim', k.id, 'at', k.at, 'task', k.task_id, 'gold', k.gold,
                          'item', k.item_id, 'qty', k.qty, 'pick', k.pick)
                          -- TALLY-DAILY (1555-tally-daily-board.sql): the sealed cache this pay brought, said only when it did
                          || case when k.cache_item is null then '{}'::jsonb else jsonb_build_object('cache', k.cache_item) end
                          -- TALLY-STORAGE (2340-tally-to-storage.sql): the item ids of this pay that went to Storage, said only when some did
                          || case when k.stored_items is null then '{}'::jsonb else jsonb_build_object('stored', to_jsonb(k.stored_items)) end order by k.at desc)
                          from (select * from public.hero_tally_claims k
                                 where k.user_id = p_user and k.slot = p_slot and k.at > now() - interval '24 hours'
                                 order by k.at desc limit 3) k), '[]'::jsonb),
    'day_ends_at', date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '1 day')
    from public.hr_tally_config cfg where cfg.only_row
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_tally_collect(p_slot integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_uid uuid := auth.uid(); v_r jsonb; v_s public.hunt_sessions%rowtype; v_c jsonb;
begin
  -- TALLY (2026-12-23-tally-tasks.sql): the hero visits her in town and is paid what is done and due
  -- (a task finished over yesterday's cap, one her pick could not fit in the bag, one a forfeited hunt left).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('tally_collect', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('tally_collect', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, 'tally_collect');
  if v_r is not null then return public.hr_note_rejection('tally_collect', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return public.hr_note_rejection('tally_collect', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if v_s.id is not null then
    return public.hr_note_rejection('tally_collect', p_slot, jsonb_build_object('ok', false, 'error', 'tally_pays_in_town')); end if;
  -- TALLY-STORAGE (2340-tally-to-storage.sql): the account's Storage key, waited for here (hero, then Storage: hr_bank_move's order), so a press
  -- is not turned away by the account's own other Storage move; hr_tally_claim, which only tries it, then holds it.
  -- Only with a finished task: a visit with nothing due holds nothing.
  if exists (select 1 from public.hero_tally_tasks t where t.user_id = v_uid and t.slot = p_slot and t.done_at is not null) then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)); end if;
  v_c := public.hr_tally_claim(v_uid, p_slot, null);
  v_r := jsonb_build_object('ok', true, 'paid', v_c->'paid', 'wait', v_c->'wait', 'tally', public.hr_tally_section(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, 'tally_collect', jsonb_build_object('ok', true, 'paid', v_c->'paid', 'wait', v_c->'wait'), now())
    on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;

revoke all on function public.hr_tally_claim(uuid, integer, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_section(uuid, integer) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_collect(integer, uuid) from public, anon, service_role;
grant execute on function public.hr_tally_collect(integer, uuid) to authenticated;

-- ── §4 SELF-CHECK, executed and rolled back: a full bag with Storage full, then with room ──
do $chk$
declare v_u uuid := gen_random_uuid(); v jsonb; v_t text; v_c text; v_pick text; v_qty bigint; v_cap int; v_try int;
begin
  select t.task_id, t.cache_item into v_t, v_c from public.hr_tally_tasks t join public.hr_items i on i.item_id = t.cache_item order by t.ord limit 1;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot, bank_cap) values (v_u, 0, 1);
    insert into public.hero_tally (user_id, slot, weight) values (v_u, 0, 'light');
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u] where switch_id = 'tally_daily';
    v_cap := public.hr_storage_room_cap(v_u);
    -- a hero with no free slot (1: Storage is full too; 2: Storage has room)
    for v_try in 1..2 loop
      delete from public.hero_tally_tasks where user_id = v_u;
      delete from public.player_inventory where user_id = v_u;
      delete from public.account_bank where user_id = v_u;
      insert into public.player_inventory (user_id, slot, item_id, qty)
        select v_u, 0, i.item_id, 1 from public.hr_items i where i.item_id not like 'cache\_%' and i.item_id not in (select m.item_id from public.hr_tally_materials m)
           and not exists (select 1 from public.hr_chest_keys k where k.item_id = i.item_id) order by i.item_id limit 1;
      insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (v_u, 0, 1, v_t, 1);
      update public.hero_tally_tasks set kills = 1, done_at = now() where user_id = v_u;
      v_pick := public.hr_tally_held_pick(v_u, 0, v_t)->>'item'; v_qty := (public.hr_tally_held_pick(v_u, 0, v_t)->>'qty')::bigint;
      if (select h.cache_item from public.hero_tally_tasks h where h.user_id = v_u) is null then v_c := null; end if;
      if v_try = 1 then
        insert into public.account_bank (user_id, item_id, qty) select v_u, i.item_id, 1 from public.hr_items i
          where i.item_id is distinct from v_pick and i.item_id is distinct from v_c order by i.item_id limit v_cap;
        v := public.hr_tally_claim(v_u, 0, null);
        if v->>'wait' is distinct from 'bag_full' or jsonb_array_length(v->'paid') <> 0
           or (select count(*) from public.hero_tally_tasks h where h.user_id = v_u and h.wait = 'bag_full') <> 1
           or exists (select 1 from public.player_ledger l where l.user_id = v_u) then
          raise exception 'CHECK: with the bag and Storage full she paid % (want a wait and nothing moved)', v; end if;
        continue;
      end if;
      v := public.hr_tally_claim(v_u, 0, null);
      if jsonb_array_length(v->'paid') <> 1 or v->'paid'->0->'stored' is distinct from to_jsonb(array_remove(array[v_pick, v_c], null))
         or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_pick) is distinct from v_qty
         or (v_c is not null and (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_c) is distinct from 1)
         or (select count(*) from public.player_inventory i where i.user_id = v_u) <> 1
         or public.hr_tally_section(v_u, 0)->'recent'->0->'stored' is distinct from v->'paid'->0->'stored'
         or exists (select 1 from public.player_ledger l where l.user_id = v_u and l.intent like 'tally\_%' and l.meta->>'to' is distinct from 'storage') then
        raise exception 'CHECK: with a full bag her pay landed as % (want % of % and % in Storage)', v, v_qty, v_pick, v_c; end if;
      v := public.hr_tally_claim(v_u, 0, null);
      if jsonb_array_length(v->'paid') <> 0 then raise exception 'CHECK: a second ask paid again: %', v; end if;
    end loop;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
