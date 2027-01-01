-- supabase/current/clan_seat_read.sql: clan_seat_read AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_seat_read

CREATE OR REPLACE FUNCTION public.clan_seat_read(p_clan_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
      begin
        if not public.hr_rpc_gate('clan_seat_read') then
          return jsonb_build_object('ok', false, 'error', 'rate_limited')::jsonb;
        end if;
        return public.hr_note_rejection('clan_seat_read', 0, public.clan_seat_read__ungated($1));
      end $function$;
