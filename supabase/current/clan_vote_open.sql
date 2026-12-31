-- supabase/current/clan_vote_open.sql: clan_vote_open AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_vote_open

CREATE OR REPLACE FUNCTION public.clan_vote_open(p_clan_id uuid, p_candidates jsonb, p_hours integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_vote_open') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_vote_open', 0, public.clan_vote_open__ungated($1, $2, $3));
      end $function$;
