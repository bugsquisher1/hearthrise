-- supabase/current/hr_cache_open_many.sql: hr_cache_open_many AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_cache_open_many

CREATE OR REPLACE FUNCTION public.hr_cache_open_many(p_slot integer, p_item text, p_fee bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'cache_open_many';
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_fee bigint; v_rule public.player_item_rules%rowtype; v_have bigint; v_n int; v_id uuid := gen_random_uuid();
  v_offers jsonb; v_one jsonb; v_all jsonb := '[]'::jsonb; v_items jsonb := '{}'::jsonb; v_coin bigint := 0; v_pieces jsonb := '[]'::jsonb; v_a jsonb; v_room int; v_new int;
  v_unheld int; v_put jsonb;   -- CACHE-STORAGE (2345-caches-to-storage.sql): the finds neither the bag nor Storage holds; where the picks land
begin
  -- GROUND-CACHES (1438-ground-caches.sql §5): the stack whose loot rule opens it, as many as the purse, the day and one press allow; the rule
  -- picks.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_key := 'cache_open_many:' || p_item;
  v_r := public.hr_cache_replayed(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select g.fee into v_fee from public.hr_cache_grounds g where g.item_id = p_item;
  if v_fee is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  select * into v_rule from public.player_item_rules r where r.user_id = v_uid and r.slot = p_slot and r.item_id = p_item;
  if v_rule.item_id is null or v_rule.locked or not exists (select 1 from public.hr_cache_plans p where p.plan = v_rule.loot_rule) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_plan')); end if;
  select i.qty into v_have from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item;
  if coalesce(v_have, 0) < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_cache')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  -- EVERY FEE IS PAID FROM WHAT THE PURSE HOLDS NOW, never from what a cache might pay
  v_n := least(v_have, public.hr_purse_of(v_uid) / v_fee, (select t.press_max from public.hr_cache_terms t where t.id))::int;
  if coalesce(v_n, 0) < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_gold')); end if;
  begin
    v_n := least(v_n, public.hr_cache_day_left(v_uid));
    if v_n < 1 then raise exception using errcode = 'HRC04', message = 'cache_open_many: the day is spent'; end if;
    -- CACHE-STORAGE: the locks in the account's own order (hero, day, Storage, purse), held to the end, and the fees counted from what the purse holds
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
    v_n := least(v_n, public.hr_purse_lock(v_uid) / v_fee);
    if v_n < 1 then raise exception using errcode = 'HRC07', message = 'cache_open_many: the gold went while it waited'; end if;
    -- CACHE-ROOM (2120-cache-room.sql): THE BAG COMES FIRST (the chest's rule, 1668). A cache lands at most one new kind, so only as many open as the
    -- bag surely holds by hr_apply's own room rule: a find it already holds takes no space, and a press that empties the cache's stack has that space
    select greatest(0, s.bank_cap - (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot))::int into v_room
      from public.player_state s where s.user_id = v_uid and s.slot = p_slot;
    select count(distinct c.item_id)::int into v_new from public.hr_cache_rows c where c.cache = p_item
      and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = c.item_id);
    -- CACHE-STORAGE (2345-caches-to-storage.sql; the owner, 2026-12-24): what the bag has no space for goes to the account's Storage, so its room (its key
    -- is held) counts too; hr_room_split sends the kinds Storage holds there first, so only a find neither holds needs a space
    if least(v_n, v_new) - (case when v_n = v_have then 1 else 0 end) > v_room then
      v_room := v_room + greatest(0, public.hr_storage_room_cap(v_uid) - public.hr_storage_room_used(v_uid));
      select count(distinct c.item_id)::int into v_unheld from public.hr_cache_rows c where c.cache = p_item
        and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = c.item_id)
        and not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = c.item_id);
      if least(v_n, v_unheld) - (case when v_n = v_have then 1 else 0 end) > v_room then v_n := v_room; end if;
    end if;
    if v_n < 1 then raise exception using errcode = 'HRC05', message = 'cache_open_many: no room'; end if;
    -- and the day's inflow limits (hr_apply's), for the most these caches could hold
    v_a := public.hr_day_budget_check(v_uid, p_slot, v_n * (select greatest(0, g.coin - g.fee) from public.hr_cache_grounds g where g.item_id = p_item), 0,
                                      v_n * (select max(c.qty) from public.hr_cache_rows c where c.cache = p_item), 0);
    if v_a is not null then raise exception using errcode = 'HRC06', message = 'cache_open_many: the day''s inflow is spent'; end if;
    for i in 1 .. v_n loop
      v_offers := public.hr_cache_draw(v_uid, p_slot, p_item);
      select x.o into v_one from jsonb_array_elements(v_offers) x(o) left join public.hr_cache_plans p on p.plan = v_rule.loot_rule and p.kind = x.o->>'kind'
       order by (x.o->>'kind' = 'trait') desc, p.n limit 1;
      v_all := v_all || jsonb_build_array(jsonb_build_object('offers', v_offers, 'took', v_one));
      if v_one->>'kind' = 'trait' then
        perform public.hr_cache_piece(v_uid, p_slot, p_item, v_one, v_id, i);
        v_pieces := v_pieces || jsonb_build_array(v_one - 'kind');
      elsif v_one->>'kind' = 'coin' then v_coin := v_coin + (v_one->>'qty')::bigint;
      else v_items := v_items || jsonb_build_object(v_one->>'item', coalesce((v_items->>(v_one->>'item'))::bigint, 0) + (v_one->>'qty')::bigint); end if;
    end loop;
    update public.cache_days set opened = opened + v_n where user_id = v_uid;
    -- CACHE-STORAGE: the split, Storage's part written and journalled here (inside the day's budget), the bag's part through hr_apply
    v_put := public.hr_room_split(v_uid, p_slot, v_items, case when v_n = v_have then 1 else 0 end);
    if v_put is null then raise exception using errcode = 'HRC05', message = 'cache_open_many: the room counted above is gone'; end if;
    v_a := public.hr_storage_land(v_uid, p_slot, v_put->'storage', 'shop', v_key, jsonb_build_object('reason', c_verb, 'cache', p_item, 'opening', v_id));
    if v_a is not null then raise exception using errcode = 'HRC01', message = 'cache_open_many: hr_storage_land refused'; end if;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem, jsonb_build_object(
             'gold', v_coin - v_n * v_fee, 'items', (v_put->'bag') || jsonb_build_object(p_item, -v_n),
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', p_item, 'n', v_n, 'plan', v_rule.loot_rule, 'fee', v_fee, 'coin', v_coin,
                                                                      'opening', v_id, 'opened', v_all))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_open_many: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_open_many: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
    when sqlstate 'HRC05' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full'));
    when sqlstate 'HRC06' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false, 'error', 'daily_budget'));
    when sqlstate 'HRC07' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_gold'));
    when sqlstate 'HRC04' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap'));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot),
    'opened', jsonb_build_object('item', p_item, 'n', v_n, 'fee', v_n * v_fee, 'items', v_items, 'coin', v_coin, 'pieces', v_pieces, 'left', v_have - v_n)
      || case when v_put->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_put->'storage') else '{}'::jsonb end);
end $function$;
