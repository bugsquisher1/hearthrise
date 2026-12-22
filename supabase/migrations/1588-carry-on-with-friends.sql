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
--      ITS PLAYER'S OWN WORD STANDS (hr_carry_on_friend_stays): a hero whose player took it out by hand (Leave or a change of ground, not a removal) stays, as an
--      own hero taken out by hand does, until it hunts with this party again or takes a new seat; so does one whose player blocked the presser or is
--      blocked (`stays`, nothing more is said).
--      NO HERO IS WALKED INTO A HUNT THAT CAN KILL IT unless its own Risk can kill too and its last hunt did not (`bold_own`): a death costs XP, and only its
--      own press buys the Blessings back. It goes in with its own Carry on.
--   §3 A FRIEND'S PRESS WHILE THE LEADER IS AWAY starts the party's hunt: the lead passes to that hero (hr_party_lead_pass) in the same step that sends it
--      in, so a hero that cannot go takes nothing. A stranger's press, and any press while the leader is here, answers party_leader. The plan asks the play
--      cap as the door does, and names the Risk the hunt will play when the press takes the lead (`risk`, never above the old leader's).
--   §3b WHO STARTED IT: hunt_sessions.started_by_user/_slot, on a hero another account's press sent in (this one or a party's Start), and the hero brought in by
--      a Carry on hears who and where (the `brought` notice), and that the ground is above its Level where it is (`ground_warn`, as a leader's pick says it).
--   §4 A JOIN BRINGS NO HERO AT A TRADE JOB (hr_party_join_bar): it took a seat, was never ready, and held the party's Start back.
-- LOCKS: hr_carry_on holds the party rows, its own heroes, its Storage key. A friend's hero, player row and play lock are TRIED, never waited for (two friends
--   pressing at once would cross): held elsewhere, that friend is `busy` and stays.
-- SECURITY: no verb, argument or grant. Another account's hero enters a hunt on this caller's press exactly where the party's Start already does it: seated by its
--   own accept, here within the last 75 seconds (the account, not that hero: a player at one hero is there for the others, as Start has it), ready by the same
--   predicate. No gold and no Blessing of the friend's is spent. The hunt plays its leader's Risk (hr_danger_freeze), so a friend who falls back when hurt is
--   never taken into one that does not.
-- EDGE: none.
-- REVERSIBLE: drop the two columns with their constraint; take the started_by line out of hr_hunt_party_start; re-run 1132-storage-share.sql, 1203-tally-own-take.sql and 1238-party-join-with.sql (hr_party_join_bar), then the later files that restate them.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 WHO STARTED A HERO'S HUNT, where another account's press did (null: its own) ──
alter table public.hunt_sessions add column if not exists started_by_user uuid;
alter table public.hunt_sessions add column if not exists started_by_slot integer;
alter table public.hunt_sessions drop constraint if exists hunt_sessions_started_by_ck;
alter table public.hunt_sessions add constraint hunt_sessions_started_by_ck
  check ((started_by_user is null) = (started_by_slot is null) and (started_by_slot is null or started_by_slot between 0 and 5));
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hunt_sessions', 'started_by_user', 'clear', 'no', '{started_by_slot}', '{}', 'Whose press started a hero''s hunt, on that hero''s hunt. Cleared.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §1 THE FRIENDS A PLAN WOULD TAKE ──
-- The Risk a party's hunt plays when this account's press starts it: the leader's; where the press takes the lead, never above it (hr_party_lead_pass).
create or replace function public.hr_carry_on_risk_of(p_party uuid, p_uid uuid, p_hunt text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- CARRY-FRIENDS (1588-carry-on-with-friends.sql)
  select s.risk from public.hunt_parties p
    cross join lateral (
      select public.hr_hero_risk_for(p.leader_user, p.leader_slot, p_hunt) as risk
      union all
      select public.hr_hero_risk_for(p_uid, (select min(m.slot) from public.hunt_party_members m where m.party_id = p.id and m.user_id = p_uid), p_hunt)
       where p.leader_user <> p_uid) q
    join public.hr_danger_stances s on s.risk = q.risk
   where p.id = p_party order by s.rank limit 1
$fn$;
revoke all on function public.hr_carry_on_risk_of(uuid, uuid, text) from public, anon, authenticated, service_role;

-- Why a friend's hero that is ready is not taken all the same; null: it may be.
create or replace function public.hr_carry_on_friend_stays(p_uid uuid, p_party uuid, p_user uuid, p_slot integer, p_joined timestamptz, p_hunt text, p_risk text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- CARRY-FRIENDS (1588-carry-on-with-friends.sql)
  select case
    when public.hr_social_blocked(p_uid, p_user) then 'stays'
    when exists (select 1 from (select h.end_reason, h.ended_at, h.removed_by_user from public.hunt_sessions h
                                 where h.user_id = p_user and h.slot = p_slot and h.instance_id = p_party order by h.entered_at desc, h.id limit 1) x
                  where x.end_reason in ('left', 'changed') and x.removed_by_user is null and x.ended_at >= p_joined) then 'stays'
    when exists (select 1 from public.hr_danger_stances s where s.risk = p_risk and not s.break_off)
     and (not exists (select 1 from public.hr_danger_stances s where s.risk = public.hr_hero_risk_for(p_user, p_slot, p_hunt) and not s.break_off)
          or (select h.end_reason from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot order by h.entered_at desc, h.id limit 1) = 'died')
      then 'bold_own' end
$fn$;
revoke all on function public.hr_carry_on_friend_stays(uuid, uuid, uuid, integer, timestamptz, text, text) from public, anon, authenticated, service_role;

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
           'go', w.why is null, 'why', w.why))
           order by x.party, m.seat), '[]'::jsonb)
    from mine x
    join public.hunt_party_members m on m.party_id = x.party and m.user_id <> p_uid
    cross join lateral (select public.hr_party_seat_ready(x.party, m.user_id, m.slot, x.hunt, p_uid, m.joined_at) as v) r
    cross join lateral (select case when coalesce(r.v->>'ok', 'false') <> 'true' then coalesce(r.v->>'error', 'refused')
                                    else public.hr_carry_on_friend_stays(p_uid, x.party, m.user_id, m.slot, m.joined_at, x.hunt,
                                                                         public.hr_carry_on_risk_of(x.party, p_uid, x.hunt)) end as why) w
