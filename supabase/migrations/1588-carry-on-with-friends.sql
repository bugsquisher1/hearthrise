-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1588-carry-on-with-friends.sql — CARRY ON TAKES THE FRIEND TOO.
--
-- STATUS: supabase/migration-notes/1588-carry-on-with-friends.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-189 (with 1587).
-- ORDER: after 1587-friends-stay-grouped.sql (hr_party_lead_pass) and 1203-tally-own-take.sql (hr_carry_on's body), 1132-storage-share.sql (the plan's).
--
-- THE GAP (play report 2026-12-22, two friends): a leader's Carry on sent this account's heroes alone and left the friend beside them in town ("Go without
-- Robin Vale"), and a member's Carry on was refused while the leader was offline. The party's own Start takes every seat that is ready; the daily button did not.
-- THE RULE.
--   §1 hr_carry_on_friends_of: a plan names the friends' seats of each party this press starts, { name, seat, with, go, why }: `go` is what Start would do
--      with that seat (hr_party_seat_ready). `with` is the caller's own hero in that party. The code only, never another player's detail.
--   §2 hr_carry_on_bring: once an own hero went in, each such seat enters through the door Start uses (hr_hunt_enter_for, its own saved bag, Setup and
--      hours), each in its own subtransaction. One that is away, not ready or busy this instant stays in town with its seat and is named; it joins the running
--      hunt with its own Carry on. Nobody is held back by it.
--   §3 A MEMBER'S PRESS WHILE THE LEADER IS AWAY starts the party's hunt: the lead passes to that hero first (hr_party_lead_pass). While the leader is here the
--      press still answers party_leader, and nothing passes in the leader's own hunt.
--   §4 A JOIN BRINGS NO HERO AT A TRADE JOB (hr_party_join_bar): it took a seat, was never ready, and held the party's Start back.
-- LOCKS: hr_carry_on holds the party rows, its own heroes, its Storage key. A friend's hero, player row and play lock are TRIED, never waited for (two friends
--   pressing at once would cross): held elsewhere, that friend is `busy` and stays.
-- SECURITY: no verb, argument or grant. Another account's hero enters a hunt on this caller's press exactly where the party's Start already does it: seated by its
--   own accept, here within the last 75 seconds, ready by the same predicate. No gold, item or Blessing of the friend's is spent beyond what its own start packs.
-- EDGE: none.
-- REVERSIBLE: re-run 1132-storage-share.sql, 1203-tally-own-take.sql and 1238-party-join-with.sql (hr_party_join_bar), then the later files that restate them.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE FRIENDS A PLAN WOULD TAKE ──
create or replace function public.hr_carry_on_friends_of(p_uid uuid, p_heroes jsonb)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- CARRY-FRIENDS (1588-carry-on-with-friends.sql)
  with mine as (
    select distinct on (p.id) p.id as party, (h->>'slot')::int as slot, h->>'hunt' as hunt, p.leader_user, p.leader_slot
      from jsonb_array_elements(p_heroes) h
      join public.hunt_parties p on p.id = public.hr_hunt_party_of(p_uid, (h->>'slot')::int) and p.closed_at is null
     where h->>'state' = 'go'
       and not exists (select 1 from public.hunt_sessions s where s.instance_id = p.id and s.ended_at is null)
     order by p.id, (h->>'slot')::int)
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'name', public.hr_character_name(m.user_id, m.slot), 'seat', m.seat, 'with', x.slot,
           'go', coalesce(r.v->>'ok', 'false') = 'true', 'why', case when coalesce(r.v->>'ok', 'false') <> 'true' then coalesce(r.v->>'error', 'refused') end))
           order by x.party, m.seat), '[]'::jsonb)
    from mine x
    join public.hunt_party_members m on m.party_id = x.party and m.user_id <> p_uid
    cross join lateral (select public.hr_party_seat_ready(x.party, m.user_id, m.slot, x.hunt, p_uid, m.joined_at) as v) r
$fn$;
revoke all on function public.hr_carry_on_friends_of(uuid, jsonb) from public, anon, authenticated, service_role;

