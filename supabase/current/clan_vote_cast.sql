-- supabase/current/clan_vote_cast.sql: clan_vote_cast AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vote_cast

CREATE OR REPLACE FUNCTION public.clan_vote_cast(p_clan_id uuid, p_vote uuid, p_building text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_vote_cast') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_vote_cast', 0, public.clan_vote_cast__ungated($1, $2, $3));
      end $function$;
