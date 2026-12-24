-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2075-gm-find.sql — FIND THE GAME MASTER: HALF AN HOUR, THREE FINDERS, A TITLE AND NOTHING ELSE.
--
-- STATUS: supabase/migration-notes/2075-gm-find.sql.json (STAGED until the Coordinator applies it). ON THE PRE-EA SECURITY LIST.
-- ORDER: the sequence in this file's name: after 2070-gm-lock.sql, 2071-gm-notices.sql (the notice and System's line), 2072-gm-record.sql (hr_gm_powers),
--   1652-board-profile-looks.sql (whose hr_inspect this restates) and 1678-slayer-titles.sql (a title shown once it is held).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
-- Tyler 2026-12-24: "Build all six" (the plan's Find the Game Master: the first three to Inspect earn a title; no gold, no items).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_gm_find_state()                  the round that is on, who found the Game Master, and today's count (verb `finds`)
--   hr_gm_find_start(slot, idem)        a round of 30 minutes with the Game Master's hero `slot`, which must be standing in town now. Says so to everyone, in
--                                       the languages of the game. A new code; three a UTC day (verb `find_start`)
--   hr_gm_find_end(id, idem)            that round over early (verb `find_end`, no new code)
-- hr_inspect, RESTATED WHOLE with one line added: while a round is on, a player who opens THAT hero from the town is written down, and the answer says
--   which place it took (`found`). The first three accounts get the title `the Keen-Eyed` on the hero they were playing. The third ends the round.
--
-- ── WHO COUNTS ───────────────────────────────────────────────────────────────
-- An account once a round, and one place a round for each mailbox (whatever follows a `+` in it). Its hero must be on a screen and in town: not on a hunt, not on a job. A hero typed by name does not count: the town is where it is found.
-- Never the Game Master's own accounts (hr_gm_own_account, 2073).
-- THE TITLE can't be bought: hr_titles asks for one kill of a creature that does not exist, and hr_title_buy counts kills before anything else. It is not
-- listed for anyone who does not hold it, as a Slayer title is not.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Three calls for one account, behind the lock. For every player, hr_inspect may write one row of its own account and its own title, at most three a round.
-- No gold, no item, no XP, no rank. COST: hr_inspect reads one partial index, empty unless a round is on.
-- REVERSIBLE: restate 1652's hr_inspect, drop the functions and the two tables. A title won stays with its hero.
-- ════════════════════════════════════════════════════════════════════════
do $pre$
declare v_md5 text;
begin
  if to_regclass('public.hr_gm_powers') is null or to_regprocedure('public.hr_gm_own_account(uuid)') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_titles' and column_name = 'slayer') then
    raise exception '2075: apply 2073-gm-return.sql and 1678-slayer-titles.sql first'; end if;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_inspect(text,integer)');
  if v_md5 is null or v_md5 not in ('f3bfd086e7a771c748576876ba1fb5ea', 'eb45849aba88a704186b3d6b951b9d1d') then
    raise exception 'PIN: hr_inspect is neither the body this file was written over nor its own (md5 %): another file moved it', v_md5; end if;
end $pre$;

-- ── §1 THE ROUNDS AND WHO FOUND WHOM ─────────────────────────────────────────
create table if not exists public.hr_gm_finds (
  id         bigint      generated always as identity primary key,
  gm_user    uuid        not null references auth.users (id) on delete cascade,
  gm_slot    int         not null,
  starts_at  timestamptz not null default clock_timestamp(),
  ends_at    timestamptz not null,
  over       boolean     not null default false,
  notice_id  bigint      references public.hr_gm_notices (id) on delete set null
);
create unique index if not exists hr_gm_finds_one on public.hr_gm_finds (over) where not over;
create table if not exists public.hr_gm_finders (
  find_id  bigint      not null references public.hr_gm_finds (id) on delete cascade,
  place    int         not null check (place between 1 and 3),
  user_id  uuid        not null references auth.users (id) on delete cascade,
  slot     int         not null,
  at       timestamptz not null default clock_timestamp(),
  primary key (find_id, place),
  unique (find_id, user_id)
);
create index if not exists hr_gm_finders_user on public.hr_gm_finders (user_id);
alter table public.hr_gm_finds enable row level security;
alter table public.hr_gm_finders enable row level security;
comment on table public.hr_gm_finds is '2075-gm-find.sql: the rounds of Find the Game Master. One at most is not over.';
comment on table public.hr_gm_finders is '2075-gm-find.sql: the first three accounts to find the Game Master in a round.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_gm_finds', 'gm_user', 'fk', 'withheld', '{}', '{}', 'The Game Master''s own rounds. Goes with that account by its foreign key.'),
  ('hr_gm_finders', 'user_id', 'fk', 'withheld', '{}', '{}', 'Rounds a player won. The title, which is exported, says so. Goes with the account by its foreign key.')
