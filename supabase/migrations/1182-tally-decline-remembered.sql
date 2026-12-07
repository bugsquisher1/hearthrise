-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1182-tally-decline-remembered.sql — A "NO THANKS" ON A PARTY TALLY CARD IS REMEMBERED FOR 24 HOURS: THAT TASK IS
--   NOT OFFERED TO THAT HERO AGAIN, AND NOT AUTO-TAKEN FOR IT (lane/prep-bar-tally, backend-architect, 2026-12-07).
--
-- STATUS: supabase/migration-notes/1182-tally-decline-remembered.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1177-tally-party.sql, whose three bodies below it RESTATES whole
--   (PINNED in §0 on 1177's images). It writes no function 1181-prep-bar-one-rule.sql writes. Applied as ONE transaction by the apply tool;
--   never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- 1177 deleted a card on No thanks, so the next take of that task by any hero of the party (a member dropping and taking it again, the
-- crown taking it from its own card) asked again, and a hero set to "Auto-accept the party leader's choices" was simply GIVEN a task it had
-- just said no to. 13-security-list.md S-82 accepted the first as a residual ("a member can re-offer a task the hero declined"). Now the
-- No is kept as a tombstone, one row per hero and task, for 24 hours from the press.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hero_tally_asks.declined_at timestamptz (NEW column, null = a card; set = the hero's No thanks to that task, a TOMBSTONE).
-- hr_tally_ask_answer  RESTATED: No thanks sets declined_at = now() on the card (was: deleted it); a declined card answers ask_gone,
--                      as a gone one did. Same signature, key, receipt, grants and answer (`declined: true`, the envelope).
-- hr_tally_ask_party   RESTATED: a hero whose tombstone for the task is under 24 hours old is skipped: no card and NO AUTO-TAKE, the
--                      crown's take included (the hero's own No outranks its standing Yes). The sweep it runs per member deletes a dead
--                      card (as before) and a tombstone 24 hours old; a tombstone does not die with the party (the No is about the task,
--                      so a new party's take of it within the day is not offered either). Every SEC-TALLY rule unchanged.
-- hr_tally_party_view  RESTATED: lists no tombstone.
-- hr_tally_take        RESTATED (SEC-S84, below): a take for ANOTHER hero (p_wait false: the crown's follow take) re-reads the No under
--                      that hero's lock and answers `declined` (an internal code: no client ever reads it). A take of the hero's own
--                      still deletes its row for the task (a tombstone too: held, the No is moot).
-- Unchanged: hr_tally_ask_live, hr_tally_accept, hr_party_follow_set, the section's shape, every client refusal code.
--
-- ── SEC-S84 (Security review of S-84, 2026-12-07: GO-WITH-CHANGES, landed here while STAGED) ─────────────────
--   THE RE-ASK NEVER WRITES OVER A NO. The card upsert in hr_tally_ask_party updates a row only `where a.declined_at is null`: a No that
--     commits after this ask read no tombstone holds the card's row lock, the upsert waits on it and then reads the committed No and
--     leaves it (before, `declined_at = null` erased it and re-listed the card). Raced on PostgreSQL 17: tests/tally-party-race.mjs R5.
--   THE FOLLOW TAKE RE-READS THE NO UNDER THE FOLLOWER'S LOCK. The ask's tombstone read runs before the follower's lock is tried, so a No
--     that committed between the two was taken over by the crown's take. hr_tally_take now reads it after hr_hunt_lock and answers
--     `declined`; the ask then neither takes nor asks (tests/tally-party.mjs TP-12 plants the No at the take's door).
--   THE NO IS ABOUT THE TASK, NOT THE PARTY: B's No in one party holds when B hops to another whose crown takes the task (TP-11).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The decline writes the card it already holds FOR UPDATE under the hero's lock (the house order, unchanged). The ask loop reads the
-- tombstone inside the member's own subtransaction, beside the held check. Two tabs (Take and No thanks, tests/tally-party-race.mjs R3):
-- No thanks first, the Take reads a declined card and answers ask_gone; Take first, the row is gone and No thanks answers ask_gone. A
-- replayed key answers its stored result (hr_intent_replay, unchanged).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Narrows S-82: a member can no longer re-offer a declined task within the day, and the crown can no longer land one on a follower that
-- declined it. A tombstone is written only by the hero's own No thanks on its own card (auth.uid and slot, the card's row lock); it can only
-- stop offers to that hero, never cause a take or move a value. One row per hero and task (the table's unique key), swept at the next ask.
-- ON THE EA SECURITY LIST (13-security-list.md S-84): it restates a verb that writes another account's tally row.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- No new row kind: the card's own row stays one more day instead of going at once (at most one a hero and task). One more indexed
-- lookup a member a take; one more predicate in the section. Nothing per tick.
--
-- EDGE: none. CLIENT: the card's "Auto-accept the party leader's choices" box (src/shell/widgets/alerts.js) reads the same section.
-- REVERSIBLE: `delete from public.hero_tally_asks where declined_at is not null`, restate the four bodies from 1177-tally-party.sql
--   (md5 770155cd, bdcee420, 4d24b1fe, d0560ab6), then drop the column. No begin/commit. No cron.* write.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v record; v_md5 text;
begin
  if to_regclass('public.hero_tally_asks') is null or to_regprocedure('public.hr_tally_ask_live(uuid,uuid,integer,uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)') is null then
    raise exception 'PRECONDITION: apply 1177-tally-party.sql first'; end if;
  for v in select * from (values
      ('public.hr_tally_ask_party(uuid,integer,text)', '770155cd0cb41ba39c764ffa6b1fcb85', '0db28ef8353d7d99543d01bb52e9b5c5'),
      ('public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', 'bdcee420f0492102ff537aaa462160aa', '13e03622d03fb34183ec40a0a8c28f76'),
      ('public.hr_tally_party_view(uuid,integer)', '4d24b1fefaabf7b504c5b8003d48e606', '0fffb382285d3ec7ffa3e4a8bb187b20'),
      ('public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', 'd0560ab6151d28b26a8432b983c0ca29', '4d2a38eb11f00eacbc9f1614094ac2d2')) x(fn, was, own) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v.fn);
    if v_md5 is null or v_md5 not in (v.was, v.own) then
      raise exception 'PIN: % is neither 1177-tally-party.sql''s image (%) nor this file''s own: md5 % - another file moved it; re-derive this restatement',
        v.fn, v.was, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE TOMBSTONE ─────────────────────────────────────────────────────────
alter table public.hero_tally_asks add column if not exists declined_at timestamptz;
comment on column public.hero_tally_asks.declined_at is
  '1182-tally-decline-remembered.sql: null = a card waiting for Take or No thanks; set = the hero''s No thanks to this task (a tombstone): the task is neither offered to this hero again nor auto-taken for it until 24 hours after this time. Written only by hr_tally_ask_answer.';
comment on table public.hero_tally_asks is
  '1177-tally-party.sql: a tally task another hero of this party took, offered to this hero. Gone when taken, after 24 hours, or when the party changes. 1182-tally-decline-remembered.sql: a No thanks keeps the row as a tombstone (declined_at) for 24 hours, whatever party the hero is in.';

-- ── §2a THE CARD'S ANSWER (RESTATED WHOLE: 1177's verb, No thanks keeps the row as a tombstone) ──
create or replace function public.hr_tally_ask_answer(p_slot integer, p_ask uuid, p_take boolean, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'tally_ask';
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_a public.hero_tally_asks%rowtype;
begin
  -- TALLY-PARTY (1177-tally-party.sql): take or decline a task another hero of this party took. Only this hero's own card.
  -- TALLY-DECLINE (1182-tally-decline-remembered.sql): No thanks keeps the card as a tombstone (declined_at) for 24 hours, so the task is not
  -- offered to this hero again nor auto-taken for it (hr_tally_ask_party); a declined card answers ask_gone, as a gone one did.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null or p_ask is null or p_take is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_verb := c_verb || ':' || p_ask::text || ':' || case when p_take then 'take' else 'decline' end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- SEC-TALLY (Security 2026-12-06): THE HERO'S LOCK, THEN ITS CARD (the house order). Card first, a leader's take that had tried this
  -- hero's lock and got it waited on the card while this answer waited on the hero: a deadlock this press lost (race R2).
  perform public.hr_hunt_lock(v_uid, p_slot);
  select * into v_a from public.hero_tally_asks a where a.id = p_ask and a.user_id = v_uid and a.slot = p_slot for update;
  if not found or v_a.declined_at is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'ask_gone')); end if;
  if not public.hr_tally_ask_live(v_a.party_id, v_a.user_id, v_a.slot, v_a.from_user, v_a.from_slot, v_a.at) then
    delete from public.hero_tally_asks where id = p_ask;
    return jsonb_build_object('ok', false, 'error', 'ask_gone', 'tally_party', public.hr_tally_party_view(v_uid, p_slot));
  end if;
  if p_take then
    v_r := public.hr_tally_take(v_uid, p_slot, v_a.task_id, null, true, 'ask',
      jsonb_build_object('from_user', v_a.from_user, 'from_slot', v_a.from_slot, 'party', v_a.party_id));
    if coalesce(v_r->>'ok', '') <> 'true' then
      if v_r->>'error' = 'already_held' then delete from public.hero_tally_asks where id = p_ask;
      else update public.hero_tally_asks set reason = left(v_r->>'error', 32) where id = p_ask; end if;
      return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('tally_party', public.hr_tally_party_view(v_uid, p_slot)));
    end if;
    perform public.hr_tally_ask_party(v_uid, p_slot, v_a.task_id);
  else
    update public.hero_tally_asks set declined_at = now() where id = p_ask;
    v_r := jsonb_build_object('ok', true, 'task', v_a.task_id, 'declined', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- rule 11 (CLAUDE.md section 6): the answer carries the hero's envelope, so the client takes it as a load and asks no hr_load
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §2b THE ASK (RESTATED WHOLE: 1177's helper, a hero's No stands 24 hours) ──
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
      if v_is_lead and exists (select 1 from public.hero_party_follow f where f.user_id = v_m.user_id and f.slot = v_m.slot and f.leader_choices) then
        v_r := public.hr_tally_take(v_m.user_id, v_m.slot, p_task, null, false, 'follow', v_by);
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

-- ── §2c THE SECTION (RESTATED WHOLE: 1177's view, no tombstone listed) ───────
create or replace function public.hr_tally_party_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TALLY-PARTY (1177-tally-party.sql): the setting and the live cards, newest first.
  -- SEC-TALLY (Security 2026-12-06): never a card for a task the hero holds now (the Start's entry take, a crossing take): its Take could
  -- only be refused already_held, the browser saying one thing while the server says another (CLAUDE.md section 6).
  -- TALLY-DECLINE (1182-tally-decline-remembered.sql): never a tombstone (a No thanks kept 24 hours): it was answered.
  -- PLAN-CACHE (tests/settle-budget.mjs SB-3): plpgsql, so PostgreSQL 17 plans it once a backend, not once a call (a section every
  -- envelope reads, a settle's four heroes included).
  return jsonb_build_object(
    'follow', coalesce((select f.leader_choices from public.hero_party_follow f where f.user_id = p_user and f.slot = p_slot), false),
    'asks', coalesce((select jsonb_agg(x.j order by x.at desc, x.id) from (
        select a.id, a.at, jsonb_build_object('id', a.id, 'task', a.task_id, 'hunt', c.hunt_id,
                 'from', left(public.hr_character_name(a.from_user, a.from_slot), 24), 'reason', a.reason, 'at', a.at) as j
          from public.hero_tally_asks a join public.hr_tally_tasks c on c.task_id = a.task_id
         where a.user_id = p_user and a.slot = p_slot and a.declined_at is null
           and public.hr_tally_ask_live(a.party_id, a.user_id, a.slot, a.from_user, a.from_slot, a.at)
           and not exists (select 1 from public.hero_tally_tasks t where t.user_id = a.user_id and t.slot = a.slot and t.task_id = a.task_id)
         order by a.at desc, a.id limit 6) x), '[]'::jsonb));
end $fn$;

-- ── §2d THE TAKE (RESTATED WHOLE: 1177's helper, a take for another hero re-reads its No under its lock) ──
create or replace function public.hr_tally_take(p_user uuid, p_slot integer, p_task text, p_weight text, p_wait boolean, p_via text,
                                                p_by jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_s public.hunt_sessions%rowtype; v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype;
        v_w text; v_place int; v_err jsonb;
begin
  -- TALLY-PARTY (1177-tally-party.sql): one take, for the caller (p_wait) or for another hero of its party (never waits on its lock).
  -- SEC-TALLY (Security 2026-12-06): p_by names who caused a take that is not the hero's own board press (the crown it follows:
  -- by_user, by_slot, party; the hero whose card it answered: from_user, from_slot, party). It rides in the journal row.
  -- SEC-S84 (1182-tally-decline-remembered.sql, Security 2026-12-07): a take for ANOTHER hero reads that hero's No again under its lock;
  -- the ask's own read ran before the lock was tried, so a No that committed in between was taken over. `declined` is internal.
  if not p_wait then
    if not pg_try_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_slot::text, 0)) then
      return jsonb_build_object('ok', false, 'error', 'busy'); end if;
    perform 1 from public.player_state where user_id = p_user and slot = p_slot for update skip locked;
    if not found then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  end if;
  v_s := public.hr_hunt_lock(p_user, p_slot);
  if not p_wait and exists (select 1 from public.hero_tally_asks d where d.user_id = p_user and d.slot = p_slot and d.task_id = p_task
                              and d.declined_at > now() - interval '24 hours') then
    return jsonb_build_object('ok', false, 'error', 'declined'); end if;
  v_err := public.hr_tally_blocker(p_user, p_slot, p_task, p_weight, v_s.id is not null);
  if v_err is not null then return v_err; end if;
  select * into v_t from public.hr_tally_tasks where task_id = p_task;
  select * into v_cfg from public.hr_tally_config where only_row;
  select h.weight into v_w from public.hero_tally h where h.user_id = p_user and h.slot = p_slot;
  if p_weight is not null and p_weight is distinct from v_w then
    insert into public.hero_tally as h (user_id, slot, weight) values (p_user, p_slot, p_weight)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_user and x.slot = p_slot and x.place = g);
  insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (p_user, p_slot, v_place, p_task, v_t.target);
  perform public.hr_tally_journal(p_user, p_slot, 'tally_accept:' || p_task, jsonb_build_object('task', p_task, 'place', v_place,
    'target', v_t.target, 'weight', coalesce(p_weight, v_w)) || case when p_via is null then '{}'::jsonb else jsonb_build_object('via', p_via) end
    || coalesce(p_by, '{}'::jsonb));
  delete from public.hero_tally_asks a where a.user_id = p_user and a.slot = p_slot and a.task_id = p_task;
  return jsonb_build_object('ok', true, 'task', p_task, 'place', v_place);
end $fn$;

-- ── §3 THE GRANTS (as 1177 set them; CREATE OR REPLACE keeps them, re-stated so this file stands alone) ──
revoke all on function public.hr_tally_take(uuid, integer, text, text, boolean, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_ask_party(uuid, integer, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_party_view(uuid, integer) from public, anon, authenticated, service_role;
revoke execute on function public.hr_tally_ask_answer(integer, uuid, boolean, uuid) from public, anon, service_role;
grant  execute on function public.hr_tally_ask_answer(integer, uuid, boolean, uuid) to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_tally_take(uuid, integer, text, text, boolean, text, jsonb) from hr_engine;
    revoke all on function public.hr_tally_ask_party(uuid, integer, text) from hr_engine;
    revoke all on function public.hr_tally_party_view(uuid, integer) from hr_engine;
    revoke all on function public.hr_tally_ask_answer(integer, uuid, boolean, uuid) from hr_engine;
  end if;
end $$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the column, the three post images, the helpers run for no client role, the verb authenticated only, hygiene STRICT
-- (b) a party of three opened by A (A wears the crown), B set to follow, C not: C (no crown) takes a task, A and B get cards; B's No thanks
--     keeps a tombstone, lists no card, and a second answer on it refuses ask_gone
-- (c) A, the crown, takes that task from its own card: B, who follows the crown, neither holds it nor is asked (its No outranks its Yes)
-- (d) C drops it and takes it again: B is not asked
-- (e) the tombstone 25 hours old: C drops it and takes it again: B is asked once more (a live card), its old No swept
-- (f) SEC-S84: a No set after the ask read none: the take for B re-reads it under B's lock and answers declined, taking nothing
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001182a1';
  c_b constant uuid := '000000d7-0000-4000-a000-0000001182b2';
  c_c constant uuid := '000000d7-0000-4000-a000-0000001182c3';
  v jsonb; v_u uuid; v_party uuid; v_task text; v_r text;
begin
  -- (a)
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hero_tally_asks'
                  and column_name = 'declined_at' and data_type = 'timestamp with time zone' and is_nullable = 'YES') then
    raise exception 'tally-decline §4(a): hero_tally_asks.declined_at is missing or not a nullable timestamptz'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_tally_ask_party(uuid,integer,text)'::regprocedure) is distinct from '0db28ef8353d7d99543d01bb52e9b5c5'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_tally_ask_answer(integer,uuid,boolean,uuid)'::regprocedure) is distinct from '13e03622d03fb34183ec40a0a8c28f76'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_tally_party_view(uuid,integer)'::regprocedure) is distinct from '0fffb382285d3ec7ffa3e4a8bb187b20'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)'::regprocedure) is distinct from '4d2a38eb11f00eacbc9f1614094ac2d2' then
    raise exception 'tally-decline §4(a): a restated body did not land on this file''s image'; end if;
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and (has_function_privilege(v_r, 'public.hr_tally_ask_party(uuid,integer,text)', 'execute')
       or has_function_privilege(v_r, 'public.hr_tally_party_view(uuid,integer)', 'execute')
       or has_function_privilege(v_r, 'public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', 'execute')) then
      raise exception 'tally-decline §4(a): an internal helper is executable by %', v_r; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', 'execute')
     or exists (select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                 where p.oid = 'public.hr_tally_ask_answer(integer,uuid,boolean,uuid)'::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
    raise exception 'tally-decline §4(a): hr_tally_ask_answer is in the wrong hands'; end if;
  if has_table_privilege('authenticated', 'public.hero_tally_asks', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.hero_tally_asks', 'select,insert,update,delete') then
    raise exception 'tally-decline §4(a): a client role reads or writes hero_tally_asks'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select t.task_id into v_task from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
   where g.ends_at_level is null order by t.ord limit 1;
  if v_task is null then raise exception 'tally-decline §4-harness: no tally task on an open ground'; end if;
  begin
    foreach v_u in array array[c_a, c_b, c_c] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'tally-decline §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'tally-decline §4-harness: the hero was refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u;
      insert into public.hero_tally (user_id, slot, weight) values (v_u, 0, 'light') on conflict (user_id, slot) do update set weight = 'light';
    end loop;
    v_party := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_party, c_b, 0);
    perform public.hr_party_seat_into(v_party, c_c, 0);
    if not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a and leader_slot = 0) then
      raise exception 'tally-decline §4-harness: the opener does not wear the crown'; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    if coalesce(public.hr_party_follow_set(0, true, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-decline §4-harness: follow_set refused'; end if;
    -- (b)
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    delete from public.hr_rate_counters where user_id = c_c;
    v := public.hr_tally_accept(0, v_task, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-decline §4(b): C''s take answered %', v; end if;
    if jsonb_array_length(public.hr_tally_party_view(c_b, 0)->'asks') <> 1 or jsonb_array_length(public.hr_tally_party_view(c_a, 0)->'asks') <> 1
       or exists (select 1 from public.hero_tally_tasks where user_id = c_b and task_id = v_task) then
      raise exception 'tally-decline §4(b): C''s take did not ask A and B (A %, B %)', public.hr_tally_party_view(c_a, 0), public.hr_tally_party_view(c_b, 0); end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_tally_ask_answer(0, (select id from public.hero_tally_asks where user_id = c_b and task_id = v_task), false, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (v->>'declined') is distinct from 'true'
       or jsonb_array_length(v->'envelope'->'tally_party'->'asks') <> 0
       or not exists (select 1 from public.hero_tally_asks where user_id = c_b and task_id = v_task and declined_at is not null) then
      raise exception 'tally-decline §4(b): No thanks answered % and left %', v, (select jsonb_agg(to_jsonb(a)) from public.hero_tally_asks a where a.user_id = c_b); end if;
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_tally_ask_answer(0, (select id from public.hero_tally_asks where user_id = c_b and task_id = v_task), true, gen_random_uuid());
    if v->>'error' is distinct from 'ask_gone' or exists (select 1 from public.hero_tally_tasks where user_id = c_b and task_id = v_task) then
      raise exception 'tally-decline §4(b): a Take on a declined card answered %', v; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_ask_answer(0, (select id from public.hero_tally_asks where user_id = c_a and task_id = v_task), true, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.hero_tally_tasks where user_id = c_a and task_id = v_task) then
      raise exception 'tally-decline §4(c): the crown''s Take answered %', v; end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_b and task_id = v_task)
       or jsonb_array_length(public.hr_tally_party_view(c_b, 0)->'asks') <> 0 then
      raise exception 'tally-decline §4(c): the crown''s take landed on, or asked, the follower that declined it (%)', public.hr_tally_party_view(c_b, 0); end if;
    -- (d)
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    delete from public.hr_rate_counters where user_id = c_c;
    if coalesce(public.hr_tally_drop(0, v_task, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-decline §4-harness: C''s drop refused'; end if;
    delete from public.hr_rate_counters where user_id = c_c;
    if coalesce(public.hr_tally_accept(0, v_task, null, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-decline §4-harness: C''s second take refused'; end if;
    if jsonb_array_length(public.hr_tally_party_view(c_b, 0)->'asks') <> 0 then
      raise exception 'tally-decline §4(d): a task B declined was offered again (%)', public.hr_tally_party_view(c_b, 0); end if;
    -- (e)
    update public.hero_tally_asks set declined_at = now() - interval '25 hours' where user_id = c_b and task_id = v_task;
    delete from public.hr_rate_counters where user_id = c_c;
    if coalesce(public.hr_tally_drop(0, v_task, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-decline §4-harness: C''s second drop refused'; end if;
    delete from public.hr_rate_counters where user_id = c_c;
    if coalesce(public.hr_tally_accept(0, v_task, null, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-decline §4-harness: C''s third take refused'; end if;
    if jsonb_array_length(public.hr_tally_party_view(c_b, 0)->'asks') <> 1
       or exists (select 1 from public.hero_tally_asks where user_id = c_b and declined_at is not null) then
      raise exception 'tally-decline §4(e): a No thanks 25 hours old still stands (%)', public.hr_tally_party_view(c_b, 0); end if;
    -- (f) SEC-S84: a No that lands after the ask read none: the crown's take for B re-reads it under B's lock and takes nothing
    update public.hero_tally_asks set declined_at = now() where user_id = c_b and task_id = v_task;
    v := public.hr_tally_take(c_b, 0, v_task, null, false, 'follow', jsonb_build_object('by_user', c_a, 'by_slot', 0, 'party', v_party));
    if v->>'error' is distinct from 'declined' or exists (select 1 from public.hero_tally_tasks where user_id = c_b and task_id = v_task) then
      raise exception 'tally-decline §4(f): a take for B over its No answered %', v; end if;
    raise exception using errcode = 'P0001', message = 'tally-decline §4 ok';
  exception when raise_exception then
    if sqlerrm <> 'tally-decline §4 ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $chk$;
