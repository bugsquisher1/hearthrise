-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1570-mounts-seen.sql — OTHERS SEE A HERO'S MOUNT: THE TOWN LOOK CARRIES THE ONE IT RIDES (backlog Brief 5, 2026-12-22).
--
-- STATUS: supabase/migration-notes/1570-mounts-seen.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1569-mounts.sql (hero_mount_pick, the `mounts` switch). One transaction by the apply tool; never begin/commit here.
--   EDGE: none. CLIENT: either order (src/session/town-presence.js walkerOf reads `mount`; a client that does not draws a hero on foot).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   hr_town_look(user, slot)   + 'mount': the mount the hero rides, null when none or while the switch is off for its account. The look is
--       cached on the town body and read again after 60 s (2027-01-28-town-stands.sql), so another player sees a new pick within the minute.
--   The body is otherwise 1104-weapon-glow-seen.sql's verbatim (§0 pins it). Nothing new is granted; it stays owner-only. The party's seats do
--   NOT carry it: a mount is never on the battlefield.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   None that moves value: a catalogue word of a row only the 1569 verbs write. COST: one switch read, and one PK read while it is on, a look read.
-- ── ROLLBACK ── restate the body at 1104-weapon-glow-seen.sql's image. No table moves.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hero_mount_pick') is null then raise exception 'PRECONDITION: apply 1569-mounts.sql first (hero_mount_pick)'; end if;
  v_md5 := md5(regexp_replace(pg_get_functiondef('public.hr_town_look(uuid,integer)'::regprocedure), '[[:space:]]+', ' ', 'g'));
  if v_md5 not in ('ce100740da291236b939d65a133511a6', '02f9e1ecba67e4c9fcfeb608fe54569d') then
    raise exception 'PIN: hr_town_look is neither 1104''s image nor this file''s: md5 % - another file moved it', v_md5; end if;
end $mig$;

-- ── §1 THE TOWN LOOK ─────────────────────────────────────────────────────────
create or replace function public.hr_town_look(p_user uuid, p_slot int)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object(
           'name', left(public.hr_character_name(p_user, p_slot), 24),
           'level', public.hr_level_of(p_user, p_slot),
           'role', public.hr_role_view(p_user, p_slot)->>'id',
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
$fn$;
revoke execute on function public.hr_town_look(uuid, integer) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- The body is this file's image and owner-only; a hero's mount reads null, then the picked one with the switch on, null again with it off.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000a2157001';
  v jsonb; v_m text; v_role text;
begin
  if md5(regexp_replace(pg_get_functiondef('public.hr_town_look(uuid,integer)'::regprocedure), '[[:space:]]+', ' ', 'g')) <> '02f9e1ecba67e4c9fcfeb608fe54569d' then
    raise exception '1570 §4: hr_town_look is not at this file''s image'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_town_look(uuid,integer)', 'execute') then raise exception '1570 §4: % can execute hr_town_look', v_role; end if;
  end loop;
  select c.mount into v_m from public.hr_mounts c order by c.ordinal limit 1;
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1570 mounts-seen probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1570 §4: hr_create_character(0) refused: %', v; end if;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_u] where switch_id = 'mounts';
    if jsonb_typeof(public.hr_town_look(c_u, 0)->'mount') <> 'null' then raise exception '1570 §4: a hero with no mount reads one'; end if;
    insert into public.account_mounts (user_id, mount, price, slot) values (c_u, v_m, 1, 0);
    insert into public.hero_mount_pick (user_id, slot, mount) values (c_u, 0, v_m);
    if public.hr_town_look(c_u, 0)->>'mount' is distinct from v_m then raise exception '1570 §4: the ridden mount reads %', public.hr_town_look(c_u, 0)->'mount'; end if;
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'mounts';
    if jsonb_typeof(public.hr_town_look(c_u, 0)->'mount') <> 'null' then raise exception '1570 §4: a closed switch still shows a mount'; end if;
    raise exception using errcode = 'HRG99', message = '1570 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.account_mounts where user_id = c_u) then
    raise exception '1570 §4: LEAKED a probe row'; end if;
end $chk$;