on conflict do nothing;
insert into public.hr_titles (title_id, words, price, kills, monsters, ord, slayer) values ('keen_eyed', 'the Keen-Eyed', 0, 1, array['game_master']::text[], 10000, true)
on conflict (title_id) do update set words = excluded.words, price = excluded.price, kills = excluded.kills, monsters = excluded.monsters, ord = excluded.ord, slayer = excluded.slayer;
insert into public.hr_gm_risky_verbs (verb, why) values ('find_start', 'speaks to every player') on conflict (verb) do update set why = excluded.why;
insert into public.hr_gm_powers (power, verbs, per_day, ord) values ('find', '{find_start}', 3, 8)
on conflict (power) do update set verbs = excluded.verbs, per_day = excluded.per_day, ord = excluded.ord;

-- ── §2 THE ROUND ─────────────────────────────────────────────────────────────
-- Is this hero on a screen and in town, with nothing to do? Null: it is; else what it is doing.
create or replace function public.hr_gm_find_away(p_user uuid, p_slot int)
returns text language sql stable security definer set search_path = public, pg_catalog as $fn$
  select case
    when not exists (select 1 from public.player_state p where p.user_id = p_user and p.slot = p_slot) then 'no_character'
    when not exists (select 1 from public.character_presence c where c.user_id = p_user and c.slot = p_slot and c.seen_at > now() - interval '75 seconds') then 'find_offline'
    when exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null)
      or exists (select 1 from public.player_state p where p.user_id = p_user and p.slot = p_slot and p.active_kind <> 'idle')
      or exists (select 1 from public.trade_jobs j where j.user_id = p_user and j.slot = p_slot and j.settled_at is null and j.ends_at > now()) then 'find_busy'
    when coalesce((select p.presence_quiet from public.player_state p where p.user_id = p_user and p.slot = p_slot), false) then 'find_hidden' end
$fn$;

-- The round over, its notice down, and System's line. Under the rounds' lock.
create or replace function public.hr_gm_find_close(p_id bigint, p_line text)
returns void language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_notice bigint;
begin
  update public.hr_gm_finds f set over = true, ends_at = least(f.ends_at, clock_timestamp()) where f.id = p_id and not f.over returning f.notice_id into v_notice;
  if not found then return; end if;
  update public.hr_gm_notices n set state = 'over', changed_at = clock_timestamp() where n.id = v_notice and n.state = 'on';
  if p_line is not null then perform public.hr_gm_event_say(p_line); end if;
end $fn$;

create or replace function public.hr_gm_find_row(p_id bigint)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object('id', f.id, 'hero', public.hr_character_name(f.gm_user, f.gm_slot), 'starts', f.starts_at, 'ends', f.ends_at, 'on', not f.over and f.ends_at > clock_timestamp(),
    'away', case when not f.over and f.ends_at > clock_timestamp() then public.hr_gm_find_away(f.gm_user, f.gm_slot) end,
    'finders', (select coalesce(jsonb_agg(jsonb_build_object('place', w.place, 'name', public.hr_character_name(w.user_id, w.slot), 'at', w.at) order by w.place), '[]'::jsonb) from public.hr_gm_finders w where w.find_id = f.id))
    from public.hr_gm_finds f where f.id = p_id
$fn$;

