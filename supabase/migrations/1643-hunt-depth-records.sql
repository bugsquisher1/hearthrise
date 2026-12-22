-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1643-hunt-depth-records.sql — A HERO'S PERSONAL BEST DEPTH, AND ITS RECENT HUNTS ON A GROUND (owner, 2026-12-22: the Depth Guide).
--
-- STATUS: supabase/migration-notes/1643-hunt-depth-records.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-211.
-- ORDER: after 1532-hunt-report-numbers.sql and 1056-danger-scale.sql (the bodies it restates).
--
-- PERSONAL BEST DEPTH. hunt_bests.deep: the deepest Danger step any counted hunt reached (10 minutes or longer, party and solo apart, as every best
--   there), folded with the hunt's other bests, so it outlives the hunt's own row. The section `hunt_bests` says it, and the client reads it as a Depth.
-- RECENT HUNTS. hr_hunt_records(slot, hunt): the hero's newest ended hunts on one ground, five a mode: when, the Risk it was picked on, how long, the step
--   it ended at, the deepest, and its XP and profit an hour (null under 10 minutes). Read when the guide's page opens, never in the envelope.
-- THE PICKED RISK. A death on Bold settles the hunt at Steady, so risk_end alone files every Bold hunt with a death under Steady. hunt_sessions.risk_from
--   keeps the Risk the hunt was entered on (hr_danger_end_stamp, the row it writes already). A hunt that ended before this file reads risk_end.
-- hr_hunt_figures: one home for a hunt's mode, figures an hour and deepest step; the best and the list read it, so they never disagree.
-- COST: no query a settle; one int on a row the end writes; about 12 bytes an envelope for each ground hunted. EDGE: none.
-- REVERSIBLE: restate the three images §0 names, drop hr_hunt_records, hr_hunt_figures and the two columns.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_hunt_best_fold(uuid)', '36a4fb74de4689e443557627c2eb138e'),
    ('public.hr_hunt_bests_view(uuid,integer)', '73144f0a26a3b541552a90423a071e39'),
    ('public.hr_danger_end_stamp()', 'e82047d357ed561a83ef62e197ca4e42')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('DEPTH-RECORDS (1643-hunt-depth-records.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE TWO FACTS ──
alter table public.hunt_bests add column if not exists deep int;
alter table public.hunt_bests drop constraint if exists hunt_bests_deep_ck;
alter table public.hunt_bests add constraint hunt_bests_deep_ck check (deep is null or deep >= 0);
comment on column public.hunt_bests.deep is '1643-hunt-depth-records.sql: the deepest Danger step a counted hunt here reached (hr_hunt_best_fold), null off the scale.';
alter table public.hunt_sessions add column if not exists risk_from text;
alter table public.hunt_sessions drop constraint if exists hunt_sessions_risk_from_ck;
alter table public.hunt_sessions add constraint hunt_sessions_risk_from_ck check (risk_from is null or risk_from ~ '^[a-z0-9_]{1,64}$');
comment on column public.hunt_sessions.risk_from is '1643-hunt-depth-records.sql: the Risk this hunt was entered on (hr_danger_end_stamp), null off the scale and on a hunt that ended before that file.';

-- ── §2 ONE HUNT'S FIGURES: the analyzer's clock, party and numbers, exactly as hr_hunt_best_fold read them (1532) ──
create or replace function public.hr_hunt_figures(p_session uuid)
returns table (mode text, xp_h bigint, balance_h bigint, supply_h bigint, deep int)
language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_s public.hunt_sessions%rowtype; v_wall_h numeric; v_ph jsonb; v_t record;
begin
  select * into v_s from public.hunt_sessions where id = p_session;
  if not found or v_s.ended_at is null then return; end if;
  select t.xp_event, t.report into v_t from public.hunt_session_tally t where t.session_id = p_session;
  -- THE ANALYZER'S CLOCK: wall hours, entered -> ended (hr_hunt_analyzer_of's v_wall_h).
  v_wall_h := extract(epoch from (v_s.ended_at - v_s.entered_at)) / 3600.0;
  -- THE ANALYZER'S PARTY: another character's session in this instance whose hunt overlapped this one.
  mode := case when exists (
      select 1 from public.hunt_sessions h
       where h.instance_id = v_s.instance_id and h.id <> v_s.id
         and (h.user_id, h.slot) <> (v_s.user_id, v_s.slot)
         and h.entered_at <= v_s.ended_at and coalesce(h.ended_at, now()) >= v_s.entered_at)
    then 'party' else 'solo' end;
  -- the deepest step the report counted, never under the one the hunt ended at; null off the scale
  deep := case when v_s.danger_end is null then null else greatest(v_s.danger_end,
            case when jsonb_typeof(v_t.report->'deep') = 'number' then (v_t.report->>'deep')::int end) end;
  if v_s.ended_at - v_s.entered_at >= public.hr_hunt_best_min() then
    -- THE HERO'S OWN figures, exactly as its analyzer showed them (never the party's sum).
    v_ph := public.hr_hunt_stats_of(array[v_s.id], v_wall_h, null, null)->'per_hour';
    -- LIVE-EVENTS (2027-03-22-live-events.sql): XP an hour without a live event's part, so a weekend never sets a best a normal day can't beat.
    xp_h := round((v_ph->>'xp')::numeric - coalesce(v_t.xp_event, 0) / v_wall_h)::bigint;
    balance_h := (v_ph->>'balance')::numeric::bigint;
    supply_h := (v_ph->>'waste')::numeric::bigint;
  end if;
  return next;
