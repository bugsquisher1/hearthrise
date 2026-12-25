-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2240-discord-bot.sql — WHAT THE DISCORD BOT MAY READ (Tyler 2026-12-24: "Can you make us a custom bot?").
--
-- STATUS: supabase/migration-notes/2240-discord-bot.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): it moves no value, but it is a new door for the public key.
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). It restates no body.
--
-- THE CALLER. services/discord-bot answers Discord's slash commands from an Edge Function with no player behind it, so there is no auth.uid().
--   It calls hr_bot_ask with the project's public key and a key of its own (256 random bits, the function secret HR_BOT_KEY). The database holds
--   that key's sha256 and nothing else, so neither this file nor a log line that quotes the row can open the door. No row: the door is shut.
--
-- WHAT IT ANSWERS (the whole list; a field not here is never sent):
--   online   the counts the game's own Players Online line shows (hr_players_online_cache): players, heroes, heroes by activity
--   events   the live events that are on for everyone (hr_live_events_view, asked as nobody: a testers' or an accounts' event is not listed)
--   hero     name, title, level, role, the four combat skill Levels, each worn piece { slot, item, rarity, traits, signature }, what it looks like
--            (outfit, role, colors: the bot draws it), and its deepest hunt { hunt, deep }
--   board    the ten highest Levels, and the five best in the Tower and the Catacomb: name, level, role, score, and the first three's looks
-- NEVER: an account id, an email, a slot, gold, the bag or Storage, where a hero hunts, when it was last online, the account's other heroes.
-- WHO HAS NO PAGE (hr_bot_shown, the one rule every post asks too): an account that has not turned Show in Discord on, a hero that hides (presence_quiet,
--   1652's rule), a banned account, a Game Master's account, a hero kept off the leaderboards, a hero whose name the game hides. Each reads `no_hero`, as a name nobody has
--   does, so the answer never tells which.
-- LINKED (2242): hr_discord_link holds the Discord id a player linked; the section says only that there is one.
-- SHOW IN DISCORD: account_contact.discord_since, empty until the player turns it on (Settings, Chat & Social; Tyler 2026-12-24: "Hidden until turned
--   on"). It holds when, so nothing from before is ever posted. hr_discord_show_set sets it, the section `presence` says it. hr_bot_may is the same rule
--   without the pick: what a linked account earns (2242) needs the link alone, which is the player's own choice too.
--
-- WRITES: the bot's one rate counter (600 calls a minute, all of Discord together). A wrong key is refused before it, by one row read and one hash.
-- EDGE: hr-accrue does not move. CLIENT: either order; the setting shows once the section carries `discord`.
-- REVERSIBLE: re-run 1682's hr_presence_view; drop hr_discord_link and its data-map row, hr_discord_show_set and its baseline row, hr_bot_shown, hr_bot_may and account_contact.discord_since; drop function public.hr_bot_ask(text, text, text); drop table public.hr_bot_key; delete its hr_client_rpc_baseline row.
-- SHUT OFF AT ONCE: delete from public.hr_bot_key;
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_sig text; v_md5 text;
begin
  foreach v_sig in array array['public.hr_character_by_name(text)', 'public.hr_admitted(uuid)', 'public.hr_live_events_view(uuid,integer)', 'public.hr_title_of(uuid,integer)',
                               'public.hr_level_of(uuid,integer)', 'public.hr_chat_role_pick(uuid,integer)', 'public.hr_rate_ok(uuid,text,integer,interval)', 'public.hr_social_look(uuid,integer)', 'public.hr_name_blocked(text)', 'public.hr_character_name(uuid,integer)'] loop
    if to_regprocedure(v_sig) is null then raise exception 'PRECONDITION: % is missing', v_sig; end if;
  end loop;
  v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure('public.hr_presence_view(uuid,integer)'));
  if v_md5 is null or v_md5 not in ('93e0e011551404839c34ed4d21c3973c', '1e033e5bd667a6b202c3f759f3b2cb27') then
    raise exception 'PIN: hr_presence_view is not the body this file restates (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE KEY'S FINGERPRINT ─────────────────────────────────────────────────
create table if not exists public.hr_bot_key (
  id      boolean primary key default true check (id),
  sha256  text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  set_at  timestamptz not null default now()
);
alter table public.hr_bot_key enable row level security;
revoke all on public.hr_bot_key from public, anon, authenticated, service_role;
comment on table public.hr_bot_key is
  '2240-discord-bot.sql: the sha256 of the Discord bot''s own key, one row, written by tools/discord-bot.local.mjs. No row: hr_bot_ask refuses everyone.';

-- ── §2 WHO IS SHOWN IN DISCORD ────────────────────────────────────────────────
alter table public.account_contact add column if not exists discord_since timestamptz;
comment on column public.account_contact.discord_since is '2240-discord-bot.sql: since when the Discord bot may name this account''s heroes. Empty: it may not.';

-- the account's Discord id, set by its own one-time code (2242-discord-link.sql). Here because the section below says whether there is one
create table if not exists public.hr_discord_link (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  discord_id text not null unique check (discord_id ~ '^[0-9]{15,22}$'),
  roles      text[] not null default '{}',
  linked_at  timestamptz not null default now(),
  checked_at timestamptz
);
alter table public.hr_discord_link enable row level security;
revoke all on public.hr_discord_link from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_discord_link', 'user_id', 'fk', 'own', '{}', '{}', 'The Discord account the player linked, and the server roles it earned.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

create or replace function public.hr_bot_may(p_user uuid, p_slot int)
returns boolean language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return coalesce(public.hr_admitted(p_user), false)
     and exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot and not ps.presence_quiet)
     and not public.hr_name_blocked(public.hr_character_name(p_user, p_slot))   -- the game's own board says "Name hidden"
     and not exists (select 1 from public.hr_gm_accounts g where g.user_id = p_user)
     and not exists (select 1 from public.hr_lb_hidden h where h.user_id = p_user and (h.slot is null or h.slot = p_slot));
