-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2620-crossbow-shield-off.sql: A SHIELD WORN BESIDE A CROSSBOW GOES BACK IN THE BAG
--
-- STATUS: supabase/migration-notes/2620-crossbow-shield-off.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 1931-weapon-abilities (hr_hunt_weapons names the crossbows), before the items catalogue that
-- turns them two-handed (2621), whose own check stops the apply if a hero still wears the pair.
--
-- WHAT (the owner, 2026-12-23: the crossbow fills both hands). A hero wearing a crossbow and a shield would have its next change of gear
-- refused (hr_apply `two_handed`), so the shield comes off as Unequip takes it off (1072-piece-verbs.sql): a plain one is one unit back in
-- that hero's own bag, a Rare one is the account's free piece again and never a bag unit. One ledger row each, no gold and no item made.
-- A saved loadout holding the pair keeps its crossbow and lets the shield go, or its Equip would be refused for good.
-- AND A CROSSBOW IS KNOWN BY ITS TYPE: hr_shot_arm as 1956-crossbow-bolts-only.sql ships it tells the two shots apart by hands (one: a crossbow, two:
-- a bow), so a two-handed crossbow would read as a bow and fire no bolt. It reads hr_hunt_weapons.weapon_type from here on, before 2621 gives
-- a crossbow its second hand.
-- A spellbook in the off-hand counts as well: anything in the off-hand comes off. A second apply finds nothing to do.
-- ROLLBACK: none needed: the player puts the shield on again beside a sword.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════
do $pre$
begin
  if to_regclass('public.hr_hunt_weapons') is null or to_regclass('public.player_hunt_presets') is null or to_regclass('public.trait_pieces') is null then
    raise exception 'PRECONDITION: apply the hunt sessions catalogue, 2026-10-25-hunt-presets.sql and 1071 first'; end if;
  if not exists (select 1 from public.hr_hunt_weapons where weapon_type = 'crossbow') then
    raise exception 'PRECONDITION: hr_hunt_weapons names no crossbow: apply 1931-weapon-abilities-hunt-sessions-catalogue first'; end if;
  -- the body is 1956's or, on a second apply, this file's own: a later file's change to it is never undone here
  if to_regprocedure('public.hr_shot_arm(text)') is null or (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure('public.hr_shot_arm(text)'))
       not in ('dc197b673146236d37eac9131efe58e1', '2704262bc30b324a74c44ececacfa438') then
    raise exception 'PIN: hr_shot_arm is neither 1956-crossbow-bolts-only''s body nor this file''s own: re-derive it'; end if;
end $pre$;

