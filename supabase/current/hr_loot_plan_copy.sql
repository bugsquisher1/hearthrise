-- supabase/current/hr_loot_plan_copy.sql: hr_loot_plan_copy AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_loot_plan_copy

CREATE OR REPLACE FUNCTION public.hr_loot_plan_copy(p_slot integer, p_from integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'loot_plan_copy';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_row  record;
  v_changed int := 0;
  v_skipped int := 0;
begin
  -- LOOT-PLAN-COPY (2027-04-24-loot-plan-copy.sql): hero p_slot's loot plan becomes hero p_from's, both the caller's own.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or p_from is null or p_from < 0 or p_from > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_from = p_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb || ':' || p_from);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2, E-2): the commit reads the loot plan (the pickup filter): copied in town only.
  v_r := public.hr_hunt_open_refusal('loot_plan_copy', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE SOURCE IS THIS ACCOUNT'S OR NOBODY'S: read under auth.uid() only, so another account's hero in that slot is no source.
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_from) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_source')); end if;
  for v_row in
    select item_id, coalesce(s.loot_rule, 'keep') as want, coalesce(d.loot_rule, 'keep') as have, d.locked, d.restock
      from (select r.item_id, r.loot_rule from public.player_item_rules r
             where r.user_id = v_uid and r.slot = p_from and r.loot_rule <> 'keep') s
      full join (select r.item_id, r.loot_rule, r.locked, r.restock from public.player_item_rules r
                  where r.user_id = v_uid and r.slot = p_slot) d using (item_id)
     order by item_id
  loop
    if v_row.want = v_row.have then continue; end if;
    if public.hr_loot_plan_refusal(v_row.item_id, v_row.want) is not null then v_skipped := v_skipped + 1; continue; end if;
    perform public.hr_item_rule_put(v_uid, p_slot, v_row.item_id, v_row.locked, v_row.want, v_row.restock);
    v_changed := v_changed + 1;
  end loop;
  v_r := jsonb_build_object('ok', true, 'from', p_from, 'changed', v_changed, 'skipped', v_skipped,
    'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb || ':' || p_from, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
