-- supabase/current/hr_hero_rename_quote.sql: hr_hero_rename_quote AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hero_rename_quote

CREATE OR REPLACE FUNCTION public.hr_hero_rename_quote(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_hero_rename_rule%rowtype; v_lv int; v_n int; v_hunt boolean; v_name public.character_names%rowtype; v_full bigint; v_free boolean;
begin
  select * into r from public.hr_hero_rename_rule where id;
  if not found or not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  v_n := (select count(*) from public.player_ledger l
           where l.user_id = p_user and l.slot = p_slot and l.kind = 'shop' and l.intent like 'hero\_rename:%'
             and l.at >= public.hr_utc_day_start(now()))::int;
  -- MODERATED (1325-mod-force-rename-heroes.sql): a Game Master took this name back; the next one is free (hr_character_name_set).
  select * into v_name from public.character_names n where n.user_id = p_user and n.slot = p_slot;
  if v_name.user_id is not null and public.hr_name_moderated(v_name.name) then
    return jsonb_build_object('moderated', true, 'price', 0, 'level', v_lv, 'per_day', r.per_day, 'today', v_n, 'available', true, 'why', null);
  end if;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  v_hunt := public.hr_hunt_away_of(p_user, p_slot) is not null;
  -- FREE-RENAME (1648-first-rename-free.sql): a named hero that never changed its name quotes 0; full_price is what the next one costs.
  v_full := r.base + r.per_level * v_lv;
  v_free := v_name.user_id is not null and v_name.free_rename_at is null;
  return jsonb_build_object('price', case when v_free then 0 else v_full end, 'full_price', v_full, 'free', v_free, 'level', v_lv, 'per_day', r.per_day, 'today', v_n,
    'available', not v_hunt and v_n < r.per_day,
    'why', case when v_hunt then 'hunt_open' when v_n >= r.per_day then 'renamed_today' end);
end $function$;
