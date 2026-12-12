-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1215-sec-recs-recruit-grant-party-drop-lock.sql — THE v0.3.9 SECURITY REVIEW'S TWO RECOMMENDATIONS
--   (lane/sec-recs-v039, backend-architect, 2026-12-12; .claude/coordination/security-review-2026-12-12-v039.md R-1 and R-2).
--
-- STATUS: supabase/migration-notes/1215-sec-recs-recruit-grant-party-drop-lock.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- R-1 (F-1): 1214-recruit-way-pick.sql revoked the recruit press from `public, anon` only, so service_role kept EXECUTE (as 1136 did).
--   Harmless today (the body reads auth.uid(), null under service_role -> not_signed_in), but a client door is `authenticated` alone:
--   1207-party-lead-give.sql's form, `revoke all ... from public, anon, authenticated, service_role` then the one grant.
-- R-2 (F-5): hr_party_drop read the party row without a lock and relied on every caller holding it ("The caller holds the party row").
--   Every caller does today; a future one that did not could race a crown hand-over (hr_party_lead_give) and leave the lead on a hero
--   outside the party. The helper now takes the party row lock itself (select ... for update), so every writer of the crown is serialized
--   by construction. A caller that already holds it re-locks its own row: no wait, no new lock order (the party row stays first).
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- §1 hr_recruit_company(text[], uuid, text[]) RESTATED WHOLE, its body byte-identical to 1214's (PINNED in §0 by md5); only its grant
--    moves: revoked from public, anon, authenticated, service_role, then granted to authenticated. Its client baseline row is unchanged.
-- §2 hr_party_drop(uuid, uuid, int) RESTATED WHOLE from 2026-10-28-party-flow.sql (PINNED in §0 by md5); the one change is
--    `for update` on its party read. Its grant is unchanged (revoked from every client role and service_role; callers are definers).
-- EXPLOIT SURFACE DELTA: smaller. One role loses a door it could not use; one helper no longer trusts its callers for its lock.
-- COST AT 100x: none (the party row is already held by every caller; a re-lock of an own row is a no-op).
-- REVERSIBILITY: re-run 1214's revoke/grant lines; restate 2026-10-28-party-flow.sql's hr_party_drop.
-- EDGE: none. BROWSER: none. GUARDS: this file's §4 (the grant read by role; the lock proven on a row's xmax, with its mutant).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ─────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  if to_regprocedure('public.hr_recruit_company(text[],uuid,text[])') is null or to_regprocedure('public.hr_party_drop(uuid,uuid,integer)') is null
     or to_regclass('public.hunt_parties') is null or to_regclass('public.hunt_party_members') is null then
    raise exception 'PRECONDITION: 1214-recruit-way-pick.sql (the press) or 2026-10-28-party-flow.sql (hr_party_drop) is absent'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_recruit_company(text[],uuid,text[])');
  if md5(v_src) <> 'c4106aa5e87c41051acc46c0488ef664' then
    raise exception 'PIN: hr_recruit_company(text[],uuid,text[]) is not 1214-recruit-way-pick.sql''s (c4106aa5). Re-cut this file.'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_party_drop(uuid,uuid,integer)');
  if md5(v_src) <> 'e92af992b87171d9b7bde7e703a886d9' and strpos(v_src, 'PARTY-DROP-LOCK (1215') = 0 then
    raise exception 'PIN: hr_party_drop is neither 2026-10-28-party-flow.sql''s (e92af992) nor this file''s. Re-cut this file.'; end if;
end $mig$;

-- ── §1 THE RECRUIT PRESS: ITS BODY 1214's, WORD FOR WORD; A CLIENT DOOR FOR `authenticated` ALONE ──────────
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
revoke all on function public.hr_recruit_company(text[], uuid, text[]) from public, anon, authenticated, service_role;
grant execute on function public.hr_recruit_company(text[], uuid, text[]) to authenticated;

-- ── §2 A SEAT GOES, UNDER THE PARTY ROW'S OWN LOCK ────────────────────────────
-- A seat goes: the leader's hands the lead to the lowest seat; the last closes the party (its invites go).
-- The helper takes the party row itself (R-2): every writer of the crown is serialized by construction, whoever calls.
create or replace function public.hr_party_drop(p_party uuid, p_user uuid, p_slot int)
returns void language plpgsql set search_path = public, pg_catalog as $$
-- PARTY-DROP-LOCK (1215-sec-recs-recruit-grant-party-drop-lock.sql): the party row is locked here, not trusted to the caller.
declare v_p public.hunt_parties%rowtype; v_next record;
begin
  select * into v_p from public.hunt_parties where id = p_party for update;
  delete from public.hunt_party_members where party_id = p_party and user_id = p_user and slot = p_slot;
  if not exists (select 1 from public.hunt_party_members where party_id = p_party) then
    update public.hunt_parties set closed_at = now() where id = p_party;
    delete from public.hunt_party_invites where party_id = p_party;
  elsif v_p.leader_user = p_user and v_p.leader_slot = p_slot then
    select m.user_id, m.slot into v_next from public.hunt_party_members m where m.party_id = p_party order by m.seat limit 1;
    update public.hunt_parties set leader_user = v_next.user_id, leader_slot = v_next.slot where id = p_party;
  end if;
