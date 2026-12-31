-- supabase/current/hr_time_quote.sql: hr_time_quote AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_time_quote

CREATE OR REPLACE FUNCTION public.hr_time_quote(p_user uuid, p_slot integer, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  r record; v_s public.hunt_sessions%rowtype;
  v_at timestamptz; v_cur bigint; v_cap bigint; v_ceil bigint; v_block bigint; v_bought int; v_auto int; v_lv int; v_why text;
  v_up int; v_max bigint; v_off int;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql): one quote a kind. Town work is its own (hr_work_block_quote); hunting is 1058's below, with the
  -- hero's standing rule beside it (`auto`). A kind with no branch here has no quote, whatever hr_time_blocks holds.
  if p_kind = 'work' then return public.hr_work_block_quote(p_user, p_slot); end if;
  if p_kind is distinct from 'hunt' then return null; end if;
  select b.kind, b.block_min, b.per_day into r from public.hr_time_blocks b where b.kind = p_kind;
  if r.kind is null or not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  -- THE POOL'S OWN INSTANT: a hunting hero's pool lives at its session's settled_to (2026-10-23-character-premium.sql).
  select * into v_s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  v_at := coalesce(v_s.settled_to, now());
  v_cur := public.hr_stamina_of(p_user, p_slot, v_at);
  v_cap := public.hr_stamina_cap(p_user, p_slot, v_at);
  if v_cur is null or v_cap is null then return null; end if;
  v_block := r.block_min::bigint * 60000;
  v_ceil := v_cap + r.per_day::bigint * v_block;
  select count(*)::int, (count(*) filter (where l.meta->>'auto' = 'true'))::int into v_bought, v_auto
    from public.player_ledger l
   where l.user_id = p_user and l.slot = p_slot and l.kind = 'shop' and l.intent like 'time\_buy:%'
     and l.intent like 'time\_buy:' || r.kind || ':%' and l.at >= public.hr_utc_day_start(now());
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  -- HOUSE-BLOCKS (1596-house-hunting-blocks.sql): the account's largest house takes its share off the block (no house: nothing)
  select coalesce(max(hp.block_off_pm), 0) into v_off from public.player_progress pp
    join public.hr_unlocks u on u.unlock_id = pp.key and u.progress_kind = pp.kind and u.namespace = 'property'
    join public.hr_property_perks hp on hp.tier <= pp.value
   where pp.user_id = p_user and pp.period_key = '' and pp.value > 0;
  v_why := case when v_bought >= r.per_day then 'block_limit' when v_cur + v_block > v_ceil then 'stamina_full' end;
  select t.up_to, t.max_price into v_up, v_max from public.hero_time_rules t where t.user_id = p_user and t.slot = p_slot and t.kind = r.kind;
  return jsonb_build_object('kind', r.kind, 'available', v_why is null, 'why', v_why, 'at', v_at, 'ms', v_cur, 'max_ms', v_cap,
                            'ceiling_ms', v_ceil, 'block_ms', v_block, 'n', least(v_bought + 1, r.per_day), 'bought', v_bought, 'per_day', r.per_day,
                            'level', v_lv, 'price', case when v_why is null then ceil(public.hr_time_block_price(r.kind, v_lv, v_bought + 1)::numeric * (1000 - v_off) / 1000)::bigint end)
         || jsonb_build_object('auto', case when v_up is not null then jsonb_build_object('up_to', v_up, 'max_price', v_max, 'bought', v_auto) end);
end $function$;
