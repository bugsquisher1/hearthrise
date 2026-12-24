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
--   hero     name, title, level, role, the four combat skill Levels, each worn piece { slot, item, rarity, traits, signature }
-- NEVER: an account id, an email, a slot, gold, the bag or Storage, where a hero hunts, when it was last online, the account's other heroes.
-- WHO HAS NO PAGE: a hero that hides (presence_quiet, 1652's rule), a banned account, a Game Master's account. Each reads `no_hero`, as a name
--   nobody has does, so the answer never tells which.
--
-- WRITES: the bot's one rate counter (600 calls a minute, all of Discord together). A wrong key is refused before it, by one row read and one hash.
-- EDGE: hr-accrue does not move. CLIENT: none; nothing in src/ calls it.
-- REVERSIBLE: drop function public.hr_bot_ask(text, text, text); drop table public.hr_bot_key; delete its hr_client_rpc_baseline row.
-- SHUT OFF AT ONCE: delete from public.hr_bot_key;
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_character_by_name(text)', 'public.hr_admitted(uuid)', 'public.hr_live_events_view(uuid,integer)', 'public.hr_title_of(uuid,integer)',
                               'public.hr_level_of(uuid,integer)', 'public.hr_chat_role_pick(uuid,integer)', 'public.hr_rate_ok(uuid,text,integer,interval)'] loop
    if to_regprocedure(v_sig) is null then raise exception 'PRECONDITION: % is missing', v_sig; end if;
  end loop;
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

-- ── §2 THE ONE DOOR ──────────────────────────────────────────────────────────
create or replace function public.hr_bot_ask(p_key text, p_ask text, p_name text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_nobody constant uuid := '00000000-0000-0000-0000-000000000000';   -- no account: the rate counter's row, and the reader an event is asked for
  v_c public.hr_players_online_cache%rowtype; v_u uuid; v_s int;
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
    if v_u is null or not public.hr_admitted(v_u)
       or exists (select 1 from public.hr_gm_accounts g where g.user_id = v_u)
       or not exists (select 1 from public.player_state ps where ps.user_id = v_u and ps.slot = v_s and not ps.presence_quiet) then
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
                         where e.user_id = v_u and e.slot = v_s), '[]'::jsonb));
  end if;
  return jsonb_build_object('ok', false, 'error', 'bad_ask');
end $fn$;
revoke execute on function public.hr_bot_ask(text, text, text) from public, authenticated, service_role;
grant execute on function public.hr_bot_ask(text, text, text) to anon;

delete from public.hr_client_rpc_baseline where grantee = 'anon' and proname = 'hr_bot_ask';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_bot_ask', 'p_key text, p_ask text, p_name text', 'anon',
   '2240-discord-bot.sql: the Discord bot''s three reads. Refused without the bot''s own key (its sha256 is hr_bot_key''s one row), then rate-limited; no id, email or gold in any answer');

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
    v := public.hr_bot_ask('probe', 'hero', 'bot probe 2240');
    if v->>'ok' is distinct from 'true' or v->>'name' is distinct from 'Bot Probe 2240' then raise exception '2240 §4: the hero read %', v; end if;
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(v) k) <> 'gear,level,name,ok,role,skills,title' or position(c_u::text in v::text) > 0 then
      raise exception '2240 §4: the answer carries %', v; end if;
    update public.player_state set presence_quiet = true where user_id = c_u;
    if public.hr_bot_ask('probe', 'hero', 'bot probe 2240') is distinct from public.hr_bot_ask('probe', 'hero', 'nobody at all') then
      raise exception '2240 §4: a hero that hides reads apart from a name nobody has'; end if;
    raise exception using errcode = 'HRB40', message = '2240 §4 complete - rolling back';
  exception when sqlstate 'HRB40' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '2240 §4: LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '2240: the bot reads three things, with its own key, and no answer holds an id';
end $chk$;