create or replace function public.hr_gm_find_state()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'finds', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return public.hr_gm_close(v_uid, 'finds', null, null, null, null, jsonb_build_object('ok', true, 'now', clock_timestamp(),
    'rounds', (select coalesce(jsonb_agg(public.hr_gm_find_row(x.id) order by x.id desc), '[]'::jsonb) from (select f.id from public.hr_gm_finds f order by f.id desc limit 5) x),
    'today', (select count(*) from public.hr_gm_log l where l.actor = v_uid and l.verb = 'find_start' and l.outcome = 'ok' and l.at >= public.hr_utc_day_start(now())), 'per_day', 3));
end $fn$;

create or replace function public.hr_gm_find_start(p_slot int, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_day constant int := 3; c_min constant int := 30; c_verb constant text := 'find_start';
  c_words constant jsonb := '{"en":"Find the Game Master! Somewhere in town, for 30 minutes. The first three to Inspect the Game Master earn the title the Keen-Eyed.","pt-BR":"Encontre o Mestre do Jogo! Em algum lugar da cidade, por 30 minutos. Os três primeiros a inspecionar o Mestre do Jogo ganham o título Olhos de Águia.","pl-PL":"Znajdź Mistrza Gry! Gdzieś w mieście, przez 30 minut. Pierwsze trzy osoby, które obejrzą Mistrza Gry, zdobędą tytuł Sokole Oko."}'::jsonb;
  v_uid uuid := auth.uid(); v_no jsonb; v_err text; v_id bigint; v_notice bigint; v_old bigint;
begin
  v_no := public.hr_gm_open(v_uid, c_verb, null, p_slot, null, p_idem);
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:find', 0));
  select f.id into v_old from public.hr_gm_finds f where not f.over and f.ends_at <= clock_timestamp();
  if v_old is not null then perform public.hr_gm_find_close(v_old, null); end if;
  v_err := coalesce(public.hr_gm_find_away(v_uid, p_slot), case
    when exists (select 1 from public.hr_gm_finds f where not f.over) then 'find_on'
    when (select count(*) from public.hr_gm_log l where l.actor = v_uid and l.verb = c_verb and l.outcome = 'ok' and l.at >= public.hr_utc_day_start(now())) >= c_day then 'day_limit' end);
  if v_err is not null then return public.hr_gm_close(v_uid, c_verb, null, p_slot, null, p_idem, jsonb_build_object('ok', false, 'error', v_err)); end if;
  insert into public.hr_gm_notices (kind, words, starts_at, minutes, in_game) values ('notice', c_words, clock_timestamp(), c_min, true) returning id into v_notice;
  insert into public.hr_gm_finds (gm_user, gm_slot, ends_at, notice_id) values (v_uid, p_slot, clock_timestamp() + make_interval(mins => c_min), v_notice) returning id into v_id;
  perform public.hr_gm_event_say('announcement: ' || (c_words->>'en'));
  return public.hr_gm_close(v_uid, c_verb, null, p_slot, null, p_idem, jsonb_build_object('ok', true, 'round', public.hr_gm_find_row(v_id)));
end $fn$;

create or replace function public.hr_gm_find_end(p_id bigint, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'find_end', null, null, null, p_idem);
  if v_no->>'ok' = 'true' and v_no->'round'->>'id' is distinct from p_id::text then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:find', 0));
  if not exists (select 1 from public.hr_gm_finds f where f.id = p_id and not f.over) then
    return public.hr_gm_close(v_uid, 'find_end', null, null, null, p_idem, jsonb_build_object('ok', false, 'error', 'no_find')); end if;
  perform public.hr_gm_find_close(p_id, 'find the game master is over');
  return public.hr_gm_close(v_uid, 'find_end', null, null, null, p_idem, jsonb_build_object('ok', true, 'round', public.hr_gm_find_row(p_id)));
end $fn$;

-- ── §3 THE FINDING: hr_inspect's one line ────────────────────────────────────
-- Null unless this look is a find, or this account has already found in this round. Never fails its caller.
create or replace function public.hr_gm_find_note(p_viewer uuid, p_user uuid, p_slot int)
returns int language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_id bigint; v_slot int; v_place int;
begin
  select f.id into v_id from public.hr_gm_finds f where not f.over and f.gm_user = p_user and f.gm_slot = p_slot and f.ends_at > clock_timestamp();
  if v_id is null or public.hr_gm_own_account(p_viewer) then return null; end if;
  -- the hero this account is playing: on a screen, in town, nothing to do
  select c.slot into v_slot from public.character_presence c
   where c.user_id = p_viewer and public.hr_gm_find_away(p_viewer, c.slot) is null order by c.viewed_at desc nulls last, c.slot limit 1;
  if v_slot is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:find', 0));
  select w.place into v_place from public.hr_gm_finders w where w.find_id = v_id and w.user_id = p_viewer;
  if v_place is not null then return v_place; end if;
  if not exists (select 1 from public.hr_gm_finds f where f.id = v_id and not f.over) then return null; end if;
  if exists (select 1 from public.hr_gm_finders w join auth.users o on o.id = w.user_id join auth.users m on m.id = p_viewer
              where w.find_id = v_id and lower(regexp_replace(to_jsonb(o)->>'email', '\+[^@]*@', '@')) = lower(regexp_replace(to_jsonb(m)->>'email', '\+[^@]*@', '@'))) then return null; end if;
  select count(*) + 1 into v_place from public.hr_gm_finders w where w.find_id = v_id;
  if v_place > 3 then return null; end if;
  insert into public.hr_gm_finders (find_id, place, user_id, slot) values (v_id, v_place, p_viewer, v_slot);
  insert into public.player_titles (user_id, slot, title_id, paid) values (p_viewer, v_slot, 'keen_eyed', 0) on conflict do nothing;
  perform public.hr_gm_event_say(public.hr_character_name(p_viewer, v_slot) || ' found the Game Master (' || v_place || ' of 3)');
  if v_place = 3 then perform public.hr_gm_find_close(v_id, 'find the game master is over'); end if;
  return v_place;
exception when others then return null;
end $fn$;

create or replace function public.hr_inspect(p_target text, p_slot integer)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_catalog' as $function$
declare v_uid uuid := auth.uid(); v_t uuid; v_slot int; v_look jsonb; v_vit jsonb; v_temper jsonb; v_pieces boolean; v_found int;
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
  if not public.hr_hero_shows_to(v_uid, v_t, v_slot) then
    return jsonb_build_object('ok', false, 'error', case when v_by_id then 'no_character' else 'unavailable' end); end if;
  -- INSPECT-HERO (1305-inspect-hero.sql): the hero as it stands. Each helper's answer is read FIELD BY FIELD below, so a field one of
  -- them gains later is not shown to strangers until a file says so.
  -- GM-FIND (2075-gm-find.sql): RESTATED WHOLE. A Game Master in hiding, opened from the town and not by a typed name: which place this look took.
  if v_by_id then v_found := public.hr_gm_find_note(v_uid, v_t, v_slot); end if;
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
                       where e.user_id = v_t and e.slot = v_slot), '[]'::jsonb))
    || case when v_found is not null then jsonb_build_object('found', v_found) else '{}'::jsonb end;
