-- supabase/current/hr_hunt_section_view.sql: hr_hunt_section_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_section_view

CREATE OR REPLACE FUNCTION public.hr_hunt_section_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  s       public.hunt_sessions%rowtype;
  i       public.hunt_instances%rowtype;
  ps      public.player_state%rowtype;
  v_shape public.hr_hunt_world_shape%rowtype;
  v_wj    jsonb;
  v_uf    jsonb;
  v_units jsonb := '[]'::jsonb;
  v_me    jsonb;
  v_u     jsonb;
  v_side  text;
  v_kind  text;
  v_pose  jsonb;
  v_hpx   bigint;
  v_lv    int;
  v_lo    bigint;
  v_hi    bigint;
  v_hpmax numeric;
  v_mpmax numeric;
  v_vit   jsonb;
begin
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot
   order by (h.ended_at is null) desc, h.entered_at desc, h.id limit 1;
  if s.id is null then return null; end if;
  select * into i from public.hunt_instances where id = s.instance_id;
  select * into ps from public.player_state where user_id = p_user and slot = p_slot;
  select * into v_shape from public.hr_hunt_world_shape where id;
  if s.ended_at is null and i.world is not null then
    begin
      v_wj := i.world::jsonb;
    exception when others then
      v_wj := null;
    end;
  end if;
  if v_wj is not null and jsonb_typeof(v_wj) = 'object' and v_shape.id
     and (v_wj->>'v') = v_shape.version::text and (v_wj->>'s') = v_shape.shape::text
     and jsonb_typeof(v_wj->'u') = 'array' then
    v_uf := v_shape.fields->'unit';
    for v_u in select e from jsonb_array_elements(v_wj->'u') e loop
      v_side := case when v_u->>((v_uf->>'side')::int) = 'hero' then 'hero' else 'monster' end;
      v_kind := v_u->>((v_uf->>'kind')::int);
      v_units := v_units || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'u', v_u->((v_uf->>'id')::int), 'side', v_side,
        'kind', case when v_side = 'monster' then v_kind end,
        'boss', case when v_side = 'monster' then exists (select 1 from public.hr_activities a
                                                            where a.kind = 'combat' and a.activity_id = v_kind and a.is_boss) end,
        'alive', v_u->((v_uf->>'alive')::int),
        'x', v_u->((v_uf->>'x')::int), 'y', v_u->((v_uf->>'y')::int),
        'hp', v_u->((v_uf->>'hp')::int), 'hp_max', v_u->((v_uf->>'maxHp')::int))));
      if v_side = 'hero' and s.unit_id is not null and (v_u->>((v_uf->>'id')::int))::int = s.unit_id then v_me := v_u; end if;
    end loop;
    v_pose := jsonb_build_object('at_ms', floor(extract(epoch from i.settled_to) * 1000)::bigint,
                                 'world_swing', i.world_swing, 'units', v_units);
  end if;
  -- LEVEL progress through its current Level (CORE_MODEL.md §2: kills only).
  v_vit := public.hr_vitals_of(p_user, p_slot);
  v_hpx := ps.level_xp;
  v_lv := (v_vit->>'level')::int;
  v_lo := public.hr_char_xp_for_level(v_lv);
  v_hi := public.hr_char_xp_for_level(v_lv + 1);
  v_hpmax := coalesce((v_me->>((v_uf->>'maxHp')::int))::numeric, (v_vit->>'max_hp')::numeric);
  v_mpmax := coalesce((v_me->>((v_uf->>'maxMana')::int))::numeric, (v_vit->>'max_mana')::numeric);
  return jsonb_build_object(
    'session_id', s.id, 'hunt_id', s.hunt_id, 'ended', s.ended_at is not null,
    'hero', jsonb_build_object(
      'unit', s.unit_id,
      'name', public.hr_character_name(p_user, p_slot),
      'level', v_lv,
      'hp', coalesce(v_me->((v_uf->>'hp')::int), to_jsonb(ps.hp)),
      'hp_max', to_jsonb(v_hpmax),
      -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): before the hero stands in the world (a new hunt, a walk-in) it
      -- has its full mana, as its HP has its stored value (hunt-spawn.js heroUnit: mana ?? maxMana).
      'mana', coalesce(v_me->((v_uf->>'mana')::int), case when s.ended_at is null then to_jsonb(v_mpmax) end), 'mana_max', to_jsonb(v_mpmax),
      -- Per minute, at rest, times Prayer's regen rate (permille, hr_regen_permille).
      'hp_regen', floor(v_hpmax * public.hr_hunt_limit('ooc_regen_permille_s') * 60 * (v_vit->>'regen_pm')::int / 1000000)::bigint,
      'mana_regen', case when v_mpmax is not null then floor(v_mpmax * public.hr_hunt_limit('mana_regen_pct_min') * (v_vit->>'regen_pm')::int / 100000)::bigint end,
      'regen_pm', (v_vit->>'regen_pm')::int,
      'shield', v_me->((v_uf->>'shield')::int),
      'xp_pct', case when v_hi is not null and v_hi > v_lo then round(least(1, greatest(0, (v_hpx - v_lo)::numeric / (v_hi - v_lo))), 4) end),
    'pose', v_pose,
    'loot', coalesce((select jsonb_agg(jsonb_build_object('item', l.key, 'count', floor(l.value::numeric)::bigint) order by l.key)
                        from public.hunt_session_tally t, jsonb_each_text(coalesce(t.loot, '{}'::jsonb)) l
                       where t.session_id = s.id and l.value ~ '^[0-9]+(\.[0-9]+)?$' and l.value::numeric >= 1), '[]'::jsonb),
    'session', public.hr_hunt_view(s.id),
    -- PARTY-TOTALS (2127-party-totals.sql): the room's clock is its hunters'
    'instance', jsonb_build_object('id', i.id, 'kind', i.kind)
      || case when s.ended_at is null then jsonb_build_object('world_swing', i.world_swing, 'settled_to', i.settled_to) else '{}'::jsonb end)
    -- REMOVED-BY (1124-removed-by.sql): a hunt its party's leader ended (or is ending) names that leader's hero as it is called now; no key else
    || case when s.removed_by_user is not null and (s.ended_at is null or s.end_reason = 'left')
            then jsonb_build_object('removed_by', public.hr_character_name(s.removed_by_user, s.removed_by_slot)) else '{}'::jsonb end;
end $function$;
