-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1387-wanderers-in-town.sql — THE WANDERERS STAND IN TOWN, AND A PRESS ON ONE IS ANSWERED AND COUNTED
--   (lane/wanderers, 2026-12-20; Tyler 2026-12-20: "will we learn anything from the wanderer parties?").
--
-- STATUS: supabase/migration-notes/1387-wanderers-in-town.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1386-wanderers.sql (the table and hr_wanderers_now). It patches EIGHT live bodies by their lines (each patch refuses
--   unless its anchor stands exactly once, and is skipped once this file's mark is in the body). One transaction; ends with its §4.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_wanderers         + uid (a uuid from md5 of the id, what a client sees as the player's id), role (melee_dps, ranger, healer or
--                      mage) and colors (the town's four dye indexes)
-- THE TOWN             hr_town_view adds the wanderers working in town (gathering, crafting, at the hearth, or about the square) to its
--                      walkers: one body each, on a free stand of its work's station (a stand no real body holds; the lowest first, as a real body takes one),
--                      drawn like any hero (name, Level, role, colors, no outfit, no title). A delta answer names as gone the ones that
--                      were in town at its cursor and are not now. Hunters are not in town, as with players.
-- A PRESS ON ONE       every client verb that names another player answers a wanderer the way a real player who can't be reached is
--                      answered, and writes one row to hr_wanderer_touches (who pressed, on whom, which verb):
--                        hr_inspect                  the hero: name, Level, role, look, plausible stats and skills for the Level, and a
--                                                    plain kit of its tier (no Rare, no temper)
--                        hr_whisper_send             'unavailable' (Player unavailable)
--                        hr_friend_request           'unavailable'
--                        hr_hunt_party_invite_player 'unavailable'
--                        hr_hunt_leave_invite        'unavailable'
--                        hr_block_set                ok: the wanderer leaves this account's town, strip and list (hr_wanderer_blocks)
--                        hr_report_player            ok (nothing filed for a moderator: there is no one to act on)
-- WHAT WE LEARN        select verb, count(*), count(distinct user_id) from public.hr_wanderer_touches group by 1: how many players
--                      reached for another player at all. The menu opening itself is the client's and is not seen.
--
-- ── SECURITY ─────────────────────────────────────────────────────────────────
-- No new client verb, argument or grant. A wanderer has no account, so nothing can be sent, given, traded or ranked to one: every
-- verb that would move anything refuses. The touches table holds a player's own presses only, server-side (RLS on, no grant).
-- COST: the town read adds twenty rows of the generator and one read of the instance's held stands; the other verbs one pk lookup.
-- REVERSIBLE: hr_flags.wanderers off: hr_wanderers_now answers nobody, so no wanderer stands in town, and a press on an old id finds
--   none (the verbs then answer as before). To remove: restate the eight bodies from their files and drop the new objects.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_wanderers_now(timestamp with time zone)') is null then
    raise exception 'PRECONDITION: apply 1386-wanderers.sql first'; end if;
  if to_regclass('public.hr_town_stands') is null or to_regclass('public.town_bodies') is null then
    raise exception 'PRECONDITION: the town stands chain first'; end if;
end $mig$;

-- ── §1 WHO THEY ARE TO A CLIENT ──────────────────────────────────────────────
alter table public.hr_wanderers add column if not exists uid uuid generated always as (md5('hearthrise:wanderer:' || id)::uuid) stored;
alter table public.hr_wanderers add column if not exists role text not null default 'melee_dps' check (role in ('melee_dps', 'ranger', 'healer', 'mage'));
alter table public.hr_wanderers add column if not exists colors jsonb not null default '{"head": 13, "body": 5, "legs": 3, "feet": 0}'::jsonb;
create unique index if not exists hr_wanderers_uid on public.hr_wanderers (uid);

update public.hr_wanderers w set role = v.role, colors = v.colors::jsonb
  from (values
    ( 1, 'ranger',    '{"head": 6, "body": 6, "legs": 3, "feet": 0}'),
    ( 2, 'melee_dps', '{"head": 13, "body": 9, "legs": 9, "feet": 0}'),
    ( 3, 'healer',    '{"head": 2, "body": 11, "legs": 3, "feet": 3}'),
    ( 4, 'melee_dps', '{"head": 13, "body": 5, "legs": 3, "feet": 0}'),
    ( 5, 'mage',      '{"head": 8, "body": 12, "legs": 12, "feet": 8}'),
    ( 6, 'ranger',    '{"head": 4, "body": 7, "legs": 7, "feet": 0}'),
    ( 7, 'healer',    '{"head": 13, "body": 5, "legs": 3, "feet": 0}'),
    ( 8, 'melee_dps', '{"head": 1, "body": 14, "legs": 3, "feet": 1}'),
    ( 9, 'mage',      '{"head": 10, "body": 10, "legs": 2, "feet": 2}'),
    (10, 'ranger',    '{"head": 13, "body": 4, "legs": 4, "feet": 0}'),
    (11, 'healer',    '{"head": 15, "body": 15, "legs": 3, "feet": 3}'),
    (12, 'melee_dps', '{"head": 6, "body": 1, "legs": 1, "feet": 6}'),
    (13, 'melee_dps', '{"head": 0, "body": 8, "legs": 8, "feet": 0}'),
    (14, 'mage',      '{"head": 9, "body": 2, "legs": 3, "feet": 9}'),
    (15, 'ranger',    '{"head": 13, "body": 6, "legs": 5, "feet": 0}'),
    (16, 'healer',    '{"head": 3, "body": 13, "legs": 13, "feet": 3}'),
    (17, 'melee_dps', '{"head": 7, "body": 7, "legs": 3, "feet": 0}'),
    (18, 'melee_dps', '{"head": 12, "body": 5, "legs": 5, "feet": 12}'),
    (19, 'mage',      '{"head": 11, "body": 11, "legs": 0, "feet": 0}'),
    (20, 'ranger',    '{"head": 5, "body": 3, "legs": 3, "feet": 5}')
  ) v(id, role, colors)
 where w.id = v.id;

-- a client's id or a typed name -> the wanderer, or null. A real hero's name always wins: the verbs ask here only when theirs found none.
create or replace function public.hr_wanderer_of(p_target text)
returns smallint language sql stable security definer set search_path = public, pg_catalog as $fn$
  select w.id from public.hr_wanderers w
   where public.hr_flag_on('wanderers')
     and (w.uid::text = lower(btrim(coalesce(p_target, ''))) or lower(w.name) = lower(btrim(regexp_replace(coalesce(p_target, ''), '\s+', ' ', 'g'))))
   limit 1
$fn$;

-- ── §2 WHAT A PRESS LEAVES ───────────────────────────────────────────────────
create table if not exists public.hr_wanderer_touches (
  n           bigserial primary key,
  at          timestamptz not null default now(),
  user_id     uuid not null,
  wanderer_id smallint not null references public.hr_wanderers (id),
  verb        text not null check (verb in ('inspect', 'whisper', 'friend', 'invite', 'block', 'unblock', 'report'))
);
create index if not exists hr_wanderer_touches_at on public.hr_wanderer_touches (at);
alter table public.hr_wanderer_touches enable row level security;
revoke all on public.hr_wanderer_touches from public, anon, authenticated, service_role;
comment on table public.hr_wanderer_touches is
  '1387-wanderers-in-town.sql: each press a player made on a made-up player (inspect, whisper, friend, invite, block, report). What we learn from the wanderers: select verb, count(*), count(distinct user_id) from public.hr_wanderer_touches group by 1.';

create table if not exists public.hr_wanderer_blocks (
  user_id     uuid not null,
  wanderer_id smallint not null references public.hr_wanderers (id),
  at          timestamptz not null default now(),
  primary key (user_id, wanderer_id)
);
alter table public.hr_wanderer_blocks enable row level security;
revoke all on public.hr_wanderer_blocks from public, anon, authenticated, service_role;

-- the hero as Inspect shows it: its tier's plain kit, stats and skills for its Level and role
create or replace function public.hr_wanderer_sheet(p_id smallint)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql)
  w record; v_lv int; v_t int; v_set text; v_wpn text; v_type text; v_gear jsonb; v_hp int; v_mana int; v_sk jsonb; j numeric;
