-- supabase/current/hr_setup_name.sql: hr_setup_name AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_setup_name

CREATE OR REPLACE FUNCTION public.hr_setup_name(p_name text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v text := btrim(regexp_replace(left(coalesce(p_name, ''), 200), '\s+', ' ', 'g'));
begin
  -- PRESET-NAMES (2026-11-15-preset-names.sql): null = refused.
  if char_length(v) not between 1 and 24 or v ~ '[[:cntrl:]]' or public.hr_name_blocked(v) then return null; end if;
  return v;
end $function$;
