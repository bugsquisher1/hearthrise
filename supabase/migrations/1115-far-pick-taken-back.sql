-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1115-far-pick-taken-back.sql — A FAR PICK'S LINE ENDS WITH THE PICK: a member told its leader picked a ground above its
--   Level is told no longer once the leader picks a ground it is not under, or drops the pick (lane/qa11-server, backend-architect,
--   2026-12-02; docs/design/redesign/12-targets.md section 12).
--
-- STATUS: supabase/migration-notes/1115-far-pick-taken-back.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1112-party-notice-risk.sql, whose hr_hunt_party_warn and
--   hr_party_notices_view it restates (no later file writes them; §0 pins both).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- The leader's first Enter on a far ground writes a ground_warn to each seat under it. A pick this member is not under, or no pick at all,
-- wrote nothing, so "Bramwell picked Krell's Hold on Bold, above Sorrel's Level · Death risk" stood for the line's two minutes over a pick
-- that was gone; and a device opened within the hour was told it as news.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_hunt_party_warn(slot, hunt, idem)   same signature, gate, refusals, answer and grants.
--   · a ground: before it tells the seats under it, it takes back this leader's earlier ground_warn from every seat of the party. A seat it
--     took one from and tells nothing new is nudged (its open screen reads itself; a seat told something new hears the insert's own nudge).
--   · p_hunt null, refused no_ground before: THE PICK IS DROPPED. It takes back, tells nobody, answers { ok, floor: null, under: [] }.
-- hr_party_notices_view(user, slot)   a ground_warn is listed only while its actor leads this hero's open party (a kick, a leave, a disband
--   or a new leader ends it: each of those nudges the seat already) and for two minutes, the line's own life (src/data/alerts.js partywarn
--   fadeMs). Every other kind as before. The client drops a far pick's line whose notice the read no longer lists.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- No new lock: one delete by the notices' own index, in the verb's transaction, so a seat's read sees the old pick or the new one, never both
-- gone for a pick that stands. Two devices of one leader commit in some order and the last pick stands. A replayed key answers the first
-- answer and takes nothing back, so a late drop never removes a newer pick's notice. A second apply is byte-identical.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- A leader can delete its OWN ground_warn rows on its OWN party's seats, nothing else: kind, actor and party are all in the delete, and
-- §4(d) plants a stranger's and another kind's. No verb, argument, grant or policy moves; nothing here is a value and no gate reads it.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- Rows only go: a warning now leaves one ground_warn a seat where it left up to 16 for an hour. The verb's delete probes party_notices_to
-- once a seat (four at most), on the ask alone; a dropped pick is one more party verb, inside the same 12 a minute. The section reads two
-- more rows by key only where a two minute old ground_warn stands. The settle reads none of it.
--
-- EDGE: none. RESIDUE: none.
-- REVERSIBLE: re-create the two bodies from 1112-party-notice-risk.sql (their images are §0's pre pins).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS ────────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: 1112's body on the replayed chain, or this file's own (a second apply).
do $mig$
declare v_md5 text; r record;
begin
  if to_regprocedure('public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)') is null or to_regprocedure('public.hr_party_nudge(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1112-party-notice-risk.sql first (the seven argument hr_party_notice)'; end if;
  for r in select * from (values
    ('public.hr_hunt_party_warn(integer,text,uuid)', '8cb441b5b2edd1ee70f3c6ff6dafb80f', 'fb43a89f89d4ad421e11814972921b2e'),
    ('public.hr_party_notices_view(uuid,integer)', 'dc1620bf82f93bed9bf113a289eae7c1', 'f727026247b88ac872811e08476f8979')
  ) p(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null then raise exception 'PIN: % is missing', r.sig; end if;
    if v_md5 is distinct from r.pre and v_md5 is distinct from r.post then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own (%): md5 % - another file moved it; restate from the new image',
        r.sig, r.pre, r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE READER AND THE VERB ───────────────────────────────────────────────
create or replace function public.hr_party_notices_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $$
#variable_conflict use_column
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the newest eight of the last hour; the client shows each id once.
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql): 'risk', the stance a ground warning was asked on, else null.
  -- FAR-PICK (1115-far-pick-taken-back.sql): a ground warning stands while its leader leads this hero's party, and no longer than its line.
  return (select coalesce(jsonb_agg(x.j order by x.at desc, x.id), '[]'::jsonb) from (
    select n.id, n.at, jsonb_build_object('id', n.id, 'kind', n.kind, 'who', left(public.hr_character_name(n.actor_user, n.actor_slot), 24), 'hunt', n.hunt_id, 'risk', n.risk) as j
      from public.party_notices n
     where n.user_id = p_user and n.slot = p_slot and n.at > now() - interval '1 hour'
       and (n.kind <> 'ground_warn' or (n.at > now() - interval '2 minutes'
            and exists (select 1 from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id
                         where m.user_id = n.user_id and m.slot = n.slot and p.closed_at is null
                           and p.leader_user = n.actor_user and p.leader_slot = n.actor_slot)))
     order by n.at desc, n.id limit 8) x);
end $$;

create or replace function public.hr_hunt_party_warn(p_slot integer, p_hunt text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_verb constant text := 'hunt_party_warn';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype; v_floor int; v_m record; v_lv int; v_under jsonb := '[]'::jsonb; v_risk text; v_back int[];
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the floor stays a warning (Tyler 2026-10-18) and the pick the leader's (10-20):
  -- this refuses nothing and starts nothing. It says which seats stand under the ground, to the leader and to each of them.
  -- FAR-PICK (1115-far-pick-taken-back.sql): p_hunt null is the pick dropped: what it told the seats is taken back, and nobody is told.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_hunt is not null and not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid;
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql; 12-targets section 12): the Risk this party would hunt on if it started now, read as
  -- hr_danger_freeze reads it: the LEADER's plan, else the catalogue's default, and only a stance the catalogue holds; off the scale, null.
  if exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt) then
    select hp.risk into v_risk from public.hero_plans hp where hp.user_id = v_p.leader_user and hp.slot = v_p.leader_slot;
    if v_risk is null then select r.default_risk into v_risk from public.hr_danger_rules r where r.id; end if;
    if not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk) then v_risk := null; end if;
  end if;
  -- FAR-PICK: one pick stands. This leader's earlier one is taken back from every seat; a seat it goes from and no new one reaches reads itself.
  with gone as (
    delete from public.party_notices n using public.hunt_party_members m
     where m.party_id = v_pid and n.user_id = m.user_id and n.slot = m.slot
       and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot
    returning m.seat)
  select array_agg(g.seat) into v_back from gone g;
  select h.band_min into v_floor from public.hr_hunts h where h.hunt_id = p_hunt;
  for v_m in select m.user_id, m.slot, m.seat from public.hunt_party_members m where m.party_id = v_pid order by m.seat loop
    v_lv := public.hr_level_of(v_m.user_id, v_m.slot);
    if v_lv < v_floor then
      v_under := v_under || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'level', v_lv));
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_risk);
    elsif v_m.seat = any (v_back) then
      perform public.hr_party_nudge(v_m.user_id, v_m.slot);
    end if;
  end loop;
  v_r := jsonb_build_object('ok', true, 'floor', v_floor, 'under', v_under);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;

