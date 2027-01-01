-- supabase/current/hr_clan_name_check.sql: hr_clan_name_check AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_clan_name_check

CREATE OR REPLACE FUNCTION public.hr_clan_name_check(p_name text, p_tag text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_name  text := btrim(regexp_replace(left(coalesce(p_name, ''), 200), '\s+', ' ', 'g'));
  v_tag   text := upper(btrim(coalesce(p_tag, '')));
  v_fault text;
begin
  -- CLAN-REVIEW-D (1129-clan-review-d.sql): the Clan window asks this BEFORE it asks for the founding price (QA pass 15 B, Security D-2),
  -- so a refused name is said before "Pay 100,000 gp?". It holds nothing: hr_clan_found checks all of it again under its locks.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:name_check', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_fault := public.hr_clan_name_fault(v_name, v_tag);
  if v_fault is null and exists (select 1 from public.clans c where lower(c.name) = lower(v_name)) then v_fault := 'name_taken'; end if;
  if v_fault is null and exists (select 1 from public.clans c where c.tag = v_tag) then v_fault := 'tag_taken'; end if;
  if v_fault is not null then return jsonb_build_object('ok', false, 'error', v_fault); end if;
  return jsonb_build_object('ok', true);
end $function$;
