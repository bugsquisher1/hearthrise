-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1275-mod-force-rename-heroes.sql — A FORCED RENAME CHANGES THE NAME OTHER PLAYERS SEE
-- (lane/moderation-reports, backend-architect, 2026-12-17; audit 2026-12-17 db item 1).
--
-- Since 2026-10-25 a hero's name is its character_names row (hr_character_name), and every surface another player reads derives it
-- live from there: chat and whispers (hr_chat_row, hr_whisper_row), friends, the clan and the Market's "reserved for" (hr_social_name),
-- the party and Inspect, and the boards (leaderboard_ranked at its refresh). hr_mod_force_rename (2026-10-11) still rewrote only the
-- profile's display name, which none of those read once a hero is named: a forced rename changed nothing anyone saw.
--
--   hr_mod_placeholder(seed)                         NEW, owner-only. The first free `Adventurer-NNNN` (never a hero's, an account's or
--                                                    a profile's), a deterministic start per seed, under one lock.
--   hr_mod_force_rename(user, reason, slot = null)   RESTATED, owner-only (the 2-argument form is dropped; a 2-argument call still
--                                                    binds). One hero (slot) or every hero of the account (null): each hero's name
--                                                    row becomes a placeholder, which releases the old canonical, and each old name's
--                                                    fold is held (hr_name_holds: nobody claims it again, its owner included). The
--                                                    account's own display name is replaced and flagged too when every hero is named,
--                                                    when it is the same name, or when a named hero showed it (no row of its own). One
--                                                    ledger row (kind moderation_rename: the slots, the placeholders, md5s of the old
--                                                    canonicals and the reason; never an old name). A hero in a hunt is renamed too
--                                                    (the name is all that moves). The boards refresh. IDEMPOTENT: a second call finds
--                                                    every hero already on a placeholder and answers `already` with no row written.
--   hr_hero_rename_quote(user, slot)                 RESTATED: a hero on a placeholder quotes {moderated: true, price: 0, available}
--                                                    (the `rename` section): the Characters window opens its free rename on it.
--   hr_character_name_set(slot, name, key)           RESTATED: the free name is the first name OR the one replacing a moderator's
--                                                    placeholder; any other named hero is still refused already_named (the paid rename
--                                                    is hr_hero_rename, which a placeholder hero can't use: its quote price is 0). The
--                                                    account's display name, when it wears a placeholder and is flagged, takes the new
--                                                    name and the flag clears.
-- The placeholder shape is reserved for players (hr_validate_display_name answers `reserved`), so only this file's verbs assign one.
--
-- LOCK ORDER: every hero's lock (hr_hunt_lock, ascending slot) before the account's name lock (hashtext('hr_display_name'), user), as
-- hr_character_name_set takes them, so a forced rename and the player's own free name never wait on each other in a circle.
-- Stored chat names (chat_messages.from_name, chat_whispers.*_name) are append-only and never shown: every read derives the name live.
--
-- STATUS: supabase/migration-notes/1275-mod-force-rename-heroes.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. A second apply is byte-identical.
-- No client grant moves (hr_character_name_set stays the authenticated door it was). EDGE: none.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS: the three bodies restated are the chain's, or this file's ──
do $pre$
declare v_md5 text;
begin
  if to_regclass('public.character_names') is null or to_regclass('public.hr_name_holds') is null or to_regclass('public.display_names') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_leaderboard_refresh(boolean)') is null
     or to_regprocedure('public.hr_validate_display_name(text)') is null or to_regprocedure('public.hr_name_held_by_other(uuid,integer,text)') is null then
    raise exception 'PRECONDITION: the character names, the name holds, hr_hunt_lock, the boards'' refresh or the name rules are absent'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_character_name_set(integer,text,uuid)');
  if v_md5 is distinct from 'ce0156796ba67ad2d5df35e7760079fd' and v_md5 is distinct from '5664de7b1bdc61ed607ef3bb68fe1ba4' then
    raise exception 'PIN: hr_character_name_set is neither 2026-12-04-hero-rename.sql''s image nor this file''s - md5 %', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hero_rename_quote(uuid,integer)');
  if v_md5 is distinct from '96a877ac7850cc75200a39dbac142bf7' and v_md5 is distinct from '2c1c9b4dc68f83dcd4395d40dc895edb' then
    raise exception 'PIN: hr_hero_rename_quote is neither 2026-12-04-hero-rename.sql''s image nor this file''s - md5 %', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_mod_force_rename(uuid,text)');
  if v_md5 is not null and v_md5 is distinct from 'd50e4fdf7fe7ee5a42595747efe283cf' then
    raise exception 'PIN: hr_mod_force_rename(uuid,text) is not 2026-10-11-name-moderation.sql''s image - md5 %', v_md5; end if;
end $pre$;

-- ── §1 THE PLACEHOLDER: a name no hero, account or profile wears ──
create or replace function public.hr_name_moderated(p_name text)
returns boolean language sql immutable set search_path = pg_catalog as $fn$
  -- The moderator's placeholder (hr_mod_placeholder). Players can't choose this shape (hr_validate_display_name: reserved).
  select coalesce(p_name, '') ~ '^Adventurer-[0-9]+$'
$fn$;

create or replace function public.hr_mod_placeholder(p_seed text)
returns text language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_base  int := (hashtext(coalesce(p_seed, ''))::bigint & 2147483647)::int % 9000;
  v_try   int := 0;
  v_place text;
  v_canon text;
begin
  -- ONE LOCK FOR EVERY PLACEHOLDER: two forced renames never pick the same free number.
  perform pg_advisory_xact_lock(hashtext('hr_mod_placeholder'));
  loop
    v_place := 'Adventurer-' || case when v_try < 9000 then (1000 + (v_base + v_try) % 9000)::text else (10000 + v_try - 9000)::text end;
    v_canon := public.hr_canon_display_name(v_place);
    exit when not exists (select 1 from public.character_names n where n.canonical = v_canon)
          and not exists (select 1 from public.display_names d where d.canonical = v_canon)
          and not exists (select 1 from public.profiles pr where pr.display_name = v_place);
    v_try := v_try + 1;
    if v_try > 20000 then raise exception 'hr_mod_placeholder: no free placeholder'; end if;
  end loop;
  return v_place;
end $fn$;

-- ── §2 THE FORCED RENAME: every name another player reads ──
drop function if exists public.hr_mod_force_rename(uuid, text);
create or replace function public.hr_mod_force_rename(p_user uuid, p_reason text, p_slot int default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_reason  text := left(btrim(coalesce(p_reason, '')), 200);
  v_prof    public.profiles%rowtype;
  v_slots   int[];
  v_s       int;
  v_row     public.character_names%rowtype;
  v_had     boolean;
  v_place   text;
  v_fold    text;
  v_folds   text[] := '{}';
  v_hashes  text[] := '{}';
  v_done    int[] := '{}';
  v_names   jsonb := '{}';
  v_shown   boolean := false;   -- a targeted hero with no name row of its own showed the account's display name
  v_pplace  text;
  v_ledger  bigint;
begin
  if p_user is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  if length(v_reason) < 3 then return jsonb_build_object('ok', false, 'error', 'reason_required'); end if;
  if p_slot is not null and (p_slot < 0 or p_slot > 5) then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not exists (select 1 from public.profiles where id = p_user) then return jsonb_build_object('ok', false, 'error', 'no_profile'); end if;
  select coalesce(array_agg(ps.slot order by ps.slot), '{}') into v_slots
    from public.player_state ps where ps.user_id = p_user and (p_slot is null or ps.slot = p_slot);
  if p_slot is not null and cardinality(v_slots) = 0 then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;

  -- LOCK ORDER: each hero (ascending), then the account's name.
  foreach v_s in array v_slots loop perform public.hr_hunt_lock(p_user, v_s); end loop;
  perform pg_advisory_xact_lock(hashtext('hr_display_name'), hashtext(p_user::text));
  select * into v_prof from public.profiles where id = p_user for update;

  -- EACH HERO: its own name row becomes a placeholder (the old canonical is released by the same update); its old name is held.
  foreach v_s in array v_slots loop
    select * into v_row from public.character_names where user_id = p_user and slot = v_s for update;
    v_had := found;
    continue when v_had and public.hr_name_moderated(v_row.name);
    if not v_had then v_shown := true; end if;
    v_place := public.hr_mod_placeholder(p_user::text || ':' || v_s::text);
    if v_had then
      v_fold := public.hr_name_fold(v_row.name);
      if v_fold ~ '^[a-z]+$' then
        insert into public.hr_name_holds (fold, user_id) values (v_fold, p_user) on conflict (fold) do nothing;
        v_folds := v_folds || v_fold;
      end if;
      v_hashes := v_hashes || md5(coalesce(v_row.canonical, ''));
      update public.character_names set name = v_place, canonical = public.hr_canon_display_name(v_place), updated_at = now()
       where user_id = p_user and slot = v_s;
    else
      insert into public.character_names (user_id, slot, name, canonical, updated_at)
        values (p_user, v_s, v_place, public.hr_canon_display_name(v_place), now());
    end if;
    v_done := v_done || v_s;
    v_names := v_names || jsonb_build_object(v_s::text, v_place);
  end loop;

  -- THE ACCOUNT'S DISPLAY NAME (the town, the Hearthfind crier, an unnamed hero's fallback): replaced and flagged when every hero is
  -- moderated, when a targeted hero showed it, or when it is one of the names taken back.
  if v_prof.display_name is not null and not public.hr_name_moderated(v_prof.display_name)
     and (p_slot is null or v_shown or public.hr_name_fold(v_prof.display_name) = any (v_folds)) then
    v_fold := public.hr_name_fold(v_prof.display_name);
    if v_fold ~ '^[a-z]+$' then
      insert into public.hr_name_holds (fold, user_id) values (v_fold, p_user) on conflict (fold) do nothing;
    end if;
    v_hashes := v_hashes || md5(public.hr_canon_display_name(v_prof.display_name));
    v_pplace := public.hr_mod_placeholder(p_user::text || ':account');
    if exists (select 1 from public.display_names where user_id = p_user) then
      update public.display_names set canonical = public.hr_canon_display_name(v_pplace), name = v_pplace, claimed_at = now()
       where user_id = p_user;
    else
      insert into public.display_names (canonical, user_id, name) values (public.hr_canon_display_name(v_pplace), p_user, v_pplace);
    end if;
    -- (hr_name_restamp carries it to the account's stored chat stamps)
    update public.profiles set display_name = v_pplace, name_state = 'flagged', must_rename = true, updated_at = now()
     where id = p_user;
  end if;

  -- IDEMPOTENT: nothing left to take back.
  if cardinality(v_done) = 0 and v_pplace is null then
    return jsonb_build_object('ok', true, 'already', true, 'user', p_user, 'slots', to_jsonb(v_slots));
  end if;

  -- ONE LEDGER ROW, on the first hero taken back (slot 0 when only the account's name was).
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
  values (p_user, coalesce(v_done[1], 0), 'moderation_rename', 'moderation_rename',
          jsonb_build_object('reason', v_reason, 'slots', to_jsonb(v_done), 'placeholders', v_names, 'account', v_pplace,
                             'old_canon_hashes', to_jsonb(v_hashes)))
  returning id into v_ledger;

  perform public.hr_leaderboard_refresh(true);
  return jsonb_build_object('ok', true, 'user', p_user, 'slots', to_jsonb(v_done), 'placeholders', v_names, 'account', v_pplace,
                            'ledger_id', v_ledger);
end $fn$;

-- ── §3 THE `rename` SECTION: a hero on a placeholder renames free ──
create or replace function public.hr_hero_rename_quote(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare r public.hr_hero_rename_rule%rowtype; v_lv int; v_n int; v_hunt boolean;
begin
  select * into r from public.hr_hero_rename_rule where id;
  if not found or not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  v_n := (select count(*) from public.player_ledger l
           where l.user_id = p_user and l.slot = p_slot and l.kind = 'shop' and l.intent like 'hero\_rename:%'
             and l.at >= public.hr_utc_day_start(now()))::int;
  -- MODERATED (1275-mod-force-rename-heroes.sql): a Game Master took this name back; the next one is free (hr_character_name_set).
  if exists (select 1 from public.character_names n where n.user_id = p_user and n.slot = p_slot and public.hr_name_moderated(n.name)) then
    return jsonb_build_object('moderated', true, 'price', 0, 'level', v_lv, 'per_day', r.per_day, 'today', v_n, 'available', true, 'why', null);
  end if;
  v_hunt := exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null);
  return jsonb_build_object('price', r.base + r.per_level * v_lv, 'level', v_lv, 'per_day', r.per_day, 'today', v_n,
    'available', not v_hunt and v_n < r.per_day,
    'why', case when v_hunt then 'hunt_open' when v_n >= r.per_day then 'renamed_today' end);
end $$;

-- ── §4 THE FREE NAME: the first one, or the one replacing a placeholder ──
create or replace function public.hr_character_name_set(p_slot int, p_name text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
-- FIRST-NAME-ONLY (2026-12-04-hero-rename.sql): an unnamed character claims its first name here,
-- free. A named one is refused already_named; a change of name is hr_hero_rename, paid in gold.
-- MODERATED (1275-mod-force-rename-heroes.sql): a hero on a Game Master's placeholder names itself here too, free, once.
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ok jsonb; v_name text; v_canon text; v_cur text; v_had boolean;
  v_prof public.profiles%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('character_name_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_ok := public.hr_validate_display_name(p_name);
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

-- ── §5 GRANTS: the moderator's verbs are owner-only; the free name stays the one authenticated door it was ──
do $grants$
declare v_role text; v_fn text;
begin
  foreach v_fn in array array['public.hr_mod_force_rename(uuid,text,integer)', 'public.hr_mod_placeholder(text)',
                              'public.hr_hero_rename_quote(uuid,integer)', 'public.hr_name_moderated(text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_fn);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_fn, v_role); end if;
    end loop;
  end loop;
  revoke all on function public.hr_character_name_set(integer, text, uuid) from public, anon, service_role;
  grant execute on function public.hr_character_name_set(integer, text, uuid) to authenticated;
end $grants$;
comment on function public.hr_mod_force_rename(uuid, text, integer) is
  '1275-mod-force-rename-heroes.sql: a moderator takes back one hero''s name (slot) or every hero''s (null), and the account''s display '
  'name where it shows. Placeholders, holds, one ledger row, the boards refreshed. Idempotent. Owner-only (tools/moderate-name.mjs).';

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
-- (a) the grants: the moderator's verbs owner-only, the 2-argument form gone, the free name authenticated-only
-- (b) ONE HERO: A's slot 0 (its name also A's display name) is taken back. What ANOTHER player reads names the placeholder: the chat line
--     (hr_chat_row), the whisper both ways (hr_whisper_row: from A's hero, to A's account), friends/clan/Market (hr_social_name), the
--     board (leaderboard_ranked). A's slot 1 keeps its name. The old name is refused to B (held), the old canonical is free of the row.
--     One ledger row naming no old name; the account's display name replaced and flagged.
-- (c) IDEMPOTENT: the same call again answers `already` and writes nothing.
-- (d) THE PROMPT: the `rename` section says moderated, price 0, available; the paid verb refuses the placeholder hero (no gold moves).
-- (e) THE FREE NAME: A names slot 0 again, free; the account's name follows and the flag clears; a second free name is already_named;
--     the held name is refused to A as well.
-- (f) EVERY HERO: the null-slot call takes back slot 1 too, one more ledger row.
-- (g) zero leak.
do $chk$
declare
  c_a   constant uuid := '000000c0-0000-4000-a000-0000d1275001';
  c_b   constant uuid := '000000c0-0000-4000-a000-0000d1275002';
  c_dye constant jsonb := '{"head":2,"body":3,"legs":0,"feet":1}'::jsonb;
  v jsonb; v_n0 text; v_n1 text; v_n2 text; v_nb text; v_p0 text; v_role text; v_i int;
  v_m public.chat_messages; v_w public.chat_whispers;
begin
  -- (a)
  if to_regprocedure('public.hr_mod_force_rename(uuid,text)') is not null then raise exception 'VERIFY(a): the 2-argument force rename is still there'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_mod_force_rename(uuid,text,integer)', 'execute')
       or has_function_privilege(v_role, 'public.hr_mod_placeholder(text)', 'execute')
       or has_function_privilege(v_role, 'public.hr_hero_rename_quote(uuid,integer)', 'execute') then
      raise exception 'VERIFY(a): % can run a moderator''s verb or the quote', v_role; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_character_name_set(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_character_name_set(integer,text,uuid)', 'execute') then
    raise exception 'VERIFY(a): hr_character_name_set is not the authenticated door'; end if;
  -- Probe names the rules accept and nobody holds.
  for v_i in 1..4 loop
    loop
      v_nb := 'Mq' || translate(substr(md5(gen_random_uuid()::text), 1, 8), '0123456789', 'ghijklmnop');
      exit when coalesce(public.hr_validate_display_name(v_nb)->>'ok', '') = 'true'
        and v_nb is distinct from v_n0 and v_nb is distinct from v_n1 and v_nb is distinct from v_n2
        and not public.hr_name_held_by_other('00000000-0000-0000-0000-000000000000'::uuid, -1, public.hr_canon_display_name(v_nb));
    end loop;
    if v_i = 1 then v_n0 := v_nb; elsif v_i = 2 then v_n1 := v_nb; elsif v_i = 3 then v_n2 := v_nb; end if;
  end loop;
  begin
    insert into auth.users (id) values (c_a), (c_b) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_a), (c_b) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '1275 §6 probe'), (c_b, '1275 §6 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_create_hero(0, v_n0, c_dye, gen_random_uuid(), 'club');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): A''s first hero answered %', v; end if;
    v := public.hr_create_hero(1, v_n1, c_dye, gen_random_uuid(), 'healer');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): A''s second hero answered %', v; end if;
    update public.profiles set display_name = v_n0 where id = c_a;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_create_hero(0, v_nb, c_dye, gen_random_uuid(), 'club');
    perform set_config('request.jwt.claim.sub', '', true);
    -- (b) ONE HERO
    v := public.hr_mod_force_rename(c_a, 'probe: offensive hero name', 0);
    v_p0 := v->'placeholders'->>'0';
    if coalesce(v->>'ok', '') <> 'true' or not public.hr_name_moderated(v_p0) or v->'slots' <> '[0]'::jsonb then
      raise exception 'VERIFY(b): the forced rename answered %', v; end if;
    v_m.id := gen_random_uuid(); v_m.channel := 'global'; v_m.from_id := c_a; v_m.from_slot := 0; v_m.from_name := v_n0;
    v_m.body := 'probe'; v_m.created_at := now();
    v_w.id := gen_random_uuid(); v_w.from_id := c_a; v_w.from_slot := 0; v_w.from_name := v_n0; v_w.to_id := c_b; v_w.to_name := v_nb;
    v_w.body := 'probe'; v_w.created_at := now();
    if public.hr_character_name(c_a, 0) <> v_p0 or public.hr_chat_row(v_m)->>'from_name' <> v_p0
       or public.hr_whisper_row(v_w)->>'from_name' <> v_p0 or public.hr_social_name(c_a) <> v_p0 then
      raise exception 'VERIFY(b): another player still reads % (chat %, whisper %, social %)', public.hr_character_name(c_a, 0),
        public.hr_chat_row(v_m)->>'from_name', public.hr_whisper_row(v_w)->>'from_name', public.hr_social_name(c_a); end if;
    v_w.from_id := c_b; v_w.from_slot := 0; v_w.to_id := c_a; v_w.to_name := v_n0;
    if public.hr_whisper_row(v_w)->>'to_name' <> v_p0 then raise exception 'VERIFY(b): a whisper to A still reads %', public.hr_whisper_row(v_w)->>'to_name'; end if;
    if exists (select 1 from public.leaderboard_ranked l where l.user_id = c_a and l.slot = 0 and l.name is distinct from v_p0)
       or not exists (select 1 from public.leaderboard_ranked l where l.user_id = c_a and l.slot = 0) then
      raise exception 'VERIFY(b): the board still names A''s hero %', (select l.name from public.leaderboard_ranked l where l.user_id = c_a and l.slot = 0 limit 1); end if;
    if public.hr_character_name(c_a, 1) <> v_n1 then raise exception 'VERIFY(b): the other hero lost its name'; end if;
    if exists (select 1 from public.character_names where canonical = public.hr_canon_display_name(v_n0)) then
      raise exception 'VERIFY(b): the old canonical is still a row''s'; end if;
    if coalesce(public.hr_validate_display_name(v_n0)->>'ok', '') = 'true' then raise exception 'VERIFY(b): the old name is not held'; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_create_hero(1, v_n0, c_dye, gen_random_uuid(), 'club');
    if coalesce(v->>'ok', '') = 'true' then raise exception 'VERIFY(b): another player took the old name: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    if (select count(*) from public.player_ledger where user_id = c_a and kind = 'moderation_rename') <> 1
       or exists (select 1 from public.player_ledger where user_id = c_a and kind = 'moderation_rename'
                   and (meta::text ilike '%' || v_n0 || '%' or meta::text ilike '%' || v_n1 || '%')) then
      raise exception 'VERIFY(b): the ledger row is missing, doubled or names an old name'; end if;
    if not exists (select 1 from public.profiles where id = c_a and public.hr_name_moderated(display_name) and must_rename and name_state = 'flagged') then
      raise exception 'VERIFY(b): the account''s display name (the same name) was not taken back'; end if;
    -- (c) IDEMPOTENT
    v := public.hr_mod_force_rename(c_a, 'probe: offensive hero name', 0);
    if coalesce(v->>'already', '') <> 'true' or public.hr_character_name(c_a, 0) <> v_p0
       or (select count(*) from public.player_ledger where user_id = c_a and kind = 'moderation_rename') <> 1 then
      raise exception 'VERIFY(c): a second call answered % and wrote again', v; end if;
    -- (d) THE PROMPT
    v := public.hr_state_of(c_a, 0)->'rename';
    if v->>'moderated' is distinct from 'true' or (v->>'price')::bigint <> 0 or v->>'available' is distinct from 'true' then
      raise exception 'VERIFY(d): the rename section reads %', v; end if;
    if public.hr_state_of(c_a, 1)->'rename' ? 'moderated' then raise exception 'VERIFY(d): the named hero reads moderated'; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_hero_rename(0, v_n2, 20000, gen_random_uuid());
    if coalesce(v->>'ok', '') = 'true' or public.hr_character_name(c_a, 0) <> v_p0
       or exists (select 1 from public.player_ledger where user_id = c_a and kind = 'shop') then
      raise exception 'VERIFY(d): the paid rename took the placeholder hero: %', v; end if;
    -- (e) THE FREE NAME
    v := public.hr_character_name_set(0, v_n0, gen_random_uuid());
    if v->>'error' is distinct from 'bad_name' then raise exception 'VERIFY(e): the held name answered %', v; end if;
    v := public.hr_character_name_set(0, v_n2, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or public.hr_character_name(c_a, 0) <> v_n2 then raise exception 'VERIFY(e): the free name answered %', v; end if;
    if not exists (select 1 from public.profiles where id = c_a and display_name = v_n2 and not must_rename and name_state = 'ok') then
      raise exception 'VERIFY(e): the account''s name did not follow'; end if;
    v := public.hr_character_name_set(0, v_nb || 'x', gen_random_uuid());
    if v->>'error' is distinct from 'already_named' then raise exception 'VERIFY(e): a second free name answered %', v; end if;
    if public.hr_state_of(c_a, 0)->'rename' ? 'moderated' then raise exception 'VERIFY(e): the renamed hero still reads moderated'; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    -- (f) EVERY HERO
    v := public.hr_mod_force_rename(c_a, 'probe: every hero', null);
    if coalesce(v->>'ok', '') <> 'true' or not public.hr_name_moderated(public.hr_character_name(c_a, 0))
       or not public.hr_name_moderated(public.hr_character_name(c_a, 1))
       or public.hr_character_name(c_a, 0) = public.hr_character_name(c_a, 1)
       or (select count(*) from public.player_ledger where user_id = c_a and kind = 'moderation_rename') <> 2
       or public.hr_character_name(c_b, 0) <> v_nb then
      raise exception 'VERIFY(f): every hero answered %', v; end if;
    raise exception using errcode = 'HRM75', message = '1275 §6 complete - rolling back';
  exception when sqlstate 'HRM75' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (g)
  if exists (select 1 from public.player_state where user_id in (c_a, c_b)) or exists (select 1 from public.player_ledger where user_id in (c_a, c_b))
     or exists (select 1 from public.hr_name_holds where user_id in (c_a, c_b)) or exists (select 1 from auth.users where id in (c_a, c_b)) then
    raise exception 'VERIFY(g): §6 LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1275-mod-force-rename-heroes: a forced rename reaches every name another player reads, holds the old one, writes one row, is idempotent, and the player names the hero again free; zero leak.';
end $chk$;