-- ── §2 THE FRIENDS A PRESS TAKES ──
create or replace function public.hr_carry_on_bring(p_uid uuid, p_friends jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- CARRY-FRIENDS (1588-carry-on-with-friends.sql)
declare
  v_f jsonb; v_out jsonb := '[]'::jsonb; v_pid uuid; v_hunt text; v_m record; v_r jsonb; v_hours int; v_why text;
begin
  for v_f in select f from jsonb_array_elements(coalesce(p_friends, '[]'::jsonb)) f loop
    v_why := v_f->>'why';
    if coalesce((v_f->>'go')::boolean, false) then
      begin
        v_pid := public.hr_hunt_party_of(p_uid, (v_f->>'with')::int);
        -- only behind an own hero that went in, into the hunt it opened
        select h.hunt_id into v_hunt from public.hunt_sessions h where h.instance_id = v_pid and h.user_id = p_uid and h.ended_at is null limit 1;
        select m.user_id, m.slot, m.joined_at into v_m from public.hunt_party_members m
         where m.party_id = v_pid and m.seat = (v_f->>'seat')::int and m.user_id <> p_uid;
        if v_hunt is null or v_m.user_id is null then raise exception using errcode = 'HRC88', message = 'stays'; end if;
        if not pg_try_advisory_xact_lock(hashtextextended(v_m.user_id::text || ':' || v_m.slot::text, 0))
           or not pg_try_advisory_xact_lock(public.hr_play_lock_key('account', v_m.user_id::text)) then
          raise exception using errcode = 'HRC88', message = 'busy'; end if;
        perform 1 from public.player_state ps where ps.user_id = v_m.user_id and ps.slot = v_m.slot for update skip locked;
        if not found then raise exception using errcode = 'HRC88', message = 'busy'; end if;
        v_r := public.hr_party_seat_ready(v_pid, v_m.user_id, v_m.slot, v_hunt, p_uid, v_m.joined_at);
        if coalesce(v_r->>'ok', 'false') = 'true' then
          select h.hours_limit into v_hours from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot
           order by h.entered_at desc, h.id limit 1;
          v_r := public.hr_hunt_enter_for(v_m.user_id, v_m.slot, v_hunt, public.hr_hunt_saved_bag(v_m.user_id, v_m.slot),
                                          public.hr_hunt_active_set(v_m.user_id, v_m.slot), v_hours);
        end if;
        if coalesce(v_r->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC88', message = coalesce(v_r->>'error', 'refused'); end if;
        v_out := v_out || jsonb_build_array(v_f || jsonb_build_object('went', true));
        continue;
      exception when sqlstate 'HRC88' or sqlstate 'HRJ01' then
        v_why := sqlerrm;
      end;
    end if;
    v_out := v_out || jsonb_build_array(v_f || jsonb_build_object('go', false, 'why', coalesce(v_why, 'refused')));
  end loop;
  return v_out;
end $fn$;
revoke all on function public.hr_carry_on_bring(uuid, jsonb) from public, anon, authenticated, service_role;

-- ── §3 THE PLAN AND THE PRESS (spliced; a line that moved refuses) ──
do $mig$
declare
  c_lead constant text := $o$      if v_p.leader_user <> p_uid
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then$o$;
  c_lead_n constant text := $n$      -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a leader who is away is not waited for; the press takes the lead.
      if v_p.leader_user <> p_uid
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null)
         and not coalesce((select public.hr_party_away(m.user_id, m.slot, m.joined_at) from public.hunt_party_members m
                            where m.party_id = v_party and m.user_id = v_p.leader_user and m.slot = v_p.leader_slot), false) then$n$;
  c_plan constant text := $o$  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold,$o$;
  c_plan_n constant text := $n$  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold, 'friends', public.hr_carry_on_friends_of(p_uid, v_heroes),$n$;
  c_go constant text := $o$'error', 'nothing_to_carry_on', 'plan', v_plan)); end if;
$o$;
  c_go_n constant text := $n$'error', 'nothing_to_carry_on', 'plan', v_plan)); end if;
  -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a party whose leader is away is led by the first hero of this press that goes. One whose leader came back
  -- while the plan was read moved: the player reads the plan again.
  for v_id, v_slot in
    select distinct on (p.id) p.id, (h->>'slot')::int from jsonb_array_elements(v_plan->'heroes') h
      join public.hunt_parties p on p.id = public.hr_hunt_party_of(v_uid, (h->>'slot')::int)
     where h->>'state' = 'go' and p.leader_user <> v_uid
       and not exists (select 1 from public.hunt_sessions s where s.instance_id = p.id and s.ended_at is null)
     order by p.id, (h->>'slot')::int loop
    if not public.hr_party_lead_pass(v_id, public.hr_party_away_after(), v_uid, v_slot) then
      return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'quote_changed', 'plan', v_plan)); end if;
  end loop;
$n$;
  c_end constant text := $o$  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out);$o$;
  c_end_n constant text := $n$  -- CARRY-FRIENDS: ...then the friends' seats that are here and ready, into the hunt this press opened.
  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out, 'friends', public.hr_carry_on_bring(v_uid, v_plan->'friends'));$n$;
  v_def text; r record;
