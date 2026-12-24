-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2433-weapon-looks.sql — OTHERS SEE THE NEW WEAPONS' OWN HEROES: A LOOK NAMES THE WEAPON ITS HERO HOLDS (claude/new-weapons, 2026-12-24).
--
-- STATUS: supabase/migration-notes/2433-weapon-looks.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1570-mounts-seen.sql and 1650-friend-marks.sql (the two bodies it restates, md5-pinned), and 2425's role keys. One transaction by the apply
--   tool; never begin/commit here. EDGE: none. CLIENT: either order (a client that does not read `weapon` draws the role's look, as before).
--
-- WHY: a scythe hero is the Reaper and a grimoire hero has her own look (src/data/hunt-outfits.js WEAPON_OUTFIT), but both play a role a hammer or a wand
--   also plays, so a look that says only the role draws the wrong weapon on another player's screen.
-- WHAT: hr_town_look and hr_social_look + 'weapon': hr_role_view's weapon, read once with the role. Both bodies are otherwise 1570's and 1650's verbatim.
--   hr_inspect already names the weapon beside its look. The board's first three rows carry hr_social_look, so they gain it too.
-- NO PLAYER ROW MOVES. EXPLOIT SURFACE: none that moves value; the weapon is on the hero's screen in every hunt and on its profile already.
-- COST: one hr_role_view a look, as before. REVERSIBLE: re-apply 1570's and 1650's bodies.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ─────────────────────────────────────────────
do $mig$
declare r record; v_md5 text;
begin
  for r in select * from (values
    ('public.hr_town_look(uuid,integer)', '02f9e1ecba67e4c9fcfeb608fe54569d', '876eca4e3965fde8f198064595f0b558'),
    ('public.hr_social_look(uuid,integer)', 'fe465cd682c46af2e7d515763d9ec1a5', 'c49baa1ea03371237d0961584d5f3f2e')) p(sig, pre, own) loop
    if to_regprocedure(r.sig) is null then raise exception 'PRECONDITION: % is not here: apply 1570-mounts-seen.sql and 1650-friend-marks.sql first', r.sig; end if;
    v_md5 := md5(regexp_replace(pg_get_functiondef(r.sig::regprocedure), '[[:space:]]+', ' ', 'g'));
    if v_md5 not in (r.pre, r.own) then raise exception 'PIN: % is neither its last image nor this file''s: md5 % - another file moved it', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE TOWN LOOK ─────────────────────────────────────────────────────────
create or replace function public.hr_town_look(p_user uuid, p_slot int)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object(
           'name', left(public.hr_character_name(p_user, p_slot), 24),
           'level', public.hr_level_of(p_user, p_slot),
           'role', r.v->>'id',
           -- WEAPON-LOOKS (2433-weapon-looks.sql): the weapon it holds (hunt-roles.js role key): a scythe and a grimoire have a look of their own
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
                         then (select m.mount from public.hero_mount_pick m where m.user_id = p_user and m.slot = p_slot) end)
    from (select public.hr_role_view(p_user, p_slot) as v) r
$fn$;
revoke execute on function public.hr_town_look(uuid, integer) from public, anon, authenticated, service_role;

-- ── §2 THE LOOK ON A FRIEND, A PROFILE AND A BOARD ───────────────────────────
create or replace function public.hr_social_look(p_user uuid, p_slot integer)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- FRIEND-MARKS (1650-friend-marks.sql): the outfit a hero wears (null: its role's own), its role and its four colors, as the town draws them.
  select jsonb_build_object(
    'outfit', (select po.outfit_id from public.player_outfits po where po.user_id = p_user and po.slot = p_slot
                and po.outfit_id = any (public.hr_outfit_owned(p_user, p_slot))),
    'role', r.v->>'id',
    -- WEAPON-LOOKS (2433-weapon-looks.sql): the weapon it holds, as the town look says it
    'weapon', r.v->>'weapon',
    'colors', (select nullif(po.base_colors, '{}'::jsonb) from public.player_outfits po where po.user_id = p_user and po.slot = p_slot))
    from (select public.hr_role_view(p_user, p_slot) as v) r
$fn$;
revoke execute on function public.hr_social_look(uuid, integer) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel: both looks name the hero's role and weapon as hr_role_view does ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000a2199301';
  v jsonb; v_want jsonb; v_role text; v_fn text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_fn in array array['public.hr_town_look(uuid,integer)', 'public.hr_social_look(uuid,integer)'] loop
      if has_function_privilege(v_role, v_fn, 'execute') then raise exception '2433 §4: % can execute %', v_role, v_fn; end if;
    end loop;
  end loop;
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1993 weapon-looks probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '2433 §4: hr_create_character(0) refused: %', v; end if;
    v_want := public.hr_role_view(c_u, 0);
    if v_want->>'weapon' is null then raise exception '2433 §4: CONTROL: the probe holds nothing: %', v_want; end if;
    for v in select public.hr_town_look(c_u, 0) union all select public.hr_social_look(c_u, 0) loop
      if v->>'role' is distinct from v_want->>'id' or v->>'weapon' is distinct from v_want->>'weapon' then
        raise exception '2433 §4: a look says % %, the hero is %', v->'role', v->'weapon', v_want; end if;
    end loop;
    raise exception using errcode = 'HR993', message = '2433 §4: probe rolled back';
  exception when sqlstate 'HR993' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '2433 §4: LEAKED a probe row'; end if;
end $chk$;
