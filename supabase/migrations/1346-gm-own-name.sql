-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1346-gm-own-name.sql — THE GAME MASTER MAY WEAR A STAFF NAME
--   (lane/prelaunch-server, backend-architect, 2026-12-18; Tyler: "GM Tyler" was refused on his own Game Master account; Security S-128).
--
-- STATUS: supabase/migration-notes/1346-gm-own-name.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1341 and 1345 (hr_create_hero is pinned to 1345's body). One transaction by the apply tool; never begin/commit here.
--
-- THE RULE. An account with a row in hr_gm_accounts (hr_gm_walled, the one question 2027-03-13-gm-tools.sql asks) may give its OWN hero a
--   name hr_name_reserved refuses. Everyone else is refused exactly as before; hr_name_reserved and hr_validate_display_name do not change.
-- §1 hr_hero_name_check(user, name), NEW, owner-only: the validator, its `reserved` verdict lifted for that account. Length, characters and
--   the blocked words still apply, and the moderator's Adventurer-1234 shape stays refused to all. Uniqueness is each door's, unchanged.
-- §2 THE DOORS, each restated whole with that one call changed; each passes auth.uid(), which a client cannot set, and refuses a null one
--   first: hr_create_hero, hr_character_name_set (the free name), hr_hero_rename (the paid rename).
--   hr_name_guard (the trigger): a display_names row owned by a Game Master passes, since hr_character_name_set writes the account's name
--   with the hero's after a forced rename. It reads the row's owner, not auth.uid(), so a service_role write is judged the same way.
-- NOT CHANGED: claim_display_name and hr_display_name_available (the account's name, not a hero's) refuse a staff name to all; clan names
--   and tags refuse it to all; hr_create_character takes no name; hr_recruit_company names recruits, but the Game Master's wall
--   (hr_gm_wall_allow) already refuses him that press, so its names keep the plain rule. GRANTS: none move. EDGE, CLIENT: none.
-- GUARD: tests/prelaunch-server.mjs PS-GM. REVERSIBLE: restate the four bodies from the files §0 names; drop hr_hero_name_check.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS ──
do $mig$
declare r record; v_src text;
begin
  if to_regprocedure('public.hr_gm_walled(uuid)') is null then raise exception 'PRECONDITION: 2027-03-13-gm-tools.sql is not applied'; end if;
  for r in select * from (values
    ('public.hr_create_hero(integer,text,jsonb,uuid,text)', '0711f35357df88056104259c510baae5', '1345-hero-slots-recruits.sql'),
    ('public.hr_character_name_set(integer,text,uuid)', '044ea16f0d6a6054979c27c70744aba6', '1325-mod-force-rename-heroes.sql'),
    ('public.hr_hero_rename(integer,text,bigint,uuid)', 'e857b4d6f0143d596df771c8c01b9cfb', '2026-12-04-hero-rename.sql'),
    ('public.hr_name_guard()', '742d7a3a490d54b3b88927fbe1599bbe', '1129-clan-review-d.sql')) t(fn, pin, file) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.fn);
    if v_src is null or (md5(v_src) <> r.pin and strpos(v_src, 'GM-OWN-NAME (1346') = 0) then
      raise exception 'PIN: % is not %''s (%) or this file''s. Re-cut this file.', r.fn, r.file, r.pin; end if;
  end loop;
end $mig$;