create or replace function public.hr_shot_arm(p_item text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- 2620-crossbow-shield-off.sql: src/data/hunt-roles.js shotArmOf, one rule: the crossbow is a weapon type of its own (hr_hunt_weapons,
  -- 1931-weapon-abilities), a 'ranged' one ('bow' in the older catalogues) is a bow; anything else, a javelin with it, looses no shot of its own. Never read from the hands a
  -- weapon fills: both fill two.
  select case w.weapon_type when 'crossbow' then 'crossbow' when 'ranged' then 'bow' when 'bow' then 'bow' end
    from public.hr_hunt_weapons w
   where w.item_id = p_item
$fn$;
revoke execute on function public.hr_shot_arm(text) from public, anon, authenticated, service_role;

create or replace function public.hr_crossbow_shield_off(p_user uuid default null)   -- null: every hero, the file's own work
returns jsonb language plpgsql set search_path = public, pg_catalog as $$
declare r record; v_worn int := 0; v_saved int;
begin
  for r in select o.user_id, o.slot, o.item_id, w.item_id as weapon
             from public.player_equipment o
             join public.player_equipment w on w.user_id = o.user_id and w.slot = o.slot and w.equip_slot = 'weapon'
             join public.hr_hunt_weapons h on h.item_id = w.item_id and h.weapon_type = 'crossbow'
            where o.equip_slot = 'shield' and (p_user is null or o.user_id = p_user) order by o.user_id, o.slot for update of o loop
    delete from public.player_equipment where user_id = r.user_id and slot = r.slot and equip_slot = 'shield';
    update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null
     where user_id = r.user_id and worn_slot = r.slot and worn_equip_slot = 'shield' and base = r.item_id;
    if not found then
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (r.user_id, r.slot, r.item_id, 1)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
    end if;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      values (r.user_id, r.slot, 'equip', 'crossbow_two_hands', r.item_id, 0, jsonb_build_object('equip_slot', 'shield', 'to', 'bag', 'weapon', r.weapon));
    v_worn := v_worn + 1;
  end loop;
  update public.player_hunt_presets p set gear = p.gear - 'shield', pieces = p.pieces - 'shield'
   where (p_user is null or p.user_id = p_user) and p.gear ? 'shield' and exists (select 1 from public.hr_hunt_weapons h where h.item_id = p.gear->>'weapon' and h.weapon_type = 'crossbow');
  get diagnostics v_saved = row_count;
  return jsonb_build_object('worn', v_worn, 'saved', v_saved);
end $$;
revoke all on function public.hr_crossbow_shield_off(uuid) from public, anon, authenticated, service_role;

do $go$
declare v jsonb := public.hr_crossbow_shield_off(null);
begin
  raise notice 'crossbow-shield-off: % shield(s) back in the bag, % saved loadout(s) let one go', v->>'worn', v->>'saved';
end $go$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000182601';
  v_xbow text; v_sword text; v_shield text; v_has bigint; v jsonb;
begin
  if exists (select 1 from public.player_equipment o join public.player_equipment w on w.user_id = o.user_id and w.slot = o.slot and w.equip_slot = 'weapon'
               join public.hr_hunt_weapons h on h.item_id = w.item_id and h.weapon_type = 'crossbow' where o.equip_slot = 'shield') then
    raise exception 'crossbow-shield-off §4: a hero still wears a crossbow beside an off-hand'; end if;
  -- (0) the shot goes by the weapon's type
  if public.hr_shot_arm('practice_bow') is distinct from 'bow' or public.hr_shot_arm('practice_crossbow') is distinct from 'crossbow' or public.hr_shot_arm('practice_sword') is not null
     or exists (select 1 from public.hr_hunt_weapons w where w.weapon_type in ('ranged', 'crossbow') and public.hr_shot_arm(w.item_id) is distinct from case when w.weapon_type = 'crossbow' then 'crossbow' else 'bow' end) then
    raise exception 'crossbow-shield-off §4(0): hr_shot_arm does not go by the weapon type'; end if;
  select min(item_id) into v_xbow from public.hr_hunt_weapons where weapon_type = 'crossbow';
  select min(item_id) into v_sword from public.hr_hunt_weapons where weapon_type = 'sword';
  select min(item_id) into v_shield from public.hr_hunt_shields;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'crossbow-shield-off §4 probe') on conflict (user_id) do nothing;
    if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'crossbow-shield-off §4: the probe hero was not made'; end if;
    delete from public.player_equipment where user_id = v_u and slot = 0;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'weapon', v_sword), (v_u, 0, 'shield', v_shield);
    insert into public.player_hunt_presets (user_id, slot, preset, name, action_set, gear) values
      (v_u, 0, 6, 'Pair', 0, jsonb_build_object('weapon', v_xbow, 'shield', v_shield)), (v_u, 0, 7, 'Tank', 0, jsonb_build_object('weapon', v_sword, 'shield', v_shield))
      on conflict (user_id, slot, preset) do update set gear = excluded.gear;
    select coalesce(sum(qty), 0) into v_has from public.player_inventory where user_id = v_u and slot = 0 and item_id = v_shield;
    -- (a) a sword and shield are left alone; the saved crossbow alone lets its shield go
    v := public.hr_crossbow_shield_off(v_u);
    if v->>'worn' <> '0' or not exists (select 1 from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'shield')
       or (select gear from public.player_hunt_presets where user_id = v_u and slot = 0 and preset = 6) is distinct from jsonb_build_object('weapon', v_xbow)
       or not (select gear ? 'shield' from public.player_hunt_presets where user_id = v_u and slot = 0 and preset = 7) then
      raise exception 'crossbow-shield-off §4(a): a sword''s shield moved, or a saved pair stayed: %', v; end if;
    -- (b) a crossbow's shield is one unit back in the bag, journalled once, and the crossbow stays on
    update public.player_equipment set item_id = v_xbow where user_id = v_u and slot = 0 and equip_slot = 'weapon';
    v := public.hr_crossbow_shield_off(v_u);
    if v->>'worn' <> '1' or exists (select 1 from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'shield')
       or not exists (select 1 from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'weapon' and item_id = v_xbow)
       or (select coalesce(sum(qty), 0) from public.player_inventory where user_id = v_u and slot = 0 and item_id = v_shield) <> v_has + 1
       or (select count(*) from public.player_ledger where user_id = v_u and slot = 0 and intent = 'crossbow_two_hands' and item_id = v_shield) <> 1 then
      raise exception 'crossbow-shield-off §4(b): the shield did not come back once: %', v; end if;
    -- (c) again: nothing to do, nothing made
    v := public.hr_crossbow_shield_off(v_u);
    if v->>'worn' <> '0' or v->>'saved' <> '0'
       or (select coalesce(sum(qty), 0) from public.player_inventory where user_id = v_u and slot = 0 and item_id = v_shield) <> v_has + 1 then
      raise exception 'crossbow-shield-off §4(c): a second run moved something: %', v; end if;
    raise exception using errcode = 'HR826', message = 'crossbow-shield-off §4 complete - rolling back';
  exception when sqlstate 'HR826' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.player_ledger where user_id = v_u) then
    raise exception 'crossbow-shield-off §4: a probe row leaked'; end if;
  raise notice 'crossbow-shield-off: a shield comes off a crossbow once, into the bag; a sword keeps its own; all green';
end $chk$;
drop function public.hr_crossbow_shield_off(uuid);
