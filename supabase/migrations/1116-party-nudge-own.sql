-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1116-party-nudge-own.sql — A PARTY VERB REACHES THE CALLER'S OWN OTHER DEVICES: hr_party_nudge sends to the hero
--   whoever pressed (lane/qa11-server, backend-architect, 2026-12-02).
--
-- STATUS: supabase/migration-notes/1116-party-nudge-own.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2027-04-09-own-hunt-nudge.sql, whose hr_party_nudge it restates (no
--   later file writes it; §0 pins it).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG ──────────────────────────────────────────────────────────────────
-- hr_party_nudge returned when auth.uid() owned the hero, because "the acting client re-reads its own" (party-intents.js settled). That
-- holds for the page that acted. The account's phone holds nothing, so an invite, a kick, a leave, a new leader, the hold or the party's
-- rule pressed on one device showed on the other only at its next read: a hero idle in town asks nothing. A hunt's open and close had the
-- same premise and lost it in 2027-04-09; this is the party tables' half.
--
-- ── THE FIX (the contract) ───────────────────────────────────────────────────
-- hr_party_nudge(user, slot)   same signature, grants (owner only) and exception block. The caller test is gone: it sends through
--   hr_hero_nudge (frames on, Realtime there, the hero open in a client within 75 s), as hr_hunt_nudge_trg does. Triggers unchanged.
--
-- ── NO LOOP ──────────────────────────────────────────────────────────────────
-- A nudge carries no state. The client answers it with one hr_load, which writes none of the five tables that nudge (hunt_parties,
-- hunt_party_members, hunt_party_invites, party_notices, player_equipment): §4(c) executes every read a page makes of a nudged hero and
-- counts the messages. The page that acted reads once more, coalesced with its own re-read (read-gate.js: one read at a time).
--
-- ── RATE (the budget stays) ──────────────────────────────────────────────────
-- No new verb or grant. Party verbs stay at 12 a minute an account (hr_rpc_gate 'party'); one touches at most the four seats of one party.
-- A page reads a hero once per nudge burst (SESSION_CONFIG.nudgeMs 400 ms) and one read at a time, so a press costs each other device at
-- most one hr_load an own seat, inside hr_load's 180 a minute an account. A hunt's open and close already nudged every own seat
-- (2027-04-09): a Start's party nudges land in that burst and add no read.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- As 2027-02-11: realtime.send inserts inside the verb's transaction, so a rolled-back verb sends nothing; a replayed key writes no row, so
-- it sends nothing (§4(b)). A second apply is byte-identical.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None. The topic is the hero's own private one (hr_realtime_policies: its owner alone receives); the message names nobody and carries
-- nothing. The one new receiver is the account that pressed.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- Per party verb: one primary-key probe of character_presence and at most one ~60 byte message for each own seat open in a client (four);
-- nothing per tick or settle. No row of ours is written; realtime.messages is Supabase's, pruned by Realtime.
--
-- EDGE: none. RESIDUE: none. CLIENT: none (account-session.js _nudged).
-- REVERSIBLE: re-create the body from 2027-04-09-own-hunt-nudge.sql (its image is §0's pre pin).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS ──────────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_hero_nudge(uuid,integer)') is null then raise exception 'PRECONDITION: apply 2027-04-09-own-hunt-nudge.sql first (hr_hero_nudge)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_party_nudge(uuid,integer)');
  if v_md5 is null then raise exception 'PIN: hr_party_nudge is missing'; end if;
  if v_md5 not in ('09e78e21dc02411d3c5c258423971454', '0dd7d791c38c18d104639b61a1407dc9') then
    raise exception 'PIN: hr_party_nudge is neither the image this file was written over nor its own: md5 % - another file moved it; restate from the new image', v_md5; end if;
end $mig$;

-- ── §1 THE PARTY'S NUDGE ─────────────────────────────────────────────────────
create or replace function public.hr_party_nudge(p_user uuid, p_slot integer)
returns void language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  -- PARTY-NUDGE (2027-02-11-party-nudge.sql): a party verb tells every seat it moved. A failure is "no nudge".
  -- OWN (1116-party-nudge-own.sql): the caller's own heroes too, as a hunt's open and close do (2027-04-09): its other devices hold
  -- nothing; the page that acted reads once more, coalesced.
  begin
    if p_user is null or p_slot is null then return; end if;
    perform public.hr_hero_nudge(p_user, p_slot);
  exception when others then
    raise warning 'hr_party_nudge: not sent to %/% (%)', p_user, p_slot, sqlerrm;
  end;
end $$;

