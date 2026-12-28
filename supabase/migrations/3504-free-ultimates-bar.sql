-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3504-free-ultimates-bar.sql: THE BAR NOBODY TOUCHED SHOWS THE ULTIMATE ABILITY IT PLAYS
--
-- STATUS: supabase/migration-notes/3504-free-ultimates-bar.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 3501 (the conditions its slots name) and any later whole hr_hunt_place_bar.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- The engine puts the Ultimate Ability of the Talent Tree walked furthest on a bar with no saved ability (src/core/hunt/conditions.js bigDefaults). The bar
-- the client is shown is placed here, and it still showed the ability it blocks: a player who saved what they saw lost the Ultimate.
-- hr_hunt_ultimates       NEW, internal: every Ultimate Ability's tree, weapon, the abilities it blocks and its start slot, in the order of src/data/abilities.js
--                         (pinned equal by tests/start-food.mjs SF-ULT).
-- hr_talent_ultimate_on   NEW, internal: src/data/abilities.js withUltimates, on the default slots.
-- hr_hunt_place_bar       calls it on the role's default moves. Read only, same signature and grants.
-- EXPLOIT SURFACE: none. No client may call either; the engine places its own bar, so no fight changes. No table, no player row.
-- REVERSIBILITY: take the block FREE-ULTIMATES-BAR out of hr_hunt_place_bar, then drop the two.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)') is null or to_regprocedure('public.hr_talent_now(uuid,integer)') is null then
    raise exception 'PRECONDITION: hr_hunt_place_bar and hr_talent_now must exist'; end if;
  if not exists (select 1 from public.hr_hunt_condition_metrics where metric = 'target_cursed') then
    raise exception 'PRECONDITION: apply 3501-free-ultimates-conditions.sql first'; end if;
end $mig$;

-- ── §1 THE RULE ──────────────────────────────────────────────────────────────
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
{"id":"all_together","tree":"pathfinder","disc":["ranged"],"blocks":["flame_volley","rime_volley","straight_through","short_fuse"],"slot":{"id":"d_all_together","action":{"type":"ability","id":"all_together"},"conditions":[{"metric":"enemy_strong","op":"eq","value":true}],"join":"and"}},
{"id":"dont_let_go","tree":"long_throw","disc":["javelin"],"blocks":["impale","barbed_spear","tear_loose","thrown_back"],"slot":{"id":"d_dont_let_go","action":{"type":"ability","id":"dont_let_go"},"conditions":[{"metric":"enemy_attacking","op":"eq","value":true,"subject":"ranged"}],"join":"and"}},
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
{"id":"breaking_wave","tree":"hearthkeeper","disc":["restoration"],"blocks":["protective_ward","thorn_ward","nothing_wasted","turned_to_a_toad"],"slot":{"id":"d_breaking_wave","action":{"type":"ability","id":"breaking_wave"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"},{"metric":"enemies_in_range","op":"gte","value":2}],"join":"and"}}
]$j$::jsonb
$fn$;

create or replace function public.hr_talent_ultimate_on(p_def jsonb, p_disc text, p_steps jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare c_step constant int := 8; u jsonb; v_at bigint;
begin
  -- FREE-ULTIMATES-BAR (3504; src/data/abilities.js withUltimates): the default moves p_def with the Ultimate Ability of the tree walked furthest in the
  -- place (and under the slot id) of the first ability it blocks, or behind them all with none there. One already there stays.
  if exists (select 1 from jsonb_array_elements(p_def) d, jsonb_array_elements(public.hr_hunt_ultimates()) x where d->'action'->>'id' = x->>'id') then return p_def; end if;
  select x.e into u from jsonb_array_elements(public.hr_hunt_ultimates()) with ordinality x(e, n)
   where x.e->'disc' ? p_disc and coalesce((p_steps->>(x.e->>'tree'))::int, 0) >= c_step
   order by (p_steps->>(x.e->>'tree'))::int desc, x.n limit 1;
  if u is null then return p_def; end if;
  select min(d.n) into v_at from jsonb_array_elements(p_def) with ordinality d(e, n) where u->'blocks' ? (d.e->'action'->>'id');
  if v_at is null then return p_def || jsonb_build_array(u->'slot'); end if;
  return (select jsonb_agg(case when d.n = v_at then jsonb_set(u->'slot', '{id}', d.e->'id') else d.e end order by d.n)
            from jsonb_array_elements(p_def) with ordinality d(e, n) where d.n = v_at or not (u->'blocks' ? (d.e->'action'->>'id')));
end $fn$;

do $mig$
declare v_role text; v_fn text;
begin
  foreach v_fn in array array['public.hr_hunt_ultimates()', 'public.hr_talent_ultimate_on(jsonb,text,jsonb)'] loop
    execute format('revoke all on function %s from public', v_fn);
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_fn, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §2 THE BAR CALLS IT ──────────────────────────────────────────────────────
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure), chr(13), '');
  c_was constant text := $o$where ab.ability_id = r.slot->'action'->>'id' and p_disc = any (ab.disciplines));
