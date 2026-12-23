-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — A MOVED DEPTH STEP NEVER ENDS A HUNT (Security S-207, 2026-12-23)
--
-- THE GAP: 1635 moves the first step of a Depth on three grounds (hr_piece_depths) minutes before hr-accrue is
-- deployed. The engine still running reads a found Trait piece's Depth off the old steps, the server refuses it
-- piece_depth, the engine is deterministic, and the sixth refusal in a row ends the party's hunt.
--
-- §1 piece_depth_move (NEW, one row, server-only): when the steps last really moved. Written only by the Trait-piece
--    catalogue (tools/gen-trait-pieces.mjs, §2 of its file), in the transaction that moves them; null = never.
-- §2 hr_hunt_settle_refused RESTATED WHOLE from 2027-02-10-party-instance-reset.sql: a piece_depth refusal within
--    30 minutes of a move goes to hr_hunt_settle_held (recorded, not counted). Nothing lands either way; the window
--    stays owed and the new engine settles it. Every other line is unchanged.
--
-- ORDER: before 1635-early-levels-trait-pieces-catalogue.generated.sql, which writes the row.
-- EXPLOIT SURFACE: none added. No client grant; no client can write the row, name the code or move the clock. A
-- refused settle still pays nothing, so a hold pays nothing.
-- REVERSIBLE: restate the 2027-02-10 body, then drop table piece_depth_move.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_settle_held(uuid,bigint,jsonb,jsonb)') is null or to_regclass('public.hr_piece_depths') is null then
    raise exception 'PRECONDITION: hr_hunt_settle_held (2026-12-11) or hr_piece_depths (the Trait-piece catalogue) is absent'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb)');
  if v_md5 is null or v_md5 not in ('a2eb50c33d0db665d7f31584c33a1668', '5cb08294d7985301d37ed088453b4231') then
    raise exception 'PIN: hr_hunt_settle_refused is neither 2027-02-10-party-instance-reset.sql''s image nor this file''s - md5 %: another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 WHEN THE STEPS LAST MOVED ─────────────────────────────────────────────
create table if not exists public.piece_depth_move (
  id       boolean primary key default true check (id),
  moved_at timestamptz default now()
);
alter table public.piece_depth_move enable row level security;
revoke all on public.piece_depth_move from public, anon, authenticated, service_role;
comment on table public.piece_depth_move is
  '1631-piece-depth-hold.sql: when a Depth''s first step (hr_piece_depths) last really moved; null = never. Written only by the '
  'Trait-piece catalogue file. hr_hunt_settle_refused holds (does not count) a piece_depth refusal for 30 min after it.';
-- (null: never moved yet, so nothing is held until a catalogue file really moves a step)
insert into public.piece_depth_move (id, moved_at) values (true, null) on conflict (id) do nothing;

