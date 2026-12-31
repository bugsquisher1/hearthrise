-- supabase/current/hr_hunt_after_trade_start.sql: hr_hunt_after_trade_start AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_after_trade_start

CREATE OR REPLACE FUNCTION public.hr_hunt_after_trade_start(p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_amt bigint;
  v_s public.hunt_sessions%rowtype; v_j jsonb; v_q jsonb; v_r jsonb; v_done jsonb; v_why text; v_n int; v_gold bigint;
  v_sub text; v_claims text;
  v_key constant uuid := md5('hunt_after_trade:' || p_session::text)::uuid;
begin
  -- STAMINA-TO-WORK (1575-stamina-to-work.sql)
  select * into v_s from public.hunt_sessions where id = p_session for update;
  if not found or v_s.after_done->>'state' is distinct from 'pending' or v_s.after_done->>'kind' is distinct from 'trade_job' then return null; end if;
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_s.user_id and h.slot = v_s.slot and h.entered_at > v_s.entered_at)
     or coalesce((select ps.active_kind from public.player_state ps where ps.user_id = v_s.user_id and ps.slot = v_s.slot), 'gone') <> 'idle'
     or exists (select 1 from public.trade_jobs t where t.user_id = v_s.user_id and t.slot = v_s.slot and t.started_at > v_s.ended_at) then
    v_why := 'moved_on';
  elsif (v_s.after_done->>'at')::timestamptz > now() then
    return jsonb_build_object('state', 'pending', 'why', 'walking');
  else
    v_j := public.hr_hunt_after_trade(v_s.user_id, v_s.slot);
    if v_j is null then v_why := 'none';
    else
      -- as many sets as last time, or the most the day, the time left, the goods and the purse allow (the jobs list's own row)
      v_q := public.hr_trade_quotes_of(v_s.user_id, v_s.slot, v_j->>'id')->0;
      -- WORK-AMOUNTS (1645-work-amounts.sql): an exact amount again, or the most goods the same row allows
      v_amt := case when v_j ? 'amount' and v_q ? 'order' then coalesce(least((v_j->>'amount')::bigint, (v_q #>> '{order,max}')::bigint), 0) end;
      -- EARLY-GOODS (2392-early-goods-orders.sql): in whole lots of the recipe as it is now, at least one
      if v_amt > 0 then v_amt := greatest(v_amt - v_amt % greatest(1, coalesce((v_q #>> '{order,lot}')::bigint, 1)), coalesce((v_q #>> '{order,lot}')::bigint, 1)); end if;
      v_q := case when v_amt is null then v_q->'quote' else v_q->'order' end;
      if v_q is null then v_why := 'gone';
      elsif coalesce(v_q->>'ok', 'false') <> 'true' then v_why := coalesce(v_q->>'error', 'refused');
      else
        v_n := least((v_j->>'left')::int, (v_q->>'count')::int);
        v_q := case when v_amt is null then public.hr_trade_job_quote(v_s.user_id, v_s.slot, v_j->>'id', v_n)
                    else public.hr_trade_order_decide(v_s.user_id, v_s.slot, v_j->>'id', v_amt) end;
        v_gold := coalesce((v_q #>> '{work,gold}')::bigint, (v_q->>'fee')::bigint);
        if coalesce(v_q->>'ok', 'false') <> 'true' then v_why := coalesce(v_q->>'error', 'refused');
        elsif v_gold - coalesce((v_q #>> '{work,tool_gold}')::bigint, 0) > (v_j->>'fee')::bigint then v_why := 'dearer';   -- a tool worn out on the job is bought as a pressed start buys it
        else
          -- hr_trade_job_start is the ONE door: called as the hunt's own hero (its JWT subject for this call, then put back).
          v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
          perform set_config('request.jwt.claim.sub', v_s.user_id::text, true),
                  set_config('request.jwt.claims', jsonb_build_object('sub', v_s.user_id, 'role', 'authenticated')::text, true);
          v_r := case when v_amt is null then public.hr_trade_job_start(v_s.slot, v_j->>'id', v_n, v_gold, v_key)
                      else public.hr_trade_order_start(v_s.slot, v_j->>'id', v_amt, v_gold, v_key) end;
          perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
          if coalesce(v_r->>'ok', 'false') = 'true' then
            v_done := jsonb_build_object('state', 'started', 'kind', 'trade_job', 'id', v_j->>'id', 'left', v_n, 'fee', v_gold, 'at', now());
          elsif v_r->>'error' in ('rate_limited', 'quote_changed', 'intent_in_flight') and v_s.ended_at > now() - interval '10 minutes' then
            return jsonb_build_object('state', 'pending', 'why', v_r->>'error');   -- the next sweep tries again
          else v_why := coalesce(v_r->>'error', 'refused');
          end if;
        end if;
      end if;
    end if;
  end if;
  if v_done is null then
    v_done := jsonb_build_object('state', 'waited', 'why', v_why, 'kind', 'trade_job', 'id', coalesce(v_j->>'id', v_s.after_done->>'id'), 'at', now()); end if;
  update public.hunt_sessions set after_done = v_done where id = p_session;
  -- the plan's outcome, journalled as the yard's is (no gold: the start wrote its own rows)
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (v_s.user_id, v_s.slot, 'hunt', 'after_hunt', v_done || jsonb_build_object('hunt_session', p_session, 'plan', v_s.after_choice));
  return v_done;
end $function$;
