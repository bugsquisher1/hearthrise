-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2200-death-why.sql — WHY A HERO DIED: THE FACTS OF ITS HUNT (Tyler, 2026-12-24: "Why did we die?")
--
-- STATUS: supabase/migration-notes/2200-death-why.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-310.
--
-- hr_death_facts(session): asked when a player presses the button on a hunt report, never in the envelope. For the caller's own hunt: who was in the
--   party when the last hero died, each one's Level, bar, worn tiers and what its bar waited on (hunt_session_tally.report, which every settle already
--   writes), the monster and the Danger step. src/core/hunt/why-died.js reads the cause from them. A read: nothing is stored or spent.
--   Another account's hero: its report only while the caller is still in that party or once both hunts have ended together (a report grows until its
--   hunt ends, so a former mate would read on), and that it was short of GOLD reads as short of stock.
-- COST: nothing a settle and nothing in the envelope. A press: a handful of indexed reads.
-- REVERSIBLE: drop hr_death_facts and its row in hr_client_rpc_baseline.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE FACTS ──
create or replace function public.hr_death_facts(p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_s public.hunt_sessions%rowtype; v_d record; v_in boolean; v_seats jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- DEATH-WHY (2200-death-why.sql): the hunt must be this account's; its own death first, else the last one its party had while this hero was there.
  select * into v_s from public.hunt_sessions s where s.id = p_session and s.user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_death'); end if;
  select e.session_id, e.at, e.data, o.hunt_id, t.report into v_d
    from public.hunt_sessions o
    join public.hunt_session_events e on e.session_id = o.id and e.type = 'death'
    left join public.hunt_session_tally t on t.session_id = o.id
   where (o.id = v_s.id or o.instance_id = v_s.instance_id) and o.hunt_id = v_s.hunt_id
     and o.entered_at <= coalesce(v_s.ended_at, now()) and coalesce(o.ended_at, now()) >= v_s.entered_at
     and e.at >= v_s.hunt_from and e.at <= coalesce(v_s.ended_at, now()) + interval '50 milliseconds'
   order by (o.id = v_s.id) desc, e.at desc, e.id desc limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_death'); end if;
  -- a report grows until its hero's hunt ends: another account's is read only while this account is still in that party, or once it ended with this one
  v_in := exists (select 1 from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id
                   where m.party_id = v_s.instance_id and m.user_id = v_uid and p.closed_at is null);
  -- the heroes there at that moment, one a seat. `died`: the one death told. Its Level is the one it fell from; a living hero's is read off that hunt's
  -- own Level events around the death, and only without one is it today's (another account's: only while both are still in that party). Linked ends share one
  -- instant, cut to the millisecond
  select jsonb_agg(jsonb_build_object('seat', q.seat, 'name', q.name, 'died', q.id = v_d.session_id,
                     'level', coalesce(case when q.id = v_d.session_id then (v_d.data->>'level_from')::int end, q.lv_then, case when q.here or q.over then q.lv_next - 1 end, case when q.here then q.lv_now end),
                     'report', case when q.told or q.over then jsonb_build_object('bar', coalesce(q.report->'bar', '[]'::jsonb), 'fired', coalesce(q.report->'fired', '{}'::jsonb),
                       'gear', q.report->'gear',
                       'waits', case when q.user_id = v_uid then coalesce(q.report->'waits', '{}'::jsonb)
                                     else replace(coalesce(q.report->'waits', '{}'::jsonb)::text, '"gold_short"', '"no_stock"')::jsonb end) else '{}'::jsonb end) order by q.seat)
    into v_seats
    from (select distinct on (o.seat) o.id, o.seat, o.user_id, public.hr_character_name(o.user_id, o.slot) as name, t.report,
                 o.user_id = v_uid or v_in as told,
                 o.user_id = v_uid or (v_in and exists (select 1 from public.hunt_party_members m where m.party_id = v_s.instance_id and m.user_id = o.user_id and m.slot = o.slot)) as here, coalesce(o.ended_at <= v_s.ended_at + interval '50 milliseconds', false) as over,
                 public.hr_char_level(ps.level_xp) as lv_now,
                 (select (e.data->>'level')::int from public.hunt_session_events e where e.session_id = o.id and e.type = 'level_up' and e.data->>'skill' = 'level'
                     and e.at <= v_d.at order by e.at desc, e.id desc limit 1) as lv_then,
                 (select (e.data->>'level')::int from public.hunt_session_events e where e.session_id = o.id and e.type = 'level_up' and e.data->>'skill' = 'level'
                     and e.at > v_d.at order by e.at, e.id limit 1) as lv_next
            from public.hunt_sessions o
            join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
            left join public.hunt_session_tally t on t.session_id = o.id
           where (o.id = v_d.session_id or o.instance_id = v_s.instance_id) and o.hunt_id = v_s.hunt_id
             and o.hunt_from <= v_d.at and coalesce(o.ended_at, now()) >= v_d.at - interval '50 milliseconds'
           order by o.seat, (o.id = v_d.session_id) desc, o.entered_at desc) q;
  return jsonb_build_object('ok', true, 'facts', jsonb_build_object('hunt', v_d.hunt_id, 'monster', v_d.data->>'monster',
    'step', v_d.report->'died'->'from', 'seats', coalesce(v_seats, '[]'::jsonb)));
