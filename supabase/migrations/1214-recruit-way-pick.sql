-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1214-recruit-way-pick.sql — EACH RECRUIT FIGHTS THE WAY THE PLAYER PICKS (a Mage may be recruited)
--   (lane/recruit-traits, systems-engineer, 2026-12-11; the newcomer audit's Early Access fail: "Recruit offers no Mage").
--
-- STATUS: supabase/migration-notes/1214-recruit-way-pick.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. RESTATES hr_recruit_company whole
--   (1136-recruit-any-count.sql's body, PINNED in §0) under a new identity. Applied as ONE transaction by the apply tool; never begin/commit
--   here. Ends with its §4 self-check. ON THE EA SECURITY LIST beside 1053 and 1136 (A GRANT: Level XP and the hero kit, once an account).
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- The press made each recruit in a job the server picked (hr_recruit_jobs: tank, healer, ranger, club, in the order the company lacks them),
--   so a player who wanted a Mage beside the first hero could never recruit one, and the Hatchets never either. A first hero is picked from
--   all six ways (hr_create_hero p_set); a recruit now is too, on the same terms.
--
-- ── THE CONTRACT (what changes from 1136; everything else is 1136's, word for word) ─────────────────
-- §1 hr_recruit_company(p_names text[], p_idem uuid, p_sets text[] default null) REPLACES the 2-argument press (dropped; its client baseline
--    row re-pinned with the new identity). p_sets: one entry a recruit in the offer's slot order, each a practice set of the server's own
--    catalogue (hr_start_kit_lines kit 'practice', the rows hr_create_hero's pick is checked against) or null, which keeps the offer's
--    suggested job (hr_recruit_offer's `sets`, unchanged). A set no row names answers bad_set (+ index) before any budget or lock; more
--    entries than recruit_count, or a set past the offer's slots, answers bad_set (+ count) before anything is made.
-- EXPLOIT SURFACE DELTA: none in value. The pick chooses which practice set the server wears on a hero it already makes; every set's kit is
--   the same creation (hr_create_character__as), the hero kit once a slot, the practice items sell for nothing, and a hero made by hand
--   already picks any of them. No gold, item, count or Level is read from the client.
-- COST AT 100x: unchanged (one more array read per press, once an account).
-- REVERSIBILITY: restate 1136-recruit-any-count.sql's 2-argument body and its baseline row; drop this identity.
-- EDGE: none. BROWSER: src/shell/windows/recruits-pane.js (a Way pick per recruit, the server's suggestion first), src/session/recruit-intents.js
--   (p_sets). GUARDS: tests/recruits.mjs RC-WAY, its mutants, and the §4 self-check below.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ──────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  if to_regclass('public.hr_start_kit_lines') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regprocedure('public.hr_recruit_offer(uuid)') is null or to_regprocedure('public.hr_create_character__as(integer,text)') is null then
    raise exception 'PRECONDITION: 1053-recruits.sql / 1136-recruit-any-count.sql (the press) or 1038-start-kits.sql (the sets) is absent'; end if;
  if to_regprocedure('public.hr_recruit_company(text[],uuid)') is not null then
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_recruit_company(text[],uuid)');
    if md5(v_src) <> 'ecd4eaee279eeb3308c31759f2d86400' then
      raise exception 'PIN: hr_recruit_company(text[],uuid) is not 1136-recruit-any-count.sql''s (ecd4eaee). Re-cut this file.'; end if;
  elsif to_regprocedure('public.hr_recruit_company(text[],uuid,text[])') is null then
    raise exception 'PRECONDITION: no recruit press to restate';
  else
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_recruit_company(text[],uuid,text[])');
    if strpos(v_src, 'RECRUIT-WAY-PICK (1214') = 0 then
      raise exception 'PIN: hr_recruit_company(text[],uuid,text[]) is not this file''s. Re-cut this file.'; end if;
  end if;
end $mig$;

-- ── §1 THE PRESS, WITH A WAY FOR EACH RECRUIT ─────────────────────────────────
drop function if exists public.hr_recruit_company(text[], uuid);

create or replace function public.hr_recruit_company(p_names text[] default null, p_idem uuid default null, p_sets text[] default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- RECRUIT-WAY-PICK (1214-recruit-way-pick.sql): each recruit wears the practice set the player picked (as hr_create_hero), else the offer's.
declare
  c_verb   constant text := 'recruit_company';
  v_uid    uuid := auth.uid();
  r        public.hr_recruit_rules%rowtype;
  v_r      jsonb;
  v_ok     jsonb;
  v_offer  jsonb;
  v_first  int;
  v_level  int;
  v_xp     bigint;
  v_base   jsonb;
  v_slot   int;
  v_set    text;
  v_sets   text[] := '{}';
  v_name   text;
  v_canon  text;
  v_names  text[] := '{}';
  v_canons text[] := '{}';
  v_heroes jsonb := '[]'::jsonb;
  v_i      int;
  v_n      int;
  v_make   int;
  v_msg    text;
  v_det    text;
begin
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  select * into r from public.hr_recruit_rules;
  if not found then return jsonb_build_object('ok', false, 'error', 'recruits_taken'); end if;

  -- THE NAMES, before any budget or lock: a malformed request never costs the honest player's allowance.
  if p_names is not null and (coalesce(array_ndims(p_names), 1) <> 1 or cardinality(p_names) > r.recruit_count) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_names', 'count', r.recruit_count)); end if;
  for v_i in 1 .. r.recruit_count loop
    v_name := nullif(btrim(coalesce(p_names[v_i], '')), '');
    if v_name is null then
      v_names := array_append(v_names, null::text); v_canons := array_append(v_canons, null::text); continue;
    end if;
    v_ok := public.hr_validate_display_name(v_name);
    if coalesce(v_ok->>'ok', '') <> 'true' then
      return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_name', 'index', v_i - 1, 'reason', v_ok->>'reason')); end if;
    if (v_ok->>'canonical') = any (array_remove(v_canons, null)) then
      return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'name_taken', 'index', v_i - 1)); end if;
    v_names := array_append(v_names, v_ok->>'name'); v_canons := array_append(v_canons, v_ok->>'canonical');
  end loop;

  -- THE WAYS, before any budget or lock: each a practice set of the server's catalogue (hr_create_hero's pick), or null (the offer's job).
  if p_sets is not null and (coalesce(array_ndims(p_sets), 1) <> 1 or cardinality(p_sets) > r.recruit_count) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_set', 'count', r.recruit_count)); end if;
  for v_i in 1 .. r.recruit_count loop
    v_set := nullif(btrim(coalesce(p_sets[v_i], '')), '');
    if v_set is not null and not exists (select 1 from public.hr_start_kit_lines l where l.kit = 'practice' and l.set_id = v_set) then
      return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_set', 'index', v_i - 1)); end if;
    v_sets := array_append(v_sets, v_set);
  end loop;

  -- A REPLAYED KEY answers its first receipt (no envelope) and makes nothing.
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;

  -- THE BUDGET: a press is once an account; this bounds a client that loops on its refusals.
  if not public.hr_rate_ok(v_uid, 'recruit_company', 6, interval '1 hour') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE ACCOUNT LOCK, then the offer read again under it: what this press makes is what the locked rows say.
  perform pg_advisory_xact_lock(hashtextextended('hr_recruit_company:' || v_uid::text, 0));
  select count(*), min(ps.slot) into v_n, v_first from public.player_state ps where ps.user_id = v_uid;
  if v_n = 0 then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_offer := public.hr_recruit_offer(v_uid);
  if v_offer is null then
    return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'recruits_taken')); end if;
  v_first := (v_offer->>'first')::int;
  if not (v_offer->>'ready')::boolean then
    return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'recruits_not_ready',
      'at', (v_offer->>'at')::int, 'level', public.hr_level_of(v_uid, v_first))); end if;
  -- AS MANY AS THE OFFER NAMES: a typed name or a picked way past them would be dropped unsaid, so it refuses the press before anything is made
  v_make := jsonb_array_length(v_offer->'slots');
  if exists (select 1 from generate_series(v_make + 1, r.recruit_count) g(i) where v_names[g.i] is not null) then
    return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'bad_names', 'count', v_make)); end if;
  if exists (select 1 from generate_series(v_make + 1, r.recruit_count) g(i) where v_sets[g.i] is not null) then
    return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'bad_set', 'count', v_make)); end if;
  v_level := (v_offer->>'level')::int;
  v_xp := public.hr_char_xp_for_level(v_level);
  select o.base_colors into v_base from public.player_outfits o where o.user_id = v_uid and o.slot = v_first;

  -- ALL OR NOTHING: a refusal anywhere below unwinds every hero, name and the mark.
  begin
    insert into public.account_kits (user_id, grant_key, slot, set_id) values (v_uid, 'recruits', v_first, null)
    on conflict (user_id, grant_key) do nothing;
    get diagnostics v_n = row_count;
    if v_n <> 1 then raise exception using errcode = 'HRR01', message = 'recruits_taken'; end if;

    for v_i in 0 .. v_make - 1 loop
      v_slot := (v_offer->'slots'->>v_i)::int;
      -- ITS WAY: the player's pick, else the job the offer suggests (the one the company lacks)
      v_set := coalesce(v_sets[v_i + 1], v_offer->'sets'->>v_i);
      -- THE HERO: the slot gate, the (user, slot) lock, the creation budget, its job's practice set worn, the hero kit once a slot.
      v_r := public.hr_create_character__as(v_slot, v_set);
      if coalesce(v_r->>'ok', '') <> 'true' or coalesce(v_r->>'created', '') <> 'true' then
        raise exception using errcode = 'HRR01', message = case when v_r->>'ok' = 'true' then 'recruits_taken' else coalesce(v_r->>'error', 'refused') end;
      end if;
      -- ITS NAME: the player's, or the first free one of the catalogue in this account's order (single given names first).
      v_name := v_names[v_i + 1]; v_canon := v_canons[v_i + 1];
      if v_name is null then
        select x.nm, x.cn into v_name, v_canon
          from (select g.name as nm, public.hr_canon_display_name(g.name) as cn, 0 as two
                  from public.hr_recruit_names g where g.part = 'given'
                union all
                select g.name || ' ' || f.name, public.hr_canon_display_name(g.name || ' ' || f.name), 1
                  from public.hr_recruit_names g cross join public.hr_recruit_names f
                 where g.part = 'given' and f.part = 'family') x
         where not (x.cn = any (array_remove(v_canons, null)))
           and not exists (select 1 from public.character_names cn where cn.canonical = x.cn)
           and not exists (select 1 from public.profiles pr where pr.id <> v_uid and pr.display_name is not null
                             and public.hr_canon_display_name(pr.display_name) = x.cn)
         order by x.two, md5(v_uid::text || x.cn)
         limit 1;
        if v_name is null then raise exception using errcode = 'HRR01', message = 'name_needed', detail = v_i::text; end if;
        v_canons[v_i + 1] := v_canon;
      elsif exists (select 1 from public.character_names cn where cn.canonical = v_canon)
         or exists (select 1 from public.profiles pr where pr.id <> v_uid and pr.display_name is not null
                      and public.hr_canon_display_name(pr.display_name) = v_canon) then
        raise exception using errcode = 'HRR01', message = 'name_taken', detail = v_i::text;
      end if;
      insert into public.character_names (user_id, slot, name, canonical, updated_at) values (v_uid, v_slot, v_name, v_canon, now());
      -- ITS LOOK: the lead's base colours (a company dressed alike; each changes its own later)
      insert into public.player_outfits (user_id, slot, outfit_id, colors, base_colors, updated_at)
        values (v_uid, v_slot, null, '{}'::jsonb, coalesce(v_base, '{}'::jsonb), now())
      on conflict (user_id, slot) do update set base_colors = excluded.base_colors, updated_at = now();
      -- THE GRANT: its Level, and the health that Level has in town.
      update public.player_state set level_xp = v_xp, version = version + 1 where user_id = v_uid and slot = v_slot;
      update public.player_state set hp = (public.hr_vitals_of(v_uid, v_slot)->>'max_hp')::int where user_id = v_uid and slot = v_slot;
      insert into public.player_ledger (user_id, slot, kind, intent, meta)
        values (v_uid, v_slot, 'admin', 'recruit', jsonb_build_object('level', v_level, 'from_xp', 0, 'to_xp', v_xp, 'set', v_set,
                'first', v_first, 'named', v_names[v_i + 1] is not null, 'picked', v_sets[v_i + 1] is not null, 'key', p_idem));
      v_heroes := v_heroes || jsonb_build_array(jsonb_build_object('slot', v_slot, 'name', v_name, 'set', v_set));
    end loop;
  exception
    when sqlstate 'HRR01' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_r := jsonb_build_object('ok', false, 'error', v_msg);
      if v_det ~ '^[0-9]$' then v_r := v_r || jsonb_build_object('index', v_det::int); end if;
      return public.hr_note_rejection(c_verb, v_first, v_r);
    when unique_violation then
      -- a name another player claimed between the read and the write
      return public.hr_note_rejection(c_verb, v_first, jsonb_build_object('ok', false, 'error', 'name_taken'));
  end;

  v_r := jsonb_build_object('ok', true, 'level', v_level, 'heroes', v_heroes);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, v_first, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- RULE 11: the answer carries the lead's envelope (its `recruits` section is now null); the recruits are read by the roster.
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, v_first));
end $fn$;
revoke all on function public.hr_recruit_company(text[], uuid, text[]) from public, anon;
grant execute on function public.hr_recruit_company(text[], uuid, text[]) to authenticated;

