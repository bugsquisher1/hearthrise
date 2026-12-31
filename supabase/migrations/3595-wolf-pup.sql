-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3595-wolf-pup.sql — THE WOLF PUP: IT FOLLOWS THE HERO WHO LIT THE FIRE LAST, AND GROWS WITH THE REWARDS CLAIMED (display only)
--
-- STATUS: supabase/migration-notes/3595-wolf-pup.sql.json (STAGED until the Coordinator applies it).
-- WHY (Tyler 2026-12-29, the pick "Feed the Hearth, then the wolf pup"): the daily reward leaves something to come back to that other players see.
-- ORDER: after 3593-daily-rewards.sql (its table) and 2633-weapon-looks.sql (the body restated, md5-pinned). EDGE: none. CLIENT: either; an older page ignores it.
-- WHAT:
--   hr_pup_of(user)     { slot, stage } from the account's newest reward: stage 1 at the 1st, 2 at the 14th, 3 at the 28th; null with none, or while `daily_reward` is off
--   section `pup`       the same, for the account's own page
--   hr_town_look        + 'pup': the stage, on that one hero only. Otherwise 2633's body verbatim
--   account_daily_rewards_pup   after a claim: the look of the hero it now follows is read again in town, and of the one it left (hr_town_look_touch, SKIP LOCKED)
-- It gives nothing, and it is kept when Premium ends or a day is missed: the count only goes up. No new client verb, table or player row.
-- EXPLOIT SURFACE: none that moves value. Others learn that a hero's account has claimed 1, 14 or 28 daily rewards, and which hero claimed last.
-- COST: one read by primary key an envelope, and one a town look (once a minute a hero).
-- REVERSIBLE: drop the trigger, delete the section row and re-apply 2633's hr_town_look.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ──
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.account_daily_rewards') is null or to_regprocedure('public.hr_town_look(uuid,integer)') is null or to_regprocedure('public.hr_town_look_touch(uuid,integer)') is null then
    raise exception '3595 PRECONDITION: 3593-daily-rewards.sql and 2633-weapon-looks.sql first'; end if;
  v_md5 := md5(regexp_replace(pg_get_functiondef('public.hr_town_look(uuid,integer)'::regprocedure), '[[:space:]]+', ' ', 'g'));
  if v_md5 not in ('81ff32a714c0234118a6d03dc32fb4e0', 'dcf328bbecd97c1f91db9be4d8d481c4') then raise exception '3595 PIN: hr_town_look is neither 2633''s image nor this file''s: md5 %', v_md5; end if;
end $mig$;

