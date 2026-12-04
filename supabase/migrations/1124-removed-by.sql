-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1124-removed-by.sql — A REMOVED HERO SAYS WHO REMOVED IT
--   (lane/farm-removed, backend-architect, 2026-12-04; docs/design/PARTY_SPEC.md section 5 A, the spec lane/qa13-server2 wrote from QA
--   pass 13: a hero its leader removed came home reading "Left the hunt", on its own end card and on the line its account reads).
--
-- STATUS: supabase/migration-notes/1124-removed-by.sql.json (STAGED until the Coordinator applies it). No money, no XP, no item moves.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- §1 hunt_sessions.removed_by_user uuid, removed_by_slot int   NEW, both null or both set (hunt_sessions_removed_by_ck). A FLAG, NOT AN END
--    REASON: the removed hero's hunt still ends `left`, so END_ORDER, the engine, RESUME_AFTER_END and hr_hunt_end_reasons do not move (no
--    engine deploy, no world-tick parity cost). Written by one server body; no client can write hunt_sessions (it reads its own rows).
-- §2 hr_hunt_party_kick   RESTATED WHOLE (2027-05-11-party-alone.sql's body + REMOVED-BY). In the branch that schedules the kicked seat's
--    leave (its open session in this party, no leave or change already pending), the flag := the leader's hero (auth.uid(), p_slot). A seat
--    that pressed Leave first keeps its own Leave and no flag.
-- §3 THE READERS name the remover at read time, by the name its hero bears then (hr_character_name), never a stored or client string, and
--    only for a hunt the removal ended (`left`) or is about to (still open):
--      hr_hunt_section_view (the `hunt` section)   + `removed_by`; the key is absent otherwise, so every other envelope is byte-identical.
--    RESTATED WHOLE (2026-10-27-core-bodies.sql's body with 2027-01-25-town-defaults.sql's mana splice folded in + REMOVED-BY): this pays
--    the RESTATEMENT-DEBT-ACK town-defaults left, owed by the next file to touch the body (tests/patch-chain-guard.mjs PATCH-1).
--    BOTH BODIES ARE BYTE FOR BYTE the text the earlier splices produced plus this file's change (prosrc md5 = §0's post pins), so no pin
--    of this file or any other moves.
--    It is the one reader: the removed hero's own end card and the line its account reads of it ("{name}'s hunt ... has ended: {why}",
--    src/shell/party-end-lines.js whyEnded) both read that section. PARTY_SPEC 5 A also named the party view's seat rows: NOT BUILT, as a
--    kick takes the seat at once (its member row goes), so no seat of the party shows a removed hero's end; only a re-join while the party
--    hunts on would, and that read is not worth a third restated body (and three staged files' pins).
-- CLIENT: src/data/text party.seat_removed, summary.end_removed and forfeit_removed ("Removed by {name}"); hunt-sections.js reads the key;
--   summary-model.js endWords and party-leave.js seatEndWords say it.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- The flag rides the kick's own update of the kicked session (under hr_hunt_lock and the party row lock the kick already holds), so it lands
-- exactly with the leave it explains. A replayed kick answers its receipt and writes nothing. hr_hunt_close never touches the flag.
--
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- No grant, no client verb. The removed hero's own rows now hold its remover's account id; that account and slot already sat in its party
-- (hr_social_party_view shows each seat's user), so nothing new is learned. The name is read at read time, so a rename reads true.
--
-- EDGE: none. ORDER: 1124 in its name, after 2027-05-11-party-alone.sql (hr_hunt_party_kick) and 2027-01-25-town-defaults.sql
--   (hr_hunt_section_view), whose images §0 pins. Both are APPLIED and no staged file restates either, so a second apply of the staged tail
--   finds this file's own images, and §2 and §3 write the same text again.
-- COST (100x players): two nullable columns on hunt_sessions (null on every hunt no leader ended: no bytes on the row's heap past the null
--   bitmap); one name read a removed hero's section shown. No statement is added to a settle.
-- REVERSIBLE: restate the two bodies from §0's pre images (the kick: 2027-05-11-party-alone.sql; the section: core-bodies plus the
--   town-defaults splice); drop the constraint and the two columns. Grants: `create or replace` keeps each function's ACL; §4 asserts them.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against, or its own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.hunt_sessions') is null or to_regprocedure('public.hr_character_name(uuid,integer)') is null then
    raise exception 'PRECONDITION: hunt_sessions and hr_character_name are missing'; end if;
  for v_r in select * from (values
    ('public.hr_hunt_party_kick(integer,integer,uuid)', 'a5caaa70c20ce9cb009cf065c9d805ff', '1ecd6ab6a8d332ee3bc60059314cad6b'),
    ('public.hr_hunt_section_view(uuid,integer)', '099a648b9e3c8aa9b191d0e003f75ccb', 'aa3b58b138503aeb3b8bc7fdcd5a0abe')
  ) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE FLAG ──────────────────────────────────────────────────────────────
