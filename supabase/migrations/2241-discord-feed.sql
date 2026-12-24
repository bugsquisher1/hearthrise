-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2241-discord-feed.sql — THE GAME'S BIG MOMENTS, TOLD IN DISCORD (Tyler 2026-12-24: "wonder if there's something we can tie
--   directly to the game").
--
-- STATUS: supabase/migration-notes/2241-discord-feed.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): it moves no value; it names heroes outside the game.
-- ORDER: after 2240-discord-bot.sql (the bot's key and hr_bot_shown). It restates no body.
--
-- WHAT IS TOLD, one row a moment in hr_bot_feed, each once (its key):
--   find       a Very Rare or a Signature the System channel announced (hr_world_notices, `posted`). A sealed one waits until its player opens it,
--              so Discord never says what a player has not seen; the game's own line never names a sealed one either (1511-rare-sealed.sql)
--   boss       an account's first kill of a named creature or a boss, called or met (hr_bot_boss, the list the deploy tool writes from the
--              game's own data; empty, no kill is told)
--   depth      a ground held deeper than any hero held it before (hunt_bests.deep), with up to four of the heroes who did it
--   climb      a new best in the Tower or the Catacomb (hr_mode_board)
--   level      a hero's Level passes a ten, read from the leaderboard
--   worldboss  the world boss fell in a window open to everyone
-- NOBODY IS NAMED WHO SHOULD NOT BE. hr_bot_shown (2240) is asked when a moment is filed and again when it is handed out, so a player who hides or
--   turns Show in Discord off is left out of what still waits.
-- IT CAN'T FLOOD. hr_bot_feed_take hands out 5 a minute, 20 an hour in all and 4 an hour an account; what has waited 6 hours is dropped, never told late.
--
-- HOW IT GOES OUT. hr_bot_feed_tick, once a minute, files the moments and, when one is due or ten minutes have passed, posts one empty call to the
--   discord-bot function, which asks hr_bot_feed_take for them with the bot's own key, writes them to the channel and brings the leaderboard up to date. The call carries the key's sha256, which opens
--   nothing: it says the caller is this database. The function answers before it does the work, and the call is given two seconds: it shares pg_net's
--   one queue with the hunts' saves, which wait for the slowest call in it. No channel address and no key is held here.
-- OFF UNTIL SWITCHED ON: hr_bot_feed_state.on_since is null. hr_bot_feed_switch(true) (the deploy tool, as the database's owner) writes down today's
--   records first, so nothing old is told. hr_bot_feed_switch(false) stops it at once.
--
-- COST. Every minute: two reads by key and one index range of hr_world_notices. Every fifth: one pass over hunt_bests, hr_mode_board and the Level
--   board. A boss's first kill: one row, on the insert that is new only the first time a hero kills it, and a failure there is swallowed, never the
--   settle's. EDGE: hr-accrue does not move. CLIENT: none.
-- REVERSIBLE: unschedule hr-bot-feed; drop trigger hr_bot_first_boss on player_progress; drop the functions and tables named hr_bot_feed*, hr_bot_first_boss, hr_bot_record*, hr_bot_boss, hr_bot_level.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_bot_shown(uuid,integer)') is null then raise exception 'PRECONDITION: apply 2240-discord-bot.sql first'; end if;
  if to_regclass('public.leaderboard_ranked') is null or to_regclass('public.hr_mode_board') is null or to_regclass('public.hr_world_notices') is null then
    raise exception 'PRECONDITION: the leaderboard, the climbs'' board or the notices'' journal is missing'; end if;
end $mig$;

-- ── §1 WHAT IS KEPT ──────────────────────────────────────────────────────────
create table if not exists public.hr_bot_feed_state (
  id        boolean primary key default true check (id),
  on_since  timestamptz,
  notice_id bigint not null default 0,
  called_at timestamptz,
  swept_at  timestamptz
);
insert into public.hr_bot_feed_state (id) values (true) on conflict (id) do nothing;

create table if not exists public.hr_bot_feed (
  id        bigint generated always as identity primary key,
  key       text not null unique check (length(key) <= 160),
  kind      text not null check (kind in ('find', 'boss', 'depth', 'climb', 'level', 'worldboss')),
  user_id   uuid references auth.users (id) on delete cascade,
  slot      int,
  data      jsonb not null check (octet_length(data::text) <= 1024),
  state     text not null default 'due' check (state in ('waits', 'due', 'sent', 'told', 'dropped')),
  tries     int not null default 0,
  due_at    timestamptz not null default now(),
  sent_at   timestamptz
);
create index if not exists hr_bot_feed_open on public.hr_bot_feed (state, due_at) where state in ('waits', 'due', 'sent');
create index if not exists hr_bot_feed_sent on public.hr_bot_feed (sent_at) where sent_at is not null;
create index if not exists hr_bot_feed_user on public.hr_bot_feed (user_id);

-- the best yet: 'depth:<hunt>' in Danger steps, 'climb:<mode>' in its own score
create table if not exists public.hr_bot_record (
  key   text primary key check (length(key) <= 80),
  value bigint not null
);
create table if not exists public.hr_bot_boss (
  monster_id text primary key check (monster_id ~ '^[a-z0-9_]{1,64}$')
);
-- the ten each hero was last told at
create table if not exists public.hr_bot_level (
  user_id uuid not null,
  slot    int  not null,
  tens    int  not null,
  primary key (user_id, slot),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);

do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_bot_feed_state', 'hr_bot_feed', 'hr_bot_record', 'hr_bot_boss', 'hr_bot_level'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_bot_feed', 'user_id', 'fk', 'no', '{}', '{}', 'Their moments told in Discord, 30 days. Every one is a copy of a find, a kill or a Level the download already holds.'),
  ('hr_bot_level', 'user_id', 'fk', 'no', '{}', '{}', 'The last ten of Levels each hero was told at in Discord. Goes with the hero.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 FILING ONE MOMENT ─────────────────────────────────────────────────────
create or replace function public.hr_bot_feed_add(p_kind text, p_key text, p_user uuid, p_slot int, p_data jsonb, p_state text default 'due')
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if p_user is not null and not public.hr_bot_shown(p_user, p_slot) then return; end if;
  insert into public.hr_bot_feed (kind, key, user_id, slot, data, state) values (p_kind, p_key, p_user, p_slot, p_data, p_state) on conflict (key) do nothing;
end $fn$;

create or replace function public.hr_bot_first_boss()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_boss text := regexp_replace(substring(new.key from 17), '_called$', '');
begin
  if not exists (select 1 from public.hr_bot_feed_state s where s.id and s.on_since is not null)
     or not exists (select 1 from public.hr_bot_boss b where b.monster_id = v_boss)
     -- the account's other heroes: a row older than this settle means the account has done it before
     or exists (select 1 from public.player_progress p where p.user_id = new.user_id and p.kind = 'stat' and p.key in ('ev:kill_monster:' || v_boss, 'ev:kill_monster:' || v_boss || '_called')
                   and p.period_key = '' and p.value > 0 and p.updated_at < now()) then return null; end if;
  perform public.hr_bot_feed_add('boss', 'boss:' || new.user_id || ':' || v_boss, new.user_id, new.slot, jsonb_build_object('monster', v_boss));
  return null;
exception when others then
  return null;   -- a hunt's settle never fails for a line in Discord
end $fn$;
drop trigger if exists hr_bot_first_boss on public.player_progress;
create trigger hr_bot_first_boss after insert on public.player_progress for each row
  when (new.kind = 'stat' and new.period_key = '' and left(new.key, 16) = 'ev:kill_monster:' and new.value > 0)
  execute function public.hr_bot_first_boss();

-- ── §3 THE RECORDS, TOLD OR ONLY WRITTEN DOWN (p_tell false: the switch goes on) ──
create or replace function public.hr_bot_held(p_user uuid default null)
returns table (key text, kind text, place text, user_id uuid, slot int, score bigint, at timestamptz) language sql stable security definer set search_path = public, pg_catalog as $fn$
  select 'depth:' || b.hunt_id, 'depth', b.hunt_id, b.user_id, b.slot, b.deep::bigint, b.updated_at from public.hunt_bests b where b.deep > 0 and (p_user is null or b.user_id = p_user)
  union all
  select 'climb:' || m.mode_id, 'climb', m.mode_id, m.user_id, m.slot, m.score::bigint, m.reached_at from public.hr_mode_board m
   where m.mode_id in ('tower', 'catacomb', 'catacomb_party') and (p_user is null or m.user_id = p_user)
$fn$;

create or replace function public.hr_bot_records(p_tell boolean)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r record; v_was bigint;
begin
  for r in
    with held as (select * from public.hr_bot_held()),
    top as (select h.key, max(h.score) as score from held h left join public.hr_bot_record k on k.key = h.key group by h.key, k.value having max(h.score) > coalesce(k.value, 0))
    select t.key, min(h.kind) as kind, min(h.place) as place, t.score,
           -- a record a hidden hero holds stands, and is not told
           array_agg(jsonb_build_object('u', h.user_id, 's', h.slot) order by h.at, h.user_id, h.slot) filter (where p_tell and public.hr_bot_shown(h.user_id, h.slot)) as holders
      from top t join held h on h.key = t.key and h.score = t.score group by t.key, t.score
  loop
    v_was := (select k.value from public.hr_bot_record k where k.key = r.key);
    insert into public.hr_bot_record (key, value) values (r.key, r.score) on conflict (key) do update set value = excluded.value;
    if p_tell and r.holders is not null then
      perform public.hr_bot_feed_add(r.kind, r.key || ':' || r.score, (r.holders[1]->>'u')::uuid, (r.holders[1]->>'s')::int,
        jsonb_build_object('place', r.place, 'score', r.score, 'was', v_was, 'by', to_jsonb(r.holders[1:4])));
    end if;
  end loop;

  if not (select c.relispopulated from pg_class c where c.oid = 'public.leaderboard_ranked'::regclass) then return; end if;
  for r in select b.user_id, b.slot, b.level / 10 as tens from public.leaderboard_ranked b join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
             left join public.hr_bot_level k on k.user_id = b.user_id and k.slot = b.slot
            where b.board = 'level' and b.level >= 10 and b.level / 10 > coalesce(k.tens, 0) loop
    insert into public.hr_bot_level (user_id, slot, tens) values (r.user_id, r.slot, r.tens) on conflict (user_id, slot) do update set tens = excluded.tens;
    if p_tell then
      perform public.hr_bot_feed_add('level', 'level:' || r.user_id || ':' || r.slot || ':' || r.tens, r.user_id, r.slot, jsonb_build_object('level', r.tens * 10)); end if;
  end loop;
end $fn$;

-- NOTHING FROM BEFORE A PLAYER TURNED SHOW IN DISCORD ON (2240's discord_since). Any change of it drops what waits with the account's name on it; turned
-- on, the account's records and Levels as they stand are written down as told. The finds ask discord_since themselves (§4), and a first kill is filed as it
-- happens or never. HIDING IN THE GAME is not this rule: a find made while hidden is journaled 'quiet' (1656) and never told, but a record or a Level reached
-- while hidden is told if the hero shows itself again before the next sweep, within about ten minutes. The tick's own lock, so no round files from the old answer meanwhile.
create or replace function public.hr_bot_pick_moved()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if tg_op = 'UPDATE' and new.discord_since is not distinct from old.discord_since then return null; end if;
  if tg_op = 'INSERT' and new.discord_since is null then return null; end if;
  perform pg_advisory_xact_lock(hashtext('hr_bot_feed_tick'));
  update public.hr_bot_feed f set state = 'dropped', data = f.data - 'by' where f.user_id = new.user_id and f.state in ('waits', 'due', 'sent');
  -- a record it shares with another hero is told without it
  update public.hr_bot_feed f set data = jsonb_set(f.data, '{by}', (select coalesce(jsonb_agg(b.v order by b.n), '[]'::jsonb) from jsonb_array_elements(f.data->'by') with ordinality b(v, n) where b.v->>'u' <> new.user_id::text))
   where f.state in ('due', 'sent') and f.data->'by' @> jsonb_build_array(jsonb_build_object('u', new.user_id));
  if new.discord_since is not null then
    insert into public.hr_bot_record (key, value) select h.key, max(h.score) from public.hr_bot_held(new.user_id) h group by h.key
      on conflict (key) do update set value = greatest(hr_bot_record.value, excluded.value);
    insert into public.hr_bot_level (user_id, slot, tens) select ps.user_id, ps.slot, public.hr_level_of(ps.user_id, ps.slot) / 10 from public.player_state ps where ps.user_id = new.user_id
      on conflict (user_id, slot) do update set tens = greatest(hr_bot_level.tens, excluded.tens);
  end if;
  update public.hr_bot_feed_state set called_at = null where id;   -- the leaderboard is written again on the next minute's call
  return null;
end $fn$;
drop trigger if exists hr_bot_pick_moved on public.account_contact;
create trigger hr_bot_pick_moved after insert or update of discord_since on public.account_contact for each row execute function public.hr_bot_pick_moved();

-- ── §4 ONCE A MINUTE ─────────────────────────────────────────────────────────
create or replace function public.hr_bot_feed_tick()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  st public.hr_bot_feed_state%rowtype; r record; v_max bigint; v_url text; v_sha text;
begin
  select * into st from public.hr_bot_feed_state s where s.id;
  if st.on_since is null then return jsonb_build_object('ok', true, 'on', false); end if;
  if not pg_try_advisory_xact_lock(hashtext('hr_bot_feed_tick')) then return jsonb_build_object('ok', false, 'busy', true); end if;

  -- (1) the finds. A settle's row can land after a later one, so each minute reads the last 200 again; the key keeps each to one moment
  v_max := st.notice_id;
  for r in select w.id, w.user_id, w.slot, w.hunt_id, p.id as piece, p.base, p.rarity, p.signature, p.traits, p.unopened
             from public.hr_world_notices w join public.hunt_session_events e on e.id = w.event_id
             join public.account_contact c on c.user_id = w.user_id and c.discord_since <= least(w.found_at, w.created_at)   -- nothing from before the player turned it on
             join public.trait_pieces p on p.id = case when e.data->>'piece' ~ '^[0-9a-f-]{36}$' then (e.data->>'piece')::uuid end
            where w.id > st.notice_id - 200 and w.status = 'posted' and w.created_at >= st.on_since and p.rarity in ('very_rare', 'signature') order by w.id loop
    perform public.hr_bot_feed_add('find', 'find:' || r.piece, r.user_id, r.slot,
      jsonb_build_object('piece', r.piece, 'item', r.base, 'rarity', r.rarity, 'signature', r.signature, 'traits', coalesce(r.traits, '[]'::jsonb), 'place', r.hunt_id),
      case when r.unopened then 'waits' else 'due' end);
  end loop;
  select coalesce(max(w.id), v_max) into v_max from public.hr_world_notices w where w.id > st.notice_id;
  update public.hr_bot_feed f set state = case when p.id is null or f.due_at < now() - interval '14 days' then 'dropped' else 'due' end, due_at = now()
    from public.hr_bot_feed g left join public.trait_pieces p on p.id = (g.data->>'piece')::uuid
   where g.id = f.id and f.state = 'waits' and (p.id is null or not p.unopened or f.due_at < now() - interval '14 days');

  -- (2) the world boss
  for r in select w.window_start from public.hr_world_boss_windows w where w.everyone and not w.rehearsal and w.fell_at >= st.on_since and w.ends > now() - interval '1 day' loop
    perform public.hr_bot_feed_add('worldboss', 'worldboss:' || extract(epoch from r.window_start)::bigint, null, null, '{}'::jsonb);
  end loop;

  -- (3) the records and the Levels, every fifth minute
  if st.swept_at is null or st.swept_at <= now() - interval '290 seconds' then
    perform public.hr_bot_records(true);
    st.swept_at := now();
  end if;
  update public.hr_bot_feed_state set notice_id = v_max, swept_at = st.swept_at where id;

  -- (4) what waited too long is never told late
  update public.hr_bot_feed f set state = 'dropped' where (f.state = 'due' and f.due_at < now() - interval '6 hours') or (f.state = 'sent' and f.tries >= 3 and f.sent_at < now() - interval '2 minutes');
  if st.called_at > now() - interval '590 seconds'
     and not exists (select 1 from public.hr_bot_feed f where f.state = 'due' or (f.state = 'sent' and f.sent_at < now() - interval '2 minutes')) then
    return jsonb_build_object('ok', true, 'on', true, 'due', false); end if;
  v_url := (select replace(c.edge_url, '/hr-accrue', '/discord-bot') from public.hr_tick_config c where c.id);
  v_sha := (select k.sha256 from public.hr_bot_key k where k.id);
  if v_url is null or v_url !~ '^https://.+/discord-bot$' or v_sha is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    return jsonb_build_object('ok', false, 'on', true, 'due', true, 'error', 'no_door'); end if;
  execute 'select net.http_post($1, ''{"feed": true}''::jsonb, ''{}''::jsonb, $2, 2000)' using v_url, jsonb_build_object('Content-Type', 'application/json', 'x-hr-feed', v_sha);
  update public.hr_bot_feed_state set called_at = now() where id;
  return jsonb_build_object('ok', true, 'on', true, 'due', true, 'called', true);
end $fn$;

-- ── §5 WHAT THE BOT TAKES: first `p_told` (the ids it wrote to the channel) is marked, then, unless p_more is false, the next few are handed out ──
create or replace function public.hr_bot_feed_take(p_key text, p_told bigint[] default '{}', p_more boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_batch constant int := 5; c_hour constant int := 20; c_account constant int := 4;
  r record; v_hour int; v_mine int; v_out jsonb := '[]'::jsonb; v_who jsonb;
begin
  if p_key is null or length(p_key) > 200 or not exists (
       select 1 from public.hr_bot_key k where k.id and k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  if not public.hr_rate_ok('00000000-0000-0000-0000-000000000000', 'discord_feed', 60, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtext('hr_bot_feed_take'));
  update public.hr_bot_feed f set state = 'told', data = f.data - 'by' where f.id = any (coalesce(p_told[1:20], '{}')) and f.state = 'sent';
  if p_more is not true or not exists (select 1 from public.hr_bot_feed_state s where s.id and s.on_since is not null) then return jsonb_build_object('ok', true, 'posts', '[]'::jsonb); end if;

  v_hour := (select count(*) from public.hr_bot_feed f where f.sent_at > now() - interval '1 hour' and f.state in ('sent', 'told'));
  for r in select f.* from public.hr_bot_feed f where f.state = 'due' or (f.state = 'sent' and f.tries < 3 and f.sent_at < now() - interval '2 minutes')
            order by array_position(array['worldboss', 'find', 'depth', 'climb', 'boss', 'level'], f.kind), f.due_at, f.id limit 200 loop
    exit when jsonb_array_length(v_out) >= c_batch or v_hour >= c_hour;
    if r.user_id is not null then
      if not public.hr_bot_shown(r.user_id, r.slot) then update public.hr_bot_feed set state = 'dropped' where id = r.id; continue; end if;
      v_mine := (select count(*) from public.hr_bot_feed f where f.user_id = r.user_id and f.sent_at > now() - interval '1 hour' and f.state in ('sent', 'told') and f.id <> r.id);
      continue when v_mine >= c_account;
    end if;
    v_who := case when r.user_id is null then '[]'::jsonb else
      (select coalesce(jsonb_agg(jsonb_build_object('name', left(public.hr_character_name(h.u, h.s), 24), 'look', public.hr_social_look(h.u, h.s)) order by h.n), '[]'::jsonb)
         from (select (b.v->>'u')::uuid as u, (b.v->>'s')::int as s, b.n
                 from jsonb_array_elements(coalesce(r.data->'by', jsonb_build_array(jsonb_build_object('u', r.user_id, 's', r.slot)))) with ordinality b(v, n)) h
        where public.hr_bot_shown(h.u, h.s)) end;
    update public.hr_bot_feed set state = 'sent', tries = tries + 1, sent_at = now() where id = r.id;
    if r.state = 'due' then v_hour := v_hour + 1; end if;
    v_out := v_out || (jsonb_build_object('id', r.id, 'kind', r.kind, 'at', r.due_at, 'heroes', v_who)
                       || case when r.user_id is null then '{}'::jsonb else jsonb_build_object('level', public.hr_level_of(r.user_id, r.slot), 'role', public.hr_chat_role_pick(r.user_id, r.slot)) end
                       || jsonb_build_object('facts', r.data - 'by' - 'piece'));
  end loop;
  return jsonb_build_object('ok', true, 'posts', v_out);
end $fn$;

-- ── §6 THE SWITCH ────────────────────────────────────────────────────────────
create or replace function public.hr_bot_feed_switch(p_on boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  perform pg_advisory_xact_lock(hashtext('hr_bot_feed_tick'));
  if p_on is not true then
    update public.hr_bot_feed_state set on_since = null where id;
    update public.hr_bot_feed set state = 'dropped' where state in ('waits', 'due', 'sent');
    return jsonb_build_object('ok', true, 'on', false);
  end if;
  if exists (select 1 from public.hr_bot_feed_state s where s.id and s.on_since is not null) then return jsonb_build_object('ok', true, 'on', true, 'changed', false); end if;
  delete from public.hr_bot_record; delete from public.hr_bot_level;
  perform public.hr_bot_records(false);
  update public.hr_bot_feed_state set on_since = now(), swept_at = now(), notice_id = coalesce((select max(w.id) from public.hr_world_notices w), 0) where id;
  return jsonb_build_object('ok', true, 'on', true, 'changed', true);
end $fn$;

do $grants$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_bot_feed_add(text,text,uuid,integer,jsonb,text)', 'public.hr_bot_first_boss()', 'public.hr_bot_pick_moved()', 'public.hr_bot_held(uuid)', 'public.hr_bot_records(boolean)', 'public.hr_bot_feed_tick()',
                               'public.hr_bot_feed_take(text,bigint[],boolean)', 'public.hr_bot_feed_switch(boolean)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
  grant execute on function public.hr_bot_feed_take(text, bigint[], boolean) to anon;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'anon' and proname = 'hr_bot_feed_take';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_bot_feed_take', 'p_key text, p_told bigint[], p_more boolean', 'anon',
   '2241-discord-feed.sql: the moments the Discord bot writes next. Refused without the bot''s own key (hr_bot_key), then rate-limited; hero names, no id, email or gold');

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '2241: pg_cron absent here; hr-bot-feed is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-bot-feed', '* * * * *', 'select public.hr_bot_feed_tick()');
end $mig$;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $chk$
declare
  c_u constant uuid := '000000d1-0000-4000-a000-000000002241';
  v jsonb; v_role text; v_t text; v_n int;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_t in array array['hr_bot_feed_state', 'hr_bot_feed', 'hr_bot_record', 'hr_bot_boss', 'hr_bot_level'] loop
      if has_table_privilege(v_role, 'public.' || v_t, 'select, insert, update, delete') then raise exception '2241 §7: % reaches %', v_role, v_t; end if;
    end loop;
    foreach v_t in array array['public.hr_bot_feed_tick()', 'public.hr_bot_feed_switch(boolean)', 'public.hr_bot_records(boolean)', 'public.hr_bot_feed_add(text,text,uuid,integer,jsonb,text)'] loop
      if has_function_privilege(v_role, v_t, 'execute') then raise exception '2241 §7: % may call %', v_role, v_t; end if;
    end loop;
  end loop;
  if has_function_privilege('authenticated', 'public.hr_bot_feed_take(text,bigint[],boolean)', 'execute') then raise exception '2241 §7: a player may take the feed'; end if;
  begin
    update public.hr_bot_feed_state set on_since = null where id;
    if public.hr_bot_feed_tick() is distinct from '{"ok": true, "on": false}'::jsonb then raise exception '2241 §7: a feed that is off did something'; end if;
    delete from public.hr_bot_key;
    insert into public.hr_bot_key (sha256) values (encode(sha256(convert_to('probe', 'UTF8')), 'hex'));
    if public.hr_bot_feed_take('prob')->>'error' is distinct from 'refused' then raise exception '2241 §7: a wrong key took the feed'; end if;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '2241 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '2241 §7: CONTROL: hr_create_character answered %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    v := public.hr_bot_feed_switch(true);
    delete from public.hr_bot_feed;
    perform public.hr_bot_feed_add('level', '2241 probe 0', c_u, 0, '{}'::jsonb);
    if exists (select 1 from public.hr_bot_feed) then raise exception '2241 §7: a player who never turned Show in Discord on was filed'; end if;
    insert into public.account_contact (user_id, discord_since) values (c_u, now()) on conflict (user_id) do update set discord_since = now();
    for v_n in 1..7 loop perform public.hr_bot_feed_add('level', '2241 probe ' || v_n, c_u, 0, jsonb_build_object('level', v_n * 10)); end loop;
    perform public.hr_bot_feed_add('level', '2241 probe 1', c_u, 0, '{}'::jsonb);
    if (select count(*) from public.hr_bot_feed) <> 7 then raise exception '2241 §7: a moment was filed twice'; end if;
    v := public.hr_bot_feed_take('probe');
    if jsonb_array_length(v->'posts') <> 4 or position(c_u::text in v::text) > 0 then raise exception '2241 §7: an account''s cap or its id: %', v; end if;
    if jsonb_array_length(public.hr_bot_feed_take('probe')->'posts') <> 0 then raise exception '2241 §7: the cap was passed on the second call'; end if;
    raise exception using errcode = 'HRB41', message = '2241 §7 complete - rolling back';
  exception when sqlstate 'HRB41' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '2241 §7: LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '2241: the feed is filed, capped and off';
end $chk$;
