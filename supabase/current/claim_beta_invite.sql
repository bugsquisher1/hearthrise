-- supabase/current/claim_beta_invite.sql: claim_beta_invite AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> claim_beta_invite

CREATE OR REPLACE FUNCTION public.claim_beta_invite(code_in text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('claim_beta_invite') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::json;
        end if;
        return public.claim_beta_invite__ungated($1);
      end $function$;