alter table public.hunt_sessions add column if not exists removed_by_user uuid;
alter table public.hunt_sessions add column if not exists removed_by_slot int;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_sessions_removed_by_ck' and conrelid = 'public.hunt_sessions'::regclass) then
    alter table public.hunt_sessions add constraint hunt_sessions_removed_by_ck
      check ((removed_by_user is null) = (removed_by_slot is null) and (removed_by_slot is null or removed_by_slot between 0 and 5));
  end if;
end $mig$;
comment on column public.hunt_sessions.removed_by_user is
  '1124-removed-by.sql: the account whose leader hero removed this hunter from its party (hr_hunt_party_kick), with removed_by_slot; the end stays `left`';
comment on column public.hunt_sessions.removed_by_slot is
  '1124-removed-by.sql: the slot of that leader hero; null with removed_by_user';

-- ── §2 THE KICK, RESTATED WHOLE (2027-05-11-party-alone.sql's body; marker REMOVED-BY) ─────────────────
create or replace function public.hr_hunt_party_kick(p_slot integer, p_seat integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  -- PARTY-SECURITY (2026-10-29-party-security.sql): a kicked hunter leaves at the next settle
  -- past the live horizon (2026-10-31-live-horizon.sql).
  c_verb constant text := 'hunt_party_kick';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype; v_t record;
  v_s public.hunt_sessions%rowtype; v_leaving boolean := false;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_seat is null or p_seat < 0 or p_seat > 4 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid for update;
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  select m.user_id, m.slot into v_t from public.hunt_party_members m where m.party_id = v_pid and m.seat = p_seat;
  if v_t.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat')); end if;
  if v_t.user_id = v_uid and v_t.slot = p_slot then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat', 'why', 'self')); end if;
  -- A HUNTER OF THIS PARTY leaves its hunt at leave_at, exactly as its own Leave; out of the member set from then on.
  v_s := public.hr_hunt_lock(v_t.user_id, v_t.slot);
  if v_s.id is not null and v_s.instance_id = v_pid then
    v_leaving := true;
    -- ALWAYS PENDING (live-horizon, 2026-10-31): as its own Leave, never before the last swing shown.
    if v_s.leave_at is null and v_s.change_at is null then
      -- REMOVED-BY (1124-removed-by.sql): the leave this kick schedules says who scheduled it, the leader's hero; the end stays `left`.
      update public.hunt_sessions set leave_at = public.hr_hunt_live_horizon_at(v_s.settled_to), version = version + 1,
             removed_by_user = v_uid, removed_by_slot = p_slot where id = v_s.id;
    end if;
  end if;
  delete from public.hunt_party_members where party_id = v_pid and user_id = v_t.user_id and slot = v_t.slot;
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the removed hero hears who removed it.
  perform public.hr_party_notice(v_t.user_id, v_t.slot, 'removed', v_uid, p_slot);
  -- PARTY-ALONE (2027-05-11-party-alone.sql): a leader the kick left alone, with nothing to wait for, is in no party before its
  -- answer reads its party (its own client re-reads it: no push).
  perform public.hr_party_close_if_alone(v_pid);
  v_r := jsonb_build_object('ok', true, 'leaving', v_leaving, 'party', public.hr_hunt_party_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;

-- ── §3 THE SECTION, RESTATED WHOLE (core-bodies + the town-defaults mana splice; marker REMOVED-BY) ────────
create or replace function public.hr_hunt_section_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  s       public.hunt_sessions%rowtype;
  i       public.hunt_instances%rowtype;
  ps      public.player_state%rowtype;
  v_shape public.hr_hunt_world_shape%rowtype;
  v_wj    jsonb;
  v_uf    jsonb;
  v_units jsonb := '[]'::jsonb;
  v_me    jsonb;
  v_u     jsonb;
  v_side  text;
  v_kind  text;
  v_pose  jsonb;
  v_hpx   bigint;
  v_lv    int;
  v_lo    bigint;
  v_hi    bigint;
  v_hpmax numeric;
  v_mpmax numeric;
  v_vit   jsonb;
begin
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot
   order by (h.ended_at is null) desc, h.entered_at desc, h.id limit 1;
  if s.id is null then return null; end if;
  select * into i from public.hunt_instances where id = s.instance_id;
  select * into ps from public.player_state where user_id = p_user and slot = p_slot;
  select * into v_shape from public.hr_hunt_world_shape where id;
  if s.ended_at is null and i.world is not null then
    begin
      v_wj := i.world::jsonb;
    exception when others then
      v_wj := null;
    end;
  end if;
  if v_wj is not null and jsonb_typeof(v_wj) = 'object' and v_shape.id
     and (v_wj->>'v') = v_shape.version::text and (v_wj->>'s') = v_shape.shape::text
     and jsonb_typeof(v_wj->'u') = 'array' then
    v_uf := v_shape.fields->'unit';
    for v_u in select e from jsonb_array_elements(v_wj->'u') e loop
      v_side := case when v_u->>((v_uf->>'side')::int) = 'hero' then 'hero' else 'monster' end;
      v_kind := v_u->>((v_uf->>'kind')::int);
      v_units := v_units || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'u', v_u->((v_uf->>'id')::int), 'side', v_side,
        'kind', case when v_side = 'monster' then v_kind end,
        'boss', case when v_side = 'monster' then exists (select 1 from public.hr_activities a
                                                            where a.kind = 'combat' and a.activity_id = v_kind and a.is_boss) end,
        'alive', v_u->((v_uf->>'alive')::int),
        'x', v_u->((v_uf->>'x')::int), 'y', v_u->((v_uf->>'y')::int),
        'hp', v_u->((v_uf->>'hp')::int), 'hp_max', v_u->((v_uf->>'maxHp')::int))));
      if v_side = 'hero' and s.unit_id is not null and (v_u->>((v_uf->>'id')::int))::int = s.unit_id then v_me := v_u; end if;
    end loop;
    v_pose := jsonb_build_object('at_ms', floor(extract(epoch from i.settled_to) * 1000)::bigint,
                                 'world_swing', i.world_swing, 'units', v_units);
  end if;
  -- LEVEL progress through its current Level (CORE_MODEL.md §2: kills only).
  v_vit := public.hr_vitals_of(p_user, p_slot);
  v_hpx := ps.level_xp;
  v_lv := (v_vit->>'level')::int;
  v_lo := public.hr_char_xp_for_level(v_lv);
  v_hi := public.hr_char_xp_for_level(v_lv + 1);
  v_hpmax := coalesce((v_me->>((v_uf->>'maxHp')::int))::numeric, (v_vit->>'max_hp')::numeric);
  v_mpmax := coalesce((v_me->>((v_uf->>'maxMana')::int))::numeric, (v_vit->>'max_mana')::numeric);
  return jsonb_build_object(
    'session_id', s.id, 'hunt_id', s.hunt_id, 'ended', s.ended_at is not null,
    'hero', jsonb_build_object(
      'unit', s.unit_id,
      'name', public.hr_character_name(p_user, p_slot),
      'level', v_lv,
      'hp', coalesce(v_me->((v_uf->>'hp')::int), to_jsonb(ps.hp)),
      'hp_max', to_jsonb(v_hpmax),
      -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): before the hero stands in the world (a new hunt, a walk-in) it
      -- has its full mana, as its HP has its stored value (hunt-spawn.js heroUnit: mana ?? maxMana).
      'mana', coalesce(v_me->((v_uf->>'mana')::int), case when s.ended_at is null then to_jsonb(v_mpmax) end), 'mana_max', to_jsonb(v_mpmax),
      -- Per minute, at rest, times Prayer's regen rate (permille, hr_regen_permille).
      'hp_regen', floor(v_hpmax * public.hr_hunt_limit('ooc_regen_permille_s') * 60 * (v_vit->>'regen_pm')::int / 1000000)::bigint,
      'mana_regen', case when v_mpmax is not null then floor(v_mpmax * public.hr_hunt_limit('mana_regen_pct_min') * (v_vit->>'regen_pm')::int / 100000)::bigint end,
      'regen_pm', (v_vit->>'regen_pm')::int,
      'shield', v_me->((v_uf->>'shield')::int),
      'xp_pct', case when v_hi is not null and v_hi > v_lo then round(least(1, greatest(0, (v_hpx - v_lo)::numeric / (v_hi - v_lo))), 4) end),
    'pose', v_pose,
    'loot', coalesce((select jsonb_agg(jsonb_build_object('item', l.key, 'count', floor(l.value::numeric)::bigint) order by l.key)
                        from public.hunt_session_tally t, jsonb_each_text(coalesce(t.loot, '{}'::jsonb)) l
                       where t.session_id = s.id and l.value ~ '^[0-9]+(\.[0-9]+)?$' and l.value::numeric >= 1), '[]'::jsonb),
    'session', public.hr_hunt_view(s.id),
    'instance', jsonb_build_object('id', i.id, 'kind', i.kind, 'world_swing', i.world_swing, 'settled_to', i.settled_to))
    -- REMOVED-BY (1124-removed-by.sql): a hunt its party's leader ended (or is ending) names that leader's hero as it is called now; no key else
    || case when s.removed_by_user is not null and (s.ended_at is null or s.end_reason = 'left')
            then jsonb_build_object('removed_by', public.hr_character_name(s.removed_by_user, s.removed_by_slot)) else '{}'::jsonb end;
