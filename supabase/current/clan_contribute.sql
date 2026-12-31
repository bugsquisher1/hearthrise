-- supabase/current/clan_contribute.sql: clan_contribute AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_contribute

CREATE OR REPLACE FUNCTION public.clan_contribute(p_clan_id uuid, p_amount bigint, p_slot integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  if not public.hr_rpc_gate('clan_contribute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
  end if;
  return public.hr_note_rejection('clan_contribute', p_slot, public.clan_contribute__ungated($1, $2, $3));
end $function$;
