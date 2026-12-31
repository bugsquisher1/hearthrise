-- ═════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3640-first-attack.sql — A MAGE OR A BOW HERO WHO SKIPS THE TUTORIAL HAS AN ATTACK (played 2026-12-30).
--
-- STATUS: supabase/migration-notes/3640-first-attack.sql.json (STAGED).
-- ORDER: after 3592 (the first bar) and 3603 (the first hero gets ready). It writes neither's functions and can be left out on its own.
--
-- 3020 gives a new account's first hero ONE ability, and First Steps teaches the second in town, before the Sewer. A player who skips the tutorial goes to
-- the Sewer with that one. For eight of the ten starting weapons it is an attack or the healer's Greater Mend; a wand's is Arcane Barrier and a bow's is
-- Hunter's Mark, so those heroes used no attack ability until 3603 readied them at Level 9 or their second hunt.
--   hr_first_attack()   BEFORE INSERT on hunt_sessions, slot 0, any hunt but the Mill Cellar: where the bar the hunt will use is still that one starter
--     ability, word for word (with or without 3020's food and drink), the row goes and the hero fights with its weapon's own bar, as a recruit does and as
--     3603 does later. A player who followed the tutorial has a second ability by then, so nothing changes for them. A bar with any rule of the player's
--     own is never touched, nor is a hero with a changed fight setting (the same row holds them), with other saved bars or with Auto-Allocate turned off (3603's own rules). Talents are left to 3603.
-- SWITCH: hr_flags 'first_attack'. Off, it stops at once and takes nothing back.
-- WHAT A PLAYER CAN FORGE: nothing. No client call and no argument; it reads the server's rows alone and moves no gold, item or XP.
-- REVERSIBLE: drop the trigger and the function, delete the flag. A hero already readied keeps its weapon's own bar.
-- ═════════════════════════════════════════════════════════════════════════
insert into public.hr_flags (key, enabled, note) values
  ('first_attack', true, '3640: a first hero whose starter ability is no attack (wand, bow) gets its weapon''s own bar with its first hunt past the Mill Cellar')
on conflict (key) do nothing;

create or replace function public.hr_first_attack()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_state text; v_msg text;
  c_ability constant jsonb[] := array[
    '{"id":"s1","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}',
    '{"id":"s1","action":{"type":"ability","id":"hunters_mark"},"conditions":[],"join":"and"}']::jsonb[];
  c_supply constant jsonb[] := array[
    '{"id":"s_food","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}',
    '{"id":"s_food_store","action":{"type":"consume","id":"salted_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}',
    '{"id":"s_drink","action":{"type":"consume","id":"thin_turnip_juice"},"conditions":[{"metric":"self_mana_pct","op":"lt","value":30}],"join":"and"}']::jsonb[];
begin
  -- FIRST-ATTACK (3640-first-attack.sql): it never keeps a hunt from opening; a fault is recorded and the hero goes as it stands
  if not public.hr_flag_on('first_attack') then return new; end if;
  begin
    if coalesce(nullif(new.preset, 0), public.hr_hunt_active_set(new.user_id, 0), 0) = 0
       and exists (select 1 from public.player_state p where p.user_id = new.user_id and p.slot = 0 and p.talent_auto is not false) then
      delete from public.player_action_sets a
       where a.user_id = new.user_id and a.slot = 0 and a.preset = 0 and a.options = '{}'::jsonb   -- the row holds the fight settings too: a changed one keeps it
         and (select count(*) from jsonb_array_elements(a.slots) e where e = any (c_ability)) = 1
         and not exists (select 1 from jsonb_array_elements(a.slots) e where e <> 'null'::jsonb and e <> all (c_ability || c_supply))
         and not exists (select 1 from public.player_action_sets o where o.user_id = a.user_id and o.slot = 0 and o.preset <> 0);
    end if;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    perform public.hr_record_rejection(new.user_id, 0, 'first_attack', 'not_readied', jsonb_build_object('sqlstate', v_state, 'message', left(v_msg, 200)), 1);
  end;
  return new;
end $fn$;
revoke execute on function public.hr_first_attack() from public, anon, authenticated, service_role;

do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_sessions'::regclass and tgname = 'hr_first_attack') then
    create trigger hr_first_attack before insert on public.hunt_sessions for each row
      when (new.slot = 0 and new.hunt_id <> 'mill_cellar') execute function public.hr_first_attack(); end if;
end $mig$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
-- Every starting set: the Mill Cellar leaves its bar alone; its first Sewer hunt takes the wand's and the bow's away and leaves every other. Then, on the
-- wand's: a second ability, a changed rule, a changed fight setting, Auto-Allocate off, another saved bar and the switch off each keep the bar. No role may call it.
do $$
declare
  v_u uuid; v jsonb; v_s uuid; v_set text; v_case text; v_n int := 0; v_hit int := 0; v_gone boolean; v_open boolean; v_weapon text;
begin
  begin
    for v_set, v_case in
      select s.set_id, c.k from (select distinct set_id from public.hr_start_kit_lines where kit = 'practice') s
        cross join (values ('plain'), ('second'), ('own'), ('setting'), ('no_auto'), ('saved'), ('off')) c(k)
       where c.k = 'plain' or exists (select 1 from public.hr_start_kit_lines l where l.kit = 'practice' and l.set_id = s.set_id and l.item_id = 'practice_wand')
       order by 1, 2
    loop
      v_n := v_n + 1; v_u := gen_random_uuid();
      insert into auth.users (id) values (v_u);
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '3640 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character__as(0, v_set);
      if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: the % hero answered %', v_set, v; end if;
      insert into public.character_names (user_id, slot, name, canonical, updated_at) values (v_u, 0, 'Probe' || v_n, 'probe3640' || v_n, now());
      insert into public.account_kits (user_id, grant_key, slot, set_id) values (v_u, 'recruits', 1, null);
      select e.item_id into v_weapon from public.player_equipment e where e.user_id = v_u and e.slot = 0 and e.equip_slot = 'weapon';
      update public.hr_flags set enabled = v_case <> 'off' where key = 'first_attack';
      update public.player_state set active_kind = 'idle', active_id = null, talent_auto = case when v_case = 'no_auto' then false end where user_id = v_u and slot = 0;
      if v_case = 'second' then update public.player_action_sets set slots = slots || '[{"id":"s2","action":{"type":"ability","id":"fireball","store":"plain_fire_rune"},"conditions":[],"join":"and"}]'::jsonb where user_id = v_u and slot = 0; end if;
      if v_case = 'own' then update public.player_action_sets set slots = jsonb_set(slots, '{0,conditions,0,value}', '50') where user_id = v_u and slot = 0; end if;
      if v_case = 'setting' then update public.player_action_sets set options = '{"gold_reserve": 5000}'::jsonb where user_id = v_u and slot = 0; end if;
      if v_case = 'saved' then insert into public.player_action_sets (user_id, slot, preset, name, slots) values (v_u, 0, 1, 'Mine', '[]'::jsonb); end if;
      v_s := public.hr_hunt_open_session(v_u, 0, 'mill_cellar', null, 0, null, null, now(), 0);
      if not exists (select 1 from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0) then raise exception 'VERIFY(%/%): the Mill Cellar took the bar', v_set, v_case; end if;
      update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
      v_s := public.hr_hunt_open_session(v_u, 0, 'millrace_sewer', v_s, 0, null, null, now(), 0);
      v_open := exists (select 1 from public.hunt_sessions h where h.id = v_s and h.ended_at is null);
      v_gone := not exists (select 1 from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = 0);
      if not v_open then raise exception 'VERIFY(%/%): the hunt did not open', v_set, v_case; end if;
      if v_gone <> (v_case = 'plain' and v_weapon in ('practice_wand', 'practice_bow')) then raise exception 'VERIFY(%/%): the bar of % is gone: %', v_set, v_case, v_weapon, v_gone; end if;
      if v_gone then
        v_hit := v_hit + 1;
        if not exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e
                        where e->'action'->>'id' = case v_weapon when 'practice_wand' then 'fireball' else 'precision_shot' end) then
          raise exception 'VERIFY(%): no attack on the bar: %', v_set, public.hr_hunt_settings_view(v_u, 0)->'slots'; end if;
      end if;
    end loop;
    if v_hit <> 2 then raise exception 'VERIFY: % starting sets were readied, not the wand''s and the bow''s', v_hit; end if;
    raise exception using errcode = 'HR364', message = '3640 complete - rolling back';
  exception when sqlstate 'HR364' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_first_attack()', 'execute')) then
    raise exception 'VERIFY: a client role may run it'; end if;
end $$;
