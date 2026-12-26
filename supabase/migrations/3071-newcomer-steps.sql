-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3071-newcomer-steps.sql — HOW FAR EACH NEW PLAYER GOT, AND WHERE THEY STOPPED, WITH NOBODY NAMED
--
-- STATUS: supabase/migration-notes/3071-newcomer-steps.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3070-signup-spots.sql (signup_spots_from, the day counting starts). One transaction by the apply tool; never begin/commit here.
--
-- WHY. Tyler, 2026-12-25: if people drop off early and do not come back, raise the number of spots. That needs an answer to "where did they stop".
-- WHAT. Two reads for the owner's SQL. They record nothing: every fact is one the server already holds (the account's rows, the ledger, the tips the
--   account has read, when a page last showed one of its heroes).
--   hr_newcomer_steps(from)   one line an account made since `from` (null: signup_spots_from), numbered in the order they joined. No name, id, email or
--                             address is in it. A Game Master's own spare addresses are left out.
--       step        the furthest of: 1 signed up, 2 confirmed the email, 3 made a hero, 4 started a hunt, 5 reached Level 5, 6 recruited, 7 hunted
--                   in The Sewer, 8 reached Level 10
--       last_tip    the newest tutorial tip the account read or moved past (src/data/hunt-tutorial.js card ids)
--       last_did    the last thing the player pressed that the ledger holds (any id in it cut out), and last_hunt the newest hunt, with how it ended
--       played_for  from the sign-up to the last time a page showed one of its heroes
--       last_seen   that last time, or the sign-up when no page ever showed one
--       came_back   a page showed a hero on a later day (US Central), six hours or more after the sign-up
--   hr_newcomer_funnel(from)  the same people counted: how many reached each step, how many of them are gone (no page, and no sign-up, in 24 hours) and got no further
--
-- EXPLOIT SURFACE: none. No client role reaches either. MOVES NOTHING. COST: only when the owner runs it.
-- REVERSIBLE: drop the two functions.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.account_coach') is null or to_regclass('public.account_kits') is null or to_regclass('public.hr_settings') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'character_presence' and column_name = 'viewed_at') then
    raise exception '3071 PRECONDITION: 1039-account-coach.sql, 1053-recruits.sql and 1184-frame-slim.sql first'; end if;
end $mig$;

create or replace function public.hr_newcomer_steps(p_from timestamptz default null)
returns table (no bigint, joined date, step int, reached text, level int, last_tip text, last_did text, last_hunt text, hunt_ended text,
               played_for interval, last_seen timestamptz, came_back boolean)