-- ── §1 A HERO'S NAME, FOR THIS ACCOUNT ──
create or replace function public.hr_hero_name_check(p_user uuid, p_name text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
-- GM-OWN-NAME (1346-gm-own-name.sql). p_user is the caller the door already verified, never a client's argument.
declare v jsonb := public.hr_validate_display_name(p_name); v_name text; v_canon text;
begin
  if v->>'reason' is distinct from 'reserved' or p_user is null or not public.hr_gm_walled(p_user) then return v; end if;
  -- `reserved` is answered after the length and characters, before the blocked words: those are asked here.
  v_name := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_canon := public.hr_canon_display_name(v_name);
  if regexp_replace(v_canon, '\s+', '', 'g') ~ '^adventurer[0-9]+$' then return v; end if;
  if public.hr_name_blocked(v_name) then return jsonb_build_object('ok', false, 'reason', 'blocked'); end if;
  return jsonb_build_object('ok', true, 'name', v_name, 'canonical', v_canon);
end $fn$;
revoke all on function public.hr_hero_name_check(uuid, text) from public, anon, authenticated, service_role;
do $grants$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_hero_name_check(uuid, text) from %I', v_role); end if;
  end loop;
end $grants$;
comment on function public.hr_hero_name_check(uuid, text) is
  '1346-gm-own-name.sql: the display-name rules for a hero of this account; a Game Master may wear a staff name. Owner-only.';

-- ── §2 THE DOORS (RESTATED WHOLE, GM-OWN-NAME) ──
-- hr_create_hero: from 1345-hero-slots-recruits.sql
create or replace function public.hr_create_hero(p_slot integer, p_name text, p_colors jsonb, p_idem uuid, p_set text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_catalog'
as $function$
declare
  c_verb constant text := 'create_hero';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_ok   jsonb;
  v_name text;
  v_canon text;
  v_bad  text;
  v_created boolean;
begin
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- THE PICK (GR-24): a set of the server's catalogue, never a client list of items (none: the default set, hr_create_character__as).
  if p_set is not null and not exists (select 1 from public.hr_start_kit_lines l where l.kit = 'practice' and l.set_id = p_set) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_set')); end if;
  v_ok := public.hr_hero_name_check(v_uid, p_name);   -- GM-OWN-NAME (1346)
  if coalesce(v_ok->>'ok', '') <> 'true' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_name', 'reason', v_ok->>'reason')); end if;
  v_name := v_ok->>'name'; v_canon := v_ok->>'canonical';
  v_bad := public.hr_base_colors_problem(p_colors);
  if v_bad is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_bad)); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- The cosmetic bucket (20/min); the kit's own 6/hour creation budget is hr_create_character__as's.
  if not public.hr_rpc_gate('outfit') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  perform pg_advisory_xact_lock(hashtextextended('hr_create_hero:' || v_uid::text || ':' || p_slot::text, 0));
  if exists (select 1 from public.character_names where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'already_created')); end if;
  -- HERO-SLOT-RECRUITS (1345-hero-slots-recruits.sql): heroes two to four come in the recruit press (hr_recruit_company, the rules' Level).
  -- A hero made by hand past slot 0 needs the press's mark, so a press never skipped; naming a hero that is already there does not.
  if p_slot > 0 and not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot)
     and not exists (select 1 from public.account_kits k where k.user_id = v_uid and k.grant_key = 'recruits') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'recruits_not_ready',
      'at', (select r.at_level from public.hr_recruit_rules r limit 1))); end if;
  if exists (select 1 from public.character_names n where n.canonical = v_canon)
     or exists (select 1 from public.profiles pr where pr.id <> v_uid and pr.display_name is not null
                  and public.hr_canon_display_name(pr.display_name) = v_canon) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'name_taken')); end if;

  -- ALL OR NOTHING: a name lost to a concurrent claim unwinds the hero and its kit with it.
  begin
    v_r := public.hr_create_character__as(p_slot, p_set);
    if coalesce(v_r->>'ok', '') <> 'true' then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', coalesce(v_r->>'error', 'refused')));
    end if;
    v_created := coalesce((v_r->>'created')::boolean, false);
    insert into public.character_names (user_id, slot, name, canonical, updated_at)
      values (v_uid, p_slot, v_name, v_canon, now());
    insert into public.player_outfits (user_id, slot, outfit_id, colors, base_colors, updated_at)
      values (v_uid, p_slot, null, '{}'::jsonb, p_colors, now())
    on conflict (user_id, slot) do update set base_colors = excluded.base_colors, updated_at = now();
  exception when unique_violation then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'name_taken'));
  end;

  v_r := jsonb_build_object('ok', true, 'slot', p_slot, 'name', v_name, 'created', v_created);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

