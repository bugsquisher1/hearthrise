-- supabase/current/hr_trait_buy.sql: hr_trait_buy AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trait_buy

CREATE OR REPLACE FUNCTION public.hr_trait_buy(p_trait_id text, p_slot integer DEFAULT 0, p_idem uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2). An
  -- unpaid window is priced at the state that existed during it, so nothing that
  -- moves a priced input lands while one is open. Refuses before anything else
  -- and writes nothing to the character. (A nested block, not an exception
  -- block: no subtransaction on the accepted path.)
  declare v_settle jsonb := public.hr_settle_first_noted('hr_trait_buy', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  if not public.hr_rpc_gate('hr_trait_buy') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
  end if;
  return public.hr_note_rejection('hr_trait_buy', p_slot, public.hr_trait_buy__ungated($1, $2, $3));
end $function$;