end $fn$;

-- ── §3 THE THREE BODIES, restated whole ──
create or replace function public.hr_hunt_best_fold(p_session uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
declare
  -- BESTS-SUPPLY (2026-12-06-hunt-bests-supply.sql): the run that holds xp_h also gives supply_h (its store gold an hour).
  v_s      public.hunt_sessions%rowtype;
  v_mode   text;
  v_xp     bigint;
  v_bal    bigint;
  v_sup    bigint;
  v_deep   int;
begin
  select * into v_s from public.hunt_sessions where id = p_session;
  if not found or v_s.ended_at is null or v_s.ended_at - v_s.entered_at < public.hr_hunt_best_min() then return; end if;
  -- DEPTH-RECORDS (1643-hunt-depth-records.sql): the hunt's mode, its figures an hour and its deepest step, read once for the best and for Recent Hunts.
  select h.mode, h.xp_h, h.balance_h, h.supply_h, h.deep into v_mode, v_xp, v_bal, v_sup, v_deep from public.hr_hunt_figures(p_session) h;
  if v_xp is null or v_bal is null then return; end if;
  insert into public.hunt_bests as b (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session, supply_h, deep)
    values (v_s.user_id, v_s.slot, v_s.hunt_id, v_mode, v_xp, v_s.id, v_bal, v_s.id, v_sup, v_deep)
  on conflict (user_id, slot, hunt_id, mode) do update
    set xp_h            = greatest(b.xp_h, excluded.xp_h),
        -- REPORT-NUMBERS (1532-hunt-report-numbers.sql): the best this run beat, for the report's Personal Best; a first hunt here beats nothing (null)
        xp_prev         = case when excluded.xp_h > b.xp_h then b.xp_h else b.xp_prev end,
        xp_session      = case when excluded.xp_h > b.xp_h then excluded.xp_session else b.xp_session end,
        supply_h        = case when excluded.xp_h > b.xp_h then excluded.supply_h else b.supply_h end,
        deep            = greatest(b.deep, excluded.deep),
        balance_h       = greatest(b.balance_h, excluded.balance_h),
        balance_session = case when excluded.balance_h > b.balance_h then excluded.balance_session else b.balance_session end,
        updated_at      = case when excluded.xp_h > b.xp_h or excluded.balance_h > b.balance_h then now() else b.updated_at end;
end $fn$;

create or replace function public.hr_hunt_bests_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
as $fn$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- BESTS-SUPPLY (2026-12-06-hunt-bests-supply.sql): each mode also carries supply_h, the xp_h run's store gold an hour.
  select jsonb_build_object(
    'min_ms', (extract(epoch from public.hr_hunt_best_min()) * 1000)::bigint,
    'grounds', coalesce((select jsonb_object_agg(g.hunt_id, g.modes)
                           from (select b.hunt_id, jsonb_object_agg(b.mode, jsonb_build_object('xp_h', b.xp_h, 'balance_h', b.balance_h,
                                                                                                'supply_h', b.supply_h)
                                           -- DEPTH-RECORDS (1643-hunt-depth-records.sql): the deepest step a hunt here reached, no key off the scale
                                           || case when b.deep is null then '{}'::jsonb else jsonb_build_object('deep', b.deep) end) as modes
                                   from public.hunt_bests b
                                  where b.user_id = p_user and b.slot = p_slot
                                  group by b.hunt_id) g), '{}'::jsonb))
    -- REPORT-NUMBERS (1532-hunt-report-numbers.sql): the newest ended hunt, when it is the one that set a best XP an hour over an older one: no key else
    || coalesce((select jsonb_build_object('latest', jsonb_build_object('session', b.xp_session, 'hunt', b.hunt_id, 'mode', b.mode, 'xp_h', b.xp_h, 'prev', b.xp_prev))
                   from public.hunt_bests b
                  where b.user_id = p_user and b.slot = p_slot and b.xp_prev is not null
                    and b.xp_session = (select h.id from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is not null
                                         order by h.entered_at desc limit 1)), '{}'::jsonb)
  ) as hr_q(v) limit 1);
