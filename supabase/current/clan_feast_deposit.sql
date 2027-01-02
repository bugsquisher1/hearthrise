-- supabase/current/clan_feast_deposit.sql: clan_feast_deposit AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_feast_deposit

CREATE OR REPLACE FUNCTION public.clan_feast_deposit(p_clan_id uuid, p_item_id text, p_qty integer, p_slot integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  if not public.hr_rpc_gate('clan_feast_deposit') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
  end if;
  return public.hr_note_rejection('clan_feast_deposit', p_slot, public.clan_feast_deposit__ungated($1, $2, $3, $4));
end $function$;