begin
  select x.*, (select n.level from public.hr_wanderers_now(now()) n where n.id = x.id) as on_level into w from public.hr_wanderers x where x.id = p_id;
  if not found then return null; end if;
  v_lv := coalesce(w.on_level, least(w.level_cap, w.level0 + floor(greatest(0, ((now() at time zone 'America/Chicago')::date - date '2026-12-20')) * w.per_day)::int));
  v_t := case when v_lv >= 50 then 4 when v_lv >= 30 then 3 when v_lv >= 10 then 2 else 1 end;
  j := public.hr_wanderer_roll('sheet', p_id, 0);
  if w.role = 'melee_dps' then
    v_set := (array['bronze', 'iron', 'steel', 'mithril'])[v_t]; v_wpn := v_set || '_sword'; v_type := 'sword';
    v_gear := jsonb_build_array(jsonb_build_object('slot', 'helmet', 'item', v_set || '_helm'), jsonb_build_object('slot', 'body', 'item', v_set || '_platebody'),
                                jsonb_build_object('slot', 'pants', 'item', v_set || '_platelegs'), jsonb_build_object('slot', 'boots', 'item', v_set || '_boots'));
    v_hp := 140 + round(v_lv * (13.5 + j)); v_mana := 90 + 10 * v_lv;
    v_sk := jsonb_build_object('melee', v_lv + 1, 'ranged', 1, 'magic', greatest(1, round(v_lv * 0.3 * j)), 'defense', greatest(1, round(v_lv * 0.6)));
  elsif w.role = 'ranger' then
    v_set := (array['leather', 'studded', 'boarhide', 'snakeskin'])[v_t]; v_wpn := (array['practice_bow', 'longbow', 'willow_longbow', 'maple_bow'])[v_t]; v_type := 'bow';
    v_gear := jsonb_build_array(jsonb_build_object('slot', 'helmet', 'item', v_set || '_helmet'), jsonb_build_object('slot', 'body', 'item', v_set || '_body'),
                                jsonb_build_object('slot', 'pants', 'item', v_set || '_pants'), jsonb_build_object('slot', 'boots', 'item', v_set || '_boots'));
    v_hp := 140 + round(v_lv * (10 + j)); v_mana := 90 + 10 * v_lv;
    v_sk := jsonb_build_object('melee', 1, 'ranged', v_lv, 'magic', greatest(1, round(v_lv * 0.45)), 'defense', greatest(1, round(v_lv * (0.4 + 0.1 * j))));
  else
    v_set := (array['apprentice', 'adept', 'scholar', 'warlock'])[v_t];
    v_wpn := case when w.role = 'healer' then (array['apprentice_staff', 'oak_staff', 'willow_staff', 'maple_staff'])[v_t]
                  else (array['apprentice_wand', 'oak_wand', 'willow_wand', 'maple_wand'])[v_t] end;
    v_type := case when w.role = 'healer' then 'staff' else 'wand' end;
    v_gear := jsonb_build_array(jsonb_build_object('slot', 'helmet', 'item', v_set || '_helmet'), jsonb_build_object('slot', 'body', 'item', v_set || '_body'),
                                jsonb_build_object('slot', 'pants', 'item', v_set || '_pants'), jsonb_build_object('slot', 'boots', 'item', v_set || '_boots'));
    v_hp := 140 + round(v_lv * (9.5 + j)); v_mana := 90 + round(v_lv * (13 + j));
    v_sk := jsonb_build_object('melee', 1, 'ranged', 1, 'magic', greatest(1, round(v_lv * case when w.role = 'healer' then 1.4 else 0.9 end)), 'defense', greatest(1, round(v_lv * 0.45)));
  end if;
  v_gear := v_gear || jsonb_build_array(jsonb_build_object('slot', 'weapon', 'item', v_wpn));
  -- only pieces the catalogue holds, in the slots' order
  v_gear := (select coalesce(jsonb_agg(g.v order by coalesce(s.ord, 99), g.v->>'slot'), '[]'::jsonb)
               from jsonb_array_elements(v_gear) g(v) left join public.hr_equip_slots s on s.equip_slot = g.v->>'slot'
              where exists (select 1 from public.hr_items i where i.item_id = g.v->>'item'));
  return jsonb_build_object('ok', true, 'id', w.uid, 'name', w.name, 'slot', 0, 'title', null, 'level', v_lv, 'weapon', v_type, 'role', w.role,
    'look', jsonb_build_object('outfit', null, 'role', w.role, 'colors', w.colors, 'glow', null),
    'stats', jsonb_build_object('max_hp', v_hp, 'max_mana', v_mana), 'skills', v_sk, 'gear', v_gear);
