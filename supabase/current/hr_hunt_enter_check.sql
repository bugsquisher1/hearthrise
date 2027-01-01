-- supabase/current/hr_hunt_enter_check.sql: hr_hunt_enter_check AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_enter_check

CREATE OR REPLACE FUNCTION public.hr_hunt_enter_check(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer, p_any_ground boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): every refusal hr_hunt_enter_for answers, in its order.
  -- null = this character may enter p_hunt now with this bag, set and hours. hr_hunt_enter_for asks it under its
  -- locks; the party view's seat readiness asks it without (p_any_ground: with no ground chosen yet, the ground's own
  -- checks, unknown_hunt / no_ground / party_hunt_mismatch / the admission gate, are left to Start).
  v_lines int := public.hr_hunt_limit('bag_lines');
  v_line  jsonb; v_item text; v_items text[] := '{}'; v_have bigint;
  v_ground boolean := not (coalesce(p_any_ground, false) and p_hunt is null);
  v_party uuid; v_ph text; v_sid uuid; v_shunt text;
  v_st    public.player_state%rowtype;
  v_r     jsonb;
begin
  if p_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not coalesce((select enabled from public.hr_hunt_config where id), false) then
    return jsonb_build_object('ok', false, 'error', 'hunts_paused'); end if;
  if v_ground then
    if p_hunt is null or not exists (select 1 from public.hr_hunt_travel where hunt_id = p_hunt) then
      return jsonb_build_object('ok', false, 'error', 'unknown_hunt'); end if;
    -- A HUNT IS FOUGHT ON A GROUND: no ground, no world, no hunt (spec §1.1).
    if not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
      return jsonb_build_object('ok', false, 'error', 'no_ground'); end if;
  end if;
  if p_preset is null or p_preset < 0 or p_preset >= public.hr_hunt_limit('presets') then
    return jsonb_build_object('ok', false, 'error', 'bad_preset'); end if;
  if p_hours is not null and (p_hours < public.hr_hunt_limit('hours_min') or p_hours > public.hr_hunt_limit('hours_max')) then
    return jsonb_build_object('ok', false, 'error', 'bad_hours'); end if;
  -- THE BAG, shape.
  if p_bag is null then p_bag := '[]'::jsonb; end if;
  if jsonb_typeof(p_bag) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'bad_bag'); end if;
  if jsonb_array_length(p_bag) > v_lines then
    return jsonb_build_object('ok', false, 'error', 'too_many_lines', 'max', v_lines); end if;
  for v_line in select value from jsonb_array_elements(p_bag) loop
    if jsonb_typeof(v_line) <> 'object' or exists (select 1 from jsonb_object_keys(v_line) k where k not in ('item', 'qty', 'essential'))
       or jsonb_typeof(v_line->'item') is distinct from 'string' or jsonb_typeof(v_line->'qty') is distinct from 'number'
       or (v_line ? 'essential' and jsonb_typeof(v_line->'essential') <> 'boolean') then
      return jsonb_build_object('ok', false, 'error', 'bad_bag'); end if;
    v_item := v_line->>'item';
    if not exists (select 1 from public.hr_hunt_supplies where item_id = v_item) then
      return jsonb_build_object('ok', false, 'error', 'unknown_supply', 'item', left(v_item, 64)); end if;
    if v_item = any (v_items) then
      return jsonb_build_object('ok', false, 'error', 'duplicate_line', 'item', v_item); end if;
    v_items := v_items || v_item;
    if (v_line->>'qty') !~ '^[0-9]{1,7}$' or (v_line->>'qty')::bigint < 1 or (v_line->>'qty')::bigint > 100000 then
      return jsonb_build_object('ok', false, 'error', 'bad_qty', 'item', v_item); end if;
  end loop;
  -- A PARTY MEMBER ENTERS ITS PARTY'S GROUND (a ground-less party matches no hunt).
  -- PARTY-TRAINS (1687-job-then-train.sql): ...except through the training door (hr_training_start names its ground in hr.training, a
  -- setting no client role can set): a member trains on its own instance, as a member works a job on its own.
  v_party := case when (current_setting('hr.training', true) is not distinct from p_hunt and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then null else public.hr_hunt_party_of(p_uid, p_slot) end;
  if v_ground and v_party is not null then
    select p.hunt_id into v_ph from public.hunt_parties p where p.id = v_party;
    if v_ph is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'party_hunt_mismatch', 'hunt', v_ph); end if;
  end if;
  select * into v_st from public.player_state where user_id = p_uid and slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  select h.id, h.hunt_id into v_sid, v_shunt from public.hunt_sessions h
   where h.user_id = p_uid and h.slot = p_slot and h.ended_at is null;
  if v_sid is not null then
    return jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_sid, 'hunt', v_shunt); end if;
  -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): a hero working a trade job does nothing else (1073's hr_trade_job_busy raises HRJ01 when its
  -- pointer leaves idle). The door says so first, by name, so the party view's seat reads not ready and no start reaches the raise.
  if exists (select 1 from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null) then
    return jsonb_build_object('ok', false, 'error', 'trade_job_open', 'job',
      (select jsonb_build_object('recipe', j.recipe, 'name', (select r.name from public.hr_trade_recipes r where r.recipe = j.recipe))
         from public.trade_jobs j where j.user_id = p_uid and j.slot = p_slot and j.settled_at is null limit 1)); end if;
  -- A TOWN ACTIVITY YIELDS TO THE HUNT (gathering, an artisan run, training); anything else running refuses.
  if v_st.active_kind not in ('gather', 'artisan', 'training') and v_st.active_kind <> 'idle' then
    return jsonb_build_object('ok', false, 'error', 'activity_running', 'active_kind', v_st.active_kind); end if;
  if p_preset <> 0 and not exists (select 1 from public.player_action_sets a where a.user_id = p_uid and a.slot = p_slot and a.preset = p_preset) then
    return jsonb_build_object('ok', false, 'error', 'unknown_preset'); end if;
  if v_ground then
    v_r := public.hr_hunt_admit(p_uid, p_slot, p_hunt);
    if v_r is not null then return v_r; end if;
  end if;
  -- FULL-BAG-STAYS-HOME (1205-full-bag-stays-home.sql): a bag with no free space (its kinds as hr_apply's fuse counts them, at or
  -- over bank_cap) picks nothing up, so its hero starts no hunt: one predicate for every door, and a party's Start names the seat. A
  -- training session (it picks nothing up) opens as the STAMINA rule's TRAINING clause opens it.
  -- CARRY-ON-ROOM (2341-carry-on-tally-room.sql): supplies Carry On itself just took from Storage (hr.carry_drew, set for this hero round this call) and
  -- the pack carries off whole take no space: they leave the bag at this same start.
  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): refused only with Storage full too, where the loot would go.
  if (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot
        and not (coalesce((nullif(current_setting('hr.carry_drew', true), '')::jsonb -> (p_uid::text || ':' || p_slot::text)) ? pi.item_id, false)
                 and exists (select 1 from jsonb_array_elements(p_bag) l where l->>'item' = pi.item_id and (l->>'qty')::bigint >= pi.qty))) >= v_st.bank_cap
     and public.hr_storage_room_used(p_uid) >= public.hr_storage_room_cap(p_uid)
     and not (v_ground and current_setting('hr.training', true) is not distinct from p_hunt
              and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then
    return jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_st.bank_cap,
      'used', (select count(*) from public.player_inventory pi where pi.user_id = p_uid and pi.slot = p_slot)); end if;
  -- STAMINA: an empty pool cannot start a hunt. TRAINING (2027-04-16-combat-training.sql): a training session spends none, so the
  -- start its one door runs (hr_training_start names the ground in hr.training for its own transaction) opens on an empty pool.
  if coalesce(public.hr_stamina_of(p_uid, p_slot, now()), 0) <= 0
     and not (v_ground and current_setting('hr.training', true) is not distinct from p_hunt
              and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then
    return jsonb_build_object('ok', false, 'error', 'no_stamina'); end if;
  for v_line in select value from jsonb_array_elements(p_bag) loop
    select qty into v_have from public.player_inventory
     where user_id = p_uid and slot = p_slot and item_id = v_line->>'item';
    if coalesce(v_have, 0) < (v_line->>'qty')::bigint then
      return jsonb_build_object('ok', false, 'error', 'insufficient_item',
        'item', v_line->>'item', 'have', coalesce(v_have, 0), 'need', (v_line->>'qty')::bigint); end if;
  end loop;
  return null;
end $function$;
