-- supabase/current/clan_deposit.sql: clan_deposit AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_deposit

CREATE OR REPLACE FUNCTION public.clan_deposit(p_clan_id uuid, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_deposit') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_deposit', 0, public.clan_deposit__ungated($1, $2));
      end $function$;
