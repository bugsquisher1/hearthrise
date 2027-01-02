-- supabase/current/hr_work_block_quote.sql: hr_work_block_quote AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_work_block_quote

CREATE OR REPLACE FUNCTION public.hr_work_block_quote(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_block bigint; v_per int; v_day date; v_ms bigint; v_today date := (now() at time zone 'utc')::date;
  v_used bigint; v_base bigint; v_bought int; v_auto int; v_cap bigint; v_room bigint; v_lv int; v_why text; v_up int; v_max bigint;
  j public.trade_jobs%rowtype; v_full jsonb; v_to timestamptz; v_fold jsonb;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql): THE NEXT BOUGHT BLOCK OF TOWN WORK, as the server prices it, or why there is none. A block raises
  -- TODAY's cap (1059: hr_work_extra_ms counts today's blocks on today only), so it is sold only while today can use it whole: what is
  -- left of today's work plus the block must fit before the server's midnight (`day_ending`).
  select b.block_min::bigint * 60000, b.per_day into v_block, v_per from public.hr_time_blocks b where b.kind = 'work';
  if v_block is null then return null; end if;
  select ps.work_day, ps.work_ms into v_day, v_ms from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  v_used := case when v_day = v_today then coalesce(v_ms, 0) else 0 end;
  v_base := public.hr_work_base_ms(p_user, p_slot);
  select count(*)::int, (count(*) filter (where l.meta->>'auto' = 'true'))::int into v_bought, v_auto
    from public.player_ledger l
   where l.user_id = p_user and l.slot = p_slot and l.kind = 'shop' and l.intent like 'time\_buy:%'
     and l.intent like 'time\_buy:work:%' and l.at >= public.hr_utc_day_start(now());
  v_cap := v_base + v_bought * v_block;
  -- WORK-WHILE-WORKING (3390-work-time-while-working.sql): a job is charged when it ends, so what the open one has worked so far is folded on here,
  -- as its settle would charge it this instant (hr_trade_job_close): from its start to now, never past its own end or the day's stop.
  select * into j from public.trade_jobs t where t.user_id = p_user and t.slot = p_slot and t.settled_at is null;
  if found then
    v_full := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, 1000000000000);
    v_to := least(now(), greatest(j.started_at, least(j.started_at + coalesce((v_full->>'spent_ms')::bigint, 0) * interval '1 millisecond',
                                                      coalesce(public.hr_trade_work_stop(p_user, p_slot, j.started_at), j.ends_at))));
    v_fold := public.hr_work_fold(v_day, v_ms, j.started_at, v_to, v_base, v_bought * v_block, v_today);
    if (v_fold->>'day')::date = v_today then v_used := greatest(v_used, (v_fold->>'used_ms')::bigint); end if;
  end if;
  v_room := floor(extract(epoch from (public.hr_utc_day_start(now()) + interval '1 day' - now())) * 1000)::bigint;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  v_why := case when v_bought >= v_per then 'block_limit'
                when greatest(0, v_cap - v_used) + v_block > v_room then 'day_ending' end;
  select r.up_to, r.max_price into v_up, v_max from public.hero_time_rules r where r.user_id = p_user and r.slot = p_slot and r.kind = 'work';
  return jsonb_build_object('kind', 'work', 'available', v_why is null, 'why', v_why, 'at', now(), 'block_ms', v_block,
                            'n', least(v_bought + 1, v_per), 'bought', v_bought, 'per_day', v_per, 'level', v_lv,
                            'cap_ms', v_cap, 'used_ms', v_used, 'left_ms', greatest(0, v_cap - v_used), 'room_ms', v_room,
                            'price', case when v_why is null then public.hr_time_block_price('work', v_lv, v_bought + 1) end,
                            'auto', case when v_up is not null then jsonb_build_object('up_to', v_up, 'max_price', v_max, 'bought', v_auto) end);
end $function$;
