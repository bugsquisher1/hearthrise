-- supabase/current/hr_hearthrise_tick.sql: hr_hearthrise_tick AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hearthrise_tick

CREATE OR REPLACE FUNCTION public.hr_hearthrise_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_lit int := 0; v_added bigint := null;
begin
  -- HEARTHRISE (1043-hearthrise.sql): one tick at a time; a busy tick skips, the next minute catches up.
  if not pg_try_advisory_xact_lock(hashtext('hr_hearthrise_tick')) then return jsonb_build_object('ok', false, 'busy', true); end if;
  v_lit := public.hr_hearthrise_light(now());
  -- PLAY-FIX-STATE (2026-11-28): the fold every tick, so the fire a player reads is at most a minute behind the journal (it was hourly:
  -- 461 Bones burned and the Great Hearth still said 0 / 5). The same journal rows in sixty slices; the prune stays hourly.
  -- HEARTH-LATE (2163-hearth-fire-late-saves.sql): up to 30 s ago, so a save still open now is read by the next minute's fold, not passed over
  v_added := public.hr_hearth_fire_fold(now() - interval '30 seconds');
  if date_part('minute', now()) = 0 then
    delete from public.hr_hearth_fire_day where day < (now() at time zone 'UTC')::date - 35;
  end if;
  return jsonb_build_object('ok', true, 'lit', v_lit, 'added', v_added);
end $function$;
