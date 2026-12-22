-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1587-friends-stay-grouped.sql — TWO FRIENDS ARE STILL A PARTY THE NEXT DAY.
--
-- STATUS: supabase/migration-notes/1587-friends-stay-grouped.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-189.
-- ORDER: after 1388-own-party-stays.sql (hr_hunt_party_sweep) and 1531-own-party-stamina.sql (hr_hunt_party_view), both spliced in place.
--
-- THE GAP (play report 2026-12-22, two friends): a seat unseen for ten minutes is swept, so two friends who logged off for the night woke up in no party and
-- began again with a friend request's worth of presses: invite, wait, accept, pick the ground.
-- THE RULE.
--   §1 hr_party_seat_keep_of(party, account), how long an unseen seat stays: 30 days in a party of one account's heroes (1388, unchanged); 48 HOURS where the
--      account is a friend of another account seated there; ten minutes among strangers (unchanged).
--   §2 THE LEAD NEVER WAITS ON AN EMPTY CHAIR: hr_party_lead_pass hands the lead of a party in town from an account that is away to a FRIEND OF THAT LEADER
--      who is here (hr_party_lead_heir: an accepted friend, no block either way), never to a stranger. The sweep does it after the same ten minutes that used
--      to cost the leader the seat. A Carry on (1588-carry-on-with-friends.sql) does it at once.
--      THE PARTY KEEPS ITS RISK: a new leader whose own Risk is higher takes the old leader's with the lead; one whose Risk is lower keeps it.
--      EVERY SEAT HEARS IT: `lead` to the new leader, `led` (who leads now) to every other player's hero, the old leader's too.
--   §3 the sweep and the party view read §1.
--   §4 a `led` notice and 1588's `brought` stand for 48 hours, not one: the player they are for is often away.
-- SECURITY: no verb, argument or grant. A leader's crown moves without the leader's word, only while the leader is away, its party is in town and a friend
--   of its own is there to take it. Among strangers nothing passes: an unseen leader's seat goes after ten minutes, as before (a leader kept 48 hours beside a
--   friend who is away too holds a stranger's Start until that stranger leaves). A kept seat fills one of the four for up to 48 hours.
-- COST: the sweep reads friend_links once a stale seat; the view only for a seat that is away.
-- EDGE: none.
-- REVERSIBLE: re-run 1388-own-party-stays.sql; put interval '1 hour' back for hr_party_notice_keep(...) in hr_party_notice and hr_party_notices_view; in hr_hunt_party_view put hr_party_seat_keep() back for hr_party_seat_keep_of(...).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 HOW LONG AN UNSEEN SEAT STAYS ──
create or replace function public.hr_party_seat_keep_of(p_party uuid, p_user uuid)
returns interval language sql stable set search_path = public, pg_catalog as $fn$
  -- FRIENDS-STAY (1587-friends-stay-grouped.sql)
  select case
    when public.hr_party_is_own(p_party, p_user) then interval '30 days'
    when exists (select 1 from public.hunt_party_members m
                  where m.party_id = p_party and m.user_id <> p_user and public.hr_social_friends(p_user, m.user_id)) then interval '48 hours'
    else public.hr_party_seat_keep() end
$fn$;
revoke all on function public.hr_party_seat_keep_of(uuid, uuid) from public, anon, authenticated, service_role;

-- ── §2 THE LEAD PASSES FROM A LEADER WHO IS AWAY ──
-- Who may take it: the leader's accepted friend, with no block either way.
create or replace function public.hr_party_lead_heir(p_leader uuid, p_user uuid)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- FRIENDS-STAY (1587-friends-stay-grouped.sql)
  select p_leader <> p_user and public.hr_social_friends(p_leader, p_user) and not public.hr_social_blocked(p_leader, p_user)
$fn$;
revoke all on function public.hr_party_lead_heir(uuid, uuid) from public, anon, authenticated, service_role;

-- The Risk a hunt plays when this hero leads it, as hr_danger_freeze reads it: a boss room's pick, a Danger ground's plan or default; null where none stands.
create or replace function public.hr_hero_risk_for(p_user uuid, p_slot integer, p_hunt text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- FRIENDS-STAY (1587-friends-stay-grouped.sql)
  select coalesce(public.hr_room_risk_of(p_user, p_slot, p_hunt),
    case when exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt) then
      coalesce((select hp.risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot),
               (select r.default_risk from public.hr_danger_rules r where r.id)) end)