end $$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE GRANTS AND THE PINS: no client writes hunt_sessions; the kick stays authenticated's alone and the section is no client's (the
--     restatements kept each ACL); every body is its post pin
-- (b) A KICKED HUNTER carries its leader (user and slot); a hero that pressed Leave first does not; the leader's own session does not
-- (c) THE READERS: the kicked hero's hunt section names the leader while it leaves and once it ended `left`, by the leader's name NOW (a
--     rename reads true); no key on an unremoved hunt; an end other than `left` names nobody
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-0000f1c51241';
  c_b constant uuid := '000000c0-0000-4000-a000-0000f1c51242';
  c_c constant uuid := '000000c0-0000-4000-a000-0000f1c51243';
  v jsonb; v_fn text; v_md5 text; v_pid uuid; v_inst uuid; v_sa uuid; v_sb uuid; v_sc uuid; v_name text; v_hunt text;
begin
  -- (a)
  foreach v_fn in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_fn, 'public.hunt_sessions', 'insert') or has_table_privilege(v_fn, 'public.hunt_sessions', 'update')
       or has_column_privilege(v_fn, 'public.hunt_sessions', 'removed_by_user', 'update') then
      raise exception 'removed-by §4(a): % may write hunt_sessions', v_fn; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_party_kick(integer,integer,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_party_kick(integer,integer,uuid)', 'execute') then
    raise exception 'removed-by §4(a): the kick is not authenticated''s alone'; end if;
  if has_function_privilege('anon', 'public.hr_hunt_section_view(uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_section_view(uuid,integer)', 'execute') then
    raise exception 'removed-by §4(a): a client may read any hero''s hunt section'; end if;
  for v_fn, v_md5 in select * from (values
    ('public.hr_hunt_party_kick(integer,integer,uuid)', '1ecd6ab6a8d332ee3bc60059314cad6b'),
    ('public.hr_hunt_section_view(uuid,integer)', 'aa3b58b138503aeb3b8bc7fdcd5a0abe')
  ) t(f, m) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure) is distinct from v_md5 then
      raise exception 'removed-by §4(a): % did not land on its post pin %', v_fn, v_md5; end if;
  end loop;

  begin
    foreach v_fn in array array[c_a::text, c_b::text, c_c::text] loop
      insert into auth.users (id) values (v_fn::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_fn::uuid, 'Probe Seat' || right(v_fn, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_fn::uuid, 'removed-by §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_fn, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'removed-by §4-harness: hr_create_character refused: %', v; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', '', true);
    -- a party of three hunting one instance (the rows the Start writes, planted: the readers and the kick are under test, not the Start)
    v_pid := gen_random_uuid();
    select t.hunt_id into v_hunt from public.hr_hunt_travel t order by t.hunt_id limit 1;
    if v_hunt is null then raise exception 'removed-by §4-harness: no ground in hr_hunt_travel'; end if;
    insert into public.hunt_parties (id, leader_user, leader_slot, hunt_id, max_size) values (v_pid, c_a, 0, v_hunt, 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_pid, c_a, 0, 0), (v_pid, c_b, 0, 1), (v_pid, c_c, 0, 2);
    insert into public.hunt_instances (id, hunt_id, kind) values (v_pid, v_hunt, 'party');
    v_inst := v_pid;
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at)
      select gen_random_uuid(), u, 0, v_hunt, v_inst, s,
             now() - interval '10 minutes', now() - interval '9 minutes', now() - interval '5 minutes', now() - interval '5 minutes'
        from (values (c_a, 0), (c_b, 1), (c_c, 2)) x(u, s);
    select id into v_sa from public.hunt_sessions where user_id = c_a and ended_at is null;
    select id into v_sb from public.hunt_sessions where user_id = c_b and ended_at is null;
    select id into v_sc from public.hunt_sessions where user_id = c_c and ended_at is null;
    -- C pressed Leave first: its own leave stands
    update public.hunt_sessions set leave_at = now() + interval '30 seconds' where id = v_sc;

    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_kick(0, 1, '000000c0-0000-4000-b000-0000f1c51241'::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v->>'leaving' is distinct from 'true' then raise exception 'removed-by §4(b)-harness: the kick of B answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_kick(0, 2, '000000c0-0000-4000-b000-0000f1c51242'::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'removed-by §4(b)-harness: the kick of C answered %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    if (select removed_by_user::text || '/' || removed_by_slot from public.hunt_sessions where id = v_sb) is distinct from c_a::text || '/0'
       or (select leave_at from public.hunt_sessions where id = v_sb) is null then
      raise exception 'removed-by §4(b): the kicked hunter does not carry its leader beside its leave'; end if;
    if (select removed_by_user from public.hunt_sessions where id = v_sc) is not null
       or (select removed_by_user from public.hunt_sessions where id = v_sa) is not null then
      raise exception 'removed-by §4(b): a hero that left first, or the leader, carries a remover'; end if;

    -- (c) the section, while leaving and once ended `left`, by the leader's name now
    v_name := public.hr_character_name(c_a, 0);
    if public.hr_hunt_section_view(c_b, 0) ->> 'removed_by' is distinct from v_name then
      raise exception 'removed-by §4(c): the leaving hero''s section reads % (want %)', public.hr_hunt_section_view(c_b, 0) ->> 'removed_by', v_name; end if;
    if public.hr_hunt_section_view(c_c, 0) ? 'removed_by' or public.hr_hunt_section_view(c_a, 0) ? 'removed_by' then
      raise exception 'removed-by §4(c): an unremoved hunt''s section carries the key'; end if;
    perform public.hr_hunt_close(v_sb, 'left', now(), true);
    insert into public.character_names (user_id, slot, name, canonical, updated_at) values (c_a, 0, 'Zq Renamed', public.hr_canon_display_name('Zq Renamed'), now())
      on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical;
    if public.hr_hunt_section_view(c_b, 0) ->> 'removed_by' is distinct from 'Zq Renamed'
       or (public.hr_state_of(c_b, 0) -> 'hunt') ->> 'removed_by' is distinct from 'Zq Renamed' then
      raise exception 'removed-by §4(c): the ended hunt''s section (and envelope) read %, not the leader''s name now',
        (public.hr_state_of(c_b, 0) -> 'hunt') ->> 'removed_by'; end if;
    -- an end other than `left` names nobody (a removed hero that died before its leave)
    update public.hunt_sessions set end_reason = 'died' where id = v_sb;
    if public.hr_hunt_section_view(c_b, 0) ? 'removed_by' then
      raise exception 'removed-by §4(c): a hunt that ended in a death names its remover'; end if;
    -- the constraint: both or neither
    begin
      update public.hunt_sessions set removed_by_slot = null where id = v_sb;
      raise exception 'removed-by §4(c): a remover with no slot was stored';
    exception when check_violation then null;
    end;

    raise exception using errcode = 'HR124', message = 'removed-by §4 complete - rolling back';
  exception when sqlstate 'HR124' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c)) or exists (select 1 from public.hunt_sessions where user_id in (c_a, c_b, c_c)) then
    raise exception 'removed-by §4: a probe row outlived the check'; end if;
end $chk$;