end $fn$;
revoke all on function public.hr_bot_may(uuid, int) from public, anon, authenticated, service_role;

create or replace function public.hr_bot_shown(p_user uuid, p_slot int)
returns boolean language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return exists (select 1 from public.account_contact c where c.user_id = p_user and c.discord_since is not null) and public.hr_bot_may(p_user, p_slot);
end $fn$;
revoke all on function public.hr_bot_shown(uuid, int) from public, anon, authenticated, service_role;

create or replace function public.hr_discord_show_set(p_slot int, p_on boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_was boolean;
begin
  -- the shape of hr_contact_set (1682-contact-picks.sql): the account's pick, set from the hero on screen, answered with that hero's envelope (rule 11)
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_on is null then return jsonb_build_object('ok', false, 'error', 'bad_intent'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'contact:set', 6, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  insert into public.account_contact (user_id) values (v_uid) on conflict (user_id) do nothing;
  select c.discord_since is not null into v_was from public.account_contact c where c.user_id = v_uid for update;
  if v_was is distinct from p_on then
    update public.account_contact set discord_since = case when p_on then now() end, updated_at = now() where user_id = v_uid;
    insert into public.player_ledger (user_id, slot, kind, intent, meta) values (v_uid, p_slot, 'presence', 'discord_show:' || p_on::text, jsonb_build_object('op', 'discord', 'from', v_was, 'to', p_on));
  end if;
  return jsonb_build_object('ok', true, 'discord', p_on, 'changed', v_was is distinct from p_on, 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;
revoke all on function public.hr_discord_show_set(int, boolean) from public, anon, authenticated, service_role;
grant execute on function public.hr_discord_show_set(int, boolean) to authenticated;

create or replace function public.hr_presence_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- GROUND-PRESENCE (1045-ground-presence.sql): quiet only when every hero of the account is. plpgsql, not sql: PostgreSQL 17 plans a
  -- SET-clause SQL body again on every call, and hr_state_of reads this section every envelope (tests/settle-budget.mjs SB-3).
  -- CONTACT-PICKS (1682-contact-picks.sql): and the account's two picks; no row is everyone. One statement, the pick's one row joined by its key.
  -- DISCORD-SHOWN (2240-discord-bot.sql): and whether the Discord bot may name its heroes; no row is no; and whether a Discord account is linked (never which).
  return (select jsonb_build_object('quiet', coalesce(bool_and(coalesce(ps.presence_quiet, false)), false),
                                    'whispers', coalesce(min(c.whispers), 'everyone'), 'invites', coalesce(min(c.invites), 'everyone'),
                                    'discord', coalesce(bool_or(c.discord_since is not null), false),
                                    'discord_linked', exists (select 1 from public.hr_discord_link l where l.user_id = p_user))
            from public.player_state ps left join public.account_contact c on c.user_id = ps.user_id where ps.user_id = p_user);
end $fn$;

-- ── §3 THE ONE DOOR ──────────────────────────────────────────────────────────
create or replace function public.hr_bot_ask(p_key text, p_ask text, p_name text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_nobody constant uuid := '00000000-0000-0000-0000-000000000000';   -- no account: the rate counter's row, and the reader an event is asked for
  c_modes constant text[] := array['tower', 'catacomb'];
  v_c public.hr_players_online_cache%rowtype; v_u uuid; v_s int; v_levels jsonb := '[]'::jsonb;
begin
  if p_key is null or length(p_key) > 200 or not exists (
       select 1 from public.hr_bot_key k where k.id and k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  if not public.hr_rate_ok(c_nobody, 'discord_bot', 600, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  if p_ask = 'online' then
    select * into v_c from public.hr_players_online_cache c where c.id;
    if not found or v_c.at < now() - interval '60 seconds' then return jsonb_build_object('ok', false, 'error', 'count_stale'); end if;
    return jsonb_build_object('ok', true, 'players', v_c.players, 'heroes', v_c.n,
      'by', jsonb_build_object('hunting', v_c.hunting, 'tower', v_c.tower, 'gathering', v_c.gathering, 'crafting', v_c.crafting,
                               'training', v_c.training, 'hearth', v_c.hearth, 'town', v_c.town));

  elsif p_ask = 'events' then
    return jsonb_build_object('ok', true, 'events', coalesce(public.hr_live_events_view(c_nobody, 0), '[]'::jsonb));

  elsif p_ask = 'hero' then
    if p_name is null or length(p_name) > 40 then return jsonb_build_object('ok', false, 'error', 'no_hero'); end if;
    select c.user_id, c.slot into v_u, v_s from public.hr_character_by_name(p_name) c;
    if v_u is null or not public.hr_bot_shown(v_u, v_s) then
      return jsonb_build_object('ok', false, 'error', 'no_hero'); end if;
    return jsonb_build_object('ok', true, 'name', left(public.hr_character_name(v_u, v_s), 24), 'title', left(public.hr_title_of(v_u, v_s), 40),
      'level', public.hr_level_of(v_u, v_s), 'role', public.hr_chat_role_pick(v_u, v_s),
      'skills', (select jsonb_object_agg(k.id, public.hr_skill_level(k.id, coalesce((select s.xp from public.player_skills s
                          where s.user_id = v_u and s.slot = v_s and s.skill_id = k.id), 0)))
                   from unnest(array['melee', 'ranged', 'magic', 'defense']) k(id)),
      'gear', coalesce((select jsonb_agg(jsonb_build_object('slot', e.equip_slot, 'item', e.item_id, 'rarity', p.rarity, 'signature', p.signature,
                            'traits', (select coalesce(jsonb_agg(jsonb_build_object('id', x.v->'id', 'rank', x.v->'rank') order by x.n), '[]'::jsonb)
                                         from jsonb_array_elements(case when jsonb_typeof(p.traits) = 'array' then p.traits else '[]'::jsonb end) with ordinality x(v, n)))
                          order by e.equip_slot)
                          from public.player_equipment e
                          left join public.trait_pieces p on public.hr_flag_on('trait_pieces') and p.user_id = e.user_id and p.worn_slot = e.slot
                               and p.worn_equip_slot = e.equip_slot and p.base = e.item_id and p.escrow is null
                         where e.user_id = v_u and e.slot = v_s), '[]'::jsonb),
      'look', public.hr_social_look(v_u, v_s),
      -- the Depth is the bot's to say (src/session/danger-sections.js depthOf): the highest step stands in for the deepest across grounds
      'best', (select jsonb_build_object('hunt', b.hunt_id, 'deep', b.deep) from public.hunt_bests b
                where b.user_id = v_u and b.slot = v_s and b.deep > 0 order by b.deep desc, b.updated_at limit 1));

  elsif p_ask = 'board' then
    -- the leaderboard is rebuilt by its own job; until the first build there is no Level list
    if (select c.relispopulated from pg_class c where c.oid = 'public.leaderboard_ranked'::regclass) then
      v_levels := (select coalesce(jsonb_agg(jsonb_build_object('name', left(t.name, 24), 'level', t.level, 'role', public.hr_chat_role_pick(t.user_id, t.slot))
                                             || case when t.n <= 3 then jsonb_build_object('look', public.hr_social_look(t.user_id, t.slot)) else '{}'::jsonb end order by t.n), '[]'::jsonb)
                     from (select b.user_id, b.slot, public.hr_character_name(b.user_id, b.slot) as name, b.level, row_number() over (order by b.rank) as n
                             from (select * from public.leaderboard_ranked x where x.board = 'level' order by x.rank limit 60) b
                            where public.hr_bot_shown(b.user_id, b.slot) order by b.rank limit 10) t); end if;
    return jsonb_build_object('ok', true, 'level', v_levels, 'events', coalesce(public.hr_live_events_view(c_nobody, 0), '[]'::jsonb),
      'climbs', (select jsonb_object_agg(k.mode, coalesce((select jsonb_agg(jsonb_build_object('name', left(public.hr_character_name(t.user_id, t.slot), 24), 'score', t.score) order by t.score desc, t.reached_at)
                   from (select m.* from (select * from public.hr_mode_board x where x.mode_id = k.mode order by x.score desc, x.reached_at limit 40) m
                          where public.hr_bot_shown(m.user_id, m.slot) order by m.score desc, m.reached_at limit 5) t), '[]'::jsonb)) from unnest(c_modes) k(mode)));
  end if;
  return jsonb_build_object('ok', false, 'error', 'bad_ask');
end $fn$;
revoke execute on function public.hr_bot_ask(text, text, text) from public, authenticated, service_role;
grant execute on function public.hr_bot_ask(text, text, text) to anon;

delete from public.hr_client_rpc_baseline where grantee = 'anon' and proname = 'hr_bot_ask';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_bot_ask', 'p_key text, p_ask text, p_name text', 'anon',
   '2240-discord-bot.sql: the Discord bot''s four reads. Refused without the bot''s own key (its sha256 is hr_bot_key''s one row), then rate-limited; no id, email or gold in any answer');
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_discord_show_set';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_discord_show_set', 'p_slot integer, p_on boolean', 'authenticated',
   '2240-discord-bot.sql: may the Discord bot name the caller''s heroes; journalled on change; answers with the envelope of p_slot (rule 11); 6/min; moves no value');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $chk$
declare
  c_u constant uuid := '000000d0-0000-4000-a000-000000002240';
  v jsonb;
begin
  if has_table_privilege('anon', 'public.hr_bot_key', 'select') or has_table_privilege('authenticated', 'public.hr_bot_key', 'select')
     or has_table_privilege('service_role', 'public.hr_bot_key', 'select') then raise exception '2240 §4: a request role reads the key row'; end if;
  if has_function_privilege('authenticated', 'public.hr_bot_ask(text,text,text)', 'execute') or not has_function_privilege('anon', 'public.hr_bot_ask(text,text,text)', 'execute') then
    raise exception '2240 §4: the grants on hr_bot_ask are wrong'; end if;
  begin
    delete from public.hr_bot_key;
    if public.hr_bot_ask('probe', 'online') is distinct from '{"ok": false, "error": "refused"}'::jsonb then raise exception '2240 §4: no key is set and the door opened'; end if;
    insert into public.hr_bot_key (sha256) values (encode(sha256(convert_to('probe', 'UTF8')), 'hex'));
    if public.hr_bot_ask('prob', 'online') is distinct from '{"ok": false, "error": "refused"}'::jsonb
       or public.hr_bot_ask(null, 'online') is distinct from '{"ok": false, "error": "refused"}'::jsonb then raise exception '2240 §4: a wrong key opened the door'; end if;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '2240 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '2240 §4: CONTROL: hr_create_character answered %', v; end if;
    insert into public.character_names (user_id, slot, name, canonical) values (c_u, 0, 'Bot Probe 2240', public.hr_canon_display_name('Bot Probe 2240'))
      on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical;
    perform set_config('request.jwt.claim.sub', '', true);
    if public.hr_bot_ask('probe', 'hero', 'bot probe 2240')->>'error' is distinct from 'no_hero' then raise exception '2240 §4: a player who never turned Show in Discord on is shown'; end if;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_discord_show_set(0, true);
    perform set_config('request.jwt.claim.sub', '', true);
    if v->>'ok' is distinct from 'true' or v->'envelope'->'presence'->'discord' is distinct from 'true'::jsonb then raise exception '2240 §4: the setting turned on reads %', v; end if;
    v := public.hr_bot_ask('probe', 'hero', 'bot probe 2240');
    if v->>'ok' is distinct from 'true' or v->>'name' is distinct from 'Bot Probe 2240' then raise exception '2240 §4: the hero read %', v; end if;
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(v) k) <> 'best,gear,level,look,name,ok,role,skills,title' or position(c_u::text in v::text) > 0 then
      raise exception '2240 §4: the answer carries %', v; end if;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_discord_show_set(0, false);
    perform set_config('request.jwt.claim.sub', '', true);
    if v->>'ok' is distinct from 'true' or v->'envelope'->'presence'->'discord' is distinct from 'false'::jsonb then raise exception '2240 §4: the setting read back %', v; end if;
    if public.hr_bot_ask('probe', 'hero', 'bot probe 2240')->>'error' is distinct from 'no_hero' then raise exception '2240 §4: a player who turned Show in Discord off is shown'; end if;
    update public.account_contact set discord_since = now() where user_id = c_u;
    update public.player_state set presence_quiet = true where user_id = c_u;
    if public.hr_bot_ask('probe', 'hero', 'bot probe 2240') is distinct from public.hr_bot_ask('probe', 'hero', 'nobody at all') then
      raise exception '2240 §4: a hero that hides reads apart from a name nobody has'; end if;
    raise exception using errcode = 'HRB40', message = '2240 §4 complete - rolling back';
  exception when sqlstate 'HRB40' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '2240 §4: LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '2240: the bot reads four things, with its own key, and no answer holds an id';
end $chk$;
