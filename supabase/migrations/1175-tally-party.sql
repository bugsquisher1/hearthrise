-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1175-tally-party.sql — TAMSIN'S TALLY IS PARTY-FRIENDLY: A TASK ONE HERO TAKES IS OFFERED TO THE REST OF ITS PARTY,
--   AND A HERO SET TO "AUTO-ACCEPT THE PARTY LEADER'S CHOICES" TAKES THE LEADER'S AT ONCE, BROWSER CLOSED (lane/tally-party,
--   game-designer, 2026-12-06; Tyler's ruling 2026-12-06).
--
-- STATUS: supabase/migration-notes/1175-tally-party.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1133-tally-outgrown.sql, whose hr_tally_accept it restates whole
--   (§0 pins it). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE DESIGN (game-designer, 2026-12-06) ───────────────────────────────────
-- How it plays: a party of four stands at her board. The leader takes "15 Giant Rats". Every other hero in the party gets a card:
--   "Bram took 15 Giant Rats. Take it too?" with Take / No thanks. A hero who ticked "Auto-accept the party leader's choices" never sees
--   the card: the task is already on its tally, even with its browser closed. The choice is made once and remembered (first principle).
-- · ANY hero's take asks the others (a non-leader's too). Only the LEADER's take is auto-accepted: the party's crown
--   (hunt_parties.leader_user / leader_slot, the seat every party window marks; SEC-TALLY below, Security 2026-12-06).
--   Taking it from a card asks the rest again, so nobody is left out; a hero who holds it already is never asked.
-- · A hero who cannot take it now (in a hunt, slots full, outgrown, no armour weight chosen yet) still gets the card, with the reason;
--   a follower whose auto-take was refused gets the card with that reason instead of a silent miss.
-- · The card goes when answered (either way), after 24 hours, or when either hero is no longer in that party (the party changed).
-- · Offline: the card is a server row (hero_tally_asks), projected in the `tally_party` section, so it waits for the hero's return;
--   the auto-accept flag is a server column (hero_party_follow.leader_choices), read inside the leader's verb.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hero_party_follow (NEW): per hero, leader_choices boolean. hero_tally_asks (NEW): one open ask per hero and task.
-- hr_tally_blocker (NEW, internal): the take's refusals, one place: no_character, tally_in_town, unknown_task, outgrown, already_held,
--   tally_full, weight_needed. hr_tally_take(p_user, p_slot, p_task, p_weight, p_wait, p_via, p_by) (NEW, internal): lock, blocker,
--   write, journal (tally_accept:<task>, meta `via` and p_by: who caused it, SEC-TALLY). For ANOTHER hero (p_wait false) it only TRIES
--   that hero's lock: a hero busy in its own verb gets a card instead.
-- hr_tally_accept (RESTATED WHOLE, marker TALLY-PARTY): the same verb, its key, receipt and answer; the take is hr_tally_take; then the
--   party is asked (hr_tally_ask_party).
-- hr_tally_ask_answer(p_slot, p_ask, p_take, p_idem) (NEW verb): take or decline one card of this hero's; refuses ask_gone.
-- hr_party_follow_set(p_slot, p_on, p_idem) (NEW verb): the setting. Both answer with the hero's envelope (`envelope`, rule 11).
-- `tally_party` section (NEW): { follow, asks: [{ id, task, hunt, from, reason, at }] }, live cards only, never one for a task held.
-- REFUSAL CODES NEW: ask_gone.
--
-- ── CONCURRENCY ──────────────────────────────────────────────────────────────
-- The taker holds its own hero lock (hr_hunt_lock). Another hero's is only TRIED (pg_try_advisory_xact_lock + player_state SKIP LOCKED):
--   two leaders' verbs can never wait on each other. A card upserts on (hero, task), so two takes write one card.
-- SEC-TALLY (Security review lane/sec-tally, 2026-12-06; raced on PostgreSQL 17 by tests/tally-party-race.mjs):
--   THE PARTY HELD: the asking take holds its party's row (FOR KEY SHARE, SKIP LOCKED: tried, never waited on) before it reads the crown
--     and the seats. Every verb that moves a seat or the crown (leave, kick, disband, join, the close, the lead pin, the company's Start)
--     takes that row FOR UPDATE first, so none lands until the take commits: a follower is a member when its take lands, never a hero
--     removed a moment before (R1: the crown's own Remove from a second tab; a Disband and the company Start's own-hero move are the
--     same shape. A follower's own Leave already queued behind the take: its "left" notice to the taker's hero waits on that hero's
--     lock). A party verb in flight makes the take ask only (the cards stand only while both heroes sit).
--   THE HERO, THEN ITS CARD: hr_tally_ask_answer takes the hero's lock before it locks the card (the house order: the character, then its
--     rows). It used to lock the card first: a leader's take that had TRIED the hero's lock and got it waited on the card while the answer
--     waited on the hero, a deadlock whose loser was the follower's press (R2). What waits now waits only inside a member's own
--     subtransaction in hr_tally_ask_party, which a detected deadlock rolls back to "asked nothing more".
--   A card for a task the hero already holds (taken through the Start's entry take, or a crossing take) is never listed (hr_tally_party_view):
--     its Take could only be refused already_held (CLAUDE.md section 6).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- A take can now land on another account's hero only if that hero opted in (leader_choices) and only from its party's crowned leader; it
--   moves no gold or item (a task pays later through hr_tally_claim, its per-day cap and the take's frozen terms unchanged). No client
--   writes a table. The card names the task by catalogue id only. The follower's journal row names who caused it (by_user, by_slot,
--   party; a card's take: from_user, from_slot, party), so a write onto another account's hero is attributable and reversible.
--   ON THE EA SECURITY LIST (13-security-list.md S-82): a verb that writes another account's tally row.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- A take: at most 3 other seats, one held-check and one card upsert or one take each. The section: one indexed read of at most 11 cards.
--   Nothing per tick.
--
-- EDGE: none. CLIENT: src/session/tally-party.js, src/shell/alerts.js (the card), src/shell/windows/tally.js (the setting),
--   src/data/text/tally.js. GUARDS: tests/tally-party.mjs (PGlite), tests/tally-party-race.mjs (PostgreSQL 17) and this file's §4.
-- REVERSIBLE: restate hr_tally_accept from 1133-tally-outgrown.sql (md5 1d670290), drop the two verbs, the section row, the helpers
--   and the two tables. A task taken by follow stays held (journalled).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  if to_regprocedure('public.hr_tally_outgrown(uuid,integer,text)') is null or to_regprocedure('public.hr_party_lead_of(uuid)') is null
     or to_regclass('public.hunt_party_members') is null or to_regclass('public.hr_client_rpc_baseline') is null then
    raise exception 'PRECONDITION: apply 1133-tally-outgrown.sql and 1051-company-start.sql first'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_tally_accept(integer,text,text,uuid)');
  if v_src is null or (md5(v_src) <> '1d67029069141231de491953376bd273' and strpos(v_src, 'TALLY-PARTY (1175') = 0) then
    raise exception 'PIN: hr_tally_accept is not 1133''s image (1d670290) or this file''s. Re-cut this file.'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hero_party_follow (
  user_id        uuid        not null,
  slot           int         not null,
  leader_choices boolean     not null default false,
  updated_at     timestamptz not null default now(),
  primary key (user_id, slot),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
create table if not exists public.hero_tally_asks (
  id        uuid        primary key default gen_random_uuid(),
  user_id   uuid        not null,
  slot      int         not null,
  task_id   text        not null check (task_id ~ '^[a-z0-9_]{1,40}$'),
  party_id  uuid        not null,
  from_user uuid        not null,
  from_slot int         not null,
  reason    text        check (reason is null or reason ~ '^[a-z_]{1,32}$'),
  at        timestamptz not null default now(),
  unique (user_id, slot, task_id),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
do $t$
declare v_t text;
begin
  foreach v_t in array array['hero_party_follow', 'hero_tally_asks'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $t$;
comment on table public.hero_party_follow is
  '1175-tally-party.sql: per hero, "Auto-accept the party leader''s choices". Written only by hr_party_follow_set; read inside the leader''s verb, browser closed.';
comment on table public.hero_tally_asks is
  '1175-tally-party.sql: a tally task another hero of this party took, offered to this hero. Gone when answered, after 24 hours, or when the party changes.';

-- ── §2 THE HELPERS (internal) ────────────────────────────────────────────────
create or replace function public.hr_tally_blocker(p_user uuid, p_slot integer, p_task text, p_weight text, p_hunting boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype; v_place int; v_w text;
begin
  -- TALLY-PARTY (1175-tally-party.sql): why this hero cannot take this task now, or null. The take's one rule (hr_tally_take, the card).
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if p_hunting then return jsonb_build_object('ok', false, 'error', 'tally_in_town'); end if;
  select * into v_t from public.hr_tally_tasks where task_id = p_task;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown_task'); end if;
  if public.hr_tally_outgrown(p_user, p_slot, v_t.hunt_id) then
    return jsonb_build_object('ok', false, 'error', 'outgrown', 'hunt', v_t.hunt_id,
      'level', (select g.ends_at_level from public.hr_hunt_grounds g where g.hunt_id = v_t.hunt_id)); end if;
  if exists (select 1 from public.hero_tally_tasks x where x.user_id = p_user and x.slot = p_slot and x.task_id = p_task) then
    return jsonb_build_object('ok', false, 'error', 'already_held'); end if;
  select * into v_cfg from public.hr_tally_config where only_row;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_user and x.slot = p_slot and x.place = g);
  if v_place is null then return jsonb_build_object('ok', false, 'error', 'tally_full', 'held_max', v_cfg.held_max); end if;
  select h.weight into v_w from public.hero_tally h where h.user_id = p_user and h.slot = p_slot;
  if p_weight is null and v_w is null then return jsonb_build_object('ok', false, 'error', 'weight_needed'); end if;
  return null;
end $fn$;

create or replace function public.hr_tally_take(p_user uuid, p_slot integer, p_task text, p_weight text, p_wait boolean, p_via text,
                                                p_by jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_s public.hunt_sessions%rowtype; v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype;
        v_w text; v_place int; v_err jsonb;
begin
  -- TALLY-PARTY (1175-tally-party.sql): one take, for the caller (p_wait) or for another hero of its party (never waits on its lock).
  -- SEC-TALLY (Security 2026-12-06): p_by names who caused a take that is not the hero's own board press (the crown it follows:
  -- by_user, by_slot, party; the hero whose card it answered: from_user, from_slot, party). It rides in the journal row.
  if not p_wait then
    if not pg_try_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_slot::text, 0)) then
      return jsonb_build_object('ok', false, 'error', 'busy'); end if;
    perform 1 from public.player_state where user_id = p_user and slot = p_slot for update skip locked;
    if not found then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  end if;
  v_s := public.hr_hunt_lock(p_user, p_slot);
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

create or replace function public.hr_tally_ask_live(p_party uuid, p_user uuid, p_slot integer, p_from_user uuid, p_from_slot integer, p_at timestamptz)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TALLY-PARTY (1175-tally-party.sql): a card stands 24 hours, while both heroes are still in that open party.
  -- PLAN-CACHE (SEC-TALLY, tests/settle-budget.mjs SB-3): plpgsql, so PostgreSQL 17 plans it once a backend, not once a call (every
  -- envelope reads the section, a settle's four heroes included).
  return p_at > now() - interval '24 hours'
     and exists (select 1 from public.hunt_parties p where p.id = p_party and p.closed_at is null)
     and exists (select 1 from public.hunt_party_members m where m.party_id = p_party and m.user_id = p_user and m.slot = p_slot)
     and exists (select 1 from public.hunt_party_members m where m.party_id = p_party and m.user_id = p_from_user and m.slot = p_from_slot);
end $fn$;

create or replace function public.hr_tally_ask_party(p_user uuid, p_slot integer, p_task text)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
declare v_party uuid; v_is_lead boolean := false; v_m record; v_r jsonb; v_why text; v_by jsonb;
begin
  -- TALLY-PARTY (1175-tally-party.sql): every other hero of the taker's party is asked; the leader's take is taken at once by a hero
  -- set to follow it. A hero holding the task already is not asked. A courtesy over a take already made: a failure here asks nothing
  -- more, never undoes the take.
  -- SEC-TALLY (Security 2026-12-06): THE LEADER IS THE PARTY'S CROWN, hunt_parties.leader_user / leader_slot: the seat every party window
  -- marks, the one that kicks and disbands, the one a follower agreed to follow. Never hr_party_lead_of: that is an own party's default
  -- (the pin, else the front role, then Level), and in a party with another account's hero it named a GUEST (a tank, or anyone who
  -- out-levelled the crown), whose take then landed on every follower while the crowned leader's only asked. The party's row is held
  -- first (key share, tried, never waited on): no seat leaves, no crown passes and the party does not close until this take commits, so
  -- a follower is a member when its take lands, never one removed a moment before; a party verb in flight makes this take ask only.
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
         and not public.hr_tally_ask_live(a.party_id, a.user_id, a.slot, a.from_user, a.from_slot, a.at);
      continue when exists (select 1 from public.hero_tally_tasks x where x.user_id = v_m.user_id and x.slot = v_m.slot and x.task_id = p_task);
      if v_is_lead and exists (select 1 from public.hero_party_follow f where f.user_id = v_m.user_id and f.slot = v_m.slot and f.leader_choices) then
        v_r := public.hr_tally_take(v_m.user_id, v_m.slot, p_task, null, false, 'follow', v_by);
        continue when coalesce(v_r->>'ok', '') = 'true';
      else
        v_r := public.hr_tally_blocker(v_m.user_id, v_m.slot, p_task, null,
          exists (select 1 from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot and h.ended_at is null));
      end if;
      v_why := nullif(v_r->>'error', 'busy');
      insert into public.hero_tally_asks as a (user_id, slot, task_id, party_id, from_user, from_slot, reason)
        values (v_m.user_id, v_m.slot, p_task, v_party, p_user, p_slot, v_why)
        on conflict (user_id, slot, task_id) do update
          set party_id = excluded.party_id, from_user = excluded.from_user, from_slot = excluded.from_slot, reason = excluded.reason, at = now();
    exception when others then
      raise warning 'hr_tally_ask_party: % / % not asked (%)', v_m.user_id, v_m.slot, sqlerrm;
    end;
  end loop;
end $fn$;

create or replace function public.hr_tally_party_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TALLY-PARTY (1175-tally-party.sql): the setting and the live cards, newest first.
  -- SEC-TALLY (Security 2026-12-06): never a card for a task the hero holds now (the Start's entry take, a crossing take): its Take could
  -- only be refused already_held, the browser saying one thing while the server says another (CLAUDE.md section 6).
  -- PLAN-CACHE (tests/settle-budget.mjs SB-3): plpgsql, so PostgreSQL 17 plans it once a backend, not once a call (a section every
  -- envelope reads, a settle's four heroes included).
  return jsonb_build_object(
    'follow', coalesce((select f.leader_choices from public.hero_party_follow f where f.user_id = p_user and f.slot = p_slot), false),
    'asks', coalesce((select jsonb_agg(x.j order by x.at desc, x.id) from (
        select a.id, a.at, jsonb_build_object('id', a.id, 'task', a.task_id, 'hunt', c.hunt_id,
                 'from', left(public.hr_character_name(a.from_user, a.from_slot), 24), 'reason', a.reason, 'at', a.at) as j
          from public.hero_tally_asks a join public.hr_tally_tasks c on c.task_id = a.task_id
         where a.user_id = p_user and a.slot = p_slot
           and public.hr_tally_ask_live(a.party_id, a.user_id, a.slot, a.from_user, a.from_slot, a.at)
           and not exists (select 1 from public.hero_tally_tasks t where t.user_id = a.user_id and t.slot = a.slot and t.task_id = a.task_id)
         order by a.at desc, a.id limit 6) x), '[]'::jsonb));
end $fn$;

revoke all on function public.hr_tally_blocker(uuid, integer, text, text, boolean) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_take(uuid, integer, text, text, boolean, text, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_ask_live(uuid, uuid, integer, uuid, integer, timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_ask_party(uuid, integer, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_tally_party_view(uuid, integer) from public, anon, authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_tally_blocker(uuid, integer, text, text, boolean) from hr_engine;
    revoke all on function public.hr_tally_take(uuid, integer, text, text, boolean, text, jsonb) from hr_engine;
    revoke all on function public.hr_tally_ask_live(uuid, uuid, integer, uuid, integer, timestamptz) from hr_engine;
    revoke all on function public.hr_tally_ask_party(uuid, integer, text) from hr_engine;
    revoke all on function public.hr_tally_party_view(uuid, integer) from hr_engine;
  end if;
end $$;
insert into public.hr_state_sections (key, fn, note) values
  ('tally_party', 'hr_tally_party_view', '1175-tally-party.sql: Tamsin''s tally in a party: "Auto-accept the party leader''s choices" and the tasks another hero of this party took, offered to this hero')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §3a THE TAKE (RESTATED WHOLE: 1133-tally-outgrown.sql's verb, the take moved into hr_tally_take + TALLY-PARTY) ──
create or replace function public.hr_tally_accept(p_slot integer, p_task text, p_weight text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_cfg public.hr_tally_config%rowtype;
begin
  -- TALLY (2026-12-23-tally-tasks.sql): take a task at her board, in town.
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): never on a ground the hero has outgrown (the door's rule, in hr_tally_blocker).
  -- TALLY-PARTY (1175-tally-party.sql): the take is hr_tally_take; then the rest of the hero's party is asked (hr_tally_ask_party).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_task is null or p_task !~ '^[a-z0-9_]{1,40}$' then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_task')); end if;
  select * into v_cfg from public.hr_tally_config where only_row;
  if p_weight is not null and not (p_weight = any (v_cfg.weights)) then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_weight')); end if;
  v_verb := 'tally_accept:' || p_task;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('tally_accept', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_tally_take(v_uid, p_slot, p_task, p_weight, true, null, null);
  if coalesce(v_r->>'ok', '') <> 'true' then return public.hr_note_rejection('tally_accept', p_slot, v_r); end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now())
    on conflict (user_id, intent_id) do nothing;
  perform public.hr_tally_ask_party(v_uid, p_slot, p_task);
  return v_r || jsonb_build_object('tally', public.hr_tally_section(v_uid, p_slot));
end $fn$;

-- ── §3b THE CARD ─────────────────────────────────────────────────────────────
create or replace function public.hr_tally_ask_answer(p_slot integer, p_ask uuid, p_take boolean, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'tally_ask';
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_a public.hero_tally_asks%rowtype;
begin
  -- TALLY-PARTY (1175-tally-party.sql): take or decline a task another hero of this party took. Only this hero's own card.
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
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'ask_gone')); end if;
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
    delete from public.hero_tally_asks where id = p_ask;
    v_r := jsonb_build_object('ok', true, 'task', v_a.task_id, 'declined', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- rule 11 (CLAUDE.md section 6): the answer carries the hero's envelope, so the client takes it as a load and asks no hr_load
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §3c THE SETTING ──────────────────────────────────────────────────────────
create or replace function public.hr_party_follow_set(p_slot integer, p_on boolean, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'party_follow_set'; v_uid uuid := auth.uid(); v_verb text; v_r jsonb;
begin
  -- TALLY-PARTY (1175-tally-party.sql): "Auto-accept the party leader's choices", this hero only.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null or p_on is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_verb := c_verb || ':' || case when p_on then 'on' else 'off' end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  insert into public.hero_party_follow as f (user_id, slot, leader_choices) values (v_uid, p_slot, p_on)
    on conflict (user_id, slot) do update set leader_choices = excluded.leader_choices, updated_at = now();
  v_r := jsonb_build_object('ok', true, 'follow', p_on);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- rule 11 (CLAUDE.md section 6): the answer carries the hero's envelope, so the client takes it as a load and asks no hr_load
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

revoke execute on function public.hr_tally_ask_answer(integer, uuid, boolean, uuid) from public, anon, service_role;
grant  execute on function public.hr_tally_ask_answer(integer, uuid, boolean, uuid) to authenticated;
revoke execute on function public.hr_party_follow_set(integer, boolean, uuid) from public, anon, service_role;
grant  execute on function public.hr_party_follow_set(integer, boolean, uuid) to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_tally_ask_answer(integer, uuid, boolean, uuid) from hr_engine;
    revoke all on function public.hr_party_follow_set(integer, boolean, uuid) from hr_engine;
  end if;
end $$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_tally_ask_answer', 'hr_party_follow_set');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_tally_ask_answer', 'p_slot integer, p_ask uuid, p_take boolean, p_idem uuid', 'authenticated',
   'added 1175-tally-party.sql (lane/tally-party): this hero takes or declines a tally task its party offered; refuses ask_gone and the take''s refusals; moves no value'),
  ('hr_party_follow_set', 'p_slot integer, p_on boolean, p_idem uuid', 'authenticated',
   'added 1175-tally-party.sql (lane/tally-party): this hero''s "Auto-accept the party leader''s choices"; moves no value');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the verb carries this file's marker; the helpers run for no client role; the two verbs and the take are authenticated,
--     never anon; hygiene STRICT green
-- (b) a party of three opened by A (A wears the crown; no pin), B set to follow, C not: A takes the Cellar task. B holds it (journal via
--     follow, naming A and the party: SEC-TALLY) with no card; C holds nothing and has one card naming A; A has no card
-- (c) C takes it from the card: held, card gone; a second answer on the gone card refuses ask_gone
-- (d) a non-leader (C) takes another task: A and B are asked (B follows the LEADER only, so B gets a card, not the task); B declines:
--     card gone, nothing held; A's card goes when A leaves the party (the party changed). SEC-TALLY: C out-levels A here, so
--     hr_party_lead_of names C; the crown is still A's, and B still only gets a card
-- (e) SEC-TALLY: a card for a task the hero holds through another door is not listed (and is again once the hero no longer holds it)
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001175a1';
  c_b constant uuid := '000000d7-0000-4000-a000-0000001175b2';
  c_c constant uuid := '000000d7-0000-4000-a000-0000001175c3';
  v jsonb; v_u uuid; v_party uuid; v_task2 text; v_ask uuid; v_r text;
begin
  -- (a)
  if strpos((select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_tally_accept(integer,text,text,uuid)'::regprocedure), 'TALLY-PARTY (1175') = 0 then
    raise exception 'tally-party §4(a): hr_tally_accept is not this file''s body'; end if;
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and (has_function_privilege(v_r, 'public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', 'execute')
       or has_function_privilege(v_r, 'public.hr_tally_ask_party(uuid,integer,text)', 'execute')) then
      raise exception 'tally-party §4(a): an internal helper is executable by %', v_r; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_party_follow_set(integer,boolean,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_tally_accept(integer,text,text,uuid)', 'execute') then
    raise exception 'tally-party §4(a): a verb is in the wrong hands'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select t.task_id into v_task2 from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
   where t.task_id <> 'cellar_giant_rats' and g.ends_at_level is null order by t.ord limit 1;
  if v_task2 is null or not exists (select 1 from public.hr_tally_tasks where task_id = 'cellar_giant_rats') then
    raise exception 'tally-party §4-harness: no Cellar task or no second task'; end if;
  begin
    foreach v_u in array array[c_a, c_b, c_c] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'tally-party §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'tally-party §4-harness: the hero was refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u;
      insert into public.hero_tally (user_id, slot, weight) values (v_u, 0, 'light') on conflict (user_id, slot) do update set weight = 'light';
    end loop;
    v_party := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_party, c_b, 0);
    perform public.hr_party_seat_into(v_party, c_c, 0);
    if not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a and leader_slot = 0 and lead_pin_user is null) then
      raise exception 'tally-party §4-harness: the opener does not wear the crown'; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_party_follow_set(0, true, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (v->'envelope'->'tally_party'->>'follow') is distinct from 'true' then raise exception 'tally-party §4(b): follow_set answered %', v; end if;
    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_accept(0, 'cellar_giant_rats', null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-party §4(b): the leader''s take answered %', v; end if;
    if not exists (select 1 from public.hero_tally_tasks where user_id = c_b and task_id = 'cellar_giant_rats')
       or not exists (select 1 from public.player_ledger where user_id = c_b and intent = 'tally_accept:cellar_giant_rats' and meta->>'via' = 'follow'
                        and meta->>'by_user' = c_a::text and meta->>'by_slot' = '0' and meta->>'party' = v_party::text)
       or exists (select 1 from public.hero_tally_asks where user_id = c_b) then
      raise exception 'tally-party §4(b): the follower did not take the leader''s task (%)', public.hr_tally_party_view(c_b, 0); end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_c)
       or jsonb_array_length(public.hr_tally_party_view(c_c, 0)->'asks') <> 1
       or (public.hr_tally_party_view(c_c, 0)->'asks'->0->>'task') <> 'cellar_giant_rats'
       or exists (select 1 from public.hero_tally_asks where user_id = c_a) then
      raise exception 'tally-party §4(b): the other hero reads % and holds %', public.hr_tally_party_view(c_c, 0),
        (select count(*) from public.hero_tally_tasks where user_id = c_c); end if;
    if (public.hr_state_of(c_c, 0)->'tally_party'->'asks'->0->>'task') is distinct from 'cellar_giant_rats' then
      raise exception 'tally-party §4(b): the envelope does not carry the card'; end if;
    -- (c)
    v_ask := (public.hr_tally_party_view(c_c, 0)->'asks'->0->>'id')::uuid;
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    delete from public.hr_rate_counters where user_id = c_c;
    v := public.hr_tally_ask_answer(0, v_ask, true, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.hero_tally_tasks where user_id = c_c and task_id = 'cellar_giant_rats')
       or exists (select 1 from public.hero_tally_asks where id = v_ask) then raise exception 'tally-party §4(c): the card''s take answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_c;
    v := public.hr_tally_ask_answer(0, v_ask, true, gen_random_uuid());
    if v->>'error' is distinct from 'ask_gone' then raise exception 'tally-party §4(c): a gone card answered %', v; end if;
    -- (d) C, a guest who out-levels the crown: hr_party_lead_of's pick (an own party's default), never the leader B follows
    update public.player_state set level_xp = 100000 where user_id = c_c and slot = 0;
    if (select l.user_id from public.hr_party_lead_of(v_party) l) is distinct from c_c then
      raise exception 'tally-party §4-harness: hr_party_lead_of does not name the out-levelled guest (Level % vs %)',
        public.hr_level_of(c_c, 0), public.hr_level_of(c_a, 0); end if;
    delete from public.hr_rate_counters where user_id = c_c;
    v := public.hr_tally_accept(0, v_task2, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-party §4(d): the non-leader''s take answered %', v; end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_b and task_id = v_task2)
       or not exists (select 1 from public.hero_tally_asks where user_id = c_b and task_id = v_task2)
       or not exists (select 1 from public.hero_tally_asks where user_id = c_a and task_id = v_task2) then
      raise exception 'tally-party §4(d): a non-leader''s take was not offered as a card to both'; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_tally_ask_answer(0, (select id from public.hero_tally_asks where user_id = c_b and task_id = v_task2), false, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.hero_tally_asks where user_id = c_b)
       or exists (select 1 from public.hero_tally_tasks where user_id = c_b and task_id = v_task2) then
      raise exception 'tally-party §4(d): the decline answered %', v; end if;
    -- (e) A's card for C's task, while A holds that task through another door (the Start's entry take writes this row the same way)
    if jsonb_array_length(public.hr_tally_party_view(c_a, 0)->'asks') <> 1 then
      raise exception 'tally-party §4(e): A does not read C''s card (%)', public.hr_tally_party_view(c_a, 0); end if;
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target)
      select c_a, 0, (select min(g) from generate_series(1, 3) g where not exists (select 1 from public.hero_tally_tasks x
                        where x.user_id = c_a and x.slot = 0 and x.place = g)), t.task_id, t.target
        from public.hr_tally_tasks t where t.task_id = v_task2;
    if jsonb_array_length(public.hr_tally_party_view(c_a, 0)->'asks') <> 0 then
      raise exception 'tally-party §4(e): a card stands for a task the hero holds (%)', public.hr_tally_party_view(c_a, 0); end if;
    delete from public.hero_tally_tasks where user_id = c_a and slot = 0 and task_id = v_task2;
    if jsonb_array_length(public.hr_tally_party_view(c_a, 0)->'asks') <> 1 then
      raise exception 'tally-party §4(e): the card did not come back once the task was let go (%)', public.hr_tally_party_view(c_a, 0); end if;
    delete from public.hunt_party_members where party_id = v_party and user_id = c_a;
    if jsonb_array_length(public.hr_tally_party_view(c_a, 0)->'asks') <> 0 then
      raise exception 'tally-party §4(d): a card outlived the party (%)', public.hr_tally_party_view(c_a, 0); end if;
    raise exception using errcode = 'P0001', message = 'tally-party §4 ok';
  exception when raise_exception then
    if sqlerrm <> 'tally-party §4 ok' then raise; end if;
  end;
end $chk$;
