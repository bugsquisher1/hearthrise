-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1199-tally-own-take.sql — TAMSIN'S TALLY IN A PARTY: THE FIRST TAKE OWNS THE CARD, YOUR OWN HEROES NEED NO CARD,
--   AND THE SERVER PICKS THE ARMOR WEIGHT (lane/tally-own-take, backend-architect, 2026-12-11; game-designer 2026-12-11).
--
-- STATUS: supabase/migration-notes/1199-tally-own-take.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1198-tally-role-weights.generated.sql (hr_role_weights, which
--   hr_tally_weight_suits reads; §0 refuses without it) and 1194-tally-own-heroes-take.sql (whose hr_tally_ask_party it restates). Every
--   restated body is PINNED in §0 on the chain end it was written against (origin/set/v0.3.7 42607d9d02, 1191 to 1197 applied with
--   v0.3.7) or its own image. One applied file is AMENDED IN PLACE so its retry accepts this file's image: 1127-storage-first.sql (its §0,
--   as it took 1183's image; tests/carry-on.mjs CO-APPLY lays 1127 again before this file, so this file's §0 also accepts 1127's own
--   hr_hunt_enter_for, 284e35fd).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- QA mid 2026-12-11 (one account, four heroes in one party): Corwen took Glade Poachers at her board and Tobin answered his card, and
-- Brask's card then read "Tobin took Glade Poachers ... Take it too?" on a new 24 h clock; a card nobody opened expired, so a recruit
-- silently never got the task; and three recruits who never met Tamsin read "Pick an armor weight first" on a card with no pick (1194
-- auto-took own heroes, but a recruit with no weight was refused). The designer's three rulings (2026-12-11), built as written:
--   1. FIRST TAKE OWNS THE CARD. A later take of the task asks only heroes with no card yet and never re-words or re-times a card.
--   2. OWN HEROES NEED NO CARD. A hero who can't take it yet (hunting, no room) keeps a STANDING TAKE with no clock, ended only by its No
--      thanks or by leaving the party (an outgrown hero is skipped); it lands by itself at the hero's next start, before seats move, or
--      when a pay or an abandon in town frees a place, a Repeat first. Another player's take still raises a 24 h card.
--   3. THE SERVER PICKS THE WEIGHT. No take stops at armor weight: a hero with none takes the weight it wears most, else its role's,
--      and keeps it, on every take path, saved and journalled.
-- QA phone 2026-12-11: another player's card read "(Tamsin's board is in town)" from when it was asked and still offered Take; a press was
-- refused tally_in_town and the line read the same words, so the refusal said nothing. A card's reason is now the server's live one,
-- and its Take is held (off) while there is one (src/shell/tally-asks.js `held`).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_tally_weight_suits(p_user, p_slot) -> text            NEW, owner-only, STABLE: src/core/upgrade-pick.js preferredWeight's rule
--   (chosen, else most worn of helmet/body/pants/boots with a tie to the heavier, else hr_role_weights of hr_hunt_role_of, else null).
-- hr_tally_own_land(p_user, p_slot) -> integer             NEW, owner-only: the hero's live standing takes, oldest first, through
--   hr_tally_take (via 'own', by_user / by_slot / party / standing); still refused for room or the hunt: kept with that reason; refused
--   for good (outgrown, held, gone) or no longer live: deleted. Returns how many landed. The caller holds the hero's lock, in town.
-- hr_tally_blocker   weight_needed only when nothing suits (hr_tally_weight_suits is null).
-- hr_tally_take      p_weight null and no weight chosen: the suiting weight is KEPT (hero_tally) and journalled (weight_set 'suits').
-- hr_tally_ask_live  a standing take (from_user = user_id) has no clock and does not need its taker seated; a card is unchanged.
-- hr_tally_ask_party (1) a live card is left as it stands (taker, time, reason) under the card key hr:tally_ask:<user>:<slot>:<task>,
--   except another account's card under the hero's own account's take, which becomes the standing take; (2) an outgrown own hero is
--   skipped. Everything else is 1194's.
-- hr_tally_party_view  each ask says `own` (a standing take), and its `reason` is the server's NOW (hr_tally_blocker over the hero's
--   open hunt and tally), never the one stored when it was asked: the client holds a card's Take while it says one. Same order, cap, filters.
-- hr_tally_take_on_entry  the suiting weight when none is chosen (kept, journalled); its take spends the hero's standing take of it.
-- hr_tally_claim     a place a pay (not kept) or a let-go frees lands the standing takes after the Repeats; a paid task's own standing
--   take is spent with it.
-- hr_tally_drop      in town, the abandoned task's own standing take goes, then the standing takes land in the freed place.
-- hr_hunt_enter_for  every door's start lands the hero's standing takes after the predicate and the play cap, before its session opens.
-- hr_carry_on        (0) a hero planned into another seat lands its standing takes before the seat moves.
-- Unchanged: every client verb, signature, grant, receipt and refusal code; the section's other keys; every value (no gold, item or
-- price moves at a take: the pay is hr_tally_claim's, day-capped).
--
-- ── CONCURRENCY AND IDEMPOTENCY ──────────────────────────────────────────────
-- Lock order is the house's: the party row, the hero (hr_hunt_lock), then a card. The ask's card key is taken only in hr_tally_ask_party,
-- member by member in seat order, after that member's take was TRIED (never waited for), inside the member's own exception block: two
-- takes of one task queue there, and the second reads the first's card (first take owns). The card read is FOR UPDATE: a No or a Take in
-- flight on it is waited for and read again, so a No that commits first is no card and the upsert's guard leaves it (SEC-S84, race R5).
-- A standing take lands only under the hero's lock (every caller holds it), its row read FOR UPDATE (a No in flight is waited for, a
-- declined row is never taken). Every client verb keeps its idempotency key and replay; a retry of a start lands nothing twice (the
-- row is deleted by the take that lands it).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No new client verb, argument, grant or table write path. A standing take is raised only by a take of the hero's OWN account
-- (user_id = from_user, the caller's auth.uid through hr_tally_accept / hr_tally_ask_answer) and lands only on that account's hero; another
-- account's card cannot be re-pointed or re-timed by anyone. The weight is the server's own read of the hero's worn armor or role,
-- never a client value. No value moves at a take; the pay stays hr_tally_claim's, day-capped and journalled. ON THE EA SECURITY LIST
-- as S-93 (docs/design/redesign/13-security-list.md), beside S-82 and S-84.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- A take: one advisory key and one indexed read per member asked. A start: one indexed read of the hero's standing takes (none: one
-- read). A settle: nothing more unless a pay frees a place (then that read). The section: one hr_tally_blocker per listed card (at
-- most six, after the cap), none for a hero with no card. Rows: at most one hero_tally_asks row per hero and task,
-- deleted when it lands, so 100x players add no table growth beyond the cards they already hold.
--
-- EDGE: none. CLIENT: src/shell/tally-asks.js words a standing take (tally.own_wait / tally.own_full), with No thanks only and no follow
-- box; a card's Take sends only its answer (the server picks the weight), and is held while the card says why. Same lane.
-- REVERSIBLE: restate the ten bodies from their pinned images (§0) and drop hr_tally_weight_suits and hr_tally_own_land; amend 1127's pin
-- back. No begin/commit. No cron.* write.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the chain end this file was written against, or its own (a second apply), or (`also`) an
-- image a known retry lays first.
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.hr_role_weights') is null then
    raise exception 'PRECONDITION: apply 1198-tally-role-weights.generated.sql first (hr_role_weights)'; end if;
  if to_regprocedure('public.hr_hunt_role_of(uuid,integer)') is null or to_regclass('public.hr_item_slots') is null
     or to_regprocedure('public.hr_company_seat_pending(uuid,integer)') is null then
    raise exception 'PRECONDITION: a helper or table this file reads is missing'; end if;
  for v_r in select * from (values
      ('public.hr_tally_blocker(uuid,integer,text,text,boolean)', 'b85d37d35c4b919f0946df215abe894f', '7edf521d674d3786d0d269fde9e843b5', null::text),
      ('public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', '4d2a38eb11f00eacbc9f1614094ac2d2', '1ac50d174460d7f8a501754fe40375a4', null),
      ('public.hr_tally_ask_live(uuid,uuid,integer,uuid,integer,timestamp with time zone)', 'df157cd412074ba29d03590dd3453013', 'f066194a2617792e529abed36e652213', null),
      -- 1194's image (applied with v0.3.7)
      ('public.hr_tally_ask_party(uuid,integer,text)', '8057ac0a6f9185dc6e8d89d9dca364c3', 'cf9181e770b7ce407fd2934eeee46b22', null),
      ('public.hr_tally_party_view(uuid,integer)', '0fffb382285d3ec7ffa3e4a8bb187b20', 'e8451aa3a1139c37f45afa073e515bbc', null),
      ('public.hr_tally_take_on_entry(uuid,integer,text)', '45a1cd1f248da9de66667a98b80388bb', '1827ada042172c232dcf77d8f8da0ccb', null),
      ('public.hr_tally_claim(uuid,integer,uuid)', 'ae1fddc4b15a64df32a9dba7e6219040', '3c945a43a34873929400fd9d61750e8e', null),
      ('public.hr_tally_drop(integer,text,uuid)', 'ffe2a6479f94d7545e60c283757dab5b', '3497016da5f19f7728910992bcbac8d7', null),
      -- 1183's image (1127's, 284e35fd, is laid again before this file by tests/carry-on.mjs CO-APPLY; this file's body is 1183's)
      ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', '5283b840d4a9ffc9a125febbdd8b3735', 'df7003d9ba3882416a96d42c4424597a', '284e35fd449021f2c2a5122250fa039f'),
      -- 1108's body with 1120's splice
      ('public.hr_carry_on(integer[],bigint,uuid)', 'c1f357c76effea18493819a2977d4679', '3ac9b87c1c391a97ef70cf21755a0fd7', null)
    ) t(fn, pre, post, also) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null or v_md5 not in (v_r.pre, v_r.post, coalesce(v_r.also, v_r.pre)) then
      raise exception 'PIN: % is md5 %, neither the chain end this file was written against (%) nor its own (%). Re-derive this file.',
        v_r.fn, v_md5, v_r.pre, v_r.post; end if;
  end loop;
