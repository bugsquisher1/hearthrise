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
-- hr_hunt_party_view, RESTATED WHOLE (1059's body with this file's sites in it; §0 pins pre and post; patch-chain PATCH-1):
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
    ('public.hr_party_leave_together_of(uuid,integer,uuid)', '0084a98762ba062217ec08aead583c56', '389b0985f66bc929eb9b7434d9264c69'),
    ('public.hr_hunt_party_view(uuid,integer)', '8a1c6092767da47b0399a6a2d7ad91a4', '751f7874baf1187f56d987705d7ffbb8')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    -- A RETRY AFTER 1124-removed-by.sql finds the party view at 1124's image: this file's body with the remover named in a seat's end.
    -- This file restates its own, and 1124's retry splices it back.
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post
       and not (v_r.fn = 'public.hr_hunt_party_view(uuid,integer)' and v_md5 = '40d6f44dc3d7a3efca242b685841fea0') then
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

-- ── §3 THE VIEW: EACH SEAT'S OWN END, AND THE PARTY'S INVITES, RESTATED WHOLE ─────────
-- RESTATED (lane/b-bag-cap, 2026-11-30; tests/patch-chain-guard.mjs PATCH-1): the chain since 2027-04-26-party-stamina-truth.sql's
-- restatement was already two splices deep, so this file's five sites (each seat's `since` and `ended`, the party's `invited`, the
-- rule's comment) are written into the whole body here: the chain end as it stood (1059-no-party-finder.sql's image, §0's pre pin)
-- with them, byte for byte the body the splices left (§0's post pin). CREATE OR REPLACE keeps the function's grants.
CREATE OR REPLACE FUNCTION public.hr_hunt_party_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- PARTY-FLOW (2026-10-28-party-flow.sql): each member row says whether it is away and how long its seat is kept.
  -- RETIRE-TIER-CHAIN (1072-retire-tier-chain.sql): no tier picks of the leader's; a member reads its leader's Risk (the `danger` section).
  -- HERO-LOOKS (2026-11-04-party-outfits.sql): each member row carries the outfit its character wears (public, as in town).
  -- PARTY-FINDER (2026-12-07-party-finder.sql): each member row of a party carries `ready` and `ready_why`, the
  -- predicate Start uses (hr_party_seat_ready) on the party's `hunt`; the CODE only, never another player's detail.
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): `weapon` is what the seat wears NOW (the key the engine reads);
  -- `stamina_low_ms`, a hunting seat's stamina at 15 min or under, else null.
  -- PARTY-STAMINA-TRUTH (2027-04-26-party-stamina-truth.sql): that stamina is the POOL (hr_stamina_of) at the seat's
  -- settled_to, the instant its own `stamina` section, its refill quote and its next settle read it at; never the
  -- stored column, which is the pool as of stamina_at and misses every minute rested since.
  v_pid   uuid := public.hr_hunt_party_of(p_user, p_slot);
  v_p     public.hunt_parties%rowtype;
  v_own   public.hunt_sessions%rowtype;
  v_inst  uuid;
  v_shape public.hr_hunt_world_shape%rowtype;
  v_wj    jsonb;
  v_uf    jsonb;
  v_vit   jsonb := '{}'::jsonb;
  v_lead  int;
  v_self  int;
  v_sseat int;
  v_lseat int;
  v_mem   jsonb := '[]'::jsonb;
  v_r     record;
  v_u     jsonb;
  v_id    int;
  v_t     int;
  v_v     jsonb;
  v_secs  numeric;
  v_away  boolean;
  v_ready jsonb;
  v_mx    jsonb;   -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): a hunting member's own maxima while the pose has none
  v_stam  bigint;  -- PARTY-STAMINA-TRUTH: a hunting seat's pool at its settled_to; null for a seat in town
