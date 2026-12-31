-- ═════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3603-first-return.sql — A NEW PLAYER'S FIRST LONG HUNT AND THE RETURN FROM IT (first-hour reviews, 2026-12-29).
--
-- STATUS: supabase/migration-notes/3603-first-return.sql.json (STAGED).
-- ORDER: the sequence in this file's name. It reads 3020's first bar and 1946's Talents and writes neither's functions.
--
-- 1. THE FIRST HERO GETS READY BY ITSELF. The three recruits spend their Talent Points and fill their Action Bar by themselves; the player's own hero
--    waits for the First Steps to teach both. A player who hunted on instead came back at Level 18 with one ability and 17 unspent points.
--      hr_first_hero_ready()     BEFORE INSERT on hunt_sessions, slot 0, any hunt after its first Sewer trip has ended; and AFTER UPDATE OF level_xp on
--        player_state, once, as slot 0 reaches Level 9 (about an hour in: a first Sewer hunt left on overnight never
--        opens a second hunt, and came home at Level 16 with one ability). Both call hr_first_hero_make_ready(user, preset):
--        Talents   Auto-Allocate was never answered and nothing is learned: it goes on, as a recruit's is, and the waiting points are placed.
--        the bar   the one the hunt will use is still 3020's, word for word (its one ability, with or without its food): the row goes, so the hero fights with
--                  its weapon's own bar, as a recruit does. A bar with any rule of the player's own, even one ability alone, or with a changed fight setting (the same row holds
--                  them), is never touched, nor is any
--                  bar of a hero whose Auto-Allocate the player turned off.
--      A HERO THAT DID WHAT THE FIRST STEPS ASKED IS HELPED TOO (reviewed 2026-12-30: the quests have the player add a second ability and learn a first Talent by hand, and
--      that hero was then left alone: Level 14, two abilities, 12 unspent points). Each ONCE AN ACCOUNT, marked in account_kits; nothing the player chose is changed:
--        ready:bar      quest 'bar' paid: the weapon's own abilities (hr_hunt_role_rules) the bar has not are added in its empty slots and after its last, so every rule of the
--                       player's stands before them. One the player takes off again stays off.
--        ready:talents  quest 'talents' paid, points learned by hand with Auto-Allocate never answered (no 'auto' and no 'reset' in the journal), and c_waits or more waiting:
--                       Auto-Allocate goes on and places those along the tree the player's own points are in. Turned off by the player, before or after, it stays off.
-- 2. FULL STAMINA ON THE FIRST RETURN. A new account's first long hunt left four heroes Out of Stamina with 700,000 gp and nothing to do.
--      hr_first_return_stamina() AFTER UPDATE OF ended_at on hunt_sessions: the first hunt that leaves a hero at half its Stamina or less fills it, ONCE A
--        SLOT FOR AS LONG AS THE ACCOUNT EXISTS: account_kits 'return:<slot>', whose primary key is the once. Journalled (player_ledger, quest /
--        stamina_first_return, no gold). An account with a hero of Level 15 or later when this file is applied is marked and gets none.
-- SWITCHES: hr_flags 'first_hero_ready' and 'first_return_stamina'. Turning one off stops it at once and takes nothing back.
-- WHAT A PLAYER CAN FORGE: nothing. No client call, no argument; both read the server's rows alone. Worst case a new account gains one Stamina bar a hero.
-- REVERSIBLE: drop the three triggers and three functions, delete the two flags. Bars, Talents and Stamina already given stay.
-- ═════════════════════════════════════════════════════════════════════════
insert into public.hr_flags (key, enabled, note) values
  ('first_hero_ready', true, '3603: the first hero spends its Talent Points and fills its Action Bar by itself once its first Sewer trip is over'),
  ('first_return_stamina', true, '3603: a new account''s first long hunt gives each of its heroes one full Stamina')
on conflict (key) do nothing;

alter table public.account_kits drop constraint if exists account_kits_grant_key_check;
alter table public.account_kits add constraint account_kits_grant_key_check check (grant_key ~ '^(account|recruits|ready:(bar|talents)|(hero|return):[0-5])$');

