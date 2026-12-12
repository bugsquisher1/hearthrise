-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1207-party-lead-give.sql — THE LEADER HANDS THE LEAD TO A FRIEND (lane/friends, systems-engineer, 2026-12-11;
--   fast-forward round 3, pass I; Steam EA fit bar C7; game designer: "Lead" on every row of the party list, for the leader).
--
-- STATUS: supabase/migration-notes/1207-party-lead-give.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE BUG: two friends in one party could not trade the lead. hr_party_lead_set (1051) pins the leader of a party of ONE account's own
--   heroes and refuses any party with another account's hero (not_own_party), so the only way was Leave party and a fresh invite.
-- THE CONTRACT:
--   hr_party_lead_give(p_slot int, p_seat int, p_idem uuid) -> { ok, leader_seat, party, envelope }   NEW, `authenticated` only.
--     The caller's hero `p_slot` must be its party's leader (hunt_parties.leader_user / leader_slot, the crown every party verb reads);
--     `p_seat` must be another seat of THAT party; the party must not be hunting (in town only, as the company's own Lead). The crown
--     moves to that seat's hero; a company pin (lead_pin_*) is cleared, so the hand-over is what stands. The new leader hears it once
--     (party_notices kind 'lead', NEW in the kind check); every other seat is nudged by the existing hunt_parties trigger.
--     Refusals: not_signed_in, bad_slot, bad_idem, bad_seat (out of range, empty, or the caller's own), no_party, not_leader,
--     party_hunting, rate_limited; each journalled by hr_note_rejection. Idempotent on p_idem (hr_intent_replay).
--   party_notices.kind check: + 'lead'.
-- EXPLOIT SURFACE DELTA: one client verb that moves no value (no gold, item, XP or stamina). It writes one row's leader columns and one
--   notice. It can only be pressed by the current leader, only toward a hero already seated in that party: a forged seat, a party the
--   caller does not lead, or a hero outside the party is refused before any write. Pre-EA Security row S-101.
-- COST: one indexed read of the party, one member read, one update, one notice: never on the settle path.
-- REVERSIBLE: drop function public.hr_party_lead_give(integer, integer, uuid); restore the kind check without 'lead'.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE NOTICE KIND ───────────────────────────────────────────────────────
alter table public.party_notices drop constraint if exists party_notices_kind_check;
alter table public.party_notices add constraint party_notices_kind_check
  check (kind in ('declined', 'removed', 'disbanded', 'left', 'dropped', 'ground_warn', 'lead'));

-- ── §2 THE VERB ──────────────────────────────────────────────────────────────
create or replace function public.hr_party_lead_give(p_slot integer, p_seat integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- PARTY-LEAD-GIVE (1207-party-lead-give.sql): the leader hands the crown to another seat of its party, in town.
declare
  c_verb constant text := 'party_lead_give';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_pid uuid; v_p public.hunt_parties%rowtype; v_t record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_seat is null or p_seat < 0 or p_seat > 4 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat')); end if;
  v_verb := c_verb || ':' || p_seat::text;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid for update;
  if v_p.closed_at is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  -- ONLY THE CROWN HANDS IT ON: the caller's hero is the party's leader, read under the party's lock.
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- ...ONLY TO A HERO SEATED IN THAT PARTY, never the caller's own seat.
  select m.user_id, m.slot into v_t from public.hunt_party_members m where m.party_id = v_pid and m.seat = p_seat;
  if v_t.user_id is null or (v_t.user_id = v_uid and v_t.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat')); end if;
  -- ...IN TOWN: a hunting party keeps the leader who took it out (the company's Lead refuses the same).
  if exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_hunting')); end if;
  update public.hunt_parties set leader_user = v_t.user_id, leader_slot = v_t.slot, lead_pin_user = null, lead_pin_slot = null
   where id = v_pid;
  perform public.hr_party_notice(v_t.user_id, v_t.slot, 'lead', v_uid, p_slot);
  v_r := jsonb_build_object('ok', true, 'leader_seat', p_seat, 'party', public.hr_hunt_party_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));   -- rule 11
end $fn$;

revoke all on function public.hr_party_lead_give(integer, integer, uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_party_lead_give(integer, integer, uuid) to authenticated;

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_party_lead_give';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_party_lead_give', 'p_slot integer, p_seat integer, p_idem uuid', 'authenticated',
   'added 1207-party-lead-give.sql (lane/friends): the party''s leader hands the lead to another seat of that party, in town; moves no value (pre-EA Security list S-101)');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the verb signed-in only with a pinned search_path, in the client baseline, hygiene STRICT, the notice kind accepted
-- (b) a party of two accounts, A leads: B (not the leader) cannot take or give the lead (not_leader); A cannot give to an empty seat or
--     its own (bad_seat); a stranger C with no party is refused (no_party) and a forged seat of another party is no door
-- (c) A gives the lead to B's seat: the crown is B's, the answer carries A's envelope with B leading, B reads one 'lead' notice naming A,
--     a replay of the same key answers the same and writes nothing more
-- (d) B, now leading, gives it back; then with the party hunting the give is refused (party_hunting) and the crown stays
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-000000001207';
  c_b constant uuid := '000000d7-0000-4000-a000-0000000012b7';
  c_c constant uuid := '000000d7-0000-4000-a000-0000000012c7';
  v jsonb; v_u uuid; v_party uuid; v_other uuid; v_bseat int; v_aseat int; v_key uuid; v_r text;
begin
  -- (a)
  foreach v_r in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, 'public.hr_party_lead_give(integer,integer,uuid)', 'execute') then
      raise exception 'party-lead-give §4(a): % can execute hr_party_lead_give', v_r; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_party_lead_give(integer,integer,uuid)', 'execute')
     or not exists (select 1 from pg_proc p where p.oid = 'public.hr_party_lead_give(integer,integer,uuid)'::regprocedure
                     and p.prosecdef and p.proconfig @> array['search_path=public, pg_catalog'])
     or not exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_party_lead_give' and grantee = 'authenticated'
                     and identity_args = 'p_slot integer, p_seat integer, p_idem uuid') then
    raise exception 'party-lead-give §4(a): the verb is in the wrong hands or not in the client baseline'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_u in array array[c_a, c_b, c_c] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-lead-give §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-lead-give §4-harness: the hero was refused: %', v; end if;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u;
      delete from public.hunt_sessions where user_id = v_u and ended_at is null;
    end loop;
    v_party := public.hr_party_open(c_a, 0);
    perform public.hr_party_seat_into(v_party, c_b, 0);
    select seat into v_aseat from public.hunt_party_members where party_id = v_party and user_id = c_a;
    select seat into v_bseat from public.hunt_party_members where party_id = v_party and user_id = c_b;
    if not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a and leader_slot = 0) or v_bseat is null then
      raise exception 'party-lead-give §4-harness: A does not lead a party B sits in'; end if;
    -- C leads a party of its own: its seat numbers are no door into A's party
    v_other := public.hr_party_open(c_c, 0);
    -- (b)
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_party_lead_give(0, v_bseat, gen_random_uuid());
    if v->>'error' is distinct from 'not_leader' then raise exception 'party-lead-give §4(b): B took the lead: %', v; end if;
    v := public.hr_party_lead_give(0, v_aseat, gen_random_uuid());
    if v->>'error' is distinct from 'not_leader' then raise exception 'party-lead-give §4(b): B moved the lead: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_party_lead_give(0, v_aseat, gen_random_uuid());
    if v->>'error' is distinct from 'bad_seat' then raise exception 'party-lead-give §4(b): A gave the lead to itself: %', v; end if;
    v := public.hr_party_lead_give(0, 4, gen_random_uuid());
    if v->>'error' is distinct from 'bad_seat' then raise exception 'party-lead-give §4(b): an empty seat answered %', v; end if;
    v := public.hr_party_lead_give(0, 9, gen_random_uuid());
    if v->>'error' is distinct from 'bad_seat' then raise exception 'party-lead-give §4(b): seat 9 answered %', v; end if;
    v := public.hr_party_lead_give(3, v_bseat, gen_random_uuid());
    if v->>'error' is distinct from 'no_party' then raise exception 'party-lead-give §4(b): a hero with no party answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    delete from public.hr_rate_counters where user_id = c_c;
    v := public.hr_party_lead_give(0, v_bseat, gen_random_uuid());
    if v->>'error' is distinct from 'bad_seat' or exists (select 1 from public.hunt_parties where id = v_party and leader_user <> c_a) then
      raise exception 'party-lead-give §4(b): C reached A''s party: %', v; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v_key := gen_random_uuid();
    v := public.hr_party_lead_give(0, v_bseat, v_key);
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_b and leader_slot = 0)
       or (v->'envelope'->'party'->>'leader_seat')::int is distinct from v_bseat then
      raise exception 'party-lead-give §4(c): the give answered % (party %)', left(v::text, 400), (select row_to_json(p) from public.hunt_parties p where id = v_party); end if;
    if (select count(*) from public.party_notices where user_id = c_b and slot = 0 and kind = 'lead' and actor_user = c_a) <> 1 then
      raise exception 'party-lead-give §4(c): B did not hear it once'; end if;
    v := public.hr_party_lead_give(0, v_bseat, v_key);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.party_notices where user_id = c_b and kind = 'lead') <> 1 then
      raise exception 'party-lead-give §4(c): the replay answered % or wrote again', v; end if;
    -- (d)
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_party_lead_give(0, v_aseat, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a) then
      raise exception 'party-lead-give §4(d): B could not give it back: %', v; end if;
    -- the party out hunting (a session on its instance, as hr_hunt_party_start leaves it)
    insert into public.hunt_instances (id, hunt_id) values (v_party, 'mill_cellar') on conflict (id) do nothing;
    insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_a, 0, 'mill_cellar', now(), now(), now(), v_party);
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_party_lead_give(0, v_bseat, gen_random_uuid());
    if v->>'error' is distinct from 'party_hunting' or not exists (select 1 from public.hunt_parties where id = v_party and leader_user = c_a) then
      raise exception 'party-lead-give §4(d): a hunting party answered %', v; end if;
    raise exception using errcode = 'P0001', message = 'party-lead-give §4 ok';
  exception when raise_exception then
    if sqlerrm <> 'party-lead-give §4 ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
end $chk$;
