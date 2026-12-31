-- supabase/current/hr_cache_open.sql: hr_cache_open AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_cache_open

CREATE OR REPLACE FUNCTION public.hr_cache_open(p_slot integer, p_item text, p_fee bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'cache_open';
  v_uid uuid := auth.uid(); v_r jsonb; v_key text; v_fee bigint; v_offers jsonb; v_id uuid := gen_random_uuid(); v_a jsonb;
begin
  -- GROUND-CACHES (1438-ground-caches.sql §4): THE PAID PRESS. Contract and refusals: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('ground_caches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_key := 'cache_open:' || p_item;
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
  select g.fee into v_fee from public.hr_cache_grounds g where g.item_id = p_item;
  if v_fee is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache')); end if;
  if exists (select 1 from public.cache_offers o where o.user_id = v_uid and o.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'offer_open', 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  -- A LOCKED cache opens by hand (the player pressed Open on it): the lock keeps it from a sale, Dispatch and a plan (hr_cache_open_many), never from this
  if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = p_item and i.qty > 0) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_cache')); end if;
  -- THE FEE IS THE SERVER'S: what the player saw is compared and never used
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', public.hr_cache_quote_of(v_uid, p_slot))); end if;
  /* ALL OR NOTHING: the day's count, the draw (it writes what it led to: 2321-cache-steer-once.sql), the offer, then the cache and the fee through hr_apply. A refusal takes all of it back, the draw unnamed. */
  begin
    if public.hr_cache_day_left(v_uid) < 1 then raise exception using errcode = 'HRC04', message = 'cache_open: the day is spent'; end if;
    v_offers := public.hr_cache_draw(v_uid, p_slot, p_item);
    if v_offers is null then raise exception using errcode = 'HRC05', message = 'cache_open: no such cache'; end if;
    insert into public.cache_offers (user_id, slot, id, item_id, offers) values (v_uid, p_slot, v_id, p_item, v_offers);
    update public.cache_days set opened = opened + 1 where user_id = v_uid;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version from public.player_state s where s.user_id = v_uid and s.slot = p_slot), p_idem, jsonb_build_object(
             'gold', -v_fee, 'items', jsonb_build_object(p_item, -1),
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
                                           'meta', jsonb_build_object('reason', c_verb, 'cache', p_item, 'offer', v_id, 'offers', v_offers, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC01', message = 'cache_open: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRC02', message = 'cache_open: replayed'; end if;
  exception
    when sqlstate 'HRC01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRC02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'cache', public.hr_cache_quote_of(v_uid, p_slot));
    when sqlstate 'HRC04' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'cache_day_cap'));
    when sqlstate 'HRC05' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_cache'));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot));
end $function$;