$fn$;
revoke all on function public.hr_hero_risk_for(uuid, integer, text) from public, anon, authenticated, service_role;

-- To the seat named, or (p_user null) the first friend's seat that is here. Never while the party hunts, never from an account that is here. The caller holds
-- the party's row or takes it here.
create or replace function public.hr_party_lead_pass(p_party uuid, p_after interval, p_user uuid default null, p_slot integer default null)
returns boolean language plpgsql set search_path = public, pg_catalog as $fn$
-- FRIENDS-STAY (1587-friends-stay-grouped.sql)
declare v_p public.hunt_parties%rowtype; v_from record; v_to record; v_m record; v_risk text; v_room text; v_default text;
begin
  select * into v_p from public.hunt_parties where id = p_party and closed_at is null for update;
  if not found or exists (select 1 from public.hunt_sessions h where h.instance_id = p_party and h.ended_at is null) then return false; end if;
  select m.user_id, m.slot, m.joined_at into v_from from public.hunt_party_members m
   where m.party_id = p_party and m.user_id = v_p.leader_user and m.slot = v_p.leader_slot;
  if v_from.user_id is null or public.hr_party_last_seen(v_from.user_id, v_from.joined_at) > now() - p_after then return false; end if;
  select m.user_id, m.slot into v_to from public.hunt_party_members m
   where m.party_id = p_party and public.hr_party_lead_heir(v_from.user_id, m.user_id) and (p_user is null or (m.user_id = p_user and m.slot = p_slot))
     and public.hr_party_last_seen(m.user_id, m.joined_at) > now() - public.hr_party_away_after()
   order by m.seat limit 1;
  if v_to.user_id is null then return false; end if;
  update public.hunt_parties set leader_user = v_to.user_id, leader_slot = v_to.slot, lead_pin_user = null, lead_pin_slot = null where id = p_party;
  -- THE PARTY KEEPS ITS RISK: never above the old leader's, on the plan every ground reads and on this ground's own room.
  select r.default_risk into v_default from public.hr_danger_rules r where r.id;
  select f.risk into v_risk
    from (select coalesce((select hp.risk from public.hero_plans hp where hp.user_id = v_from.user_id and hp.slot = v_from.slot), v_default) as risk) f
    join public.hr_danger_stances fs on fs.risk = f.risk
    join public.hr_danger_stances ts on ts.risk = coalesce((select hp.risk from public.hero_plans hp where hp.user_id = v_to.user_id and hp.slot = v_to.slot), v_default)
   where ts.rank > fs.rank;
  if v_risk is not null then
    insert into public.hero_plans as hp (user_id, slot, risk) values (v_to.user_id, v_to.slot, v_risk)
      on conflict (user_id, slot) do update set risk = excluded.risk; end if;
  select fs.risk into v_room from public.hr_danger_stances fs, public.hr_danger_stances ts
   where fs.risk = public.hr_room_risk_of(v_from.user_id, v_from.slot, v_p.hunt_id) and ts.risk = public.hr_room_risk_of(v_to.user_id, v_to.slot, v_p.hunt_id)
     and ts.rank > fs.rank;
  if v_room is not null then
    insert into public.hero_plans as hp (user_id, slot, room_risk) values (v_to.user_id, v_to.slot, jsonb_build_object(v_p.hunt_id, v_room))
      on conflict (user_id, slot) do update set room_risk = coalesce(hp.room_risk, '{}'::jsonb) || excluded.room_risk; end if;
  if v_risk is not null or v_room is not null then
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_to.user_id and slot = v_to.slot; end if;
  perform public.hr_party_notice(v_to.user_id, v_to.slot, 'lead', v_from.user_id, v_from.slot);
  for v_m in select m.user_id, m.slot from public.hunt_party_members m where m.party_id = p_party and m.user_id <> v_to.user_id order by m.seat loop
    perform public.hr_party_notice(v_m.user_id, v_m.slot, 'led', v_to.user_id, v_to.slot);
  end loop;
  return true;
end $fn$;
revoke all on function public.hr_party_lead_pass(uuid, interval, uuid, integer) from public, anon, authenticated, service_role;

