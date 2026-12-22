-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1532-hunt-report-numbers.sql — THE HUNT REPORT'S MISSING NUMBERS: DAMAGE, HEALING, A PERSONAL BEST, A FIRST KILL (owner, 2026-12-22).
--
-- STATUS: supabase/migration-notes/1532-hunt-report-numbers.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-157.
-- ORDER: after 1057-danger-falls.sql, 2027-03-22-live-events.sql and 2026-12-06-hunt-bests-supply.sql (the bodies it restates).
--
-- DAMAGE AND HEALING. hunt_session_tally has held the totals since the analyzer; hr_hunt_view's `tally` now says `dealt`, `healed` and `taken`, whole
-- numbers, the hero's own. The first two are what the party's rows already show every member while the hunt runs.
-- PERSONAL BEST. hr_hunt_best_fold keeps the hunt that set the best XP an hour; it now also keeps the best that hunt beat (`xp_prev`). The section
-- `hunt_bests` says `latest` { session, hunt, mode, xp_h, prev } while the newest ended hunt is the one that set it. A first hunt on a ground sets a best
-- over nothing and is not called one.
-- FIRST KILL. The hero's kill counter for a creature (`ev:kill_monster:<id>`) is a row of player_progress that exists from its first kill on. A trigger on
-- that row's INSERT writes the creature on the tally of the hero's newest hunt: `first_kills`, by id, no more than 16 (the first 16 by id: a set that
-- comes out the same however the hunt's time was cut into settles, the hunt viewed or the browser closed). An update (every later kill) never fires it.
-- COST: no query a settle; one row write for each creature a hero kills for the first time ever. About 50 bytes an envelope, 190 more while `latest` stands.
-- EDGE: none.
-- REVERSIBLE: restate the three images §0 names, drop the trigger, its function and the two columns.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_hunt_view(uuid)', '812ab2041a78d10ad28eb9e91011b05b'),
    ('public.hr_hunt_best_fold(uuid)', 'eb6f87fd1cbd443551db6691d60cfae8'),
    ('public.hr_hunt_bests_view(uuid,integer)', '63a0fda740e1143f7a62b4be7095ecb7')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('REPORT-NUMBERS (1532-hunt-report-numbers.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE TWO FACTS, stored where their owner's row is ──
alter table public.hunt_session_tally add column if not exists first_kills text[] not null default '{}';
alter table public.hunt_session_tally drop constraint if exists hunt_session_tally_first_kills_ck;
alter table public.hunt_session_tally add constraint hunt_session_tally_first_kills_ck check (cardinality(first_kills) <= 16);
comment on column public.hunt_session_tally.first_kills is '1532-hunt-report-numbers.sql: the creatures this hero had never killed before this hunt, by id (hr_first_kill_note).';
alter table public.hunt_bests add column if not exists xp_prev bigint;
comment on column public.hunt_bests.xp_prev is '1532-hunt-report-numbers.sql: the best XP an hour that xp_session beat; null where it beat nothing (hr_hunt_best_fold).';

create or replace function public.hr_first_kill_note()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- REPORT-NUMBERS (1532-hunt-report-numbers.sql): the row of a kill counter is new, so the hero never killed this creature before: its newest hunt says so.
  -- By id and cut to the first 16 of the whole set, so neither the order nor the cut depends on which settle a kill landed in.
  update public.hunt_session_tally t set first_kills = (array(select k from unnest(t.first_kills || substring(new.key from 17)) k order by k collate "C"))[1:16]
   where t.session_id = (select h.id from public.hunt_sessions h where h.user_id = new.user_id and h.slot = new.slot order by h.entered_at desc limit 1);
  return null;
end $fn$;
drop trigger if exists hr_first_kill_note on public.player_progress;
create trigger hr_first_kill_note after insert on public.player_progress
  for each row when (new.kind = 'stat' and new.period_key = '' and left(new.key, 16) = 'ev:kill_monster:' and right(new.key, 7) <> '_called' and new.value > 0)
  execute function public.hr_first_kill_note();
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_first_kill_note()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §2 THE THREE BODIES, restated whole ──
create or replace function public.hr_hunt_view(p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
as $fn$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- DENSITY-HOME (2026-11-17-hunt-density-home.sql): `forfeit`, the session ended by the refused-window rule.
  -- FORFEIT-DURABLE (2026-11-20-hunt-forfeit-durable.sql): read from the session row (hr_hunt_forfeit sets it;
  -- its CHECK keeps it to an ended `server`/`left` session), never from the pruned ledger.
  select jsonb_build_object(
    'id', s.id, 'hunt', s.hunt_id, 'prev', s.prev_session_id, 'preset', s.preset,
    'hours_limit', s.hours_limit,
    'entered_at', s.entered_at, 'hunt_from', s.hunt_from, 'settled_to', s.settled_to,
    'instance', s.instance_id, 'unit', s.unit_id, 'seat', s.seat,
    'leave_at', s.leave_at, 'change_at', s.change_at, 'change_to', s.change_to,
    'ended_at', s.ended_at, 'end_reason', s.end_reason,
    'forfeit', s.forfeit,
    -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): a cascade end names the member whose own end at the same
    -- instant sent this hero home (its death for party_member_died), from the server's rows; else null.
    'end_by', case when s.end_reason in ('party_member_died', 'party_member_left') then (
      select public.hr_character_name(o.user_id, o.slot) from public.hunt_sessions o
       where o.instance_id = s.instance_id and o.id <> s.id and o.ended_at = s.ended_at
         and o.end_reason not in ('party_member_died', 'party_member_left')
       order by (o.end_reason = 'died') = (s.end_reason = 'party_member_died') desc, o.seat, o.id limit 1) end,
    -- PARTY-TRUTH (2027-02-18-party-truth.sql): what ended that member (stamina, left, gold_out ...), the same row's reason.
    'end_by_why', case when s.end_reason in ('party_member_died', 'party_member_left') then (
      select o.end_reason from public.hunt_sessions o
       where o.instance_id = s.instance_id and o.id <> s.id and o.ended_at = s.ended_at
         and o.end_reason <> all (array['party_member_died', 'party_member_left'])
       order by (o.end_reason = 'died') = (s.end_reason = 'party_member_died') desc, o.seat, o.id limit 1) end,
    'home_at',
    case when s.ended_at is not null then s.ended_at + make_interval(secs => coalesce(
      (select travel_s from public.hr_hunt_travel t where t.hunt_id = s.hunt_id), 0)) end,
    'seen_event_id', s.seen_event_id, 'version', s.version,
    'phase', case when s.ended_at is not null then 'ended'
                  when s.leave_at is not null or s.change_at is not null then 'leaving'
                  when now() < s.hunt_from then 'walking' else 'hunting' end,
    'bag', coalesce((select jsonb_agg(jsonb_build_object('item', b.item_id, 'loaded', b.qty_loaded,
                       'left', b.qty_left, 'essential', b.essential) order by b.item_id)
                     from public.hunt_bag b where b.session_id = s.id), '[]'::jsonb),
    'tally', (select jsonb_build_object('kills', t.kills, 'xp', t.xp, 'coins', t.coins, 'loot', t.loot,
                       'supplies', t.supplies, 'deaths', t.deaths, 'paid_ms', t.paid_ms,
                       'bought', t.bought, 'supply_gold', t.supply_gold) || case when t.fight is null then '{}'::jsonb else jsonb_build_object('fight', t.fight) end
                       -- REPORT-NUMBERS (1532-hunt-report-numbers.sql): the hero's own damage dealt, healing done and damage taken, and the creatures it had
                       -- never killed before this hunt (no key when none)
                       || jsonb_build_object('dealt', coalesce((t.dealt->>'total')::bigint, 0), 'healed', coalesce((t.healed->>'total')::bigint, 0),
                                             'taken', coalesce((t.taken->>'total')::bigint, 0))
                       || case when cardinality(t.first_kills) > 0 then jsonb_build_object('first_kills', to_jsonb(t.first_kills)) else '{}'::jsonb end
                       || case when coalesce(t.xp_event, 0) > 0 then jsonb_build_object('xp_event', t.xp_event) else '{}'::jsonb end -- LIVE-EVENTS (2027-03-22-live-events.sql) -- CALL-OUT (2027-03-12-boss-call.sql)
                       -- HUNT-REPORT (1053-hunt-report.sql): the report's counters once the session has any, with the damage by ability
                       -- and the healing by source its rules block reads each slot's share from (GR-66: the share is free)
                       || case when t.report = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('report', t.report || jsonb_build_object(
                            'dealt', coalesce(t.dealt->'byAbility', '{}'::jsonb), 'healed', coalesce(t.healed->'bySource', '{}'::jsonb))
                            -- DANGER-FALLS (1057-danger-falls.sql): each fall back names its hero's character, the one that held that seat of this
                            -- instance at the fall's instant (the server's names, never the edge's); a fall with no seat names nobody
                            || case when jsonb_typeof(t.report->'falls') is distinct from 'array' then '{}'::jsonb else jsonb_build_object('falls', (
                                 select coalesce(jsonb_agg(f.e || case when f.e ? 'hero' then jsonb_strip_nulls(jsonb_build_object('name', (
                                          select public.hr_character_name(o.user_id, o.slot) from public.hunt_sessions o
                                           where o.instance_id = s.instance_id and o.seat = (f.e->>'hero')::int
                                             and o.entered_at <= to_timestamp((f.e->>'at')::double precision / 1000)
                                           order by o.entered_at desc, o.id limit 1))) else '{}'::jsonb end order by f.n), '[]'::jsonb)
                                   from jsonb_array_elements(t.report->'falls') with ordinality f(e, n))) end
                            -- THE LEDGER (19-power-ledger L7, folded in while staged): `seats` { seat: name }, each seat that took damage named
                            -- by the character that held it last in this instance (the server's names, never the edge's)
                            || case when jsonb_typeof(t.report->'took') is distinct from 'object' then '{}'::jsonb else jsonb_build_object('seats', (
                                 select coalesce(jsonb_object_agg(k.seat, k.name) filter (where k.name is not null), '{}'::jsonb) from (
                                   select q.key as seat, (select public.hr_character_name(o.user_id, o.slot) from public.hunt_sessions o
                                          where o.instance_id = s.instance_id and o.seat = q.key::int
                                          order by o.entered_at desc, o.id limit 1) as name
                                     from jsonb_object_keys(t.report->'took') q(key) where q.key ~ '^[0-9]$') k)) end) end
              from public.hunt_session_tally t where t.session_id = s.id))
    -- CALL-SERIES (2027-04-24-boss-call-series.sql): a Call out series, the server's own count and bill; no other hunt gains a key.
    || case when s.call_fights is null then '{}'::jsonb else jsonb_build_object('call', jsonb_build_object(
         'fights', s.call_fights, 'fight', s.call_fight, 'won', s.call_won, 'fee', s.call_fee, 'stamina_ms', s.call_stamina_ms,
         'paid_gold', s.call_fight::bigint * s.call_fee, 'paid_stamina_ms', s.call_fight::bigint * s.call_stamina_ms)) end
    -- DANGER-FALLS (1057-danger-falls.sql): the stance and step an ended hunt on the Danger scale stood at (1056's end stamp); off it, no key
    || case when s.danger_end is null then '{}'::jsonb else jsonb_build_object('risk_end', s.risk_end, 'danger_end', s.danger_end) end
  from public.hunt_sessions s where s.id = p_session
  ) as hr_q(v) limit 1);
end
$fn$;

create or replace function public.hr_hunt_best_fold(p_session uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
declare
  -- BESTS-SUPPLY (2026-12-06-hunt-bests-supply.sql): the run that holds xp_h also gives supply_h (its store gold an hour).
  v_s      public.hunt_sessions%rowtype;
  v_wall_h numeric;
  v_mode   text;
  v_ph     jsonb;
  v_xp     bigint;
  v_bal    bigint;
  v_sup    bigint;
begin
  select * into v_s from public.hunt_sessions where id = p_session;
  if not found or v_s.ended_at is null or v_s.ended_at - v_s.entered_at < public.hr_hunt_best_min() then return; end if;
  -- THE ANALYZER'S CLOCK: wall hours, entered -> ended (hr_hunt_analyzer_of's v_wall_h).
  v_wall_h := extract(epoch from (v_s.ended_at - v_s.entered_at)) / 3600.0;
  -- THE ANALYZER'S PARTY: another character's session in this instance whose hunt overlapped this one.
  v_mode := case when exists (
      select 1 from public.hunt_sessions h
       where h.instance_id = v_s.instance_id and h.id <> v_s.id
         and (h.user_id, h.slot) <> (v_s.user_id, v_s.slot)
         and h.entered_at <= v_s.ended_at and coalesce(h.ended_at, now()) >= v_s.entered_at)
    then 'party' else 'solo' end;
  -- THE HERO'S OWN figures, exactly as its analyzer showed them (never the party's sum).
  v_ph := public.hr_hunt_stats_of(array[v_s.id], v_wall_h, null, null)->'per_hour';
  -- LIVE-EVENTS (2027-03-22-live-events.sql): a best is XP an hour without a live event's part, so a weekend never sets a best a normal day can't beat.
  v_xp := round((v_ph->>'xp')::numeric - coalesce((select t.xp_event from public.hunt_session_tally t where t.session_id = p_session), 0) / v_wall_h)::bigint;
  v_bal := (v_ph->>'balance')::numeric::bigint;
  v_sup := (v_ph->>'waste')::numeric::bigint;
  if v_xp is null or v_bal is null then return; end if;
  insert into public.hunt_bests as b (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session, supply_h)
    values (v_s.user_id, v_s.slot, v_s.hunt_id, v_mode, v_xp, v_s.id, v_bal, v_s.id, v_sup)
  on conflict (user_id, slot, hunt_id, mode) do update
    set xp_h            = greatest(b.xp_h, excluded.xp_h),
        -- REPORT-NUMBERS (1532-hunt-report-numbers.sql): the best this run beat, for the report's Personal Best; a first hunt here beats nothing (null)
        xp_prev         = case when excluded.xp_h > b.xp_h then b.xp_h else b.xp_prev end,
        xp_session      = case when excluded.xp_h > b.xp_h then excluded.xp_session else b.xp_session end,
        supply_h        = case when excluded.xp_h > b.xp_h then excluded.supply_h else b.supply_h end,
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
                                                                                                'supply_h', b.supply_h)) as modes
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

