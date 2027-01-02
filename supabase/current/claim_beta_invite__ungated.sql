-- supabase/current/claim_beta_invite__ungated.sql: claim_beta_invite__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> claim_beta_invite__ungated

CREATE OR REPLACE FUNCTION public.claim_beta_invite__ungated(code_in text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    declare
      inv record;
      uid uuid := auth.uid();
    begin
      if uid is null then
        return json_build_object('ok', false, 'reason', 'Must be signed in');
      end if;
      select * into inv from beta_invites where code = code_in for update;
      if inv is null then
        return json_build_object('ok', false, 'reason', 'Invalid code');
      end if;
      if inv.used_by is not null then
        return json_build_object('ok', false, 'reason', 'Code already used');
      end if;
      update beta_invites set used_by = uid, used_at = now() where code = code_in;
      return json_build_object('ok', true);
    end;
    $function$;