-- hr_character_name_set: from 1325-mod-force-rename-heroes.sql
create or replace function public.hr_character_name_set(p_slot int, p_name text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
-- FIRST-NAME-ONLY (2026-12-04-hero-rename.sql): an unnamed character claims its first name here,
-- free. A named one is refused already_named; a change of name is hr_hero_rename, paid in gold.
-- MODERATED (1325-mod-force-rename-heroes.sql): a hero on a Game Master's placeholder names itself here too, free, once.
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ok jsonb; v_name text; v_canon text; v_cur text; v_had boolean;
  v_prof public.profiles%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_ok := public.hr_hero_name_check(v_uid, p_name);   -- GM-OWN-NAME (1346)
  if coalesce(v_ok->>'ok', '') <> 'true' then
    return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_name', 'reason', v_ok->>'reason')); end if;
  v_name := v_ok->>'name'; v_canon := v_ok->>'canonical';
  v_verb := 'character_name_set:' || v_canon;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('character_name_set', p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select name into v_cur from public.character_names where user_id = v_uid and slot = p_slot for update;
  v_had := found;
  if v_had and not public.hr_name_moderated(v_cur) then
    return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'already_named')); end if;
  if public.hr_name_held_by_other(v_uid, p_slot, v_canon) then
    return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'name_taken')); end if;
  begin
    if v_had then
      update public.character_names set name = v_name, canonical = v_canon, updated_at = now() where user_id = v_uid and slot = p_slot;
    else
      insert into public.character_names (user_id, slot, name, canonical, updated_at) values (v_uid, p_slot, v_name, v_canon, now());
    end if;
  exception when unique_violation then
    return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'name_taken'));
  end;
  -- THE ACCOUNT'S NAME FOLLOWS: an account display name on a placeholder, flagged, takes this name and the flag clears.
  if v_had then
    perform pg_advisory_xact_lock(hashtext('hr_display_name'), hashtext(v_uid::text));
    select * into v_prof from public.profiles where id = v_uid for update;
    if found and v_prof.must_rename and public.hr_name_moderated(v_prof.display_name) then
      begin
        if exists (select 1 from public.display_names where user_id = v_uid) then
          update public.display_names set canonical = v_canon, name = v_name, claimed_at = now() where user_id = v_uid;
        else
          insert into public.display_names (canonical, user_id, name) values (v_canon, v_uid, v_name);
        end if;
        update public.profiles set display_name = v_name, name_state = 'ok', must_rename = false, updated_at = now() where id = v_uid;
      exception when unique_violation then
        null;   -- another account's display name is this one: the account keeps its placeholder, the hero its new name
      end;
    end if;
  end if;
  v_r := jsonb_build_object('ok', true, 'name', v_name);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

-- hr_hero_rename: from 2026-12-04-hero-rename.sql
create or replace function public.hr_hero_rename(p_slot int, p_name text, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_verb constant text := 'hero_rename';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ok jsonb; v_name text; v_canon text;
  v_ver bigint; v_old public.character_names%rowtype; v_q jsonb; v_a jsonb; v_price bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 1 or p_price > 1000000000 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE NAME RULES OF CREATION: length, characters, reserved words, the moderation blocklist.
  v_ok := public.hr_hero_name_check(v_uid, p_name);   -- GM-OWN-NAME (1346)
  if coalesce(v_ok->>'ok', '') <> 'true' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_name', 'reason', v_ok->>'reason')); end if;
  v_name := v_ok->>'name'; v_canon := v_ok->>'canonical';
  v_verb := 'hero_rename:' || v_canon;
  -- IDEMPOTENCY per (key, intent, slot): a replay answers the first call's result and charges nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE HERO'S LOCK (its advisory key, its row, its open session): the quote below reads the hunt and
  -- the day's renames under it.
  perform public.hr_hunt_lock(v_uid, p_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_old from public.character_names where user_id = v_uid and slot = p_slot;
  if v_old.user_id is null then
    -- The first name is free (hr_create_hero, hr_character_name_set): nothing to change, nothing to charge.
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_named')); end if;
  if v_old.name = v_name then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'same_name')); end if;
  if public.hr_name_held_by_other(v_uid, p_slot, v_canon) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'name_taken')); end if;
  v_q := public.hr_hero_rename_quote(v_uid, p_slot);
  if v_q is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  -- NOT IN A HUNT (hunt_open), NOT TWICE A DAY (renamed_today): the quote's one rule, read under the lock.
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'rename', v_q)); end if;
  v_price := (v_q->>'price')::bigint;
  if v_price <> p_price then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'rename', v_q)); end if;
  -- THE PAYMENT AND THE NAME, ALL OR NOTHING: a name lost to another hero's concurrent claim (the
  -- unique canonical index) unwinds the charge, its ledger row and the intent claim.
  begin
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_price,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'hero_rename', 'from', v_old.name, 'to', v_name,
                                                                      'level', (v_q->>'level')::int, 'gold', v_price))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false)); end if;
    -- The old canonical is released by this same update (the unique index holds one row per canonical).
    update public.character_names set name = v_name, canonical = v_canon, updated_at = now()
     where user_id = v_uid and slot = p_slot;
  exception when unique_violation then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'name_taken'));
  end;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'name', v_name, 'from', v_old.name, 'gold', -v_price,
                            'rename', public.hr_hero_rename_quote(v_uid, p_slot));
