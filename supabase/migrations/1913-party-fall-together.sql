-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1913-party-fall-together.sql — WHEN A HERO DIES OR FILLS A BAG, THE PARTY HUNTS ON OR RETURNS, AS ITS LEADER CHOSE
--
-- STATUS: supabase/migration-notes/1913-party-fall-together.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1706-party-invite-cancel.sql (the party view's last body), 1532 and 1130-lever-sweep.sql.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-267.
--
-- WHY. A death and a full bag send only their own hero home (src/data/hunt-sessions.js ENDS_ALONE), and nothing said so: a player found one of four
--   heroes hunting alone all night and could not tell why (owner, 2026-12-23: "somehow shoota kept hunting by himself?"). They approved a choice.
-- WHAT.
--   player_state.party_fall_together (+ _was, _from)  NEW: the hero's answer, its party's while it leads. NULL (nobody has said) and false: the rest hunt
--     on, as today. True: a death or a full bag sends every hero home at the same instant. Stamina and supplies keep their own line (party_leave_together).
--   hr_party_fall_together_set(slot, on, idem)  NEW, a player's: its own hero's answer; no argument names anyone else. Answers with the envelopes (rule 11).
--   hr_party_fall_together_put / _of / _pick  NEW, internal: 1130's trio for this line (one writer, held to the seed horizon; what a settle plays; what is shown).
--   hr_hunt_instance_read and hr_hunt_party_view gain `fall_together`; hr_hunt_settle_session proves party_member_died by this line and party_member_left by
--     either; hr_hunt_view gains `party_ends` on an ended hunt: the companions that had left by then, with why and when (the Hunt Report).
-- WHAT CROSSES TO ANOTHER PLAYER: the leader's answer can end companions' hunts, as its other line can: it stops value, never mints it. `party_ends` names
--   heroes that stood in the same hunt, with the end reason hr_hunt_party_view already shows them.
-- COST: one more primary-key read a member a settle read (as leave_together's); one indexed read of the instance's sessions when an ENDED hunt is viewed.
-- EDGE: src/core/combat-sim.js cascadeFrom reads `fall_together`. Either order: the old engine never sends the key's end outside a boss room, where this
--   file still answers true; the new engine without the key sends nobody home. CLIENT: after this file; without the key no choice is drawn.
-- REVERSIBLE: splice the four bodies back to their pre pins (§2), drop the trigger, the four functions, the baseline row and the three columns.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE LINE ──────────────────────────────────────────────────────────────
alter table public.player_state add column if not exists party_fall_together boolean;
alter table public.player_state add column if not exists party_fall_together_was boolean;
alter table public.player_state add column if not exists party_fall_together_from timestamptz;
comment on column public.player_state.party_fall_together is '1913-party-fall-together.sql: the party this hero leads, when a hero dies or fills its bag: true everyone returns, false or null the rest hunt on. Written only by hr_party_fall_together_put.';
comment on column public.player_state.party_fall_together_was is '1913-party-fall-together.sql: the answer a settle plays for a window starting before party_fall_together_from.';
comment on column public.player_state.party_fall_together_from is '1913-party-fall-together.sql: the party''s seed horizon at the leader''s last press while it hunted; null when nothing is held.';

create or replace function public.hr_party_fall_together_pick(p_user uuid, p_slot int, p_party uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
-- FALL-TOGETHER (1913-party-fall-together.sql): the leader's PICK, what the party view shows (unsaid: the rest hunt on; a boss room: all return).
#variable_conflict use_column
begin
  return (select hr_q.v from (
  select coalesce((select ps.party_fall_together from public.hunt_parties p
                     join public.player_state ps on ps.user_id = p.leader_user and ps.slot = p.leader_slot
                    where p.id = p_party and p.closed_at is null), false)
      or exists (select 1 from public.hunt_sessions s
                  where s.instance_id = p_party and s.ended_at is null
                    and (exists (select 1 from public.hr_boss_calls c where c.hunt_id = s.hunt_id)
                         or exists (select 1 from public.hr_boss_halls b where b.hunt_id = s.hunt_id)))
  ) as hr_q(v) limit 1);
end
$fn$;

create or replace function public.hr_party_fall_together_of(p_user uuid, p_slot int, p_party uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
-- FALL-TOGETHER (1913-party-fall-together.sql): the line A SETTLE plays when a companion dies or fills its bag: the leader's pick (unsaid: the rest hunt on), or, for a
-- window starting before the seed horizon of the leader's last press, the line before it. A BOSS ROOM IS ONE FIGHT: while one is open, all return.
#variable_conflict use_column
begin
  return (select hr_q.v from (
  select coalesce((select case when ps.party_fall_together_from is not null
                                    and coalesce((select i.settled_to from public.hunt_instances i where i.id = p_party), '-infinity'::timestamptz)
                                        < ps.party_fall_together_from
                               then ps.party_fall_together_was else ps.party_fall_together end
                     from public.hunt_parties p
                     join public.player_state ps on ps.user_id = p.leader_user and ps.slot = p.leader_slot
                    where p.id = p_party and p.closed_at is null), false)
      or exists (select 1 from public.hunt_sessions s
                  where s.instance_id = p_party and s.ended_at is null
                    and (exists (select 1 from public.hr_boss_calls c where c.hunt_id = s.hunt_id)
                         or exists (select 1 from public.hr_boss_halls b where b.hunt_id = s.hunt_id)))
  ) as hr_q(v) limit 1);
end
$fn$;

create or replace function public.hr_party_fall_together_put(p_user uuid, p_slot int, p_on boolean)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- FALL-TOGETHER (1913-party-fall-together.sql): THE ONE WRITER of player_state.party_fall_together, held as hr_party_leave_together_put holds its line
-- (1130-lever-sweep.sql, Security C-2): the pick at once; a settle plays the line before it until the latest seed horizon of the party's open
-- sessions, so no press can answer a death the browser has already drawn from its seeds.
declare v_ps public.player_state%rowtype; v_pid uuid; v_until timestamptz; v_at timestamptz;
begin
  if p_on is null then return; end if;
  select * into v_ps from public.player_state where user_id = p_user and slot = p_slot for update;
  if not found or v_ps.party_fall_together is not distinct from p_on then return; end if;
  select p.id into v_pid from public.hunt_parties p where p.leader_user = p_user and p.leader_slot = p_slot and p.closed_at is null limit 1;
  if v_pid is not null then
    select max(public.hr_hunt_seed_horizon(s.id)) into v_until from public.hunt_sessions s where s.instance_id = v_pid and s.ended_at is null;
  end if;
  if v_until is null then
    update public.player_state set party_fall_together = p_on, party_fall_together_was = null, party_fall_together_from = null
     where user_id = p_user and slot = p_slot;
    return;
  end if;
  select i.settled_to into v_at from public.hunt_instances i where i.id = v_pid;
  update public.player_state
     set party_fall_together_was = case when party_fall_together_from is not null and coalesce(v_at, now()) < party_fall_together_from
                                         then party_fall_together_was else party_fall_together end,
         party_fall_together = p_on,
         party_fall_together_from = greatest(v_until, coalesce(party_fall_together_from, v_until))
   where user_id = p_user and slot = p_slot;
end $fn$;

create or replace function public.hr_party_fall_together_set(p_slot int, p_on boolean, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'party_fall_together';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_envs jsonb;
begin
  -- FALL-TOGETHER (1913-party-fall-together.sql): the caller's OWN hero's answer; no argument names anyone else.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_on is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_value')); end if;
  v_verb := c_verb || ':' || p_on::text;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_party_fall_together_put(v_uid, p_slot, p_on);
  v_r := jsonb_build_object('ok', true, 'fall_together', p_on);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- rule 11: this hero and the account's others in its party, as the press left them (a replayed key answers its receipt alone)
  select jsonb_object_agg(q.s::text, public.hr_state_of(v_uid, q.s)) into v_envs from (
    select p_slot as s union
    select m.slot::int from public.hunt_party_members m where m.party_id = public.hr_hunt_party_of(v_uid, p_slot) and m.user_id = v_uid) q;
  return v_r || jsonb_build_object('envelopes', v_envs);
end $fn$;

do $mig$
declare v_fn text;
begin
  foreach v_fn in array array['public.hr_party_fall_together_pick(uuid,integer,uuid)', 'public.hr_party_fall_together_of(uuid,integer,uuid)',
                              'public.hr_party_fall_together_put(uuid,integer,boolean)', 'public.hr_party_fall_together_set(integer,boolean,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_fn);
  end loop;
end $mig$;
grant execute on function public.hr_party_fall_together_set(integer, boolean, uuid) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_party_fall_together_set', 'p_slot integer, p_on boolean, p_idem uuid', 'authenticated',
   'added 1913-party-fall-together.sql: the caller''s own hero''s answer for a companion''s death or full bag, its party''s while it leads; the party bucket')
on conflict do nothing;

-- the other seats re-read when the leader's answer moves (1093's nudge)
drop trigger if exists hr_party_fall_nudge on public.player_state;
create trigger hr_party_fall_nudge after update of party_fall_together on public.player_state
  for each row when (old.party_fall_together is distinct from new.party_fall_together)
  execute function public.hr_party_rule_nudge_trg();

-- ── §2 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
-- hr_hunt_instance_read has no pin: 1821-depth-limit.sql splices one row of its own into it for the same release, and either may land first. Its one
-- line is added to whatever stands, where the line it follows stands exactly once.
-- hr_hunt_party_view is taken from either of two bodies: 1706's, or 1911-party-hunt-risk.sql's, which adds `hunt_risk` to it for the same release.
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_hunt_instance_read(uuid,integer)', null, null, null, null),
    ('public.hr_hunt_party_view(uuid,integer)', '537aa7dcd0eaab533afa596c763f7b82', '8f96cffae02dc7fc62c679aa92409720',
      '766830ca01ff0519c848374a46c928d0', '6d6251cfb3acdc7ab4efaca0e10770cf'),
    ('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'dbac1258daa51d71dd0d18010bf335f4', 'eaeb256308cc4b95860eb290d5939726', null, null),
    ('public.hr_hunt_view(uuid)', '13fd5bbdb34842f70a3a7f3eb6c916bb', '4d7762f126efc9e616319f54b5d96dfa', null, null)) q(sig, pre, post, pre2, post2) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 in (f.post, f.post2) or (f.post is null and position('hr_party_fall_together_of' in v_def) > 0);   -- a second apply changes nothing
    if v_md5 = f.pre2 then f.pre := f.pre2; f.post := f.post2; end if;
    if f.pre is not null and v_md5 is distinct from f.pre then raise exception 'FALL-TOGETHER: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_hunt_instance_read(uuid,integer)',
       $o$                 'leave_together', public.hr_party_leave_together_of(h.user_id, h.slot, v_i.id),
$o$,
       $n$                 'leave_together', public.hr_party_leave_together_of(h.user_id, h.slot, v_i.id),
                 -- FALL-TOGETHER (1913-party-fall-together.sql): the same leader's answer for a companion's death or full bag.
                 'fall_together', public.hr_party_fall_together_of(h.user_id, h.slot, v_i.id),
$n$),
      ('public.hr_hunt_party_view(uuid,integer)',
       $o$    'leave_together', public.hr_party_leave_together_pick(p_user, p_slot, v_pid));$o$,
       $n$    'leave_together', public.hr_party_leave_together_pick(p_user, p_slot, v_pid),
    -- FALL-TOGETHER (1913-party-fall-together.sql): the leader's pick for a death or a full bag (true: everyone returns; unsaid: false).
    'fall_together', public.hr_party_fall_together_pick(p_user, p_slot, v_pid));$n$),
      ('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)',
       $o$      when 'party_member_died' then public.hr_party_leave_together_of(p_user, p_slot, v_s.instance_id)
$o$,
       $n$      -- FALL-TOGETHER (1913-party-fall-together.sql): a companion's death goes by the leader's answer for a death or a full bag; any other end by either
      -- answer (a full bag sends the rest home as party_member_left).
      when 'party_member_died' then public.hr_party_fall_together_of(p_user, p_slot, v_s.instance_id)
$n$),
      ('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)',
       $o$      when 'party_member_left' then public.hr_party_leave_together_of(p_user, p_slot, v_s.instance_id)
$o$,
       $n$      when 'party_member_left' then (public.hr_party_leave_together_of(p_user, p_slot, v_s.instance_id)
                                     or public.hr_party_fall_together_of(p_user, p_slot, v_s.instance_id))
$n$),
      ('public.hr_hunt_view(uuid)',
       $o$    -- DANGER-FALLS (1057-danger-falls.sql): the stance and step an ended hunt on the Danger scale stood at (1056's end stamp); off it, no key
$o$,
       $n$    -- FALL-TOGETHER (1913-party-fall-together.sql): an ended hunt in company names the other heroes of the same hunt that had left by then, in order: who, why (an
    -- end reason), when, and how long after its own hunt began. What a party's view shows of a companion's end while the party hunts on.
    || case when s.ended_at is null then '{}'::jsonb else coalesce((
         select jsonb_build_object('party_ends', jsonb_agg(jsonb_build_object('name', public.hr_character_name(e.user_id, e.slot), 'why', e.end_reason,
                  'at', e.ended_at, 'ms', greatest(0, floor(extract(epoch from (e.ended_at - e.hunt_from)) * 1000))::bigint) order by e.ended_at, e.seat, e.id))
           from (select o.* from public.hunt_sessions o
                  where o.instance_id = s.instance_id and o.hunt_id = s.hunt_id and (o.user_id, o.slot) is distinct from (s.user_id, s.slot)
                    and o.ended_at <= s.ended_at and o.ended_at > s.entered_at and o.end_reason <> 'changed'
                  order by o.ended_at desc, o.id limit 8) e
         having count(*) > 0), '{}'::jsonb) end
    -- DANGER-FALLS (1057-danger-falls.sql): the stance and step an ended hunt on the Danger scale stood at (1056's end stamp); off it, no key
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'FALL-TOGETHER: % does not hold this line exactly once: %', f.sig, left(btrim(r.was), 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if f.post is not null and v_md5 is distinct from f.post then raise exception 'FALL-TOGETHER: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) the grants; (b) unsaid reads "the rest hunt on" while stamina's line reads "return"; (c) a press in town plays at once, and the answer carries the hero;
-- (d) the same key answers its receipt; (e) a press while the party hunts is the pick at once and plays only from the seed horizon; a companion's own answer
-- moves nothing; (f) the companion that left first is named, with why, in the ended hunt of the one that hunted on, never the other way round.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000182301'; v_b constant uuid := '000000c0-0000-4000-a000-000000182302'; v_k constant uuid := '000000c0-0000-4000-b000-000000182301';
  v jsonb; v_u uuid; v_fn text; v_hunt text; v_pid uuid; v_sa uuid; v_sb uuid; v_until timestamptz; v_t timestamptz;
begin
  foreach v_fn in array array['public.hr_party_fall_together_pick(uuid,integer,uuid)', 'public.hr_party_fall_together_of(uuid,integer,uuid)', 'public.hr_party_fall_together_put(uuid,integer,boolean)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then raise exception 'fall-together §3(a): a client role executes %', v_fn; end if;
  end loop;
  v_fn := 'public.hr_party_fall_together_set(integer,boolean,uuid)';
  if has_function_privilege('anon', v_fn, 'execute') or not has_function_privilege('authenticated', v_fn, 'execute') then raise exception 'fall-together §3(a): the grant is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    foreach v_u in array array[v_b, v_a] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'fall-together probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'fall-together: hr_create_character refused: %', v - 'envelope'; end if;
      v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'fall-together: enter refused: %', v - 'envelope'; end if;
    end loop;
    select id, instance_id into v_sa, v_pid from public.hunt_sessions where user_id = v_a and ended_at is null;
    select id into v_sb from public.hunt_sessions where user_id = v_b and ended_at is null;
    -- (b)
    insert into public.hunt_parties (id, leader_user, leader_slot, hunt_id, max_size) values (v_pid, v_a, 0, v_hunt, 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_pid, v_a, 0, 0), (v_pid, v_b, 0, 1);
    if public.hr_party_fall_together_of(v_b, 0, v_pid) is distinct from false or public.hr_party_leave_together_of(v_b, 0, v_pid) is distinct from true
       or public.hr_hunt_party_view(v_b, 0)->'fall_together' is distinct from 'false'::jsonb then
      raise exception 'fall-together §3(b): unsaid reads %', public.hr_party_fall_together_of(v_b, 0, v_pid); end if;
    -- (e) hunting: the pick at once, played from the horizon
    v_until := public.hr_hunt_seed_horizon(v_sa);
    v := public.hr_party_fall_together_set(0, true, v_k);
    if coalesce(v->>'ok', '') <> 'true' or (v->'envelopes'->'0'->'party'->>'fall_together') is distinct from 'true' then raise exception 'fall-together §3(c): the press answered %', v - 'envelopes'; end if;
    if public.hr_party_fall_together_of(v_b, 0, v_pid) is distinct from false then raise exception 'fall-together §3(e): a window before the seed horizon plays the press'; end if;
    v_t := (select settled_to from public.hunt_instances where id = v_pid);
    update public.hunt_instances set settled_to = v_until where id = v_pid;
    if public.hr_party_fall_together_of(v_b, 0, v_pid) is distinct from true then raise exception 'fall-together §3(e): the window at the horizon does not play the press'; end if;
    update public.hunt_instances set settled_to = v_t where id = v_pid;
    -- (d)
    v := public.hr_party_fall_together_set(0, true, v_k);
    if coalesce(v->>'ok', '') <> 'true' or v ? 'envelopes' then raise exception 'fall-together §3(d): the same key read %', v - 'envelopes'; end if;
    -- a companion's own answer is not the party's
    perform public.hr_party_fall_together_put(v_b, 0, false);
    if public.hr_party_fall_together_pick(v_b, 0, v_pid) is distinct from true then raise exception 'fall-together §3(e): a companion''s answer moved the party''s'; end if;
    -- (f)
    v_t := now() + interval '30 minutes';
    update public.hunt_sessions set instance_id = v_pid, seat = 1, ended_at = v_t, end_reason = 'bag_full' where id = v_sb;
    update public.hunt_sessions set ended_at = v_t + interval '1 hour', end_reason = 'stamina' where id = v_sa;
    v := public.hr_hunt_view(v_sa)->'party_ends';
    if jsonb_array_length(v) is distinct from 1 or v->0->>'why' is distinct from 'bag_full' or v->0->>'name' is distinct from public.hr_character_name(v_b, 0) then
      raise exception 'fall-together §3(f): the ended hunt names %', v; end if;
    if public.hr_hunt_view(v_sb) ? 'party_ends' then raise exception 'fall-together §3(f): the first to leave names one that hunted on'; end if;
    -- (c) in town: at once
    perform public.hr_party_fall_together_put(v_a, 0, false);
    if public.hr_party_fall_together_of(v_b, 0, v_pid) is distinct from false or (select party_fall_together_from from public.player_state where user_id = v_a and slot = 0) is not null then
      raise exception 'fall-together §3(c): a press in town is held'; end if;
    raise exception 'FALL-TOGETHER-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'FALL-TOGETHER-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