-- the accounts already past their first return: no fill
insert into public.account_kits (user_id, grant_key, slot, set_id)
select a.user_id, 'return:' || s, s, null
  from (select ps.user_id from public.player_state ps group by ps.user_id having max(ps.level_xp) >= public.hr_char_xp_for_level(15)) a, generate_series(0, 5) s
 where not exists (select 1 from public.hr_flags f where f.key = 'first_return_applied')
on conflict (user_id, grant_key) do nothing;
insert into public.hr_flags (key, enabled, note) values ('first_return_applied', true, '3603: the accounts past their first return were marked; a second apply marks no one') on conflict (key) do nothing;

create or replace function public.hr_first_hero_make_ready(p_user uuid, p_preset int)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  s jsonb; v_state text; v_msg text; v_bar jsonb; v_disc text; v_pos int; r record;
  c_waits constant int := 6;
  -- what 3020 puts on a first hero's bar, and 3592 for Spirit Blades (the healer's 50 becomes 70 once the recruits come)
  c_ability constant jsonb[] := array[
    '{"id":"s1","action":{"type":"ability","id":"crack_plate"},"conditions":[],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"rend","store":"plain_rupture_rune"},"conditions":[],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"hunters_mark"},"conditions":[],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":50,"subject":"lowest"}],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"impale"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"reap"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"slow_rot","store":"plain_poison_rune"},"conditions":[],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"flame_strike","store":"plain_fire_rune"},"conditions":[],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":70,"subject":"lowest"}],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"there_and_back"},"conditions":[{"metric":"blades_home","op":"gte","value":2}],"join":"and"}']::jsonb[];
  c_supply constant jsonb[] := array[
    '{"id":"s_food","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}',
    '{"id":"s_food_store","action":{"type":"consume","id":"salted_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}',
    '{"id":"s_drink","action":{"type":"consume","id":"thin_turnip_juice"},"conditions":[{"metric":"self_mana_pct","op":"lt","value":30}],"join":"and"}']::jsonb[];