-- ── §1 WHOSE IT IS, AND HOW BIG ──
create or replace function public.hr_pup_of(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_slot int; v_n int;
begin
  -- WOLF-PUP (3595-wolf-pup.sql; src/data/pup.js PUP). plpgsql: every envelope asks it, so its plan is kept
  select a.slot, a.n into v_slot, v_n from public.account_daily_rewards a where a.user_id = p_user order by a.n desc limit 1;
  if v_n is null or not public.hr_feature_on('daily_reward', p_user) then return null; end if;
  return jsonb_build_object('slot', v_slot, 'stage', case when v_n >= 28 then 3 when v_n >= 14 then 2 else 1 end);
end $fn$;
create or replace function public.hr_pup_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$ begin return public.hr_pup_of(p_user); end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('pup', 'hr_pup_view', '3595-wolf-pup.sql: the wolf pup of the daily reward: { slot: the hero it follows, the last to claim, stage: 1, 2 from the 14th reward, 3 from the 28th }; null before the first or while the reward is off')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §2 THE TOWN LOOK ──
create or replace function public.hr_town_look(p_user uuid, p_slot int)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object(
           'name', left(public.hr_character_name(p_user, p_slot), 24),
           'level', public.hr_level_of(p_user, p_slot),
           'role', r.v->>'id',
           -- WEAPON-LOOKS (2633-weapon-looks.sql): the weapon it holds (hunt-roles.js role key): a scythe and a grimoire have a look of their own
           'weapon', r.v->>'weapon',
           -- THE TITLE the hero wears (a catalogue's words, hr_title_of), null when none
           'title', left(public.hr_title_of(p_user, p_slot), 40),
           -- THE OUTFIT the character chose (player_outfits, written only by hr_outfit_set), null when none or no longer owned
           'outfit', (select case when po.outfit_id is not null and po.outfit_id = any (public.hr_outfit_owned(p_user, p_slot))
                                  then jsonb_build_object('id', po.outfit_id, 'colors', coalesce(po.colors, '{}'::jsonb)) end
                        from public.player_outfits po where po.user_id = p_user and po.slot = p_slot),
           -- THE HERO'S OWN COLORS, across every outfit (player_outfits.base_colors), null when none were chosen
           'colors', (select nullif(po.base_colors, '{}'::jsonb) from public.player_outfits po where po.user_id = p_user and po.slot = p_slot),
           -- WEAPON-GLOW-SEEN (1104-weapon-glow-seen.sql): the glow tier the hero shows, null when none
           'glow', (select g.tier from public.hero_weapon_glow_pick g where g.user_id = p_user and g.slot = p_slot),
           -- MOUNTS-SEEN (1570-mounts-seen.sql): the mount the hero rides while it walks, null when none or while the switch is off
           'mount', case when public.hr_feature_on('mounts', p_user)
                         then (select m.mount from public.hero_mount_pick m where m.user_id = p_user and m.slot = p_slot) end,
           -- WOLF-PUP (3595-wolf-pup.sql): how big the pup at its heels is, null on every hero but the one it follows
           'pup', (select (p.v->>'stage')::int from (select public.hr_pup_of(p_user) as v) p where (p.v->>'slot')::int = p_slot))
    from (select public.hr_role_view(p_user, p_slot) as v) r
$fn$;
revoke execute on function public.hr_town_look(uuid, integer) from public, anon, authenticated, service_role;

-- ── §3 A CLAIM IS SEEN IN TOWN ──
create or replace function public.hr_pup_moved()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_slot int;
begin
  -- WOLF-PUP (3595-wolf-pup.sql): a claim that moves the pup, or grows it
  select r.slot into v_slot from public.account_daily_rewards r where r.user_id = new.user_id and r.n < new.n order by r.n desc limit 1;
  if v_slot is distinct from new.slot or new.n in (14, 28) then
    perform public.hr_town_look_touch(new.user_id, new.slot);
    if v_slot <> new.slot then perform public.hr_town_look_touch(new.user_id, v_slot); end if;
  end if;
  return null;
end $fn$;
drop trigger if exists account_daily_rewards_pup on public.account_daily_rewards;
create trigger account_daily_rewards_pup after insert on public.account_daily_rewards for each row execute function public.hr_pup_moved();

-- ── §4 GRANTS: none of it is a client's ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_pup_of(uuid)', 'public.hr_pup_view(uuid,integer)', 'public.hr_pup_moved()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
--   (a) no client role reaches a function of it
--   (b) nobody's before the first reward; then the claimer's alone, small; a claim by another hero takes it along, and the first hero's body in town says so at once
--   (c) bigger at the 14th and the 28th, not a reward sooner; gone while the switch is off
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003595001';
  v_sig text; v_role text; v_row record; v_got text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_pup_of(uuid)', 'public.hr_pup_view(uuid,integer)', 'public.hr_pup_moved()', 'public.hr_town_look(uuid,integer)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3595 §5(a): % can execute %', v_role, v_sig; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3595 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception '3595 §5: hr_create_character refused'; end if;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_u] where switch_id = 'daily_reward';
    if public.hr_pup_view(c_u, 0) is not null or public.hr_town_look(c_u, 0)->>'pup' is not null then raise exception '3595 §5(b): a pup before the first reward'; end if;
    -- the account's first hero has a body in town, its look read before the first claim
    update public.town_bodies set why = 'gone', station_id = null, stand_no = null where user_id = c_u;
    insert into public.town_bodies as b (user_id, slot, map_id, inst, station_id, stand_no, why, look)
      values (c_u, 0, (select m.map_id from public.hr_town_maps m order by m.map_id limit 1), 9999, 'pup_probe', 1, 'visit', '{}'::jsonb)
      on conflict (user_id, slot) do update set inst = 9999, station_id = 'pup_probe', stand_no = 1, why = 'visit', look = '{}'::jsonb;
    for v_row in select * from (values (1, 0, '1/-'), (2, 1, '-/1'), (13, 1, '-/1'), (14, 1, '-/2'), (27, 0, '2/-'), (28, 0, '3/-'), (60, 1, '-/3')) t(n, slot, want) loop
      insert into public.account_daily_rewards (user_id, n, day, slot, pick, item_id, qty) values (c_u, v_row.n, date '2020-01-01' + v_row.n, v_row.slot, 'honey', 'gold_coin', 1);
      v_got := coalesce(public.hr_town_look(c_u, 0)->>'pup', '-') || '/' || coalesce(public.hr_town_look(c_u, 1)->>'pup', '-');
      if v_got is distinct from v_row.want or (public.hr_pup_view(c_u, 0)->>'slot')::int is distinct from v_row.slot then raise exception '3595 §5: after reward % by hero %: %', v_row.n, v_row.slot, v_got; end if;
      if (select b.look->>'pup' from public.town_bodies b where b.user_id = c_u and b.slot = 0) is distinct from nullif(split_part(v_got, '/', 1), '-') then
        raise exception '3595 §5: after reward % the town still sees %', v_row.n, (select b.look->'pup' from public.town_bodies b where b.user_id = c_u and b.slot = 0); end if;
    end loop;
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'daily_reward';
    if public.hr_pup_view(c_u, 0) is not null or public.hr_town_look(c_u, 1)->>'pup' is not null then raise exception '3595 §5(c): switched off, it still follows'; end if;
    raise exception using errcode = 'HR595', message = '3595 complete - rolling back';
  exception when sqlstate 'HR595' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '3595 §5: LEAKED a probe row'; end if;
  raise notice '3595-wolf-pup: the last claimer''s alone, bigger at 14 and 28; all green';
end $chk$;
