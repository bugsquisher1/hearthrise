-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2242-discord-link.sql — A PLAYER LINKS A DISCORD ACCOUNT AND EARNS SERVER ROLES BY PLAYING (Tyler 2026-12-24).
--
-- STATUS: supabase/migration-notes/2242-discord-link.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): it moves no value; it ties a game account to a person's Discord account.
-- ORDER: after 2241-discord-feed.sql (hr_bot_boss, hr_bot_record, the tick). It restates no body.
--
-- WHO MAY LINK WHAT. Two proofs, one from each side, and neither is a name anyone can type:
--   the game account   its own signed-in player asks for a code (hr_discord_code_new): 8 letters, one use, ten minutes, kept as a sha256
--   the Discord account  Discord's signature on `/link <code>` says who sent it (services/discord-bot/handler.js); the bot passes that id with its key
--   So nobody links another player's hero without a code read off that player's own screen. A code handed to a stranger gives the stranger's Discord
--   account the roles and nothing else: a link opens no door into the game, reads nothing out, and the player can end it.
--   GUESSING: 32^8 codes, at most 5 tries in ten minutes a Discord account and 60 a minute in all, against codes that live ten minutes.
-- ONE TO ONE. A new link on either side ends the old one.
-- WHAT A LINK EARNS (hr_discord_roles_of, read from the account's shown heroes; hr_bot_shown): the highest of Level 10, 25, 50 and 75; Boss Slayer (five
--   different bosses beaten); Signature Finder (one found and opened); Record Holder (holds a ground's, the Tower's or the Catacombs' record now).
--   A hero that hides counts for nothing, so a player who turns Show in Discord off loses the roles as well.
-- HOW A ROLE MOVES. hr_bot_roles_take, asked by the bot on the feed's call, hands out who is owed a change and takes back what was done. A link that ends
--   (unlinked, replaced, the account deleted) leaves the Discord id alone in hr_discord_strip until its roles are off, at most 30 days.
-- NO DISCORD ID IS EVER SHOWN IN THE GAME (the player's own data download holds its own, 1322's rule), and no game account id reaches the bot.
-- KEPT NO LONGER THAN SAID: hr_discord_tidy, once a day, whether or not the feed is on.
-- EDGE: hr-accrue does not move. CLIENT: either order.
-- REVERSIBLE: unschedule hr-discord-tidy; drop the functions named here, their baseline rows, the trigger, hr_discord_code and hr_discord_strip; empty hr_discord_link.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.hr_bot_record') is null or to_regclass('public.hr_discord_link') is null then raise exception 'PRECONDITION: apply 2240 and 2241 first'; end if;
end $mig$;

-- ── §1 WHAT IS KEPT ──────────────────────────────────────────────────────────
create table if not exists public.hr_discord_code (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  sha256     text not null unique check (sha256 ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null
);
create table if not exists public.hr_discord_strip (
  discord_id text primary key check (discord_id ~ '^[0-9]{15,22}$'),
  roles      text[] not null,
  at         timestamptz not null default now()
);
do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_discord_code', 'hr_discord_strip'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_discord_code', 'user_id', 'fk', 'no', '{}', '{}', 'The sha256 of a one-time linking code, good for ten minutes. A secret, and gone once used.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- a link that ends owes its roles back; a new link of the same Discord account takes over what it wears
create or replace function public.hr_discord_link_ended()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if cardinality(old.roles) > 0 then
    insert into public.hr_discord_strip (discord_id, roles) values (old.discord_id, old.roles)
      on conflict (discord_id) do update set roles = excluded.roles, at = now(); end if;
  return null;
end $fn$;
drop trigger if exists hr_discord_link_ended on public.hr_discord_link;
create trigger hr_discord_link_ended after delete on public.hr_discord_link for each row execute function public.hr_discord_link_ended();

-- ── §2 THE PLAYER'S TWO PRESSES ──────────────────────────────────────────────
create or replace function public.hr_discord_code_new(p_slot int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   -- 32, none read as another
  v_uid uuid := auth.uid(); v_bytes bytea; v_code text := '';
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'discord:code', 5, interval '10 minutes') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_bytes := sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()));
  for i in 0..7 loop v_code := v_code || substr(c_letters, get_byte(v_bytes, i) % 32 + 1, 1); end loop;
  insert into public.hr_discord_code (user_id, sha256, expires_at) values (v_uid, encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), now() + interval '10 minutes')
    on conflict (user_id) do update set sha256 = excluded.sha256, expires_at = excluded.expires_at;
  return jsonb_build_object('ok', true, 'code', v_code, 'expires_at', now() + interval '10 minutes');