end $$;
revoke execute on function public.hr_party_drop(uuid, uuid, int) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) R-1: the recruit press is executable by `authenticated` and by no other role (public, anon, service_role, hr_engine, hr_tick);
--     hr_party_drop by no client role nor service_role; hygiene STRICT
-- (b) R-2, the lock: a party of three (A leads, B and C sit). The party row's xmax is read before and after a seat goes, each in its
--     own subtransaction. THE MUTANT first: 2026-10-28's read (no lock) and its delete leave the row's xmax as it was, so a drop that
--     did not lock would be caught here. Then hr_party_drop(B): the row's xmax moves (its own row lock), the lead stays A's
-- (c) the body still does its job: A (leading) goes and the lead passes to C, the lowest seat left; C goes and the party closes
-- (d) zero leak
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-000000001215';
  c_b constant uuid := '000000d7-0000-4000-a000-0000000012b5';
  c_c constant uuid := '000000d7-0000-4000-a000-0000000012c5';
  v jsonb; v_u uuid; v_party uuid; v_r text; v_x0 text; v_x1 text; v_p public.hunt_parties%rowtype; v_src text;
begin
  -- (a)
  foreach v_r in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, 'public.hr_recruit_company(text[],uuid,text[])', 'execute') then
      raise exception 'sec-recs §4(a): % can execute hr_recruit_company', v_r; end if;
  end loop;
  foreach v_r in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_r, 'public.hr_party_drop(uuid,uuid,integer)', 'execute') then
      raise exception 'sec-recs §4(a): % can execute hr_party_drop', v_r; end if;
  end loop;
  if exists (select 1 from pg_proc p, aclexplode(p.proacl) a
              where p.oid in ('public.hr_recruit_company(text[],uuid,text[])'::regprocedure, 'public.hr_party_drop(uuid,uuid,integer)'::regprocedure)
                and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
    raise exception 'sec-recs §4(a): PUBLIC can execute the press or the drop'; end if;
  if not has_function_privilege('authenticated', 'public.hr_recruit_company(text[],uuid,text[])', 'execute')
     or not exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_recruit_company' and grantee = 'authenticated'
                     and identity_args = 'p_names text[], p_idem uuid, p_sets text[]') then
    raise exception 'sec-recs §4(a): the recruit press is no longer the signed-in door'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_recruit_company(text[],uuid,text[])'::regprocedure;
  if md5(v_src) <> 'c4106aa5e87c41051acc46c0488ef664' then raise exception 'sec-recs §4(a): the press body moved (only its grant may)'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_u in array array[c_a, c_b, c_c] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'sec-recs §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'sec-recs §4-harness: the hero was refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u;
      delete from public.hunt_sessions where user_id = v_u and ended_at is null;
    end loop;
    v_party := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_party, c_b, 0);
    perform public.hr_party_seat_into(v_party, c_c, 0);
    if (select count(*) from public.hunt_party_members where party_id = v_party) <> 3
       or not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a and leader_slot = 0) then
      raise exception 'sec-recs §4-harness: A does not lead a party of three'; end if;

    -- (b) THE MUTANT: the unlocked read of 2026-10-28 and its delete, in a subtransaction of its own, rolled back
    select xmax::text into v_x0 from public.hunt_parties where id = v_party;
    begin
      select * into v_p from public.hunt_parties where id = v_party;
      delete from public.hunt_party_members where party_id = v_party and user_id = c_c and slot = 0;
      select xmax::text into v_x1 from public.hunt_parties where id = v_party;
      if v_x1 is distinct from v_x0 then
        raise exception 'sec-recs §4(b): the probe is blind: an unlocked read moved the row''s xmax (% -> %)', v_x0, v_x1; end if;
      raise exception using errcode = 'HRS98', message = 'mutant rolled back';
    exception when sqlstate 'HRS98' then null;
    end;
    if not exists (select 1 from public.hunt_party_members where party_id = v_party and user_id = c_c) then
      raise exception 'sec-recs §4(b)-harness: the mutant''s delete was not rolled back'; end if;
    -- (b) THE DROP: its own subtransaction takes the row lock, so the row's xmax moves
    select xmax::text into v_x0 from public.hunt_parties where id = v_party;
    begin
      perform public.hr_party_drop(v_party, c_b, 0);
      select xmax::text into v_x1 from public.hunt_parties where id = v_party;
    exception when others then raise;
    end;
    if v_x1 is not distinct from v_x0 then
      raise exception 'sec-recs §4(b): hr_party_drop did not lock the party row (xmax % unchanged)', v_x0; end if;
    if exists (select 1 from public.hunt_party_members where party_id = v_party and user_id = c_b)
       or not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a and leader_slot = 0 and closed_at is null) then
      raise exception 'sec-recs §4(b): B''s seat went wrong: %', (select row_to_json(p) from public.hunt_parties p where id = v_party); end if;

    -- (c) the leader goes: the lead passes to C; the last goes: the party closes
    perform public.hr_party_drop(v_party, c_a, 0);
    if not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_c and leader_slot = 0 and closed_at is null) then
      raise exception 'sec-recs §4(c): the lead did not pass to C: %', (select row_to_json(p) from public.hunt_parties p where id = v_party); end if;
    perform public.hr_party_drop(v_party, c_c, 0);
    if not exists (select 1 from public.hunt_parties where id = v_party and closed_at is not null)
       or exists (select 1 from public.hunt_party_members where party_id = v_party) then
      raise exception 'sec-recs §4(c): the last seat did not close the party'; end if;

    raise exception using errcode = 'HRS99', message = 'sec-recs §4 ok';
  exception when sqlstate 'HRS99' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  -- (d)
  if exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c))
     or exists (select 1 from public.hunt_party_members where user_id in (c_a, c_b, c_c))
     or exists (select 1 from auth.users where id in (c_a, c_b, c_c)) then
    raise exception 'sec-recs §4(d): LEAKED a probe row'; end if;
  raise notice 'sec-recs: the recruit press is the signed-in door alone (service_role revoked); hr_party_drop locks the party row itself (xmax proven, the unlocked mutant caught); zero leak.';
end $chk$;