$o$;
  c_now constant text := c_was || $n$    -- FREE-ULTIMATES-BAR (3504): the Ultimate Ability the hero has learned stands on them, as the engine plays it
    if (select c.live from public.hr_talent_config c where c.id) then
      v_def := public.hr_talent_ultimate_on(v_def, p_disc, public.hr_talent_now(p_user, p_slot)->'weapons'->p_disc->'steps'); end if;
$n$;
begin
  if strpos(v_def, 'FREE-ULTIMATES-BAR (3504)') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) <> length(c_was) then
    raise exception 'PRECONDITION: hr_hunt_place_bar does not hold 1933-weapon-abilities-bar.sql''s line once: re-derive this file'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
do $$
declare u jsonb; b jsonb; t jsonb; v_fn text;
begin
  if jsonb_array_length(public.hr_hunt_ultimates()) <> 30 then raise exception 'VERIFY: % Ultimate Abilities, want 30', jsonb_array_length(public.hr_hunt_ultimates()); end if;
  for u in select value from jsonb_array_elements(public.hr_hunt_ultimates()) loop
    if not exists (select 1 from public.hr_hunt_abilities a where a.ability_id = u->>'id' and a.disciplines[1] = u->'disc'->>0) then raise exception 'VERIFY: % is no ability of its weapon', u->>'id'; end if;
    if not (public.hr_hunt_slot_check(u->'slot')->>'ok')::boolean then raise exception 'VERIFY: the slot of % is refused: %', u->>'id', public.hr_hunt_slot_check(u->'slot'); end if;
    b := jsonb_build_array(jsonb_build_object('id', 'd_x', 'action', jsonb_build_object('type', 'ability', 'id',
      (select k from jsonb_array_elements_text(u->'blocks') k where not exists (select 1 from jsonb_array_elements(public.hr_hunt_ultimates()) x where x->>'id' = k) limit 1))));
    t := public.hr_talent_ultimate_on(b, u->'disc'->>0, jsonb_build_object(u->>'tree', 8));
    if jsonb_array_length(t) <> 1 or t->0->'action'->>'id' <> u->>'id' or t->0->>'id' <> 'd_x' then raise exception 'VERIFY: % does not take the place it blocks: %', u->>'id', t; end if;
    if public.hr_talent_ultimate_on(b, u->'disc'->>0, jsonb_build_object(u->>'tree', 7)) <> b then raise exception 'VERIFY: % stands a point early', u->>'id'; end if;
  end loop;
  if public.hr_talent_ultimate_on('[]'::jsonb, 'club', null) <> '[]'::jsonb then raise exception 'VERIFY: a hero with no Talents was given one'; end if;
  foreach v_fn in array array['public.hr_hunt_ultimates()', 'public.hr_talent_ultimate_on(jsonb,text,jsonb)', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then raise exception 'VERIFY: a client may call %', v_fn; end if;
  end loop;
end $$;