end $mig$;

-- ── §1 THE WEIGHT THAT SUITS (NEW) ───────────────────────────────────────────
create or replace function public.hr_tally_weight_suits(p_user uuid, p_slot integer)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_w text;
begin
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): the armor weight a take goes in,
  -- src/core/upgrade-pick.js preferredWeight's rule (her window's first visit reads the same): the weight the hero chose at her board,
  -- else the one it wears most on helmet, body, pants and boots (wornWeightOf: a tie goes to the heavier), else its role's
  -- (hr_role_weights, generated from src/data/hunt-roles.js WEIGHT_FOR_ROLE; the role hr_hunt_role_of reads, the Setup's), else null.
  -- PLAN-CACHE: plpgsql, so PostgreSQL 17 plans it once a backend.
  select h.weight into v_w from public.hero_tally h where h.user_id = p_user and h.slot = p_slot;
  if v_w is not null then return v_w; end if;
  select i.armour_weight into v_w
    from public.player_equipment e join public.hr_items i on i.item_id = e.item_id
   where e.user_id = p_user and e.slot = p_slot and e.equip_slot in ('helmet', 'body', 'pants', 'boots') and i.armour_weight is not null
   group by i.armour_weight
   order by count(*) desc, array_position(array['heavy', 'medium', 'light'], i.armour_weight)
   limit 1;
  if v_w is not null then return v_w; end if;
  select r.weight into v_w from public.hr_role_weights r where r.role = public.hr_hunt_role_of(p_user, p_slot);
  return v_w;
end $fn$;

-- ── §2 THE TAKE (RESTATED WHOLE: 1177's blocker and 1182's take, the weight the server picks) ──
create or replace function public.hr_tally_blocker(p_user uuid, p_slot integer, p_task text, p_weight text, p_hunting boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype; v_place int;
begin
  -- TALLY-PARTY (1177-tally-party.sql): why this hero cannot take this task now, or null. The take's one rule (hr_tally_take, the card).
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
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): a take never stops at armor weight
  -- while one suits (hr_tally_weight_suits: the chosen, else the most worn, else the role's); weight_needed is left to a hero nothing suits
  if p_weight is null and public.hr_tally_weight_suits(p_user, p_slot) is null then
    return jsonb_build_object('ok', false, 'error', 'weight_needed'); end if;
  return null;
end $fn$;

create or replace function public.hr_tally_take(p_user uuid, p_slot integer, p_task text, p_weight text, p_wait boolean, p_via text, p_by jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_s public.hunt_sessions%rowtype; v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype;
        v_w text; v_place int; v_err jsonb; v_suits boolean := false;
begin
  -- TALLY-PARTY (1177-tally-party.sql): one take, for the caller (p_wait) or for another hero of its party (never waits on its lock).
  -- SEC-TALLY (Security 2026-12-06): p_by names who caused a take that is not the hero's own board press (the crown it follows:
  -- by_user, by_slot, party; the hero whose card it answered: from_user, from_slot, party). It rides in the journal row.
  -- SEC-S84 (1182-tally-decline-remembered.sql, Security 2026-12-07): a take for ANOTHER hero reads that hero's No again under its lock;
  -- the ask's own read ran before the lock was tried, so a No that committed in between was taken over. `declined` is internal.
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): a hero with no armor weight chosen
  -- and none given takes in the one that suits it (hr_tally_weight_suits: the most worn, else its role's) and KEEPS it (hero_tally),
  -- journalled with the take (weight, weight_set 'suits'): every take path, her board, a card, a follow, an own take and a standing one.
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
  if p_weight is null and v_w is null then
    v_w := public.hr_tally_weight_suits(p_user, p_slot);
    v_suits := true;
    insert into public.hero_tally as h (user_id, slot, weight) values (p_user, p_slot, v_w)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_user and x.slot = p_slot and x.place = g);
  insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (p_user, p_slot, v_place, p_task, v_t.target);
  perform public.hr_tally_journal(p_user, p_slot, 'tally_accept:' || p_task, jsonb_build_object('task', p_task, 'place', v_place,
    'target', v_t.target, 'weight', coalesce(p_weight, v_w)) || case when p_via is null then '{}'::jsonb else jsonb_build_object('via', p_via) end
    || case when v_suits then jsonb_build_object('weight_set', 'suits') else '{}'::jsonb end
    || coalesce(p_by, '{}'::jsonb));
  delete from public.hero_tally_asks a where a.user_id = p_user and a.slot = p_slot and a.task_id = p_task;
  return jsonb_build_object('ok', true, 'task', p_task, 'place', v_place);
end $fn$;

-- ── §3 THE ASK (RESTATED WHOLE: 1177's card clock, 1194's ask, 1182's view; the first take owns the card, a standing take for own heroes) ──
create or replace function public.hr_tally_ask_live(p_party uuid, p_user uuid, p_slot integer, p_from_user uuid, p_from_slot integer, p_at timestamptz)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TALLY-PARTY (1177-tally-party.sql): a card stands 24 hours, while both heroes are still in that open party.
  -- PLAN-CACHE (SEC-TALLY, tests/settle-budget.mjs SB-3): plpgsql, so PostgreSQL 17 plans it once a backend, not once a call (every
  -- envelope reads the section, a settle's four heroes included).
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11): a STANDING TAKE (a row its own account's hero raised:
  -- p_from_user = p_user, hr_tally_ask_party) has no clock and outlives its taker's seat: it stands while the hero sits in that open
  -- party (only No thanks or leaving ends it). Another account's card is unchanged.
  return case when p_from_user = p_user then true
              else p_at > now() - interval '24 hours'
                   and exists (select 1 from public.hunt_party_members m where m.party_id = p_party and m.user_id = p_from_user and m.slot = p_from_slot) end
     and exists (select 1 from public.hunt_parties p where p.id = p_party and p.closed_at is null)
     and exists (select 1 from public.hunt_party_members m where m.party_id = p_party and m.user_id = p_user and m.slot = p_slot);
end $fn$;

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
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11): FIRST TAKE OWNS THE CARD. A live card is the first take's:
  -- a later take of the task leaves its taker, its time and its reason, and so asks only heroes with no card yet. An own hero whose
  -- take is refused keeps a STANDING TAKE instead of a card: the row names its own account's taker, has no clock (hr_tally_ask_live)
  -- and lands by itself (hr_tally_own_land) at the hero's start or when a pay or an abandon in town frees a place; an outgrown own
  -- hero is skipped. An own take over another account's live card turns that card into the standing take (the account chose).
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
        -- TALLY-OWN-TAKE: an own hero that has outgrown the task's ground is skipped, no standing take
        continue when v_m.user_id = p_user and v_r->>'error' = 'outgrown';
      else
        v_r := public.hr_tally_blocker(v_m.user_id, v_m.slot, p_task, null,
          exists (select 1 from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot and h.ended_at is null));
      end if;
      v_why := nullif(v_r->>'error', 'busy');
      -- TALLY-OWN-TAKE: FIRST TAKE OWNS THE CARD, under this hero's card key for the task (hr:tally_ask, taken only here, member by member
      -- in seat order, so two takes of one task never both find no card): a live card stays as it stands, unless it is another
      -- account's and this take is the hero's own account's (it becomes the standing take below). The read waits on a card a No or a
      -- Take holds and reads it again: a No that committed meanwhile is no card, and the upsert's guard below leaves it.
      perform pg_advisory_xact_lock(hashtextextended('hr:tally_ask:' || v_m.user_id::text || ':' || v_m.slot::text || ':' || p_task, 0));
      perform 1 from public.hero_tally_asks a where a.user_id = v_m.user_id and a.slot = v_m.slot and a.task_id = p_task
         and a.declined_at is null and (a.from_user = a.user_id or v_m.user_id <> p_user) for update;
      continue when found;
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

