-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/4114-queue-start-locks.sql — THE PRESS COUNTER IS LOCKED BEFORE A HERO, EVERYWHERE
--
-- STATUS: supabase/migration-notes/4114-queue-start-locks.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3621-work-queue.sql and 1645-work-amounts.sql (both applied). Independent of 4110 to 4113. EDGE: none. CLIENT: none.
-- splices: public.hr_job_queue_start(uuid)
-- splices: public.hr_hunt_after_start(uuid)
-- splices: public.hr_job_queue_sweep(integer,uuid)
-- alters:  public.hr_job_queue_sweep(integer,uuid), public.hr_hunt_after_sweep(integer), public.hr_job_then_sweep(integer,uuid): lock_timeout 200 ms
-- splices: public.hr_keep_going_press(uuid)
-- splices: public.hr_carry_on(integer[],bigint,uuid,jsonb)
-- splices: public.hr_farm_tend(integer,text,bigint,uuid)
-- splices: public.hr_farm_harvest_replant(integer,integer,uuid)
--
-- WHY. A player's press and the server's own start locked the same two rows in opposite orders. A press counts itself first (hr_rpc_gate), then takes the
--   hero (hr_hunt_lock). The server's start of a queued job took the hero, then counted itself as a press of that player through hr_trade_order_start.
--   Both at once: a deadlock, and the press came back as an error (found 2027-01-02; tests/queue-start-race.mjs).
-- THE ORDER: the press counter, then the hero. Every function of the chain was read for it (QS-ORDER in that test reads them again each run):
--   hr_job_queue_start        hero, then `hunt`               now counts no press: it calls hr_trade_job_begin, the body behind the door, after the
--                                                             same two checks (the account is admitted, workstations are on)
--   hr_keep_going_press       heroes, then `hunt`, `bank_move`  now holds both counters before the first hero
--   hr_hunt_after_start       one hero's start, then another of the same account in the same sweep: now holds both first
--   hr_carry_on               `hunt`, heroes, then `bank_move`  now holds `bank_move` with the first
--   hr_farm_tend              `farm_harvest`, hero, then `farm_plant`, `farm_water`   now holds all three first
--   hr_farm_harvest_replant   `farm_harvest`, hero, then `farm_plant`                 now holds both first
--   Already in order: every other one. hr_run_start reads hero first, but its two callers (Tower, Catacombs) count the press before they call it.
-- SEVERAL HEROES. A minute's sweep starts many heroes in one transaction, in the order they came free, and a press takes a party's or an account's heroes in
--   its own order. So a sweep never stands waiting with heroes in hand: hr_job_queue_start tries its hero, as hr_trade_jobs_sweep does, and a hero a press
--   holds is left for the next minute (QS-TWO, QS-PARTY, QS-START). What is left to wait on in the three sweeps (a counter, a party, a purse, a Storage
--   key of another account) is waited on for 200 ms at most, in most timings under the second the server allows before it ends a press (4115 has the rest): the sweep gives way, its own
--   handler leaves that hero pending, and the press goes through (QS-TRAIN). A start over ten minutes late is left pending then too, not given up (QS-LATE).
-- WHAT IS NEW: hr_rpc_hold(user, bucket), internal: takes the counter's row lock and counts nothing.
-- EXPLOIT SURFACE: no verb or argument, and no client can call hr_rpc_hold. No limit, amount, price or answer moves, but one: a queued job's start is no
--   longer held back by a player's 30 presses a minute, on a path that starts one job a hero a minute at most.
-- TWICE: the same bytes. REVERSIBLE: the seven bodies from the replay to 4113; drop hr_rpc_hold; reset lock_timeout on the three sweeps.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE HOLD ──────────────────────────────────────────────────────────────
create or replace function public.hr_rpc_hold(p_user uuid, p_bucket text)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): the row hr_rpc_gate(p_bucket) writes, locked and not counted, for a caller that takes a hero before it counts
  insert into public.hr_rate_counters as rc (user_id, bucket, window_start, n) values (p_user, 'rpc:' || p_bucket, now(), 0)
    on conflict (user_id, bucket) do update set n = rc.n;
end $fn$;
revoke all on function public.hr_rpc_hold(uuid, text) from public, anon, authenticated, service_role;
comment on function public.hr_rpc_hold(uuid, text) is '4114-queue-start-locks.sql: locks a press counter before a hero is locked. Counts nothing.';