-- ── THE GRANTS (unchanged) ───────────────────────────────────────────────────
do $grants$
declare v_role text;
begin
  revoke all on function public.hr_party_notices_view(uuid, integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_party_notices_view(uuid, integer) from %I', v_role); end if;
  end loop;
end $grants$;
revoke execute on function public.hr_hunt_party_warn(integer, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_party_warn(integer, text, uuid) to authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- A leads B and C, two other accounts, each open in a client. C stands at the far ground's floor, B under it. (a) the grants; (b) a far pick
-- tells B alone; a ground B is not under takes it back and nudges B once, C hears nothing; (c) told again, p_hunt null takes it back, answers
-- ok and tells nobody; a replayed drop after a newer pick takes nothing; a pick that keeps B under leaves B exactly one notice, the newest;
-- (d) only this leader's own ground_warn goes: another kind's, and one another actor wrote, stay; (e) a member who pressed the verb is refused
-- and nothing goes, with a ground or with null; (f) two minutes on, or once A no longer leads B's party, the section does not list it.
do $chk$
declare
  c_a constant uuid := '000000da-0000-4000-a000-000011150001';
  c_b constant uuid := '000000da-0000-4000-a000-000011150002';
  c_c constant uuid := '000000da-0000-4000-a000-000011150003';
  k   constant text := '000000da-0000-4000-a000-0000';
  v jsonb; v_u uuid; v_far text; v_near text; v_pid uuid; v_role text; v_tb text; v_tc text; v_n bigint; v_floor int;
begin
  -- (a)
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_party_notices_view(uuid,integer)', 'execute') then raise exception 'far-pick §4(a): % runs hr_party_notices_view', v_role; end if;
    if has_table_privilege(v_role, 'public.party_notices', 'select') or has_table_privilege(v_role, 'public.party_notices', 'insert')
       or has_table_privilege(v_role, 'public.party_notices', 'update') or has_table_privilege(v_role, 'public.party_notices', 'delete') then
      raise exception 'far-pick §4(a): % reaches party_notices', v_role; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_hunt_party_warn(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_hunt_party_warn(integer,text,uuid)', 'execute') then
    raise exception 'far-pick §4(a): the warn verb''s grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);

  select x.hunt_id, h.band_min into v_far, v_floor from public.hr_hunt_grounds x join public.hr_hunts h using (hunt_id) where h.band_min > 1 order by h.band_min desc, x.hunt_id limit 1;
  select x.hunt_id into v_near from public.hr_hunt_grounds x left join public.hr_hunts h using (hunt_id) where coalesce(h.band_min, 1) <= 1 order by x.hunt_id limit 1;
  if v_far is null or v_near is null then raise exception 'far-pick §4: CONTROL: far %, near %', v_far, v_near; end if;

  begin
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    end if;
    update public.hr_tick_config set frame_push = true where id;
    update public.hr_hunt_config set enabled = true where id;
    foreach v_u in array array[c_a, c_b, c_c] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe Pick ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'far-pick §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'far-pick §4: CONTROL: hr_create_character refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u and slot = 0;
      insert into public.social_presence (user_id, slot, seen_at) values (v_u, 0, now()) on conflict (user_id) do update set seen_at = now();
      insert into public.character_presence (user_id, slot, seen_at) values (v_u, 0, now()) on conflict (user_id, slot) do update set seen_at = now();
    end loop;
    update public.player_state set level_xp = public.hr_char_xp_for_level(v_floor) where user_id in (c_a, c_c) and slot = 0;
    delete from public.hr_rate_counters where user_id in (c_a, c_b, c_c);
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_hunt_party_invite(0, 'Probe Pick 2', (k || '11150101')::uuid);
    v := public.hr_hunt_party_invite(0, 'Probe Pick 3', (k || '11150102')::uuid);
    foreach v_u in array array[c_b, c_c] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_hunt_party_accept(0, (public.hr_state_of(v_u, 0)->'party_invites'->0->>'id')::uuid, (k || '1115011' || right(v_u::text, 1))::uuid);
    end loop;
    v_pid := public.hr_hunt_party_of(c_a, 0);
    if v_pid is null or public.hr_hunt_party_of(c_b, 0) is distinct from v_pid or public.hr_hunt_party_of(c_c, 0) is distinct from v_pid then
      raise exception 'far-pick §4: CONTROL: B or C did not sit with A: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v_tb := public.hr_frame_topic(c_b, 0); v_tc := public.hr_frame_topic(c_c, 0);

    -- (b) ★ the pick, then a ground B is not under
    delete from realtime.messages where topic in (v_tb, v_tc);
    v := public.hr_hunt_party_warn(0, v_far, (k || '11150201')::uuid);
    if jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 1 or jsonb_array_length(public.hr_state_of(c_c, 0)->'party_notices') <> 0
       or (select count(*) from realtime.messages where topic = v_tb) <> 1 then
      raise exception 'far-pick §4(b): CONTROL: the far pick answered %, B reads %', v, public.hr_state_of(c_b, 0)->'party_notices'; end if;
    v := public.hr_hunt_party_warn(0, v_near, (k || '11150202')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v->'under') <> 0 or jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 0 then
      raise exception 'far-pick §4(b): picking % answered %, B still reads %', v_near, v, public.hr_state_of(c_b, 0)->'party_notices'; end if;
    if (select count(*) from realtime.messages where topic = v_tb) <> 2 or exists (select 1 from realtime.messages where topic = v_tc)
       or exists (select 1 from realtime.messages where topic = v_tb and payload - 'id' <> '{"t":"nudge"}'::jsonb) then
      raise exception 'far-pick §4(b): taking it back sent B % nudge(s) and C %', (select count(*) - 1 from realtime.messages where topic = v_tb), (select count(*) from realtime.messages where topic = v_tc); end if;

    -- (c) ★ the pick dropped; a replay of the drop takes nothing newer; a pick told again leaves one notice
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_warn(0, v_far, (k || '11150301')::uuid);
    v := public.hr_hunt_party_warn(0, null, (k || '11150302')::uuid);
    if v is distinct from '{"ok": true, "floor": null, "under": []}'::jsonb or exists (select 1 from public.party_notices where user_id in (c_b, c_c)) then
      raise exception 'far-pick §4(c): dropping the pick answered %, the notices read %', v, public.hr_state_of(c_b, 0)->'party_notices'; end if;
    if exists (select 1 from public.hr_rejections where user_id = c_a) then raise exception 'far-pick §4(c): a dropped pick was recorded as a refusal'; end if;
    v := public.hr_hunt_party_warn(0, v_far, (k || '11150303')::uuid);
    v := public.hr_hunt_party_warn(0, null, (k || '11150302')::uuid);
    if jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 1 then raise exception 'far-pick §4(c): a replayed drop took back a newer pick'; end if;
    v := public.hr_hunt_party_warn(0, v_far, (k || '11150304')::uuid);
    if (select count(*) from public.party_notices where user_id = c_b and kind = 'ground_warn') <> 1 then
      raise exception 'far-pick §4(c): the same pick told again left B % notices', (select count(*) from public.party_notices where user_id = c_b); end if;

    -- (d) ★ nothing but this leader's own ground_warn goes
    insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot) values (c_b, 0, 'left', c_a, 0);
    insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot, hunt_id) values (c_b, 0, 'ground_warn', c_c, 0, v_far);
    v := public.hr_hunt_party_warn(0, null, (k || '11150401')::uuid);
    if (select count(*) from public.party_notices where user_id = c_b and kind = 'left') <> 1
       or (select count(*) from public.party_notices where user_id = c_b and kind = 'ground_warn' and actor_user = c_c) <> 1
       or exists (select 1 from public.party_notices where user_id = c_b and kind = 'ground_warn' and actor_user = c_a) then
      raise exception 'far-pick §4(d): the drop left %', (select jsonb_agg(to_jsonb(n)) from public.party_notices n where n.user_id = c_b); end if;
    delete from public.party_notices where user_id = c_b;

    -- (e) a member's press takes nothing back
    delete from public.hr_rate_counters where user_id in (c_a, c_b, c_c);
    v := public.hr_hunt_party_warn(0, v_far, (k || '11150501')::uuid);
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    v := public.hr_hunt_party_warn(0, null, (k || '11150502')::uuid);
    if v->>'error' is distinct from 'not_leader' or jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 1 then
      raise exception 'far-pick §4(e): a member''s drop answered %, B reads %', v, public.hr_state_of(c_b, 0)->'party_notices'; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);

    -- (f) ★ the pick is the party leader's, and lives as long as its line
    update public.party_notices set at = now() - interval '119 seconds' where user_id = c_b;
    if jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 1 then raise exception 'far-pick §4(f): a pick 119 s old is not listed'; end if;
    update public.party_notices set at = now() - interval '121 seconds' where user_id = c_b;
    if jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 0 then raise exception 'far-pick §4(f): a pick two minutes old is still listed'; end if;
    update public.party_notices set at = now() where user_id = c_b;
    update public.hunt_parties set leader_user = c_c where id = v_pid;
    if jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 0 then raise exception 'far-pick §4(f): a pick of a leader who leads no longer is listed'; end if;
    update public.hunt_parties set leader_user = c_a where id = v_pid;
    if jsonb_array_length(public.hr_state_of(c_b, 0)->'party_notices') <> 1 then raise exception 'far-pick §4(f): CONTROL: the leader back, its pick is not listed'; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_hunt_party_leave(0, (k || '11150601')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'far-pick §4(f): CONTROL: B''s leave answered %', v; end if;
    if exists (select 1 from jsonb_array_elements(public.hr_state_of(c_b, 0)->'party_notices') n where n->>'kind' = 'ground_warn') then
      raise exception 'far-pick §4(f): B left the party and is still told of its pick'; end if;
    raise exception using errcode = 'HRF15', message = 'far-pick §4 complete - rolling back';
  exception when sqlstate 'HRF15' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b, c_c)) or exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c))
     or exists (select 1 from public.party_notices where user_id in (c_a, c_b, c_c)) then raise exception 'far-pick §4: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'far-pick §4 OK: a far pick''s notice goes with the pick (% then %, then dropped), only the leader''s own, and lives as long as its line', v_far, v_near;
end $chk$;
