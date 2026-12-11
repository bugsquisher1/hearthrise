-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1194-tally-own-heroes-take.sql — A TALLY TASK ONE OF YOUR HEROES TAKES IN A PARTY IS TAKEN BY YOUR OTHER HEROES IN
--   THAT PARTY AT ONCE, NO CARD TO PRESS (lane/tally-offer-toasts, systems-engineer, 2026-12-09).
--
-- STATUS: supabase/migration-notes/1194-tally-own-heroes-take.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1182-tally-decline-remembered.sql, whose hr_tally_ask_party it
--   RESTATES whole (PINNED in §0 on 1182's image). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its
--   §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- Live audit 2026-12-07 (P2): a player's own recruits in a party each got a stacked "Take it too?" card for a boss task their own hero
-- had just taken, every one a manual Take, with the auto-accept box off by default. A player taking a task with one of his heroes has
-- already chosen it for the account: his other heroes in that party take it too, through the same take a follower's uses.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_tally_ask_party RESTATED: a member of the SAME ACCOUNT as the taker is taken at once (hr_tally_take, p_wait false, via 'own',
--   journalled with by_user / by_slot / party), exactly as a follower of the crown is; a take it refuses (no armor weight, hunting, full)
--   leaves a card with that reason, as before. Its own No thanks within 24 hours still outranks it (the skip, and hr_tally_take's re-read
--   under the hero's lock, both unchanged). Another account's hero is unchanged: the crown's follower is taken, anyone else is asked.
-- Unchanged: every other body, the section's shape, every client refusal code.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None across accounts: the new branch fires only when the member's user_id equals the taker's (the caller's own auth.uid, via
-- hr_tally_accept / hr_tally_ask_answer). No value moves at a take; the pay stays hr_tally_claim's, day-capped. Journalled (via 'own').
-- ON THE EA SECURITY LIST beside S-84 (it restates the verb that writes another hero's tally row; here only the caller's own heroes').
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- One more equality per member a take; a take instead of a card row for own heroes. Nothing per tick.
--
-- EDGE: none. CLIENT: the card for own heroes of one take is one line naming them (src/shell/tally-asks.js), lane/tally-offer-toasts.
-- REVERSIBLE: restate hr_tally_ask_party from 1182-tally-decline-remembered.sql (md5 0db28ef8). No begin/commit. No cron.* write.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)') is null then
    raise exception 'PRECONDITION: apply 1182-tally-decline-remembered.sql first'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_tally_ask_party(uuid,integer,text)');
  -- ...or 1199-tally-own-take.sql's (cf9181e7: it restates this body after this file; a retry of the staged tail finds it here, lays this
  -- file's image back, and 1199's retry lays its own again)
  if v_md5 is null or v_md5 not in ('0db28ef8353d7d99543d01bb52e9b5c5', '8057ac0a6f9185dc6e8d89d9dca364c3', 'cf9181e770b7ce407fd2934eeee46b22') then
    raise exception 'PIN: hr_tally_ask_party is neither 1182''s image (0db28ef8) nor this file''s own: md5 % - re-derive this restatement', v_md5; end if;
end $mig$;