end $fn$;

-- one press on a wanderer: counted, then answered as a player who cannot be reached is (a block and a report are taken)
create or replace function public.hr_wanderer_reply(p_user uuid, p_id smallint, p_verb text, p_on boolean default true)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_verb text := case when p_verb = 'block' and not coalesce(p_on, true) then 'unblock' else p_verb end; w record;
begin
  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql)
  select * into w from public.hr_wanderers where id = p_id;
  if not found or p_user is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  insert into public.hr_wanderer_touches (user_id, wanderer_id, verb) values (p_user, p_id, v_verb);
  if v_verb = 'inspect' then return public.hr_wanderer_sheet(p_id); end if;
  if v_verb = 'block' then
    insert into public.hr_wanderer_blocks (user_id, wanderer_id) values (p_user, p_id) on conflict do nothing;
    return jsonb_build_object('ok', true, 'blocked', true, 'person', jsonb_build_object('id', w.uid, 'name', w.name, 'slot', 0));
  end if;
  if v_verb = 'unblock' then
    delete from public.hr_wanderer_blocks where user_id = p_user and wanderer_id = p_id;
    return jsonb_build_object('ok', true, 'blocked', false, 'person', jsonb_build_object('id', w.uid, 'name', w.name, 'slot', 0));
  end if;
  if v_verb = 'report' then return jsonb_build_object('ok', true); end if;
  return jsonb_build_object('ok', false, 'error', 'unavailable');
