-- supabase/current/claim_display_name.sql: claim_display_name AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> claim_display_name

CREATE OR REPLACE FUNCTION public.claim_display_name(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('claim_display_name') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('claim_display_name', 0, public.claim_display_name__ungated($1));
      end $function$;
