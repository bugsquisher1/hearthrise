-- supabase/current/hr_display_name_available.sql: hr_display_name_available AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_display_name_available

CREATE OR REPLACE FUNCTION public.hr_display_name_available(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('hr_display_name_available') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('hr_display_name_available', 0, public.hr_display_name_available__ungated($1));
      end $function$;
