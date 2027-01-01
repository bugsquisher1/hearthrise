-- supabase/current/hr_town_show.sql: hr_town_show AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_show

CREATE OR REPLACE FUNCTION public.hr_town_show(p_slot integer, p_show text, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_rule  public.hr_sink_rules%rowtype;
  v_verb  text; v_r jsonb; v_ver bigint; v_hunt text; v_map text; v_n int; v_price bigint;
  v_free  timestamptz; v_end timestamptz; v_a jsonb; v_quiet boolean; v_msg uuid; v_place jsonb; v_me jsonb; v_behind text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 1 or p_price > 1000000000 then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if p_show is null or p_show !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_show')); end if;
  v_verb := 'town_show:' || p_show || ':' || p_price;
  -- A RETRY of a decided key answers that decision and charges nothing again
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('town_show', p_slot, v_r); end if;
  -- THE CATALOGUE: a show row names this offer
  select * into v_rule from public.hr_sink_rules r where p_show = any (r.offers) and r.seconds is not null;
  if not found then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'not_a_show')); end if;
  v_map := (select m.map_id from public.hr_town_maps m where m.main);
  if v_map is null then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not public.hr_rate_ok(v_uid, 'town_show', v_rule.per_minute, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE HERO: its lock, its row, its open hunt (the shows are in town)
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('town_show', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select h.hunt_id into v_hunt from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_hunt) then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'hunting', 'hunt', v_hunt, 'sink', v_rule.sink_id)); end if;
  -- THE ACCOUNT'S DAY, under its key: two heroes pressing together pay the climb in order
  perform public.hr_sink_lock(v_uid);
  v_n := public.hr_sink_bought_today(v_uid, 'town_show', v_rule.offers);
  -- past the ladder's top is the day's cap: tools/gen-gold-sinks.mjs holds per_day to the ladder's length
  v_price := public.hr_town_sink_price(v_uid, v_rule.sink_id, v_n);
  if v_price is null then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'show_limit', 'sink', v_rule.sink_id, 'per_day', v_rule.per_day)); end if;
  if v_price <> p_price then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'sink', v_rule.sink_id, 'price', v_price, 'n', v_n, 'per_day', v_rule.per_day)); end if;
  -- THE TOWN'S QUEUE, read before the charge so the usual refusal charges nothing at all
  v_free := public.hr_town_show_free_at(v_map, v_rule.sink_id);
  if v_free > now() + make_interval(secs => v_rule.book_s) then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'show_busy', 'sink', v_rule.sink_id,
      'wait_s', ceil(extract(epoch from (v_free - now())) - v_rule.book_s)::int, 'booked_s', ceil(extract(epoch from (v_free - now())))::int)); end if;
  begin
    -- THE CHARGE: gold only, never an xp key and never an item. Exactly one journal row.
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_price,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'town_show', 'sink', v_rule.sink_id, 'n', v_n + 1, 'map', v_map))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection('town_show', p_slot, v_a || jsonb_build_object('ok', false)); end if;
    -- THE TOWN'S KEY, LAST. A queue that filled while this waited raises and rolls back whole: nobody pays for a refused show.
    perform pg_advisory_xact_lock(hashtextextended(case when v_rule.sink_id = 'powder' then 'hr:hearth:' else 'hr:round:' end || v_map, 0));
    v_free := public.hr_town_show_free_at(v_map, v_rule.sink_id);
    if v_free > now() + make_interval(secs => v_rule.book_s) then raise exception using errcode = 'HR938', message = 'show_busy'; end if;
    v_end := v_free + make_interval(secs => v_rule.seconds);
    -- THE LINE: the server's sentence and the stamped name, no player text. A quiet hero pays and shows with no name and no line.
    select coalesce(ps.presence_quiet, false) into v_quiet from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
    if not v_quiet then
      v_msg := gen_random_uuid();
      -- from_name is stamped by hr_chat_name_authority; the placeholder never shows. A notice has no Level, which no player's line ever lacks.
      if v_rule.sink_id = 'powder' then
        insert into public.chat_messages (id, channel, from_id, from_name, from_slot, from_role, body)
        values (v_msg, public.hr_chat_zone_of(v_uid, p_slot), v_uid, 'Adventurer', p_slot, 'notice', 'threw ' || initcap(p_show) || ' on the Great Hearth.');
      else
        insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
        values (v_msg, 'system', v_uid, 'Adventurer', p_slot, 'stood a round at the Tavern.');
      end if;
    end if;
    insert into public.town_shows (map_id, sink_id, show_id, user_id, slot, price, starts_at, ends_at, message_id)
    values (v_map, v_rule.sink_id, p_show, v_uid, p_slot, v_price, v_free, v_end, v_msg);
    perform public.hr_gold_given_add(v_uid, p_slot, v_price);
    -- ROUND-BONUS (1629-round-bonus.sql): this round's hours of party damage, from now or from the end of the hours still held, and never
    -- before the seed horizon of a hunt the account has open (hr_hunt_seed_horizon): a round bought as a death shows coming cannot reach it
    if v_rule.bonus_hours[v_n + 1] is not null and v_rule.bonus_pm is not null and public.hr_feature_on('round_bonus', v_uid) then
      insert into public.account_round_hours (user_id, from_at, until_at, pm)
        select v_uid, f.at, f.at + make_interval(hours => v_rule.bonus_hours[v_n + 1]), v_rule.bonus_pm
          from (select greatest(now(), coalesce(max(h.until_at), now()),
                                (select max(public.hr_hunt_seed_horizon(o.id)) from public.hunt_sessions o where o.user_id = v_uid and o.ended_at is null)) as at
                  from public.account_round_hours h where h.user_id = v_uid) f;
      delete from public.account_round_hours h where h.user_id = v_uid and h.until_at < now() - interval '30 days';
    end if;
    delete from public.town_shows s where s.map_id = v_map and s.sink_id = v_rule.sink_id and s.ends_at < now() - interval '30 days';
  exception when sqlstate 'HR938' then
    return public.hr_note_rejection('town_show', p_slot, jsonb_build_object('ok', false, 'error', 'show_busy', 'sink', v_rule.sink_id,
      'wait_s', greatest(1, ceil(extract(epoch from (v_free - now())) - v_rule.book_s))::int, 'booked_s', ceil(extract(epoch from (v_free - now())))::int));
  end;
  -- A POWDER: THE HERO WALKS TO THE FIRE, a free fuel stand (display presence; nothing waits on it)
  if v_rule.sink_id = 'powder' then
    select f.item_id into v_behind from public.hearth_flames f where f.map_id = v_map and f.ends_at > now() order by f.ends_at desc limit 1;
    if public.hr_flag_on('town_presence') then
      insert into public.town_seen as ts (user_id, slot, seen_at) values (v_uid, p_slot, now())
        on conflict (user_id, slot) do update set seen_at = excluded.seen_at;
      v_place := public.hr_town_place(v_uid, p_slot, v_map, 'hearth', 'visit');
      if v_place->>'ok' = 'true' then v_me := v_place->'me'; end if;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'sink', v_rule.sink_id, 'show', p_show, 'price', v_price, 'n', v_n + 1, 'per_day', v_rule.per_day,
    'from_ms', floor(extract(epoch from v_free) * 1000)::bigint, 'until_ms', floor(extract(epoch from v_end) * 1000)::bigint, 'behind', v_behind, 'me', v_me);
end $function$;
