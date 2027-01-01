-- supabase/current/hr_world_notice_rare.sql: hr_world_notice_rare AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_world_notice_rare

CREATE OR REPLACE FUNCTION public.hr_world_notice_rare()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_rule  public.hr_world_notice_rules%rowtype;
  v_item  text := new.data->>'item';
  v_hunt  text;
  v_quiet boolean;
  v_n     int;
  v_status text;
  v_msg   uuid;
  v_jid   bigint;
  v_p     public.trait_pieces%rowtype;
  v_body  text;
begin
  -- PIECE-NOTICE (1207-piece-drop-notice.sql): RESTATED WHOLE (2026-11-24-rare-broadcast.sql's body). An event that names a piece
  -- (hr_trait_pieces_land's) is told from the piece's own trait_pieces row; every other rule is the stack rare's, as before.
  -- RARE-SEALED (1511-rare-sealed.sql): RESTATED WHOLE. An event of a piece its account has not opened names no item: its item is read from
  -- the piece's own row for this journal (no client's to read), and its line says the standing alone, to everyone.
  -- VERY-RARE-TOLD (1656-very-rare-told.sql): RESTATED WHOLE. The day's cap holds Rares and rare items; a Very Rare or a Signature is always told.
  select * into v_rule from public.hr_world_notice_rules where kind = 'rare_drop';
  if not found then return null; end if;
  if v_item is null and new.data->'unopened' = 'true'::jsonb and coalesce(new.data->>'piece', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select p.base into v_item from public.trait_pieces p where p.id = (new.data->>'piece')::uuid and p.unopened; end if;
  -- Only a catalogue item is announced (the line links it); only the event's own session names the place.
  if v_item is null or v_item !~ '^[a-z0-9_]{1,64}$'
     -- HEARTH-MOLDS (2672-hearth-molds.sql): a mold is no catalogue item; its event is hr_mold_land's, told from its own row below
     or (not exists (select 1 from public.hr_items i where i.item_id = v_item) and not (v_item = 'hearth_mold' and new.data ? 'piece')) then return null; end if;
  select h.hunt_id into v_hunt from public.hunt_sessions h
   where h.id = new.session_id and h.user_id = new.user_id and h.slot = new.slot;
  if v_hunt is null then return null; end if;
  -- PIECE-NOTICE: A PIECE IS TOLD FROM ITS OWN ROW, the finder's (its account and the hero that found it), found in this session, of this
  -- base; an event naming any other row, or none, is not told. Its standing and Traits (or its Signature) are the row's, never the event's.
  if new.data ? 'piece' then
    if jsonb_typeof(new.data->'piece') is distinct from 'string'
       or new.data->>'piece' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return null; end if;
    select * into v_p from public.trait_pieces p
     where p.id = (new.data->>'piece')::uuid and p.user_id = new.user_id and p.found_slot = new.slot
       and p.session_id is not distinct from new.session_id and p.base = v_item;
    if v_p.id is null then return null; end if;
    v_body := case when v_p.rarity = 'mold' then 'found a Hearth Mold in [[hunt:' || v_hunt || ']].' else 'found a ' || case v_p.rarity when 'rare' then 'Rare' when 'very_rare' then 'Very Rare' else 'Signature' end
      || case when v_p.unopened then ' Seal' else ': ' end
      || case when v_p.unopened then '' when v_p.rarity = 'signature' then '[[signature:' || v_p.signature || ']]'
              else '[[' || v_p.rarity || ':' || v_p.base || ']] ('
                   || (select string_agg('[[trait:' || (t.value->>'id') || ':' || (t.value->>'rank') || ']]', ' · ' order by t.n)
                         from jsonb_array_elements(v_p.traits) with ordinality t(value, n)) || ')' end
      || '.' end;
  else
    v_body := 'found [[item:' || v_item || ']] in [[hunt:' || v_hunt || ']].';
  end if;
  -- An event already announced (or journalled) is never announced again.
  if exists (select 1 from public.hr_world_notices w
              where w.event_id = new.id or (w.session_id = new.session_id and w.item_id = v_item and w.found_at = new.at)) then
    return null; end if;
  select coalesce(ps.presence_quiet, false) into v_quiet from public.player_state ps
   where ps.user_id = new.user_id and ps.slot = new.slot;
  select count(*) into v_n from public.hr_world_notices w
   where w.user_id = new.user_id and w.slot = new.slot and w.status = 'posted'
     and w.created_at >= date_trunc('day', now(), 'UTC');
  v_status := case when coalesce(v_quiet, false) then 'quiet'
                   when auth.uid() is not null and auth.uid() is distinct from new.user_id then 'refused'
                   when v_n >= v_rule.per_char_day and coalesce(v_p.rarity, 'rare') = 'rare' then 'capped'
                   else 'posted' end;
  if v_status = 'posted' then v_msg := gen_random_uuid(); end if;
  insert into public.hr_world_notices (kind, event_id, session_id, user_id, slot, item_id, hunt_id, found_at, status, message_id)
  values ('rare_drop', new.id, new.session_id, new.user_id, new.slot, v_item, v_hunt, new.at, v_status, v_msg)
  on conflict do nothing
  returning id into v_jid;
  if v_jid is null or v_status <> 'posted' then return null; end if;
  -- from_name is stamped by hr_chat_name_authority (the character's name); the placeholder never shows.
  insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
  values (v_msg, v_rule.channel, new.user_id, 'Adventurer', new.slot, v_body);
  return null;
end $function$;