language sql stable security definer set search_path = public, pg_catalog as $fn$
  with who as (
    select u.id, p.created_at as at, to_jsonb(u) ->> 'email_confirmed_at' is not null as confirmed
      from auth.users u join public.profiles p on p.id = u.id
     where p.created_at >= coalesce(p_from, (select s.value::timestamptz from public.hr_settings s where s.key = 'signup_spots_from'))
       and not exists (select 1 from public.hr_gm_accounts g join auth.users m on m.id = g.user_id where public.hr_ban_mark(m.email) = public.hr_ban_mark(u.email))),
  facts as (
    select w.*, row_number() over (order by w.at, w.id) as no,
           (select max(public.hr_level_of(ps.user_id, ps.slot)) from public.player_state ps where ps.user_id = w.id) as lv,
           exists (select 1 from public.account_kits k where k.user_id = w.id and k.grant_key = 'recruits') as recruited,
           exists (select 1 from public.hunt_sessions h where h.user_id = w.id) as hunted,
           exists (select 1 from public.hunt_sessions h where h.user_id = w.id and h.hunt_id = 'millrace_sewer')
             or exists (select 1 from public.hunt_bests b where b.user_id = w.id and b.hunt_id = 'millrace_sewer') as sewer,
           (select coalesce(c.read[cardinality(c.read)], c.taught[cardinality(c.taught)]) from public.account_coach c where c.user_id = w.id) as tip,
           -- what the server does by itself (a settle, a purchase the action bar made, a hunt's bag) is nobody's press
           (select regexp_replace(l.intent, ':?(for:)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '', 'gi') from public.player_ledger l where l.user_id = w.id
               and split_part(l.intent, ':', 1) not in ('accrue', 'hunt_pack', 'hunt_return', 'supply_buy', 'supply_own', 'depot_restock', 'death', 'trait_piece', 'resume', 'loot_dispatch')
             order by l.at desc, l.id desc limit 1) as did,
           (select max(c.viewed_at) from public.character_presence c where c.user_id = w.id) as seen
      from who w)
  select f.no, (f.at at time zone 'America/Chicago')::date, s.step,
         (array['Signed up', 'Confirmed the email', 'Made a hero', 'Started a hunt', 'Reached Level 5', 'Recruited', 'Hunted in The Sewer', 'Reached Level 10'])[s.step],
         f.lv, f.tip, f.did, h.hunt_id, h.end_reason, f.seen - f.at, coalesce(f.seen, f.at),
         coalesce(f.seen >= f.at + interval '6 hours' and (f.seen at time zone 'America/Chicago')::date > (f.at at time zone 'America/Chicago')::date, false)
    from facts f
    cross join lateral (select case when f.lv >= 10 then 8 when f.sewer then 7 when f.recruited then 6 when f.lv >= 5 then 5 when f.hunted then 4
                                    when f.lv is not null then 3 when f.confirmed then 2 else 1 end as step) s
    left join lateral (select x.hunt_id, x.end_reason from public.hunt_sessions x where x.user_id = f.id order by x.entered_at desc limit 1) h on true
   order by f.no
$fn$;

create or replace function public.hr_newcomer_funnel(p_from timestamptz default null)
returns table (step int, reached text, people bigint, stopped_here bigint, came_back bigint)
language sql stable security definer set search_path = public, pg_catalog as $fn$
  with s as (select * from public.hr_newcomer_steps(p_from))
  select n.step, n.reached, count(s.no) filter (where s.step >= n.step),
         count(s.no) filter (where s.step = n.step and s.last_seen < now() - interval '24 hours'),
         count(s.no) filter (where s.step >= n.step and s.came_back)
    from (values (1, 'Signed up'), (2, 'Confirmed the email'), (3, 'Made a hero'), (4, 'Started a hunt'), (5, 'Reached Level 5'), (6, 'Recruited'),
                 (7, 'Hunted in The Sewer'), (8, 'Reached Level 10')) n(step, reached) left join s on true
   group by n.step, n.reached order by n.step
$fn$;

revoke all on function public.hr_newcomer_steps(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.hr_newcomer_funnel(timestamptz) from public, anon, authenticated, service_role;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──────────────
do $chk$
declare c_u constant uuid := '00000000-0000-4000-8000-000000003071'; c_from constant timestamptz := timestamptz '2098-01-01 00:00+00';
  r record; v jsonb; v_role text; v_sig text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_newcomer_steps(timestamptz)', 'public.hr_newcomer_funnel(timestamptz)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3071 VERIFY(a): % can run %', v_role, v_sig; end if;
    end loop;
  end loop;
  begin
    insert into auth.users (id, email) values (c_u, 'probe-3071@example.org');
    insert into public.profiles (id) values (c_u) on conflict do nothing;
    update public.profiles set created_at = c_from + interval '1 hour' where id = c_u;
    select * into r from public.hr_newcomer_steps(c_from);
    if (r.no, r.step) is distinct from (1::bigint, 1) or r.came_back or r.last_seen is distinct from c_from + interval '1 hour' then raise exception '3071 VERIFY(b): a bare account reads %', r; end if;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3071 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3071 VERIFY(c): the probe hero answered %', v->>'error'; end if;
    v := public.hr_account_coach(array['first_kill', 'bar_intro'], '{}', gen_random_uuid());
    insert into public.character_presence (user_id, slot, seen_at, viewed_at) values (c_u, 0, now(), c_from + interval '30 hours')
      on conflict (user_id, slot) do update set viewed_at = excluded.viewed_at;
    select * into r from public.hr_newcomer_steps(c_from);
    if (r.step, r.last_tip, r.came_back) is distinct from (3, 'bar_intro', true) then raise exception '3071 VERIFY(c): a hero made and one visit later reads %', r; end if;
    if (select string_agg(f.people::text, ' ' order by f.step) from public.hr_newcomer_funnel(c_from) f) <> '1 1 1 0 0 0 0 0' then raise exception '3071 VERIFY(d): the funnel is off'; end if;
    raise exception using errcode = 'HR371', message = '3071 complete - rolling back';
  exception when sqlstate 'HR371' then null;
  end;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '3071: each newcomer once, unnamed, at the furthest step, a later day is a return, no client role; all green';
end $chk$;