end
$fn$;

create or replace function public.hr_danger_end_stamp()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_i public.hunt_instances%rowtype; v_w jsonb; v_step int;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): a session on the scale ends with the stance and step its hunt stood at, and the hero's held step there.
  select * into v_i from public.hunt_instances where id = new.instance_id;
  if not found or v_i.risk is null then return new; end if;
  v_w := public.hr_danger_world(v_i.world);
  v_step := coalesce(case when jsonb_typeof(v_w->'step') = 'number' then (v_w->>'step')::int end, v_i.danger, 0);
  new.risk_end := coalesce(nullif(v_w->>'risk', ''), v_i.risk);
  new.danger_end := greatest(0, v_step);
  -- DEPTH-RECORDS (1643-hunt-depth-records.sql): the Risk it was entered on, which a death never changes
  new.risk_from := v_i.risk;
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, danger_held, updated_at)
    values (new.user_id, new.slot, v_i.hunt_id, 0, greatest(0, v_step), now())
    on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held;
  return new;
end $fn$;

-- ── §4 RECENT HUNTS: a read, the caller's own hero ──
create or replace function public.hr_hunt_records(p_slot int, p_hunt text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not exists (select 1 from public.hr_hunts h where h.hunt_id = p_hunt) then return jsonb_build_object('ok', false, 'error', 'hunt_unknown'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return jsonb_build_object('ok', true, 'hunts', coalesce((
    select jsonb_agg(jsonb_build_object('at', x.ended_at, 'mode', x.mode, 'risk', x.risk, 'ms', x.ms, 'end', x.danger_end, 'deep', x.deep,
                                        'xp_h', x.xp_h, 'profit_h', x.balance_h) order by x.ended_at desc, x.id)
      from (select s.id, s.ended_at, coalesce(s.risk_from, s.risk_end) as risk, (extract(epoch from (s.ended_at - s.entered_at)) * 1000)::bigint as ms,
                   s.danger_end, f.mode, f.deep, f.xp_h, f.balance_h, row_number() over (partition by f.mode order by s.ended_at desc, s.id) as n
              from public.hunt_sessions s cross join lateral public.hr_hunt_figures(s.id) f
             where s.user_id = v_uid and s.slot = p_slot and s.hunt_id = p_hunt and s.ended_at is not null and s.danger_end is not null) x
     where x.n <= 5), '[]'::jsonb));
end $fn$;

do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_hunt_figures(uuid)', 'public.hr_hunt_best_fold(uuid)', 'public.hr_hunt_bests_view(uuid,integer)', 'public.hr_danger_end_stamp()',
                               'public.hr_hunt_records(integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_hunt_records(integer, text) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_hunt_records';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_records', 'p_slot integer, p_hunt text', 'authenticated', 'added 1643-hunt-depth-records: the caller''s own newest ended hunts on one ground, five a mode; a read, on the hunt gate');

-- ── §5 THE HUNTS STILL HELD: a best that stands takes the deepest of them (the same rule; a second apply changes nothing) ──
with d as (
  select s.user_id, s.slot, s.hunt_id, f.mode, max(f.deep) as deep
    from public.hunt_sessions s cross join lateral public.hr_hunt_figures(s.id) f
   where s.danger_end is not null and s.ended_at is not null and s.ended_at - s.entered_at >= public.hr_hunt_best_min()
   group by 1, 2, 3, 4)
update public.hunt_bests b set deep = greatest(b.deep, d.deep) from d
 where b.user_id = d.user_id and b.slot = d.slot and b.hunt_id = d.hunt_id and b.mode = d.mode and b.deep is distinct from greatest(b.deep, d.deep);

-- ── §6 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) the end stamps the Risk picked, not the one a death settled; (b) a counted hunt's deepest step is kept, a shallower one after it changes nothing, one
-- under 10 minutes counts for nothing; (c) the best stands once the hunts' own rows are gone; (d) the list: newest first, five at most, no figures on the
-- short hunt, nothing of another hero, another ground or a signed-out caller; (e) no role but a signed-in player reads it.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000016431'; v_o constant uuid := '000000c0-0000-4000-a000-000000016432';
  v jsonb; v_g text; v_id uuid; v_inst uuid; v_w text; i int; r record;
begin
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Depth'), (v_o, 'Probe Other') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'depth-records probe'), (v_o, 'depth-records probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'depth-records: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'depth-records: hr_create_character refused: %', v; end if;
    select g.hunt_id into v_g from public.hr_danger_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1;
    -- six hunts of 30 minutes and a seventh of 5: the deepest step is the third's
    for i in 1 .. 7 loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, risk_end, danger_end, risk_from)
        select v_u, 0, v_g, t.at, t.at, t.fin, t.fin, t.fin, 'left', 'steady', 10 * i, case when i = 2 then 'bold' end
          from (select now() - make_interval(hours => 10 - i) as at, now() - make_interval(hours => 10 - i) + make_interval(mins => case when i = 7 then 5 else 30 end) as fin) t
        returning id into v_id;
      insert into public.hunt_session_tally (session_id, user_id, slot, xp, coins, report)
        values (v_id, v_u, 0, jsonb_build_object('level', 1000 * i), 100, jsonb_build_object('deep', (array[40, 60, 200, 50, 60, 70, 500])[i]))
        on conflict (session_id) do update set xp = excluded.xp, coins = excluded.coins, report = excluded.report;
      perform public.hr_hunt_best_fold(v_id);
    end loop;
    v := public.hr_hunt_bests_view(v_u, 0)->'grounds'->v_g->'solo';
    if (v->>'deep')::int is distinct from 200 or (v->>'xp_h')::bigint is distinct from 12000 then raise exception 'depth-records §6(b): the best says %', v; end if;
    v := public.hr_hunt_records(0, v_g);
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v->'hunts') <> 5 then raise exception 'depth-records §6(d): the list says %', v; end if;
    if v->'hunts'->0->'xp_h' <> 'null'::jsonb or v->'hunts'->0->'profit_h' <> 'null'::jsonb or (v->'hunts'->0->>'ms')::bigint <> 300000
       or (v->'hunts'->1->>'xp_h')::bigint <> 12000 or (v->'hunts'->1->>'profit_h')::bigint <> 200 or (v->'hunts'->1->>'end')::int <> 60 or (v->'hunts'->1->>'deep')::int <> 70
       or (v->'hunts'->4->>'deep')::int <> 200 then raise exception 'depth-records §6(d): the rows say %', v; end if;
    delete from public.hunt_sessions where user_id = v_u and slot = 0;
    if (public.hr_hunt_bests_view(v_u, 0)->'grounds'->v_g->'solo'->>'deep')::int is distinct from 200 then raise exception 'depth-records §6(c): the best went with its hunt'; end if;
    -- (a) a Bold hunt whose world a death settled at Steady
    v_id := public.hr_hunt_new_session(v_u, 0, v_g, null, 0, null);
    select s.instance_id into v_inst from public.hunt_sessions s where s.id = v_id;
    update public.hunt_instances set risk = 'bold', danger = coalesce(danger, 0), danger_top = coalesce(danger_top, 0) where id = v_inst;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_id;
    if (select s.risk_from from public.hunt_sessions s where s.id = v_id) is distinct from 'bold' then raise exception 'depth-records §6(a): the end stamped % over %',
      (select s.risk_from from public.hunt_sessions s where s.id = v_id), (select i2.risk from public.hunt_instances i2 where i2.id = v_inst); end if;
    v := public.hr_hunt_records(0, v_g);
    if jsonb_array_length(v->'hunts') <> 1 or v->'hunts'->0->>'risk' <> 'bold' then raise exception 'depth-records §6(a): the list says %', v; end if;
    if public.hr_hunt_records(0, 'no_such_ground')->>'error' is distinct from 'hunt_unknown' then raise exception 'depth-records §6(d): an unknown ground answered'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_hunt_records(0, v_g);
    if v->'hunts' is distinct from '[]'::jsonb then raise exception 'depth-records §6(d): another player reads %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    if public.hr_hunt_records(0, v_g)->>'error' is distinct from 'not_signed_in' then raise exception 'depth-records §6(d): a signed-out caller was answered'; end if;
    raise exception using errcode = 'HR650', message = 'depth-records self-check complete - rolling back';
  exception when sqlstate 'HR650' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'depth-records: a probe account leaked'; end if;
  for r in select x.role, x.fn from (values ('anon', 'public.hr_hunt_records(integer,text)'), ('service_role', 'public.hr_hunt_records(integer,text)'),
                                            ('authenticated', 'public.hr_hunt_figures(uuid)'), ('anon', 'public.hr_hunt_figures(uuid)')) x(role, fn) loop
    if has_function_privilege(r.role, r.fn, 'execute') then raise exception 'depth-records §6(e): % can run %', r.role, r.fn; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_records(integer,text)', 'execute') then raise exception 'depth-records §6(e): a player cannot read it'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'depth-records: a best keeps its deepest step, the end keeps the Risk picked, Recent Hunts reads its own hero; all green';
end $chk$;