-- ── THE GRANTS (unchanged: owner only) ───────────────────────────────────────
do $grants$
declare v_role text;
begin
  revoke all on function public.hr_party_nudge(uuid, integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_party_nudge(uuid, integer) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- One account, two heroes (A0, A1), both open in a client. Every client of a hero joins its one topic, so a message on it is what reaches
-- "the other device". (a) an own invite, the party's rule and a disband each reach both own seats; (b) a replayed key sends nothing;
-- (c) ★ NO LOOP: hr_load of a nudged hero, its social poll and a second load send nothing; (d) a hero open in no client, and frames off,
-- hear nothing, and the verb still lands; (e) the grants.
do $chk$
declare
  c_a constant uuid := '000000db-0000-4000-a000-000011160001';
  k   constant text := '000000db-0000-4000-a000-0000';
  v jsonb; v_t0 text; v_t1 text; v_role text; v_n0 bigint; v_n1 bigint;
begin
  begin
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    end if;
    update public.hr_tick_config set frame_push = true where id;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_a, 'Probe Own Party') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'party-nudge-own §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-nudge-own §4: CONTROL: hr_create_character(0) refused: %', v; end if;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values (c_a, 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-nudge-own §4: CONTROL: hr_create_character(1) refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    insert into public.social_presence (user_id, slot, seen_at) values (c_a, 0, now()) on conflict (user_id) do update set seen_at = now();
    insert into public.character_presence (user_id, slot, seen_at) values (c_a, 0, now()), (c_a, 1, now()) on conflict (user_id, slot) do update set seen_at = now();
    delete from public.hr_rate_counters where user_id = c_a;
    v_t0 := public.hr_frame_topic(c_a, 0); v_t1 := public.hr_frame_topic(c_a, 1);
    if exists (select 1 from realtime.messages where topic in (v_t0, v_t1)) then raise exception 'party-nudge-own §4: CONTROL: the probe topics are not empty'; end if;

    -- (a) an own invite seats A1 with A0: both hear, state-free
    v := public.hr_hunt_party_invite_own(0, 1, (k || '11160101')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_hunt_party_of(c_a, 1) is null then raise exception 'party-nudge-own §4: CONTROL: the own invite answered %', v; end if;
    if not exists (select 1 from realtime.messages where topic = v_t0) or not exists (select 1 from realtime.messages where topic = v_t1) then
      raise exception 'party-nudge-own §4(a): the own invite did not reach both own seats'; end if;
    if exists (select 1 from realtime.messages where topic in (v_t0, v_t1) and (event <> 'frame' or payload - 'id' <> '{"t":"nudge"}'::jsonb)) then
      raise exception 'party-nudge-own §4(a): a nudge carries something'; end if;
    -- (b) the same key again
    select count(*) into v_n0 from realtime.messages where topic in (v_t0, v_t1);
    v := public.hr_hunt_party_invite_own(0, 1, (k || '11160101')::uuid);
    select count(*) into v_n1 from realtime.messages where topic in (v_t0, v_t1);
    if v_n1 <> v_n0 then raise exception 'party-nudge-own §4(b): a replayed key nudged again (% more)', v_n1 - v_n0; end if;
    -- (c) ★ no loop: what a nudged page reads sends nothing
    perform public.hr_load(0); perform public.hr_load(1); perform public.hr_social_poll(0, array[0, 1]); perform public.hr_load(0);
    select count(*) into v_n1 from realtime.messages where topic in (v_t0, v_t1);
    if v_n1 <> v_n0 then raise exception 'party-nudge-own §4(c): a read nudged (% more): two devices would go round', v_n1 - v_n0; end if;
    -- (a) the party's rule (set both ways, so one of them moves it) and a disband
    delete from realtime.messages where topic in (v_t0, v_t1);
    v := public.hr_party_leave_together_set(0, true, (k || '11160102')::uuid);
    v := jsonb_build_array(v, public.hr_party_leave_together_set(0, false, (k || '11160106')::uuid));
    if coalesce(v->0->>'ok', '') <> 'true' or coalesce(v->1->>'ok', '') <> 'true' then raise exception 'party-nudge-own §4: CONTROL: the rule answered %', v; end if;
    if not exists (select 1 from realtime.messages where topic = v_t1) then raise exception 'party-nudge-own §4(a): the party''s rule did not reach the other own seat'; end if;
    delete from realtime.messages where topic in (v_t0, v_t1);
    v := public.hr_hunt_party_disband(0, (k || '11160103')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from realtime.messages where topic = v_t0) or not exists (select 1 from realtime.messages where topic = v_t1) then
      raise exception 'party-nudge-own §4(a): the disband answered % and reached %', v, (select jsonb_agg(distinct topic) from realtime.messages where topic in (v_t0, v_t1)); end if;
    -- (d) open in no client; frames off
    update public.character_presence set seen_at = now() - interval '2 minutes' where user_id = c_a and slot = 1;
    delete from realtime.messages where topic in (v_t0, v_t1);
    v := public.hr_hunt_party_invite_own(0, 1, (k || '11160104')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from realtime.messages where topic = v_t1) or not exists (select 1 from realtime.messages where topic = v_t0) then
      raise exception 'party-nudge-own §4(d): with A1 open in no client the invite answered %', v; end if;
    update public.hr_tick_config set frame_push = false where id;
    delete from realtime.messages where topic in (v_t0, v_t1);
    v := public.hr_hunt_party_disband(0, (k || '11160105')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from realtime.messages where topic in (v_t0, v_t1)) then
      raise exception 'party-nudge-own §4(d): with frames off the disband answered % and nudged', v; end if;
    raise exception using errcode = 'HRN16', message = 'party-nudge-own §4 complete - rolling back';
  exception when sqlstate 'HRN16' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  -- (e)
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_party_nudge(uuid,integer)', 'execute') then raise exception 'party-nudge-own §4(e): % runs hr_party_nudge', v_role; end if;
  end loop;
  if exists (select 1 from auth.users where id = c_a) or exists (select 1 from public.player_state where user_id = c_a) then raise exception 'party-nudge-own §4: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'party-nudge-own §4 OK: a party verb reaches every open client of each own seat; a replay and a read send nothing; never a closed hero or with frames off';
end $chk$;