begin
  -- FIRST-RETURN (3603-first-return.sql): it never fails the write it rides; a fault is recorded and the hero goes as it stands
  begin
    if exists (select 1 from public.player_state p where p.user_id = p_user and p.slot = 0 and p.talent_auto is null)
       and not exists (select 1 from public.hero_talents t where t.user_id = p_user and t.slot = 0
                        and (coalesce(t.weapons, '{}'::jsonb) <> '{}'::jsonb or coalesce(t.hearth, '{}'::jsonb) <> '{}'::jsonb))
       and coalesce((select c.live from public.hr_talent_config c where c.id), false) then
      update public.player_state set talent_auto = true where user_id = p_user and slot = 0;
      s := public.hr_talent_now(p_user, 0);
      if (s->>'placed')::int > 0 then
        perform public.hr_talent_put(p_user, 0, s);
        insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
          values (p_user, 0, 'standing', (s->>'placed')::int, (s->>'level')::int, jsonb_build_object('weapon', s->>'hand', 'why', 'first_hero_ready'));
      end if;
    end if;
    -- the starter bar alone: every rule on it is one hr_first_hero_bar (3020, 3592) or 3020's supplies wrote, word for word. A rule the player added or changed keeps the bar
    if p_preset = 0 and exists (select 1 from public.player_state p where p.user_id = p_user and p.slot = 0 and p.talent_auto is not false) then
      delete from public.player_action_sets a
       where a.user_id = p_user and a.slot = 0 and a.preset = 0 and a.options = '{}'::jsonb   -- the row holds the fight settings too: a changed one keeps it
         and (select count(*) from jsonb_array_elements(a.slots) e where e = any (c_ability)) = 1
         and not exists (select 1 from jsonb_array_elements(a.slots) e where e <> 'null'::jsonb and e <> all (c_ability || c_supply))
         and not exists (select 1 from public.player_action_sets o where o.user_id = a.user_id and o.slot = 0 and o.preset <> 0);
    end if;
    -- the First Steps' own two, done by hand: the points left waiting
    if exists (select 1 from public.account_quests q where q.user_id = p_user and q.quest_id = 'talents') and coalesce((select c.live from public.hr_talent_config c where c.id), false)
       and exists (select 1 from public.player_state p where p.user_id = p_user and p.slot = 0 and p.talent_auto is false)
       and not exists (select 1 from public.hero_talent_log l where l.user_id = p_user and l.slot = 0 and l.verb in ('auto', 'reset'))
       and not exists (select 1 from public.account_kits k where k.user_id = p_user and k.grant_key = 'ready:talents') then
      update public.player_state set talent_auto = true where user_id = p_user and slot = 0;
      s := public.hr_talent_now(p_user, 0);
      if (s->>'placed')::int >= c_waits then
        perform public.hr_talent_put(p_user, 0, s);
        insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
          values (p_user, 0, 'standing', (s->>'placed')::int, (s->>'level')::int, jsonb_build_object('weapon', s->>'hand', 'why', 'first_steps_ready'));
        insert into public.account_kits (user_id, grant_key, slot, set_id) values (p_user, 'ready:talents', 0, null) on conflict (user_id, grant_key) do nothing;
      else
        update public.player_state set talent_auto = false where user_id = p_user and slot = 0;
      end if;
    end if;
    -- ...and the rest of the weapon's own bar
    if p_preset = 0 and exists (select 1 from public.account_quests q where q.user_id = p_user and q.quest_id = 'bar')
       and not exists (select 1 from public.account_kits k where k.user_id = p_user and k.grant_key = 'ready:bar') then
      select a.slots into v_bar from public.player_action_sets a where a.user_id = p_user and a.slot = 0 and a.preset = 0 for update;
      if v_bar is not null then
        select w.discipline into v_disc from public.hr_hunt_weapon_roles w where w.weapon_type = public.hr_hunt_weapon_of(p_user, 0);
        for r in select x.slot from public.hr_hunt_role_rules x join public.hr_hunt_abilities ab on ab.ability_id = x.slot->'action'->>'id' and v_disc = any (ab.disciplines)
                  where x.role = public.hr_hunt_role_of(p_user, 0) order by x.ord loop
          continue when exists (select 1 from jsonb_array_elements(v_bar) e where e->'action'->>'id' = r.slot->'action'->>'id' or e->>'id' = r.slot->>'id');
          select min(n - 1) into v_pos from jsonb_array_elements(v_bar) with ordinality x(e, n) where e = 'null'::jsonb;
          exit when v_pos is null and jsonb_array_length(v_bar) >= 20;
          v_bar := case when v_pos is null then v_bar || jsonb_build_array(r.slot) else jsonb_set(v_bar, array[v_pos::text], r.slot) end;
        end loop;
        update public.player_action_sets a set slots = v_bar, updated_at = now() where a.user_id = p_user and a.slot = 0 and a.preset = 0 and a.slots is distinct from v_bar;
        insert into public.account_kits (user_id, grant_key, slot, set_id) values (p_user, 'ready:bar', 0, null) on conflict (user_id, grant_key) do nothing;
      end if;
    end if;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    perform public.hr_record_rejection(p_user, 0, 'first_hero_ready', 'not_readied', jsonb_build_object('sqlstate', v_state, 'message', left(v_msg, 200)), 1);
  end;
end $fn$;

