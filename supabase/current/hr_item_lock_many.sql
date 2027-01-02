-- supabase/current/hr_item_lock_many.sql: hr_item_lock_many AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_item_lock_many

CREATE OR REPLACE FUNCTION public.hr_item_lock_many(p_slot integer, p_items jsonb, p_locked boolean, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_max_items constant int := 200;
  c_verb      constant text := 'item_lock_many';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_verb text;
  v_item text;
  v_row  public.player_item_rules%rowtype;
  v_n    int := 0;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_locked is null or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  if jsonb_array_length(p_items) > c_max_items then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many_items', 'max', c_max_items)); end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^[a-z0-9_]{1,64}$')
     or (select count(distinct e #>> '{}') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  v_verb := c_verb || ':' || case when p_locked then 'on' else 'off' end || ':' || left(md5(p_items::text), 16);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select e.v #>> '{}' into v_item
    from jsonb_array_elements(p_items) with ordinality as e(v, i)
   where not exists (select 1 from public.hr_items where item_id = e.v #>> '{}')
   order by e.i limit 1;
  if v_item is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_item)); end if;
  -- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): one press at a time for the account, taken before any hero; a hero out hunting plays it from its seed horizon
  perform public.hr_item_rules_key(v_uid);
  perform public.hr_hunt_lock(v_uid, p_slot);
  perform public.hr_item_holds_prune(v_uid);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  for v_item in select e.v #>> '{}' from jsonb_array_elements(p_items) with ordinality as e(v, i) order by e.i loop
    select * into v_row from public.player_item_rules where user_id = v_uid and slot = p_slot and item_id = v_item for update;
    perform public.hr_item_rule_put(v_uid, p_slot, v_item, p_locked, v_row.loot_rule, v_row.restock);
    v_n := v_n + 1;
  end loop;
  v_r := jsonb_build_object('ok', true, 'count', v_n, 'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
