-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1117-boss-room-risk.sql — THE RISK HOLDS IN A BOSS ROOM: the leader's Risk for the room, remembered per room, frozen with
--   the room as it opens; the settle proves a fall back there; a call on a Risk that can kill is told to the other accounts' seats
--   (lane/qa11-br1, systems-engineer, 2026-12-03; docs/design/redesign/12-targets.md 15.2 BR-1 parts 3, 4 and 6, designer; Tyler's RD-Q3 a).
--
-- STATUS: supabase/migration-notes/1117-boss-room-risk.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1061 as this lane regenerated it (hr_danger_stances.break_off), 1069-gear-phase-b-
--   hunt-sessions-catalogue as this lane regenerated it (END_ORDER's fell_back), 1077-worn-imbues (hr_hunt_instance_read), 1096 (hr_hunt_settle_session),
--   1105 (hr_danger_freeze), 1112 (hr_party_notice) and 1115 (hr_hunt_party_warn). §0 pins every body it restates or splices.
--   ON THE EA SECURITY LIST (13-security-list.md): the frozen Risk decides whether a fight can cost Level XP.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- Only Bold kills (RD-Q3 a), and a called room and a keyed hall killed on every Risk: they stand on no Danger step, so hr_danger_freeze froze
-- them nothing. A Steady hero lost 170,019 Level XP in a room. The engine now ends the fight for everyone on Careful and Steady before a death
-- (src/core/hunt/room-fall.js, END_ORDER's fell_back); it can only know which Risk by what the server froze.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hunt_instances.room_risk text null    a boss room's Risk, frozen at its first session by hr_danger_freeze; null off a room. Its own column, not
--   `risk`: `risk` means ON THE DANGER SCALE to nine readers (the settle's value bound, the store's step price, the held depth), and a room is
--   on none. The step (danger, danger_top) stays null in a room.
-- hero_plans.room_risk jsonb not null default '{}'   { room's hunt id: stance }, this hero's remembered pick for each room, beside its ground Risk.
--   Written only by hr_hunt_room_risk_set. hr_room_risk_of (internal): the pick, else the plan's Risk, else hr_danger_rules.default_risk; null
--   when the hunt is no room. hr_boss_room (internal): is this hunt a called room or a keyed hall (hr_boss_calls, hr_boss_halls)?
-- hr_hunt_room_risk_set(p_slot, p_hunt, p_risk, p_idem) -> { ok, hunt, risk, envelope }   client verb (authenticated), hr_hunt_risk_set's rules:
--   refuses bad_slot, bad_idem, bad_room, bad_risk, no_character, not_leader, rate_limited; a replayed key answers the first answer.
-- hr_danger_freeze: also freezes room_risk, and owns the whole change of hunt: a party's instance outlives its hunts, so it reads everything first and
--   writes risk, danger, danger_top and room_risk in ONE update (QA pass 12: as this file landed first it wrote the room's Risk while the last
--   ground's still stood, and every call after a Danger ground failed the check). hr_boss_call and hr_boss_hall_enter open the room inside their own transaction, so the Risk is written
--   there from the server's own plan and neither verb takes one: no client argument reaches it.
-- hr_hunt_instance_read: each member's options carry that Risk as `risk` (a room's `danger` null): the one read both doors make.
-- hr_hunt_settle_session: `fell_back` is proven in a room frozen on a stance that breaks off; anywhere else it is refused (end_not_proven).
-- hr_danger_view: `rooms`, the remembered picks. hr_hunt_party_warn on a room's hunt: on a stance that does not break off every other account's
--   seat gets the notice (kind ground_warn, the room's hunt, the Risk); on any other Risk nobody, and no Level is judged. A ground is unchanged, and so
--   is 1115's rule: the leader's one pick stands, its older one taken back, a null ground drops it.
-- A fall back costs nothing new: no death row, so no XP debit and no Blessing (hr_hunt_apply_member's death hook never runs); the fight's stamina
--   and the hall's key were spent as it opened; hr_boss_call_plan goes on only from `boss_felled`, so a series ends.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The pick takes the party row, then the hero's character (hr_hunt_risk_set's order); the two opening verbs take the party row first, then every
-- seat's character, and read the pick inside them. So a flip either lands before the opening (and it freezes the new pick) or waits for it (and
-- moves nothing frozen). A series' next fight keeps the instance, so it keeps the frozen Risk. The freeze is the same trigger in the same insert.
-- A second apply finds every body at its post pin and restates the same text: byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- One client verb that writes one catalogue word of the caller's own plan. A client never says which Risk a fight plays: it is read from the plan
-- under the opening's locks and cannot move until the room closes. A forged flip buys nothing: Bold's only gain is the fight it may still win, and
-- no pay reads the Risk. `fell_back` can only stop value (no win, no drop), and the edge proposes it as it proposes every end.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No row and no table. One call of hr_room_risk_of (two catalogue probes of 3 rows) at a hunt's first session; one update at a room's, 60 bytes a
-- room in a plan's row (at most three rooms), 11 bytes in the danger section. The settle reads one more column of a row it holds.
--
-- EDGE: the hr-accrue carrying this lane's src/core proposes fell_back only when the read hands a room a Risk, so either half may land first: an
--   old engine over this file plays every room to the end, as before; this engine over the old read does too.
-- REVERSIBLE: re-create the five bodies from their pre images (§0's pins), drop hr_hunt_room_risk_set with its baseline row, the two internals
--   and the two columns.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each body is the image this file was written over (the replayed chain) or this file's own (a second apply): md5 of prosrc, carriage returns removed.
do $mig$
declare r record; v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_stances' and column_name = 'break_off')
     or not exists (select 1 from public.hr_danger_stances s where not s.break_off) then
    raise exception 'PRECONDITION: apply 1061-danger-grounds-danger-catalogue.generated.sql as lane/qa11-br1 regenerated it (hr_danger_stances.break_off)'; end if;
  if not exists (select 1 from public.hr_hunt_end_reasons where reason = 'fell_back' and resumes) then
    raise exception 'PRECONDITION: apply 1069-gear-phase-b-hunt-sessions-catalogue.generated.sql as lane/qa11-br1 regenerated it (END_ORDER''s fell_back)'; end if;
  if to_regprocedure('public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)') is null then
    raise exception 'PRECONDITION: apply 1112-party-notice-risk.sql first (hr_party_notice''s Risk)'; end if;
  for r in select * from (values
    ('public.hr_danger_freeze()', '14f1aeab0fe469a09fe114a3d1996476', '02be9cc683820fd2489e3f88c0e9e810'),
    ('public.hr_danger_view(uuid,integer)', '3f3e3e2adc3e99afeb7996480da35cd5', 'ee85fbe98f3a5419553a79761138602e'),
    ('public.hr_hunt_party_warn(integer,text,uuid)', 'fb43a89f89d4ad421e11814972921b2e', '394480069cfc1ea2f77da2be4d08c071'),
    ('public.hr_hunt_instance_read(uuid,integer)', 'f90bff161e33d7db33ac8ff585156ede', '2e5d08fc525e5f5a5ed8dc6d7571a4cf'),
    ('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'a34cc44d622b2fd59bc56893d84df36d', '7eaaba18533cd22d4d807a454a1ad37c')
  ) p(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null then raise exception 'PIN: % is missing', r.sig; end if;
    if v_md5 is distinct from r.pre and v_md5 is distinct from r.post then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own (%): md5 % - another file moved it; restate from the new image',
        r.sig, r.pre, r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE COLUMNS AND THE TWO READS ─────────────────────────────────────────
alter table public.hunt_instances add column if not exists room_risk text;
alter table public.hero_plans add column if not exists room_risk jsonb not null default '{}'::jsonb;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hunt_instances_room_risk_ck' and conrelid = 'public.hunt_instances'::regclass) then
    alter table public.hunt_instances add constraint hunt_instances_room_risk_ck check (room_risk is null or (room_risk ~ '^[a-z0-9_]{1,64}$' and risk is null)); end if;
  if not exists (select 1 from pg_constraint where conname = 'hero_plans_room_risk_ck' and conrelid = 'public.hero_plans'::regclass) then
    alter table public.hero_plans add constraint hero_plans_room_risk_ck check (jsonb_typeof(room_risk) = 'object' and octet_length(room_risk::text) <= 2048); end if;
end $mig$;
comment on column public.hunt_instances.room_risk is '1117-boss-room-risk.sql: a boss room''s Risk (hr_danger_stances), frozen at its first session from the leader''s plan by hr_danger_freeze; null off a room. Never with `risk`: a room stands on no Danger step.';
comment on column public.hero_plans.room_risk is '1117-boss-room-risk.sql: this hero''s remembered Risk for each boss room ({ room''s hunt id: stance }); absent, the room plays the plan''s `risk`. Written only by hr_hunt_room_risk_set.';

create or replace function public.hr_boss_room(p_hunt text)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): a called room or a keyed hall.
  return exists (select 1 from public.hr_boss_calls c where c.hunt_id = p_hunt) or exists (select 1 from public.hr_boss_halls h where h.hunt_id = p_hunt);
end $fn$;
create or replace function public.hr_room_risk_of(p_user uuid, p_slot integer, p_hunt text)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_risk text;
begin
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): the Risk this hero's room plays: its pick for the room, else its plan's, else the default; only a
  -- stance the catalogue holds. Null: no room.
  if p_hunt is null or not public.hr_boss_room(p_hunt) then return null; end if;
  select coalesce(case when exists (select 1 from public.hr_danger_stances s where s.risk = hp.room_risk->>p_hunt) then hp.room_risk->>p_hunt end, hp.risk)
    into v_risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot;
  if v_risk is null or not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk) then
    select r.default_risk into v_risk from public.hr_danger_rules r where r.id; end if;
  return v_risk;
end $fn$;

-- ── §2 THE FREEZE, THE VIEW, THE WARNING, THE PICK (each restated whole, 1105's, 1056's and 1115's bodies with their one arm added) ──────
CREATE OR REPLACE FUNCTION public.hr_danger_freeze()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_i public.hunt_instances%rowtype; v_lu uuid; v_ls int; v_room text; v_risk text; v_start int; v_margin int; v_floor int;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): the instance's first session (density still null: hr_hunt_density_freeze fires after this one,
  -- by name) freezes the leader's stance and the start step; nothing writes them again until a restart nulls density.
  select * into v_i from public.hunt_instances where id = new.instance_id;
  if not found or v_i.density is not null then return null; end if;
  select p.leader_user, p.leader_slot into v_lu, v_ls from public.hunt_parties p where p.id = new.instance_id and p.closed_at is null;
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql; 12-targets 15.2 BR-1): a boss room stands on no Danger step, so its Risk is the leader's for that
  -- room (hr_room_risk_of: the pick, else the plan's, else the default), frozen here in the same insert that opens it, and the step stays null.
  -- ONE HUNT, ONE WRITE OF ALL FOUR (QA pass 12): a party's instance outlives its hunts, so the row still holds what the last one froze, and a
  -- ground's Risk and a room's never stand together (hunt_instances_room_risk_ck). Everything is read first, then written at once: a room or a
  -- ground off the scale by the first update, a ground on it by the last. Neither leaves the last hunt's behind for a second write to clear.
  v_room := public.hr_room_risk_of(coalesce(v_lu, new.user_id), coalesce(v_ls, new.slot), v_i.hunt_id);
  select hp.risk into v_risk from public.hero_plans hp where hp.user_id = coalesce(v_lu, new.user_id) and hp.slot = coalesce(v_ls, new.slot);
  -- DANGER-FALLS (1057-danger-falls.sql): on a ground the scale opens on, a plan that names no stance plays the catalogue's default
  -- (hr_danger_rules.default_risk, src/data/danger.js DEFAULT_RISK: 02 package 8, the first party ground runs on Steady); no verb first
  if v_risk is null and exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    select r.default_risk into v_risk from public.hr_danger_rules r where r.id;
  end if;
  if v_room is not null or v_risk is null or not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk)
     or not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    if v_i.risk is not null or v_i.room_risk is distinct from v_room then
      update public.hunt_instances set risk = null, danger = null, danger_top = null, room_risk = v_room where id = new.instance_id; end if;
    return null;
  end if;
  select r.start_margin into v_margin from public.hr_danger_rules r where r.id;
  -- FIRST-HUNT-FLOOR (1105-first-hunt-floor.sql; 12-targets 3.1 and C-8): a hero who never held a step on this ground opens at the
  -- band's floor (hr_danger_grounds.floor_step), not step 0; a hero who held one opens a margin under it, as before, even under the
  -- floor (its saved depth is kept). The party opens at the lowest of its heroes' starts.
  select g.floor_step into v_floor from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id;
  select greatest(0, coalesce(min(case when d.danger_held is null then coalesce(v_floor, 0)
                                       else d.danger_held - coalesce(v_margin, 0) end), 0)) into v_start
    from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
          union select new.user_id, new.slot) s
    left join public.hunt_density d on d.user_id = s.user_id and d.slot = s.slot and d.hunt_id = v_i.hunt_id;
  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start, room_risk = null where id = new.instance_id;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_danger_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_i public.hunt_instances%rowtype; v_w jsonb; v_play jsonb;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): the `danger` section. Every number the server's: the plan's stance, each ground's held step,
  -- and while hunting on the scale the frozen stance and start with the stored world's stance, step and cool-down.
  select i.* into v_i from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null limit 1;
  if found and v_i.risk is not null then
    v_w := public.hr_danger_world(v_i.world);
    v_play := jsonb_build_object('hunt', v_i.hunt_id, 'from', v_i.risk, 'start', v_i.danger,
      'risk', coalesce(nullif(v_w->>'risk', ''), v_i.risk),
      'step', coalesce(case when jsonb_typeof(v_w->'step') = 'number' then (v_w->>'step')::int end, v_i.danger),
      'cool', coalesce(case when jsonb_typeof(v_w->'cool') = 'number' then (v_w->>'cool')::int end, 0));
  end if;
  return jsonb_build_object(
    'risk', (select hp.risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot),
    -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): the pick remembered for each boss room ({ room's hunt: stance }); none, the room plays `risk`'s
    'rooms', coalesce((select hp.room_risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot), '{}'::jsonb),
    'held', coalesce((select jsonb_object_agg(d.hunt_id, d.danger_held order by d.hunt_id) from public.hunt_density d
                       where d.user_id = p_user and d.slot = p_slot and d.danger_held is not null), '{}'::jsonb),
    'playing', v_play);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_party_warn(p_slot integer, p_hunt text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'hunt_party_warn';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype; v_floor int; v_m record; v_lv int; v_under jsonb := '[]'::jsonb; v_risk text; v_back int[]; v_room text; v_kills boolean;
begin
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the floor stays a warning (Tyler 2026-10-18) and the pick the leader's (10-20):
  -- this refuses nothing and starts nothing. It says which seats stand under the ground, to the leader and to each of them.
  -- FAR-PICK (1115-far-pick-taken-back.sql): p_hunt null is the pick dropped: what it told the seats is taken back, and nobody is told.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_hunt is not null and not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid;
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- PARTY-NOTICE-RISK (1112-party-notice-risk.sql; 12-targets section 12): the Risk this party would hunt on if it started now, read as
  -- hr_danger_freeze reads it: the LEADER's plan, else the catalogue's default, and only a stance the catalogue holds; off the scale, null.
  if exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt) then
    select hp.risk into v_risk from public.hero_plans hp where hp.user_id = v_p.leader_user and hp.slot = v_p.leader_slot;
    if v_risk is null then select r.default_risk into v_risk from public.hr_danger_rules r where r.id; end if;
    if not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk) then v_risk := null; end if;
  end if;
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql; 12-targets 15.2 part 6): a boss room on a Risk that can kill (hr_danger_stances.break_off) is told to
  -- every other account's seat, whatever its Level (hr_party_notice skips the leader's own); on one that falls back nobody can die, so nobody is
  -- told (an earlier pick is still taken back). The floor is the ground's question, not the room's.
  v_room := public.hr_room_risk_of(v_p.leader_user, v_p.leader_slot, p_hunt);
  v_risk := coalesce(v_room, v_risk);
  v_kills := exists (select 1 from public.hr_danger_stances s where s.risk = v_room and not s.break_off);
  -- FAR-PICK: one pick stands. This leader's earlier one is taken back from every seat; a seat it goes from and no new one reaches reads itself.
  with gone as (
    delete from public.party_notices n using public.hunt_party_members m
     where m.party_id = v_pid and n.user_id = m.user_id and n.slot = m.slot
       and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot
    returning m.seat)
  select array_agg(g.seat) into v_back from gone g;
  if v_room is null then select h.band_min into v_floor from public.hr_hunts h where h.hunt_id = p_hunt; end if;
  for v_m in select m.user_id, m.slot, m.seat from public.hunt_party_members m where m.party_id = v_pid order by m.seat loop
    v_lv := public.hr_level_of(v_m.user_id, v_m.slot);
    if v_kills then
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_risk);
    elsif v_lv < v_floor then
      v_under := v_under || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'level', v_lv));
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_risk);
    elsif v_m.seat = any (v_back) then
      perform public.hr_party_nudge(v_m.user_id, v_m.slot);
    end if;
  end loop;
  v_r := jsonb_build_object('ok', true, 'floor', v_floor, 'under', v_under);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_room_risk_set(p_slot integer, p_hunt text, p_risk text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare c_verb constant text := 'hunt_room_risk_set'; v_uid uuid := auth.uid(); v_r jsonb; v_party uuid; v_verb text;
begin
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): the caller's Risk for one boss room, refused never clamped; the leader's in a party; it plays from
  -- the next call or opening (hr_danger_freeze reads it; a fight under way and a series keep what they froze).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_hunt is null or not public.hr_boss_room(p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_room')); end if;
  if p_risk is null or not exists (select 1 from public.hr_danger_stances s where s.risk = p_risk) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_risk')); end if;
  v_verb := c_verb || ':' || p_hunt || ':' || p_risk;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties where id = v_party for update; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEADER CHOOSES THE HUNT SETTINGS (Tyler 2026-10-20): in a party only the leader's stance is read by the freeze.
  if v_party is not null and not exists (select 1 from public.hunt_parties p where p.id = v_party and p.leader_user = v_uid and p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- (never updated_at: hr_hero_ground_of reads that clock for the plan's ground)
  insert into public.hero_plans as hp (user_id, slot, room_risk) values (v_uid, p_slot, jsonb_build_object(p_hunt, p_risk))
    on conflict (user_id, slot) do update set room_risk = hp.room_risk || excluded.room_risk;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  v_r := jsonb_build_object('ok', true, 'hunt', p_hunt, 'risk', p_risk);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;

-- ── §3 THE READ AND THE PROOF (one anchored splice each, the first on 1077's and 1096's restatements; a second apply finds the post image) ─
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_instance_read(uuid,integer)'::regprocedure), chr(13), '');
  if strpos(v_def, 'BOSS-ROOM-RISK') = 0 then
    v_old := $a$                                   || jsonb_build_object('risk', v_i.risk, 'danger', v_i.danger)) end,$a$;
    v_new := $a$                                   -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): a boss room's frozen Risk, its step null
                                   || jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)) end,$a$;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_hunt_instance_read: BOSS-ROOM-RISK anchor matched % times (need 1): the body moved', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
  v_def := replace(pg_get_functiondef('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure), chr(13), '');
  if strpos(v_def, 'BOSS-ROOM-RISK') = 0 then
    v_old := $a$      -- TOWER-CLIMB (2027-04-24-tower-climb.sql): the Burning Tower's floor ran out of time (src/core/hunt/tower.js).$a$;
    v_new := $a$      -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): a boss room frozen on a Risk that breaks off turned its party back (src/core/hunt/room-fall.js). The
      -- blow journals nothing to read, so, like boss_felled, it is provable as: such a room. It can only stop value.
      when 'fell_back' then exists (select 1 from public.hunt_instances i join public.hr_danger_stances x on x.risk = i.room_risk and x.break_off
                                     where i.id = v_s.instance_id)
$a$ || v_old;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_hunt_settle_session: BOSS-ROOM-RISK anchor matched % times (need 1): the body moved', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §3b THE GRANTS ───────────────────────────────────────────────────────────
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_boss_room(text)', 'public.hr_room_risk_of(uuid,integer,text)', 'public.hr_danger_freeze()', 'public.hr_danger_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  foreach v_sig in array array['public.hr_hunt_party_warn(integer,text,uuid)', 'public.hr_hunt_room_risk_set(integer,text,text,uuid)'] loop
    execute format('revoke all on function %s from public, anon, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
end $grants$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_room_risk_set', 'p_slot integer, p_hunt text, p_risk text, p_idem uuid', 'authenticated',
   'added 1117-boss-room-risk.sql (lane/qa11-br1): moves no value - the caller''s remembered Risk for one boss room (refuses bad_room, bad_risk, not_leader); hr_danger_freeze reads it as the room opens, and it decides whether that fight can cost Level XP; pre-EA Security list')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- Two probe accounts, through the real verbs. (a) the columns, their checks, the grants, the baseline; (b) the pick: refusals (a hunt that is no
--     room, an unknown stance, a member that does not lead), the receipt, the two rooms remembered apart, the section; (c) the freeze by hr_boss_call:
--     no plan plays the default, a plan's Risk when the room has no pick, the room's pick over it; the step null, the scale's Risk null, both doors'
--     read carries it; (d) a forged flip after the call moves nothing frozen; (e) the settle takes fell_back on Careful and Steady (no debit, no
--     Blessing, no win, the series over) and refuses it on Bold and on a ground; (f) the warning: Bold tells the other account's seat and nobody else,
--     Steady and Careful tell nobody, a ground's is unchanged; (g) a ground clears a party's room Risk; (h) ONE PARTY'S INSTANCE THROUGH EVERY HUNT
--     IT STARTS (QA pass 12: the first call after any Danger ground was a 409, and (c) to (g) never made one: a hero alone gets a new instance a
--     hunt, and (g)'s party called first and hunted after): ground to room on each Risk, room to ground, room to room on another Risk, a keyed hall
--     both ways, after a leave, a fall back, a death and a series, and under a new leader.
do $chk$
declare
  c_a constant uuid := '000000d8-0000-4000-a000-000011170001';
  c_b constant uuid := '000000d8-0000-4000-a000-000011170002';
  k   constant text := '000000d8-0000-4000-a000-0000';
  c   public.hr_boss_calls%rowtype; v jsonb; q jsonb; v_role text; v_sig text; v_hall text; v_ground text; v_pid uuid; v_s uuid; v_i uuid; v_xp bigint; v_held int;
  v_at timestamptz; v_u uuid; v_n int := 0; v_plan text; v_pick text; v_want text; v_def text; v_kill text; v_r record; v_h public.hr_boss_halls%rowtype; v_room text;
begin
  -- (a)
  if (select data_type from information_schema.columns where table_schema = 'public' and table_name = 'hunt_instances' and column_name = 'room_risk') is distinct from 'text'
     or (select data_type from information_schema.columns where table_schema = 'public' and table_name = 'hero_plans' and column_name = 'room_risk') is distinct from 'jsonb' then
    raise exception '1117 §4(a): a room_risk column is missing'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_boss_room(text)', 'public.hr_room_risk_of(uuid,integer,text)', 'public.hr_danger_freeze()', 'public.hr_danger_view(uuid,integer)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '1117 §4(a): % runs %', v_role, v_sig; end if;
    end loop;
    if v_role <> 'authenticated' and has_function_privilege(v_role, 'public.hr_hunt_room_risk_set(integer,text,text,uuid)', 'execute') then
      raise exception '1117 §4(a): % runs the pick', v_role; end if;
    if v_role in ('anon', 'authenticated', 'service_role') and (has_table_privilege(v_role, 'public.hero_plans', 'update') or has_table_privilege(v_role, 'public.hero_plans', 'insert')
       or has_table_privilege(v_role, 'public.hunt_instances', 'update')) then raise exception '1117 §4(a): % writes a Risk', v_role; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_room_risk_set(integer,text,text,uuid)', 'execute')
     or not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated' and b.proname = 'hr_hunt_room_risk_set'
                     and b.identity_args = pg_get_function_identity_arguments('public.hr_hunt_room_risk_set(integer,text,text,uuid)'::regprocedure)) then
    raise exception '1117 §4(a): the pick is not the signed-in client''s, or not on the baseline'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select * into c from public.hr_boss_calls order by boss_level, call_id limit 1;
  select h.hunt_id into v_hall from public.hr_boss_halls h order by h.hall_id limit 1;
  select g.hunt_id into v_ground from public.hr_danger_grounds g join public.hr_hunts h using (hunt_id) where h.band_min > 1 order by h.band_min, g.hunt_id limit 1;
  select r.default_risk into v_def from public.hr_danger_rules r where r.id;
  select s.risk into v_kill from public.hr_danger_stances s where not s.break_off order by s.rank limit 1;
  if c.call_id is null or v_hall is null or v_ground is null or v_def is null or v_kill is distinct from 'bold' or public.hr_boss_room(v_ground) or not public.hr_boss_room(v_hall) then
    raise exception '1117 §4: CONTROL: call %, hall %, ground %, default %, the stance that kills %', c.call_id, v_hall, v_ground, v_def, v_kill; end if;

  begin
    execute $f$
      create function pg_temp.hr_br_settle(p_inst uuid, p_reason text) returns jsonb
      language plpgsql set search_path = public, pg_catalog as $b$
      -- One instance window of five swings, as the engine proposes it: its one member, no kill, no loot, ending p_reason at its last boundary.
      declare v_i public.hunt_instances%rowtype; v_s public.hunt_sessions%rowtype; v_t bigint; v_to timestamptz; v_ver bigint; v_e jsonb;
      begin
        perform set_config('request.jwt.claim.sub', '', true);
        select * into v_i from public.hunt_instances where id = p_inst;
        select * into v_s from public.hunt_sessions where instance_id = p_inst and ended_at is null;
        v_t := public.hr_hunt_limit('swing_interval_ms');
        v_to := v_i.settled_to + make_interval(secs => 5 * v_t / 1000.0);
        select version into v_ver from public.player_state where user_id = v_s.user_id and slot = v_s.slot;
        execute 'set local role hr_engine';
        v_e := public.hr_hunt_apply_instance(p_inst, v_i.world_swing,
          jsonb_build_object('to', v_to, 'world_swing', v_i.world_swing + 5, 'world', null),
          jsonb_build_array(jsonb_build_object('user', v_s.user_id, 'slot', v_s.slot, 'session', v_s.id,
            'version', v_ver, 'intent', gen_random_uuid(),
            'delta', jsonb_build_object('accrued_to', v_to, 'journal', jsonb_build_object('kind', 'combat', 'intent', 'accrue',
                'meta', jsonb_build_object('ms', 5 * v_t, 'ticks', 5, 'kills', 0, 'mon', v_s.hunt_id, 'from', v_s.settled_to, 'to', v_to))),
            'hunt', jsonb_build_object('swing_from', v_s.swing_index, 'swing_to', v_s.swing_index + 5, 'to', v_to,
              'next_swing_at', v_to, 'uses', '{}'::jsonb, 'paid_ms', 5 * v_t, 'raw_xp', '{}'::jsonb,
              'hints', jsonb_build_object('slot_dry', '{}'::jsonb, 'rare_drop', '[]'::jsonb, 'death', '[]'::jsonb),
              'ended', jsonb_build_object('reason', p_reason, 'at', v_to), 'buys', '{}'::jsonb, 'cover', '{}'::jsonb,
              'death_xp', '[]'::jsonb, 'unit_id', null, 'tick_ms', v_t),
            'analyzer', null)), null, null);
        execute 'reset role';
        return v_e;
      end $b$ $f$;
    update public.hr_hunt_config set enabled = true where id;
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe Room ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '1117 §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '1117 §4: CONTROL: hr_create_character refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(60) where user_id = v_u and slot = 0;
      insert into public.social_presence (user_id, slot, seen_at) values (v_u, 0, now()) on conflict (user_id) do update set seen_at = now();
      insert into public.player_progress (user_id, slot, kind, key, period_key, value, updated_at) values (v_u, 0, 'stat', 'ev:kill_monster:' || c.boss_id, '', c.wins, now())
        on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value;
    end loop;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id in (c_a, c_b);

    -- (b) THE PICK
    v := public.hr_hunt_room_risk_set(0, v_ground, 'bold', (k || '11170101')::uuid);
    if v->>'error' is distinct from 'bad_room' then raise exception '1117 §4(b): a ground answered %', v; end if;
    v := public.hr_hunt_room_risk_set(0, null, 'bold', (k || '11170102')::uuid);
    if v->>'error' is distinct from 'bad_room' then raise exception '1117 §4(b): no room answered %', v; end if;
    foreach v_pick in array array['none', 'reckless', ''] loop
      v := public.hr_hunt_room_risk_set(0, c.hunt_id, v_pick, (k || '11170103')::uuid);
      if v->>'error' is distinct from 'bad_risk' then raise exception '1117 §4(b): the Risk "%" answered %', v_pick, v; end if;
    end loop;
    v := public.hr_hunt_room_risk_set(0, c.hunt_id, null, (k || '11170103')::uuid);
    if v->>'error' is distinct from 'bad_risk' or exists (select 1 from public.hero_plans where user_id = c_a) then raise exception '1117 §4(b): a refusal answered % or wrote', v; end if;
    v := public.hr_hunt_room_risk_set(0, c.hunt_id, 'bold', (k || '11170104')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v->'envelope'->'danger'->'rooms' is distinct from jsonb_build_object(c.hunt_id, 'bold') or v->'envelope'->'danger'->'risk' is distinct from 'null'::jsonb then
      raise exception '1117 §4(b): the pick answered % with %', v - 'envelope', v->'envelope'->'danger'; end if;
    v := public.hr_hunt_room_risk_set(0, v_hall, 'careful', (k || '11170105')::uuid);
    v := public.hr_hunt_room_risk_set(0, c.hunt_id, 'bold', (k || '11170104')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v ? 'envelope'
       or (select room_risk from public.hero_plans where user_id = c_a and slot = 0) is distinct from jsonb_build_object(c.hunt_id, 'bold', v_hall, 'careful')
       or (select risk from public.hero_plans where user_id = c_a and slot = 0) is not null then
      raise exception '1117 §4(b): a replay answered %, the plan holds %', v, (select to_jsonb(hp) from public.hero_plans hp where user_id = c_a and slot = 0); end if;

    -- (c) (d) (e) THE FREEZE by the real call, the flip after it, the end
    for v_plan, v_pick, v_want in select * from (values
        ('-', '-', v_def), ('careful', '-', 'careful'), ('bold', 'steady', 'steady'), ('steady', 'careful', 'careful'), ('careful', 'bold', 'bold'), ('steady', '!', 'steady')) t(p, x, w) loop
      v_n := v_n + 1;
      delete from public.hr_rate_counters where user_id in (c_a, c_b);
      delete from public.hero_plans where user_id = c_a and slot = 0;
      perform set_config('request.jwt.claim.sub', c_a::text, true);
      if v_plan <> '-' then v := public.hr_hunt_risk_set(0, v_plan, (k || '1117020' || v_n)::uuid); end if;
      if v_pick = '!' then update public.hero_plans set room_risk = jsonb_build_object(c.hunt_id, 'no_such_stance') where user_id = c_a and slot = 0;
      elsif v_pick <> '-' then v := public.hr_hunt_room_risk_set(0, c.hunt_id, v_pick, (k || '1117030' || v_n)::uuid); end if;
      update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 600 * 60000, stamina_at = now() - interval '1 hour' where user_id = c_a and slot = 0;
      q := public.hr_boss_call_quote(c_a, 0, c.call_id);
      v := public.hr_boss_call(0, c.call_id, 3, (q->>'price')::bigint, (k || '1117040' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '1117 §4(c) probe %: the call answered %', v_n, v - 'boss_call'; end if;
      select h.id, h.instance_id into v_s, v_i from public.hunt_sessions h where h.user_id = c_a and h.slot = 0 and h.ended_at is null;
      if (select room_risk from public.hunt_instances where id = v_i) is distinct from v_want or (select risk from public.hunt_instances where id = v_i) is not null
         or (select danger from public.hunt_instances where id = v_i) is not null then
        raise exception '1117 §4(c) probe %: a plan of % with a pick of % froze %, want room_risk %', v_n, v_plan, v_pick, (select to_jsonb(i) - 'world' from public.hunt_instances i where id = v_i), v_want; end if;
      -- (d) the flip after the call: the plan moves, the room does not
      v := public.hr_hunt_room_risk_set(0, c.hunt_id, case when v_want = 'bold' then 'careful' else 'bold' end, (k || '1117050' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '1117 §4(d): the flip answered %', v - 'envelope'; end if;
      v := public.hr_hunt_instance_read(c_a, 0)->'members'->0->'session'->'options';
      if v->>'risk' is distinct from v_want or v->'danger' is distinct from 'null'::jsonb then
        raise exception '1117 §4(d) probe %: after a flip both doors read %, want %', v_n, v, v_want; end if;
      -- (e) the end, by the settle itself
      v_at := date_trunc('second', now() - interval '5 minutes');
      update public.hunt_sessions set entered_at = v_at, hunt_from = v_at, fight_from = v_at, settled_to = v_at, next_swing_at = v_at where id = v_s;
      update public.hunt_instances set settled_to = v_at, next_swing_at = v_at where id = v_i;
      update public.player_state set stamina_at = v_at where user_id = c_a and slot = 0;
      select level_xp into v_xp from public.player_state where user_id = c_a and slot = 0;
      v := pg_temp.hr_br_settle(v_i, 'fell_back');
      if v_want = v_kill then
        if coalesce(v->>'ok', '') = 'true' or v::text !~ 'end_not_proven' or (select ended_at from public.hunt_sessions where id = v_s) is not null then
          raise exception '1117 §4(e) probe %: a fall back on % answered %', v_n, v_want, v; end if;
        perform public.hr_hunt_close(v_s, 'left', now(), true);
      elsif coalesce(v->>'ok', '') <> 'true' or (select end_reason from public.hunt_sessions where id = v_s) is distinct from 'fell_back'
         or (select call_won from public.hunt_sessions where id = v_s) <> 0 or (select call_fight from public.hunt_sessions where id = v_s) <> 1
         or (select level_xp from public.player_state where user_id = c_a and slot = 0) <> v_xp
         or exists (select 1 from public.player_ledger where session_id = v_s and (intent in ('death', 'death_xp') or gold <> 0)) then
        raise exception '1117 §4(e) probe %: a fall back on % answered %, the session reads %', v_n, v_want, v - 'state', (select to_jsonb(h) from public.hunt_sessions h where id = v_s); end if;
    end loop;
    -- (e) ...and a ground never takes one
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id in (c_a, c_b);
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a and slot = 0;
    v := public.hr_hunt_enter(0, v_ground, '[]'::jsonb, 0, null, (k || '11170601')::uuid);
    select h.id, h.instance_id into v_s, v_i from public.hunt_sessions h where h.user_id = c_a and h.slot = 0 and h.ended_at is null;
    v_at := date_trunc('second', now() - interval '5 minutes');
    update public.hunt_sessions set entered_at = v_at, hunt_from = v_at, settled_to = v_at, next_swing_at = v_at where id = v_s;
    update public.hunt_instances set settled_to = v_at, next_swing_at = v_at where id = v_i;
    if v_i is null or (select room_risk from public.hunt_instances where id = v_i) is not null or (select risk from public.hunt_instances where id = v_i) is null then
      raise exception '1117 §4(e): CONTROL: the ground''s hunt froze %', (select to_jsonb(i) - 'world' from public.hunt_instances i where id = v_i); end if;
    begin
      perform set_config('hr.hunt_session', '', true);
      v := public.hr_hunt_settle_session(c_a, 0, v_s, jsonb_build_object('swing_from', 0, 'swing_to', 1, 'to', v_at + interval '2 seconds', 'next_swing_at', v_at + interval '2 seconds',
             'uses', '{}'::jsonb, 'paid_ms', 2000, 'raw_xp', '{}'::jsonb, 'hints', '{}'::jsonb, 'ended', jsonb_build_object('reason', 'fell_back', 'at', v_at + interval '2 seconds')));
      raise exception '1117 §4(e): a ground took a fall back: %', v;
    exception when sqlstate 'HR000' then
      if sqlerrm is distinct from 'end_not_proven' then raise exception '1117 §4(e): a ground''s fall back was refused %', sqlerrm; end if;
    end;
    perform public.hr_hunt_close(v_s, 'left', now(), true);

    -- (f) (g) THE WARNING, AND A PARTY'S INSTANCE
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_a, c_b) and slot = 0;
    delete from public.hero_plans where user_id in (c_a, c_b);
    delete from public.hr_rate_counters where user_id in (c_a, c_b);
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_hunt_party_invite(0, 'Probe Room 2', (k || '11170701')::uuid);
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_hunt_party_accept(0, (public.hr_state_of(c_b, 0)->'party_invites'->0->>'id')::uuid, (k || '11170702')::uuid);
    v_pid := public.hr_hunt_party_of(c_a, 0);
    if v_pid is null or public.hr_hunt_party_of(c_b, 0) is distinct from v_pid then raise exception '1117 §4(f): CONTROL: B did not sit with A: %', v; end if;
    v := public.hr_hunt_room_risk_set(0, c.hunt_id, 'careful', (k || '11170703')::uuid);
    if v->>'error' is distinct from 'not_leader' then raise exception '1117 §4(b): a member''s pick answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v_n := 0;
    for v_pick, v_held in select * from (values ('steady', 0), ('careful', 0), ('bold', 1)) t(p, n) loop
      v_n := v_n + 1;
      delete from public.party_notices where user_id in (c_a, c_b);
      delete from public.hr_rate_counters where user_id in (c_a, c_b);
      v := public.hr_hunt_room_risk_set(0, c.hunt_id, v_pick, (k || '1117080' || v_n)::uuid);
      v := public.hr_hunt_party_warn(0, c.hunt_id, (k || '1117090' || v_n)::uuid);
      v := public.hr_hunt_party_warn(0, c.hunt_id, (k || '1117090' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.party_notices where user_id = c_b) <> v_held or exists (select 1 from public.party_notices where user_id = c_a)
         or exists (select 1 from public.party_notices where user_id = c_b and (kind <> 'ground_warn' or hunt_id is distinct from c.hunt_id or risk is distinct from v_pick)) then
        raise exception '1117 §4(f): a call on % told B %, want % (answered %)', v_pick, public.hr_state_of(c_b, 0)->'party_notices', v_held, v; end if;
    end loop;
    -- ...and the pick dropped is taken back (1115's rule), a Steady pick over a Bold one too
    v := public.hr_hunt_party_warn(0, null, (k || '11170911')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.party_notices where user_id = c_b) then raise exception '1117 §4(f): a dropped pick left %', public.hr_state_of(c_b, 0)->'party_notices'; end if;
    v := public.hr_hunt_party_warn(0, c.hunt_id, (k || '11170912')::uuid);
    v := public.hr_hunt_room_risk_set(0, c.hunt_id, 'steady', (k || '11170913')::uuid);
    v := public.hr_hunt_party_warn(0, c.hunt_id, (k || '11170914')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.party_notices where user_id = c_b) then raise exception '1117 §4(f): a Steady pick left a Bold one: %', public.hr_state_of(c_b, 0)->'party_notices'; end if;
    v := public.hr_hunt_room_risk_set(0, c.hunt_id, 'bold', (k || '11170915')::uuid);
    update public.hunt_instances set room_risk = 'bold' where id = v_pid;
    update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 600 * 60000, stamina_at = now() - interval '1 hour' where user_id in (c_a, c_b) and slot = 0;
    q := public.hr_boss_call_quote(c_a, 0, c.call_id);
    v := public.hr_boss_call(0, c.call_id, 1, (q->>'price')::bigint, (k || '11171001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (select room_risk from public.hunt_instances where id = v_pid) is distinct from 'bold'
       or (select count(*) from public.hunt_sessions where instance_id = v_pid and ended_at is null) <> 2 then
      raise exception '1117 §4(g): the party''s call answered %, the instance reads %', v - 'boss_call', (select to_jsonb(i) - 'world' from public.hunt_instances i where id = v_pid); end if;
    perform public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null;
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_a, c_b) and slot = 0;
    delete from public.hr_rate_counters where user_id in (c_a, c_b);
    v := public.hr_hunt_party_start(0, v_ground, (k || '11171002')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (select room_risk from public.hunt_instances where id = v_pid) is not null or (select risk from public.hunt_instances where id = v_pid) is null then
      raise exception '1117 §4(g): the party''s next ground answered %, the instance reads %', v, (select to_jsonb(i) - 'world' from public.hunt_instances i where id = v_pid); end if;

    -- (h) THE SAME INSTANCE, HUNT AFTER HUNT. Each row opens on what the row before left on the instance: `kind` through its own verb, by `lead`, on
    -- `plan` (the leader's ground Risk) and `pick` (its Risk for the room); exactly one of `risk` and `room` stands, the step with the first alone,
    -- every seat's read says it, and the hunt then ends `ending` for everyone.
    select * into v_h from public.hr_boss_halls where hunt_id = v_hall;
    update public.player_state set level_xp = public.hr_char_xp_for_level(150) where user_id in (c_a, c_b) and slot = 0;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_a, 0, v_h.key_item, 9) on conflict (user_id, slot, item_id) do update set qty = 9;
    v_want := 'left';
    for v_r in select * from (values
        ( 1, 'call',   c_a, 'steady',  'steady',  1, null,      'steady',  'fell_back'),
        ( 2, 'ground', c_a, 'bold',    null,      0, 'bold',    null,      'died'),
        ( 3, 'call',   c_a, 'bold',    'careful', 1, null,      'careful', 'left'),
        ( 4, 'ground', c_a, 'careful', null,      0, 'careful', null,      'left'),
        ( 5, 'call',   c_a, 'careful', 'bold',    1, null,      'bold',    'died'),
        ( 6, 'call',   c_a, 'careful', 'careful', 1, null,      'careful', 'left'),
        ( 7, 'ground', c_a, 'steady',  null,      0, 'steady',  null,      'left'),
        ( 8, 'call',   c_a, 'steady',  'bold',    3, null,      'bold',    'boss_felled'),
        ( 9, 'ground', c_a, 'steady',  null,      0, 'steady',  null,      'left'),
        (10, 'hall',   c_a, 'steady',  'bold',    0, null,      'bold',    'died'),
        (11, 'call',   c_a, 'steady',  'careful', 1, null,      'careful', 'fell_back'),
        (12, 'hall',   c_a, 'steady',  'steady',  0, null,      'steady',  'fell_back'),
        (13, 'ground', c_a, 'bold',    null,      0, 'bold',    null,      'left'),
        (14, 'call',   c_b, null,      'careful', 1, null,      'careful', 'left'),
        (15, 'ground', c_b, null,      null,      0, v_def,     null,      'left'),
        (16, 'hall',   c_a, 'bold',    'careful', 0, null,      'careful', 'left')
      ) t(n, kind, lead, plan, pick, fights, risk, room, ending) order by n loop
      perform public.hr_hunt_close(x.id, v_want, now(), true) from public.hunt_sessions x where x.instance_id = v_pid and x.ended_at is null;
      v_want := v_r.ending;
      update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 600 * 60000, stamina_at = now() - interval '1 hour' where user_id in (c_a, c_b) and slot = 0;
      delete from public.hr_rate_counters where user_id in (c_a, c_b);
      update public.hunt_parties set leader_user = v_r.lead, leader_slot = 0 where id = v_pid;
      perform set_config('request.jwt.claim.sub', v_r.lead::text, true);
      if v_r.plan is not null then v := public.hr_hunt_risk_set(0, v_r.plan, (k || '111721' || lpad(v_r.n::text, 2, '0'))::uuid); end if;
      if v_r.pick is not null then
        v := public.hr_hunt_room_risk_set(0, case v_r.kind when 'hall' then v_hall else c.hunt_id end, v_r.pick, (k || '111722' || lpad(v_r.n::text, 2, '0'))::uuid);
        if coalesce(v->>'ok', '') <> 'true' then raise exception '1117 §4(h) %: CONTROL: the pick answered %', v_r.n, v - 'envelope'; end if;
      end if;
      if v_r.kind = 'ground' then
        v := public.hr_hunt_party_start(0, v_ground, (k || '111723' || lpad(v_r.n::text, 2, '0'))::uuid);
      elsif v_r.kind = 'hall' then
        v := public.hr_boss_hall_enter(0, v_h.hall_id, (k || '111723' || lpad(v_r.n::text, 2, '0'))::uuid);
      else
        q := public.hr_boss_call_quote(v_r.lead, 0, c.call_id);
        v := public.hr_boss_call(0, c.call_id, v_r.fights, (q->>'price')::bigint, (k || '111723' || lpad(v_r.n::text, 2, '0'))::uuid);
      end if;
      if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.hunt_sessions where instance_id = v_pid and ended_at is null) <> 2
         or not exists (select 1 from public.hunt_instances i where i.id = v_pid and i.hunt_id = case v_r.kind when 'ground' then v_ground when 'hall' then v_hall else c.hunt_id end
                          and i.risk is not distinct from v_r.risk and i.room_risk is not distinct from v_r.room
                          and (i.danger is null) = (v_r.risk is null) and i.danger_top is not distinct from i.danger) then
        raise exception '1117 §4(h) %: a % after %, want Risk % and room Risk %, answered %, the instance reads %', v_r.n, v_r.kind, (select hunt_id from public.hunt_sessions where instance_id = v_pid and ended_at is not null order by ended_at desc, id limit 1),
          v_r.risk, v_r.room, v - 'boss_call', (select to_jsonb(i) - 'world' from public.hunt_instances i where id = v_pid); end if;
      select string_agg(coalesce(m->'session'->'options'->>'risk', '-') || '/' || (jsonb_typeof(m->'session'->'options'->'danger') = 'number')::text, ' ') into v_room
        from jsonb_array_elements(public.hr_hunt_instance_read(v_r.lead, 0)->'members') m;
      if v_room is distinct from coalesce(v_r.risk, v_r.room) || '/' || (v_r.risk is not null)::text || ' ' || coalesce(v_r.risk, v_r.room) || '/' || (v_r.risk is not null)::text then
        raise exception '1117 §4(h) %: the engine reads % for a % on %', v_r.n, v_room, v_r.kind, coalesce(v_r.risk, v_r.room); end if;
    end loop;
    raise exception using errcode = 'HRN13', message = '1117 §4 complete - rolling back';
  exception when sqlstate 'HRN13' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id in (c_a, c_b)) or exists (select 1 from auth.users where id in (c_a, c_b))
     or exists (select 1 from public.party_notices where user_id in (c_a, c_b)) or exists (select 1 from public.hero_plans where user_id in (c_a, c_b))
     or exists (select 1 from public.hunt_instances where room_risk is not null and hunt_id = c.hunt_id and created_at >= now()) then
    raise exception '1117 §4: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1117-boss-room-risk: a room freezes its leader''s Risk (default %), a fall back is proven on the stances that break off, Bold is told to the party; all green', v_def;
end $chk$;
