-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1102-weapon-glow-seen.sql — OTHERS SEE A HERO'S WEAPON GLOW: THE TOWN LOOK AND THE PARTY'S SEATS CARRY THE TIER IT
--   SHOWS (lane/gl3-glow-client, systems-engineer, 2026-11-30; docs/design/redesign/12-targets.md section 9.5a, 11-build-audit.md GL-3).
--
-- STATUS: supabase/migration-notes/1102-weapon-glow-seen.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1101-weapon-glow.sql (hero_weapon_glow_pick). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--   EDGE: none. CLIENT: none has to land first (a client that does not read `glow` draws no glow; GL-3's client reads it:
--   src/session/town-presence.js walkerOf, src/session/party-sections.js partyPeopleOf).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   hr_town_look(user, slot)            + 'glow': the tier the hero shows (hero_weapon_glow_pick.tier), null when none. A town body's look
--       is cached on town_bodies and re-read when older than 60 s (2027-01-28-town-stands.sql), so another player sees a new pick within
--       the minute; the hero's own screen draws it from its envelope at once.
--   hr_social_party_view(user, slot)    + 'glow' on each seat, the same read, so a party hunt draws each member's glow. The plan-cached
--       form 2027-03-05-hero-colors.sql left, one pk read per seat more.
--   Both bodies are otherwise their last images verbatim (§0 pins them). Nothing new is granted; both stay owner-only.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   None that moves value. The tier is a server row (written only by hr_weapon_glow_buy / hr_weapon_glow_pick under the hero lock, its key
--   an owned row), a short word ^[a-z0-9_]{1,32}$; no client text crosses. A glow gives no power.
--
-- ── COST ────────────────────────────────────────────────────────────────────
--   One pk read of hero_weapon_glow_pick (user_id, slot) a look read and a seat; no new row, no new statement a settle.
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────
--   Restate both bodies at their §0 pre-images (2027-02-27-gold-sinks-seams.sql hr_town_look, 2027-03-05-hero-colors.sql
--   hr_social_party_view). No table moves.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.hero_weapon_glow_pick') is null then
    raise exception 'PRECONDITION: apply 1101-weapon-glow.sql first (hero_weapon_glow_pick)'; end if;
  for v_r in select * from (values
    ('public.hr_town_look(uuid,integer)', '4e2d78833019b7001758dd04a1fb60cb', '3ed32003fc09788faf19ceb62d5cc888'),
    ('public.hr_social_party_view(uuid,integer)', 'e8ffd7ccec06a286c7e6c7f34ce481d4', 'ddb7ba78a65c1a168275ba75bd324816')) t(fn, pre, post) loop
    v_md5 := md5(regexp_replace(pg_get_functiondef(v_r.fn::regprocedure), '[[:space:]]+', ' ', 'g'));
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither its pre-image (%) nor this file''s image (%): md5 % - another file moved it', v_r.fn, v_r.pre, v_r.post, v_md5;
    end if;
  end loop;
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
           -- WEAPON-GLOW-SEEN (1102-weapon-glow-seen.sql): the glow tier the hero shows, null when none
           'glow', (select g.tier from public.hero_weapon_glow_pick g where g.user_id = p_user and g.slot = p_slot))
$fn$;
revoke execute on function public.hr_town_look(uuid, integer) from public, anon, authenticated, service_role;

-- ── §2 EVERY SEAT CARRIES ITS HERO'S GLOW ────────────────────────────────────
create or replace function public.hr_social_party_view(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- SOCIAL-PASS: each seat by its own hero's name. HERO-COLORS: and its own four colors, null when none were chosen.
  -- WEAPON-GLOW-SEEN (1102-weapon-glow-seen.sql): and the glow tier it shows, null when none.
  select coalesce((select jsonb_agg(jsonb_build_object('seat', m.seat, 'user', m.user_id, 'slot', m.slot,
                                                       'name', left(public.hr_character_name(m.user_id, m.slot), 24),
                                                       'colors', (select nullif(po.base_colors, '{}'::jsonb) from public.player_outfits po
                                                                   where po.user_id = m.user_id and po.slot = m.slot),
                                                       'glow', (select g.tier from public.hero_weapon_glow_pick g
                                                                 where g.user_id = m.user_id and g.slot = m.slot)) order by m.seat)
                     from public.hunt_party_members m
                    where m.party_id = public.hr_hunt_party_of(p_user, p_slot)), '[]'::jsonb)
  ) as hr_q(v) limit 1);
