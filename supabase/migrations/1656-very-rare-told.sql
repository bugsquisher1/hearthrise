-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1656-very-rare-told.sql — A VERY RARE OR A SIGNATURE IS ALWAYS TOLD IN THE SYSTEM TAB
--   (claude/project-thread-it94d5, 2026-12-23; docs/design/redesign/12-targets.md 8.14).
--
-- STATUS: supabase/migration-notes/1656-very-rare-told.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-225.
-- ORDER: after 1511-rare-sealed.sql, whose hr_world_notice_rare it restates.
--
-- WHY. The System tab tells at most three finds a hero a day (hr_world_notice_rules.per_char_day). A hero finds a Rare every 4 to 8 hunted
--   hours, so a full day can spend all three on Rares, and the one Very Rare found after them, the find of the week, was journalled `capped`
--   and told to nobody. The cap now holds Rares and rare items alone. A Signature reads the same rule, so it is freed with it.
-- WHAT DOES NOT MOVE: who may be told (a hero that hides itself stays quiet, another account's transaction is refused), the line's words, one
--   line an event, the journal, the channel, the cap's number. A Very Rare line still counts toward the day's three.
-- THE FLOOD BOUND: the line is posted from a piece's own row, which only the settle's land writes (hr_trait_pieces_land: a real kill, the
--   pity's step, found_max a window), about one a hero every 40 to 80 hunted hours. No client door reaches it.
--
-- LOCKS, WRITES, COST: 1511's. EDGE: none. CLIENT: src/social/chat-lines.js colors the words.
-- REVERSIBLE: restate the function from 1511-rare-sealed.sql.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION AND THE PIN ──────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_world_notice_rare()'));
  if v_src is null then raise exception 'PRECONDITION: apply 1511-rare-sealed.sql first'; end if;
  if md5(v_src) is distinct from '4e1251039e14630fdd9473ad6931d11c' and position('VERY-RARE-TOLD (1656-very-rare-told.sql)' in v_src) = 0 then
    raise exception 'PIN: hr_world_notice_rare is neither 1511-rare-sealed.sql''s image nor this file''s (md5 %): another file moved it; re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 THE LINE, RESTATED WHOLE (1511's image; this file's lines: VERY-RARE-TOLD) ──
create or replace function public.hr_world_notice_rare()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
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
     or not exists (select 1 from public.hr_items i where i.item_id = v_item) then return null; end if;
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
    v_body := 'found a ' || case v_p.rarity when 'rare' then 'Rare' when 'very_rare' then 'Very Rare' else 'Signature' end
      || case when v_p.unopened then ' Seal' else ': ' end
      || case when v_p.unopened then '' when v_p.rarity = 'signature' then '[[signature:' || v_p.signature || ']]'
              else '[[' || v_p.rarity || ':' || v_p.base || ']] ('
                   || (select string_agg('[[trait:' || (t.value->>'id') || ':' || (t.value->>'rank') || ']]', ' · ' order by t.n)
                         from jsonb_array_elements(v_p.traits) with ordinality t(value, n)) || ')' end
      || '.';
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
end $$;
revoke execute on function public.hr_world_notice_rare() from public, anon, authenticated, service_role;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
-- (a) no client role may call it; (b) three Rares are told and a fourth is journalled `capped`; (c) a Very Rare after them is told, with both
-- its Traits, and journalled `posted`; (d) a hero that hides itself is still told of nothing, a Very Rare too; (e) nothing leaked.
do $chk$
declare
  v_u    constant uuid := '000000c0-0000-4000-a000-000000001656';
  v_ins  constant uuid := '000000c0-0000-4000-a000-000000016560';
  v_hunt constant text := 'muster_barrows';
  v_t0   timestamptz := now() - interval '10 minutes';
  v jsonb; v_sid uuid; v_gid text; v_il int; v_step int; v_d int; v_top int; v_wpn text; v_a text; v_b text; v_at bigint;
  v_rare jsonb; v_very jsonb; v_flags jsonb; v_i int; v_cap int;
begin
  -- (a)
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_world_notice_rare()', 'execute')) then
    raise exception 'very-rare-told §2(a): a client role may call the notice'; end if;
  select jsonb_object_agg(key, enabled) into v_flags from public.hr_flags where key in ('trait_drops', 'trait_pieces');
  select per_char_day into v_cap from public.hr_world_notice_rules where kind = 'rare_drop';
  select hg.ground_id into v_gid from public.hr_hunt_grounds hg where hg.hunt_id = v_hunt;
  select g.gear_level into v_il from public.hr_piece_grounds g where g.hunt_id = v_gid;
  select min(b.item_id) into v_wpn from public.hr_piece_bases b where b.hunt_id = v_gid and b.slot = 'weapon';
  select a.trait_id, b.trait_id into v_a, v_b from public.hr_piece_traits a
    join public.hr_piece_traits b on b.slot = a.slot and b.key <> a.key and b.trait_id <> a.trait_id, public.hr_piece_rules r
   where a.slot = 'weapon' and a.source = v_gid and not (least(a.trait_id, b.trait_id) || '+' || greatest(a.trait_id, b.trait_id)) = any (r.very_rare_banned)
   order by a.trait_id, b.trait_id limit 1;
  select min(d.step_from) into v_step from public.hr_piece_depths d where d.hunt_id = v_gid and d.depth = 3;
  v_d := public.hr_piece_depth_of(v_gid, v_step);
  v_top := public.hr_piece_top_rank(v_gid, v_d);
  if v_wpn is null or v_a is null or v_step is null or v_d is null or coalesce(v_top, 0) < 1 or v_cap is distinct from 3 then
    raise exception 'very-rare-told §2 CANNOT RUN: the catalogue has no Muster piece, pair or depth (or the cap is %)', v_cap; end if;
  v_at := floor(extract(epoch from now() - interval '1 minute') * 1000)::bigint;
  v_rare := jsonb_build_object('rarity', 'rare', 'slot', 'weapon', 'base', v_wpn, 'traits', jsonb_build_array(jsonb_build_object('id', v_a, 'rank', v_top)),
                               'ground', v_gid, 'step', v_step, 'depth', v_d, 'il', v_il, 'at_ms', v_at, 'kill', 70);
  v_very := v_rare || jsonb_build_object('rarity', 'very_rare', 'kill', 90, 'at_ms', v_at + 9000,
                               'traits', jsonb_build_array(jsonb_build_object('id', v_a, 'rank', v_top), jsonb_build_object('id', v_b, 'rank', 1)));
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'very-rare-told §2 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'very-rare-told §2: hr_create_character refused: %', v; end if;
    update public.player_state set presence_quiet = false where user_id = v_u and slot = 0;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (v_u, 0, v_hunt, now() - interval '10 minutes', now() - interval '9 minutes', now() - interval '9 minutes', now() - interval '9 minutes')
      returning id into v_sid;
    update public.hr_flags set enabled = true where key in ('trait_drops', 'trait_pieces');
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'step', v_step, 'top', v_step, 'hi', v_step + 5)::text, true);
    -- (b)
    for v_i in 1 .. v_cap + 1 loop
      v := public.hr_trait_pieces_land(v_hunt, v_u, 0, v_sid, v_ins, jsonb_build_object('found', jsonb_build_array(v_rare || jsonb_build_object('kill', 70 + v_i, 'at_ms', v_at + v_i * 1000)), 'pity', '{}'::jsonb),
                                       '{"kills": 5}'::jsonb, v_t0, now());
      if jsonb_array_length(v) <> 1 then raise exception 'very-rare-told §2(b): Rare % did not land: %', v_i, v; end if;
    end loop;
    if (select count(*) from public.chat_messages m where m.from_id = v_u) <> v_cap
       or (select count(*) from public.hr_world_notices w where w.user_id = v_u and w.status = 'capped') <> 1 then
      raise exception 'very-rare-told §2(b): % Rare(s) of % were told', (select count(*) from public.chat_messages m where m.from_id = v_u), v_cap + 1; end if;
    -- (c)
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, v_sid, v_ins, jsonb_build_object('found', jsonb_build_array(v_very), 'pity', '{}'::jsonb), '{"kills": 5}'::jsonb, v_t0, now());
    if jsonb_array_length(v) <> 1 or (select count(*) from public.trait_pieces p where p.user_id = v_u and p.rarity = 'very_rare') <> 1
       or (select count(*) from public.chat_messages m where m.from_id = v_u and m.channel = 'system'
             and m.body = 'found a Very Rare: [[very_rare:' || v_wpn || ']] ([[trait:' || v_a || ':' || v_top || ']] · [[trait:' || v_b || ':1]]).') <> 1
       or (select count(*) from public.hr_world_notices w where w.user_id = v_u and w.status = 'posted') <> v_cap + 1 then
      raise exception 'very-rare-told §2(c): a Very Rare after % Rares was told as %', v_cap, (select jsonb_agg(m.body) from public.chat_messages m where m.from_id = v_u); end if;
    -- (d)
    update public.player_state set presence_quiet = true where user_id = v_u and slot = 0;
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, v_sid, v_ins, jsonb_build_object('found', jsonb_build_array(v_very || jsonb_build_object('kill', 91, 'at_ms', v_at + 10000)), 'pity', '{}'::jsonb),
                                     '{"kills": 5}'::jsonb, v_t0, now());
    if jsonb_array_length(v) <> 1 or (select count(*) from public.chat_messages m where m.from_id = v_u) <> v_cap + 1
       or (select count(*) from public.hr_world_notices w where w.user_id = v_u and w.status = 'quiet') <> 1 then
      raise exception 'very-rare-told §2(d): a hero that hides itself was named'; end if;
    raise exception using errcode = 'HR656', message = 'very-rare-told §2 complete - rolling back';
  exception when sqlstate 'HR656' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.danger_window', '', true);
  -- (e)
  if exists (select 1 from auth.users where id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u) or exists (select 1 from public.hunt_sessions where user_id = v_u)
     or exists (select 1 from public.chat_messages where from_id = v_u) or exists (select 1 from public.hr_world_notices where user_id = v_u)
     or (select jsonb_object_agg(key, enabled) from public.hr_flags where key in ('trait_drops', 'trait_pieces')) is distinct from v_flags then
    raise exception 'very-rare-told §2(e): a probe row or a switch leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'very-rare-told: three Rares a day are told and a fourth is not; a Very Rare after them is; a hidden hero is told of nothing; all green';
end $chk$;