$fn$;
revoke all on function public.hr_carry_on_friends_of(uuid, jsonb) from public, anon, authenticated, service_role;

-- ── §2 THE FRIENDS A PRESS TAKES ──
create or replace function public.hr_carry_on_bring(p_uid uuid, p_friends jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- CARRY-FRIENDS (1588-carry-on-with-friends.sql)
declare
  v_f jsonb; v_out jsonb := '[]'::jsonb; v_pid uuid; v_hunt text; v_m record; v_r jsonb; v_hours int; v_why text; v_risk text;
begin
  for v_f in select f from jsonb_array_elements(coalesce(p_friends, '[]'::jsonb)) f loop
    v_why := v_f->>'why';
    if coalesce((v_f->>'go')::boolean, false) then
      begin
        v_pid := public.hr_hunt_party_of(p_uid, (v_f->>'with')::int);
        -- only behind an own hero that went in, into the hunt it opened
        select h.hunt_id, coalesce(i.room_risk, i.risk) into v_hunt, v_risk from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id
         where h.instance_id = v_pid and h.user_id = p_uid and h.ended_at is null limit 1;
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
          -- (asked again under the locks, of the Risk the hunt froze)
          v_why := public.hr_carry_on_friend_stays(p_uid, v_pid, v_m.user_id, v_m.slot, v_m.joined_at, v_hunt, v_risk);
          if v_why is not null then raise exception using errcode = 'HRC88', message = v_why; end if;
          select h.hours_limit into v_hours from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot
           order by h.entered_at desc, h.id limit 1;
          v_r := public.hr_hunt_enter_for(v_m.user_id, v_m.slot, v_hunt, public.hr_hunt_saved_bag(v_m.user_id, v_m.slot),
                                          public.hr_hunt_active_set(v_m.user_id, v_m.slot), v_hours);
        end if;
        if coalesce(v_r->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRC88', message = coalesce(v_r->>'error', 'refused'); end if;
        update public.hunt_sessions set started_by_user = p_uid, started_by_slot = (v_f->>'with')::int where id = (v_r->>'session_id')::uuid;
        perform public.hr_party_notice(v_m.user_id, v_m.slot, 'brought', p_uid, (v_f->>'with')::int, v_hunt);
        -- ...and, under the ground's Level, what a leader's pick tells it (hr_hunt_party_warn): a warning, never a refusal.
        if public.hr_level_of(v_m.user_id, v_m.slot) < (select h.band_min from public.hr_hunts h where h.hunt_id = v_hunt) then
          perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', p_uid, (v_f->>'with')::int, v_hunt, v_risk); end if;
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
  c_lead_n constant text := $n$      -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a friend who is away is not waited for; the press takes the lead.
      if v_p.leader_user <> p_uid
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null)
         and not coalesce((select public.hr_party_lead_heir(m.user_id, p_uid) and public.hr_party_away(m.user_id, m.slot, m.joined_at) from public.hunt_party_members m
                            where m.party_id = v_party and m.user_id = v_p.leader_user and m.slot = v_p.leader_slot), false) then$n$;
  c_plan constant text := $o$  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold,$o$;
  c_plan_n constant text := $n$  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold, 'friends', public.hr_carry_on_friends_of(p_uid, v_heroes),$n$;
  c_door constant text := $o$      v_r := public.hr_hunt_enter_check(p_uid, v_st.slot, v_hunt, '[]'::jsonb, v_preset, v_hours);
$o$;
  c_door_n constant text := $n$      v_r := public.hr_hunt_enter_check(p_uid, v_st.slot, v_hunt, '[]'::jsonb, v_preset, v_hours);
      -- CARRY-FRIENDS: ...then the play cap, as the door asks it.
      if v_r is null and not public.hr_playing(p_uid, v_st.slot) then v_r := public.hr_play_refusal(p_uid, v_st.slot, null); end if;
$n$;
  c_risk constant text := $o$      'after', v_st.after_choice)));$o$;
  c_risk_n constant text := $n$      'risk', case when v_why is null and v_p.leader_user <> p_uid
                        and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null)
                   then public.hr_carry_on_risk_of(v_party, p_uid, v_hunt) end,
      'after', v_st.after_choice)));$n$;
  c_enter constant text := $o$      v_bag := public.hr_hunt_saved_bag(v_uid, v_slot);