-- ── §1 THE ASK (RESTATED WHOLE: 1182's body, the taker's own heroes take it at once) ──
create or replace function public.hr_tally_ask_party(p_user uuid, p_slot integer, p_task text)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
declare v_party uuid; v_is_lead boolean := false; v_m record; v_r jsonb; v_why text; v_by jsonb;
begin
  -- TALLY-PARTY (1177-tally-party.sql): every other hero of the taker's party is asked; the leader's take is taken at once by a hero
  -- set to follow it. A hero holding the task already is not asked. A courtesy over a take already made: a failure here asks nothing
  -- more, never undoes the take.
  -- SEC-TALLY (Security 2026-12-06): THE LEADER IS THE PARTY'S CROWN, hunt_parties.leader_user / leader_slot: the seat every party window
  -- marks, the one that kicks and disbands, the one a follower agreed to follow. Never hr_party_lead_of: that is an own party's default
  -- (the pin, else the front role, then Level), and in a party with another account's hero it named a GUEST (a tank, or anyone who
  -- out-levelled the crown), whose take then landed on every follower while the crowned leader's only asked. The party's row is held
  -- first (key share, tried, never waited on): no seat leaves, no crown passes and the party does not close until this take commits, so
  -- a follower is a member when its take lands, never one removed a moment before; a party verb in flight makes this take ask only.
  -- TALLY-DECLINE (1182-tally-decline-remembered.sql): a hero that said No thanks to this task in the last 24 hours is neither asked again
  -- nor auto-taken for it, the crown's take included (its own No outranks its standing Yes). The sweep deletes a dead card and a tombstone
  -- 24 hours old; a tombstone outlives the party it was declined in (the No is about the task).
  -- TALLY-OWN (1194-tally-own-heroes-take.sql, live audit 2026-12-07): a hero of the taker's OWN account is taken at once (via 'own'),
  -- crown or not: the player chose the task for the account. A refused take leaves the card with its reason; its own No still outranks.
  select m.party_id into v_party from public.hunt_party_members m
    join public.hunt_parties p on p.id = m.party_id and p.closed_at is null
   where m.user_id = p_user and m.slot = p_slot;
  if v_party is null then return; end if;
  perform 1 from public.hunt_parties p where p.id = v_party and p.closed_at is null for key share skip locked;
  if found then
    select p.leader_user = p_user and p.leader_slot = p_slot into v_is_lead from public.hunt_parties p where p.id = v_party;
  end if;
  v_is_lead := coalesce(v_is_lead, false);
  v_by := jsonb_build_object('by_user', p_user, 'by_slot', p_slot, 'party', v_party);
  for v_m in select m.user_id, m.slot from public.hunt_party_members m
              where m.party_id = v_party and not (m.user_id = p_user and m.slot = p_slot) order by m.seat loop
    begin
      delete from public.hero_tally_asks a where a.user_id = v_m.user_id and a.slot = v_m.slot
         and case when a.declined_at is null then not public.hr_tally_ask_live(a.party_id, a.user_id, a.slot, a.from_user, a.from_slot, a.at)
                  else a.declined_at <= now() - interval '24 hours' end;
      continue when exists (select 1 from public.hero_tally_tasks x where x.user_id = v_m.user_id and x.slot = v_m.slot and x.task_id = p_task);
      continue when exists (select 1 from public.hero_tally_asks d where d.user_id = v_m.user_id and d.slot = v_m.slot and d.task_id = p_task
                              and d.declined_at > now() - interval '24 hours');
      if v_m.user_id = p_user
         or (v_is_lead and exists (select 1 from public.hero_party_follow f where f.user_id = v_m.user_id and f.slot = v_m.slot and f.leader_choices)) then
        v_r := public.hr_tally_take(v_m.user_id, v_m.slot, p_task, null, false, case when v_m.user_id = p_user then 'own' else 'follow' end, v_by);
        continue when coalesce(v_r->>'ok', '') = 'true';
        -- SEC-S84: the follower said No after the read above; its take re-read it under the follower's lock
        continue when v_r->>'error' = 'declined';
      else
        v_r := public.hr_tally_blocker(v_m.user_id, v_m.slot, p_task, null,
          exists (select 1 from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot and h.ended_at is null));
      end if;
      v_why := nullif(v_r->>'error', 'busy');
      -- SEC-S84: a card's row is written over only while it is a card; a No that commits while this ask is in flight holds the row's lock,
      -- and the upsert, once it has waited, reads that No and leaves it (tests/tally-party-race.mjs R5)
      insert into public.hero_tally_asks as a (user_id, slot, task_id, party_id, from_user, from_slot, reason)
        values (v_m.user_id, v_m.slot, p_task, v_party, p_user, p_slot, v_why)
        on conflict (user_id, slot, task_id) do update
          set party_id = excluded.party_id, from_user = excluded.from_user, from_slot = excluded.from_slot, reason = excluded.reason, at = now()
          where a.declined_at is null;
    exception when others then
      raise warning 'hr_tally_ask_party: % / % not asked (%)', v_m.user_id, v_m.slot, sqlerrm;
    end;
  end loop;
end $fn$;

-- ── §2 THE GRANTS (as 1182 set them; CREATE OR REPLACE keeps them, re-stated so this file stands alone) ──
revoke all on function public.hr_tally_ask_party(uuid, integer, text) from public, anon, authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_tally_ask_party(uuid, integer, text) from hr_engine;
  end if;
end $$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the restated image, the helper runs for no client role, hygiene STRICT
-- (b) one account, three heroes in one party (slot 0 wears the crown; nobody set to follow), and another account's hero D: slot 1 (no
--     crown) takes a task. Slot 0 holds it (journalled via own, naming slot 1 and the party) with no card; slot 2, whose tally is full,
--     holds nothing and has ONE card whose reason is tally_full; D holds nothing and has a plain card. (Slot 2 was a hero with no armor
--     weight, refused weight_needed, until 1199-tally-own-take.sql: the server now picks a weight, so a retry of this file over 1199's
--     take would take it. A full tally is refused by both images, before any weight is read.)
-- (c) slot 2's No thanks on it, then slot 0 drops and takes it again: slot 2 is neither taken nor asked (its own No outranks)
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001193a1';
  c_d constant uuid := '000000d7-0000-4000-a000-0000001193d4';
  v jsonb; v_party uuid; v_task text; v_r text; v_s int;