-- ── §3 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) the tally says the totals and, with no first kill, no key; (b) a new counter names its creature once, an older one, another period and a called boss name
-- nothing, and it goes to the newest hunt; (c) a first hunt is no Personal Best, a better one says what it beat, a worse one after it says nothing.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000015321'; v jsonb; v_g text; v_s uuid[] := '{}'; v_id uuid; i int;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Report') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'report-numbers probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'report-numbers: hr_create_character refused: %', v; end if;
    select g.hunt_id into v_g from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1;
    insert into public.player_progress (user_id, slot, kind, key, period_key, value, state) values (v_u, 0, 'stat', 'ev:kill_monster:probe_old', '', 3, 'active');
    for i in 1 .. 3 loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
        values (v_u, 0, v_g, now() - make_interval(hours => 8 - i), now() - make_interval(hours => 8 - i), now() - make_interval(hours => 8 - i, mins => -30),
                now() - make_interval(hours => 8 - i, mins => -30), now() - make_interval(hours => 8 - i, mins => -30), 'left') returning id into v_id;
      v_s := v_s || v_id;
      insert into public.hunt_session_tally (session_id, user_id, slot, xp, dealt, healed, taken)
        values (v_id, v_u, 0, jsonb_build_object('level', (array[1000, 1500, 500])[i]), '{"total": 900}', '{"total": 40}', '{"total": 310}')
        on conflict (session_id) do update set xp = excluded.xp, dealt = excluded.dealt, healed = excluded.healed, taken = excluded.taken;
      perform public.hr_hunt_best_fold(v_id);
      v := public.hr_hunt_bests_view(v_u, 0);
      if i = 1 and v ? 'latest' or i = 3 and v ? 'latest' or i = 2 and v->'latest' is distinct from jsonb_build_object('session', v_id, 'hunt', v_g, 'mode', 'solo', 'xp_h', 3000, 'prev', 2000) then
        raise exception 'report-numbers §3(c): after hunt % the section says %', i, v; end if;
    end loop;
    v := public.hr_hunt_view(v_s[3])->'tally';
    if (v->>'dealt')::bigint <> 900 or (v->>'healed')::bigint <> 40 or (v->>'taken')::bigint <> 310 or v ? 'first_kills' then raise exception 'report-numbers §3(a): the tally says %', v; end if;
    insert into public.player_progress as pp (user_id, slot, kind, key, period_key, value, state) values
        (v_u, 0, 'stat', 'ev:kill_monster:probe_new', '', 2, 'active'), (v_u, 0, 'stat', 'ev:kill_monster:probe_old', '', 1, 'active'),
        (v_u, 0, 'stat', 'ev:kill_monster:probe_a', '', 1, 'active'), (v_u, 0, 'stat', 'ev:kill_monster:probe_new', '2026-12-22', 2, 'active'), (v_u, 0, 'stat', 'ev:kill_monster:probe_boss_called', '', 1, 'active')
      on conflict (user_id, slot, kind, key, period_key) do update set value = pp.value + excluded.value;
    insert into public.player_progress as pp (user_id, slot, kind, key, period_key, value, state) values (v_u, 0, 'stat', 'ev:kill_monster:probe_new', '', 5, 'active')
      on conflict (user_id, slot, kind, key, period_key) do update set value = pp.value + excluded.value;
    if public.hr_hunt_view(v_s[3])->'tally'->'first_kills' is distinct from '["probe_a", "probe_new"]'::jsonb or public.hr_hunt_view(v_s[2])->'tally' ? 'first_kills' then
      raise exception 'report-numbers §3(b): the first kills read %', public.hr_hunt_view(v_s[3])->'tally'; end if;
    raise exception using errcode = 'HR532', message = 'report-numbers self-check complete - rolling back';
  exception when sqlstate 'HR532' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u)) then raise exception 'report-numbers: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'report-numbers: a report says its damage and healing, a best names what it beat, a first kill is named once; all green';
end $chk$;
