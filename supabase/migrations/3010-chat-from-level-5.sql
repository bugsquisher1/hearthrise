-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3010-chat-from-level-5.sql — PUBLIC CHAT AND WHISPERS TO STRANGERS OPEN AT LEVEL 5.
--
-- STATUS: supabase/migration-notes/3010-chat-from-level-5.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1639-trade-chat.sql and 2124-who-is-shown.sql, whose bodies it splices (pinned below). No order against the page or the engine: an
--   older page says "refused" in its own words and keeps the line typed.
--
-- WHY: an account is free to make, and a fresh one could write to everyone, and to any player by name, before it had played a minute (the outside
--   audit, 2026-12-25). Level 5 is where the other three heroes join, inside a player's first hour. On live no line in Global was ever sent under it.
-- THE RULE. The account's highest hero is read, so a new second hero of an old player talks at once.
--   hr_chat_send       Global and Trade under Level 5: {ok:false, error:'chat_level', need, level}. Party and clan chat stay open at every Level.
--   hr_whisper_send    to a stranger under Level 5: {ok:false, error:'whisper_level', need, level}. No stranger: a friend, a member of the same clan,
--                      a member of a hero's own hunting party, and anyone who whispered to this account first. A hero that hides (2124), reached
--                      by name, is a stranger to all of them until that hero writes, so the answer never tells whose it is.
--   Asked last before the line is written, so a press sent twice still reads its line, and a mute, a block or a closed door says so first.
-- hr_chat_open_level()   the Level, one number; the page says the server's (tests/chat-level.mjs).
-- hr_chat_level(user)    the account's highest hero.
-- COST: one indexed read of an account's heroes a public line; under Level 5 alone, up to four more a whisper.
-- EXPLOIT SURFACE: narrows two verbs, opens none. Nothing is taken from the client. The answer after `unavailable` says no more than a sent whisper.
-- REVERSIBLE: re-create hr_chat_open_level() to return 1.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_chat_open_level() returns integer language sql immutable set search_path = public, pg_catalog as $fn$ select 5 $fn$;
create or replace function public.hr_chat_level(p_user uuid) returns integer language sql stable security definer set search_path = public, pg_catalog as $fn$
  select coalesce(max(public.hr_level_of(ps.user_id, ps.slot)), 0)::integer from public.player_state ps where ps.user_id = p_user
$fn$;
create or replace function public.hr_whisper_known(p_from uuid, p_to uuid, p_slot integer, p_named boolean) returns boolean language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- a hero that hides, reached by its name (2124), is a stranger until it writes itself: known by its player, it would name that player
  select case when p_named then exists (select 1 from public.chat_whispers w where w.from_id = p_to and w.to_id = p_from and w.from_slot = p_slot)
      else public.hr_social_friends(p_from, p_to)
      or exists (select 1 from public.clan_members a join public.clan_members b on b.clan_id = a.clan_id where a.user_id = p_from and b.user_id = p_to)
      or exists (select 1 from public.hunt_party_members a join public.hunt_party_members b on b.party_id = a.party_id where a.user_id = p_from and b.user_id = p_to)
      or exists (select 1 from public.chat_whispers w where w.from_id = p_to and w.to_id = p_from) end
$fn$;
revoke all on function public.hr_chat_open_level() from public, anon, authenticated, service_role;
revoke all on function public.hr_chat_level(uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_whisper_known(uuid, uuid, integer, boolean) from public, anon, authenticated, service_role;

-- ── §1 THE SPLICES: each body the image this file was written over, or this file's own (a second apply leaves it alone) ──
do $mig$
declare r record; v_src text; v_def text;
begin
  for r in select * from (values
    ('public.hr_chat_send(integer,text,text,uuid)', '16c4f90d26f86155c50ab8136b9f0d0a',
     $a$  if p_kind in ('global', 'trade') then
    v_channel := p_kind;$a$,
     $b$  if p_kind in ('global', 'trade') then
    v_channel := p_kind;
    -- CHAT-LEVEL (3010-chat-from-level-5.sql): the public rooms open when the account's highest hero reaches this Level.
    if public.hr_chat_level(v_uid) < public.hr_chat_open_level() then
      return jsonb_build_object('ok', false, 'error', 'chat_level', 'need', public.hr_chat_open_level(), 'level', public.hr_chat_level(v_uid)); end if;$b$),
    ('public.hr_whisper_send(integer,text,text,uuid)', '5d87ef8448d9355af9ebf45b5bfa0d95',
     $a$'error', 'whispers_closed'); end if;$a$,
     $b$'error', 'whispers_closed'); end if;
  -- CHAT-LEVEL (3010-chat-from-level-5.sql): under this Level an account whispers to the players it knows, and answers anyone who wrote first.
  if public.hr_chat_level(v_uid) < public.hr_chat_open_level() and not public.hr_whisper_known(v_uid, v_to, v_to_slot, coalesce(v_named, false)) then
    return jsonb_build_object('ok', false, 'error', 'whisper_level', 'need', public.hr_chat_open_level(), 'level', public.hr_chat_level(v_uid)); end if;$b$)
    ) c(sig, pre, was, now) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception '3010 PIN: % is missing', r.sig; end if;
    continue when position('CHAT-LEVEL (3010-chat-from-level-5.sql)' in v_src) > 0;
    if md5(v_src) is distinct from r.pre then
      raise exception '3010 PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception '3010 SPLICE: % does not hold this cut once: %', r.sig, r.was; end if;
    execute replace(v_def, r.was, r.now);
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the three helpers are nobody's to call; the two verbs keep their grants
-- (b) Level 1: Global and Trade are refused with the numbers and write nothing; a stranger is refused; the player who wrote first is answered
-- (c) Level 5: all three pass
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-000030100001';
  c_b constant uuid := '000000c0-0000-4000-a000-000030100002';
  v jsonb; v_sig text; v_role text; v_n int; v_xp bigint;
