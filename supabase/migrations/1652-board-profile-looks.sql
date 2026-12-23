-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1652-board-profile-looks.sql — A BOARD'S TOP THREE AS THEY LOOK, AND WHOSE HERO A PROFILE SHOWS (the approved Leaderboards and
--   Character Profile, owner 2026-12-22).
--
-- STATUS: supabase/migration-notes/1652-board-profile-looks.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-216.
-- ORDER: after 1650-friend-marks.sql (hr_social_look, hr_social_clan), 1305-inspect-hero.sql and 1342-leaderboard-signed-in.sql (the bodies it restates).
--
-- ── WHAT ANOTHER PLAYER MAY SEE (added to 1305's list; a field not there or here is never sent) ──
--   hr_leaderboard top[]  ranks 1 to 3: look { outfit, role, colors }, what the town already draws. No account id and no slot, as before.
--   hr_inspect            player: the name the account goes by, for the player itself, an accepted friend or someone in the same party; null for anyone
--                         else. clan { name, tag }, or null for none and for a player that hides (hr_social_quiet).
--   NOT HIDDEN, as since 1305: the answer carries the account id, so a stranger can still ask for the account's other heroes by slot. The town and
--                         the chat send the same id and slot. Each hero that does not hide opens that way: names, Levels and worn gear.
-- ── A HERO THAT HIDES (presence_quiet; Security review 2026-12-23, finding 1) ──
--   It used to open for anyone with the account id and its slot. Now it opens for its own account, for whoever shares an open party with that hero or
--   holds its party invitation, and, where it is the first hero (the name the lists already show), for a friend, a clan mate and someone it asked
--   to be a friend. Anyone else is refused: by id with `no_character`, what an empty slot answers, so a sweep of the slots cannot count the hidden
--   ones; by name with `unavailable`, what a block answers. A hidden hero stays on the Leaderboards, and its name there no longer opens.
-- SECURITY: read only; no verb, argument, grant or table; no value moves.
-- COST: three looks a board read, each a few primary key reads, on a press; four small reads a profile, on a press, and up to five more for a hero that hides.
-- EDGE: none. CLIENT: none has to land first or after.
-- REVERSIBLE: re-run 1342's hr_leaderboard__ungated and 1305's hr_inspect.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if to_regprocedure('public.hr_social_look(uuid,integer)') is null then raise exception 'PRECONDITION: apply 1650-friend-marks.sql first'; end if;
  for r in select * from (values
    ('public.hr_leaderboard__ungated(text,integer,integer)', '4a26ed1b595c377d7c285af184a35b77', 'BOARD-LOOKS (1652-board-profile-looks.sql)'),
    ('public.hr_inspect(text,integer)', '07ba146409d520254b7d9848c2dd2317', 'PROFILE-PLAYER (1652-board-profile-looks.sql)')) p(sig, pre, own) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position(r.own in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE BOARD ──
CREATE OR REPLACE FUNCTION public.hr_leaderboard__ungated(p_board text, p_limit integer DEFAULT 25, p_span integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_limit int := least(greatest(coalesce(p_limit, 25), 1), 100);
  v_span  int := least(greatest(coalesce(p_span, 1), 0), 5);
  v_uid   uuid := auth.uid();
  v_at    timestamptz;
  v_total bigint;
  v_top   jsonb;
  v_mine  jsonb;
begin
  if p_board is null or not (p_board = any (public.hr_lb_boards())) then
    return jsonb_build_object('ok', false, 'error', 'unknown_board');
  end if;

  select refreshed_at into v_at from public.leaderboard_meta where id = 1;

  -- An unsourced board answers honestly and cheaply: ok, empty, flagged, no refresh.
  if p_board = any (public.hr_lb_unsourced()) then
    return jsonb_build_object(
      'ok', true, 'board', p_board, 'refreshed_at', v_at, 'total', 0,
      'top', '[]'::jsonb, 'mine', '[]'::jsonb,
      'available', false, 'unavailable', 'no_server_source');
  end if;

  -- LB-CRON-ONLY (1342-leaderboard-signed-in.sql): a read never rebuilds the boards; the scheduled job does, every five
  -- minutes. Boards never built yet (a restored or fresh server before the first run) are empty, not an error.
  if not (select c.relispopulated from pg_class c where c.oid = 'public.leaderboard_ranked'::regclass) then
    return jsonb_build_object(
      'ok', true, 'board', p_board, 'available', true, 'refreshed_at', v_at, 'total', 0,
      'top', '[]'::jsonb, 'mine', '[]'::jsonb);
  end if;

  select count(*) into v_total from public.leaderboard_ranked where board = p_board;

  -- BOARD-LOOKS (1652-board-profile-looks.sql): the first three rows carry what their hero wears, for the steps they stand on.
  select jsonb_agg(public.hr_lb_row(t.r, v_uid)
                   || case when (t.r).rank <= 3 then jsonb_build_object('look', public.hr_social_look((t.r).user_id, (t.r).slot)) else '{}'::jsonb end order by (t.r).rank)
    into v_top
    from (select r from public.leaderboard_ranked r
           where r.board = p_board order by r.rank limit v_limit) t;

  -- Every one of the caller's ranked heroes, each with the rows p_span either side of it.
  if v_uid is not null then
    select jsonb_agg(public.hr_lb_row(m, v_uid) || jsonb_build_object('near',
             coalesce((select jsonb_agg(public.hr_lb_row(n, v_uid) order by n.rank)
                         from public.leaderboard_ranked n
                        where n.board = p_board
                          and n.rank between m.rank - v_span and m.rank + v_span), '[]'::jsonb))
           order by m.slot)
      into v_mine
      from public.leaderboard_ranked m
     where m.board = p_board and m.user_id = v_uid;
  end if;

  return jsonb_build_object(
    'ok', true, 'board', p_board, 'available', true, 'refreshed_at', v_at,
    'total', coalesce(v_total, 0),
    'top', coalesce(v_top, '[]'::jsonb),
    'mine', coalesce(v_mine, '[]'::jsonb));
end $function$;

-- ── §2 THE PROFILE ──
CREATE OR REPLACE FUNCTION public.hr_inspect(p_target text, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_t uuid; v_slot int; v_look jsonb; v_vit jsonb; v_temper jsonb; v_pieces boolean;
  v_by_id constant boolean := coalesce(p_target ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', false);
begin
  -- SOCIAL-PASS: the 2026-10-27 body; a typed name opens THAT character, an id the slot asked else the current one.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'inspect', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select t.target_user, t.target_slot into v_t, v_slot from public.hr_social_target(p_target) t;
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_t <> v_uid and (public.hr_social_blocked(v_uid, v_t) or not public.hr_admitted(v_t)) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  if v_by_id and p_slot is not null then
    v_slot := p_slot;
  end if;
  if v_slot is null or not exists (select 1 from public.player_state ps where ps.user_id = v_t and ps.slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- HIDDEN-HERO (1652-board-profile-looks.sql): a hero that hides opens for its own account and for those it already shows itself to.
  if v_t <> v_uid and (select coalesce(ps.presence_quiet, false) from public.player_state ps where ps.user_id = v_t and ps.slot = v_slot)
     and not (v_slot = public.hr_social_slot(v_t)
              and (public.hr_social_friends(v_uid, v_t)
                   or exists (select 1 from public.clan_members a join public.clan_members b on b.clan_id = a.clan_id where a.user_id = v_uid and b.user_id = v_t)
                   or exists (select 1 from public.friend_requests q where q.from_id = v_t and q.to_id = v_uid)))
     and not exists (select 1 from public.hunt_party_members a join public.hunt_party_members b on b.party_id = a.party_id
                       join public.hunt_parties p on p.id = a.party_id and p.closed_at is null
                      where a.user_id = v_uid and b.user_id = v_t and b.slot = v_slot)
     and not exists (select 1 from public.hunt_party_invites i join public.hunt_parties p on p.id = i.party_id and p.closed_at is null
                      where i.to_user = v_uid and i.from_user = v_t and i.from_slot = v_slot and i.created_at > now() - public.hr_party_invite_ttl()) then
    return jsonb_build_object('ok', false, 'error', case when v_by_id then 'no_character' else 'unavailable' end); end if;
  -- INSPECT-HERO (1305-inspect-hero.sql): the hero as it stands. Each helper's answer is read FIELD BY FIELD below, so a field one of
  -- them gains later is not shown to strangers until a file says so.
  v_look := public.hr_town_look(v_t, v_slot);
  v_vit := public.hr_vitals_of(v_t, v_slot);
  v_temper := coalesce(public.hr_temper_steps_of(v_t, v_slot), '{}'::jsonb);
  v_pieces := public.hr_flag_on('trait_pieces');
  return jsonb_build_object('ok', true, 'id', v_t, 'name', left(public.hr_character_name(v_t, v_slot), 24), 'slot', v_slot,
    -- TITLES (2027-02-28-titles.sql): the worn title, a catalogue's words, or null.
    'title', left(public.hr_title_of(v_t, v_slot), 40),
    -- PROFILE-PLAYER (1652-board-profile-looks.sql): the account's name for itself, a friend or a party mate; its clan unless it hides.
    'player', case when v_t = v_uid or public.hr_social_friends(v_uid, v_t)
                     or exists (select 1 from public.hunt_party_members a join public.hunt_party_members b on b.party_id = a.party_id
                                  join public.hunt_parties p on p.id = a.party_id and p.closed_at is null
                                 where a.user_id = v_uid and b.user_id = v_t) then public.hr_social_name(v_t) end,
    'clan', case when v_t = v_uid or not public.hr_social_quiet(v_t) then public.hr_social_clan(v_t) end,
    'level', public.hr_level_of(v_t, v_slot), 'weapon', public.hr_hunt_weapon_of(v_t, v_slot),
    'role', public.hr_chat_role_pick(v_t, v_slot),
    'look', jsonb_build_object('outfit', v_look->'outfit'->>'id', 'role', v_look->>'role', 'colors', v_look->'colors', 'glow', v_look->>'glow'),
    'stats', jsonb_build_object('max_hp', v_vit->'max_hp', 'max_mana', v_vit->'max_mana'),
    'skills', (select jsonb_object_agg(k.id, public.hr_skill_level(k.id, coalesce((select s.xp from public.player_skills s
                        where s.user_id = v_t and s.slot = v_slot and s.skill_id = k.id), 0)))
                 from unnest(array['melee', 'ranged', 'magic', 'defense']) k(id)),
    'gear', coalesce((select jsonb_agg(jsonb_build_object('slot', e.equip_slot, 'item', e.item_id)
                          || case when p.id is null then '{}'::jsonb else jsonb_build_object('piece',
                               jsonb_build_object('rarity', p.rarity, 'traits', (select coalesce(jsonb_agg(jsonb_build_object('id', x.v->'id', 'rank', x.v->'rank') order by x.n), '[]'::jsonb)
                                                       from jsonb_array_elements(case when jsonb_typeof(p.traits) = 'array' then p.traits else '[]'::jsonb end) with ordinality x(v, n)), 'signature', p.signature, 'il', p.item_level)) end
                          || case when v_temper ? e.equip_slot then jsonb_build_object('temper', v_temper->e.equip_slot) else '{}'::jsonb end
                          order by e.equip_slot)
                        from public.player_equipment e
                        -- the piece this slot WEARS: its base in the slot, held by no market (hr_worn_traits_of's rule)
                        left join public.trait_pieces p on v_pieces and p.user_id = e.user_id and p.worn_slot = e.slot
                             and p.worn_equip_slot = e.equip_slot and p.base = e.item_id and p.escrow is null
                       where e.user_id = v_t and e.slot = v_slot), '[]'::jsonb));
end $function$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a stranger's profile names no player, a friend's does; (b) a player that hides shows no clan, and a stranger opens no hero of it; (c) the board answers, and only its first three rows carry a look.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000165201'; v_b constant uuid := '000000c0-0000-4000-a000-000000165202'; v jsonb; v_u uuid; v_clan uuid;
begin
  if has_function_privilege('anon', 'public.hr_inspect(text,integer)', 'execute') or has_function_privilege('authenticated', 'public.hr_leaderboard__ungated(text,integer,integer)', 'execute') then
    raise exception 'board-looks §3: a grant moved'; end if;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'board-looks probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'board-looks: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_state (user_id, slot) values (v_b, 1);
    insert into public.clans (name, created_by, tag) values ('Probe Clan 1652', v_b, 'PRB') returning id into v_clan;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, v_b, 'leader');
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    -- (a)
    v := public.hr_inspect(v_b::text, 1);
    if v->>'ok' is distinct from 'true' or v->'player' <> 'null'::jsonb or v->'clan'->>'tag' is distinct from 'PRB' then raise exception 'board-looks §3(a): a stranger reads %', v; end if;
    insert into public.friend_links (user_lo, user_hi) values (v_a, v_b);
    v := public.hr_inspect(v_b::text, 1);
    if v->>'player' is distinct from public.hr_social_name(v_b) then raise exception 'board-looks §3(a): a friend reads %', v; end if;
    -- (b)
    update public.player_state set presence_quiet = true where user_id = v_b;
    v := public.hr_inspect(v_b::text, 0);
    if v->>'ok' is distinct from 'true' or v->'clan' <> 'null'::jsonb then raise exception 'board-looks §3(b): a friend reads of a player that hides %', v; end if;
    if public.hr_inspect(v_b::text, 1)->>'error' is distinct from 'no_character' then raise exception 'board-looks §3(b): a friend opens a second hero that hides'; end if;
    delete from public.friend_links where user_lo = v_a and user_hi = v_b;
    if public.hr_inspect(v_b::text, 0)->>'error' is distinct from 'no_character' then raise exception 'board-looks §3(b): a stranger opens a hero that hides'; end if;
    -- (c)
    v := public.hr_leaderboard__ungated('total_level', 10, 1);
    if v->>'ok' is distinct from 'true' or exists (select 1 from jsonb_array_elements(v->'top') t where (t ? 'look') <> ((t->>'rank')::int <= 3)) then
      raise exception 'board-looks §3(c): the board reads %', v; end if;
    raise exception using errcode = 'HR652', message = 'board-looks self-check complete - rolling back';
  exception when sqlstate 'HR652' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) then raise exception 'board-looks: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1652-board-profile-looks: the first three as they look, whose hero a profile shows, and a hero that hides stays closed to strangers; all green';
end $chk$;