end
$plc$;
revoke execute on function public.hr_social_party_view(uuid, integer) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: both bodies owner-only, at this file's images.
-- (b) THE LOOK: a hero with no pick reads glow null; with an owned tier shown it reads that tier; picked back to none it reads null again.
-- (c) THE SEATS: two heroes in one party; each seat carries its own hero's glow (one shown, one none), read from either hero.
do $chk$
declare
  c_a  constant uuid := '000000c0-0000-4000-a000-0000a2110201';
  c_b  constant uuid := '000000c0-0000-4000-a000-0000a2110202';
  v    jsonb; v_tier text; v_party uuid; v_txt text; v_role text;
begin
  -- (a) THE SURFACE
  foreach v_txt in array array['public.hr_town_look(uuid,integer)', 'public.hr_social_party_view(uuid,integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_txt, 'execute') then raise exception '1102 §4(a): % can execute %', v_role, v_txt; end if;
    end loop;
  end loop;
  if md5(regexp_replace(pg_get_functiondef('public.hr_town_look(uuid,integer)'::regprocedure), '[[:space:]]+', ' ', 'g')) <> '3ed32003fc09788faf19ceb62d5cc888'
     or md5(regexp_replace(pg_get_functiondef('public.hr_social_party_view(uuid,integer)'::regprocedure), '[[:space:]]+', ' ', 'g')) <> 'ddb7ba78a65c1a168275ba75bd324816' then
    raise exception '1102 §4(a): a body is not at this file''s image'; end if;
  select c.tier into v_tier from public.hr_weapon_glows c order by c.ordinal limit 1;
  if v_tier is null then raise exception '1102 §4: the catalogue holds no gold tier to probe with'; end if;

  begin
    foreach v_txt in array array[c_a::text, c_b::text] loop
      perform set_config('request.jwt.claim.sub', v_txt, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_txt, 'role', 'authenticated')::text, true);
      insert into auth.users (id) values (v_txt::uuid) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_txt::uuid, '1102 weapon-glow-seen probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '1102 §4: hr_create_character(0) refused: %', v; end if;
    end loop;

    -- (b) THE LOOK
    if jsonb_typeof(public.hr_town_look(c_a, 0)->'glow') <> 'null' then
      raise exception '1102 §4(b): a hero with no glow reads %', public.hr_town_look(c_a, 0)->'glow'; end if;
    insert into public.hero_weapon_glows (user_id, slot, tier, paid_in, price, level) values (c_a, 0, v_tier, 'gold', 1, 1);
    insert into public.hero_weapon_glow_pick (user_id, slot, tier) values (c_a, 0, v_tier);
    if public.hr_town_look(c_a, 0)->>'glow' is distinct from v_tier or jsonb_typeof(public.hr_town_look(c_b, 0)->'glow') <> 'null' then
      raise exception '1102 §4(b): the shown tier reads % (the other hero %)', public.hr_town_look(c_a, 0)->'glow', public.hr_town_look(c_b, 0)->'glow'; end if;

    -- (c) THE SEATS
    insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values ('glow_probe', c_a, 0, 2) returning id into v_party;
    insert into public.hunt_party_members (party_id, user_id, slot, seat, weapon_type) values (v_party, c_a, 0, 0, 'sword'), (v_party, c_b, 0, 1, 'bow');
    foreach v_txt in array array[c_a::text, c_b::text] loop
      v := public.hr_social_party_view(v_txt::uuid, 0);
      if jsonb_array_length(v) <> 2 or (v #>> '{0,glow}') is distinct from v_tier or jsonb_typeof(v #> '{1,glow}') <> 'null' then
        raise exception '1102 §4(c): the seats read % from %', v, v_txt; end if;
    end loop;
    delete from public.hero_weapon_glow_pick where user_id = c_a and slot = 0;
    if jsonb_typeof(public.hr_town_look(c_a, 0)->'glow') <> 'null' or jsonb_typeof(public.hr_social_party_view(c_b, 0) #> '{0,glow}') <> 'null' then
      raise exception '1102 §4(b): picked back to none still reads a glow'; end if;
    raise exception using errcode = 'HRG99', message = '1102 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b)) or exists (select 1 from public.player_state where user_id in (c_a, c_b))
     or exists (select 1 from public.hunt_parties where hunt_id = 'glow_probe') then
    raise exception '1102 §4: LEAKED a probe row'; end if;
end $chk$;
