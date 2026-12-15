-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1265-outfit-versions.sql — A LOOK IS WORN ONLY WITH A WEAPON IT HAS A VERSION FOR (lane/wardrobe-shop,
--   systems-engineer, 2026-12-14; owner direction 2026-12-14: every skin gets a version for each weapon type).
--
-- STATUS: supabase/migration-notes/1265-outfit-versions.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1264-wardrobe-versions-outfits-catalogue.generated.sql, which adds
--   hr_outfits.roles (the weapon roles a look has a version for, null = every role's; src/data/hunt-outfits.js OUTFIT_VERSIONS). Applied
--   as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: none (no engine module reads a look).
--   CLIENT: src/shell/windows/wardrobe.js and the Character > Outfit tab grey a look with no version for the hero's role and say why; the
--   World draws the role's default outfit for a worn look with no version for the role (src/data/hunt-outfits.js outfitSprite).
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
--   hr_outfit_set RESTATED from 2027-03-05-hero-colors.sql's image (§0 pins it) + ONE refusal: a look whose hr_outfits.roles does not
--   hold the hero's role is `no_version` { role, roles }. The role is the SERVER's: hr_role_view(user, slot)->>'id' (the worn weapon and
--   shield, the same function behind the `role` section and the town walker's role), never a client value; a hero with no role read fails
--   safe to refused. A look with no roles (every base outfit) is every role's, as before. Taking a look off (p_outfit null) is never
--   refused. The order of the refusals: unknown_outfit, no_version, not_owned (a look this weapon cannot wear says so before Premium).
--   A worn look is NEVER taken off by a weapon change: it stays saved (player_outfits), hr_outfit_view keeps naming it, and the World draws
--   the role's default for it until the hero holds a weapon it has a version for. No grant, signature, table or section change.
--
-- ── NOT A MONEY SURFACE ─────────────────────────────────────────────────────
--   hr_outfit_set is the free cosmetic verb: it moves no gold, Crown, item, XP or rank, and this change only adds a refusal. So no row on
--   docs/design/redesign/13-security-list.md (the Crowns buy, S-115, is unchanged: an account keeps a look for every hero whatever its role).
--
-- ── COST ────────────────────────────────────────────────────────────────────
--   One hr_role_view a press of a versioned look (primary-key probes: the worn weapon, its catalogue row, the action set), none for a base
--   outfit or a take-off. No settle reads this verb; nothing per tick.
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Re-apply hr_outfit_set from 2027-03-05-hero-colors.sql (§4 there). hr_outfits.roles may stay (nothing else reads it).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_outfits' and column_name = 'roles') then
    raise exception 'PRECONDITION: apply 1264-wardrobe-versions-outfits-catalogue.generated.sql first (hr_outfits.roles)'; end if;
  if to_regprocedure('public.hr_role_view(uuid,integer)') is null or to_regprocedure('public.hr_outfit_owned(uuid,integer)') is null
     or to_regprocedure('public.hr_outfit_view(uuid,integer)') is null or to_regprocedure('public.hr_town_look_touch(uuid,integer)') is null then
    raise exception 'PRECONDITION: a helper this file calls is absent'; end if;
  -- THE PIN: hr_outfit_set is 2027-03-05-hero-colors.sql's image (pre) or this file's own (post, a second apply); anything else is a body
  -- another lane moved, and restating over it would drop that change.
  select md5(prosrc) into v_md5 from pg_proc where oid = 'public.hr_outfit_set(integer,text,jsonb,uuid)'::regprocedure;
  if v_md5 is null or (v_md5 <> '2c05f646faf45552465fa551085443a4' and strpos((select prosrc from pg_proc
        where oid = 'public.hr_outfit_set(integer,text,jsonb,uuid)'::regprocedure), 'OUTFIT-VERSIONS (1265-outfit-versions.sql)') = 0) then
    raise exception 'PIN: hr_outfit_set is neither 2027-03-05-hero-colors.sql''s image nor this file''s (md5 %): re-derive the restatement', v_md5; end if;
end $mig$;

-- ── §1 THE FREE VERB REFUSES A LOOK WITH NO VERSION FOR THE HERO'S ROLE ──────
-- 2027-03-05-hero-colors.sql's body + the no_version refusal (and its v_role).
create or replace function public.hr_outfit_set(p_slot int, p_outfit text, p_colors jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
-- OUTFIT-VERSIONS (1265-outfit-versions.sql): a look is worn only by a hero whose role (the server's, hr_role_view) it has a version for.
declare
  c_verb constant text := 'outfit_set';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_o    public.hr_outfits%rowtype;
  v_role text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if coalesce(p_colors, '{}'::jsonb) <> '{}'::jsonb then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_colors')); end if;
  if p_outfit is not null then
    select * into v_o from public.hr_outfits where outfit_id = p_outfit;
    if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_outfit')); end if;
    -- THE WEAPON VERSIONS: a look drawn with one weapon is worn only by a hero of a role it has a version for; no role read is refused
    if v_o.roles is not null then
      v_role := public.hr_role_view(v_uid, p_slot)->>'id';
      if v_role is null or not (v_role = any (v_o.roles)) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_version', 'role', v_role, 'roles', to_jsonb(v_o.roles))); end if;
    end if;
    if not (p_outfit = any (public.hr_outfit_owned(v_uid, p_slot))) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_owned', 'premium', v_o.premium)); end if;
  end if;
  insert into public.player_outfits (user_id, slot, outfit_id, colors, updated_at)
    values (v_uid, p_slot, p_outfit, '{}'::jsonb, now())
  on conflict (user_id, slot) do update set outfit_id = excluded.outfit_id, colors = '{}'::jsonb, updated_at = now();
  perform public.hr_town_look_touch(v_uid, p_slot);
  v_r := jsonb_build_object('ok', true, 'outfit', public.hr_outfit_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;
-- the grant as before (create or replace keeps it; restated so the file stands alone)
revoke execute on function public.hr_outfit_set(int, text, jsonb, uuid) from public, anon, service_role;
grant  execute on function public.hr_outfit_set(int, text, jsonb, uuid) to authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: the verb is the signed-in client's alone, SECURITY DEFINER with a pinned search_path, on the client baseline; the
--     hygiene detector quiet.
-- (b) A TANK (a fresh hero: sword and shield), Premium on: a base outfit and a tank look are worn; a staff look is no_version naming the
--     hero's role and the look's roles, and nothing moved (the worn look, the key).
-- (c) THE SAME HERO WITH A STAFF (a healer): the tank look stays SAVED (hr_outfit_view still names it) and is now no_version; the staff
--     look and a base outfit are worn; taking the look off is never refused.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2126501';
  v    jsonb; v_txt text; v_role text;
  v_tank text; v_staff text; v_staff_item text; v_n int;
begin
  -- (a) THE SURFACE
  v_txt := 'public.hr_outfit_set(integer,text,jsonb,uuid)';
  if not has_function_privilege('authenticated', v_txt, 'execute') then raise exception '1265 §4(a): the signed-in client cannot run %', v_txt; end if;
  foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
      raise exception '1265 §4(a): % can execute %', v_role, v_txt; end if;
  end loop;
  if not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated' and b.proname = 'hr_outfit_set'
                  and b.identity_args = pg_get_function_identity_arguments(v_txt::regprocedure)) then
    raise exception '1265 §4(a): % is not on the client baseline with its exact identity', v_txt; end if;
  if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
     or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%') then
    raise exception '1265 §4(a): % is not SECURITY DEFINER with a pinned search_path', v_txt; end if;
  perform public.hr_assert_grant_hygiene(true);
  select min(outfit_id) into v_tank from public.hr_outfits where roles = '{tank}';
  select min(outfit_id) into v_staff from public.hr_outfits where roles @> '{healer}' and not roles @> '{tank}';
  select min(w.item_id) into v_staff_item from public.hr_hunt_weapons w where w.weapon_type = 'staff';
  if v_tank is null or v_staff is null or v_staff_item is null then
    raise exception '1265 §4: no tank look, staff look or staff to probe with (%, %, %)', v_tank, v_staff, v_staff_item; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1265 outfit-versions probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1265 §4: hr_create_character(0) refused: %', v; end if;
    update public.player_state set premium_until = now() + interval '1 day' where user_id = c_u and slot = 0;
    if public.hr_role_view(c_u, 0)->>'id' is distinct from 'tank' then
      raise exception '1265 §4: the probe hero is not a tank: %', public.hr_role_view(c_u, 0); end if;

    -- (b) A TANK
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_outfit_set(0, 'druid', '{}'::jsonb, gen_random_uuid());
    if v->>'ok' <> 'true' or v #>> '{outfit,worn}' is distinct from 'druid' then raise exception '1265 §4(b): a base outfit answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_outfit_set(0, v_tank, '{}'::jsonb, gen_random_uuid());
    if v->>'ok' <> 'true' or v #>> '{outfit,worn}' is distinct from v_tank then raise exception '1265 §4(b): the tank look answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    select count(*) into v_n from public.player_intents where user_id = c_u;
    v := public.hr_outfit_set(0, v_staff, '{}'::jsonb, gen_random_uuid());
    if v->>'error' is distinct from 'no_version' or v->>'role' is distinct from 'tank' or not (v->'roles' ? 'healer') then
      raise exception '1265 §4(b): a staff look on a tank answered %', v; end if;
    if (select outfit_id from public.player_outfits where user_id = c_u and slot = 0) is distinct from v_tank
       or (select count(*) from public.player_intents where user_id = c_u) <> v_n then
      raise exception '1265 §4(b): a refused look moved the worn look or claimed a key'; end if;

    -- (c) THE SAME HERO WITH A STAFF
    delete from public.player_equipment where user_id = c_u and slot = 0 and equip_slot = 'shield';
    update public.player_equipment set item_id = v_staff_item where user_id = c_u and slot = 0 and equip_slot = 'weapon';
    if not found then insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (c_u, 0, 'weapon', v_staff_item); end if;
    if public.hr_role_view(c_u, 0)->>'id' is distinct from 'healer' then
      raise exception '1265 §4(c): a staff does not make the probe a healer: %', public.hr_role_view(c_u, 0); end if;
    if public.hr_outfit_view(c_u, 0)->>'worn' is distinct from v_tank then
      raise exception '1265 §4(c): a weapon change took the worn look off: %', public.hr_outfit_view(c_u, 0); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_outfit_set(0, v_tank, '{}'::jsonb, gen_random_uuid());
    if v->>'error' is distinct from 'no_version' or v->>'role' is distinct from 'healer' then raise exception '1265 §4(c): a tank look on a healer answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_outfit_set(0, v_staff, '{}'::jsonb, gen_random_uuid());
    if v->>'ok' <> 'true' or v #>> '{outfit,worn}' is distinct from v_staff then raise exception '1265 §4(c): the staff look on a healer answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_outfit_set(0, 'knight', '{}'::jsonb, gen_random_uuid());
    if v->>'ok' <> 'true' then raise exception '1265 §4(c): a base outfit on a healer answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_outfit_set(0, null, '{}'::jsonb, gen_random_uuid());
    if v->>'ok' <> 'true' or v #>> '{outfit,worn}' is not null then raise exception '1265 §4(c): taking the look off answered %', v; end if;
    raise exception using errcode = 'HRG99', message = '1265 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.player_outfits where user_id = c_u) then
    raise exception '1265 §4: LEAKED a probe row'; end if;
  raise notice '1265-outfit-versions: hr_outfit_set refuses no_version on the server''s role; all green';
end $chk$;
