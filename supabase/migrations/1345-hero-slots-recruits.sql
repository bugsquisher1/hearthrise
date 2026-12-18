-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1345-hero-slots-recruits.sql — A HERO IS MADE WITH A NAME, AND HEROES TWO TO FOUR COME FROM THE RECRUIT PRESS
--   (lane/prelaunch-server, backend-architect, 2026-12-18; the economy audit; EA Security list S-128).
--
-- STATUS: supabase/migration-notes/1345-hero-slots-recruits.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Restates hr_create_hero whole from 1038-start-kits.sql (pinned in §0).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE PROBLEM. (1) hr_create_character, the door before names, was still the client's to call: it makes a hero with no name that can chat.
--   (2) hr_create_hero made a hero in slots 1 to 3 for a Level 1 account, each with its hero kit, past the Level 5 recruit press.
-- WHAT CHANGES. §1 authenticated loses hr_create_character (the SQL self-checks and the owner keep it); its rows on the client baseline and the GM's door go.
--   §2 hr_create_hero past slot 0 is refused recruits_not_ready (+ the Level) until the account holds the `recruits` mark the press writes.
-- EVERY REAL PATH THAT MAKES A HERO PAST SLOT 0, TRACED:
--   the press            hr_recruit_company makes its heroes through hr_create_character__as after it writes the mark: untouched
--   All characters       an empty slot shows beside heroes only when the server offers no press (src/app/slot-offer.js rowsShown). With four
--                        starter slots the offer is null under four heroes only once the mark exists, so that door still works
--   an empty account     sees one slot, its first: slot 0, untouched. A wiped account: the wipe clears account_kits with the heroes, the same
--   naming an old hero   a hero that is there without a name is named by hr_create_hero: allowed (the row exists)
--   GM                   no GM verb makes a hero. His wall (hr_gm_wall_allow) has always refused him the press, so his heroes two to four were
--                        only ever a direct call to hr_create_hero, which this ends: his account keeps one hero until he is let at the press
-- NOT TOUCHED: heroes already made (production, 2026-12-18: 10 accounts, none unnamed, none with its first hero past slot 0).
-- SURFACE: shrinks. EDGE, CLIENT: none (the client never calls hr_create_character; the refusal code has its words already).
-- GUARD: tests/prelaunch-server.mjs PS-HERO. REVERSIBLE: grant back with its baseline row; restate 1038's hr_create_hero (md5 3723f9aa).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ──
do $mig$
declare v_src text;
begin
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_create_hero(integer,text,jsonb,uuid,text)');
  if v_src is null or to_regclass('public.account_kits') is null or to_regclass('public.hr_recruit_rules') is null
     or (md5(v_src) <> '3723f9aa8468bc447ab69e5eead2cbb3' and strpos(v_src, 'HERO-SLOT-RECRUITS (1345') = 0) then
    raise exception 'PIN: hr_create_hero is not 1038-start-kits.sql''s (3723f9aa) or this file''s. Re-cut this file.'; end if;
end $mig$;

-- ── §1 THE DOOR WITHOUT A NAME ──
revoke execute on function public.hr_create_character(integer) from public, anon, authenticated;
delete from public.hr_client_rpc_baseline where proname = 'hr_create_character';
-- the Game Master's door names only calls a client can make (hr_assert_grant_hygiene gm_door_dead_names)
delete from public.hr_gm_wall_allow where rpc = 'hr_create_character';

-- ── §2 A HERO PAST SLOT 0 NEEDS THE PRESS (RESTATED WHOLE, HERO-SLOT-RECRUITS) ──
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
  v_ok := public.hr_validate_display_name(p_name);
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

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
do $chk$
declare c_u constant uuid := gen_random_uuid(); c_dyes constant jsonb := '{"head":2,"body":3,"legs":0,"feet":1}'::jsonb; v jsonb; v_at int;
begin
  if has_function_privilege('authenticated', 'public.hr_create_character(integer)', 'execute') or has_function_privilege('anon', 'public.hr_create_character(integer)', 'execute') then
    raise exception 'hero-slots-recruits §4: a client still makes a hero with no name'; end if;
  if not has_function_privilege('authenticated', 'public.hr_create_hero(integer,text,jsonb,uuid,text)', 'execute') then
    raise exception 'hero-slots-recruits §4: a player can no longer make a hero'; end if;
  select at_level into v_at from public.hr_recruit_rules;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_u) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'hero-slots-recruits §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_hero(0, 'Slotrule Ana', c_dyes, gen_random_uuid(), 'club');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hero-slots-recruits §4: the first hero answered %', v; end if;
    v := public.hr_create_hero(1, 'Slotrule Bea', c_dyes, gen_random_uuid(), 'club');
    if v->>'error' is distinct from 'recruits_not_ready' or (v->>'at')::int is distinct from v_at
       or (select count(*) from public.player_state where user_id = c_u) <> 1 then raise exception 'hero-slots-recruits §4: a second hero at Level 1 answered %', v; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(v_at) where user_id = c_u;
    v := public.hr_recruit_company(null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.player_state where user_id = c_u) <> 4 then
      raise exception 'hero-slots-recruits §4: the recruit press answered %', v; end if;
    raise exception 'probe_done' using errcode = 'HR001';
  exception when sqlstate 'HR001' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'hero-slots-recruits: a hero has a name, and one past slot 0 needs the recruit press';
end $chk$;