end $fn$;

-- the wanderers in one town instance at p_at, each on a free stand of its work's station, as walkers (the town read's shape)
create or replace function public.hr_town_wanderers(p_map text, p_inst int, p_viewer uuid, p_at timestamptz)
returns table (uid uuid, x int, y int, walker jsonb)
language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql). A station a job: a gatherer at the farm, mine, shore or wood; a crafter at a forge,
  -- bench, kitchen or the rune block; the hearth; or about the square. Each takes the lowest free stands of its station, after the real bodies, by id.
  with w as (
    select n.id, n.name, n.level, n.kind, x.uid, x.role, x.colors,
           case n.kind
             when 'gathering' then (array['farm', 'mine', 'shore', 'westwood'])[1 + floor(public.hr_wanderer_roll('st', n.id, floor(extract(epoch from p_at) / 1800)::bigint) * 4)::int]
             when 'crafting'  then (array['smithy_forges', 'smithy_benches', 'tavern_kitchen', 'rune_block'])[1 + floor(public.hr_wanderer_roll('st', n.id, floor(extract(epoch from p_at) / 1800)::bigint) * 4)::int]
             when 'hearth'    then 'hearth'
             else case when public.hr_wanderer_roll('st', n.id, floor(extract(epoch from p_at) / 1800)::bigint) < 0.7 then 'hearth_square' else 'square_benches' end
           end as station_id
      from public.hr_wanderers_now(p_at) n join public.hr_wanderers x on x.id = n.id
     where n.kind in ('gathering', 'crafting', 'hearth', 'town')
       and exists (select 1 from public.hr_town_maps m where m.map_id = p_map and m.main)
       and not exists (select 1 from public.hr_wanderer_blocks b where b.user_id = p_viewer and b.wanderer_id = n.id)),
  wn as (select w.*, row_number() over (partition by w.station_id order by w.id) as k from w),
  free as (
    select s.station_id, s.stand_no, s.x, s.y, s.dir, st.role as st_role, row_number() over (partition by s.station_id order by s.stand_no) as k
      from public.hr_town_stands s join public.hr_town_stations st on st.map_id = s.map_id and st.station_id = s.station_id
     where s.map_id = p_map and not s.overflow
       and not exists (select 1 from public.town_bodies b where b.map_id = p_map and b.inst = p_inst and b.station_id = s.station_id and b.stand_no = s.stand_no))
  select wn.uid, f.x::int, f.y::int,
         jsonb_build_object('id', wn.uid, 'slot', 0, 'name', wn.name, 'level', wn.level, 'role', wn.role, 'title', null, 'outfit', null,
                            'colors', wn.colors, 'glow', null, 'x', f.x, 'y', f.y, 'gx', f.x, 'gy', f.y, 'dir', f.dir,
                            'age_ms', ((extract(epoch from p_at)::bigint % 1800) * 1000)::int, 'station', wn.station_id, 'work', f.st_role = 'work')
    from wn join free f on f.station_id = wn.station_id and f.k = wn.k