begin
  foreach v_sig in array array['public.hr_chat_open_level()', 'public.hr_chat_level(uuid)', 'public.hr_whisper_known(uuid,uuid,integer,boolean)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3010 §2(a): % runs %', v_role, v_sig; end if; end loop; end loop;
  foreach v_sig in array array['public.hr_chat_send(integer,text,text,uuid)', 'public.hr_whisper_send(integer,text,text,uuid)'] loop
    if not has_function_privilege('authenticated', v_sig, 'execute') or has_function_privilege('anon', v_sig, 'execute') then raise exception '3010 §2(a): the grants of %', v_sig; end if; end loop;
  begin
    insert into auth.users (id) values (c_a), (c_b) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_a, 'Zq Levelone'), (c_b, 'Zq Leveltwo') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '3010'), (c_b, '3010') on conflict (user_id) do nothing;
    insert into public.player_state (user_id, slot, level_xp) values (c_a, 0, 0), (c_b, 0, 0) on conflict (user_id, slot) do update set level_xp = 0;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_chat_send(0, 'global', 'zq one');
    if v->>'error' is distinct from 'chat_level' or (v->>'need')::int <> 5 or (v->>'level')::int <> 1 then raise exception '3010 §2(b): Global at Level 1 answered %', v; end if;
    v := public.hr_chat_send(0, 'trade', 'zq one');
    if v->>'error' is distinct from 'chat_level' then raise exception '3010 §2(b): Trade at Level 1 answered %', v; end if;
    v := public.hr_whisper_send(0, c_b::text, 'zq one');
    if v->>'error' is distinct from 'whisper_level' then raise exception '3010 §2(b): a stranger at Level 1 answered %', v; end if;
    select (select count(*) from public.chat_messages where from_id = c_a) + (select count(*) from public.chat_whispers where from_id = c_a) into v_n;
    if v_n <> 0 then raise exception '3010 §2(b): a refused line was written'; end if;
    insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body) values (c_b, 0, 'Zq', c_a, 'Zq', 'zq first');
    v := public.hr_whisper_send(0, c_b::text, 'zq answer');
    if v->>'ok' is distinct from 'true' then raise exception '3010 §2(b): the answer to a whisper read %', v; end if;
    delete from public.chat_whispers where from_id in (c_a, c_b);
    delete from public.hr_rate_counters where user_id = c_a;
    select min(x) into v_xp from generate_series(0, 200000, 10) x where public.hr_char_level(x) >= 5;
    update public.player_state set level_xp = v_xp where user_id = c_a and slot = 0;
    if public.hr_chat_level(c_a) <> 5 then raise exception '3010 §2(c): the probe is not Level 5'; end if;
    foreach v_sig in array array['global', 'trade'] loop
      v := public.hr_chat_send(0, v_sig, 'zq five');
      if v->>'ok' is distinct from 'true' then raise exception '3010 §2(c): % at Level 5 answered %', v_sig, v; end if; end loop;
    v := public.hr_whisper_send(0, c_b::text, 'zq five');
    if v->>'ok' is distinct from 'true' then raise exception '3010 §2(c): a stranger at Level 5 answered %', v; end if;
    raise exception 'zq-roll-back-3010';
  exception when others then
    if sqlerrm <> 'zq-roll-back-3010' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $chk$;