create or replace function public.hr_tally_party_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TALLY-PARTY (1177-tally-party.sql): the setting and the live cards, newest first.
  -- SEC-TALLY (Security 2026-12-06): never a card for a task the hero holds now (the Start's entry take, a crossing take): its Take could
  -- only be refused already_held, the browser saying one thing while the server says another (CLAUDE.md section 6).
  -- TALLY-DECLINE (1182-tally-decline-remembered.sql): never a tombstone (a No thanks kept 24 hours): it was answered.
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql): `own` marks a standing take (its own account's take, no clock), which the client words
  -- as one and offers no Take for (src/shell/tally-asks.js). Its `reason` is the server's NOW (hr_tally_blocker over the hero's open hunt
  -- and tally; QA phone 2026-12-11: a stored one said "in town" to a hero back in town, or nothing to one gone hunting): the client
  -- holds a card's Take while it says one. Postponed past the cap (an expensive call in the select list): six calls at most.
  -- PLAN-CACHE (tests/settle-budget.mjs SB-3): plpgsql, so PostgreSQL 17 plans it once a backend, not once a call (a section every
  -- envelope reads, a settle's four heroes included).
  return jsonb_build_object(
    'follow', coalesce((select f.leader_choices from public.hero_party_follow f where f.user_id = p_user and f.slot = p_slot), false),
    'asks', coalesce((select jsonb_agg(x.j order by x.at desc, x.id) from (
        select a.id, a.at, jsonb_build_object('id', a.id, 'task', a.task_id, 'hunt', c.hunt_id,
                 'from', left(public.hr_character_name(a.from_user, a.from_slot), 24), 'reason', public.hr_tally_blocker(a.user_id, a.slot, a.task_id, null, exists (select 1 from public.hunt_sessions h
                   where h.user_id = a.user_id and h.slot = a.slot and h.ended_at is null))->'error',
                 'at', a.at, 'own', a.from_user = a.user_id) as j
          from public.hero_tally_asks a join public.hr_tally_tasks c on c.task_id = a.task_id
         where a.user_id = p_user and a.slot = p_slot and a.declined_at is null
           and public.hr_tally_ask_live(a.party_id, a.user_id, a.slot, a.from_user, a.from_slot, a.at)
           and not exists (select 1 from public.hero_tally_tasks t where t.user_id = a.user_id and t.slot = a.slot and t.task_id = a.task_id)
         order by a.at desc, a.id limit 6) x), '[]'::jsonb));
end $fn$;

-- ── §3b THE STANDING TAKE LANDS (NEW), AND THE DOORS THAT LAND IT (RESTATED WHOLE) ──
create or replace function public.hr_tally_own_land(p_user uuid, p_slot integer)
returns integer language plpgsql set search_path = public, pg_catalog as $fn$
declare v_a record; v_r jsonb; v_n int := 0;
begin
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11, "own heroes need no card"): THE STANDING TAKES LAND. Each live
  -- standing take of this hero (a task its own account's hero took in its party when this hero could not take it: hr_tally_ask_party),
  -- oldest first, is taken now through the one take (hr_tally_take, via 'own', by_user / by_slot naming the account's hero that took it,
  -- the party, `standing`), asking no one. One still refused for room (tally_full) or the hunt (tally_in_town), or one nothing suits a
  -- weight for, stands with that reason; one refused for good (outgrown, held already, a task gone) goes, as does one no longer live (the
  -- hero left the party). Callers hold the hero's lock (the house order: the party, the hero) and run in town: the hero's start
  -- (hr_hunt_enter_for, before its session opens; hr_carry_on, before a planned seat moves it), a pay or a let-go that frees a place
  -- (hr_tally_claim) and an abandon (hr_tally_drop). Rows are read FOR UPDATE: a No thanks in flight is waited for, a declined row is
  -- never taken.
  for v_a in select a.id, a.task_id, a.party_id, a.from_user, a.from_slot, a.at from public.hero_tally_asks a
              where a.user_id = p_user and a.slot = p_slot and a.from_user = p_user and a.declined_at is null
              order by a.at, a.id for update loop
    if not public.hr_tally_ask_live(v_a.party_id, p_user, p_slot, v_a.from_user, v_a.from_slot, v_a.at) then
      delete from public.hero_tally_asks where id = v_a.id;
      continue;
    end if;
    v_r := public.hr_tally_take(p_user, p_slot, v_a.task_id, null, true, 'own',
      jsonb_build_object('by_user', v_a.from_user, 'by_slot', v_a.from_slot, 'party', v_a.party_id, 'standing', true));
    if coalesce(v_r->>'ok', '') = 'true' then
      v_n := v_n + 1;
    elsif v_r->>'error' in ('tally_full', 'tally_in_town', 'weight_needed') then
      update public.hero_tally_asks set reason = v_r->>'error' where id = v_a.id and reason is distinct from v_r->>'error';
    else
      delete from public.hero_tally_asks where id = v_a.id;
    end if;
  end loop;
  return v_n;
end $fn$;

create or replace function public.hr_tally_take_on_entry(p_uid uuid, p_slot integer, p_hunt text)
returns text language plpgsql set search_path = public, pg_catalog as $fn$
declare v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype; v_place int; v_w text; v_verb text;
        v_suits boolean := false;
begin
  -- COMPANY-START (1051-company-start.sql): the ground's first task taken as the hero enters it (GR-78), best effort.
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): no weight chosen is no stop: the
  -- one that suits (hr_tally_weight_suits: the most worn, else the role's) is KEPT and journalled (weight_set 'suits'); the hero's
  -- standing take of the task, if any, is spent with it (as hr_tally_take spends a card), so a later freed place never takes it again.
  select * into v_t from public.hr_tally_tasks t where t.hunt_id = p_hunt and not t.party order by t.ord, t.task_id limit 1;
  if not found then return null; end if;
  if exists (select 1 from public.hero_tally_tasks x where x.user_id = p_uid and x.slot = p_slot and x.task_id = v_t.task_id) then return null; end if;
  select h.weight into v_w from public.hero_tally h where h.user_id = p_uid and h.slot = p_slot;
  if v_w is null then v_w := public.hr_tally_weight_suits(p_uid, p_slot); v_suits := v_w is not null; end if;
  if v_w is null then return null; end if;
  select * into v_cfg from public.hr_tally_config where only_row;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_uid and x.slot = p_slot and x.place = g);
  if v_place is null then return null; end if;
  if v_suits then
    insert into public.hero_tally as h (user_id, slot, weight) values (p_uid, p_slot, v_w)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  v_verb := 'tally_accept:' || v_t.task_id;
  insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (p_uid, p_slot, v_place, v_t.task_id, v_t.target);
  perform public.hr_tally_journal(p_uid, p_slot, v_verb, jsonb_build_object('task', v_t.task_id, 'place', v_place, 'target', v_t.target,
    'weight', v_w, 'on_entry', true) || case when v_suits then jsonb_build_object('weight_set', 'suits') else '{}'::jsonb end);
  delete from public.hero_tally_asks a where a.user_id = p_uid and a.slot = p_slot and a.task_id = v_t.task_id;
  return v_t.task_id;
end $fn$;