$fn$;

revoke all on function public.hr_wanderer_of(text) from public, anon, authenticated, service_role;
revoke all on function public.hr_wanderer_sheet(smallint) from public, anon, authenticated, service_role;
revoke all on function public.hr_wanderer_reply(uuid, smallint, text, boolean) from public, anon, authenticated, service_role;
revoke all on function public.hr_town_wanderers(text, integer, uuid, timestamptz) from public, anon, authenticated, service_role;

-- ── §3 THE EIGHT BODIES, PATCHED BY THEIR LINES ──────────────────────────────
create or replace function pg_temp.wanderer_patch(p_sig text, p_pairs text[])
returns void language plpgsql as $fn$
declare v_def text; i int;
begin
  v_def := replace(pg_get_functiondef(p_sig::regprocedure), chr(13), '');
  if strpos(v_def, 'WANDERERS-IN-TOWN') > 0 then return; end if;
  for i in 1 .. array_length(p_pairs, 1) / 2 loop
    if (length(v_def) - length(replace(v_def, p_pairs[2 * i - 1], ''))) <> length(p_pairs[2 * i - 1]) then
      raise exception 'PIN: % no longer holds this line exactly once; re-derive: %', p_sig, p_pairs[2 * i - 1]; end if;
    v_def := replace(v_def, p_pairs[2 * i - 1], p_pairs[2 * i]);
  end loop;
  execute v_def;
end $fn$;

-- the town: the wanderers at work join the walkers; a delta names those who left
select pg_temp.wanderer_patch('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', array[
  $o$  v_pick jsonb; v_n int; v_walkers jsonb; v_gone jsonb;$o$,
  $n$  v_pick jsonb; v_n int; v_walkers jsonb; v_gone jsonb; v_wwalk jsonb;$n$,
  $o$  return jsonb_build_object('ok', true, 'map', p_map, 'inst', v_inst,$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): the made-up players at work in town, in the window, beside the real bodies;
  -- a delta drops the ones that were in town at its cursor and are not in this answer
  if v_inst is not null then
    select coalesce(jsonb_agg(w.walker order by w.uid), '[]'::jsonb) into v_wwalk
      from public.hr_town_wanderers(p_map, v_inst, v_uid, v_now) w
     where w.x between v_cx - v_hw and v_cx + v_hw and w.y between v_cy - v_hh and v_cy + v_hh;
    v_walkers := coalesce(v_walkers, '[]'::jsonb) || v_wwalk;
    if v_since is not null then
      v_gone := coalesce(v_gone, '[]'::jsonb) || coalesce((select jsonb_agg(jsonb_build_object('id', o.uid, 'slot', 0) order by o.uid)
                  from public.hr_town_wanderers(p_map, v_inst, v_uid, v_since) o
                 where not exists (select 1 from jsonb_array_elements(v_wwalk) n where n->>'id' = o.uid::text)), '[]'::jsonb);
    end if;
  end if;
  return jsonb_build_object('ok', true, 'map', p_map, 'inst', v_inst,$n$]);

-- Inspect, Block, Add friend: the target resolved to no real player, then a wanderer is asked for
select pg_temp.wanderer_patch('public.hr_inspect(text,integer)', array[
  $o$  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): a made-up player is shown as one
  if v_t is null and public.hr_wanderer_of(p_target) is not null then return public.hr_wanderer_reply(v_uid, public.hr_wanderer_of(p_target), 'inspect'); end if;
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$n$]);
select pg_temp.wanderer_patch('public.hr_block_set(text,boolean)', array[
  $o$  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): a made-up player is blocked from this account's view
  if v_t is null and public.hr_wanderer_of(p_target) is not null then return public.hr_wanderer_reply(v_uid, public.hr_wanderer_of(p_target), 'block', p_on); end if;
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$n$]);
select pg_temp.wanderer_patch('public.hr_friend_request(text)', array[
  $o$  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): a made-up player cannot be reached
  if v_t is null and public.hr_wanderer_of(p_target) is not null then return public.hr_wanderer_reply(v_uid, public.hr_wanderer_of(p_target), 'friend'); end if;
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$n$]);
select pg_temp.wanderer_patch('public.hr_whisper_send(integer,text,text,uuid)', array[
  $o$  if v_to is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): a made-up player cannot be reached
  if v_to is null and public.hr_wanderer_of(p_target) is not null then return public.hr_wanderer_reply(v_uid, public.hr_wanderer_of(p_target), 'whisper'); end if;
  if v_to is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;$n$]);
