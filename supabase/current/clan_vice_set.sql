-- supabase/current/clan_vice_set.sql: clan_vice_set AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vice_set

CREATE OR REPLACE FUNCTION public.clan_vice_set(p_clan_id uuid, p_user uuid, p_grant boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_vice_set') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_vice_set', 0, public.clan_vice_set__ungated($1, $2, $3));
      end $function$;
