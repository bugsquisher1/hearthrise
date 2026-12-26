-- ═════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3020-first-hero-bar.sql — A NEW ACCOUNT'S FIRST HERO STARTS WITH ONE ABILITY (The First Adventure, 2026-12-25).
--
-- STATUS: supabase/migration-notes/3020-first-hero-bar.sql.json (STAGED).
-- The Mill Cellar teaches food, the crowd ability and the interrupt one room at a time, so the first hero's bar is stored with its weapon's
-- `start` ability alone (src/data/cellar-lessons.js WEAPON_LESSONS); the player adds the rest. A bar that holds one ability gets no default food
-- (hr_hunt_place_bar), so nothing on it is there by itself.
--   hr_first_hero_bar()     AFTER INSERT on character_names (one row a hero, written as it is made), slot 0 only, a hero with no stored bar.
--   hr_first_hero_supplies()  AFTER INSERT on account_kits 'recruits': each of the start bar's food and drink rules the first hero's bar has
--     not got is added before its first party hunt (a hero taught food in the Cellar has the food, never the Shop's food or a drink).
--     A healer's Mend starts at half health, under the food: alone at 70% it spent all its mana on itself in a minute and the Cellar's crowd
--     ability was never cast once (played 2026-12-25). With a party to heal it goes to the usual 70%, unless the player has changed it.
-- Internal functions, no client grant; they write only the row's own player_action_sets. No gold, item or XP moves.
-- REVERSIBLE: drop both triggers and both functions. Bars already stored are ordinary bars.
-- ═════════════════════════════════════════════════════════════════════════
create or replace function public.hr_first_hero_bar()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_weapon text; v_slot jsonb;
begin
  if new.slot <> 0 or exists (select 1 from public.player_action_sets a where a.user_id = new.user_id and a.slot = 0)
     or exists (select 1 from public.account_kits k where k.user_id = new.user_id and k.grant_key = 'recruits') then return null; end if;
  select e.item_id into v_weapon from public.player_equipment e where e.user_id = new.user_id and e.slot = 0 and e.equip_slot = 'weapon';
  v_slot := case v_weapon
    when 'practice_club' then '{"id":"s1","action":{"type":"ability","id":"crack_plate"},"conditions":[],"join":"and"}'
    when 'practice_hatchets' then '{"id":"s1","action":{"type":"ability","id":"rend","store":"plain_rupture_rune"},"conditions":[],"join":"and"}'
    when 'practice_bow' then '{"id":"s1","action":{"type":"ability","id":"hunters_mark"},"conditions":[],"join":"and"}'
    when 'practice_wand' then '{"id":"s1","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}'
    when 'practice_staff' then '{"id":"s1","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":50,"subject":"lowest"}],"join":"and"}'
    when 'practice_javelin' then '{"id":"s1","action":{"type":"ability","id":"impale"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'
    when 'practice_scythe' then '{"id":"s1","action":{"type":"ability","id":"reap"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'
    when 'practice_grimoire' then '{"id":"s1","action":{"type":"ability","id":"slow_rot","store":"plain_poison_rune"},"conditions":[],"join":"and"}'
    when 'practice_sword' then '{"id":"s1","action":{"type":"ability","id":"flame_strike","store":"plain_fire_rune"},"conditions":[],"join":"and"}'
  end::jsonb;
  if v_slot is null then return null; end if;
  insert into public.player_action_sets (user_id, slot, preset, name, slots, updated_at)
    values (new.user_id, 0, 0, 'Preset 1', jsonb_build_array(v_slot), now()) on conflict do nothing;
  return null;
end $fn$;

create or replace function public.hr_first_hero_supplies()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if new.grant_key <> 'recruits' then return null; end if;
  /* a bar the player saved is padded to its twenty places with nulls: the rules it holds are what is kept and counted */
  update public.player_action_sets a set updated_at = now(), slots = (
      select coalesce(jsonb_agg(case when m.s->'action'->>'id' = 'greater_mend' and jsonb_array_length(m.s->'conditions') = 1 and m.s->'conditions'->0->>'metric' = 'ally_hp_pct'
          and m.s->'conditions'->0->'value' = '50'::jsonb then jsonb_set(m.s, '{conditions,0,value}', '70') else m.s end order by m.n), '[]'::jsonb)
        from jsonb_array_elements(jsonb_path_query_array(a.slots, '$[*] ? (@ != null)')) with ordinality m(s, n)) || coalesce((
      select jsonb_agg(r.v order by r.n) from jsonb_array_elements('[
    {"id":"s_food","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"},
    {"id":"s_food_store","action":{"type":"consume","id":"salted_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"},
    {"id":"s_drink","action":{"type":"consume","id":"thin_turnip_juice"},"conditions":[{"metric":"self_mana_pct","op":"lt","value":30}],"join":"and"}]'::jsonb) with ordinality r(v, n)
       where not exists (select 1 from jsonb_array_elements(a.slots) x(s) where jsonb_typeof(x.s) = 'object' and x.s->'action'->>'id' = r.v->'action'->>'id')), '[]'::jsonb)
   where a.user_id = new.user_id and a.slot = 0 and a.preset = 0 and jsonb_array_length(jsonb_path_query_array(a.slots, '$[*] ? (@ != null)')) <= 12;
  return null;
end $fn$;

revoke all on function public.hr_first_hero_bar() from public, anon, authenticated, service_role;
revoke all on function public.hr_first_hero_supplies() from public, anon, authenticated, service_role;

do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.character_names'::regclass and tgname = 'hr_first_hero_bar') then
    create trigger hr_first_hero_bar after insert on public.character_names for each row execute function public.hr_first_hero_bar(); end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.account_kits'::regclass and tgname = 'hr_first_hero_supplies') then
    create trigger hr_first_hero_supplies after insert on public.account_kits for each row execute function public.hr_first_hero_supplies(); end if;
end $mig$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
do $$
declare
  v_u uuid; v jsonb; v_set text; v_n int := 0;
begin
  begin
    for v_set in select distinct set_id from public.hr_start_kit_lines where kit = 'practice' loop
      v_n := v_n + 1; v_u := gen_random_uuid();
      insert into auth.users (id) values (v_u);
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '3020 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character__as(0, v_set);
      if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: the % hero answered %', v_set, v; end if;
      insert into public.character_names (user_id, slot, name, canonical, updated_at) values (v_u, 0, 'Probe' || v_n, 'probe3020' || v_n, now());
      select a.slots into v from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0;
      if jsonb_array_length(coalesce(v, '[]'::jsonb)) <> 1 then raise exception 'VERIFY: the % hero starts with %', v_set, v; end if;
      if coalesce((public.hr_hunt_bar_check(v)->>'ok')::boolean, false) is not true then
        raise exception 'VERIFY: the % hero''s first bar is not one the server takes: %', v_set, public.hr_hunt_bar_check(v); end if;
      if v_n % 2 = 0 then update public.player_action_sets a set slots = a.slots || '[{"id":"mine","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"},null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null]'::jsonb
        where a.user_id = v_u and a.slot = 0 and a.preset = 0; end if;   -- the hero who added its own food in the Cellar, saved as the client saves it
      insert into public.account_kits (user_id, grant_key, slot, set_id) values (v_u, 'recruits', 1, null);
      select a.slots into v from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0;
      if v_set = 'healer' and coalesce((select s->'conditions'->0->>'value' from jsonb_array_elements(v) s where s->'action'->>'id' = 'greater_mend'), '') <> '70' then
        raise exception 'VERIFY: a healer with a party still waits for half health: %', v; end if;
      if jsonb_array_length(v) <> 4 or coalesce((public.hr_hunt_bar_check(v)->>'ok')::boolean, false) is not true then
        raise exception 'VERIFY: the recruits left the % hero without food: %', v_set, v; end if;
    end loop;
    if v_n < 9 then raise exception 'VERIFY: only % starting sets', v_n; end if;
    raise exception using errcode = 'HR302', message = '3020 complete - rolling back';
  exception when sqlstate 'HR302' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_first_hero_bar()', 'execute') or has_function_privilege(g.r, 'public.hr_first_hero_supplies()', 'execute')) then
    raise exception 'VERIFY: a client role may run them'; end if;
end $$;
