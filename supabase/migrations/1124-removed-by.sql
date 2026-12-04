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
-- §2 hr_hunt_party_kick   in the branch that schedules the kicked seat's leave (its open session in this party, no leave or change already
--    pending), the flag := the leader's hero (auth.uid(), p_slot). A seat that pressed Leave first keeps its own Leave and no flag.
-- §3 THE READERS name the remover at read time, by the name its hero bears then (hr_character_name), never a stored or client string, and
--    only for a hunt the removal ended (`left`) or is about to (still open):
--      hr_hunt_section_view (the `hunt` section: the end card and the account's line)   + `removed_by` (the key is absent otherwise, so
--                                                                                        every other envelope is byte-identical)
--      hr_hunt_party_view   members[].ended (a seat in town while its party hunts on)   + `by`
-- CLIENT: src/data/text party.seat_removed, summary.end_removed and forfeit_removed ("Removed by {name}"); hunt-sections.js and
--   party-sections.js read the keys; summary-model.js endWords and party-leave.js seatEndWords say them.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- The flag rides the kick's own update of the kicked session (under hr_hunt_lock and the party row lock the kick already holds), so it lands
-- exactly with the leave it explains. A replayed kick answers its receipt and writes nothing. hr_hunt_close never touches the flag.
--
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- No grant, no client verb. The removed hero's own rows now hold its remover's account id; that account and slot already sat in its party
-- (hr_social_party_view shows each seat's user), so nothing new is learned. The name is read at read time, so a rename reads true.
--
-- EDGE: none. ORDER: 1124 in its name, after 2027-05-11-party-alone.sql (hr_hunt_party_kick), 2027-01-25-town-defaults.sql
--   (hr_hunt_section_view) and 1093-party-rule.sql (hr_hunt_party_view), whose images §0 pins. A second apply of the staged tail: 1025's,
--   1059's and 1093's party-view pins accept this file's image (each restates or splices its own; this file's splice runs again after them).
-- COST (100x players): two nullable columns on hunt_sessions (null on every hunt no leader ended: no bytes on the row's heap past the null
--   bitmap); one name read a removed seat or section shown. No statement is added to a settle.
-- REVERSIBLE: restate the three bodies from §0's pre images; drop the constraint and the two columns.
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
    ('public.hr_hunt_section_view(uuid,integer)', '099a648b9e3c8aa9b191d0e003f75ccb', 'aa3b58b138503aeb3b8bc7fdcd5a0abe'),
    ('public.hr_hunt_party_view(uuid,integer)', '751f7874baf1187f56d987705d7ffbb8', '40d6f44dc3d7a3efca242b685841fea0')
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

-- ── §2 / §3 THE SPLICES (marker REMOVED-BY; one anchor each) ─────────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    (1, 'public.hr_hunt_party_kick(integer,integer,uuid)',
     $a$    if v_s.leave_at is null and v_s.change_at is null then
      update public.hunt_sessions set leave_at = public.hr_hunt_live_horizon_at(v_s.settled_to), version = version + 1 where id = v_s.id;
    end if;
$a$,
     $b$    if v_s.leave_at is null and v_s.change_at is null then
      -- REMOVED-BY (1124-removed-by.sql): the leave this kick schedules says who scheduled it, the leader's hero; the end stays `left`.
      update public.hunt_sessions set leave_at = public.hr_hunt_live_horizon_at(v_s.settled_to), version = version + 1,
             removed_by_user = v_uid, removed_by_slot = p_slot where id = v_s.id;
    end if;
$b$),
    (2, 'public.hr_hunt_section_view(uuid,integer)',
     $a$    'instance', jsonb_build_object('id', i.id, 'kind', i.kind, 'world_swing', i.world_swing, 'settled_to', i.settled_to));
end$a$,
     $b$    'instance', jsonb_build_object('id', i.id, 'kind', i.kind, 'world_swing', i.world_swing, 'settled_to', i.settled_to))
    -- REMOVED-BY (1124-removed-by.sql): a hunt its party's leader ended (or is ending) names that leader's hero as it is called now; no key else
    || case when s.removed_by_user is not null and (s.ended_at is null or s.end_reason = 'left')
            then jsonb_build_object('removed_by', public.hr_character_name(s.removed_by_user, s.removed_by_slot)) else '{}'::jsonb end;
end$b$),
    (3, 'public.hr_hunt_party_view(uuid,integer)',
     $a$                   select jsonb_build_object('why', e.end_reason, 'at', e.ended_at) from public.hunt_sessions e
$a$,
     $b$                   select jsonb_build_object('why', e.end_reason, 'at', e.ended_at)
                          -- REMOVED-BY (1124-removed-by.sql): a seat its leader removed says who, by the name that hero bears now
                          || case when e.end_reason = 'left' and e.removed_by_user is not null
                                  then jsonb_build_object('by', public.hr_character_name(e.removed_by_user, e.removed_by_slot)) else '{}'::jsonb end
                     from public.hunt_sessions e
$b$)
  ) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement
    if v_n = 0 and strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'REMOVED-BY splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE GRANTS AND THE PINS: no client writes hunt_sessions; the kick stays authenticated's alone; every body is its post pin
-- (b) A KICKED HUNTER carries its leader (user and slot); a hero that pressed Leave first does not; the leader's own session does not
-- (c) THE READERS: the kicked hero's hunt section names the leader while it leaves and once it ended `left`, by the leader's name NOW (a
--     rename reads true); no key on an unremoved hunt; an end other than `left` names nobody; the party view's seat names the remover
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
  for v_fn, v_md5 in select * from (values
    ('public.hr_hunt_party_kick(integer,integer,uuid)', '1ecd6ab6a8d332ee3bc60059314cad6b'),
    ('public.hr_hunt_section_view(uuid,integer)', 'aa3b58b138503aeb3b8bc7fdcd5a0abe'),
    ('public.hr_hunt_party_view(uuid,integer)', '40d6f44dc3d7a3efca242b685841fea0')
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
    -- the party view: B back in the party, in town while it hunts on, its seat names the remover
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_pid, c_b, 0, 1);
    if (select m -> 'ended' ->> 'by' from jsonb_array_elements(public.hr_hunt_party_view(c_a, 0) -> 'members') m where (m ->> 'seat')::int = 1)
       is distinct from 'Zq Renamed'
       or (select m -> 'ended' ->> 'why' from jsonb_array_elements(public.hr_hunt_party_view(c_a, 0) -> 'members') m where (m ->> 'seat')::int = 1)
       is distinct from 'left' then
      raise exception 'removed-by §4(c): the removed seat reads %',
        (select m -> 'ended' from jsonb_array_elements(public.hr_hunt_party_view(c_a, 0) -> 'members') m where (m ->> 'seat')::int = 1); end if;
    -- an end other than `left` names nobody (a removed hero that died before its leave)
    update public.hunt_sessions set end_reason = 'died' where id = v_sb;
    if public.hr_hunt_section_view(c_b, 0) ? 'removed_by'
       or (select m -> 'ended' ? 'by' from jsonb_array_elements(public.hr_hunt_party_view(c_a, 0) -> 'members') m where (m ->> 'seat')::int = 1) then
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
