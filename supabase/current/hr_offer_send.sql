-- supabase/current/hr_offer_send.sql: hr_offer_send AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_offer_send

CREATE OR REPLACE FUNCTION public.hr_offer_send(p_slot integer, p_idem uuid, p_item_id text, p_qty bigint, p_ask_each bigint, p_to text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_read constant int := 120;   -- the 'market_read' bucket's own size (hr_market_read_gate): the look-up is a read
  v_uid  uuid := auth.uid();
  v_slot int  := coalesce(p_slot, 0);
  v_to   text := btrim(coalesce(p_to, ''));
  v_for  uuid;
  v_head text;      -- PRESS-KEYS-HOLD (1129-press-keys-hold.sql): a decided key's stored name for this item, count and price, up to its account
  v_key  text;      -- that stored name, whole
  v_was  uuid;      -- the account it was decided for: the server's own row, never the text typed
  v_read boolean;   -- this call's one 'market_read' token
  v_out  jsonb;
  v_hero int; v_name text;   -- OFFER-NAMES (3110-offer-names.sql): the hero this target names, and its name
  v_said jsonb;   -- PRESS-KEY-FIRST (1121-press-key-first.sql): what a press already decided was told
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if length(v_to) < 1 or length(v_to) > 40 then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'to')); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  -- PRESS-KEY-FIRST (1121-press-key-first.sql): a decided press answers its decision before the market's switch and its rules.
  -- PRESS-KEYS-HOLD (1129-press-keys-hold.sql; Security review 2026-12-04 Part A F2): the key is found by this item, count and price
  -- alone, never by resolving the name typed, and who a name is costs this call's one read token. With it, the name must be the account
  -- the key was decided for (another goes on below, to the mismatch); with none, the decision alone, the SAME answer whatever name was
  -- typed, so a spent budget tells nothing about any name.
  v_head := 'market_list:storage:' || p_item_id || ':' || p_qty::text || ':' || p_ask_each::text || ':for:';
  select i.result, i.intent into v_said, v_key from public.player_intents i
   where i.user_id = v_uid and i.intent_id = p_idem and i.slot = v_slot and i.result is not null
     and left(i.intent, length(v_head)) = v_head;
  v_read := public.hr_rate_ok(v_uid, 'market_read', c_read, interval '1 minute');
  if v_said is not null then
    v_was := case when substr(v_key, length(v_head) + 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  then substr(v_key, length(v_head) + 1)::uuid end;
    if v_read then v_for := public.hr_social_resolve(v_to); end if;
    if not v_read or v_for = v_was or not v_said ? 'to' then
      -- OFFER-NAMES (3110-offer-names.sql): the same press, so the same name, or an id where the first was one; another is another press. An answer from before
      -- names were kept is one answer whatever is typed, and names nobody.
      if v_read and v_said ? 'to' then
        select n.hero_slot, public.hr_social_person_to(v_uid, v_was, n.hero_slot, n.named_only)->>'name' into v_hero, v_name from public.hr_social_named(v_uid, v_to) n;
        if (v_to ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') is distinct from (v_said ? 'by_id')
           or (v_said->>'to' is distinct from v_name and v_to !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
          return jsonb_build_object('ok', false, 'error', 'intent_mismatch'); end if;
      end if;
      if v_said->>'ok' = 'true' then
        return case when v_read then public.hr_state_of(v_uid, v_slot) else '{}'::jsonb end
               || (v_said - 'by_id') || jsonb_build_object('replayed', true,
                    'to', coalesce(v_said->>'to', v_name, 'Adventurer')); end if;
      return (v_said - 'to' - 'by_id') || jsonb_build_object('replayed', true);
    end if;
  end if;
  -- WHO THE NAME IS. A read: this call's one token (above), so whether a name is a player is bounded like any read.
  if not v_read then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_for := public.hr_social_resolve(v_to);
  if v_for is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_for = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  -- A block either way, or a recipient the game does not admit: no offer (the friend request's rule and word).
  if public.hr_social_blocked(v_uid, v_for) or not public.hr_admitted(v_for) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  -- THE ONE BODY: from Storage (no bag, so no settle is owed and no hero version is read), reserved for v_for.
  v_out := public.hr_market_place(v_uid, v_slot, null, p_idem, 'storage', p_item_id, p_qty, p_ask_each, v_for);
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, by the server's name for it, never the text that was typed.
  select n.hero_slot, public.hr_social_person_to(v_uid, v_for, n.hero_slot, n.named_only)->>'name' into v_hero, v_name from public.hr_social_named(v_uid, v_to) n;
  -- OFFER-NAMES (3110-offer-names.sql): kept on the listing and with the press's answer
  if coalesce(v_out->>'replayed', 'false') = 'true' then
    if v_out ? 'to' and ((v_to ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') is distinct from (v_out ? 'by_id')
       or (v_out->>'to' is distinct from v_name and v_to !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')) then
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch'); end if;
    v_name := coalesce(v_out->>'to', v_name);
  else
    update public.market_listings l set for_slot = coalesce(v_hero, (select min(ps.slot) from public.player_state ps where ps.user_id = v_for and not ps.presence_quiet)) where l.id = (v_out->'listed'->>'listing_id')::uuid and l.user_id = v_uid;
    update public.player_intents i set result = i.result || jsonb_build_object('to', v_name)
      || case when v_to ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then '{"by_id":true}'::jsonb else '{}'::jsonb end
     where i.user_id = v_uid and i.intent_id = p_idem and i.slot = v_slot and i.intent = v_head || v_for::text and i.result is not null;
  end if;
  if coalesce(v_out->>'ok', 'false') = 'true' then
    return public.hr_state_of(v_uid, v_slot) || (v_out - 'by_id') || jsonb_build_object('to', v_name);
  end if;
  return v_out - 'to' - 'by_id';
end $function$;
