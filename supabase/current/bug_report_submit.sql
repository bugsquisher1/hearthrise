-- supabase/current/bug_report_submit.sql: bug_report_submit AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> bug_report_submit

CREATE OR REPLACE FUNCTION public.bug_report_submit(p_summary text, p_description text DEFAULT NULL::text, p_build text DEFAULT NULL::text, p_state jsonb DEFAULT NULL::jsonb, p_errors jsonb DEFAULT NULL::jsonb, p_idem_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('bug_report_submit') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('bug_report_submit', 0, public.bug_report_submit__ungated($1, $2, $3, $4, $5, $6));
      end $function$;
