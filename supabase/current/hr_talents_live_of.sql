-- supabase/current/hr_talents_live_of.sql: hr_talents_live_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_talents_live_of

CREATE OR REPLACE FUNCTION public.hr_talents_live_of(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_auto boolean; t public.hero_talents%rowtype;
begin
  -- TALENT-ROADS (1946; 1366's live rows): the hero's Talents as the engine reads them (hunt-settle.js memberInput). It places auto-spend's
  -- points itself at the swing a Level arrives (src/core/roads.js standingBuild). Null while the switch is off, or for no hero.
  if not coalesce((select c.live from public.hr_talent_config c where c.id), false) then return null; end if;
  select ps.talent_auto into v_auto from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  select * into t from public.hero_talents x where x.user_id = p_user and x.slot = p_slot;
  return jsonb_build_object('live', true, 'auto', coalesce(v_auto, false), 'weapons', coalesce(t.weapons, '{}'::jsonb), 'hearth', coalesce(t.hearth, '{}'::jsonb), 'favored', t.favored, 'expertise', t.expertise);
end $function$;
