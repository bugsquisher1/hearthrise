-- supabase/current/hr_cache_pick.sql: hr_cache_pick AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_cache_pick

CREATE OR REPLACE FUNCTION public.hr_cache_pick(p_slot integer, p_offer uuid, p_n integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'cache_pick';
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_o public.cache_offers%rowtype; v_one jsonb; v_a jsonb;
  v_room jsonb;   -- CACHE-STORAGE (2345-caches-to-storage.sql): where the pick lands, { bag, storage }
begin
  -- GROUND-CACHES (1438-ground-caches.sql §4): THE FREE PRESS: offer p_n (from 0) of the hero's open cache, and the cache is done.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_offer is null or p_n is null or p_n < 0 or p_n > 7 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_key := 'cache_pick:' || p_offer || ':' || p_n;
  v_r := public.hr_cache_replayed(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  -- CACHE-OWN-RATE (3590-cache-own-rate.sql): one by one is two presses a cache, never the hunt's thirty
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'cache_hand', 240, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'cache_hand') - 240) > 0 then
      perform public.hr_record_rejection(v_uid, p_slot, c_verb, 'rate_limited', jsonb_build_object('limit', 240, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'cache_hand') - 240)); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_cache_enter(c_verb, v_uid, p_slot, p_idem, v_key);
  if v_r is not null then return v_r; end if;
  select * into v_o from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot and o.id = p_offer for update;
  if v_o.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_offer', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  v_one := v_o.offers->p_n;
  if v_one is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  -- the Trait pieces' switch holds for an offer drawn before it was thrown (hr_reroll_pick's pieces_dark): the other offers stay open
  if v_one->>'kind' = 'trait' and not public.hr_flag_on('trait_pieces') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'pieces_dark', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  begin
    delete from public.cache_offers where id = v_o.id;
    if v_one->>'kind' = 'trait' then perform public.hr_cache_piece(v_uid, p_slot, v_o.item_id, v_one, v_o.id, 0); end if;
    -- CACHE-STORAGE: an item the bag has no space for goes to the account's Storage; with no room there either the offer stays open
    v_room := case when v_one->>'kind' in ('trait', 'coin') then '{"bag": {}, "storage": {}}'::jsonb
                   else public.hr_room_split(v_uid, p_slot, jsonb_build_object(v_one->>'item', (v_one->>'qty')::bigint), 0) end;
    if v_room is null then raise exception using errcode = 'HRC06', message = 'cache_pick: no room'; end if;
    v_a := public.hr_storage_land(v_uid, p_slot, v_room->'storage', 'shop', v_key, jsonb_build_object('reason', c_verb, 'cache', v_o.item_id, 'offer', v_o.id));
    if v_a is not null then raise exception using errcode = 'HRC01', message = 'cache_pick: hr_storage_land refused'; end if;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem,
             case v_one->>'kind' when 'trait' then '{}'::jsonb when 'coin' then jsonb_build_object('gold', (v_one->>'qty')::bigint)
                  else jsonb_build_object('items', v_room->'bag') end
             || jsonb_build_object('journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', v_o.item_id, 'offer', v_o.id, 'took', v_one))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_pick: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_pick: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
    -- a Trait row a later catalogue dropped: that offer refuses, the others stay open
    when sqlstate 'HRC03' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered', 'quote', public.hr_cache_quote_of(v_uid, p_slot)));
    when sqlstate 'HRC06' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'quote', public.hr_cache_quote_of(v_uid, p_slot)));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot), 'took', v_one)
    || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_room->'storage') else '{}'::jsonb end;
end $function$;