begin
  v_def := replace(pg_get_functiondef('public.hr_carry_on_plan_of(uuid,integer[])'::regprocedure), chr(13), '');
  if strpos(v_def, 'CARRY-FRIENDS') = 0 then
    for r in select * from (values (c_lead), (c_plan)) q(line) loop
      if (length(v_def) - length(replace(v_def, r.line, ''))) <> length(r.line) then
        raise exception 'PIN: hr_carry_on_plan_of no longer holds the line this file moves (%); re-derive', left(r.line, 80); end if;
    end loop;
    execute replace(replace(v_def, c_lead, c_lead_n), c_plan, c_plan_n);
  end if;
  v_def := replace(pg_get_functiondef('public.hr_carry_on(integer[],bigint,uuid)'::regprocedure), chr(13), '');
  if strpos(v_def, 'CARRY-FRIENDS') = 0 then
    for r in select * from (values (c_go), (c_end)) q(line) loop
      if (length(v_def) - length(replace(v_def, r.line, ''))) <> length(r.line) then
        raise exception 'PIN: hr_carry_on no longer holds the line this file moves (%); re-derive', left(r.line, 80); end if;
    end loop;
    execute replace(replace(v_def, c_go, c_go_n), c_end, c_end_n);
  end if;
end $mig$;

-- ── §4 A JOIN BRINGS NO HERO AT A TRADE JOB ──
do $mig$
declare v_src text := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_party_join_bar(uuid,integer,uuid)'));
begin
  if v_src is null then raise exception 'PIN: hr_party_join_bar is missing'; end if;
  if md5(v_src) is distinct from 'cf335ca62b38b574790b7fa59dfb1e7a' and position('CARRY-FRIENDS' in v_src) = 0 then
    raise exception 'PIN: hr_party_join_bar is neither the image this file was written over nor its own: md5 % - re-derive', md5(v_src); end if;
end $mig$;
create or replace function public.hr_party_join_bar(p_user uuid, p_slot integer, p_party uuid)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
-- PARTY-JOIN-WITH (1238-party-join-with.sql)
declare v_own uuid;
begin
  if exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null) then return 'hunt_open'; end if;
  v_own := public.hr_hunt_party_of(p_user, p_slot);
  if v_own = p_party then return 'already_member'; end if;
  if v_own is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_own and m.user_id <> p_user) then
    return 'already_in_party'; end if;
  -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a hero at a trade job starts no hunt (1080), so its seat would hold the party in town.
  if exists (select 1 from public.trade_jobs j where j.user_id = p_user and j.slot = p_slot and j.settled_at is null) then return 'trade_job_open'; end if;
  return null;
end $fn$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- The rules that need a hunt are tests/carry-on.mjs CO-FRIENDS (a full world); here: no friend in a plan with no party, nothing granted, the job rule.
do $chk$
declare v_u uuid := gen_random_uuid(); v_kind text; v_fn text;
begin
  if public.hr_carry_on_friends_of(v_u, '[{"slot":0,"state":"go","hunt":"mill_cellar"}]'::jsonb) <> '[]'::jsonb then
    raise exception 'carry-friends §5: a hero in no party has friends to take'; end if;
  if public.hr_carry_on_bring(v_u, '[{"name":"X","seat":1,"with":0,"go":true}]'::jsonb) <> '[{"go":false,"why":"stays","name":"X","seat":1,"with":0}]'::jsonb then
    raise exception 'carry-friends §5: a seat of no party was taken: %', public.hr_carry_on_bring(v_u, '[{"name":"X","seat":1,"with":0,"go":true}]'::jsonb); end if;
  foreach v_fn in array array['public.hr_carry_on_friends_of(uuid,jsonb)', 'public.hr_carry_on_bring(uuid,jsonb)'] loop
    if has_function_privilege('authenticated', v_fn, 'execute') then raise exception 'carry-friends §5: % is client-executable', v_fn; end if;
  end loop;
  select k.kind into v_kind from public.hr_trade_kinds k where k.trade = 'mining' and k.stage = 'gather' order by k.kind limit 1;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    if public.hr_party_join_bar(v_u, 0, gen_random_uuid()) is not null then raise exception 'carry-friends §5: an idle hero may not join'; end if;
    insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      values (v_u, 0, gen_random_uuid(), 'ore_b0', v_kind, 'mining', 'copper_ore', 0, 1, 1, 10, 0, '{}'::jsonb, '{"bag":{},"storage":{}}'::jsonb, 1, now(), now() + interval '1 hour');
    if public.hr_party_join_bar(v_u, 0, gen_random_uuid()) is distinct from 'trade_job_open' then raise exception 'carry-friends §5: a hero at a job takes a seat'; end if;
    raise exception using errcode = 'HR588', message = 'carry-friends self-check complete - rolling back';
  exception when sqlstate 'HR588' then null;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'carry-friends §5: the probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1588-carry-on-with-friends: all green';
end $chk$;