create or replace function public.hr_first_hero_ready()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- FIRST-RETURN (3603-first-return.sql): a hunt opens (new.preset), or the hero reaches Level 9 (the trigger's WHEN)
  if not public.hr_flag_on('first_hero_ready') then return new; end if;
  if tg_table_name = 'player_state' then
    perform public.hr_first_hero_make_ready(new.user_id, public.hr_hunt_active_set(new.user_id, 0));
  elsif exists (select 1 from public.hunt_sessions h where h.user_id = new.user_id and h.slot = 0 and h.hunt_id = 'millrace_sewer' and h.ended_at is not null) then
    perform public.hr_first_hero_make_ready(new.user_id, coalesce(nullif(new.preset, 0), public.hr_hunt_active_set(new.user_id, 0), 0));
  end if;
  return new;
end $fn$;

create or replace function public.hr_first_return_stamina()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_cap bigint; v_ms bigint; v_state text; v_msg text;
begin
  -- FIRST-RETURN (3603-first-return.sql): the settle has written this hero's Stamina before it ends the hunt. stamina_at stays, so a hunt opened from this
  -- one's end never reads a Stamina ahead of it. The key is taken first: a second end of the same slot finds it and gives nothing.
  -- A fault here is recorded and gives nothing: it never keeps a hunt from ending.
  if not public.hr_flag_on('first_return_stamina') then return null; end if;
  begin
    v_cap := public.hr_stamina_cap(new.user_id, new.slot, new.ended_at);
    select p.stamina_ms into v_ms from public.player_state p where p.user_id = new.user_id and p.slot = new.slot for update;
    if v_ms is null or v_cap is null or v_ms > v_cap / 2 then return null; end if;
    insert into public.account_kits (user_id, grant_key, slot, set_id) values (new.user_id, 'return:' || new.slot, new.slot, null) on conflict (user_id, grant_key) do nothing;
    if not found then return null; end if;
    update public.player_state set stamina_ms = v_cap where user_id = new.user_id and slot = new.slot;
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
      values (new.user_id, new.slot, 'quest', 'stamina_first_return', 0, jsonb_build_object('reason', 'first_return', 'from_ms', v_ms, 'to_ms', v_cap, 'session', new.id));
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    perform public.hr_record_rejection(new.user_id, new.slot, 'first_return_stamina', 'not_filled', jsonb_build_object('sqlstate', v_state, 'message', left(v_msg, 200)), 1);
  end;
  return null;
end $fn$;

revoke execute on function public.hr_first_hero_make_ready(uuid, int) from public, anon, authenticated, service_role;
revoke execute on function public.hr_first_hero_ready() from public, anon, authenticated, service_role;
revoke execute on function public.hr_first_return_stamina() from public, anon, authenticated, service_role;

do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_sessions'::regclass and tgname = 'hr_first_hero_ready') then
    create trigger hr_first_hero_ready before insert on public.hunt_sessions for each row
      when (new.slot = 0 and new.hunt_id <> 'mill_cellar') execute function public.hr_first_hero_ready(); end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.player_state'::regclass and tgname = 'hr_first_hero_ready') then
    create trigger hr_first_hero_ready after update of level_xp on public.player_state for each row
      when (new.slot = 0 and old.level_xp >= public.hr_char_xp_for_level(5) and old.level_xp < public.hr_char_xp_for_level(9) and new.level_xp >= public.hr_char_xp_for_level(9))
      execute function public.hr_first_hero_ready(); end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_sessions'::regclass and tgname = 'hr_first_return_stamina') then
    create trigger hr_first_return_stamina after update of ended_at on public.hunt_sessions for each row
      when (old.ended_at is null and new.ended_at is not null and new.hunt_id in ('millrace_sewer', 'meadowbrook_thicket', 'wickstead')) execute function public.hr_first_return_stamina(); end if;
end $mig$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
do $$
declare
  v_u uuid; v jsonb; v_s uuid; v_n int; v_cap bigint; v_ms bigint; v_step int; v_bar jsonb;
begin
  -- every starter bar hr_first_hero_bar writes, however many, is one this file knows
  select count(*) into v_n from regexp_matches((select prosrc from pg_proc where oid = 'public.hr_first_hero_bar()'::regprocedure), 'then ''(\{[^'']*\})''', 'g') m
   where position(m[1] in (select prosrc from pg_proc where oid = 'public.hr_first_hero_make_ready(uuid, int)'::regprocedure)) > 0;
  if v_n < 9 or v_n <> (select count(*) from regexp_matches((select prosrc from pg_proc where oid = 'public.hr_first_hero_bar()'::regprocedure), 'when ''practice_', 'g')) then
    raise exception 'VERIFY: this file knows % of the starter bars', v_n; end if;
  begin
    for v_step in 1..10 loop   -- 1 a hero left to itself; 2 one whose player made a bar and turned Auto-Allocate off; 3 both switches off; 4 as 1, its first Sewer hunt left on past Level 9; 5 a bar of the player's own with one ability; 6 the starter bar with its food rule changed; 7 the starter bar with a fight setting changed; 8 one that did the First Steps by hand; 9 as 8, Auto-Allocate turned off by a press; 10 as 8, on an account with no First Steps
      v_u := gen_random_uuid();
      insert into auth.users (id) values (v_u);
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '3603 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character__as(0, 'tank');
      if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: the probe hero answered %', v; end if;
      insert into public.character_names (user_id, slot, name, canonical, updated_at) values (v_u, 0, 'Probe' || v_step, 'probe3603' || v_step, now());
      update public.hr_flags set enabled = v_step <> 3 where key in ('first_hero_ready', 'first_return_stamina');
      update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(8), talent_auto = case when v_step = 2 then false end where user_id = v_u and slot = 0;
      if v_step = 2 then update public.player_action_sets set slots = slots || '[{"id":"s2","action":{"type":"ability","id":"sunder_armor"},"conditions":[],"join":"and"}]'::jsonb where user_id = v_u and slot = 0; end if;
      if v_step = 5 then update public.player_action_sets set slots = '[{"id":"s1","action":{"type":"ability","id":"sunder_armor"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}]'::jsonb where user_id = v_u and slot = 0; end if;
      if v_step = 6 then update public.player_action_sets set slots = slots || '[null,{"id":"s_food","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":45}],"join":"and"}]'::jsonb where user_id = v_u and slot = 0; end if;
      if v_step = 7 then update public.player_action_sets set options = '{"gold_reserve": 5000}'::jsonb where user_id = v_u and slot = 0; end if;
      if v_step >= 8 then
        update public.player_action_sets set slots = slots || '[null,{"id":"s2","action":{"type":"ability","id":"stand_fast"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":35}],"join":"and"}]'::jsonb where user_id = v_u and slot = 0;
        update public.player_state set talent_auto = false where user_id = v_u and slot = 0;
        if v_step < 10 then insert into public.account_quests (user_id, quest_id, slot) values (v_u, 'bar', 0), (v_u, 'talents', 0); end if;
        if v_step = 9 then insert into public.hero_talent_log (user_id, slot, verb, n, level, meta) values (v_u, 0, 'auto', 0, 8, '{}'::jsonb); end if;
      end if;
      select a.slots into v_bar from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0;
      v_cap := public.hr_stamina_cap(v_u, 0, now());
      -- the first Sewer trip, short: nothing is touched, nothing is filled
      v_s := public.hr_hunt_open_session(v_u, 0, 'millrace_sewer', null, 0, null, null, now(), 0);
      if not exists (select 1 from public.player_action_sets a where a.user_id = v_u and a.slot = 0) or exists (select 1 from public.player_state p where p.user_id = v_u and p.talent_auto) then
        raise exception 'VERIFY(%): the first Sewer trip readied the hero', v_step; end if;
      if v_step in (3, 4) then
        update public.player_state set level_xp = public.hr_char_xp_for_level(9) where user_id = v_u and slot = 0;
        select count(*) into v_n from public.player_action_sets a where a.user_id = v_u and a.slot = 0;
        v := public.hr_talent_now(v_u, 0);
        if v_n <> (case when v_step = 4 then 0 else 1 end) or (v->'weapons' = '{}'::jsonb and v->'hearth' = '{}'::jsonb) <> (v_step = 3) then
          raise exception 'VERIFY(%): Level 9 in the first Sewer hunt left % bars and %', v_step, v_n, v; end if;
      end if;
      update public.player_state set stamina_ms = v_cap - 3600000, stamina_at = now() where user_id = v_u and slot = 0;
      update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
      if (select stamina_ms from public.player_state where user_id = v_u and slot = 0) <> v_cap - 3600000 then raise exception 'VERIFY(%): a short trip filled Stamina', v_step; end if;
      -- the next hunt
      v_s := public.hr_hunt_open_session(v_u, 0, 'millrace_sewer', v_s, 0, null, null, now(), 0);
      select count(*) into v_n from public.player_action_sets a where a.user_id = v_u and a.slot = 0;
      v := public.hr_talent_now(v_u, 0);
      if v_step in (1, 4) and (v_n <> 0 or not (v->>'auto')::boolean or (v->'weapons' = '{}'::jsonb and v->'hearth' = '{}'::jsonb) or (v->>'placed')::int <> 0) then raise exception 'VERIFY: the hero left to itself holds % bars and %', v_n, v; end if;
      if v_step = 2 and (v_n <> 1 or (v->>'auto')::boolean or v->'weapons' <> '{}'::jsonb) then raise exception 'VERIFY: the player''s own choices were taken over: % bars and %', v_n, v; end if;
      if v_step >= 8 then
        if (v->>'auto')::boolean is distinct from (v_step = 8) or (v->'weapons' = '{}'::jsonb and v->'hearth' = '{}'::jsonb) <> (v_step <> 8) then raise exception 'VERIFY(%): the waiting points read %', v_step, v; end if;
        v := (select a.slots from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0);
        if v->0 is distinct from v_bar->0 or v->2 is distinct from v_bar->2 then raise exception 'VERIFY(%): a rule of the player''s own moved: %', v_step, v; end if;
        select count(*) into v_n from public.hr_hunt_role_rules x join public.hr_hunt_abilities ab on ab.ability_id = x.slot->'action'->>'id' and 'shield' = any (ab.disciplines)
         where x.role = 'tank' and not exists (select 1 from jsonb_array_elements(v) e where e->'action'->>'id' = ab.ability_id);
        if (v_n = 0) <> (v_step < 10) or (v_step = 10 and v is distinct from v_bar) then raise exception 'VERIFY(%): % of the weapon''s abilities are not on %', v_step, v_n, v; end if;
        -- taken off again, it stays off
        update public.player_action_sets set slots = v_bar where user_id = v_u and slot = 0 and preset = 0;
        perform public.hr_first_hero_make_ready(v_u, 0);
        if (select a.slots from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0) is distinct from v_bar then raise exception 'VERIFY(%): an ability the player took off came back', v_step; end if;
        v := public.hr_talent_now(v_u, 0);
      end if;
      if v_step in (5, 6, 7) and (v_n <> 1 or (select a.slots from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0) is distinct from v_bar) then
        raise exception 'VERIFY(%): a bar the player made or changed was cleared', v_step; end if;
      if v_step = 3 and (v_n <> 1 or v->>'auto' is not null) then raise exception 'VERIFY: a switch that is off readied the hero: % bars and %', v_n, v; end if;
      -- it ends Out of Stamina: full once, and never again
      update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = v_u and slot = 0;
      update public.hunt_sessions set ended_at = now(), end_reason = 'stamina' where id = v_s;
      select stamina_ms into v_ms from public.player_state where user_id = v_u and slot = 0;
      if v_ms <> (case when v_step = 3 then 0 else v_cap end) then raise exception 'VERIFY(%): the first return left % of %', v_step, v_ms, v_cap; end if;
      select count(*) into v_n from public.player_ledger l where l.user_id = v_u and l.intent = 'stamina_first_return' and l.gold = 0;
      if v_n <> (case when v_step = 3 then 0 else 1 end) then raise exception 'VERIFY(%): % journal rows', v_step, v_n; end if;
      v_s := public.hr_hunt_open_session(v_u, 0, 'millrace_sewer', v_s, 0, null, null, now(), 0);
      update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = v_u and slot = 0;
      update public.hunt_sessions set ended_at = now(), end_reason = 'stamina' where id = v_s;
      if (select stamina_ms from public.player_state where user_id = v_u and slot = 0) <> 0 then raise exception 'VERIFY(%): a second return was filled too', v_step; end if;
    end loop;
    raise exception using errcode = 'HR363', message = '3603 complete - rolling back';
  exception when sqlstate 'HR363' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_first_hero_ready()', 'execute') or has_function_privilege(g.r, 'public.hr_first_hero_make_ready(uuid, int)', 'execute') or has_function_privilege(g.r, 'public.hr_first_return_stamina()', 'execute')) then
    raise exception 'VERIFY: a client role may run them'; end if;
end $$;
