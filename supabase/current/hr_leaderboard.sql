-- supabase/current/hr_leaderboard.sql: hr_leaderboard AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_leaderboard

CREATE OR REPLACE FUNCTION public.hr_leaderboard(p_board text, p_limit integer DEFAULT 25, p_span integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('hr_leaderboard') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('hr_leaderboard', 0, public.hr_leaderboard__ungated($1, $2, $3));
      end $function$;
