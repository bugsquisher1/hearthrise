-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1130-lever-sweep.sql — EVERY LEVER A SETTLE READS COUNTS FROM THE SEED HORIZON OR WAITS FOR TOWN
--   (lane/sec-fix-c, backend-architect, 2026-12-04; pre-EA Security review part C, findings C-2 and C-4:
--   .claude/coordination/security-review-2026-12-04/part-c.md).
--
-- STATUS: supabase/migration-notes/1130-lever-sweep.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1129-carry-horizon.sql and every file on its base, after
--   1111-party-home-together.sql (hr_party_leave_together_of's last body), 1093-party-rule.sql (hr_hunt_party_view's), 1071-tp-im-server.sql
--   (hr_temper_rank's), 1069/1073 (the talent verbs') and 1063-flame-temper.sql (hr_flame_stoke_set's): §0 refuses any other image. Applied
--   as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-58.
--
-- ── THE CLASS (C-2) ──────────────────────────────────────────────────────────
-- A settle plays its window from the window's START, with the inputs it reads as they stand when it runs. The browser holds the next 32 s
-- of combat seeds, so any input a player can change after seeing a death coming, and that the settle reads back to the window start, dodges
-- it (CLAUDE.md §6). The rule (1005-lever-horizon.sql): every client-writable input a settle reads either REFUSES while a hunt is open or
-- COUNTS FROM hr_hunt_lever_at / the seed horizon. The review found three more after the carry (1129):
--   LIVE   hr_party_leave_together_set (and, through the same column, hr_company_line_set's "If one comes home" line): the leader's
--          "All come home" is read by every settle (hr_hunt_instance_read `leave_together`, the engine's cascade; hr_hunt_settle_session's
--          party_member_died / party_member_left proof). Pressed after member A's death was shown, it sent member B home at A's death
--          instead of B's own foreseen one (played: tests/hunt-sessions-settle.mjs LEAVE-TOGETHER-HORIZON). NOW HELD, as the hold seat is (1053-lever-gates.sql):
--          the pick is the leader's at once (the party view shows it); the settle plays it from the latest seed horizon of the party's open
--          sessions (player_state.party_leave_together_from), the value before it until then (party_leave_together_was).
--   DARK   hr_temper_rank and hr_temper_seat (read each settle through hr_perks_of); hr_talent_spend, _spend_plan, _spend_suggested,
--          _auto_set and hr_talent_reset (the build the engine reads at every boundary; the standing rule the commit runs): each only took
--          the hero lock and, for the talents, settle_first. NOW REFUSED `hunt_open` while the hero hunts (hr_hunt_open_refusal), as
--          hr_imbue_apply and hr_piece_wear refuse: gear and its upgrades change in town.
--   DARK   hr_flame_stoke_set (company_flame.stoke, read by hr_flame_settle in every commit of the account's hunts): NOW REFUSED `hunt_open`
--          while any hero of the account hunts. And C-4: its key is now replayed (before and under the account's flame lock) and recorded,
--          so a late retry answers the first press instead of overwriting a newer rule.
-- What this file does NOT hold, by design, and why (each is a row of tests/lever-horizon-sweep.mjs ACCEPTED and of 13-security-list.md
-- S-58): the account purse and the bag (every economy verb of every hero of the account moves them; their effect on a fight is the store
-- and the bag's room, whose ends are gold_out and bag_full), the loot filter and item locks (which drops a window keeps or sells), a saved
-- talent plan (no point moves until a spend). The Security reviewer rules on each.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- NEW COLUMNS player_state.party_leave_together_was boolean, party_leave_together_from timestamptz: the line the settle plays for a window
--             starting before _from (the leader's pick played until the party's seed horizon at the press). Written only by
--             hr_party_leave_together_put.
-- NEW (internal, no grant)  hr_party_leave_together_put(p_user uuid, p_slot int, p_on boolean) -> void: THE ONE WRITER of the line. The
--             hero leads no party hunting: at once (the hold cleared). It leads one: the pick at once, played from the greatest of the
--             party's open sessions' seed horizons (and never before an earlier pending one).
-- NEW (internal, no grant)  hr_party_leave_together_pick(p_user uuid, p_slot int, p_party uuid) -> boolean: the leader's pick (the party
--             view's switch; the previous hr_party_leave_together_of).
-- RESTATED    hr_party_leave_together_of(p_user, p_slot, p_party) -> boolean: the line THE SETTLE plays, for the window starting at the
--             party instance's settled_to (its two callers read it inside a settle, before the instance clock moves).
-- RESTATED    hr_party_leave_together_set (through the put), hr_company_line_set (through the put), hr_flame_stoke_set (C-4, hunt_open).
-- NEW (internal, no grant)  hr_hunt_open_refusal(p_verb text, p_user uuid, p_slot int) -> jsonb: the hunt_open refusal (journalled by
--             hr_note_rejection) when the hero has an open session, else null.
-- SPLICED     hr_hunt_party_view (the switch reads the pick); hr_item_lock, hr_item_lock_many, hr_loot_plan_copy, hr_loot_rule_set
--             (E-2: player_item_rules, read by the member read's sell-to-cover set and the commit's pickup filter) and hr_companion_equip
--             (the companion's perk, hr_perks_of; found by tests/lever-horizon-sweep.mjs) answer hunt_open while the hero hunts; and the
--             seven dark verbs (hr_hunt_open_refusal right after the lock and the
--             key's replay under it: a key decided before the hunt opened still answers its decision).
-- ERRORS: hunt_open (new on the seven dark verbs and hr_flame_stoke_set; an existing code: src/data/refusal-words.js). No new code.
--
-- ── WHAT CROSSES TO ANOTHER PLAYER (CLAUDE.md §1) ─────────────────────────────
-- The leader's line ends other players' hunts (it can only stop value: 2026-12-18-party-leave-together.sql). It now moves their hunts only
-- from the horizon, so no leader can time it against a death the seeds showed. Nothing else crosses.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The put takes the hero's player_state row FOR UPDATE and reads the party's sessions' horizons under it; the settle reads the line inside
-- its own transaction under the instance lock, before the instance clock moves, so a press racing a settle is either wholly before it
-- (played from the horizon, past that window's start) or wholly after it. Every verb keeps its key (hr_intent_replay, player_intents); the
-- refusals journal through hr_note_rejection and consume no key. A second apply finds every post image (§0) and every splice in place.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Closes C-2's live half (the leave-together dodge) and its dark half before any of those switches lights; C-4 (a stale stoke retry). No new
-- verb, grant or client value. Two internal helpers, no client grant (hygiene STRICT below).
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- Two nullable columns on player_state, written only by a press of the line while the party hunts. hr_party_leave_together_of reads one
-- more primary-key row (the instance's settled_to) per member a settle read and per cascade-end proof; no statement or row write a settle.
-- The refusals add one indexed read of the hero's open session to seven dark verbs and the stoke rule.
--
-- EDGE: none (the engine reads the same keys). REVERSIBLE: restate the five bodies from their pre images (§0 pins them) and splice the
-- view and the seven verbs back; drop the two columns, the put, the pick and hr_hunt_open_refusal.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_r record; v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'player_state' and column_name = 'party_leave_together')
     or to_regprocedure('public.hr_hunt_seed_horizon(uuid)') is null or to_regclass('public.company_flame') is null then
    raise exception 'PRECONDITION: apply 2026-12-18-party-leave-together.sql, 1052-settle-flush.sql and 1063-flame-temper.sql first'; end if;
  for v_r in select * from (values
    ('public.hr_party_leave_together_of(uuid,integer,uuid)', '4686e37b0d70fc4da3d28eed6ae2525f', '0076fdf269e8c4b2b8af4bf3b47bf6ab'),
    ('public.hr_party_leave_together_set(integer,boolean,uuid)', '087c8a73f85a8dd6b9d0740018dc79e8', 'fb80c49977620d3bdf90522a1fcd4abd'),
    ('public.hr_company_line_set(text,text,uuid)', 'f3c6571cb8e0575103fafba0eceb0759', 'b0500a29ca97f608e27c14f73eda3b1a'),
    ('public.hr_flame_stoke_set(jsonb,integer,uuid)', '3f08c19a850a38546336da28ad2b8169', '0cffe88db70a62cff4ab98bc0fbcc546'),
    ('public.hr_hunt_party_view(uuid,integer)', '751f7874baf1187f56d987705d7ffbb8', 'c5a68bea662df4d9779f8755ad0baee0'),
    ('public.hr_temper_rank(integer,text,bigint,uuid)', '17a889d1558f5a00b9980fc9ef911f8b', 'f703cd9ee4d5d8541638c65f575cb2b4'),
    ('public.hr_temper_seat(integer,text,bigint,uuid)', '0dff3fa2aa63b01589a38c5a3365beb1', 'd4739e90048331bd55ba0b58eab46343'),
    ('public.hr_talent_spend(integer,text,text,uuid)', 'a018456a18d8d5a27df62b67b065881f', '4e0505546c9cf13707c3cda189d3de2a'),
    ('public.hr_talent_spend_plan(integer,text,uuid)', 'f5fcbd05864d93d3c31c3587437955da', '9365f961ddaa4f3961abdd04446b3587'),
    ('public.hr_talent_spend_suggested(integer,text,uuid)', '0764c3c89d0d94f8280c64115ff196d0', 'a88cc224eef5990408718badfaae5ac9'),
    ('public.hr_talent_auto_set(integer,text,uuid)', '91ffaa9f8f10984fbf1581274c3d986d', '1d836c12502a80118cde544eb55b9071'),
    ('public.hr_talent_reset(integer,bigint,uuid)', '15fee31dcb10f33d3697d43f660d22ad', 'd5c3f78f9b9792b607c5dbf57b5a48e3')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
  -- THE FIVE INSERTIONS (§4 splices 9 to 13: the item rules and the companion) are pinned by their ANCHOR, the line they follow, held exactly
  -- once (the splice loop raises otherwise), not by md5: each is one refusal inserted after the hero lock, whatever else the body says, and
  -- the guards that plant defects in these verbs' own files (tests/loot-dispatch.mjs --mutate) replay the whole chain through this file.
  -- Their images as written: hr_item_lock 1049a76d -> 895ad7b1, hr_item_lock_many d580c795 -> 0dc94153, hr_loot_plan_copy 923aeab2 -> c2978954, hr_loot_rule_set cfa8fc9b -> 1c52e116, hr_companion_equip 2ae09a17 -> 55731a95.
  foreach v_md5 in array array['public.hr_item_lock(integer,text,boolean,uuid)', 'public.hr_item_lock_many(integer,jsonb,boolean,uuid)', 'public.hr_loot_plan_copy(integer,integer,uuid)', 'public.hr_loot_rule_set(integer,text,text,uuid)', 'public.hr_companion_equip(integer,text,boolean)'] loop
    if to_regprocedure(v_md5) is null then raise exception 'PIN: % is missing', v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE LINE, HELD ────────────────────────────────────────────────────────
alter table public.player_state add column if not exists party_leave_together_was boolean;
alter table public.player_state add column if not exists party_leave_together_from timestamptz;
comment on column public.player_state.party_leave_together_was is '1130-lever-sweep.sql: the "If one comes home" line a settle of this hero''s party plays for a window starting before party_leave_together_from (the line before the leader''s last press while the party hunted). Written only by hr_party_leave_together_put.';
comment on column public.player_state.party_leave_together_from is '1130-lever-sweep.sql: the seed horizon of the party''s hunt at the leader''s last press of the line while it hunted; null when nothing is held. Written only by hr_party_leave_together_put.';

-- THE PICK (the party view's switch): the leader's line as pressed. The body hr_party_leave_together_of had (1111-party-home-together.sql).
create or replace function public.hr_party_leave_together_pick(p_user uuid, p_slot int, p_party uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
-- LEVER-SWEEP (1130-lever-sweep.sql): the leader's PICK of the party's one rule (unsaid: the rest hunt on), what the party view's switch shows.
-- A BOSS ROOM IS ONE FIGHT (combat-sim.js roomOf, a called room or a keyed hall): while one is open in the instance, all come home.
#variable_conflict use_column
begin
  return (select hr_q.v from (
  select coalesce((select ps.party_leave_together from public.hunt_parties p
                     join public.player_state ps on ps.user_id = p.leader_user and ps.slot = p.leader_slot
                    where p.id = p_party and p.closed_at is null),
                  exists (select 1 from public.hunt_parties p2 where p2.id = p_party and p2.closed_at is null))
      or exists (select 1 from public.hunt_sessions s
                  where s.instance_id = p_party and s.ended_at is null
                    and (exists (select 1 from public.hr_boss_calls c where c.hunt_id = s.hunt_id)
                         or exists (select 1 from public.hr_boss_halls b where b.hunt_id = s.hunt_id)))
  ) as hr_q(v) limit 1);
end
$fn$;

-- THE LINE A SETTLE PLAYS: the pick, or, for a window starting before the horizon of the leader's last press while the party hunted, the
-- line before it. The window starts at the party instance's settled_to: both callers read this inside a settle (hr_hunt_instance_read for the
-- engine's cascade, hr_hunt_settle_session's party_member_died / party_member_left proof), before hr_hunt_apply_instance moves the clock.
create or replace function public.hr_party_leave_together_of(p_user uuid, p_slot int, p_party uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
-- PARTY-RULE (1093-party-rule.sql): the party's one rule, its leader's line (unsaid: the rest hunt on), the same for every seat.
-- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): AS A SETTLE PLAYS IT, from the seed horizon of the leader's press.
-- A BOSS ROOM IS ONE FIGHT (combat-sim.js roomOf, a called room or a keyed hall): while one is open in the instance, all come home.
#variable_conflict use_column
begin
  return (select hr_q.v from (
  select coalesce((select case when ps.party_leave_together_from is not null
                                    and coalesce((select i.settled_to from public.hunt_instances i where i.id = p_party), '-infinity'::timestamptz)
                                        < ps.party_leave_together_from
                               then ps.party_leave_together_was else ps.party_leave_together end
                     from public.hunt_parties p
                     join public.player_state ps on ps.user_id = p.leader_user and ps.slot = p.leader_slot
                    where p.id = p_party and p.closed_at is null),
                  exists (select 1 from public.hunt_parties p2 where p2.id = p_party and p2.closed_at is null))
      or exists (select 1 from public.hunt_sessions s
                  where s.instance_id = p_party and s.ended_at is null
                    and (exists (select 1 from public.hr_boss_calls c where c.hunt_id = s.hunt_id)
                         or exists (select 1 from public.hr_boss_halls b where b.hunt_id = s.hunt_id)))
  ) as hr_q(v) limit 1);
end
$fn$;

-- THE ONE WRITER of a hero's line.
create or replace function public.hr_party_leave_together_put(p_user uuid, p_slot int, p_on boolean)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): THE ONE WRITER of player_state.party_leave_together. A hero that leads no
-- party with a hunt open: at once, the hold cleared. One that does: the pick at once (the party view shows it), and the settle plays the line
-- it played at the instance's saved clock until the latest seed horizon of the party's open sessions (hr_hunt_seed_horizon: past every
-- swing an answer can have shown), never before an earlier press's. As hr_party_hold_put holds the hold seat (1053-lever-gates.sql).
declare v_ps public.player_state%rowtype; v_pid uuid; v_until timestamptz; v_at timestamptz;
begin
  if p_on is null then return; end if;
  select * into v_ps from public.player_state where user_id = p_user and slot = p_slot for update;
  if not found or v_ps.party_leave_together is not distinct from p_on then return; end if;
  select p.id into v_pid from public.hunt_parties p where p.leader_user = p_user and p.leader_slot = p_slot and p.closed_at is null limit 1;
  if v_pid is not null then
    select max(public.hr_hunt_seed_horizon(s.id)) into v_until from public.hunt_sessions s where s.instance_id = v_pid and s.ended_at is null;
  end if;
  if v_until is null then
    update public.player_state set party_leave_together = p_on, party_leave_together_was = null, party_leave_together_from = null
     where user_id = p_user and slot = p_slot;
    return;
  end if;
  select i.settled_to into v_at from public.hunt_instances i where i.id = v_pid;
  update public.player_state
     set party_leave_together_was = case when party_leave_together_from is not null and coalesce(v_at, now()) < party_leave_together_from
                                         then party_leave_together_was else party_leave_together end,
         party_leave_together = p_on,
         party_leave_together_from = greatest(v_until, coalesce(party_leave_together_from, v_until))
   where user_id = p_user and slot = p_slot;
end $fn$;
comment on function public.hr_party_leave_together_put(uuid, integer, boolean) is '1130-lever-sweep.sql: the one writer of a hero''s "If one comes home" line; held to the party''s seed horizon while the party it leads hunts. Internal (hr_party_leave_together_set, hr_company_line_set).';

create or replace function public.hr_party_leave_together_set(p_slot int, p_on boolean, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'party_leave_together';
  v_uid uuid := auth.uid(); v_r jsonb;
begin
  -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): the caller's OWN hero's box; no argument names anyone else.
  -- LEVER-SWEEP (1130-lever-sweep.sql): written through hr_party_leave_together_put, so a party hunting plays it from its seed horizon.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_on is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_value')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_party_leave_together_put(v_uid, p_slot, p_on);
  v_r := jsonb_build_object('ok', true, 'leave_together', p_on, 'party', public.hr_hunt_party_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

create or replace function public.hr_company_line_set(p_line text, p_value text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'company_line_set'; v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_slot int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not ((p_line = 'wear_upgrades' and p_value in ('on', 'off')) or (p_line = 'if_one_falls' and p_value in ('hunt_on', 'all_home'))) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_line')); end if;
  v_verb := c_verb || ':' || p_line || ':' || p_value;
  v_r := public.hr_intent_replay(v_uid, null, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_line = 'wear_upgrades' then
    insert into public.company_plans as c (user_id, wear_upgrades, updated_at) values (v_uid, p_value = 'on', now())
      on conflict (user_id) do update set wear_upgrades = excluded.wear_upgrades, updated_at = now();
  else
    -- Every hero of the account, in slot order (the lock order of every hero verb); each envelope's version moves with its box.
    -- LEVER-SWEEP (1130-lever-sweep.sql): each box through hr_party_leave_together_put (a party hunting plays it from its seed horizon).
    for v_slot in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
      perform public.hr_hunt_lock(v_uid, v_slot);
      if (select ps.party_leave_together from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) is distinct from (p_value = 'all_home') then
        perform public.hr_party_leave_together_put(v_uid, v_slot, p_value = 'all_home');
        update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
      end if;
    end loop;
  end if;
  v_r := jsonb_build_object('ok', true, 'line', p_line, 'value', p_value);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, 0, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every hero of the account, by slot, as the line left them; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', (select jsonb_object_agg(ps.slot::text, public.hr_state_of(v_uid, ps.slot))
                                                   from public.player_state ps where ps.user_id = v_uid));
end $fn$;

-- ── §2 THE REFUSAL (the dark verbs) ──────────────────────────────────────────
create or replace function public.hr_hunt_open_refusal(p_verb text, p_user uuid, p_slot int)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): a verb whose write a settle reads (a hero's build, its gear's upgrades) is
-- made in town: with the hero's hunt open it answers hunt_open (journalled), as hr_imbue_apply and hr_piece_wear do; else null.
declare v_s uuid; v_h text;
begin
  select s.id, s.hunt_id into v_s, v_h from public.hunt_sessions s where s.user_id = p_user and s.slot = p_slot and s.ended_at is null;
  if v_s is null then return null; end if;
  return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s, 'hunt', v_h));
end $fn$;
comment on function public.hr_hunt_open_refusal(text, uuid, integer) is '1130-lever-sweep.sql: the hunt_open refusal of a verb whose write a settle reads, or null in town. Internal.';

-- ── §3 THE STOKE RULE (C-4 and the hunt rule) ────────────────────────────────
create or replace function public.hr_flame_stoke_set(p_rule jsonb, p_slot integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'flame_stoke'; v_uid uuid := auth.uid(); v_rule jsonb; v_r jsonb; v_s uuid;
begin
  -- INNER-FLAME (1063-flame-temper.sql): the company's stoke rule, clamped to the catalogue.
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-4): ONE KEY, ONE RULE: the key replays its stored answer, before the gate and
  -- again under the account's flame lock (a second press that waited on it), and is recorded; a late retry never overwrites a newer rule.
  -- C-2: every commit of the account's hunts reads the rule (hr_flame_settle), so it changes while none of the account's heroes hunts.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('inner_flame') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_rule := public.hr_flame_stoke_clamp(p_rule);
  if v_rule is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_rule')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  insert into public.company_flame (user_id) values (v_uid) on conflict (user_id) do nothing;
  perform 1 from public.company_flame where user_id = v_uid for update;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select s.id into v_s from public.hunt_sessions s where s.user_id = v_uid and s.ended_at is null order by s.slot limit 1;
  if v_s is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s)); end if;
  update public.company_flame set stoke = v_rule, updated_at = now() where user_id = v_uid;
  v_r := jsonb_build_object('ok', true, 'stoke', v_rule);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- the answer carries the hero as the rule left it (rule 11); the stored receipt a retry answers carries none
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §4 THE GRANTS AND THE SPLICES ────────────────────────────────────────────
do $mig$
declare v_role text; v_fn text;
begin
  foreach v_fn in array array['public.hr_party_leave_together_pick(uuid,integer,uuid)', 'public.hr_party_leave_together_of(uuid,integer,uuid)',
                              'public.hr_party_leave_together_put(uuid,integer,boolean)', 'public.hr_hunt_open_refusal(text,uuid,integer)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', v_fn);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function %s from %I', v_fn, v_role); end if;
    end loop;
  end loop;
  foreach v_fn in array array['public.hr_party_leave_together_set(integer,boolean,uuid)', 'public.hr_company_line_set(text,text,uuid)',
                              'public.hr_flame_stoke_set(jsonb,integer,uuid)'] loop
    execute format('revoke execute on function %s from public, anon, service_role', v_fn);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function %s from %I', v_fn, v_role); end if;
    end loop;
    execute format('grant execute on function %s to authenticated', v_fn);
  end loop;
end $mig$;

-- Each anchor and its replacement are dollar-quoted, so the text a body holds after the splice is written here verbatim. A second apply
-- finds every replacement already in place and the anchor gone (its post pin, §0), and moves nothing.
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (1) the party view's switch shows the leader's pick, not the line a settle plays
    (1, 'public.hr_hunt_party_view(uuid,integer)',
     $a$    'leave_together', public.hr_party_leave_together_of(p_user, p_slot, v_pid));$a$,
     $b$    -- LEVER-SWEEP (1130-lever-sweep.sql): the leader's pick, at once (a hunting party plays it from its seed horizon)
    'leave_together', public.hr_party_leave_together_pick(p_user, p_slot, v_pid));$b$),
    -- (2) to (8): the dark verbs refuse an open hunt, right after the lock and the key's replay under it
    (2, 'public.hr_temper_rank(integer,text,bigint,uuid)',
     $a$  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
$a$,
     $b$  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): every settle reads a rank (hr_perks_of): ranked in town only.
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
$b$),
    (3, 'public.hr_temper_seat(integer,text,bigint,uuid)',
     $a$  if v_r is not null then return public.hr_note_rejection('temper_seat', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
$a$,
     $b$  if v_r is not null then return public.hr_note_rejection('temper_seat', p_slot, v_r); end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): every settle reads a seat (hr_perks_of): seated in town only.
  v_r := public.hr_hunt_open_refusal('temper_seat', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
$b$),
    (4, 'public.hr_talent_spend(integer,text,text,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): the engine reads the build at every boundary: spent in town only.
  v_r := public.hr_hunt_open_refusal('talent_spend', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    (5, 'public.hr_talent_spend_plan(integer,text,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): the engine reads the build at every boundary: spent in town only.
  v_r := public.hr_hunt_open_refusal('talent_plan', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    (6, 'public.hr_talent_spend_suggested(integer,text,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): the engine reads the build at every boundary: spent in town only.
  v_r := public.hr_hunt_open_refusal('talent_suggested', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    (7, 'public.hr_talent_auto_set(integer,text,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): turning the rule on spends now, and the commit's standing rule reads it:
  -- set in town only.
  v_r := public.hr_hunt_open_refusal('talent_auto', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    (8, 'public.hr_talent_reset(integer,bigint,uuid)',
     $a$  if v_r is not null then return public.hr_note_rejection('talent_reset', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
$a$,
     $b$  if v_r is not null then return public.hr_note_rejection('talent_reset', p_slot, v_r); end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): the engine reads the build at every boundary: reset in town only.
  v_r := public.hr_hunt_open_refusal('talent_reset', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
$b$),
    -- (9) to (12): the item rules (player_item_rules: a lock is read by the member read's sell-to-cover set and its commit check, a loot
    -- rule by the commit's pickup filter): set in town only (E-2)
    (9, 'public.hr_item_lock(integer,text,boolean,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2, E-2): the settle reads a lock (sell-to-cover): locked in town only.
  v_r := public.hr_hunt_open_refusal('item_lock', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    (10, 'public.hr_item_lock_many(integer,jsonb,boolean,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2, E-2): the settle reads a lock (sell-to-cover): locked in town only.
  v_r := public.hr_hunt_open_refusal('item_lock_many', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    (11, 'public.hr_loot_plan_copy(integer,integer,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2, E-2): the commit reads the loot plan (the pickup filter): copied in town only.
  v_r := public.hr_hunt_open_refusal('loot_plan_copy', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    (12, 'public.hr_loot_rule_set(integer,text,text,uuid)',
     $a$  perform public.hr_hunt_lock(v_uid, p_slot);
$a$,
     $b$  perform public.hr_hunt_lock(v_uid, p_slot);
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2, E-2): the commit reads the loot rule (the pickup filter): set in town only.
  v_r := public.hr_hunt_open_refusal('loot_rule_set', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
$b$),
    -- (13) the companion (found by tests/lever-horizon-sweep.mjs, not by the review): every settle reads its perk (hr_perks_of)
    (13, 'public.hr_companion_equip(integer,text,boolean)',
     $a$  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
$a$,
     $b$  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; the C-2 class, found by tests/lever-horizon-sweep.mjs): every settle reads the companion's perk
  -- (hr_perks_of), so it is changed in town only.
  if exists (select 1 from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot and s.ended_at is null) then
    return public.hr_hunt_open_refusal('companion_equip', v_uid, p_slot); end if;
$b$)) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement (first: several replacements keep their anchor inside them)
    if strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'LEVER-SWEEP splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
do $chk$
declare
  c_a  constant uuid := '000000c1-0000-4000-a000-000011300001';
  k    constant text := '000000c1-0000-4000-b000-0000';
  v    jsonb; v_fn text; v_md5 text; v_hunt text; v_pid uuid; v_sid uuid; v_until timestamptz; v_bad text := '';
begin
  -- (a) the grants: the three verbs are the signed-in client's alone; the four helpers are no client's; hygiene STRICT is green
  foreach v_fn in array array['public.hr_party_leave_together_pick(uuid,integer,uuid)', 'public.hr_party_leave_together_of(uuid,integer,uuid)',
                              'public.hr_party_leave_together_put(uuid,integer,boolean)', 'public.hr_hunt_open_refusal(text,uuid,integer)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute')
       or has_function_privilege('service_role', v_fn, 'execute') then
      raise exception 'VERIFY(a): a client role executes %', v_fn; end if;
  end loop;
  foreach v_fn in array array['public.hr_party_leave_together_set(integer,boolean,uuid)', 'public.hr_company_line_set(text,text,uuid)',
                              'public.hr_flame_stoke_set(jsonb,integer,uuid)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or not has_function_privilege('authenticated', v_fn, 'execute') then
      raise exception 'VERIFY(a): % is not the signed-in client''s alone', v_fn; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  -- (b) every body is its post pin
  for v_fn, v_md5 in select * from (values
    ('public.hr_party_leave_together_of(uuid,integer,uuid)', '0076fdf269e8c4b2b8af4bf3b47bf6ab'),
    ('public.hr_party_leave_together_set(integer,boolean,uuid)', 'fb80c49977620d3bdf90522a1fcd4abd'),
    ('public.hr_company_line_set(text,text,uuid)', 'b0500a29ca97f608e27c14f73eda3b1a'),
    ('public.hr_flame_stoke_set(jsonb,integer,uuid)', '0cffe88db70a62cff4ab98bc0fbcc546'),
    ('public.hr_hunt_party_view(uuid,integer)', 'c5a68bea662df4d9779f8755ad0baee0'),
    ('public.hr_temper_rank(integer,text,bigint,uuid)', 'f703cd9ee4d5d8541638c65f575cb2b4'),
    ('public.hr_temper_seat(integer,text,bigint,uuid)', 'd4739e90048331bd55ba0b58eab46343'),
    ('public.hr_talent_spend(integer,text,text,uuid)', '4e0505546c9cf13707c3cda189d3de2a'),
    ('public.hr_talent_spend_plan(integer,text,uuid)', '9365f961ddaa4f3961abdd04446b3587'),
    ('public.hr_talent_spend_suggested(integer,text,uuid)', 'a88cc224eef5990408718badfaae5ac9'),
    ('public.hr_talent_auto_set(integer,text,uuid)', '1d836c12502a80118cde544eb55b9071'),
    ('public.hr_talent_reset(integer,bigint,uuid)', 'd5c3f78f9b9792b607c5dbf57b5a48e3')) t(f, m) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure) is distinct from v_md5 then
      v_bad := v_bad || format(' %s (pin %s, md5 %s);', v_fn, v_md5, (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure)); end if;
  end loop;
  if v_bad <> '' then raise exception 'VERIFY(b): bodies off their post pins:%', v_bad; end if;
  for v_fn, v_md5 in select * from (values ('public.hr_item_lock(integer,text,boolean,uuid)', 'item_lock'), ('public.hr_item_lock_many(integer,jsonb,boolean,uuid)', 'item_lock_many'), ('public.hr_loot_plan_copy(integer,integer,uuid)', 'loot_plan_copy'), ('public.hr_loot_rule_set(integer,text,text,uuid)', 'loot_rule_set'), ('public.hr_companion_equip(integer,text,boolean)', 'companion_equip')) t(f, verb) loop
    if (select (length(prosrc) - length(replace(prosrc, format('public.hr_hunt_open_refusal(%L, v_uid, p_slot)', v_md5), '')))
               / length(format('public.hr_hunt_open_refusal(%L, v_uid, p_slot)', v_md5))
          from pg_proc where oid = v_fn::regprocedure) <> 1 then
      raise exception 'VERIFY(b): % does not refuse an open hunt exactly once', v_fn; end if;
  end loop;
  -- (c) THE PROBE: a hero leading a party of one, hunting; its line pressed mid-hunt is the pick at once and played only from the horizon
  update public.hr_hunt_config set enabled = true where id;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1130 §5 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'VERIFY(c)-harness: hr_create_character refused: %', v; end if;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '00001130')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c)-harness: enter refused: %', v; end if;
  v_sid := (v->'session'->>'id')::uuid;
  select instance_id into v_pid from public.hunt_sessions where id = v_sid;
  insert into public.hunt_parties (id, leader_user, leader_slot, hunt_id, max_size) values (v_pid, c_a, 0, v_hunt, 4);
  update public.player_state set party_leave_together = true where user_id = c_a and slot = 0;
  v_until := public.hr_hunt_seed_horizon(v_sid);
  perform public.hr_party_leave_together_put(c_a, 0, false);
  if public.hr_party_leave_together_pick(c_a, 0, v_pid) is distinct from false then
    raise exception 'VERIFY(c): the pick is not the press'; end if;
  if public.hr_party_leave_together_of(c_a, 0, v_pid) is distinct from true
     or (select party_leave_together_from from public.player_state where user_id = c_a and slot = 0) is distinct from v_until then
    raise exception 'VERIFY(c): a window starting before the seed horizon (%) plays the press', v_until; end if;
  update public.hunt_instances set settled_to = v_until where id = v_pid;
  if public.hr_party_leave_together_of(c_a, 0, v_pid) is distinct from false then
    raise exception 'VERIFY(c): the window starting at the horizon does not play the press'; end if;
  -- (d) a dark verb refuses an open hunt (the refusal reads the session); in town it answers null
  if coalesce(public.hr_hunt_open_refusal('probe', c_a, 0)->>'error', '') <> 'hunt_open'
     or public.hr_hunt_open_refusal('probe', c_a, 1) is not null then
    raise exception 'VERIFY(d): hr_hunt_open_refusal does not refuse an open hunt, or refuses a hero in town'; end if;
  raise exception 'LEVER-SWEEP-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'LEVER-SWEEP-PROBE-ROLLBACK' then raise; end if;
end $chk$;
