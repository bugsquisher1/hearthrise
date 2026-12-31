-- supabase/current/hr_hunt_analyzer_basic.sql: hr_hunt_analyzer_basic AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_analyzer_basic

CREATE OR REPLACE FUNCTION public.hr_hunt_analyzer_basic(p_a jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-11-settle-plan-cache-2.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select case when p_a is null or jsonb_typeof(p_a) <> 'object' then null else jsonb_build_object(
    'tier', 'basic',
    'session', jsonb_build_object('id', p_a->'session'->'id', 'hunt', p_a->'session'->'hunt',
                 'entered_at', p_a->'session'->'entered_at', 'ended_at', p_a->'session'->'ended_at',
                 'end_reason', p_a->'session'->'end_reason', 'phase', p_a->'session'->'phase',
                 -- HUNT-REPORT (1053-hunt-report.sql): the free risk and rules block (GR-66), the session's own
                 'report', p_a->'session'->'tally'->'report')
               -- DANGER-FALLS (1057-danger-falls.sql): the stance and step an ended hunt on the Danger scale stood at; off it, no key
               || case when p_a->'session' ? 'danger_end' then jsonb_build_object('risk_end', p_a->'session'->'risk_end',
                    'danger_end', p_a->'session'->'danger_end') else '{}'::jsonb end,
    'wall_ms', p_a->'wall_ms', 'hunt_ms', p_a->'hunt_ms',
    'hero', jsonb_build_object(
      'kills', p_a->'hero'->'kills', 'xp', p_a->'hero'->'xp',
      'gold', p_a->'hero'->'gold', 'gold_basis', p_a->'hero'->'gold_basis', 'coins', p_a->'hero'->'coins',
      'loot_value', p_a->'hero'->'loot_value', 'loot', p_a->'hero'->'loot',
      'balance', p_a->'hero'->'balance',
      'supplies', jsonb_build_object('own', p_a->'hero'->'supplies'->'own', 'store', p_a->'hero'->'supplies'->'store'),
      'per_hour', case when jsonb_typeof(p_a->'hero'->'per_hour') = 'object' then jsonb_build_object(
                    'xp', p_a->'hero'->'per_hour'->'xp', 'gold', p_a->'hero'->'per_hour'->'gold',
                    'balance', p_a->'hero'->'per_hour'->'balance',
                    'kills', p_a->'hero'->'per_hour'->'kills') end)
      -- CLIMB-GOLD (2960-climb-gold-live.sql): what a running climb's first landings paid
      || case when p_a->'hero' ? 'first_gold' then jsonb_build_object('first_gold', p_a->'hero'->'first_gold', 'first_gold_h', p_a->'hero'->'first_gold_h') else '{}'::jsonb end)
  end
  ) as hr_q(v) limit 1);
end
$function$;
