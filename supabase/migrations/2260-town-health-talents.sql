-- ════════════════════════════════════════════════════════════════════════
-- 2260-town-health-talents.sql — HEALTH IN TOWN IS THE HEALTH A HUNT STARTS WITH.
--
-- STAGED, NOT APPLIED. After 1946-talent-roads.sql. The engine half (src/core/hunt/road-rows.js syncRoads) stands alone either side of it.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- Playtest 2026-12-24: a hero read 716 Health in town and on the Character window, and 931 in the hunt. The hunt adds the hero's Talents
-- (src/core/hunt/road-rows.js); hr_vitals_of, which every other number comes from, did not.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
-- §1 hr_talent_health: the rows of src/data/roads.js that move the hero's OWN maximum Health (tests/talent-roads.mjs TR-HEALTH holds them to
--    the game's). What an ally's Talent gives is the hunt's: it holds only beside that ally.
-- §2 hr_talent_hp_bp: a hero's own share, hundredths of a percent, for the weapon in hand. hr_vitals_of RESTATED (1155's body) with it in
--    max_hp, and `hp_bp` beside it when it is not 0. Every reader (town, Character, Inspect, the party list, a hunt before its first swing)
--    follows; none is restated.
-- §3 a hero in town who learns, switches or resets Talents stands at the new maximum: 2027-02-23-town-hp-whole.sql's trigger function, on
--    hero_talents too. A hero in a hunt is left alone.
--
-- NOT DONE, ON PURPOSE: no backfill (CLAUDE.md §2). A hero standing in town at the apply reads 716 / 931 until its next gear or Talent change
-- or its next hunt's end; its hunt starts at full Health either way (syncRoads).
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- No new client call or grant. hp is display and the engine's starting Health; no gold, item or XP bound reads max_hp.
-- ── CONCURRENCY ─────────────────────────────────────────────────────────────
-- The trigger writes the hero's own player_state row, which every Talent verb already holds; no new lock order.
-- ── COST ────────────────────────────────────────────────────────────────────
-- One more function a hr_vitals_of call: two indexed one-row reads and the weapon in hand; the auto-spend walk only while points wait.
-- ── REVERSIBLE ──────────────────────────────────────────────────────────────
-- Restate hr_vitals_of from 1155-retire-old-flame-regen.sql; drop trigger hr_town_hp_talents, function hr_talent_hp_bp, table hr_talent_health.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $pre$
begin
  if to_regprocedure('public.hr_vitals_of(uuid,integer)') is null or to_regprocedure('public.hr_talent_now(uuid,integer)') is null
     or to_regprocedure('public.hr_talent_hearth_spent(jsonb,integer)') is null or to_regprocedure('public.hr_town_hp_whole()') is null
     or to_regprocedure('public.hr_hunt_weapon_of(uuid,integer)') is null or to_regclass('public.hero_talents') is null then
    raise exception 'town-health-talents §0: 1946-talent-roads.sql and 2027-02-23-town-hp-whole.sql come first'; end if;
  if (select p.prosrc from pg_proc p where p.oid = 'public.hr_vitals_of(uuid,integer)'::regprocedure) not like all (array['%RETIRE-OLD-FLAME-REGEN%', '%1019%']) then
    raise exception 'town-health-talents §0: hr_vitals_of is not 1155''s body: re-derive §2 from the live one'; end if;
end $pre$;

-- ── §1 WHICH TALENTS MOVE HEALTH ─────────────────────────────────────────────
create table if not exists public.hr_talent_health (
  kind text not null check (kind in ('talent', 'vow', 'hearth')),
  id   text not null,                       -- a Talent's, a Vow's or an attribute's id
  road text not null default '',            -- the Road it stands on; empty for an attribute
  pick text check (pick in ('c1', 'c2')),   -- the pick it is one of; null for a Vow or an attribute
  bp   int  not null check (bp between -9000 and 10000 and bp <> 0),
  primary key (kind, id, road),
  check ((kind = 'hearth') = (road = '') and (kind = 'talent') = (pick is not null))
);
alter table public.hr_talent_health enable row level security;
revoke all on public.hr_talent_health from public, anon, authenticated, service_role;
comment on table public.hr_talent_health is '2260-town-health-talents.sql: the Talents that move their hero''s own maximum Health, in hundredths of a percent (src/data/roads.js, effect hp).';
delete from public.hr_talent_health;
insert into public.hr_talent_health (kind, id, road, pick, bp) values
  ('talent', 'thick_oak', 'gatehouse', 'c2', 1000),
  ('talent', 'thick_oak', 'anvil', 'c2', 1000),
  ('talent', 'thick_skull', 'old_scars', 'c2', 1000),
  ('vow', 'light_harness', 'crosswind', null, -1500),
  ('hearth', 'health', '', null, 150);