create or replace function public.hr_tally_claim(p_user uuid, p_slot integer, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_cfg public.hr_tally_config%rowtype;
  v_day date := (now() at time zone 'UTC')::date;
  v_n int; v_r record; v_pick jsonb; v_id uuid; v_cap int; v_stacks int; v_purse bigint;
  v_paid jsonb := '[]'::jsonb; v_why text;
  v_o record; v_released jsonb := '[]'::jsonb; v_freed boolean := false;
begin
  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): an open task on a ground the hero has outgrown (the door's rule, hr_tally_outgrown) is let go
  -- here, journalled (tally_release:<task>) and said (`released`); a finished one there is still paid, a kept one not taken again.
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11): a place this pay or let-go frees (a task paid and not kept, or
  -- let go) goes to the hero's standing takes (hr_tally_own_land) once every kept task is taken again in its own place: Repeat goes
  -- first. A paid task's own standing take is spent with it, so the freed place never takes the same task again.
  select * into v_cfg from public.hr_tally_config where only_row;
  if not found then return jsonb_build_object('paid', v_paid, 'wait', 'catalogue_missing'); end if;
  for v_o in select t.place, t.task_id, t.kills, t.target, c.hunt_id
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is null
                and exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = c.hunt_id and g.ends_at_level is not null)
              order by t.place for update of t loop
    continue when not public.hr_tally_outgrown(p_user, p_slot, v_o.hunt_id);
    delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_o.place;
    v_freed := true;
    perform public.hr_tally_journal(p_user, p_slot, 'tally_release:' || v_o.task_id, jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id,
      'kills', v_o.kills, 'target', v_o.target, 'why', 'outgrown'));
    v_released := v_released || jsonb_build_array(jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id, 'kills', v_o.kills, 'target', v_o.target));
  end loop;
  select count(*) into v_n from public.hero_tally_claims k where k.user_id = p_user and k.slot = p_slot and k.day = v_day;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): the gold is the held task's, frozen at its take
  for v_r in select t.place, t.task_id, t.kills, t.keep, c.hunt_id, t.gold, c.target as now_target
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is not null
              order by t.done_at, t.place for update of t loop
    if v_n >= v_cfg.paid_per_day then v_why := 'cap'; exit; end if;
    v_pick := public.hr_tally_held_pick(p_user, p_slot, v_r.task_id);   -- TALLY-TERMS (1131): a material is the take's
    if v_pick is null then v_why := coalesce(v_why, 'catalogue_missing'); continue; end if;
    -- THE BAG: a new stack needs room (a stack already held always takes more).
    if not exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot and i.item_id = v_pick->>'item') then
      select count(*) into v_stacks from (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                            limit coalesce(v_cap, 0) + 1) s;
      if v_stacks >= coalesce(v_cap, 0) then
        update public.hero_tally_tasks set wait = 'bag_full' where user_id = p_user and slot = p_slot and place = v_r.place;
        v_why := 'bag_full';
        continue;
      end if;
    end if;
    v_n := v_n + 1;
    insert into public.hero_tally_claims (user_id, slot, day, ordinal, task_id, hunt_id, kills, gold, pick, item_id, qty, session_id)
      values (p_user, p_slot, v_day, v_n, v_r.task_id, v_r.hunt_id, v_r.kills, v_r.gold, v_pick->>'pick', v_pick->>'item',
              (v_pick->>'qty')::int, p_session)
      returning id into v_id;
    if v_pick->>'pick' = 'piece' then
      insert into public.hero_tally_given (user_id, slot, item_id, task_id, claim_id) values (p_user, p_slot, v_pick->>'item', v_r.task_id, v_id);
    end if;
    insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_pick->>'item', (v_pick->>'qty')::int)
      on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
    v_purse := public.hr_purse_move(p_user, v_r.gold, 0);
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, qty_in, meta, session_id, purse, gold_kind)
      values (p_user, p_slot, 'hunt', 'tally_pay:' || v_r.task_id, v_pick->>'item', (v_pick->>'qty')::int, v_r.gold, v_r.gold,
              (v_pick->>'qty')::int,
              jsonb_build_object('reason', 'tally', 'claim', v_id, 'task', v_r.task_id, 'hunt', v_r.hunt_id, 'kills', v_r.kills,
                                 'pick', v_pick->>'pick', 'day', v_day, 'ordinal', v_n, 'kept', v_r.keep),
              p_session, v_purse, 'tally');
    -- TALLY-OUTGROWN: a kept task is taken again only on a ground the hero has not outgrown
    if v_r.keep and not public.hr_tally_outgrown(p_user, p_slot, v_r.hunt_id) then
      update public.hero_tally_tasks set kills = 0, target = v_r.now_target, taken_at = now(), done_at = null, wait = null
       where user_id = p_user and slot = p_slot and place = v_r.place;
    else
      delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_r.place;
      delete from public.hero_tally_asks a where a.user_id = p_user and a.slot = p_slot and a.task_id = v_r.task_id and a.from_user = p_user;
      v_freed := true;
    end if;
    v_paid := v_paid || jsonb_build_array(jsonb_build_object('claim', v_id, 'task', v_r.task_id, 'gold', v_r.gold,
                'item', v_pick->>'item', 'qty', (v_pick->>'qty')::int, 'pick', v_pick->>'pick'));
  end loop;
  if v_freed then perform public.hr_tally_own_land(p_user, p_slot); end if;
  -- The hero's envelope version moves with its bag and its tally (the client keeps the newest it has read).
  if jsonb_array_length(v_paid) > 0 or jsonb_array_length(v_released) > 0 then
    update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;
  end if;
  return jsonb_build_object('paid', v_paid, 'wait', v_why)
      || case when jsonb_array_length(v_released) > 0 then jsonb_build_object('released', v_released) else '{}'::jsonb end;
end $fn$;

create or replace function public.hr_tally_drop(p_slot integer, p_task text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_s public.hunt_sessions%rowtype; v_t public.hero_tally_tasks%rowtype;
begin
  -- TALLY (2026-12-23-tally-tasks.sql): give a task up, anywhere; its count is lost.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_task is null or p_task !~ '^[a-z0-9_]{1,40}$' then
    return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_task')); end if;
  v_verb := 'tally_drop:' || p_task;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('tally_drop', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select * into v_t from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = p_task;
  if not found then return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'not_held')); end if;
  delete from public.hero_tally_tasks where user_id = v_uid and slot = p_slot and place = v_t.place;
  perform public.hr_tally_journal(v_uid, p_slot, v_verb, jsonb_build_object('task', p_task, 'place', v_t.place, 'kills', v_t.kills,
    'target', v_t.target, 'done', v_t.done_at is not null, 'hunting', v_s.id is not null));
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11): an abandon in town frees a place for the hero's standing takes
  -- (hr_tally_own_land); the abandoned task's own standing take goes with it, so the abandon sticks.
  delete from public.hero_tally_asks a where a.user_id = v_uid and a.slot = p_slot and a.task_id = p_task and a.from_user = v_uid;
  if v_s.id is null then perform public.hr_tally_own_land(v_uid, p_slot); end if;
  v_r := jsonb_build_object('ok', true, 'task', p_task, 'tally', public.hr_tally_section(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true, 'task', p_task), now())
    on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

create or replace function public.hr_hunt_enter_for(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare
  -- PARTY-FLOW (2026-10-28-party-flow.sql): a ground-less party matches no hunt; a restarted instance takes the new ground.
  -- TOWN-YIELDS (2026-10-30-town-activity-yields.sql): a town activity yields to the hunt instead of refusing it.
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): the locks first, then ONE predicate
  -- (hr_hunt_enter_check, the party view's seat readiness asks the same), and nothing is written before it answers;
  -- the set the session opened on is remembered for the ground (hunt_density.preset).
  -- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's play lock before the
  -- predicate, then the account's cap (hr_play_refusal) on a hero not playing yet; the pointer's trigger (hr_play_cap_guard) stamps
  -- the hero's network, which only the market's same-network check reads.
  -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11): once the predicate and the play cap pass, before the session
  -- opens (a take is made in town), the hero's standing takes land (hr_tally_own_land, under the locks below): every door's start.
  -- PARTY-INSTANCE-RESET (2027-02-10-party-instance-reset.sql): a restarted party instance starts every per-hunt column
  -- over (#60), its density and its strike count included.
  -- STORAGE-FIRST (1127-storage-first.sql): after the predicate, under the account's Storage key when it is free (tried, never waited
  -- for), the hunt's worth of each own food and drink the bar names from Storage into the bag and so into the pack (hr_hunt_storage_draw).
  v_uid  uuid := p_uid;
  v_r    jsonb;
  v_st   public.player_state%rowtype;
  v_line jsonb; v_item text; v_qty bigint; v_ess boolean;
  v_id uuid;
  v_party uuid; v_p public.hunt_parties%rowtype; v_seat int := 0;
  v_i    public.hunt_instances%rowtype;
  v_from timestamptz; v_tick bigint;
  v_pre  jsonb;  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): this door's share as a press decided it before the draw, or null