-- ── §3 THE SWEEP AND THE VIEW READ THEM (spliced: each body is large and held by later files; a line that moved refuses) ──
do $mig$
declare
  c_scan constant text := $o$<= now() - case when public.hr_party_is_own(m.party_id, m.user_id) then c_own_keep else public.hr_party_seat_keep() end$o$;
  c_scan_n constant text := $n$<= now() - public.hr_party_seat_keep_of(m.party_id, m.user_id)   -- FRIENDS-STAY (1587-friends-stay-grouped.sql)$n$;
  c_lock constant text := $o$<= now() - case when v_own then c_own_keep else public.hr_party_seat_keep() end;$o$;
  c_lock_n constant text := $n$<= now() - public.hr_party_seat_keep_of(m.party_id, m.user_id);$n$;
  c_decl constant text := $o$  c_own_keep constant interval := interval '30 days';
$o$;
  c_pass constant text := $o$  -- PARTY-ALONE: every party alone now closes:$o$;
  c_pass_n constant text := $n$  -- FRIENDS-STAY: a party in town whose leader is away past the ten minutes is led by a friend of its own who is here. Skip-locked: a verb in flight wins.
  for v_l in
    select p.id from public.hunt_parties p
      join public.hunt_party_members m on m.party_id = p.id and m.user_id = p.leader_user and m.slot = p.leader_slot
     where p.closed_at is null and public.hr_party_last_seen(m.user_id, m.joined_at) <= now() - public.hr_party_seat_keep()
       and exists (select 1 from public.hunt_party_members o where o.party_id = p.id and public.hr_party_lead_heir(m.user_id, o.user_id)
                      and public.hr_party_last_seen(o.user_id, o.joined_at) > now() - public.hr_party_away_after())
     order by p.created_at, p.id
     limit greatest(0, least(coalesce(p_limit, 200), 1000))
  loop
    perform 1 from public.hunt_parties where id = v_l.id and closed_at is null for update skip locked;
    continue when not found;
    if public.hr_party_lead_pass(v_l.id, public.hr_party_seat_keep()) then v_n := v_n + 1; end if;
  end loop;
  -- PARTY-ALONE: every party alone now closes:$n$;
  c_view constant text := $o$+ public.hr_party_seat_keep() - now())$o$;
  c_view_n constant text := $n$+ public.hr_party_seat_keep_of(v_pid, v_r.user_id) - now())$n$;
  v_def text; r record;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_party_sweep(integer)'::regprocedure), chr(13), '');
  if strpos(v_def, 'FRIENDS-STAY') = 0 then
    for r in select * from (values (c_scan), (c_lock), (c_decl), (c_pass)) q(line) loop
      if (length(v_def) - length(replace(v_def, r.line, ''))) <> length(r.line) then
        raise exception 'PIN: hr_hunt_party_sweep no longer holds the line this file moves (%); re-derive', left(r.line, 80); end if;
    end loop;
    execute replace(replace(replace(replace(v_def, c_scan, c_scan_n), c_lock, c_lock_n), c_decl, ''), c_pass, c_pass_n);
  end if;
  v_def := replace(pg_get_functiondef('public.hr_hunt_party_view(uuid,integer)'::regprocedure), chr(13), '');
  if strpos(v_def, 'hr_party_seat_keep_of') = 0 then
    if (length(v_def) - length(replace(v_def, c_view, ''))) <> length(c_view) then
      raise exception 'PIN: hr_hunt_party_view no longer holds the seat clock this file moves; re-derive'; end if;
    execute replace(v_def, c_view, c_view_n);
  end if;
end $mig$;

-- ── §4 THE NOTICES: who leads now, and (1588) who took this hero hunting; each stands until its player is back ──
alter table public.party_notices drop constraint if exists party_notices_kind_check;
alter table public.party_notices add constraint party_notices_kind_check
  check (kind in ('declined', 'removed', 'disbanded', 'left', 'dropped', 'ground_warn', 'lead', 'room', 'led', 'brought'));
create or replace function public.hr_party_notice_keep(p_kind text)
returns interval language sql immutable set search_path = public, pg_catalog as $fn$
  -- FRIENDS-STAY (1587-friends-stay-grouped.sql)
  select case when p_kind in ('led', 'brought') then interval '48 hours' else interval '1 hour' end
$fn$;
revoke all on function public.hr_party_notice_keep(text) from public, anon, authenticated, service_role;
do $mig$
declare v_def text; r record;
begin
  for r in select * from (values
    ('public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)', $o$n.at <= now() - interval '1 hour'$o$, $n$n.at <= now() - public.hr_party_notice_keep(n.kind)$n$),
    ('public.hr_party_notices_view(uuid,integer)', $o$n.at > now() - interval '1 hour'$o$, $n$n.at > now() - public.hr_party_notice_keep(n.kind)$n$)) q(sig, line, into_line) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    continue when strpos(v_def, 'hr_party_notice_keep(') > 0;
    if (length(v_def) - length(replace(v_def, r.line, ''))) <> length(r.line) then
      raise exception 'PIN: % no longer holds the notice clock this file moves; re-derive', r.sig; end if;
    execute replace(v_def, r.line, r.into_line);
  end loop;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) friends unseen for a night keep both seats, strangers lose theirs; (b) the view's clock is the 48 hours; (c) the friend who is back leads after the sweep
