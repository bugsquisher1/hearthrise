-- supabase/current/clan_work_supply.sql: clan_work_supply AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_work_supply

CREATE OR REPLACE FUNCTION public.clan_work_supply(p_clan_id uuid, p_order uuid, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_work_supply') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_work_supply', 0, public.clan_work_supply__ungated($1, $2, $3));
      end $function$;
