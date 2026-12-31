-- supabase/current/clan_feast_call.sql: clan_feast_call AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_feast_call

CREATE OR REPLACE FUNCTION public.clan_feast_call(p_clan_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_feast_call') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_feast_call', 0, public.clan_feast_call__ungated($1));
      end $function$;
