-- supabase/current/clan_work_labour.sql: clan_work_labour AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_work_labour

CREATE OR REPLACE FUNCTION public.clan_work_labour(p_clan_id uuid, p_order uuid, p_ticks integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_work_labour') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_work_labour', 0, public.clan_work_labour__ungated($1, $2, $3));
      end $function$;
