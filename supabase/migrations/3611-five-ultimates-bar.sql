-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3611-five-ultimates-bar.sql: THE BAR SHOWS WHAT DON'T LET GO AND ALL TOGETHER NOW BLOCK
--
-- STATUS: supabase/migration-notes/3611-five-ultimates-bar.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), right after 3610 (the same two pairs in hr_hunt_abilities) and with the engine that carries them.
-- hr_hunt_ultimates       3575's list restated whole. Don't Let Go blocks Finishing Throw (it was Impale and Barbed Spear), All Together blocks Raking Shot and
--   Arrowfall (it was Flame Volley and Rime Volley). Pinned equal to src/data/abilities.js by tests/start-food.mjs SF-ULT. Internal, same signature and grants.
-- No table and no player row moves. EXPLOIT SURFACE: none, no client may call it and the engine places its own bar, so no fight reads this.
-- REVERSIBILITY: re-apply 3575's hr_hunt_ultimates.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_hunt_ultimates()') is null or to_regprocedure('public.hr_talent_ultimate_on(jsonb,text,jsonb)') is null then
    raise exception 'PRECONDITION: apply 3504-free-ultimates-bar.sql first'; end if;
  if jsonb_array_length(public.hr_hunt_ultimates()) <> 33 then raise exception 'PRECONDITION: % Ultimate Abilities, want 33: re-derive this file', jsonb_array_length(public.hr_hunt_ultimates()); end if;
  if (select count(*) from public.hr_hunt_abilities where (ability_id, pair) in (('dont_let_go', 'finishing_throw'), ('all_together', 'raking_shot'))) <> 2 then
    raise exception 'PRECONDITION: apply 3610-five-ultimates-hunt-sessions-catalogue.generated.sql first'; end if;
end $mig$;