$o$;
  c_enter_n constant text := $n$      -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a party whose leader is away is led by the hero that goes in now, a friend of that leader. Inside this
      -- hero's own step: one the door refuses below leaves the lead where it was. The leader came back since the plan was read: it waits for that leader.
      v_id := public.hr_hunt_party_of(v_uid, v_slot);
      if exists (select 1 from public.hunt_parties p where p.id = v_id and p.leader_user <> v_uid)
         and not exists (select 1 from public.hunt_sessions s where s.instance_id = v_id and s.ended_at is null)
         and not public.hr_party_lead_pass(v_id, public.hr_party_away_after(), v_uid, v_slot) then
        raise exception using errcode = 'HRC70', message = 'party_leader'; end if;
      v_bag := public.hr_hunt_saved_bag(v_uid, v_slot);
$n$;
  c_end constant text := $o$  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out);$o$;
  c_end_n constant text := $n$  -- CARRY-FRIENDS: ...then the friends' seats that are here and ready, into the hunt this press opened.
  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out, 'friends', public.hr_carry_on_bring(v_uid, v_plan->'friends'));$n$;
  c_start constant text := $o$      if coalesce(v_r->>'ok', 'false') = 'true' then v_n := v_n + 1;$o$;
  c_start_n constant text := $n$      -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): whose press sent another account's hero.
      if coalesce(v_r->>'ok', 'false') = 'true' and v_m.user_id <> v_uid then
        update public.hunt_sessions set started_by_user = v_uid, started_by_slot = p_slot where id = (v_r->>'session_id')::uuid; end if;
$n$;
  v_def text; r record;
begin
  v_def := replace(pg_get_functiondef('public.hr_carry_on_plan_of(uuid,integer[])'::regprocedure), chr(13), '');
  if strpos(v_def, 'CARRY-FRIENDS') = 0 then
    for r in select * from (values (c_lead), (c_plan), (c_door), (c_risk)) q(line) loop
      if (length(v_def) - length(replace(v_def, r.line, ''))) <> length(r.line) then
        raise exception 'PIN: hr_carry_on_plan_of no longer holds the line this file moves (%); re-derive', left(r.line, 80); end if;
    end loop;
    execute replace(replace(replace(replace(v_def, c_lead, c_lead_n), c_plan, c_plan_n), c_door, c_door_n), c_risk, c_risk_n);
  end if;
  v_def := replace(pg_get_functiondef('public.hr_carry_on(integer[],bigint,uuid)'::regprocedure), chr(13), '');
  if strpos(v_def, 'CARRY-FRIENDS') = 0 then
    for r in select * from (values (c_enter), (c_end)) q(line) loop
      if (length(v_def) - length(replace(v_def, r.line, ''))) <> length(r.line) then
        raise exception 'PIN: hr_carry_on no longer holds the line this file moves (%); re-derive', left(r.line, 80); end if;
    end loop;
    execute replace(replace(v_def, c_enter, c_enter_n), c_end, c_end_n);
  end if;
  -- §3b A PARTY'S START writes whose press it was on every hero of another account it sends in.
  v_def := replace(pg_get_functiondef('public.hr_hunt_party_start(integer,text,uuid)'::regprocedure), chr(13), '');
  if strpos(v_def, 'CARRY-FRIENDS') = 0 then
    if (length(v_def) - length(replace(v_def, c_start, ''))) <> length(c_start) then
      raise exception 'PIN: hr_hunt_party_start no longer holds the line this file moves; re-derive'; end if;
    execute replace(v_def, c_start, c_start_n || c_start);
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
  foreach v_fn in array array['public.hr_carry_on_friends_of(uuid,jsonb)', 'public.hr_carry_on_bring(uuid,jsonb)', 'public.hr_carry_on_risk_of(uuid,uuid,text)',
                               'public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)'] loop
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
