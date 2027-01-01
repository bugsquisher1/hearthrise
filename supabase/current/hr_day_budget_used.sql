-- supabase/current/hr_day_budget_used.sql: hr_day_budget_used AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_day_budget_used

CREATE OR REPLACE FUNCTION public.hr_day_budget_used(p_user uuid, p_slot integer, p_at timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_out jsonb;
begin
  select jsonb_build_object(
           'gold', coalesce(sum(gold_in), 0),
           'xp',   coalesce(sum(xp_in),   0),
           'qty',  coalesce(sum(qty_in),  0),
           'rows', coalesce(sum(coalesce(folded, 1)), 0),
           'day',  public.hr_utc_day_key(p_at))
    into v_out
    from public.player_ledger
   where user_id = p_user
     and slot    = p_slot
     and at >= public.hr_utc_day_start(p_at)
     and at <  public.hr_utc_day_start(p_at) + interval '1 day';
  -- GEMS ARE THE ACCOUNT'S (2026-10-19-account-wallet.sql), so the gem dimension
  -- of the day budget is summed over EVERY slot of the account: five characters
  -- share one ceiling, not five. Gold / xp / qty stay per character above.
  v_out := v_out || jsonb_build_object('gems',
    (select coalesce(sum(l.gems_in), 0) from public.player_ledger l
      where l.user_id = p_user and l.gems_in > 0
        and l.at >= public.hr_utc_day_start(p_at)
        and l.at <  public.hr_utc_day_start(p_at) + interval '1 day'));
  return v_out;
end $function$;