-- ── §2 A HERO'S OWN SHARE, AND THE VITALS WITH IT ────────────────────────────
create or replace function public.hr_talent_hp_bp(p_user uuid, p_slot integer, p_level integer)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_auto boolean; v_hand text; v_mine jsonb; v_h jsonb; s jsonb;
begin
  -- TOWN-HEALTH-TALENTS (2260): what the hero's own Talents add to its maximum Health with the weapon in hand, in hundredths of a percent, as
  -- the engine adds them (src/core/roads.js effectsOf: a pick from its step on, the Vow at the last, an attribute's Bonus Ranks at 5n / (n + 4)).
  if not coalesce((select c.live from public.hr_talent_config c where c.id), false) then return 0; end if;
  select coalesce(ps.talent_auto, false), t.weapons, t.hearth into v_auto, v_mine, v_h
    from public.player_state ps left join public.hero_talents t on t.user_id = ps.user_id and t.slot = ps.slot
   where ps.user_id = p_user and ps.slot = p_slot;
  if not found or (not v_auto and v_mine is null) then return 0; end if;
  select d.discipline into v_hand from public.hr_talent_disciplines d where d.role_key = public.hr_hunt_weapon_of(p_user, p_slot);
  v_mine := coalesce(v_mine->v_hand, '{}'::jsonb); v_h := coalesce(v_h, '{}'::jsonb);
  -- auto-spend's points for a weapon type first taken in hand are placed when they are read (hr_talent_now); a hero with none waiting skips
  -- the walk, and the point auto-spend leaves for the followed Road's Vow is not one that waits
  if v_auto and (public.hr_talent_road_points(p_level) - coalesce(public.hr_talent_spent(v_mine), 0)
                   > case when p_level >= (select c.vow_level from public.hr_talent_config c where c.id) and v_mine->'steps'->>(v_mine->>'follow') = '11' then 1 else 0 end
                 or public.hr_talent_hearth_points(p_level) > public.hr_talent_hearth_spent(v_h)
                 or coalesce(jsonb_array_length(v_mine->'both'), 0) < public.hr_talent_both_points(p_level)) then
    s := public.hr_talent_now(p_user, p_slot);
    v_mine := coalesce(s->'weapons'->v_hand, '{}'::jsonb); v_h := coalesce(s->'hearth', '{}'::jsonb);
  end if;
  return coalesce((
    select round(sum(case h.kind
        when 'hearth' then h.bp * least(r.n, c.hearth_max) + case when r.n > c.hearth_max then h.bp * 5.0 * (r.n - c.hearth_max) / (r.n - c.hearth_max + 4) else 0 end
        when 'vow' then case when r.n >= c.steps then h.bp else 0 end
        else case when r.n >= case h.pick when 'c1' then 4 else 8 end
                   and (v_mine->'picks'->>(h.road || '.' || h.pick) = h.id or coalesce(v_mine->'both', '[]'::jsonb) ? (h.road || '.' || h.pick)) then h.bp else 0 end end))::int
      from public.hr_talent_health h cross join public.hr_talent_config c
      cross join lateral (select coalesce((case when h.kind = 'hearth' then v_h->>h.id else v_mine->'steps'->>h.road end)::int, 0) as n) r
     where c.id), 0);
end $fn$;
revoke all on function public.hr_talent_hp_bp(uuid, integer, integer) from public, anon, authenticated, service_role;

create or replace function public.hr_vitals_of(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql's shape, planned once per backend). RETIRE-OLD-FLAME-REGEN (1155): regen_pm is the
-- base rate, 1019, for every hero (src/core/vitals.js REGEN_BASE_PM); no skill row is read. TOWN-HEALTH-TALENTS (2260): max_hp carries the
-- hero's own Talents, rounded as src/core/hunt/road-rows.js talentHp rounds; `hp_bp` is their share, absent at 0.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  with lv as (select public.hr_level_of(p_user, p_slot) as level),
       w as (select count(*) filter (where i.armour_weight = 'heavy')::int as heavy,
                    count(*) filter (where i.armour_weight = 'light')::int as light
               from public.player_equipment e join public.hr_items i on i.item_id = e.item_id
              where e.user_id = p_user and e.slot = p_slot),
       b as (select public.hr_talent_hp_bp(p_user, p_slot, lv.level) as bp from lv offset 0)
  select jsonb_build_object('level', lv.level, 'max_hp', ((public.hr_max_hp(lv.level, w.heavy)::bigint * (10000 + b.bp) + 5000) / 10000)::int,
                            'max_mana', public.hr_max_mana(lv.level, w.light), 'regen_pm', 1019)
         || case when b.bp <> 0 then jsonb_build_object('hp_bp', b.bp) else '{}'::jsonb end
    from lv, w, b
  ) as hr_q(v) limit 1);
