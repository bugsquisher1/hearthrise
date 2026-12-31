-- supabase/current/hr_hunt_depot_topup.sql: hr_hunt_depot_topup AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_depot_topup

CREATE OR REPLACE FUNCTION public.hr_hunt_depot_topup(p_uid uuid, p_slot integer, p_session uuid, p_bag jsonb, p_pre jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): each own item the bar names (hr_hunt_restock_items) whose pack line (p_bag, after
-- 1127's draw) is under its low mark is topped up to its fill mark: Storage -> bag (hr_bank_move_stack: locked, fused, bank_withdraw) and
-- onto the line, which the door's pack then moves into the hunt. Never Storage another hero of this press still has to draw (hr.depot_share),
-- never a new line past bag_lines, never a line past 100,000. A door whose Storage a press withdrew itself (p_pre an empty entry: Carry on)
-- is left alone. Answers the bag to pack.
declare
  v_lines int := coalesce(public.hr_hunt_limit('bag_lines'), 0);
  v_bag   jsonb := case when jsonb_typeof(p_bag) = 'array' then p_bag else '[]'::jsonb end;
  v_g     jsonb;
  v_back  jsonb;
  v_held  jsonb;
  v_cap   int;
  v_r     record;
  v_need  jsonb;
  v_have  bigint;
  v_stock bigint;
  v_take  bigint;
  v_line  bigint;
  v_i     int;
begin
  if jsonb_typeof(p_pre) = 'object' and p_pre = '{}'::jsonb then return v_bag; end if;
  if not exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id
                  where b.user_id = p_uid and b.qty > 0) then return v_bag; end if;
  -- a training yard spends no supplies: nothing to carry there
  if exists (select 1 from public.hunt_sessions h join public.hr_training_grounds t on t.hunt_id = h.hunt_id where h.id = p_session) then
    return v_bag; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_uid::text, 0)) then return v_bag; end if;
  -- what this transaction's split still holds back for the press's other heroes of this account (1132's v_back)
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  select coalesce(jsonb_object_agg(x.item, x.n), '{}'::jsonb) into v_back
    from (select i.key as item, sum(floor((i.value #>> '{}')::numeric))::bigint as n
            from jsonb_each(case when jsonb_typeof(v_g) = 'object' and jsonb_typeof(v_g->(p_uid::text)) = 'object' then v_g->(p_uid::text) else '{}'::jsonb end) s
            cross join lateral jsonb_each(case when jsonb_typeof(s.value) = 'object' then s.value else '{}'::jsonb end) i
           where jsonb_typeof(i.value) = 'number' group by i.key) x;
  select coalesce(jsonb_object_agg(l->>'item', (l->>'qty')::bigint), '{}'::jsonb) into v_held
    from jsonb_array_elements(v_bag) l where jsonb_typeof(l) = 'object' and jsonb_typeof(l->'qty') = 'number';
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  for v_r in select i.item_id, i.per_hour from public.hr_hunt_restock_items(p_uid, p_slot, v_held) i order by i.item_id loop
    -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): a food or drink is the share's (hr_hunt_storage_draw drew it), never topped up here
    continue when exists (select 1 from public.hr_hunt_supplies q where q.item_id = v_r.item_id and q.kind in ('heal', 'mana'));
    v_have := coalesce((v_held->>v_r.item_id)::bigint, 0);
    -- the marks: the hero's record, else the most the bar can spend of it by the server's data (the Security review of S-81, row 4)
    v_need := public.hr_hunt_restock_need(p_uid, p_slot, p_session, v_r.item_id, v_r.per_hour);
    continue when v_need is null or v_have >= (v_need->>'low')::bigint;
    v_stock := coalesce((select a.qty from public.account_bank a where a.user_id = p_uid and a.item_id = v_r.item_id), 0)
               - coalesce((v_back->>v_r.item_id)::bigint, 0);
    v_take := least((v_need->>'fill')::bigint - v_have, v_stock, 100000 - v_have);
    continue when v_take <= 0;
    v_line := null; v_i := null;
    select (x.e->>'qty')::bigint, (x.n - 1)::int into v_line, v_i
      from jsonb_array_elements(v_bag) with ordinality x(e, n) where x.e->>'item' = v_r.item_id limit 1;
    continue when v_line is null and jsonb_array_length(v_bag) >= v_lines;
    continue when public.hr_bank_move_stack(p_uid, p_slot, v_r.item_id, v_take, 'withdraw', coalesce(v_cap, 0)) is not null;
    v_bag := case when v_line is null then v_bag || jsonb_build_array(jsonb_build_object('item', v_r.item_id, 'qty', v_take))
                  else jsonb_set(v_bag, array[v_i::text, 'qty'], to_jsonb(v_line + v_take)) end;
    v_held := v_held || jsonb_build_object(v_r.item_id, v_have + v_take);
  end loop;
  return v_bag;
end $function$;