begin
  if v_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_bag is null then p_bag := '[]'::jsonb; end if;

  -- THE LOCKS (order: the party row, the character, the bag's stock rows), then the one predicate.
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then
    select * into v_p from public.hunt_parties where id = v_party for update;
    select m.seat into v_seat from public.hunt_party_members m where m.party_id = v_party and m.user_id = v_uid and m.slot = p_slot;
  end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if jsonb_typeof(p_bag) = 'array' then
    perform 1 from public.player_inventory pi
     where pi.user_id = v_uid and pi.slot = p_slot
       and pi.item_id in (select l->>'item' from jsonb_array_elements(p_bag) l where jsonb_typeof(l) = 'object')
     order by pi.item_id for update;
  end if;
  -- THE PLAY CAP'S LOCK (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's (hr_play_lock_for),
  -- after the character's and before any count is read, so a second start on this account waits here until this one commits, then
  -- counts it.
  perform public.hr_play_lock_for(v_uid);
  v_r := public.hr_hunt_enter_check(v_uid, p_slot, p_hunt, p_bag, p_preset, p_hours);
  if v_r is not null then return v_r; end if;
  -- THE PLAY CAP (Tyler 2026-12-07: per ACCOUNT, never per network): a hero not playing yet enters only beside fewer than the cap
  -- other playing heroes of its account. One already playing (a town activity, which yields below) adds nobody and is never refused here.
  if not public.hr_playing(v_uid, p_slot) then
    v_r := public.hr_play_refusal(v_uid, p_slot, null);
    if v_r is not null then return v_r; end if;
  end if;
  -- TALLY-OWN-TAKE: the hero's standing takes, at its start
  perform public.hr_tally_own_land(v_uid, p_slot);
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;

  -- A TOWN ACTIVITY YIELDS TO THE HUNT (live v0.2.11): gathering, an artisan run or training stops here and the
  -- hunt pointer replaces it (hr_hunt_point below); it is journalled with the instant it was last settled to.
  if v_st.active_kind in ('gather', 'artisan', 'training') then
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      values (v_uid, p_slot, 'hunt', 'activity_yield',
              jsonb_build_object('kind', v_st.active_kind, 'id', v_st.active_id, 'settled_to', v_st.accrued_to, 'hunt', p_hunt));
  end if;

  -- THE ARRIVAL: after the walk; a party member's on the instance's boundaries.
  -- NEVER BEFORE THE STAMINA STAMP (2026-10-28): the last session's settle may have
  -- run to the swing boundary just past its leave (stamina_at = that window's end),
  -- and with no walk (travel_s 0) a hunt entered within that swing would open BEHIND
  -- it: every settle of it would refuse stamina_ahead, forever.
  v_from := greatest(date_trunc('milliseconds', now() + make_interval(secs => (select travel_s from public.hr_hunt_travel where hunt_id = p_hunt))),
                     v_st.stamina_at);
  if v_party is not null then
    v_tick := public.hr_hunt_limit('swing_interval_ms');
    select * into v_i from public.hunt_instances where id = v_party for update;
    if not found then
      insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at)
        values (v_party, p_hunt, 'party', v_from, v_from);
    elsif not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
      -- No open session: the instance restarts its clock here, on the party's ground of this start, with
      -- no world (the swing counter and the version keep counting forward). PARTY-INSTANCE-RESET: every per-hunt
      -- column starts over with it: no density (the session opened below fires hr_hunt_density_freeze, which freezes
      -- the leader's pick for THIS ground) and no strikes (a dead hunt's refusals never shorten this one's fuse).
      update public.hunt_instances set hunt_id = p_hunt, world = null, settled_to = v_from, next_swing_at = v_from,
                                       density = null, refusals = 0, version = version + 1
       where id = v_party;
    else
      v_from := v_i.next_swing_at + make_interval(secs => ceil(greatest(0, extract(epoch from (v_from - v_i.next_swing_at)) * 1000)
                                                               / v_tick) * v_tick / 1000.0);
    end if;
  end if;
  v_id := public.hr_hunt_open_session(v_uid, p_slot, p_hunt, null, p_preset, p_hours, v_party, v_from, coalesce(v_seat, 0));
  -- STORAGE FIRST, THEN THE STORE (QA pass 15): the hunt's worth of each own food and drink the bar this session runs names, Storage -> bag,
  -- added to the bag's line; the pack below moves the line into the hunt as ever, and the store tops it up inside the hunt behind it.
  -- THE ACCOUNT'S STORAGE KEY (hr:depot, hr_bank_move's) is TRIED, never waited for: a party start already holds its seats' play locks
  -- (hr_play_lock_seats) and hr_carry_on takes this key before them, so a wait here could cross the two. A start that finds the key held
  -- by another of the account's writes draws nothing (the store tops up, as before this file); one inside hr_carry_on holds it already.
  v_pre := public.hr_hunt_depot_share_of(v_uid, p_slot);
  if exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id and q.kind in ('heal', 'mana')
              where b.user_id = v_uid and b.qty > 0) then
    if pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)) then
      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->'bag';
    end if;
  end if;
  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE START'S TOP-UP: each own item the bar names (food, drink, the ticked runes it can
  -- cast, its ammo, the worn whetstone) whose line is under its low mark is topped up to its fill mark from Storage, past what this press
  -- still holds back for its other heroes; never at a door whose Storage the press withdrew itself (Carry on).
  p_bag := public.hr_hunt_depot_topup(v_uid, p_slot, v_id, p_bag, v_pre);
  for v_line in select value from jsonb_array_elements(p_bag) loop
    v_item := v_line->>'item'; v_qty := (v_line->>'qty')::bigint;
    v_ess := coalesce((v_line->>'essential')::boolean, (select essential from public.hr_hunt_supplies where item_id = v_item));
    update public.player_inventory set qty = qty - v_qty
     where user_id = v_uid and slot = p_slot and item_id = v_item and qty > v_qty;
    if not found then
      delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty = v_qty;
      -- The stock was proved under its row lock: a line that matches neither is a broken invariant, never a free load.
      if not found then raise exception 'hr_hunt_enter_for: the stock of % moved under its lock', v_item; end if;
    end if;
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
      values (v_id, v_uid, p_slot, v_item, v_qty, v_qty, v_ess);
    perform public.hr_hunt_ledger_pair(v_uid, p_slot, null, v_id, v_item, v_qty, 'hunt_pack');
  end loop;
  perform public.hr_hunt_point(v_uid, p_slot, p_hunt);
  update public.hunt_sessions set version = version + 1 where id = v_id;
  -- THE SETUP THIS GROUND WAS ENTERED ON (A #2): the set the session opened on, beside the ground's density pick.
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, preset, updated_at)
    values (v_uid, p_slot, p_hunt, 0, (select h.preset from public.hunt_sessions h where h.id = v_id), now())
    on conflict (user_id, slot, hunt_id) do update set preset = excluded.preset, updated_at = now();

  -- THE FLOOR IS A WARNING (Tyler 2026-10-18; 2026-10-25-hunt-floor-warning.sql): admitted under
  -- band[0] within the margin, the answer says so and the picker warns.
  return jsonb_build_object('ok', true, 'session_id', v_id, 'session', public.hr_hunt_view(v_id),
                            'version', (select version from public.player_state where user_id = v_uid and slot = p_slot),
                            'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt));
end $fn$;

create or replace function public.hr_carry_on(p_slots integer[], p_gold bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- COMPANY-START (1051-company-start.sql): 1024's press, plus the pending seats and the leader under the locks, the ground's Setup and
-- Tamsin's task taken on entry. The wear went on before it (hr_company_wear_apply, the server's own pick).
-- START-PACKS-THE-BAG (1107-start-packs-the-bag.sql): (7) packs what the hero's own Enter packs (hr_hunt_saved_bag), Storage's lines in.
-- CARRY-ON-KEEPS-THE-LEADER (1108-carry-on-keeps-the-leader.sql): (0) re-leads only a pinned party or one whose leader left.
-- TALLY-OWN-TAKE (1199-tally-own-take.sql): (0) a hero planned into another seat lands its standing takes before the seat moves.
declare
  c_verb  constant text := 'carry_on';
  v_uid   uuid := auth.uid();
  v_r     jsonb;
  v_plan  jsonb;
  v_h     jsonb;
  v_x     jsonb;
  v_slot  int;
  v_id    uuid;
  v_cap   int;
  v_moved boolean;
  v_bag   jsonb;
  v_loot  jsonb;
  v_paid  jsonb;
  v_took  jsonb;
  v_task  text;
  v_seat  text;
  v_l     record;
  v_k     record;
  v_seats jsonb := '{}'::jsonb;
  v_out   jsonb := '[]'::jsonb;
  v_went  int := 0;
  v_slots int[];
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not public.hr_carry_on_scope_ok(p_slots) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_gold is null or p_gold < 0 or p_gold > 1000000000 then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE LOCKS: every party a free hero of the press sits in or is planned into, then every free hero of the press (no open session: the
  -- ones that may go, be seated or be re-led; slot order), then the account's Storage (hr_bank_move's key). A hunting hero is not taken
  -- (1024's rule: the settle's own locks stay its). The doors below take the same rows again (held), the purse and play locks after them.
  select array_agg(ps.slot order by ps.slot) into v_slots from public.player_state ps
   where ps.user_id = v_uid and (p_slots is null or ps.slot = any (p_slots))
     and not exists (select 1 from public.hunt_sessions x where x.user_id = v_uid and x.slot = ps.slot and x.ended_at is null);
  for v_id in select distinct p from (
      select public.hr_hunt_party_of(v_uid, s) p from unnest(coalesce(v_slots, '{}'::int[])) s
      union select public.hr_hunt_party_of(v_uid, hp.party_with) from public.hero_plans hp
             where hp.user_id = v_uid and hp.party_with is not null and hp.slot = any (coalesce(v_slots, '{}'::int[]))) q
    where p is not null order by 1 loop
    perform 1 from public.hunt_parties where id = v_id for update;
  end loop;
  foreach v_slot in array coalesce(v_slots, '{}'::int[]) loop
    perform public.hr_hunt_lock(v_uid, v_slot);
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- ...the key again under them: a press racing this one on its key has committed by now.
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;

  -- (0) THE COMPANY'S SHAPE UNDER THE LOCKS: the pending seats, then each own party in town led by its pin or its front hero.
  foreach v_slot in array coalesce(v_slots, '{}'::int[]) loop
    -- CARRY-ON-COMPANY-HOME (1120-carry-on-company-home.sql): a hero at a trade job is not free: it stays planned.
    continue when exists (select 1 from public.trade_jobs j where j.user_id = v_uid and j.slot = v_slot and j.settled_at is null);
    -- TALLY-OWN-TAKE (1199-tally-own-take.sql; game-designer 2026-12-11): a hero about to take its planned seat lands its standing takes
    -- first (hr_tally_own_land), while it still sits in the party they were raised in; every other hero lands them at its door, (7)
    if exists (select 1 from public.hero_plans hp where hp.user_id = v_uid and hp.slot = v_slot and hp.party_with is not null) then
      perform public.hr_tally_own_land(v_uid, v_slot);
    end if;
    v_seat := public.hr_company_seat_pending(v_uid, v_slot);
    if v_seat is not null then v_seats := v_seats || jsonb_build_object(v_slot::text, v_seat); end if;
  end loop;
  for v_id in select distinct public.hr_hunt_party_of(v_uid, s) from unnest(coalesce(v_slots, '{}'::int[])) s loop
    continue when v_id is null or not public.hr_party_is_own(v_id, v_uid)
               or exists (select 1 from public.hunt_sessions h where h.instance_id = v_id and h.ended_at is null);
    select * into v_l from public.hr_party_lead_of(v_id);
    -- CARRY-ON-KEEPS-THE-LEADER (1108): the leader who pressed keeps the party; only a pin, a leader no longer seated, or one with no
    -- ground to lead it to (a recruit that never hunted opened it) hands it to hr_party_lead_of's pick.
    select p.leader_user as user_id, p.leader_slot::int as slot into v_k from public.hunt_parties p
      join public.hunt_party_members m on m.party_id = p.id and m.user_id = p.leader_user and m.slot = p.leader_slot
     where p.id = v_id and p.lead_pin_user is null and public.hr_hero_ground_of(p.leader_user, p.leader_slot) is not null;
    if found then v_l := v_k; end if;
    update public.hunt_parties set leader_user = v_l.user_id, leader_slot = v_l.slot
     where id = v_id and (leader_user, leader_slot) is distinct from (v_l.user_id, v_l.slot);
    -- A PARTY WITH NO GROUND YET takes its leader's (its plan's or its last hunt's), else the first member's that has one.
    update public.hunt_parties set hunt_id = coalesce(public.hr_hero_ground_of(v_l.user_id, v_l.slot),
        (select g from (select public.hr_hero_ground_of(m.user_id, m.slot) g, m.slot from public.hunt_party_members m where m.party_id = v_id) x
          where g is not null order by x.slot limit 1))
     where id = v_id and hunt_id is null;
  end loop;

  -- THE PLAN UNDER THE LOCKS, and the gold the player was shown for it.
  v_plan := public.hr_carry_on_plan_of(v_uid, p_slots);
  if (v_plan->>'gold')::bigint is distinct from p_gold then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'quote_changed', 'plan', v_plan)); end if;
  if coalesce((v_plan->>'go')::int, 0) = 0 then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'nothing_to_carry_on', 'plan', v_plan)); end if;

  for v_h in select h from jsonb_array_elements(v_plan->'heroes') h order by (h->>'slot')::int loop
    if v_h->>'state' is distinct from 'go' then v_out := v_out || jsonb_build_array(v_h); continue; end if;
    v_slot := (v_h->>'slot')::int;
    v_loot := null; v_paid := null; v_took := '[]'::jsonb; v_task := null;
    begin
      -- (1) LOOT BY PLAN: the hero's own Dispatch, best effort.
      if coalesce((v_h->>'loot')::boolean, false) then
        v_x := public.hr_loot_dispatch(v_slot, md5(p_idem::text || ':carry_on:loot:' || v_slot)::uuid);
        if coalesce(v_x->>'ok', '') = 'true' then
          v_loot := jsonb_build_object('sold', coalesce((v_x->'sold'->>'gold')::bigint, 0), 'stored', coalesce((v_x->'stored'->>'stacks')::int, 0));
        end if;
      end if;
      -- (2) TAMSIN: what is done and due is paid, a Repeat task taken again.
      v_x := public.hr_tally_claim(v_uid, v_slot, null);
      if jsonb_array_length(coalesce(v_x->'paid', '[]'::jsonb)) > 0 then v_paid := v_x->'paid'; end if;
      -- (3) BLESSINGS, tier by tier at the planned price.
      for v_x in select e from jsonb_array_elements(coalesce(v_h->'bless', '[]'::jsonb)) e order by (e->>'tier')::int loop
        v_r := public.hr_blessing_buy(v_slot, (v_x->>'tier')::int, (v_x->>'price')::bigint,
                                      md5(p_idem::text || ':carry_on:bless:' || v_slot || ':' || (v_x->>'tier'))::uuid);
        if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = coalesce(v_r->>'error', 'refused'); end if;
      end loop;
      -- (4) THE GROUND'S SETUP: the player's own Use (switch, then its gear), when the ground points at another Setup than the one in use.
      if (v_h->>'preset')::int <> public.hr_hunt_active_set(v_uid, v_slot)
         and exists (select 1 from public.player_hunt_presets p where p.user_id = v_uid and p.slot = v_slot and p.preset = (v_h->>'preset')::int) then
        v_r := public.hr_hunt_preset_apply(v_slot, (v_h->>'preset')::int, md5(p_idem::text || ':carry_on:setup:' || v_slot)::uuid);
        if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = 'setup_' || coalesce(v_r->>'error', 'refused'); end if;
      end if;
      -- (6) STORAGE FIRST, line by line; a line the bag has no room for is skipped (the store tops it up in the hunt).
      select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot;
      v_moved := false;
      for v_x in select e from jsonb_array_elements(coalesce(v_h->'storage', '[]'::jsonb)) e loop
        if public.hr_bank_move_stack(v_uid, v_slot, v_x->>'item', (v_x->>'qty')::bigint, 'withdraw', v_cap) is null then
          v_moved := true; v_took := v_took || jsonb_build_array(v_x);
        end if;
      end loop;
      if v_moved then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot; end if;
      -- (7) HUNT through the door every start uses, with what the hero's own Enter packs (START-PACKS-THE-BAG): every hunt supply the
      --     bag holds now, Storage's lines included, the whole stack; never only the last hunt's lines (a recruit carried nothing).
      v_bag := public.hr_hunt_saved_bag(v_uid, v_slot);
      v_r := public.hr_hunt_enter_for(v_uid, v_slot, v_h->>'hunt', v_bag, (v_h->>'preset')::int, (v_h->>'hours')::int);
      if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = coalesce(v_r->>'error', 'refused'); end if;
      -- (8) TAMSIN'S TASK TAKEN ON ENTRY (GR-78), best effort.
      v_task := public.hr_tally_take_on_entry(v_uid, v_slot, v_h->>'hunt');
      v_went := v_went + 1;
      v_out := v_out || jsonb_build_array(jsonb_strip_nulls(v_h || jsonb_build_object('state', 'went', 'went_session', v_r->'session_id',
                 'storage', v_took, 'loot_done', v_loot, 'tally_paid', v_paid, 'task', v_task, 'seat', v_seats->(v_slot::text))));
    -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): HRJ01 is 1073's hr_trade_job_busy (a hero holding a trade job left idle); its message is the
    -- code, trade_job_open, so that hero is refused by name and the press goes on for the rest (the door's predicate refuses it first).
    exception when sqlstate 'HRC70' or sqlstate 'HRJ01' then
      v_out := v_out || jsonb_build_array(jsonb_strip_nulls((v_h - 'storage' - 'short') || jsonb_build_object('state', 'no', 'why', sqlerrm)));
    end;
  end loop;

  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, coalesce((select min((h->>'slot')::int) from jsonb_array_elements(v_out) h), 0), c_verb, v_r, now())
    on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every hero the press touched, as it left them, keyed by slot; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', coalesce((select jsonb_object_agg(h->>'slot', public.hr_state_of(v_uid, (h->>'slot')::int))
    from jsonb_array_elements(v_out) h where h->>'state' in ('went', 'no')), '{}'::jsonb));