begin
  -- (a)
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_tally_ask_party(uuid,integer,text)'::regprocedure) is distinct from '8057ac0a6f9185dc6e8d89d9dca364c3' then
    raise exception 'tally-own §4(a): the restated body did not land on this file''s image'; end if;
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, 'public.hr_tally_ask_party(uuid,integer,text)', 'execute') then
      raise exception 'tally-own §4(a): hr_tally_ask_party is executable by %', v_r; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  select t.task_id into v_task from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
   where g.ends_at_level is null order by t.ord limit 1;
  if v_task is null then raise exception 'tally-own §4-harness: no tally task on an open ground'; end if;
  begin
    insert into auth.users (id) values (c_a), (c_d) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'tally-own §4 probe'), (c_d, 'tally-own §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    foreach v_s in array array[0, 1, 2] loop
      v := public.hr_create_character(v_s);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'tally-own §4-harness: hero % was refused: %', v_s, v; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', c_d::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'tally-own §4-harness: D was refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_a, c_d);
    insert into public.hero_tally (user_id, slot, weight) values (c_a, 0, 'light'), (c_a, 1, 'light'), (c_d, 0, 'light')
      on conflict (user_id, slot) do update set weight = 'light';
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target)
      select c_a, 2, x.n, x.task_id, x.target
        from (select t.task_id, t.target, row_number() over (order by t.ord, t.task_id)::int as n
                from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
               where t.task_id <> v_task and not t.party and g.ends_at_level is null) x
       where x.n <= (select c.held_max from public.hr_tally_config c where c.only_row);
    v_party := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_party, c_a, 1);
    perform public.hr_party_seat_into(v_party, c_a, 2);
    perform public.hr_party_seat_into(v_party, c_d, 0);
    if not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a and leader_slot = 0) then
      raise exception 'tally-own §4-harness: slot 0 does not wear the crown'; end if;
    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_accept(1, v_task, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-own §4(b): slot 1''s take answered %', v; end if;
    if not exists (select 1 from public.hero_tally_tasks where user_id = c_a and slot = 0 and task_id = v_task)
       or jsonb_array_length(public.hr_tally_party_view(c_a, 0)->'asks') <> 0
       or not exists (select 1 from public.player_ledger where user_id = c_a and intent = 'tally_accept:' || v_task
                       and meta->>'via' = 'own' and meta->>'by_slot' = '1' and meta->>'party' = v_party::text) then
      raise exception 'tally-own §4(b): the own crown hero was not taken (%)', public.hr_tally_party_view(c_a, 0); end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_a and slot = 2 and task_id = v_task)
       or jsonb_array_length(public.hr_tally_party_view(c_a, 2)->'asks') <> 1
       or (public.hr_tally_party_view(c_a, 2)->'asks'->0->>'reason') is distinct from 'tally_full' then
      raise exception 'tally-own §4(b): the own hero with a full tally has no card with its reason (%)', public.hr_tally_party_view(c_a, 2); end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_d and task_id = v_task)
       or jsonb_array_length(public.hr_tally_party_view(c_d, 0)->'asks') <> 1 then
      raise exception 'tally-own §4(b): another account''s hero was taken, or not asked (%)', public.hr_tally_party_view(c_d, 0); end if;
    -- (c)
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_ask_answer(2, (select id from public.hero_tally_asks where user_id = c_a and slot = 2 and task_id = v_task), false, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-own §4-harness: slot 2''s No answered %', v; end if;
    insert into public.hero_tally (user_id, slot, weight) values (c_a, 2, 'light') on conflict (user_id, slot) do update set weight = 'light';
    delete from public.hr_rate_counters where user_id = c_a;
    if coalesce(public.hr_tally_drop(0, v_task, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-own §4-harness: slot 0''s drop refused'; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    if coalesce(public.hr_tally_accept(0, v_task, null, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-own §4-harness: slot 0''s take refused'; end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_a and slot = 2 and task_id = v_task)
       or jsonb_array_length(public.hr_tally_party_view(c_a, 2)->'asks') <> 0 then
      raise exception 'tally-own §4(c): an own hero that said No was taken or asked again (%)', public.hr_tally_party_view(c_a, 2); end if;
    raise exception using errcode = 'P0001', message = 'tally-own §4 ok';
  exception when raise_exception then
    if sqlerrm <> 'tally-own §4 ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $chk$;