-- ── §1 THE LIST ──────────────────────────────────────────────────────────────
create or replace function public.hr_hunt_ultimates()
returns jsonb language sql immutable set search_path = public, pg_catalog as $fn$
  select $j$[
{"id":"battering_ram","tree":"vanguard","disc":["shield"],"blocks":["power_strike","shield_bash","give_it_back","get_behind_me"],"slot":{"id":"d_battering_ram","action":{"type":"ability","id":"battering_ram"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"give_it_back","tree":"gatehouse","disc":["shield"],"blocks":["flame_strike","rime_strike","battering_ram","get_behind_me"],"slot":{"id":"d_give_it_back","action":{"type":"ability","id":"give_it_back"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"get_behind_me","tree":"shieldwall","disc":["shield"],"blocks":["shelter","iron_wall","battering_ram","give_it_back"],"slot":{"id":"d_get_behind_me","action":{"type":"ability","id":"get_behind_me"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":70,"subject":"lowest"}],"join":"and"}},
{"id":"twice_the_size","tree":"anvil","disc":["club"],"blocks":["turning_cut","quake_line","topple","hammerfall"],"slot":{"id":"d_twice_the_size","action":{"type":"ability","id":"twice_the_size"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"topple","tree":"siege","disc":["club"],"blocks":["turning_cut","quake_line","twice_the_size","hammerfall"],"slot":{"id":"d_topple","action":{"type":"ability","id":"topple"},"conditions":[{"metric":"enemy_strong","op":"eq","value":true}],"join":"and"}},
{"id":"hammerfall","tree":"landslide","disc":["club"],"blocks":["turning_cut","quake_line","twice_the_size","topple"],"slot":{"id":"d_hammerfall","action":{"type":"ability","id":"hammerfall"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"bleed_them_dry","tree":"bloodletting","disc":["dual_axe"],"blocks":["harrow","windrow","let_fly","not_yet"],"slot":{"id":"d_bleed_them_dry","action":{"type":"ability","id":"bleed_them_dry"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3},{"metric":"target_stacks","op":"gte","value":2,"subject":"bleed"}],"join":"and"}},
{"id":"let_fly","tree":"thresher","disc":["dual_axe"],"blocks":["harrow","windrow","bleed_them_dry","not_yet"],"slot":{"id":"d_let_fly","action":{"type":"ability","id":"let_fly"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"not_yet","tree":"old_scars","disc":["dual_axe"],"blocks":["red_harvest","bleed_them_dry","let_fly","red_wager"],"slot":{"id":"d_not_yet","action":{"type":"ability","id":"not_yet"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":25}],"join":"and"}},
{"id":"straight_through","tree":"long_shot","disc":["ranged"],"blocks":["raking_shot","arrowfall","short_fuse","all_together"],"slot":{"id":"d_straight_through","action":{"type":"ability","id":"straight_through"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}},
{"id":"short_fuse","tree":"arrow_storm","disc":["ranged"],"blocks":["raking_shot","arrowfall","straight_through","all_together"],"slot":{"id":"d_short_fuse","action":{"type":"ability","id":"short_fuse"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"sentry_turret","tree":"long_watch","disc":["crossbow"],"blocks":["skewer","powder_keg","bowled_over","caltrops"],"slot":{"id":"d_sentry_turret","action":{"type":"ability","id":"sentry_turret"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"powder_keg","tree":"breach","disc":["crossbow"],"blocks":["skewer","sentry_turret","bowled_over","caltrops"],"slot":{"id":"d_powder_keg","action":{"type":"ability","id":"powder_keg"},"conditions":[{"metric":"target_hp_pct","op":"gte","value":60},{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"bowled_over","tree":"firing_line","disc":["crossbow"],"blocks":["skewer","sentry_turret","powder_keg","caltrops"],"slot":{"id":"d_bowled_over","action":{"type":"ability","id":"bowled_over"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"all_together","tree":"pathfinder","disc":["ranged"],"blocks":["raking_shot","arrowfall","straight_through","short_fuse"],"slot":{"id":"d_all_together","action":{"type":"ability","id":"all_together"},"conditions":[{"metric":"enemy_strong","op":"eq","value":true}],"join":"and"}},
{"id":"dont_let_go","tree":"long_throw","disc":["javelin"],"blocks":["finishing_throw","tear_loose","thrown_back"],"slot":{"id":"d_dont_let_go","action":{"type":"ability","id":"dont_let_go"},"conditions":[{"metric":"enemy_attacking","op":"eq","value":true,"subject":"ranged"}],"join":"and"}},
{"id":"tear_loose","tree":"pinned_down","disc":["javelin"],"blocks":["spear_volley","dont_let_go","thrown_back"],"slot":{"id":"d_tear_loose","action":{"type":"ability","id":"tear_loose"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"thrown_back","tree":"rear_guard","disc":["javelin"],"blocks":["shield_brace","hold_ground","dont_let_go","tear_loose"],"slot":{"id":"d_thrown_back","action":{"type":"ability","id":"thrown_back"},"conditions":[{"metric":"enemies_shooting","op":"gte","value":2}],"join":"and"}},
{"id":"dead_weight","tree":"short_chain","disc":["scythe"],"blocks":["long_cut","far_hook","scarecrow","harvest_supper"],"slot":{"id":"d_dead_weight","action":{"type":"ability","id":"dead_weight"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"scarecrow","tree":"harvest","disc":["scythe"],"blocks":["full_circle","harvest_ring","dead_weight","harvest_supper"],"slot":{"id":"d_scarecrow","action":{"type":"ability","id":"scarecrow"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"harvest_supper","tree":"full_barn","disc":["scythe"],"blocks":["gather_in","last_sheaf","dead_weight","scarecrow"],"slot":{"id":"d_harvest_supper","action":{"type":"ability","id":"harvest_supper"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"crossed_out","tree":"broken_seals","disc":["grimoire"],"blocks":["ink_lash","back_from_the_page","loose_binding"],"slot":{"id":"d_crossed_out","action":{"type":"ability","id":"crossed_out"},"conditions":[{"metric":"target_hp_pct","op":"lt","value":50}],"join":"and"}},
{"id":"back_from_the_page","tree":"red_ledger","disc":["grimoire"],"blocks":["crossed_out","loose_binding","turn_the_page"],"slot":{"id":"d_back_from_the_page","action":{"type":"ability","id":"back_from_the_page"},"conditions":[{"metric":"strong_fallen","op":"eq","value":true}],"join":"and"}},
{"id":"loose_binding","tree":"spreading_ink","disc":["grimoire"],"blocks":["crossed_out","back_from_the_page","turn_the_page"],"slot":{"id":"d_loose_binding","action":{"type":"ability","id":"loose_binding"},"conditions":[{"metric":"target_cursed","op":"eq","value":true},{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"white_out","tree":"deep_frost","disc":["destruction"],"blocks":["hoarfrost","ember_bed","reflection","living_flame"],"slot":{"id":"d_white_out","action":{"type":"ability","id":"white_out"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}},
{"id":"reflection","tree":"still_water","disc":["destruction"],"blocks":["hoarfrost","ember_bed","white_out","living_flame"],"slot":{"id":"d_reflection","action":{"type":"ability","id":"reflection"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"living_flame","tree":"wildfire","disc":["destruction"],"blocks":["hoarfrost","ember_bed","white_out","reflection"],"slot":{"id":"d_living_flame","action":{"type":"ability","id":"living_flame"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"nothing_wasted","tree":"reckoning","disc":["restoration"],"blocks":["green_sickness","turned_to_a_toad","breaking_wave","nettle_field"],"slot":{"id":"d_nothing_wasted","action":{"type":"ability","id":"nothing_wasted"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}},
{"id":"turned_to_a_toad","tree":"withering","disc":["restoration"],"blocks":["protective_ward","thorn_ward","nothing_wasted","breaking_wave"],"slot":{"id":"d_turned_to_a_toad","action":{"type":"ability","id":"turned_to_a_toad"},"conditions":[{"metric":"enemy_casting","op":"gte","value":1,"subject":"any"}],"join":"and"}},
{"id":"breaking_wave","tree":"hearthkeeper","disc":["restoration"],"blocks":["protective_ward","thorn_ward","nothing_wasted","turned_to_a_toad"],"slot":{"id":"d_breaking_wave","action":{"type":"ability","id":"breaking_wave"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"},{"metric":"enemies_in_range","op":"gte","value":2}],"join":"and"}},
{"id":"every_blade","tree":"pinwheel","disc":["spirit_blades"],"blocks":["wide_orbit","three_ways","dead_center","one_for_each"],"slot":{"id":"d_every_blade","action":{"type":"ability","id":"every_blade"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"dead_center","tree":"true_flight","disc":["spirit_blades"],"blocks":["there_and_back","stuck_fast","every_blade","one_for_each"],"slot":{"id":"d_dead_center","action":{"type":"ability","id":"dead_center"},"conditions":[{"metric":"enemy_strong","op":"eq","value":true}],"join":"and"}},
{"id":"one_for_each","tree":"near_at_hand","disc":["spirit_blades"],"blocks":["burning_blades","frozen_blades","every_blade","dead_center"],"slot":{"id":"d_one_for_each","action":{"type":"ability","id":"one_for_each"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}}
]$j$::jsonb
$fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
do $$
declare u jsonb; b jsonb; t text; v_n int := 0;
begin
  if jsonb_array_length(public.hr_hunt_ultimates()) <> 33 then raise exception 'VERIFY: % Ultimate Abilities, want 33', jsonb_array_length(public.hr_hunt_ultimates()); end if;
  -- each blocks the early ability of its row in hr_hunt_abilities and the later one beside it, and nothing else but the other Ultimates of its weapon
  for u in select value from jsonb_array_elements(public.hr_hunt_ultimates()) loop
    select string_agg(k, ',' order by k) into t from (
      select a.pair as k from public.hr_hunt_abilities a where a.ability_id = u->>'id'
      union select o.ability_id from public.hr_hunt_abilities a join public.hr_hunt_abilities o on o.pair = a.pair and o.ability_id <> a.ability_id where a.ability_id = u->>'id'
      union select x->>'id' from jsonb_array_elements(public.hr_hunt_ultimates()) x where x->'disc'->>0 = u->'disc'->>0 and x->>'id' <> u->>'id') q;
    if t is distinct from (select string_agg(k, ',' order by k) from jsonb_array_elements_text(u->'blocks') k) then raise exception 'VERIFY: % blocks %, want %', u->>'id', u->'blocks', t; end if;
    if not (public.hr_hunt_slot_check(u->'slot')->>'ok')::boolean then raise exception 'VERIFY: the slot of % is refused', u->>'id'; end if;
  end loop;
  -- the two take the new place, and what they used to block stays on the bar
  for u in select * from (values ('{"d":"javelin","tree":"long_throw","id":"dont_let_go","out":"finishing_throw","stays":"impale"}'::jsonb),
                                 ('{"d":"ranged","tree":"pathfinder","id":"all_together","out":"raking_shot","stays":"flame_volley"}'::jsonb)) v loop
    b := public.hr_talent_ultimate_on(jsonb_build_array(jsonb_build_object('id', 'd_a', 'action', jsonb_build_object('type', 'ability', 'id', u->>'stays')),
      jsonb_build_object('id', 'd_b', 'action', jsonb_build_object('type', 'ability', 'id', u->>'out'))), u->>'d', jsonb_build_object(u->>'tree', 8));
    if jsonb_array_length(b) <> 2 or b->0->'action'->>'id' <> u->>'stays' or b->1->'action'->>'id' <> u->>'id' then raise exception 'VERIFY: % does not take the place of %: %', u->>'id', u->>'out', b; end if;
    v_n := v_n + 1;
  end loop;
  if v_n <> 2 then raise exception 'VERIFY: % of the two were tried', v_n; end if;
  if has_function_privilege('anon', 'public.hr_hunt_ultimates()', 'execute') or has_function_privilege('authenticated', 'public.hr_hunt_ultimates()', 'execute') then raise exception 'VERIFY: a client may call hr_hunt_ultimates'; end if;
end $$;