delete from public.hr_client_rpc_baseline where proname = 'hr_recruit_company';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note)
values ('hr_recruit_company', 'p_names text[], p_idem uuid, p_sets text[]', 'authenticated',
        'added 2026-11-22 (1053-recruits.sql), the way pick 2026-12-11 (1214-recruit-way-pick.sql): the recruit press, once an account: the key and, for each recruit, a typed name or null and a practice set id or null (checked against hr_start_kit_lines, as hr_create_hero); the Level, XP, slots, kit and colours are the server''s (a grant)')
on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4): properties asserted by EXECUTING ─────────
-- Every probe is its own account and rolled back. Nothing here reads or counts a real player's row.
do $check$
declare
  c_pick  uuid := gen_random_uuid();   -- one Club hero at Level 5: two Mages and the offer's healer
  c_bad   uuid := gen_random_uuid();   -- one Club hero at Level 5: a way no set names, then too many ways
  c_past  uuid := gen_random_uuid();   -- three heroes: a way past the one recruit
  r       public.hr_recruit_rules%rowtype;
  v       jsonb;
  c_dyes  constant jsonb := '{"head":2,"body":3,"legs":0,"feet":1}'::jsonb;
begin
  select * into r from public.hr_recruit_rules;
  if r.recruit_count <> 3 then raise exception 'VERIFY: this check is written for a company of four (recruit_count 3), the rules say %', r.recruit_count; end if;
  begin
    insert into auth.users (id) values (c_pick), (c_bad), (c_past) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_pick), (c_bad), (c_past) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note)
      values (c_pick, 'recruit-way §4 probe'), (c_bad, 'recruit-way §4 probe'), (c_past, 'recruit-way §4 probe') on conflict (user_id) do nothing;

    -- (a) THE PICK: slots 1 and 3 Mages, slot 2 the offer's own (a healer for a Club hero); each wears its way's practice weapon.
    perform set_config('request.jwt.claim.sub', c_pick::text, true);
    v := public.hr_create_hero(0, 'Wayprobe Ana', c_dyes, gen_random_uuid(), 'club');
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_pick;
    v := public.hr_recruit_company(null, gen_random_uuid(), array['mage', null, 'mage']);
    if coalesce(v->>'ok', '') <> 'true'
       or (select string_agg(slot::text || ':' || item_id, ',' order by slot) from public.player_equipment
            where user_id = c_pick and equip_slot = 'weapon') <> '0:practice_club,1:practice_wand,2:practice_staff,3:practice_wand'
       or v->'heroes'->0->>'set' is distinct from 'mage' or v->'heroes'->1->>'set' is distinct from 'healer'
       or (select count(*) from public.player_ledger where user_id = c_pick and intent = 'recruit' and (meta->>'picked')::boolean) <> 2 then
      raise exception 'VERIFY(a): the picked press answered %', v; end if;

    -- (b) A WAY NO SET NAMES, AND MORE WAYS THAN RECRUITS: refused, nothing made, the mark free.
    perform set_config('request.jwt.claim.sub', c_bad::text, true);
    v := public.hr_create_hero(0, 'Wayprobe Bea', c_dyes, gen_random_uuid(), 'club');
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_bad;
    v := public.hr_recruit_company(null, gen_random_uuid(), array[null, 'wizard']);
    if v->>'error' is distinct from 'bad_set' or (v->>'index')::int <> 1 then raise exception 'VERIFY(b): an unknown way answered %', v; end if;
    v := public.hr_recruit_company(null, gen_random_uuid(), array['mage', 'mage', 'mage', 'mage']);
    if v->>'error' is distinct from 'bad_set' then raise exception 'VERIFY(b): four ways for three recruits answered %', v; end if;
    if (select count(*) from public.player_state where user_id = c_bad) <> 1
       or exists (select 1 from public.account_kits where user_id = c_bad and grant_key = 'recruits') then
      raise exception 'VERIFY(b): a refused pick made something'; end if;
    v := public.hr_recruit_company(null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'heroes'->0->>'set' is distinct from 'tank' then
      raise exception 'VERIFY(b): the press with no pick is not the offer''s: %', v; end if;

    -- (c) A WAY PAST THE OFFER: a company of three is short one; a second way is refused before anything is made.
    perform set_config('request.jwt.claim.sub', c_past::text, true);
    v := public.hr_create_hero(0, 'Wayprobe Cal', c_dyes, gen_random_uuid(), 'club');
    v := public.hr_create_hero(1, 'Wayprobe Dot', c_dyes, gen_random_uuid(), 'healer');
    v := public.hr_create_hero(2, 'Wayprobe Eli', c_dyes, gen_random_uuid(), 'ranger');
    update public.player_state set level_xp = public.hr_char_xp_for_level(r.at_level) where user_id = c_past;
    v := public.hr_recruit_company(null, gen_random_uuid(), array['mage', 'mage']);
    if v->>'error' is distinct from 'bad_set' or (v->>'count')::int <> 1 or (select count(*) from public.player_state where user_id = c_past) <> 3 then
      raise exception 'VERIFY(c): a way past the one recruit answered %', v; end if;
    v := public.hr_recruit_company(null, gen_random_uuid(), array['mage']);
    if coalesce(v->>'ok', '') <> 'true'
       or (select item_id from public.player_equipment where user_id = c_past and slot = 3 and equip_slot = 'weapon') is distinct from 'practice_wand' then
      raise exception 'VERIFY(c): the one Mage recruit answered %', v; end if;

    raise exception using errcode = 'HRR99', message = 'recruit-way §4 complete - rolling back';
  exception when sqlstate 'HRR99' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);

  -- (d) ZERO LEAK; the 3-argument press is the one client door, the 2-argument one gone.
  if exists (select 1 from public.player_state where user_id in (c_pick, c_bad, c_past))
     or exists (select 1 from public.account_kits where user_id in (c_pick, c_bad, c_past))
     or exists (select 1 from public.player_ledger where user_id in (c_pick, c_bad, c_past))
     or exists (select 1 from auth.users where id in (c_pick, c_bad, c_past)) then
    raise exception 'VERIFY(d): §4 LEAKED a probe row'; end if;
  if to_regprocedure('public.hr_recruit_company(text[],uuid)') is not null then
    raise exception 'VERIFY(d): the 2-argument press is still there'; end if;
  if has_function_privilege('anon', 'public.hr_recruit_company(text[],uuid,text[])', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_recruit_company(text[],uuid,text[])', 'execute') then
    raise exception 'VERIFY(d): the press is not the one client door'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'recruit-way-pick: each recruit wears the way the player picked (any practice set), else the offer''s; an unknown way or one past the offer is refused before anything is made; zero leak.';
end $check$;
