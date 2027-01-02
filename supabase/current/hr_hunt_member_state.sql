-- supabase/current/hr_hunt_member_state.sql: hr_hunt_member_state AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_member_state

CREATE OR REPLACE FUNCTION public.hr_hunt_member_state(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- 2027-02-02-settle-cost.sql: one hunt member's ENGINE INPUTS, in hr_state_of's shape and by its expressions (each
-- key below is the hr_state_of key of the same name, copied, not re-derived): what hunt-settle.js memberInput reads
-- through envelope.js engineInputsFromEnvelope, and nothing else. A key added to that reader is added HERE, and
-- tests/hunt-sessions-settle.mjs MEMBER-STATE (the engine input built from this and from hr_state_of, compared)
-- goes red until it is.
declare v_st  public.player_state%rowtype;
        v_vit jsonb;
begin
  select * into v_st from public.player_state where user_id = p_user and slot = coalesce(p_slot, 0);
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- hr_state_of's `state.hp` is the stored HP held under the DERIVED max (Level and armour): the same call.
  v_vit := public.hr_vitals_of(p_user, v_st.slot);
  return jsonb_build_object(
    'ok', true,
    'version', v_st.version,
    -- GM-TOOLS (2027-03-13-gm-tools.sql): the engine rolls no Hearthfind for a walled hero (envelope.js).
    'gm', public.hr_gm_section(p_user, v_st.slot),
    -- TALENTS-ARMED (1141-talents-armed.sql): the Roads as the engine reads them (hunt-settle.js memberInput: the build, the standing rule's
    -- plan and the saved build it walks), null while the switch is off. hr_state_of's `talents` section carries the same three keys.
    'talents', public.hr_talents_engine_of(p_user, v_st.slot),
    'buffs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'type', e.v->>'type',
               'magnitude', (e.v->>'magnitude')::numeric,
               'until', e.v->>'until',
               'from', e.v->>'from',
               'scale', coalesce((e.v->>'scale')::numeric, 1),
               'remaining_ms', greatest(0, floor(
                 extract(epoch from ((e.v->>'until')::timestamptz - now())) * 1000))::bigint)
               order by (e.v->>'until')::timestamptz)
        from jsonb_array_elements(coalesce(v_st.buffs, '[]'::jsonb)) as e(v)
    ), '[]'::jsonb),
    'state', jsonb_build_object(
      -- BAG-FULL-ENDS-HUNT (1094-bag-full-ends-hunt.sql): the bag's cap in kinds, hr_state_of's own column, read by hunt-settle.js memberInput.
      'bank_cap', v_st.bank_cap,
      -- ACCOUNT GOLD (2026-12-15-account-gold.sql): ONE purse per account, every slot reads it.
      'gold', coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0),
      'hp', least(v_st.hp, (v_vit->>'max_hp')::int),
      'level_xp', v_st.level_xp,
      'hearthfind_ready', true,
      'deaths_lifetime', coalesce((select pp.value from public.player_progress pp
                                    where pp.user_id = p_user and pp.slot = v_st.slot
                                      and pp.kind = 'stat' and pp.key = 'deaths'
                                      and pp.period_key = ''), 0),
      'deaths_today',    coalesce((select pp.value from public.player_progress pp
                                    where pp.user_id = p_user and pp.slot = v_st.slot
                                      and pp.kind = 'stat' and pp.key = 'deaths'
                                      and pp.period_key = public.hr_utc_day_key(now())), 0)),
    -- the raw XP and the carried remainder (envelope.js reads .xp and .frac); the Level is the engine's own derivation
    'skills', coalesce((
      select jsonb_object_agg(skill_id, jsonb_build_object('xp', xp, 'frac', xp_frac))
        from public.player_skills where user_id = p_user and slot = v_st.slot), '{}'::jsonb),
    'inventory', coalesce((
      select jsonb_object_agg(item_id, qty)
        from public.player_inventory where user_id = p_user and slot = v_st.slot), '{}'::jsonb),
    'equipment', coalesce((
      select jsonb_object_agg(equip_slot, item_id)
        from public.player_equipment where user_id = p_user and slot = v_st.slot), '{}'::jsonb));
end $function$;