end $$;

-- hr_name_guard: from 1129-clan-review-d.sql
create or replace function public.hr_name_guard()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- display_names and clans both carry the player-visible text in `name`.
  -- CHARSET FIRST (Security #2): the display-name ASCII rule, for clans too.
  -- Outside it the fold cannot see (small caps, script g, Lisu, Armenian, RTL
  -- overrides that reverse the rendering, zero-width characters that make two
  -- identical-looking names distinct). One space between words, never two.
  if new.name is null
     or new.name !~ '^[A-Za-z0-9][A-Za-z0-9 _''’.-]*[A-Za-z0-9]$'
     or new.name ~ '  ' then
    raise exception 'name_charset' using errcode = '23514';
  end if;
  if public.hr_name_blocked(new.name) then
    raise exception 'name_blocked' using errcode = '23514';   -- never the name
  end if;
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): no name another player sees reads as staff, whatever path wrote it (the
  -- moderator's Adventurer-1234 passes: it carries no staff word). A clan's tag answers the same words and the reserved tags.
  if public.hr_name_reserved(new.name) then
    -- GM-OWN-NAME (1346): the Game Master's account name follows his hero's (hr_character_name_set); read off the row, so no caller decides it.
    if tg_table_name <> 'display_names' then raise exception 'name_reserved' using errcode = '23514'; end if;
    if not public.hr_gm_walled(new.user_id) then raise exception 'name_reserved' using errcode = '23514'; end if;
  end if;
  if tg_table_name = 'clans' then
    if new.tag is not null and public.hr_name_blocked(new.tag) then
      raise exception 'tag_blocked' using errcode = '23514'; end if;
    if new.tag is not null and public.hr_name_reserved(new.tag, true) then
      raise exception 'tag_reserved' using errcode = '23514'; end if;
  end if;
  return new;
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
do $chk$
declare c_gm constant uuid := gen_random_uuid(); c_u constant uuid := gen_random_uuid(); c_dyes constant jsonb := '{"head":2,"body":3,"legs":0,"feet":1}'::jsonb;
        v jsonb; v_role text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_hero_name_check(uuid,text)', 'execute') then raise exception 'gm-own-name §4: % reads the name rule of an account', v_role; end if;
  end loop;
  begin
    insert into auth.users (id) values (c_gm), (c_u) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_gm), (c_u) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, 'gm-own-name §4 probe'), (c_u, 'gm-own-name §4 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, 'gm-own-name §4 probe');
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.path', '/rpc/hr_create_hero', true);   -- the Game Master's wall reads the door's path
    v := public.hr_create_hero(0, 'GM Probename', c_dyes, gen_random_uuid(), 'club');
    if v->>'reason' is distinct from 'reserved' then raise exception 'gm-own-name §4: a player named GM Probename answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_gm::text, true);
    v := public.hr_create_hero(0, 'Adventurer-1234', c_dyes, gen_random_uuid(), 'club');
    if v->>'reason' is distinct from 'reserved' then raise exception 'gm-own-name §4: the placeholder shape answered %', v; end if;
    v := public.hr_create_hero(0, 'GM Probename', c_dyes, gen_random_uuid(), 'club');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'gm-own-name §4: the Game Master''s hero answered %', v; end if;
    raise exception 'probe_done' using errcode = 'HR001';
  exception when sqlstate 'HR001' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.path', '', true);
  if public.hr_clan_name_fault('GM Probename', 'PIV') is distinct from 'name_reserved' then raise exception 'gm-own-name §4: a clan may read as staff'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'gm-own-name: the Game Master''s own hero may wear a staff name, nobody else''s';
end $chk$;
