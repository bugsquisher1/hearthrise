-- supabase/current/hr_ledger_session_stamp.sql: hr_ledger_session_stamp AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_ledger_session_stamp

CREATE OR REPLACE FUNCTION public.hr_ledger_session_stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_s text := current_setting('hr.hunt_session', true);
begin
  if new.folded is not null then return new; end if;   -- HOURLY-JOURNAL (1047): an hour row names its session in meta only
  if v_s ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and exists (select 1 from public.hunt_sessions h
                  where h.id = v_s::uuid and h.user_id = new.user_id and h.slot = new.slot) then
    new.session_id := v_s::uuid;
  end if;
  return new;
end $function$;