-- ── §2 THE COUNT, HOLDING THE DEPLOY GAP ─────────────────────────────────────
create or replace function public.hr_hunt_settle_refused(p_instance uuid, p_world_from bigint, p_first jsonb, p_answer jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $$
declare
  -- A fuse, not a balance figure: a lost race never repeats six times; a window
  -- the bounds refuse does, every fire (the engine is deterministic).
  c_forfeit_after constant int := 6;
  -- PARTY-INSTANCE-RESET (2027-02-10-party-instance-reset.sql): the refusals the SHARED world causes. Each reads only
  -- the ground's catalogue, the instance's frozen density and the engine's own output, never a state a member can
  -- move, so the member whose half trips it first is not its cause: every member's half would trip it in turn.
  c_world constant text[] := array['catalogue_missing', 'kills_over', 'no_ground', 'value_over'];
  -- A fuse on the deploy gap, not a balance figure: the catalogue and the edge land minutes apart.
  c_depth_grace constant interval := interval '30 minutes';
  v_n int;
  v_ans jsonb := coalesce(p_answer, '{}'::jsonb) - 'member';
  v_who jsonb := p_first;
  v_mid uuid;
  v_seat public.hunt_sessions%rowtype;
  v_forfeit jsonb;
begin
  -- PIECE-DEPTH-HOLD (1631-piece-depth-hold.sql): the engine before the deploy reads a found piece's Depth off the
  -- steps the catalogue just replaced. That disagreement is the server's, so for c_depth_grace after the steps moved
  -- (piece_depth_move, written only by the catalogue file) it is recorded and never counted; after that it counts.
  if v_ans->>'error' = 'piece_depth'
     and exists (select 1 from public.piece_depth_move m where m.id and m.moved_at > now() - c_depth_grace) then
    return public.hr_hunt_settle_held(p_instance, p_world_from, p_first, v_ans);
  end if;
  -- DENSITY-BOUNDS (2026-11-16-hunt-density-bounds.sql).
  -- PARTY-ISOLATION (2027-01-22-party-settle-isolation.sql): an answer naming the MEMBER whose own half raised it (set
  -- only by hr_hunt_apply_instance) is counted on that open seat of this instance, never on the instance, so one
  -- member's own state can never end another hero's hunt; the sixth in a row ends that seat alone, or the instance
  -- when it is the last one hunting. An answer naming none is the instance's, counted as before.
  -- PARTY-INSTANCE-RESET (2027-02-10-party-instance-reset.sql, #73): a WORLD code (c_world) is the instance's even when
  -- it names a member: counted on the instance, recorded on the member whose half tripped it, and the sixth in a row
  -- ends EVERY open seat at once (hr_hunt_forfeit: the same code at the same boundary; the world itself is refused, so
  -- nobody is left to hunt it). Any other code naming a member stays that seat's; an unknown one too (toward isolation).
  if jsonb_typeof(p_answer->'member') = 'object'
     and coalesce(p_answer->'member'->>'session', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_mid := (p_answer->'member'->>'session')::uuid;
    if coalesce(p_answer->>'error', '') = any (c_world) then
      select jsonb_build_object('user', h.user_id, 'slot', h.slot) into v_who
        from public.hunt_sessions h where h.id = v_mid and h.instance_id = p_instance and h.ended_at is null;
      v_who := coalesce(v_who, p_first);
    else
      update public.hunt_sessions set refusals = refusals + 1
       where id = v_mid and instance_id = p_instance and ended_at is null
      returning * into v_seat;
    end if;
  end if;
  if v_seat.id is not null then
    v_n := v_seat.refusals;
    v_who := jsonb_build_object('user', v_seat.user_id, 'slot', v_seat.slot);
    v_ans := v_ans || jsonb_build_object('seat', v_seat.seat);
  else
    update public.hunt_instances set refusals = refusals + 1 where id = p_instance returning refusals into v_n;
    if v_n is null then return v_ans; end if;
  end if;
  if coalesce(v_who->>'user', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and coalesce(v_who->>'slot', '') ~ '^[0-9]{1,2}$' then
    perform public.hr_record_rejection((v_who->>'user')::uuid, (v_who->>'slot')::int, 'hunt_settle',
      coalesce(v_ans->>'error', 'apply_failed'),
      jsonb_build_object('instance', p_instance, 'world_swing', p_world_from, 'refusals', v_n,
                         'counted', case when v_seat.id is null then 'instance' else 'seat' end, 'detail', v_ans->'detail'), 1);
  end if;
  if v_n >= c_forfeit_after then
    if v_seat.id is not null and exists (select 1 from public.hunt_sessions h
                                          where h.instance_id = p_instance and h.ended_at is null and h.id <> v_seat.id) then
      v_forfeit := public.hr_hunt_forfeit_seat(p_instance, v_seat.id, v_ans->>'error', v_ans->'detail', v_n);
      update public.hunt_instances set version = version + 1 where id = p_instance;
    else
      v_forfeit := public.hr_hunt_forfeit(p_instance, v_ans->>'error', v_ans->'detail');
    end if;
    return v_ans || jsonb_build_object('refusals', v_n, 'forfeit', v_forfeit);
  end if;
  return v_ans || jsonb_build_object('refusals', v_n);
end $$;

do $grants$
declare v_role text;
begin
  revoke all on function public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb) from %I', v_role);
      execute format('revoke all on public.piece_depth_move from %I', v_role);
    end if;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- Fails on the pre-image: (b) the old count reaches six inside the gap and ends the hunt. The real engine's own piece,
-- refused by a moved step, is tests/trait-pieces-db.mjs TP-5.
do $$
declare
  c_u    constant uuid := '000000d7-0000-4000-a000-000016310001';
  v      jsonb;
  v_hunt text;
  v_sid  uuid; v_inst uuid; v_ws bigint;
  v_role text;
  i      int;
begin
  -- (a) THE SHAPE: this file's image, one row, owner only.
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb)'::regprocedure) <> '5cb08294d7985301d37ed088453b4231' then
    raise exception 'piece-depth-hold §4(a): the body is not this file''s image'; end if;
  if (select count(*) from public.piece_depth_move) <> 1
     or not (select relrowsecurity from pg_class where oid = 'public.piece_depth_move'::regclass)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'piece_depth_move') then
    raise exception 'piece-depth-hold §4(a): piece_depth_move is not one row behind RLS with no policy'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role)
       and (has_function_privilege(v_role, 'public.hr_hunt_settle_refused(uuid,bigint,jsonb,jsonb)', 'execute')
         or has_table_privilege(v_role, 'public.piece_depth_move', 'select, insert, update, delete')) then
      raise exception 'piece-depth-hold §4(a): % reaches the count or the move', v_role; end if;
  end loop;

  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'piece-depth-hold §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'piece-depth-hold §4-harness: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    v := public.hr_hunt_enter_for(c_u, 0, v_hunt, '[]'::jsonb, 0, null);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'piece-depth-hold §4-harness: the start refused: %', v; end if;
    v_sid := (v->>'session_id')::uuid;
    select h.instance_id, n.world_swing into v_inst, v_ws from public.hunt_sessions h join public.hunt_instances n on n.id = h.instance_id where h.id = v_sid;

    -- (b) INSIDE THE GAP: seven in a row are held. No count on the seat or the instance, the hunt goes on.
    update public.piece_depth_move set moved_at = now() - interval '29 minutes' where id;
    for i in 1 .. 7 loop
      v := public.hr_hunt_settle_refused(v_inst, v_ws, jsonb_build_object('user', c_u, 'slot', 0),
             jsonb_build_object('ok', false, 'error', 'piece_depth', 'member', jsonb_build_object('user', c_u, 'slot', 0, 'session', v_sid)));
      if v->>'counted' is distinct from 'false' or v->>'error' is distinct from 'piece_depth' or v ? 'member' or v ? 'forfeit'
         or (select refusals from public.hunt_sessions where id = v_sid) <> 0 or (select refusals from public.hunt_instances where id = v_inst) <> 0 then
        raise exception 'piece-depth-hold §4(b): refusal % in the gap answered %', i, v; end if;
    end loop;
    -- Only that code: another refusal in the gap counts.
    v := public.hr_hunt_settle_refused(v_inst, v_ws, jsonb_build_object('user', c_u, 'slot', 0),
           jsonb_build_object('ok', false, 'error', 'piece_base', 'member', jsonb_build_object('user', c_u, 'slot', 0, 'session', v_sid)));
    if (v->>'refusals')::int is distinct from 1 or v ? 'counted' then
      raise exception 'piece-depth-hold §4(b): another code in the gap answered %', v; end if;
    update public.hunt_sessions set refusals = 0 where id = v_sid;

    -- (c) AFTER IT, and with no move ever: it counts, and the sixth ends the hunt as before.
    update public.piece_depth_move set moved_at = null where id;
    v := public.hr_hunt_settle_refused(v_inst, v_ws, jsonb_build_object('user', c_u, 'slot', 0),
           jsonb_build_object('ok', false, 'error', 'piece_depth', 'member', jsonb_build_object('user', c_u, 'slot', 0, 'session', v_sid)));
    if (v->>'refusals')::int is distinct from 1 then raise exception 'piece-depth-hold §4(c): with no move ever it answered %', v; end if;
    update public.piece_depth_move set moved_at = now() - interval '31 minutes' where id;
    for i in 2 .. 6 loop
      v := public.hr_hunt_settle_refused(v_inst, v_ws, jsonb_build_object('user', c_u, 'slot', 0),
             jsonb_build_object('ok', false, 'error', 'piece_depth', 'member', jsonb_build_object('user', c_u, 'slot', 0, 'session', v_sid)));
      if (v->>'refusals')::int is distinct from i or (v ? 'forfeit') is distinct from (i = 6) then
        raise exception 'piece-depth-hold §4(c): refusal % past the gap answered %', i, v; end if;
    end loop;
    if (select forfeit from public.hunt_sessions where id = v_sid) is distinct from true then
      raise exception 'piece-depth-hold §4(c): the sixth past the gap did not end the hunt: %', v; end if;

    raise exception 'piece-depth-hold §4: ok' using errcode = 'P0001';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'piece-depth-hold §4: ok' then raise; end if;
  end;
end $$;
