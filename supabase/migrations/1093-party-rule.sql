-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1093-party-rule.sql — ONE RULE A PARTY: THE LEADER'S LINE "IF ONE COMES HOME", AND THE REST ARE TOLD
--   (lane/a29-party-rules, systems-engineer, 2026-11-29; audit 2026-11-29 R-03 and R-27; CONFLICTS.md 2026-11-29 "ONE RULE A PARTY").
--
-- STATUS: supabase/migration-notes/1093-party-rule.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (after 1025-own-heroes-apart.sql,
--   whose helper it restates, 1051-company-start.sql, whose "If one falls" line writes the column it reads, and 1059-no-party-finder.sql).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- The party played four rules at once: each hero's own box "Leave if anyone leaves the hunt or dies", ticked by default beside a friend
--   (1025), decided that hero's fate alone. Played (audit 2026-11-29, the party persona, four accounts): one death or one Leave ended four
--   hunts, the box was unexplained, and a leader who unticked hers hunted alone for two hours with nothing saying the rest had gone home.
-- THE RULE (redesign 02 section 4 "one plan and one Start for the company", 12-targets 2.4 "one hero dies on Bold, so the rest finish the
--   hunt on Steady"; the stance's precedent, 1056: "the leader's stance is the party's"): a party has ONE rule, its leader's line, read
--   the same for every seat. Unsaid is off: when one hero's hunt ends (a Leave, a death, stamina, supplies), the rest hunt on. Said on
--   (the company's "All come home", or the leader's switch), every seat comes home with the first, paid to that moment.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- hr_party_leave_together_of(p_user, p_slot, p_party) -> boolean   RESTATED (1025's body): the open party's leader's
--   player_state.party_leave_together, unsaid false; no open party, false; true while a boss room is open in the instance (a called
--   room or a keyed hall is ONE fight: the engine sends every seat home with the first, combat-sim.js roomOf, so the cascade proof must
--   accept it whatever the line says). p_user and p_slot no longer move the answer (every seat
--   reads one value); the signature stays, so its three readers stand byte for byte: hr_hunt_instance_read (the engine's input,
--   combat-sim.js cascadeFrom), hr_hunt_settle_session (the cascade end's proof, read in the same settle, so the two agree) and
--   hr_hunt_party_view (the switch every seat shows).
-- hr_party_rule_nudge_trg (NEW, a trigger on player_state.party_leave_together): the leader's line is the party's rule, so the
--   other seats re-read when it moves (hr_party_nudge: another account's clients; the writer re-reads its own heroes).
-- hr_hunt_party_view, ONE ANCHORED SPLICE A SITE (the rest of the body byte for byte as the chain left it; §0 pins pre and post):
--   members[].ended   { why, at }: a seat with no hunt open while the party hunts on says how its own hunt ended (its latest
--                     session in this party's instance that ended since the earliest open one began), so the rest are told;
--                     null otherwise. The why is hunt_sessions.end_reason, a server word.
--   invited           the names of the heroes this party has asked, each invite inside its hour (hr_party_invite_ttl), oldest
--                     first; null with no party. A party of one with invites out is waiting, not alone (R-27).
-- hr_party_leave_together_set is NOT restated: it still writes the caller's own hero's line, which is the party's rule while that
--   hero leads (the client offers the switch to the leader alone). hr_company_line_set and hr_company_falls_of are untouched.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The helper is read inside the settle's locks, by the engine's input and by its proof alike; a leader's line that moves between the
--   read and the commit is refused end_not_proven and the next settle reads it again (the 2026-12-18 rule, unchanged). A second apply
--   restates the same helper and trigger and finds every splice at its post text: byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No verb, grant or write path. A cascade end still only STOPS value (its proof), never mints it. What moves: a leader's line now
--   sends the other seats home with the first. The leader could already end any seat's hunt (a kick leaves it at the live horizon,
--   hr_hunt_party_kick), and each seat sees the rule before it hunts. The two new view keys name only heroes of this party's own
--   seats and invites; nothing reaches a player outside it.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- The helper: two primary-key reads (the party, its leader's row) in place of one and an indexed probe. The view: a window aggregate
--   over the member rows it already reads, one indexed read (hunt_sessions_char_recent) a seat in town while the party hunts, one
--   indexed read of the party's invites (hunt_party_invites_one). No new statement on the settle path; no row, journal or ledger.
--
-- EDGE: none (the engine reads the same key, a boolean). CLIENT: src/shell/widgets/party-leave.js (the party's switch, on the board and
--   in the Party window), party-panel.js / party-roster.js (each seat's end, the invites), alerts.js (the rest are told once).
-- GUARDS: tests/hunt-sessions-settle.mjs PARTY-LEAVE and PARTY-LEAVE-DIED (BOTH PATHS: the tick's windows, the browser closed, and the
--   player's instants, viewed), tests/carry-on.mjs CO-APART (own heroes), tests/party-ui.mjs PR-8 / PR-15.
-- REVERSIBLE: re-apply 1025-own-heroes-apart.sql's helper and the pre-image of the view (§0 pins it); drop the trigger and its function.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (the replayed chain on set/v0.2.144), or its own.
do $mig$
declare v_r record; v_md5 text;
begin
  if (select is_nullable from information_schema.columns
       where table_schema = 'public' and table_name = 'player_state' and column_name = 'party_leave_together') is distinct from 'YES'
     or to_regprocedure('public.hr_party_nudge(uuid,integer)') is null or to_regprocedure('public.hr_party_invite_ttl()') is null
     or to_regclass('public.hr_boss_calls') is null or to_regclass('public.hr_boss_halls') is null then
    raise exception 'PRECONDITION: apply 1025-own-heroes-apart.sql, 2027-02-18-party-truth.sql and the boss rooms first'; end if;
  for v_r in select * from (values
    ('public.hr_party_leave_together_of(uuid,integer,uuid)', '0084a98762ba062217ec08aead583c56', 'b56685955f33d53c18f0148621faaf5e'),
    ('public.hr_hunt_party_view(uuid,integer)', '8a1c6092767da47b0399a6a2d7ad91a4', '9ab7083a79c95bc98b68d4b71d306e84')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE ONE RULE ──────────────────────────────────────────────────────────
-- In the plan-cache shape (tools/gen-plan-cache.mjs): a settle reads it once a member a read (tests/settle-budget.mjs SB-3).
create or replace function public.hr_party_leave_together_of(p_user uuid, p_slot int, p_party uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
-- PARTY-RULE (1093-party-rule.sql): the party's one rule, its leader's line (unsaid: the rest hunt on), the same for every seat.
-- A BOSS ROOM IS ONE FIGHT (combat-sim.js roomOf, a called room or a keyed hall): while one is open in the instance, all come home.
#variable_conflict use_column
begin
  return (select hr_q.v from (
  select coalesce((select ps.party_leave_together from public.hunt_parties p
                     join public.player_state ps on ps.user_id = p.leader_user and ps.slot = p.leader_slot
                    where p.id = p_party and p.closed_at is null), false)
      or exists (select 1 from public.hunt_sessions s
                  where s.instance_id = p_party and s.ended_at is null
                    and (exists (select 1 from public.hr_boss_calls c where c.hunt_id = s.hunt_id)
                         or exists (select 1 from public.hr_boss_halls b where b.hunt_id = s.hunt_id)))
  ) as hr_q(v) limit 1);
end
$fn$;
revoke execute on function public.hr_party_leave_together_of(uuid, int, uuid) from public, anon, authenticated, service_role;

-- ── §2 THE OTHER SEATS RE-READ WHEN THE LEADER'S LINE MOVES ─────────────────
create or replace function public.hr_party_rule_nudge_trg()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_pid uuid; r record;
begin
  -- PARTY-RULE (1093-party-rule.sql): a courtesy over a line already written; hr_party_nudge degrades any failure to "no nudge".
  v_pid := public.hr_hunt_party_of(new.user_id, new.slot);
  if v_pid is null or not exists (select 1 from public.hunt_parties p where p.id = v_pid and p.closed_at is null
                                     and p.leader_user = new.user_id and p.leader_slot = new.slot) then return null; end if;
  for r in select m.user_id, m.slot from public.hunt_party_members m
            where m.party_id = v_pid and (m.user_id, m.slot) is distinct from (new.user_id, new.slot) loop
    perform public.hr_party_nudge(r.user_id, r.slot);
  end loop;
  return null;
end $fn$;
revoke execute on function public.hr_party_rule_nudge_trg() from public, anon, authenticated, service_role;
drop trigger if exists hr_party_rule_nudge on public.player_state;
create trigger hr_party_rule_nudge after update of party_leave_together on public.player_state
  for each row when (old.party_leave_together is distinct from new.party_leave_together)
  execute function public.hr_party_rule_nudge_trg();

-- ── §3 THE VIEW: EACH SEAT'S OWN END, AND THE PARTY'S INVITES, ONE ANCHORED SPLICE A SITE ─────────
-- Each anchor and its replacement are dollar-quoted, so the text a body holds after the splice is written here verbatim.
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    ('public.hr_hunt_party_view(uuid,integer)',
     $a$           h.hunt_from, h.settled_to, m.joined_at
      from public.hunt_party_members m
$a$,
     $b$           h.hunt_from, h.settled_to, m.joined_at,
           -- PARTY-RULE (1093-party-rule.sql): when this party's hunt began, its earliest open session (null: nobody hunts)
           min(h.entered_at) over () as since
      from public.hunt_party_members m
$b$),
    ('public.hr_hunt_party_view(uuid,integer)',
     $a$           v_own.hunt_from, v_own.settled_to, null::timestamptz
     where v_pid is null
$a$,
     $b$           v_own.hunt_from, v_own.settled_to, null::timestamptz, null::timestamptz
     where v_pid is null
$b$),
    ('public.hr_hunt_party_view(uuid,integer)',
     $a$        'away', v_away,
$a$,
     $b$        -- PARTY-RULE (1093-party-rule.sql): a seat in town while its party hunts on says how its own hunt ended, so the rest are
        -- told (the leader's line may send nobody home): its latest session in this instance that ended since the hunt began.
        'ended', case when v_r.sid is null and v_r.since is not null then (
                   select jsonb_build_object('why', e.end_reason, 'at', e.ended_at) from public.hunt_sessions e
                    where e.user_id = v_r.user_id and e.slot = v_r.slot and e.instance_id = v_pid and e.ended_at >= v_r.since
                    order by e.ended_at desc limit 1) end,
        'away', v_away,
$b$),
    ('public.hr_hunt_party_view(uuid,integer)',
     $a$    -- PARTY-HOLD (2026-12-08-party-hold.sql): who holds the pack, a seat (null = take turns; solo: null).
$a$,
     $b$    -- PARTY-RULE (1093-party-rule.sql): the heroes this party has asked, each invite inside its hour, oldest first (R-27).
    'invited', case when v_pid is not null then (
                 select coalesce(jsonb_agg(public.hr_character_name(i.to_user, i.to_slot) order by i.created_at, i.id), '[]'::jsonb)
                   from public.hunt_party_invites i where i.party_id = v_pid and i.created_at > now() - public.hr_party_invite_ttl()) end,
    -- PARTY-HOLD (2026-12-08-party-hold.sql): who holds the pack, a seat (null = take turns; solo: null).
$b$),
    ('public.hr_hunt_party_view(uuid,integer)',
     $a$    -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): THIS hero's own "Leave if anyone leaves the hunt or dies".
$a$,
     $b$    -- PARTY-RULE (1093-party-rule.sql): the party's one rule, its leader's line, the same for every seat.
$b$)) t(fn, find, repl) loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement (its post pin, §0). Asked first, since two replacements keep their anchor
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'SPLICE: % holds its anchor % times, want 1', v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the helper is owner-only and its three readers read it; the trigger stands on the column
-- (b) one rule a party: unsaid every seat reads off; the leader's line on, every seat reads on, its own and another account's alike;
--     a member's line moves nothing; no party or a closed one, off
-- (c) the view: every seat shows the same rule; `invited` names a live invite and not an expired one; `ended` is null while nobody hunts
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-0000a9a71001';
  v_b constant uuid := '000000c0-0000-4000-a000-0000a9a71002';
  k   constant text := '000000c0-0000-4000-a000-0000a9a7e';
  v jsonb; v_party uuid; v_fn text; v_m jsonb;
begin
  foreach v_fn in array array['public.hr_hunt_instance_read(uuid,integer)', 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)',
                              'public.hr_hunt_party_view(uuid,integer)'] loop
    if strpos(pg_get_functiondef(v_fn::regprocedure), 'hr_party_leave_together_of(') = 0 then
      raise exception 'party-rule §4(a): % does not read the rule through the helper', v_fn; end if;
  end loop;
  if has_function_privilege('authenticated', 'public.hr_party_leave_together_of(uuid,integer,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_party_leave_together_of(uuid,integer,uuid)', 'execute') then
    raise exception 'party-rule §4(a): the helper is reachable by a client role'; end if;
  if not exists (select 1 from pg_trigger where tgname = 'hr_party_rule_nudge' and tgrelid = 'public.player_state'::regclass and not tgisinternal) then
    raise exception 'party-rule §4(a): the nudge trigger is missing'; end if;
  begin
    foreach v_fn in array array[v_a::text, v_b::text] loop
      insert into auth.users (id) values (v_fn::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_fn::uuid, 'Probe Rule') on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_fn::uuid, 'party-rule §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_fn, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-rule §4: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values (v_a, 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-rule §4: the second hero refused: %', v; end if;
    -- (b) no party: off
    if public.hr_party_leave_together_of(v_a, 0, null) then raise exception 'party-rule §4(b): a hero in no party reads on'; end if;
    -- an own party of two (slot 0 leads), then another account's hero in seat 3
    v := public.hr_hunt_party_invite_own(0, 1, (k || '001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-rule §4(b): the own invite answered %', v; end if;
    v_party := public.hr_hunt_party_of(v_a, 0);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_party, v_b, 0, 3);
    if public.hr_party_leave_together_of(v_a, 0, v_party) or public.hr_party_leave_together_of(v_a, 1, v_party)
       or public.hr_party_leave_together_of(v_b, 0, v_party) then
      raise exception 'party-rule §4(b): an unsaid leader''s party reads on'; end if;
    -- a member's line, said, moves nothing
    update public.player_state set party_leave_together = true where user_id = v_a and slot = 1;
    update public.player_state set party_leave_together = true where user_id = v_b;
    if public.hr_party_leave_together_of(v_a, 0, v_party) or public.hr_party_leave_together_of(v_b, 0, v_party) then
      raise exception 'party-rule §4(b): a member''s line sent the party home'; end if;
    -- the leader's line, through its own verb: every seat reads it
    update public.player_state set party_leave_together = null where user_id = v_a and slot = 1;
    update public.player_state set party_leave_together = null where user_id = v_b;
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_party_leave_together_set(0, true, (k || '002')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or not public.hr_party_leave_together_of(v_a, 0, v_party)
       or not public.hr_party_leave_together_of(v_a, 1, v_party) or not public.hr_party_leave_together_of(v_b, 0, v_party) then
      raise exception 'party-rule §4(b): the leader''s line is not every seat''s (%)', v; end if;
    -- (c) every seat's view shows the one rule
    if (public.hr_hunt_party_view(v_a, 1)->>'leave_together') is distinct from 'true'
       or (public.hr_hunt_party_view(v_b, 0)->>'leave_together') is distinct from 'true' then
      raise exception 'party-rule §4(c): a seat''s view reads % / %', public.hr_hunt_party_view(v_a, 1)->'leave_together',
        public.hr_hunt_party_view(v_b, 0)->'leave_together'; end if;
    -- (c) nobody hunts: every seat's `ended` is null, and the key is there
    for v_m in select e from jsonb_array_elements(public.hr_hunt_party_view(v_a, 0)->'members') e loop
      if not (v_m ? 'ended') or jsonb_typeof(v_m->'ended') <> 'null' then raise exception 'party-rule §4(c): a seat in town reads ended %', v_m->'ended'; end if;
    end loop;
    -- (c) invited: a live invite is named, an expired one is not
    delete from public.hunt_party_members where party_id = v_party and user_id = v_b;
    insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot, created_at)
      values (v_party, v_a, 0, v_b, 0, now());
    v := public.hr_hunt_party_view(v_a, 0)->'invited';
    if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) <> 1 or v->>0 is distinct from public.hr_character_name(v_b, 0) then
      raise exception 'party-rule §4(c): a live invite reads %', v; end if;
    update public.hunt_party_invites set created_at = now() - public.hr_party_invite_ttl() - interval '1 second' where party_id = v_party;
    if (public.hr_hunt_party_view(v_a, 0)->'invited') is distinct from '[]'::jsonb then
      raise exception 'party-rule §4(c): an expired invite reads %', public.hr_hunt_party_view(v_a, 0)->'invited'; end if;
    -- (b) a closed party: off
    update public.hunt_parties set closed_at = now() where id = v_party;
    if public.hr_party_leave_together_of(v_a, 1, v_party) then raise exception 'party-rule §4(b): a closed party reads on'; end if;
    raise exception using errcode = 'HRA11', message = 'party-rule §4 complete - rolling back';
  exception when sqlstate 'HRA11' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (v_a, v_b)) or exists (select 1 from auth.users where id in (v_a, v_b)) then
    raise exception 'party-rule §4: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'party-rule §4 OK: one rule a party, the leader''s line, every seat reads it; a seat''s own end and the invites are in the view';
end $chk$;
