-- supabase/current/hr_hearth_burn.sql: hr_hearth_burn AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hearth_burn

CREATE OR REPLACE FUNCTION public.hr_hearth_burn(p_slot integer, p_item text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_per_min constant int := 10;
  v_uid   uuid := auth.uid();
  v_verb  text;
  v_r     jsonb;
  v_ver   bigint;
  v_hunt  text;
  v_fuel  public.hr_hearth_named%rowtype;
  v_rule  public.hr_hearth_rule%rowtype;
  v_have  bigint; v_n int;
  v_map   text;
  v_start timestamptz; v_end timestamptz;
  v_a     jsonb; v_quiet boolean; v_msg uuid; v_place jsonb; v_me jsonb;
  v_fl    public.company_flame%rowtype; v_burst bigint; v_h1 bigint; v_meta jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_fuel')); end if;
  v_verb := 'hearth_burn:' || p_item;
  -- A RETRY of a decided key answers that decision (a burn already made answers ok and burns nothing again)
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hearth_burn', p_slot, v_r); end if;
  if not public.hr_rate_ok(v_uid, 'hearth_burn', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE HERO: its lock, its row, its open hunt (the Hearth is in town)
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql): the read above
  -- ran before the first press committed, and past this point hr_apply answers a decided key ok and replayed, charging nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hearth_burn', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select h.hunt_id into v_hunt from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_hunt) then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hunting', 'hunt', v_hunt)); end if;
  -- THE CATALOGUE: a named fuel, and the rule
  select * into v_fuel from public.hr_hearth_named where item_id = p_item;
  if not found then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_fuel')); end if;
  select * into v_rule from public.hr_hearth_rule where id;
  v_map := (select m.map_id from public.hr_town_maps m where m.main);
  if not found or v_rule.id is null or v_map is null then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  -- THE HERO HOLDS ONE, IN ITS BAG (the item menu is the bag's)
  select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item;
  if coalesce(v_have, 0) < 1 then return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'no_item')); end if;
  -- 1155 (a): NO INNER FLAME LEVEL IS ASKED: the old skill retired (02 2b); a named fuel burns for any hero who holds it.
  -- THE HERO'S DAY (the server's UTC day)
  select count(*) into v_n from public.hearth_flames f
   where f.user_id = v_uid and f.slot = p_slot and f.created_at >= public.hr_utc_day_start(now());
  if v_n >= v_rule.per_day then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hearth_limit', 'per_day', v_rule.per_day)); end if;
  -- THE TOWN'S HEARTH, READ BEFORE THE BURN so the usual refusal moves nothing: one burn at a time per town; a colour queues behind the last one, up to queue_s ahead
  v_start := greatest(now(), coalesce((select max(f.ends_at) from public.hearth_flames f where f.map_id = v_map), now()));
  if v_start > now() + make_interval(secs => v_rule.queue_s) then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hearth_busy',
      'wait_s', ceil(extract(epoch from (v_start - now())) - v_rule.queue_s)::int)); end if;
  v_meta := jsonb_build_object('reason', 'hearth_named', 'flame', v_fuel.flame, 'secs', v_fuel.secs, 'from', v_start, 'map', v_map);
  -- 1155 (b): THE COMPANY FLAME'S BURST, lit only: the row is taken after the hero and before hr_apply, the order hr_flame_burn takes them
  if public.hr_flag_on('inner_flame') then
    insert into public.company_flame (user_id) values (v_uid) on conflict (user_id) do nothing;
    select * into v_fl from public.company_flame where user_id = v_uid for update;
    v_burst := public.hr_flame_burst_mpts(v_fl.flame_level);
    v_h1 := greatest(v_fl.height_mpts, least(v_fl.height_mpts + v_burst, public.hr_flame_room_mpts(v_fl.flame_level) + v_burst));
    v_meta := v_meta || jsonb_build_object('burst_mpts', v_h1 - v_fl.height_mpts, 'height_before', v_fl.height_mpts, 'height_after', v_h1);
  end if;
  begin
    -- THE BURN: the item, journalled, exactly once on this key (1155 (a): no XP moves)
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'items', jsonb_build_object(p_item, -1),
             'journal', jsonb_build_object('kind', 'craft', 'intent', v_verb, 'meta', v_meta)));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection('hearth_burn', p_slot, v_a || jsonb_build_object('ok', false)); end if;
    -- A KEY THIS CALL DID NOT DECIDE moves nothing more (never reached while the read above holds under the lock).
    if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', true, 'replayed', true); end if;
    -- 1155 (b): the burst lands with the burn, inside this block, so a hearth_busy below rolls both back
    if v_fl.user_id is not null and v_h1 <> v_fl.height_mpts then
      update public.company_flame set height_mpts = v_h1, updated_at = now() where user_id = v_uid;
    end if;
    -- THE HEARTH'S KEY, LAST, as hr_town_show takes it: held over hr_apply it deadlocked a burn against the same account's powder (tests/town-shows-race.mjs R4).
    -- A queue that filled while this waited raises and rolls the burn back whole: the item and the burst stay where they were.
    perform pg_advisory_xact_lock(hashtextextended('hr:hearth:' || v_map, 0));
    v_start := greatest(now(), coalesce((select max(f.ends_at) from public.hearth_flames f where f.map_id = v_map), now()));
    if v_start > now() + make_interval(secs => v_rule.queue_s) then raise exception using errcode = 'HR942', message = 'hearth_busy'; end if;
    v_end := v_start + make_interval(secs => v_fuel.secs);
    -- THE SQUARE: a system line naming the burner (never a quiet hero), then the colour
    select coalesce(ps.presence_quiet, false) into v_quiet from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
    if not v_quiet then
      v_msg := gen_random_uuid();
      -- from_name is stamped by hr_chat_name_authority (the character's name); the placeholder never shows
      insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
      values (v_msg, 'system', v_uid, 'Adventurer', p_slot, 'fed the Great Hearth a [[item:' || p_item || ']].');
    end if;
    insert into public.hearth_flames (map_id, item_id, flame, user_id, slot, starts_at, ends_at, message_id)
    values (v_map, p_item, v_fuel.flame, v_uid, p_slot, v_start, v_end, v_msg);
    -- A NAMED FUEL NEVER WAITS: bought flames move out of its way, each still burning for every second paid for
    perform public.hr_town_show_push(v_map, v_start, v_end);
  exception when sqlstate 'HR942' then
    return public.hr_note_rejection('hearth_burn', p_slot, jsonb_build_object('ok', false, 'error', 'hearth_busy',
      'wait_s', greatest(1, ceil(extract(epoch from (v_start - now())) - v_rule.queue_s))::int));
  end;
  -- THE HERO WALKS TO THE FIRE: a free fuel stand (display presence; no output waits on it)
  if public.hr_flag_on('town_presence') then
    insert into public.town_seen as ts (user_id, slot, seen_at) values (v_uid, p_slot, now())
      on conflict (user_id, slot) do update set seen_at = excluded.seen_at;
    v_place := public.hr_town_place(v_uid, p_slot, v_map, 'hearth', 'visit');
    if v_place->>'ok' = 'true' then v_me := v_place->'me'; end if;
  end if;
  -- 1155 (c): the hero as the burn left it (rule 11); burst_mpts is null while the flame is dark
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'item', p_item,
    'flame', jsonb_build_object('flame', v_fuel.flame, 'from_ms', floor(extract(epoch from v_start) * 1000)::bigint,
                                'until_ms', floor(extract(epoch from v_end) * 1000)::bigint),
    'burst_mpts', case when v_fl.user_id is not null then v_h1 - v_fl.height_mpts end,
    'me', v_me, 'envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