-- the invites take an account id: a wanderer's id is no account, so it is asked for before the replay and the checks
select pg_temp.wanderer_patch('public.hr_hunt_party_invite_player(integer,uuid,integer,uuid)', array[
  $o$  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): a made-up player cannot be reached
  if public.hr_wanderer_of(p_target::text) is not null then return public.hr_wanderer_reply(v_uid, public.hr_wanderer_of(p_target::text), 'invite'); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);$n$]);
select pg_temp.wanderer_patch('public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', array[
  $o$  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): a made-up player cannot be reached
  if p_target is not null and public.hr_wanderer_of(p_target::text) is not null then return public.hr_wanderer_reply(v_uid, public.hr_wanderer_of(p_target::text), 'invite'); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);$n$]);
select pg_temp.wanderer_patch('public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)', array[
  $o$  perform pg_advisory_xact_lock(hashtextextended('hr:report:' || v_uid::text, 0));$o$,
  $n$  -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): a report on a made-up player is taken and counted, and files nothing
  if public.hr_wanderer_of(p_target::text) is not null then return public.hr_wanderer_reply(v_uid, public.hr_wanderer_of(p_target::text), 'report'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:report:' || v_uid::text, 0));$n$]);

-- the strip leaves off a wanderer this account blocked
select pg_temp.wanderer_patch('public.hr_ground_presence(integer,text)', array[
  $o$     where w.kind = 'hunting' and w.hunt_id = p_hunt)$o$,
  $n$     where w.kind = 'hunting' and w.hunt_id = p_hunt
       -- WANDERERS-IN-TOWN (1387-wanderers-in-town.sql): not one this account blocked
       and not exists (select 1 from public.hr_wanderer_blocks b where b.user_id = v_uid and b.wanderer_id = w.id))$n$]);

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) no client role reaches the two tables or the four helpers; every wanderer has a uid, a role and colors the town reads
-- (b) INSPECT: a wanderer's id and its name open its hero (its name, Level, role, a kit the catalogue holds), and leave one touch
-- (c) THE REST: whisper, friend and invite answer unavailable, a report ok, each counted; a block takes it off this account's strip
--     and town, an unblock puts it back; a real player's id still answers as before (no_player for an unknown one)
-- (d) THE TOWN: the wanderers at work stand on free stands of their station's map, never on a stand a real body holds, no two on one
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000a2e51387';
  v_sig text; v jsonb; w record; v_n int;