end $function$;

-- ── §4 GRANTS, THE CLIENT BASELINE AND THE WALL ──────────────────────────────
do $grants$
declare r record; f text;
begin
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    execute format('revoke all on public.hr_gm_finds from %I', r.rolname);
    execute format('revoke all on public.hr_gm_finders from %I', r.rolname);
    execute format('revoke all on sequence public.hr_gm_finds_id_seq from %I', r.rolname);
  end loop;
  foreach f in array array['public.hr_gm_find_away(uuid,integer)', 'public.hr_gm_find_close(bigint,text)', 'public.hr_gm_find_row(bigint)', 'public.hr_gm_find_note(uuid,uuid,integer)',
                           'public.hr_gm_find_state()', 'public.hr_gm_find_start(integer,uuid)', 'public.hr_gm_find_end(bigint,uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public';
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      execute format('revoke execute on function %s from %I', f, r.rolname);
    end loop;
  end loop;
  grant execute on function public.hr_gm_find_state() to authenticated;
  grant execute on function public.hr_gm_find_start(int, uuid) to authenticated;
  grant execute on function public.hr_gm_find_end(bigint, uuid) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_find_state', 'hr_gm_find_start', 'hr_gm_find_end');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_find_state', '', 'authenticated', 'added 2075-gm-find.sql: the rounds of Find the Game Master; refuses anyone but an unlocked GM account; journalled'),
  ('hr_gm_find_start', 'p_slot integer, p_idem uuid', 'authenticated', 'added 2075-gm-find.sql: a round of 30 minutes, told to everyone; refuses anyone but an unlocked GM account with a new code; three a day; a title and no value'),
  ('hr_gm_find_end', 'p_id bigint, p_idem uuid', 'authenticated', 'added 2075-gm-find.sql: ends a round; refuses anyone but an unlocked GM account; journalled');
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_gm_find_state', 'the powers'), ('hr_gm_find_start', 'the powers'), ('hr_gm_find_end', 'the powers')
on conflict (rpc) do update set why = excluded.why;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the grants are exact and the title can't be bought. (b) a stranger starts nothing. (c) a round is on; a player in town who opens that hero is first, once,
-- and holds the title; one who types the name is not.
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000207501'; c_p constant uuid := '000000c9-0000-4000-a000-000000207502'; c_s constant uuid := '000000c9-0000-4000-a000-000000207503';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; f text; v_role text; v jsonb;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach f in array array['hr_gm_finds', 'hr_gm_finders'] loop
      if has_table_privilege(v_role, 'public.' || f, 'select,insert,update,delete,truncate') then raise exception '2075 §5(a): % reaches %', v_role, f; end if;
    end loop;
    foreach f in array array['hr_gm_find_state()', 'hr_gm_find_start(integer,uuid)', 'hr_gm_find_end(bigint,uuid)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2075 §5(a): % and % are wrong', v_role, f; end if;
    end loop;
    if has_function_privilege(v_role, 'public.hr_gm_find_note(uuid,uuid,integer)', 'execute') then raise exception '2075 §5(a): % may write a finder', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2075 §5 probe'), (c_p, '2075 §5 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2075 §5 probe') on conflict do nothing;
    insert into public.player_state (user_id, slot) values (c_gm, 0), (c_p, 0);
    insert into public.character_presence (user_id, slot, seen_at) values (c_gm, 0, now()), (c_p, 0, now()) on conflict (user_id, slot) do update set seen_at = now();
    update public.hr_gm_finds set over = true where not over;
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_s);
    update public.hr_gm_lock set tools_on = true, factors = array[c_s] where id;
    -- (b)
    perform set_config('request.path', '/rpc/hr_gm_find_start', true);
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated')::text, true);
    if public.hr_gm_find_start(0, gen_random_uuid())->>'error' is distinct from 'refused' then raise exception '2075 §5(b): a stranger started a round'; end if;
    if public.hr_title_buy(0, 'keen_eyed', 0, gen_random_uuid())->>'error' is distinct from 'title_kills' then raise exception '2075 §5(a): the title can be bought'; end if;
    if public.hr_titles_view(c_p, 0)->'rows' @> '[{"id":"keen_eyed"}]'::jsonb then raise exception '2075 §5(a): the title is listed for one who does not hold it'; end if;
    -- (c)
    insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_s, clock_timestamp() + interval '10 minutes', 0);
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    v := public.hr_gm_find_start(0, gen_random_uuid());
    if v->>'ok' is distinct from 'true' then raise exception '2075 §5(c): a start was answered %', v; end if;
    perform set_config('request.path', '/rpc/hr_inspect', true);
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated')::text, true);
    if public.hr_gm_find_note(c_p, c_p, 0) is not null then raise exception '2075 §5(c): another hero counted'; end if;
    v := public.hr_inspect(c_gm::text, 0);
    if v->>'found' is distinct from '1' or public.hr_inspect(c_gm::text, 0)->>'found' is distinct from '1' or (select count(*) from public.hr_gm_finders w where w.user_id = c_p) <> 1
       or not public.hr_titles_view(c_p, 0)->'rows' @> '[{"id":"keen_eyed","held":true}]'::jsonb then raise exception '2075 §5(c): a find was answered %', v; end if;
    raise exception using errcode = 'HRM75', message = '2075 §5 complete - rolling back';
  exception when sqlstate 'HRM75' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2075 §5: a probe row stayed'; end if;
end $chk$;