begin
  select * into v_own from public.hunt_sessions h
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null order by h.entered_at desc limit 1;
  if v_pid is null and v_own.id is null then return null; end if;
  if v_pid is not null then
    select * into v_p from public.hunt_parties where id = v_pid;
    v_inst := v_pid;
  else
    v_inst := v_own.instance_id;
  end if;

  -- The pose's hero vitals by unit id, and which heroes a living monster is on.
  select * into v_shape from public.hr_hunt_world_shape where id;
  begin
    select i.world::jsonb into v_wj from public.hunt_instances i where i.id = v_inst;
  exception when others then
    v_wj := null;
  end;
  if v_wj is not null and jsonb_typeof(v_wj) = 'object' and v_shape.id
     and (v_wj->>'v') = v_shape.version::text and (v_wj->>'s') = v_shape.shape::text then
    v_uf := v_shape.fields->'unit';
    if jsonb_typeof(v_wj->'w'->((v_shape.fields->'world'->>'leader')::int)) = 'number' then
      v_lead := (v_wj->'w'->>((v_shape.fields->'world'->>'leader')::int))::int;
    end if;
    for v_u in select e from jsonb_array_elements(case when jsonb_typeof(v_wj->'u') = 'array' then v_wj->'u' else '[]'::jsonb end) e loop
      v_id := (v_u->>((v_uf->>'id')::int))::int;
      if v_u->>((v_uf->>'side')::int) = 'hero' then
        v_v := jsonb_build_object(
          'hp', v_u->((v_uf->>'hp')::int), 'hp_max', v_u->((v_uf->>'maxHp')::int),
          'mana', v_u->((v_uf->>'mana')::int), 'mana_max', v_u->((v_uf->>'maxMana')::int),
          'eating', jsonb_typeof(v_u->((v_uf->>'otHp')::int)) = 'array',
          'drinking', jsonb_typeof(v_u->((v_uf->>'otMana')::int)) = 'array');
        v_vit := v_vit || jsonb_build_object(v_id::text, coalesce(v_vit->(v_id::text), '{}'::jsonb) || v_v);
      elsif (v_u->>((v_uf->>'alive')::int)) = 'true' and jsonb_typeof(v_u->((v_uf->>'target')::int)) = 'number' then
        v_t := (v_u->>((v_uf->>'target')::int))::int;
        v_vit := v_vit || jsonb_build_object(v_t::text, coalesce(v_vit->(v_t::text), '{}'::jsonb) || jsonb_build_object('aggro', true));
      end if;
    end loop;
  end if;

  for v_r in
    select m.user_id, m.slot, m.seat::int as seat, public.hr_hunt_weapon_of(m.user_id, m.slot) as weapon, h.id as sid, h.unit_id, h.preset,
           h.hunt_from, h.settled_to, m.joined_at,
           -- PARTY-RULE (1093-party-rule.sql): when this party's hunt began, its earliest open session (null: nobody hunts)
           min(h.entered_at) over () as since
      from public.hunt_party_members m
      left join public.hunt_sessions h on h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null and h.instance_id = v_pid
     where v_pid is not null and m.party_id = v_pid
    union all
    select p_user, p_slot, 0, public.hr_hunt_weapon_of(p_user, p_slot), v_own.id, v_own.unit_id, v_own.preset,
           v_own.hunt_from, v_own.settled_to, null::timestamptz, null::timestamptz
     where v_pid is null
     order by 3
  loop
    v_v := case when v_r.unit_id is not null then coalesce(v_vit->(v_r.unit_id::text), '{}'::jsonb) else '{}'::jsonb end;
    v_mx := case when v_r.sid is not null and (v_v->'hp_max' is null or v_v->'mana' is null or v_v->'mana_max' is null)
                 then public.hr_vitals_of(v_r.user_id, v_r.slot) end;
    v_secs := greatest(0, extract(epoch from (v_r.settled_to - v_r.hunt_from)));
    v_away := v_pid is not null and public.hr_party_away(v_r.user_id, v_r.slot, v_r.joined_at);
    v_ready := case when v_pid is not null
                    then public.hr_party_seat_ready(v_pid, v_r.user_id, v_r.slot, v_p.hunt_id, v_p.leader_user, v_r.joined_at) end;
    v_stam := case when v_r.sid is not null then public.hr_stamina_of(v_r.user_id, v_r.slot, v_r.settled_to) end;
    select jsonb_build_object(
        'unit', v_r.unit_id, 'seat', v_r.seat, 'hunting', v_r.sid is not null,
        'name', public.hr_character_name(v_r.user_id, v_r.slot),
        'level', public.hr_level_of(v_r.user_id, v_r.slot),
        'weapon', v_r.weapon,
        'role_pick', (select a.options->>'role' from public.player_action_sets a
                       where a.user_id = v_r.user_id and a.slot = v_r.slot and a.preset = coalesce(v_r.preset, 0)),
        'hp', case when v_r.sid is not null then coalesce(v_v->'hp', to_jsonb(ps.hp)) end,
        'hp_max', case when v_r.sid is not null then coalesce(v_v->'hp_max', v_mx->'max_hp') end,
        -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): before the member stands in the world it has its full mana
        -- (hunt-spawn.js heroUnit), as its HP has its stored value: never "–" before a hunt's first settle.
        'mana', case when v_r.sid is not null then coalesce(v_v->'mana', v_mx->'max_mana') end,
        'mana_max', case when v_r.sid is not null then coalesce(v_v->'mana_max', v_mx->'max_mana') end,
        'dealt', case when v_r.sid is not null then coalesce((t.dealt->>'total')::bigint, 0) end,
        'healed', case when v_r.sid is not null then coalesce((t.healed->>'total')::bigint, 0) end,
        'dps', case when v_r.sid is not null and v_secs > 0 then round(coalesce((t.dealt->>'total')::numeric, 0) / v_secs, 1) end,
        'hps', case when v_r.sid is not null and v_secs > 0 then round(coalesce((t.healed->>'total')::numeric, 0) / v_secs, 1) end,
        'eating', coalesce((v_v->>'eating')::boolean, false),
        'drinking', coalesce((v_v->>'drinking')::boolean, false), 'aggro', coalesce((v_v->>'aggro')::boolean, false),
        -- PARTY-RULE (1093-party-rule.sql): a seat in town while its party hunts on says how its own hunt ended, so the rest are
        -- told (the leader's line may send nobody home): its latest session in this instance that ended since the hunt began.
        'ended', case when v_r.sid is null and v_r.since is not null then (
                   select jsonb_build_object('why', e.end_reason, 'at', e.ended_at) from public.hunt_sessions e
                    where e.user_id = v_r.user_id and e.slot = v_r.slot and e.instance_id = v_pid and e.ended_at >= v_r.since
                    order by e.ended_at desc limit 1) end,
        'away', v_away,
        -- PARTY-TRUTH: a hunting seat's stamina once it is low enough to warn of; the pool above that is its own
        -- business. A party hunt ends when any seat's does (LEAVE TOGETHER), so the seats may know.
        -- PARTY-STAMINA-TRUTH: the pool (v_stam, above), so a seat that rested since its last hunt reads rested.
        'stamina_low_ms', case when v_stam <= 900000 then greatest(v_stam, 0) end,
        -- THE OUTFIT the character chose (player_outfits, written only by hr_outfit_set), null when none or no
        -- longer owned (a lapsed premium outfit): the same look hr_town_walkers shows of it in town.
        'outfit', case when po.outfit_id is not null and po.outfit_id = any (public.hr_outfit_owned(v_r.user_id, v_r.slot))
                       then jsonb_build_object('id', po.outfit_id, 'colors', coalesce(po.colors, '{}'::jsonb)) end,
        'seat_ms', case when v_away then greatest(0, floor(extract(epoch from (public.hr_party_last_seen(v_r.user_id, v_r.joined_at)
                                                                        + public.hr_party_seat_keep() - now())) * 1000))::bigint end,
        -- SEAT READINESS (party only): would Start take this seat now, and if not, the code it would answer.
        'ready', case when v_ready is not null then coalesce(v_ready->>'ok', 'false') = 'true' end,
        'ready_why', case when v_ready is not null and coalesce(v_ready->>'ok', 'false') <> 'true' then v_ready->>'error' end)
      into v_u
      from public.player_state ps
      left join public.hunt_session_tally t on t.session_id = v_r.sid
      left join public.player_outfits po on po.user_id = v_r.user_id and po.slot = v_r.slot
     where ps.user_id = v_r.user_id and ps.slot = v_r.slot;
    if v_u is not null then v_mem := v_mem || jsonb_build_array(v_u); end if;
    if v_r.user_id = p_user and v_r.slot = p_slot then v_self := v_r.unit_id; v_sseat := v_r.seat; end if;
    if v_pid is null or (v_r.user_id = v_p.leader_user and v_r.slot = v_p.leader_slot) then
      v_lseat := v_r.seat;
    end if;
  end loop;

  -- The leader: the pose's pull leader, else the party leader's unit, else (solo) self.
  if v_lead is null then
    v_lead := case when v_pid is null then v_self
                   else (select h.unit_id from public.hunt_sessions h
                          where h.user_id = v_p.leader_user and h.slot = v_p.leader_slot and h.ended_at is null
                            and h.instance_id = v_pid) end;
  end if;
  return jsonb_build_object(
    'id', v_pid, 'hunt', coalesce(v_p.hunt_id, v_own.hunt_id),
    'max', coalesce(v_p.max_size::int, 1),
    'open', v_pid is not null and jsonb_array_length(v_mem) < v_p.max_size,
    'leader', v_lead, 'self', v_self, 'leader_seat', v_lseat, 'self_seat', v_sseat, 'members', v_mem,
    -- PARTY-RULE (1093-party-rule.sql): the heroes this party has asked, each invite inside its hour, oldest first (R-27).
    'invited', case when v_pid is not null then (
                 select coalesce(jsonb_agg(public.hr_character_name(i.to_user, i.to_slot) order by i.created_at, i.id), '[]'::jsonb)
                   from public.hunt_party_invites i where i.party_id = v_pid and i.created_at > now() - public.hr_party_invite_ttl()) end,
    -- PARTY-HOLD (2026-12-08-party-hold.sql): who holds the pack, a seat (null = take turns; solo: null).
    'hold_seat', v_p.hold_seat,
    -- PARTY-RULE (1093-party-rule.sql): the party's one rule, its leader's line, the same for every seat.
    'leave_together', public.hr_party_leave_together_of(p_user, p_slot, v_pid));
end $function$;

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