end $fn$;

revoke all on function public.hr_death_facts(uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_death_facts(uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_death_facts';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_death_facts', 'p_session uuid', 'authenticated', 'added 2200-death-why: what a death in the caller''s own hunt was made of, for the hunt report''s button; a read, on the hunt_read gate');

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a party's death reads as its members were, each by its seat, and the dead hero's Level is the one it fell from; (b) a mate of another account reads no
-- gold and no account id, and nothing of what came after it left, a stranger reads nothing, a hunt with no death answers so; (c) a signed-out caller is refused, and only a player's role may run it.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000022001'; v_o constant uuid := '000000c0-0000-4000-a000-000000022002'; v_x constant uuid := '000000c0-0000-4000-a000-000000022003';
  v jsonb; v_g text; v_inst uuid; v_dead uuid; v_mate uuid; v_none uuid; v_id uuid; v_u1 uuid; r record;
  v_rep constant jsonb := '{"bar":[["r1","fried_shrimp",1]],"fired":{"r1":3},"waits":{"r1":{"gold_short":4}},"gear":{"w":1,"a":4,"n":4},"died":{"at":1,"from":31}}';
begin
  begin
    foreach v_u1 in array array[v_u, v_o, v_x] loop
      insert into auth.users (id) values (v_u1) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u1, 'Probe Why ' || right(v_u1::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u1, 'death-why probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u1::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'death-why: hr_create_character refused: %', v; end if;
    end loop;
    select g.hunt_id into v_g from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1;
    v_inst := gen_random_uuid();
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'party', now(), now());
    for r in select * from (values (v_u, 0, 'died'), (v_o, 1, 'left')) t(u, seat, why) loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
        select r.u, 0, v_g, v_inst, r.seat, t.at, t.at, t.at, t.at, now() - interval '1 hour', r.why from (select now() - interval '2 hours' as at) t returning id into v_id;
      insert into public.hunt_session_tally (session_id, user_id, slot, report) values (v_id, r.u, 0, v_rep) on conflict (session_id) do update set report = excluded.report;
      if r.seat = 0 then v_dead := v_id; else v_mate := v_id; end if;
    end loop;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_dead, v_u, 0, 'death', now() - interval '1 hour', '{"monster":"probe_rat","level_from":7,"level_to":6}');
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      select v_u, 0, v_g, t.at, t.at, t.at, t.at, now() - interval '3 hours', 'left' from (select now() - interval '4 hours' as at) t returning id into v_none;

    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_death_facts(v_dead);
    if v->'ok' <> 'true' or v#>>'{facts,monster}' <> 'probe_rat' or v#>>'{facts,step}' <> '31' or jsonb_array_length(v#>'{facts,seats}') <> 2
       or v#>>'{facts,seats,0,level}' <> '7' or v#>>'{facts,seats,0,died}' <> 'true' or v#>>'{facts,seats,1,died}' <> 'false'
       or v#>>'{facts,seats,0,report,waits,r1,gold_short}' <> '4' then raise exception 'death-why §2(a): the read says %', v; end if;
    if v#>>'{facts,seats,1,report,waits,r1,no_stock}' <> '4' or (v#>'{facts,seats,1}')::text like '%gold%' or v::text like '%' || v_o::text || '%' then
      raise exception 'death-why §2(b): a mate of another account reads %', v; end if;
    if public.hr_death_facts(v_none)->>'error' <> 'no_death' then raise exception 'death-why §2(b): a hunt with no death was answered'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_death_facts(v_mate)#>>'{facts,monster}' is distinct from 'probe_rat' then raise exception 'death-why §2(a): the mate''s report does not find the death'; end if;
    -- this account still in the party, the mate gone from it: the mate's Level now is not read, and back in it, it is
    insert into public.hunt_parties (id, hunt_id, leader_user, leader_slot, max_size) values (v_inst, v_g, v_u, 0, 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_inst, v_u, 0, 0);
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_death_facts(v_dead)#>>'{facts,seats,1,level}' is not null then raise exception 'death-why §2(b): a mate who left the party is read on'; end if;
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_inst, v_o, 0, 1);
    if public.hr_death_facts(v_dead)#>>'{facts,seats,1,level}' is null then raise exception 'death-why §2(a): a seated mate has no Level'; end if;
    delete from public.hunt_party_members where party_id = v_inst;
    -- a mate who hunts on after this one left, levels and dies later: nothing of it is read
    update public.hunt_sessions set ended_at = null, end_reason = null where id = v_mate;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_mate, v_o, 0, 'death', now() - interval '1 minute', '{"monster":"probe_late","level_from":9,"level_to":8}');
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_death_facts(v_dead);
    if v#>>'{facts,monster}' <> 'probe_rat' or v#>>'{facts,seats,1,died}' <> 'false' or v#>'{facts,seats,1,report}' <> '{}' or v#>>'{facts,seats,1,level}' is not null then
      raise exception 'death-why §2(b): a former mate reads on: %', v; end if;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_mate, v_o, 0, 'level_up', now() - interval '30 minutes', '{"skill":"level","level":6}');
    if public.hr_death_facts(v_dead)#>>'{facts,seats,1,level}' is not null then raise exception 'death-why §2(b): a former mate''s later Level is read'; end if;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_mate, v_o, 0, 'level_up', now() - interval '90 minutes', '{"skill":"level","level":5}');
    if public.hr_death_facts(v_dead)#>>'{facts,seats,1,level}' is distinct from '5' then raise exception 'death-why §2(a): a living hero''s Level is not the one it had at the death'; end if;
    perform set_config('request.jwt.claim.sub', v_x::text, true);
    if public.hr_death_facts(v_dead)->>'error' <> 'no_death' then raise exception 'death-why §2(b): a stranger reads the hunt'; end if;
    raise exception using errcode = 'HR220', message = 'death-why self-check complete - rolling back';
  exception when sqlstate 'HR220' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if public.hr_death_facts(gen_random_uuid())->>'error' is distinct from 'not_signed_in' then raise exception 'death-why §2(c): a signed-out caller was answered'; end if;
  if exists (select 1 from auth.users where id in (v_u, v_o, v_x)) then raise exception 'death-why: a probe account leaked'; end if;
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    if has_function_privilege(r.rolname, 'public.hr_death_facts(uuid)', 'execute') is distinct from (r.rolname = 'authenticated') then
      raise exception 'death-why §2(c): % on hr_death_facts is wrong', r.rolname; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'death-why: a death reads as its party was, and only to the players who were in it; all green';
end $chk$;