end $fn$;

-- ── §3c GRANTS: every helper is the owner's alone; the two client verbs stay a signed-in client's (revoke before grant) ──
do $grants$
declare v_f text; v_role text;
begin
  foreach v_f in array array['public.hr_tally_weight_suits(uuid,integer)', 'public.hr_tally_own_land(uuid,integer)',
      'public.hr_tally_blocker(uuid,integer,text,text,boolean)', 'public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)',
      'public.hr_tally_ask_live(uuid,uuid,integer,uuid,integer,timestamp with time zone)', 'public.hr_tally_ask_party(uuid,integer,text)',
      'public.hr_tally_party_view(uuid,integer)', 'public.hr_tally_take_on_entry(uuid,integer,text)', 'public.hr_tally_claim(uuid,integer,uuid)',
      'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'] loop
    execute format('revoke all on function %s from public', v_f);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_f, v_role); end if;
    end loop;
  end loop;
end $grants$;
revoke execute on function public.hr_tally_drop(integer, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_tally_drop(integer, text, uuid) to authenticated;
revoke execute on function public.hr_carry_on(integer[], bigint, uuid) from public, anon, service_role;
grant  execute on function public.hr_carry_on(integer[], bigint, uuid) to authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: every body is this file's image; the helpers run for no client role, the two verbs for a signed-in client only;
--     grant hygiene STRICT; every role a weapon plays has a weight (hr_role_weights)
-- (b) the weight: chosen wins; bare skin reads the role's; a heavy helmet and a medium body tie to heavy; a medium body alone is medium
-- (c) one account, three heroes in one party of four (Corwen 0 wears the crown, Tobin 1 wears a medium body and chose no weight, Mirela
--     2's tally is full) and another account's hero D: Corwen takes the task. Tobin holds it in medium, kept and journalled (via own,
--     weight_set suits), with no card; Mirela holds nothing and has ONE standing take (own, tally_full, naming Corwen); D has a plain
--     card naming Corwen
-- (d) first take owns: Tobin abandons and takes it again; Mirela's standing take and D's card still name Corwen, at their first time
-- (e) no clock: 25 hours on, Mirela's standing take is still listed; her abandon of another task lands it (via own, standing, by Corwen)
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001199a1';
  c_d constant uuid := '000000d7-0000-4000-a000-0000001199d4';
  v jsonb; v_party uuid; v_task text; v_fill text; v_r record; v_s int; v_role text; v_at timestamptz; v_dat timestamptz;
  v_helm text; v_body text;
begin
  -- (a)
  for v_r in select * from (values
      ('public.hr_tally_weight_suits(uuid,integer)', 'f75025b7f03cd6fea79625b24e3a2be5'),
      ('public.hr_tally_own_land(uuid,integer)', '8c6e7fae3a5562af7b140ebd4ed1f4b9'),
      ('public.hr_tally_blocker(uuid,integer,text,text,boolean)', '7edf521d674d3786d0d269fde9e843b5'),
      ('public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', '1ac50d174460d7f8a501754fe40375a4'),
      ('public.hr_tally_ask_live(uuid,uuid,integer,uuid,integer,timestamp with time zone)', 'f066194a2617792e529abed36e652213'),
      ('public.hr_tally_ask_party(uuid,integer,text)', 'cf9181e770b7ce407fd2934eeee46b22'),
      ('public.hr_tally_party_view(uuid,integer)', 'e8451aa3a1139c37f45afa073e515bbc'),
      ('public.hr_tally_take_on_entry(uuid,integer,text)', '1827ada042172c232dcf77d8f8da0ccb'),
      ('public.hr_tally_claim(uuid,integer,uuid)', '3c945a43a34873929400fd9d61750e8e'),
      ('public.hr_tally_drop(integer,text,uuid)', '3497016da5f19f7728910992bcbac8d7'),
      ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', 'df7003d9ba3882416a96d42c4424597a'),
      ('public.hr_carry_on(integer[],bigint,uuid)', '3ac9b87c1c391a97ef70cf21755a0fd7')) t(fn, post) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_r.fn::regprocedure) is distinct from v_r.post then
      raise exception 'tally-own-take §4(a): % did not land on this file''s image', v_r.fn; end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      continue when not exists (select 1 from pg_roles where rolname = v_role);
      if has_function_privilege(v_role, v_r.fn, 'execute')
         and not (v_role = 'authenticated' and v_r.fn in ('public.hr_tally_drop(integer,text,uuid)', 'public.hr_carry_on(integer[],bigint,uuid)')) then
        raise exception 'tally-own-take §4(a): % is executable by %', v_r.fn, v_role; end if;
    end loop;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_tally_drop(integer,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_carry_on(integer[],bigint,uuid)', 'execute') then
    raise exception 'tally-own-take §4(a): a signed-in client lost a verb it had'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select string_agg(distinct x.r, ', ') into v_fill from public.hr_hunt_weapon_roles w cross join lateral unnest(w.roles) x(r)
   where not exists (select 1 from public.hr_role_weights rw where rw.role = x.r);
  if v_fill is not null then raise exception 'tally-own-take §4(a): no weight for the role(s) %', v_fill; end if;
  v_task := coalesce((select t.task_id from public.hr_tally_tasks t where t.task_id = 'glade_poachers' and not t.party),
                     (select t.task_id from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
                       where g.ends_at_level is null and not t.party order by t.ord, t.task_id limit 1));
  if v_task is null then raise exception 'tally-own-take §4-harness: no tally task on an open ground'; end if;
  select s.item_id into v_helm from public.hr_item_slots s join public.hr_items i on i.item_id = s.item_id
   where s.equip_slot = 'helmet' and i.armour_weight = 'heavy' order by i.req_lv nulls first, s.item_id limit 1;
  select s.item_id into v_body from public.hr_item_slots s join public.hr_items i on i.item_id = s.item_id
   where s.equip_slot = 'body' and i.armour_weight = 'medium' order by i.req_lv nulls first, s.item_id limit 1;
  if v_helm is null or v_body is null then raise exception 'tally-own-take §4-harness: no heavy helmet or medium body in the catalogue'; end if;
  begin
    insert into auth.users (id) values (c_a), (c_d) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'tally-own-take §4 probe'), (c_d, 'tally-own-take §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    foreach v_s in array array[0, 1, 2] loop
      v := public.hr_create_character(v_s);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'tally-own-take §4-harness: hero % was refused: %', v_s, v; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', c_d::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'tally-own-take §4-harness: D was refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_a, c_d);
    insert into public.hero_tally (user_id, slot, weight) values (c_a, 0, 'light'), (c_a, 2, 'light'), (c_d, 0, 'light')
      on conflict (user_id, slot) do update set weight = 'light';
    delete from public.hero_tally where user_id = c_a and slot = 1;
    -- (b) Tobin: bare skin, then a heavy helmet and a medium body (a tie), then the medium body alone; Corwen chose light
    delete from public.player_equipment where user_id = c_a and slot = 1 and equip_slot in ('helmet', 'body', 'pants', 'boots');
    if public.hr_tally_weight_suits(c_a, 1) is null or public.hr_tally_weight_suits(c_a, 1) is distinct from
       (select rw.weight from public.hr_role_weights rw where rw.role = public.hr_hunt_role_of(c_a, 1)) then
      raise exception 'tally-own-take §4(b): bare skin reads % for role %', public.hr_tally_weight_suits(c_a, 1), public.hr_hunt_role_of(c_a, 1); end if;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (c_a, 1, 'helmet', v_helm), (c_a, 1, 'body', v_body);
    if public.hr_tally_weight_suits(c_a, 1) is distinct from 'heavy' then
      raise exception 'tally-own-take §4(b): a heavy helmet and a medium body read %, not the heavier', public.hr_tally_weight_suits(c_a, 1); end if;
    delete from public.player_equipment where user_id = c_a and slot = 1 and equip_slot = 'helmet';
    if public.hr_tally_weight_suits(c_a, 1) is distinct from 'medium' or public.hr_tally_weight_suits(c_a, 0) is distinct from 'light' then
      raise exception 'tally-own-take §4(b): a medium body reads %, a chosen light %', public.hr_tally_weight_suits(c_a, 1), public.hr_tally_weight_suits(c_a, 0); end if;
    -- Mirela's tally is full of other tasks
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target)
      select c_a, 2, x.n, x.task_id, x.target
        from (select t.task_id, t.target, row_number() over (order by t.ord, t.task_id)::int as n
                from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
               where t.task_id <> v_task and not t.party and g.ends_at_level is null) x
       where x.n <= (select c.held_max from public.hr_tally_config c where c.only_row);
    if public.hr_tally_blocker(c_a, 2, v_task, null, false)->>'error' is distinct from 'tally_full' then
      raise exception 'tally-own-take §4-harness: Mirela''s tally is not full'; end if;
    v_party := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_party, c_a, 1);
    perform public.hr_party_seat_into(v_party, c_a, 2);
    perform public.hr_party_seat_into(v_party, c_d, 0);
    if (select count(*) from public.hunt_party_members where party_id = v_party) <> 4 then
      raise exception 'tally-own-take §4-harness: the party does not seat four'; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_accept(0, v_task, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-own-take §4(c): Corwen''s take answered %', v; end if;
    if not exists (select 1 from public.hero_tally_tasks where user_id = c_a and slot = 1 and task_id = v_task)
       or exists (select 1 from public.hero_tally_asks where user_id = c_a and slot = 1 and task_id = v_task) then
      raise exception 'tally-own-take §4(c): Tobin does not hold it, or has a card'; end if;
    if (select weight from public.hero_tally where user_id = c_a and slot = 1) is distinct from 'medium'
       or not exists (select 1 from public.player_ledger where user_id = c_a and slot = 1 and intent = 'tally_accept:' || v_task
                       and meta->>'via' = 'own' and meta->>'weight' = 'medium' and meta->>'weight_set' = 'suits' and meta->>'by_slot' = '0') then
      raise exception 'tally-own-take §4(c): Tobin''s weight was not picked, kept and journalled (%)', (select weight from public.hero_tally where user_id = c_a and slot = 1); end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_a and slot = 2 and task_id = v_task)
       or (select count(*) from public.hero_tally_asks where user_id = c_a and slot = 2 and task_id = v_task and from_user = c_a and from_slot = 0
            and reason = 'tally_full' and declined_at is null) <> 1
       or jsonb_array_length(public.hr_tally_party_view(c_a, 2)->'asks') <> 1
       or (public.hr_tally_party_view(c_a, 2)->'asks'->0->>'own') is distinct from 'true' then
      raise exception 'tally-own-take §4(c): Mirela has no one standing take (%)', public.hr_tally_party_view(c_a, 2); end if;
    if exists (select 1 from public.hero_tally_tasks where user_id = c_d and task_id = v_task)
       or (select count(*) from public.hero_tally_asks where user_id = c_d and task_id = v_task and from_user = c_a and from_slot = 0) <> 1
       or (public.hr_tally_party_view(c_d, 0)->'asks'->0->>'own') is distinct from 'false' then
      raise exception 'tally-own-take §4(c): another account''s hero was taken, or has no plain card (%)', public.hr_tally_party_view(c_d, 0); end if;
    -- a card's reason is the server's now, never the one stored when it was asked (QA phone 2026-12-11): D is in town with room
    update public.hero_tally_asks set reason = 'tally_in_town' where user_id = c_d and slot = 0 and task_id = v_task;
    if (public.hr_tally_party_view(c_d, 0)->'asks'->0->'reason') is distinct from 'null'::jsonb
       or (public.hr_tally_party_view(c_a, 2)->'asks'->0->>'reason') is distinct from 'tally_full' then
      raise exception 'tally-own-take §4(c): a card reads its stored reason, not the server''s now (%, %)', public.hr_tally_party_view(c_d, 0),
        public.hr_tally_party_view(c_a, 2); end if;
    -- (d)
    update public.hero_tally_asks set at = at - interval '1 hour' where task_id = v_task and ((user_id = c_a and slot = 2) or user_id = c_d);
    select at into v_at from public.hero_tally_asks where user_id = c_a and slot = 2 and task_id = v_task;
    select at into v_dat from public.hero_tally_asks where user_id = c_d and slot = 0 and task_id = v_task;
    delete from public.hr_rate_counters where user_id = c_a;
    if coalesce(public.hr_tally_drop(1, v_task, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-own-take §4-harness: Tobin''s drop refused'; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    if coalesce(public.hr_tally_accept(1, v_task, null, gen_random_uuid())->>'ok', '') <> 'true' then raise exception 'tally-own-take §4-harness: Tobin''s take refused'; end if;
    if (select count(*) from public.hero_tally_asks where user_id = c_a and slot = 2 and task_id = v_task and from_slot = 0 and at = v_at) <> 1
       or (select count(*) from public.hero_tally_asks where user_id = c_d and slot = 0 and task_id = v_task and from_slot = 0 and at = v_dat) <> 1 then
      raise exception 'tally-own-take §4(d): a later take re-worded or re-timed a card (%, %)', public.hr_tally_party_view(c_a, 2), public.hr_tally_party_view(c_d, 0); end if;
    -- (e)
    update public.hero_tally_asks set at = now() - interval '25 hours' where user_id = c_a and slot = 2 and task_id = v_task;
    if jsonb_array_length(public.hr_tally_party_view(c_a, 2)->'asks') <> 1 then
      raise exception 'tally-own-take §4(e): a standing take 25 hours old is no longer listed'; end if;
    select task_id into v_fill from public.hero_tally_tasks where user_id = c_a and slot = 2 order by place limit 1;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_drop(2, v_fill, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-own-take §4-harness: Mirela''s drop answered %', v; end if;
    if not exists (select 1 from public.hero_tally_tasks where user_id = c_a and slot = 2 and task_id = v_task)
       or exists (select 1 from public.hero_tally_asks where user_id = c_a and slot = 2 and task_id = v_task)
       or not exists (select 1 from public.player_ledger where user_id = c_a and slot = 2 and intent = 'tally_accept:' || v_task
                       and meta->>'via' = 'own' and meta->>'standing' = 'true' and meta->>'by_slot' = '0' and meta->>'party' = v_party::text)
       or not ((v->'tally')::text like '%' || v_task || '%') then
      raise exception 'tally-own-take §4(e): Mirela''s abandon did not land her standing take (%)', v->'tally'; end if;
    raise exception using errcode = 'P0001', message = 'tally-own-take §4 ok';
  exception when raise_exception then
    if sqlerrm <> 'tally-own-take §4 ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $chk$;