end $fn$;

create or replace function public.hr_discord_unlink(p_slot int)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'discord:unlink', 6, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  delete from public.hr_discord_code where user_id = v_uid;
  v_n := public.hr_discord_link_end(v_uid, null);
  if v_n > 0 then update public.hr_bot_feed_state set called_at = null where id; end if;
  return jsonb_build_object('ok', true, 'changed', v_n > 0, 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ends the link of an account, of a Discord account, or both, and says so in each account's ledger; how many
create or replace function public.hr_discord_link_end(p_user uuid, p_discord text)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r record; v_n int := 0;
begin
  for r in delete from public.hr_discord_link where user_id = p_user or discord_id = p_discord returning user_id loop
    v_n := v_n + 1;
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      select r.user_id, min(ps.slot), 'presence', 'discord_unlink', jsonb_build_object('op', 'discord_unlink') from public.player_state ps where ps.user_id = r.user_id having count(*) > 0;
  end loop;
  return v_n;
end $fn$;

-- ── §3 THE BOT'S SIDE: `/link <code>` and `/unlink`, from the Discord account Discord signed for ──
create or replace function public.hr_bot_link(p_key text, p_discord text, p_code text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_u uuid; v_slot int; v_n int; v_worn text[];
begin
  if p_key is null or length(p_key) > 200 or not exists (
       select 1 from public.hr_bot_key k where k.id and k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  if p_discord is null or p_discord !~ '^[0-9]{15,22}$' then return jsonb_build_object('ok', false, 'error', 'bad_id'); end if;
  -- the caller's own five first: a try past them must not use up everyone's sixty
  if not public.hr_rate_ok(md5('discord:' || p_discord)::uuid, 'discord_link', 5, interval '10 minutes') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_rate_ok('00000000-0000-0000-0000-000000000000', 'discord_link', 60, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_code is null then
    v_n := public.hr_discord_link_end(null, p_discord);
    if v_n > 0 then update public.hr_bot_feed_state set called_at = null where id; end if;   -- the roles come off on the next minute's call
    return jsonb_build_object('ok', true, 'changed', v_n > 0);
  end if;
  delete from public.hr_discord_code c where c.sha256 = encode(sha256(convert_to(upper(regexp_replace(left(p_code, 40), '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex')
    and c.expires_at > now() returning c.user_id into v_u;
  if v_u is null or not coalesce(public.hr_admitted(v_u), false) then return jsonb_build_object('ok', false, 'error', 'bad_code'); end if;
  perform public.hr_discord_link_end(v_u, p_discord);
  delete from public.hr_discord_strip where discord_id = p_discord returning roles into v_worn;
  insert into public.hr_discord_link (user_id, discord_id, roles) values (v_u, p_discord, coalesce(v_worn, '{}'));
  update public.hr_bot_feed_state set called_at = null where id;
  select ps.slot into v_slot from public.player_state ps where ps.user_id = v_u order by ps.level_xp desc, ps.slot limit 1;
  insert into public.player_ledger (user_id, slot, kind, intent, meta) values (v_u, v_slot, 'presence', 'discord_link', jsonb_build_object('op', 'discord_link'));
  return jsonb_build_object('ok', true, 'changed', true);
end $fn$;

-- ── §4 WHAT AN ACCOUNT HAS EARNED ────────────────────────────────────────────
create or replace function public.hr_discord_roles_of(p_user uuid)
returns text[] language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_slots int[]; v_level int; v_out text[] := '{}';
begin
  select array_agg(ps.slot), max(public.hr_level_of(ps.user_id, ps.slot)) into v_slots, v_level from public.player_state ps where ps.user_id = p_user and public.hr_bot_shown(ps.user_id, ps.slot);
  if v_slots is null then return v_out; end if;
  if v_level >= 10 then v_out := v_out || ('level_' || case when v_level >= 75 then 75 when v_level >= 50 then 50 when v_level >= 25 then 25 else 10 end); end if;
  if (select count(distinct b.monster_id) from public.hr_bot_boss b join public.player_progress p on p.user_id = p_user and p.slot = any (v_slots) and p.kind = 'stat' and p.period_key = '' and p.value > 0
        and p.key in ('ev:kill_monster:' || b.monster_id, 'ev:kill_monster:' || b.monster_id || '_called')) >= 5 then v_out := v_out || 'boss_slayer'::text; end if;
  if exists (select 1 from public.trait_pieces t where t.user_id = p_user and t.found_slot = any (v_slots) and t.rarity = 'signature' and not t.unopened) then v_out := v_out || 'signature_finder'::text; end if;
  if exists (select 1 from public.hunt_bests b join public.hr_bot_record k on k.key = 'depth:' || b.hunt_id and k.value = b.deep where b.user_id = p_user and b.slot = any (v_slots))
     or exists (select 1 from public.hr_mode_board m join public.hr_bot_record k on k.key = 'climb:' || m.mode_id and k.value = m.score where m.user_id = p_user and m.slot = any (v_slots)) then
    v_out := v_out || 'record_holder'::text; end if;
  return v_out;
end $fn$;

-- p_done: [{ id, roles }] as they stand in Discord now. Answers up to ten more: { id, has, add, drop }, five at most of them ended links, so ones Discord refuses never hold the rest up
create or replace function public.hr_bot_roles_take(p_key text, p_done jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r record; v_want text[]; v_out jsonb := '[]'::jsonb;
begin
  if p_key is null or length(p_key) > 200 or not exists (
       select 1 from public.hr_bot_key k where k.id and k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  if not public.hr_rate_ok('00000000-0000-0000-0000-000000000000', 'discord_roles', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if jsonb_typeof(p_done) = 'array' and jsonb_array_length(p_done) <= 20 then
    for r in select d.v->>'id' as id, coalesce((select array_agg(x) from jsonb_array_elements_text(d.v->'roles') x), '{}') as roles from jsonb_array_elements(p_done) d(v)
              where jsonb_typeof(d.v->'roles') = 'array' loop
      continue when r.id is null or r.id !~ '^[0-9]{15,22}$';
      update public.hr_discord_link set roles = r.roles, checked_at = now() where discord_id = r.id;
      -- the link ended while the bot was giving the roles: they are owed back
      if not found and cardinality(r.roles) > 0 then
        insert into public.hr_discord_strip (discord_id, roles) values (r.id, r.roles) on conflict (discord_id) do update set roles = excluded.roles; end if;
      if cardinality(r.roles) = 0 then delete from public.hr_discord_strip where discord_id = r.id; end if;
    end loop;
  end if;
  for r in select s.discord_id, s.roles from public.hr_discord_strip s order by random() limit 5 loop
    v_out := v_out || jsonb_build_object('id', r.discord_id, 'add', '[]'::jsonb, 'drop', to_jsonb(r.roles), 'has', to_jsonb(r.roles));
  end loop;
  -- each link is looked at about every ten minutes; a new one at once
  for r in select l.user_id, l.discord_id, l.roles from public.hr_discord_link l where l.checked_at is null or l.checked_at < now() - interval '9 minutes' order by l.checked_at nulls first limit 50 loop
    exit when jsonb_array_length(v_out) >= 10;
    v_want := public.hr_discord_roles_of(r.user_id);
    if v_want @> r.roles and v_want <@ r.roles then update public.hr_discord_link set checked_at = now() where user_id = r.user_id; continue; end if;
    v_out := v_out || jsonb_build_object('id', r.discord_id, 'has', to_jsonb(r.roles),
      'add', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(v_want) x where not x = any (r.roles)),
      'drop', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(r.roles) x where not x = any (v_want)));
  end loop;
  return jsonb_build_object('ok', true, 'members', v_out);
end $fn$;

-- ── once a day: what was only ever kept for a while ──
create or replace function public.hr_discord_tidy()
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  delete from public.hr_discord_strip where at < now() - interval '30 days';
  delete from public.hr_discord_code where expires_at < now();
  delete from public.hr_bot_feed where due_at < now() - interval '30 days';
  update public.hr_bot_feed set data = data - 'by' where state in ('told', 'dropped') and data ? 'by';
end $fn$;
do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '2242: pg_cron absent here; hr-discord-tidy is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-discord-tidy', '41 9 * * *', 'select public.hr_discord_tidy()');
end $mig$;

do $grants$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_discord_link_ended()', 'public.hr_discord_link_end(uuid,text)', 'public.hr_discord_tidy()', 'public.hr_discord_code_new(integer)', 'public.hr_discord_unlink(integer)', 'public.hr_bot_link(text,text,text)',
                               'public.hr_discord_roles_of(uuid)', 'public.hr_bot_roles_take(text,jsonb)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
  grant execute on function public.hr_discord_code_new(int) to authenticated;
  grant execute on function public.hr_discord_unlink(int) to authenticated;
  grant execute on function public.hr_bot_link(text, text, text) to anon;
  grant execute on function public.hr_bot_roles_take(text, jsonb) to anon;
end $grants$;
delete from public.hr_client_rpc_baseline where proname in ('hr_discord_code_new', 'hr_discord_unlink', 'hr_bot_link', 'hr_bot_roles_take');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_discord_code_new', 'p_slot integer', 'authenticated', '2242-discord-link.sql: a one-time code, ten minutes, kept as a sha256; 5 in ten minutes; moves no value'),
  ('hr_discord_unlink', 'p_slot integer', 'authenticated', '2242-discord-link.sql: ends the caller''s own Discord link; journalled; answers with the envelope of p_slot (rule 11)'),
  ('hr_bot_link', 'p_key text, p_discord text, p_code text', 'anon', '2242-discord-link.sql: /link and /unlink. Refused without the bot''s own key (hr_bot_key); a code is one use, 5 tries in ten minutes a Discord account'),
  ('hr_bot_roles_take', 'p_key text, p_done jsonb', 'anon', '2242-discord-link.sql: the server roles owed. Refused without the bot''s own key; Discord ids and role names, no game account id');

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $chk$
declare
  c_u constant uuid := '000000d2-0000-4000-a000-000000002242'; c_d constant text := '900000000000002242';
  v jsonb; v_code text; v_role text; v_t text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_t in array array['hr_discord_code', 'hr_discord_strip', 'hr_discord_link'] loop
      if has_table_privilege(v_role, 'public.' || v_t, 'select, insert, update, delete') then raise exception '2242 §5: % reaches %', v_role, v_t; end if;
    end loop;
    if has_function_privilege(v_role, 'public.hr_discord_roles_of(uuid)', 'execute') then raise exception '2242 §5: % reads an account''s roles', v_role; end if;
  end loop;
  if has_function_privilege('authenticated', 'public.hr_bot_link(text,text,text)', 'execute') or has_function_privilege('anon', 'public.hr_discord_code_new(integer)', 'execute') then
    raise exception '2242 §5: the grants are wrong'; end if;
  begin
    delete from public.hr_bot_key;
    insert into public.hr_bot_key (sha256) values (encode(sha256(convert_to('probe', 'UTF8')), 'hex'));
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '2242 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '2242 §5: CONTROL: hr_create_character answered %', v; end if;
    v := public.hr_discord_code_new(0);
    v_code := v->>'code';
    if v_code is null or v_code !~ '^[A-HJ-NP-Z2-9]{8}$' or exists (select 1 from public.hr_discord_code where sha256 = v_code) then raise exception '2242 §5: the code reads %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    if public.hr_bot_link('prob', c_d, v_code)->>'error' is distinct from 'refused' then raise exception '2242 §5: a wrong key linked'; end if;
    if public.hr_bot_link('probe', c_d, 'AAAAAAAA')->>'error' is distinct from 'bad_code' then raise exception '2242 §5: a made-up code linked'; end if;
    v := public.hr_bot_link('probe', c_d, lower(v_code));
    if v is distinct from '{"ok": true, "changed": true}'::jsonb or not exists (select 1 from public.hr_discord_link where user_id = c_u and discord_id = c_d) then raise exception '2242 §5: the link read %', v; end if;
    if public.hr_bot_link('probe', '900000000000002243', v_code)->>'error' is distinct from 'bad_code' then raise exception '2242 §5: a code was used twice'; end if;
    if public.hr_presence_view(c_u, 0)->'discord_linked' is distinct from 'true'::jsonb or position(c_d in public.hr_presence_view(c_u, 0)::text) > 0 then raise exception '2242 §5: the section reads %', public.hr_presence_view(c_u, 0); end if;
    raise exception using errcode = 'HRB42', message = '2242 §5 complete - rolling back';
  exception when sqlstate 'HRB42' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '2242 §5: LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '2242: a link takes the player''s own code and Discord''s signature';
end $chk$;
