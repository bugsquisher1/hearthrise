-- supabase/current/hr_chest_section.sql: hr_chest_section AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_chest_section

CREATE OR REPLACE FUNCTION public.hr_chest_section(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_l public.chest_luck%rowtype; v_lk public.hr_chest_luck%rowtype; v_own text; v_cin jsonb; v_wk timestamptz; v_keys jsonb := '[]'::jsonb;
  v_k record; v_def int; v_fams int; v_kf jsonb; v_on text[]; v_tdry int;
  v_sig boolean;  -- CHEST-SIGNATURES (1163-chest-signatures.sql)
begin
  -- TOWER-CHEST (2027-04-27-tower-chest.sql); CATACOMBS (2027-05-08-catacombs.sql): both families, each behind its switch, each its own warmth
  -- CHEST-SIGNATURES (1163-chest-signatures.sql): RESTATED WHOLE (2027-05-08-catacombs.sql's image). Each key lists the Signatures its lock finds and a
  -- key's chance at each (hr_signature_chest_drops, parts per million); [] while the switch signatures is off.
  v_sig := public.hr_flag_on('signatures');
  select * into v_l from public.chest_luck where user_id = p_user and slot = p_slot;
  select * into v_lk from public.hr_chest_luck where id;
  select f.family into v_own from public.player_equipment e join public.hr_chest_weapon_families f on f.item_id = e.item_id
   where e.user_id = p_user and e.slot = p_slot and e.equip_slot = 'weapon';
  v_cin := public.hr_chest_held(p_user, p_slot, 'tower_cinders');
  v_wk := public.hr_chest_week_start(now());
  v_on := array(select f.key_family from public.hr_chest_key_families f where public.hr_feature_on(f.switch_id, p_user) order by f.key_family);
  v_tdry := public.hr_chest_warmth_of(p_user, p_slot, 'tower');
  select coalesce(jsonb_agg(jsonb_build_object('family', f.key_family, 'name', f.name, 'max', f.opens_per_week,
           'held_max', public.hr_chest_family_cap(p_user, f.key_family), 'per_hero', f.held_max,
           'opened', (select count(*) from public.chest_opens o where o.user_id = p_user and o.slot = p_slot and o.key_family = f.key_family
                                                                   and o.at >= v_wk)::int,
           'held', public.hr_chest_family_held(p_user, p_slot, f.key_family),
           'dry', public.hr_chest_warmth_of(p_user, p_slot, f.key_family),
           'warmth_pm', 1000 + least(public.hr_chest_warmth_of(p_user, p_slot, f.key_family)::bigint * v_lk.warmth_step_pm, v_lk.warmth_cap_pm - 1000))
           order by f.key_family), '[]'::jsonb)
    into v_kf from public.hr_chest_key_families f where f.key_family = any (v_on);
  select count(*) into v_fams from public.hr_chest_families;
  for v_k in select * from public.hr_chest_keys k where k.key_family = any (v_on) order by k.key_family, k.ground, k.from_landing loop
    v_def := coalesce((v_l.stokes ->> v_k.key_id)::int, 0);
    v_keys := v_keys || jsonb_build_array(jsonb_build_object(
      'key', v_k.key_id, 'family', v_k.key_family, 'item', v_k.item_id, 'name', v_k.name, 'from', v_k.from_landing, 'skill_plus', v_k.skill_plus,
      'gear', v_k.gear, 'ground', v_k.ground, 'helmet_pm', v_k.helmet_pm,
      'held', public.hr_chest_held(p_user, p_slot, v_k.item_id), 'base_pm', v_k.weapon_pm,
      'chance_ppm', public.hr_chest_chance_ppm(v_k.weapon_pm, public.hr_chest_warmth_of(p_user, p_slot, v_k.key_family), v_def), 'stokes_default', v_def,
      'stokes', coalesce((select jsonb_agg(jsonb_build_object('n', s.stokes, 'pm', s.pm, 'cost', s.keys * v_k.cinders) order by s.stokes)
                            from public.hr_chest_stokes s), '[]'::jsonb),
      'inside', jsonb_build_object('tower_cinders', v_k.cinders) || jsonb_build_object(v_k.salts_item, v_k.salts_qty)
                || jsonb_build_object(v_k.food_item, v_k.food_qty),
      -- READY: a weapon key holds a weapon of every family, an armor key a piece of every slot and weight (two slots x three weights)
      'ready', case when v_k.gear = 'armor' then (select count(*) from public.hr_chest_armor a where a.key_id = v_k.key_id) = 6
                    else (select count(*) from public.hr_chest_weapons w where w.key_id = v_k.key_id) = v_fams end,
      'armor', case when v_k.gear = 'armor' then coalesce((select jsonb_agg(jsonb_build_object('slot', a.slot, 'weight', a.weight, 'item', a.item_id)
                                                                  order by a.slot collate "C", array_position(array['heavy', 'medium', 'light'], a.weight))
                                                             from public.hr_chest_armor a where a.key_id = v_k.key_id), '[]'::jsonb) end,
      -- the super-rare outfits this key can find and their chance (permille), in the order the open stacks them
      'outfits', coalesce((select jsonb_agg(jsonb_build_object('outfit', o.outfit_id, 'item', o.item_id, 'pm', o.pm) order by o.outfit_id collate "C")
                             from public.hr_chest_outfits o where o.key_id = v_k.key_id), '[]'::jsonb),
      -- CHEST-SIGNATURES: the Signatures this key's lock finds and a key's chance at each, in the order the open stacks them
      'signatures', case when v_sig then coalesce((select jsonb_agg(jsonb_build_object('signature', d.signature_id, 'slot', d.slot, 'base', d.base,
                                                          'ppm', d.chance_ppm) order by d.signature_id collate "C")
                                                    from public.hr_signature_chest_drops d where d.key_id = v_k.key_id), '[]'::jsonb)
                         else '[]'::jsonb end));
  end loop;
  return jsonb_build_object('on', public.hr_feature_on('burning_tower', p_user), 'dry', v_tdry, 'opens', coalesce(v_l.opens, 0),
    'warmth_pm', 1000 + least(v_tdry::bigint * v_lk.warmth_step_pm, v_lk.warmth_cap_pm - 1000),
    'per_call', v_lk.per_call, 'own_pm', v_lk.own_pm, 'own_family', v_own, 'week_ends', v_wk + interval '7 days', 'families', v_kf,
    -- CHEST-SHORT-CINDERS (1668-chest-short-cinders.sql): this server refuses a press whose Cinders don't cover its boost, instead of lowering it
    'refusesShortCinders', true,
    'cinders', v_cin, 'keys', v_keys);
end $function$;