-- on the old leader's Risk, both are told, a stranger never leads, and the one who is here never loses the lead; (d) 49 hours ends it.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000015871'; v_b constant uuid := '000000c0-0000-4000-a000-000000015872'; v_pid uuid; v jsonb; v_u uuid;
begin
  begin
    foreach v_u in array array[v_a, v_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.player_state (user_id, slot) values (v_u, 0);
      insert into public.social_presence (user_id, slot, seen_at) values (v_u, 0, now() - interval '9 hours');
    end loop;
    v_pid := public.hr_party_open(v_a, 0);
    perform public.hr_party_seat_into(v_pid, v_b, 0);
    update public.hunt_party_members set joined_at = now() - interval '10 hours' where party_id = v_pid;
    if public.hr_party_seat_keep_of(v_pid, v_b) <> public.hr_party_seat_keep() then raise exception 'friends-stay §5(a): a stranger''s seat is kept %', public.hr_party_seat_keep_of(v_pid, v_b); end if;
    insert into public.friend_links (user_lo, user_hi) values (least(v_a, v_b), greatest(v_a, v_b));
    perform public.hr_hunt_party_sweep(1000);
    if (select count(*) from public.hunt_party_members where party_id = v_pid) <> 2 then raise exception 'friends-stay §5(a): a night broke up two friends'; end if;
    v := (select m from jsonb_array_elements(public.hr_hunt_party_view(v_a, 0)->'members') m where (m->>'seat')::int = 1);
    if (v->>'seat_ms')::bigint not between 38 * 3600000::bigint and 39 * 3600000::bigint then raise exception 'friends-stay §5(b): the clock reads %', v->'seat_ms'; end if;
    update public.social_presence set seen_at = now() where user_id = v_b;
    insert into public.hero_plans (user_id, slot, risk) values (v_a, 0, 'steady'), (v_b, 0, 'bold') on conflict (user_id, slot) do update set risk = excluded.risk;
    delete from public.friend_links where user_lo = least(v_a, v_b) and user_hi = greatest(v_a, v_b);
    if public.hr_party_lead_pass(v_pid, public.hr_party_away_after(), v_b, 0) then raise exception 'friends-stay §5(c): a stranger took the lead'; end if;
    insert into public.friend_links (user_lo, user_hi) values (least(v_a, v_b), greatest(v_a, v_b));
    perform public.hr_hunt_party_sweep(1000);
    if (select risk from public.hero_plans where user_id = v_b and slot = 0) is distinct from 'steady' then raise exception 'friends-stay §5(c): the pass raised the party''s Risk'; end if;
    if not exists (select 1 from public.party_notices where user_id = v_a and kind = 'led') then raise exception 'friends-stay §5(c): the old leader was not told'; end if;
    if (select leader_user from public.hunt_parties where id = v_pid) <> v_b then raise exception 'friends-stay §5(c): the friend who is back does not lead'; end if;
    if not exists (select 1 from public.party_notices where user_id = v_b and kind = 'lead') then raise exception 'friends-stay §5(c): the new leader was not told'; end if;
    update public.social_presence set seen_at = now() where user_id = v_a;
    if public.hr_party_lead_pass(v_pid, public.hr_party_away_after(), v_a, 0) then raise exception 'friends-stay §5(c): a leader who is here lost the lead'; end if;
    update public.social_presence set seen_at = now() - interval '49 hours' where user_id in (v_a, v_b);
    update public.hunt_party_members set joined_at = now() - interval '50 hours' where party_id = v_pid;
    perform public.hr_hunt_party_sweep(1000);
    if exists (select 1 from public.hunt_party_members where party_id = v_pid) then raise exception 'friends-stay §5(d): the seats stand after 49 hours'; end if;
    raise exception using errcode = 'HR587', message = 'friends-stay self-check complete - rolling back';
  exception when sqlstate 'HR587' then null;
  end;
  if exists (select 1 from auth.users where id in (v_a, v_b)) then raise exception 'friends-stay §5: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1587-friends-stay-grouped: all green';
end $chk$;