end
$plc$;

-- ── §3 IN TOWN, TALENTS LEARNED OR RESET LEAVE THE HERO WHOLE ────────────────
drop trigger if exists hr_town_hp_talents on public.hero_talents;
create trigger hr_town_hp_talents
  after insert or delete or update of weapons, hearth on public.hero_talents
  for each row execute function public.hr_town_hp_whole();

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ────────
do $check$
declare
  c_u constant uuid := '000000d7-0000-4000-a000-000000002260';
  v jsonb; v_hand text; v_base int; v_hp int; v_hunt text;
begin
  begin
    if has_function_privilege('authenticated', 'public.hr_talent_hp_bp(uuid,integer,integer)', 'execute')
       or has_table_privilege('authenticated', 'public.hr_talent_health', 'select') then raise exception '§4(a): a client can read the new pieces'; end if;
    update public.hr_talent_config set live = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'town-health-talents §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '§4-harness: hr_create_character refused: %', v; end if;
    delete from public.hero_talents where user_id = c_u;
    update public.player_state set active_kind = 'idle', active_id = null, talent_auto = false, level_xp = public.hr_char_xp_for_level(40) where user_id = c_u and slot = 0;
    v := public.hr_vitals_of(c_u, 0);
    v_base := (v->>'max_hp')::int;
    if v ? 'hp_bp' then raise exception '§4(b): a hero with no Talents has a share: %', v; end if;

    -- (c) Health at ten ranks is 15% more, and the hero in town stands at all of it
    insert into public.hero_talents (user_id, slot, weapons, hearth) values (c_u, 0, '{}'::jsonb, '{"health": 10}'::jsonb);
    v := public.hr_state_of(c_u, 0);
    v_hp := (v_base * 11500 + 5000) / 10000;
    if (v->'state'->>'max_hp')::int <> v_hp or (v->'state'->>'hp')::int <> v_hp or (v->'vitals'->>'hp_bp')::int <> 1500 then
      raise exception '§4(c): ten ranks of Health on %: %, %', v_base, v->'state', v->'vitals'; end if;

    -- (d) a reset takes it back, and the hero is not left above the maximum
    update public.hero_talents set hearth = '{}'::jsonb where user_id = c_u and slot = 0;
    if (select hp from public.player_state where user_id = c_u and slot = 0) <> v_base then raise exception '§4(d): a reset left the old Health'; end if;

    -- (e) in a hunt the trigger writes nothing
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    update public.player_state set level_xp = 0 where user_id = c_u and slot = 0;   -- (a high hero has outgrown the first ground)
    v := public.hr_hunt_enter_for(c_u, 0, v_hunt, '[]'::jsonb, 0, null);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '§4-harness: the enter refused: %', v; end if;
    update public.player_state set hp = 7 where user_id = c_u and slot = 0;
    update public.hero_talents set hearth = '{"health": 10}'::jsonb where user_id = c_u and slot = 0;
    if (select hp from public.player_state where user_id = c_u and slot = 0) <> 7 then raise exception '§4(e): Talents learned in a hunt healed the hero'; end if;
    raise exception using errcode = 'HR226', message = 'rollback';
  exception when sqlstate 'HR226' then null;
  end;
  raise notice '2260-town-health-talents: §4 green';
end $check$;