begin
  -- (a)
  foreach v_sig in array array['public.hr_wanderer_of(text)', 'public.hr_wanderer_sheet(smallint)', 'public.hr_wanderer_reply(uuid,smallint,text,boolean)',
                               'public.hr_town_wanderers(text,integer,uuid,timestamp with time zone)'] loop
    if has_function_privilege('anon', v_sig::regprocedure, 'execute') or has_function_privilege('authenticated', v_sig::regprocedure, 'execute') then
      raise exception 'wanderers-in-town §4(a): a client role runs %', v_sig; end if;
  end loop;
  if has_table_privilege('authenticated', 'public.hr_wanderer_touches', 'select') or has_table_privilege('authenticated', 'public.hr_wanderer_blocks', 'select') then
    raise exception 'wanderers-in-town §4(a): a client role reads the touches or the blocks'; end if;
  if exists (select 1 from public.hr_wanderers where uid is null or jsonb_typeof(colors) <> 'object'
             or not (colors ?& array['head', 'body', 'legs', 'feet'])
             or exists (select 1 from jsonb_each(colors) c where jsonb_typeof(c.value) <> 'number' or (c.value)::int not between 0 and 15)) then
    raise exception 'wanderers-in-town §4(a): a wanderer has no uid or bad colors'; end if;
  begin
    update public.hr_flags set enabled = true where key = 'wanderers';
    update public.hr_wanderers set keen = 1;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'wanderers-in-town §4') on conflict (user_id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Wander') on conflict (id) do update set display_name = excluded.display_name;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'wanderers-in-town §4: hr_create_character refused: %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    select * into w from public.hr_wanderers where id = 13;
    -- (b)
    v := public.hr_inspect(w.uid::text, 0);
    if coalesce(v->>'ok', '') <> 'true' or v->>'name' <> w.name or v->>'role' <> w.role or (v->>'level')::int < w.level0
       or jsonb_array_length(v->'gear') < 5 or (v->'stats'->>'max_hp')::int < 140 then
      raise exception 'wanderers-in-town §4(b): Inspect on % read %', w.name, v; end if;
    if public.hr_inspect(lower(w.name), null)->>'name' <> w.name then raise exception 'wanderers-in-town §4(b): Inspect by name missed %', w.name; end if;
    if (select count(*) from public.hr_wanderer_touches where user_id = c_u and verb = 'inspect') <> 2 then
      raise exception 'wanderers-in-town §4(b): two looks left % touches', (select count(*) from public.hr_wanderer_touches where user_id = c_u); end if;
    -- (c)
    if public.hr_whisper_send(0, w.uid::text, 'hello', gen_random_uuid())->>'error' is distinct from 'unavailable' then
      raise exception 'wanderers-in-town §4(c): a whisper was not unavailable: %', public.hr_whisper_send(0, w.uid::text, 'hello', gen_random_uuid()); end if;
    if public.hr_friend_request(w.uid::text)->>'error' is distinct from 'unavailable' then raise exception 'wanderers-in-town §4(c): a friend request was not unavailable'; end if;
    if public.hr_hunt_party_invite_player(0, w.uid, null, gen_random_uuid())->>'error' is distinct from 'unavailable' then
      raise exception 'wanderers-in-town §4(c): an invite was not unavailable'; end if;
    v := public.hr_report_player(0, w.uid, 0, 'spam', null, null, null, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or exists (select 1 from public.hr_player_reports r where r.reporter = c_u) then
      raise exception 'wanderers-in-town §4(c): a report read % or filed a row', v; end if;
    if public.hr_friend_request('000000c0-0000-4000-a000-00000000dead')->>'error' is distinct from 'no_player' then
      raise exception 'wanderers-in-town §4(c): an unknown id no longer answers no_player'; end if;
    v := public.hr_block_set(w.uid::text, true);
    if coalesce(v->>'ok', '') <> 'true' or v->'person'->>'name' <> w.name or not exists (select 1 from public.hr_wanderer_blocks where user_id = c_u and wanderer_id = w.id) then
      raise exception 'wanderers-in-town §4(c): the block read %', v; end if;
    if exists (select 1 from public.hr_town_wanderers('town_common', 1, c_u, now()) t where t.uid = w.uid) then
      raise exception 'wanderers-in-town §4(c): a blocked wanderer still stands in this account''s town'; end if;
    perform public.hr_block_set(w.uid::text, false);
    if exists (select 1 from public.hr_wanderer_blocks where user_id = c_u) then raise exception 'wanderers-in-town §4(c): the unblock kept the block'; end if;
    if (select count(distinct verb) from public.hr_wanderer_touches where user_id = c_u) <> 7 then
      raise exception 'wanderers-in-town §4(c): the presses were not all counted: %', (select jsonb_agg(verb) from public.hr_wanderer_touches where user_id = c_u); end if;
    -- (d) on the main map, at an hour with people in town
    for w in select * from public.hr_town_wanderers((select m.map_id from public.hr_town_maps m where m.main limit 1), 1, c_u, timestamptz '2026-12-22 02:10Z') loop
      if not exists (select 1 from public.hr_town_stands s where s.x = w.x and s.y = w.y and not s.overflow and s.station_id = w.walker->>'station') then
        raise exception 'wanderers-in-town §4(d): a wanderer stands off its station: %', w.walker; end if;
    end loop;
    select count(*) - count(distinct (x, y)) into v_n from public.hr_town_wanderers((select m.map_id from public.hr_town_maps m where m.main limit 1), 1, c_u, timestamptz '2026-12-22 02:10Z');
    if v_n <> 0 then raise exception 'wanderers-in-town §4(d): % wanderers share a stand', v_n; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    raise exception using errcode = 'HR9A9', message = '1387-wanderers-in-town §4 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.hr_wanderer_touches where user_id = c_u) then raise exception 'wanderers-in-town §4: the probe leaked a touch'; end if;
  raise notice 'wanderers-in-town: the wanderers stand in town, and a press on one is answered as a player who cannot be reached and counted';
end $chk$;
