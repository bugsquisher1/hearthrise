-- supabase/current/hr_talent_now.sql: hr_talent_now AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_talent_now

CREATE OR REPLACE FUNCTION public.hr_talent_now(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare t public.hero_talents%rowtype; v_auto boolean; v_lv int; v_hand text; v_weapons jsonb; v_h jsonb; v_w text; r jsonb; v_placed int := 0;
begin
  -- TALENT-ROADS (1946): what the hero has learned, with auto-spend's points placed for its Level (no write); null for no hero.
  select ps.talent_auto into v_auto from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  select * into t from public.hero_talents x where x.user_id = p_user and x.slot = p_slot;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  select d.discipline into v_hand from public.hr_talent_disciplines d where d.role_key = (select public.hr_hunt_weapon_of(p_user, p_slot));
  v_weapons := coalesce(t.weapons, '{}'::jsonb); v_h := coalesce(t.hearth, '{}'::jsonb);
  if v_auto then
    for v_w in select k from jsonb_object_keys(v_weapons) k union select v_hand where v_hand is not null loop
      r := public.hr_talent_walk(v_w, coalesce(v_weapons->v_w, '{}'::jsonb), v_h, v_lv, v_w = v_hand);
      if (r->>'placed')::int > 0 then
        v_weapons := v_weapons || jsonb_build_object(v_w, r->'mine'); v_h := r->'hearth'; v_placed := v_placed + (r->>'placed')::int;
      end if;
    end loop;
  end if;
  return jsonb_build_object('auto', v_auto, 'level', v_lv, 'hand', v_hand, 'weapons', v_weapons, 'hearth', v_h, 'favored', t.favored,
    'made', coalesce(t.made, '{}'::jsonb), 'active', t.active, 'placed', v_placed);
end $function$;