-- ── §2 THE SIX, AND THE QUEUE'S SWEEP ───────────────────────────────────────────────────────────────
do $mig$
declare r record; v_def text; v_sig text;
begin
  foreach v_sig in array array['public.hr_job_queue_start(uuid)', 'public.hr_hunt_after_start(uuid)', 'public.hr_keep_going_press(uuid)', 'public.hr_carry_on(integer[],bigint,uuid,jsonb)',
    'public.hr_farm_tend(integer,text,bigint,uuid)', 'public.hr_farm_harvest_replant(integer,integer,uuid)', 'public.hr_job_queue_sweep(integer,uuid)'] loop
    if to_regprocedure(v_sig) is null then raise exception 'PRECONDITION: % is missing', v_sig; end if;
    v_def := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
    continue when strpos(v_def, 'QUEUE-START-LOCKS (4114') > 0;
    for r in select * from (values
    ('public.hr_job_queue_start(uuid)', $o$          v_r := public.hr_trade_order_start(v_t.slot, q.recipe, v_n, coalesce((v_d #>> '{work,gold}')::bigint, (v_d->>'fee')::bigint), md5('job_queue:' || q.id::text)::uuid);
$o$, $n$          -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): the door's own body, not the door. It counts a press, and a counter is locked before a hero, never after
          perform public.hr_access_check();
          v_r := case when public.hr_flag_on('work_benches')
                      then public.hr_trade_job_begin(v_t.slot, q.recipe, null, v_n, coalesce((v_d #>> '{work,gold}')::bigint, (v_d->>'fee')::bigint), md5('job_queue:' || q.id::text)::uuid)
                      else jsonb_build_object('ok', false, 'error', 'not_open') end;
$n$),
    ('public.hr_job_queue_start(uuid)', $o$  perform public.hr_hunt_lock(v_t.user_id, v_t.slot);
$o$, $n$  -- QUEUE-START-LOCKS: tried, never waited on: this sweep may hold other heroes. Busy: the row stays pending and the next minute tries again
  if not pg_try_advisory_xact_lock(hashtextextended(v_t.user_id::text || ':' || v_t.slot::text, 0)) then return null; end if;
  perform 1 from public.player_state where user_id = v_t.user_id and slot = v_t.slot for update skip locked;
  if not found and exists (select 1 from public.player_state where user_id = v_t.user_id and slot = v_t.slot) then return null; end if;
  perform public.hr_hunt_lock(v_t.user_id, v_t.slot);
$n$),
    ('public.hr_job_queue_sweep(integer,uuid)', $o$      -- one that raises every time (a banned account, one set to be deleted) is given up after ten minutes, or enough of them would fill the sweep
$o$, $n$      -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): a row or key that was busy says nothing about this start, however late it is (QS-LATE)
      continue when sqlstate in ('55P03', '40P01');
      -- one that raises every time (a banned account, one set to be deleted) is given up after ten minutes, or enough of them would fill the sweep
$n$),
    ('public.hr_hunt_after_start(uuid)', $o$  if not found or v_s.after_done->>'state' is distinct from 'pending' then return null; end if;
$o$, $n$  if not found or v_s.after_done->>'state' is distinct from 'pending' then return null; end if;
  -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): the sweep starts an account's heroes one after the other: its press counters first
  perform public.hr_rpc_hold(v_s.user_id, 'hunt');
  perform public.hr_rpc_hold(v_s.user_id, 'bank_move');
$n$),
    ('public.hr_keep_going_press(uuid)', $o$    return jsonb_build_object('went', 0); end if;
  -- (1) THE LOCKS, the house order (hr_carry_on's): every party a waiting hero sits in or is planned into, then every waiting hero
$o$, $n$    return jsonb_build_object('went', 0); end if;
  -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): the account's press counters before its heroes, as a press of the player takes them
  perform public.hr_rpc_hold(p_uid, 'hunt');
  perform public.hr_rpc_hold(p_uid, 'bank_move');
  -- (1) THE LOCKS, the house order (hr_carry_on's): every party a waiting hero sits in or is planned into, then every waiting hero
$n$),
    ('public.hr_carry_on(integer[],bigint,uuid,jsonb)', $o$  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
$o$, $n$  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): its loot press counts here too, so that counter is held before the heroes
  perform public.hr_rpc_hold(v_uid, 'bank_move');
$n$),
    ('public.hr_farm_tend(integer,text,bigint,uuid)', $o$    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
$o$, $n$    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): its planting and watering count too, so those counters are held before the hero
  perform public.hr_rpc_hold(v_uid, 'farm_plant');
  perform public.hr_rpc_hold(v_uid, 'farm_water');
$n$),
    ('public.hr_farm_harvest_replant(integer,integer,uuid)', $o$    return public.hr_note_rejection('farm_replant', p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
$o$, $n$    return public.hr_note_rejection('farm_replant', p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  -- QUEUE-START-LOCKS (4114-queue-start-locks.sql): its planting counts too, so that counter is held before the hero
  perform public.hr_rpc_hold(v_uid, 'farm_plant');
$n$)
    ) x(sig, was, now_) where x.sig = v_sig loop
      if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception 'PIN: % no longer holds "%" once; re-derive', v_sig, left(btrim(r.was), 60); end if;
      v_def := replace(v_def, r.was, r.now_);
    end loop;
    if strpos(v_def, 'QUEUE-START-LOCKS (4114') = 0 then raise exception 'PIN: % was spliced with no mark', v_sig; end if;
    execute v_def;
  end loop;
end $mig$;
alter function public.hr_job_queue_sweep(integer, uuid) set lock_timeout = '200ms';
alter function public.hr_hunt_after_sweep(integer) set lock_timeout = '200ms';
alter function public.hr_job_then_sweep(integer, uuid) set lock_timeout = '200ms';

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ───────────────
do $chk$
declare v_src text; v_n int; c_u constant uuid := '00000000-0000-4000-a000-000000004114';
begin
  select p.prosrc into v_src from pg_proc p where p.oid = 'public.hr_job_queue_start(uuid)'::regprocedure;
  if strpos(v_src, 'public.hr_trade_order_start(') > 0 or strpos(v_src, 'public.hr_trade_job_begin(') = 0 then
    raise exception 'VERIFY(a): the queue''s start still counts a press under the hero''s lock'; end if;
  if strpos(v_src, 'public.hr_access_check()') = 0 or strpos(v_src, 'hr_flag_on(''work_benches'')') = 0 then
    raise exception 'VERIFY(b): a check of the door was dropped'; end if;
  if has_function_privilege('authenticated', 'public.hr_rpc_hold(uuid,text)', 'execute') or has_function_privilege('anon', 'public.hr_rpc_hold(uuid,text)', 'execute') then
    raise exception 'VERIFY(c): a client can hold a counter'; end if;
  if strpos(v_src, 'pg_try_advisory_xact_lock(') = 0 or strpos(v_src, 'pg_try_advisory_xact_lock(') > strpos(v_src, 'public.hr_hunt_lock(') then
    raise exception 'VERIFY(e): the queue''s start waits for a hero with others in hand'; end if;
  select count(*) into v_n from pg_proc p where p.oid in ('public.hr_job_queue_sweep(integer,uuid)'::regprocedure, 'public.hr_hunt_after_sweep(integer)'::regprocedure, 'public.hr_job_then_sweep(integer,uuid)'::regprocedure)
    and p.proconfig @> array['lock_timeout=200ms'];
  if strpos((select p.prosrc from pg_proc p where p.oid = 'public.hr_job_queue_sweep(integer,uuid)'::regprocedure), 'continue when sqlstate in (''55P03'', ''40P01'')') = 0 then
    raise exception 'VERIFY(g): a busy row gives a late start up'; end if;
  if v_n <> 3 then raise exception 'VERIFY(f): a sweep waits without a limit'; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict do nothing;
    perform public.hr_rate_ok(c_u, 'rpc:hunt', 30, interval '1 minute'), public.hr_rpc_hold(c_u, 'hunt'), public.hr_rpc_hold(c_u, 'bank_move');
    select sum(n) into v_n from public.hr_rate_counters where user_id = c_u;
    if v_n is distinct from 1 then raise exception 'VERIFY(d): a hold counted a press (%)', v_n; end if;
    raise exception using errcode = 'HRV14', message = 'probe done';
  exception when sqlstate 'HRV14' then null; end;
  raise notice '4114-queue-start-locks: the press counter is locked before a hero in all six; all green';
end $chk$;
