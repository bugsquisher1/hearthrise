-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2960-climb-gold-live.sql — THE HUNT ANALYZER COUNTS THE GOLD A RUNNING TOWER CLIMB HAS BEEN PAID
--
-- STATUS: supabase/migration-notes/2960-climb-gold-live.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 1591 (hr_tower_first_pay, whose ledger rows it reads) and 2127 (hr_hunt_analyzer_of's last splice).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-386.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- A landing the account clears for the first time pays gold (1375, 1591): the purse moves and the ledger row (`tower_first`) names the climb, but the climb's
-- tally does not hold it. The end report adds the climb's `last.first_gold` itself. The Hunt Analyzer had nothing to add: 36,400 gp paid by Floor 40, 0 gp shown.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
--   hr_hunt_analyzer_of     while the hunt runs, and only if it is a climb that was paid: hero and party carry `first_gold`, the sum of their own
--                           `tower_first` rows, and `first_gold_h`, that sum an hour (null before the ten minutes every rate waits for).
--   hr_hunt_analyzer_basic  hands the hero's two on, so a character without Premium reads the same gold.
-- `coins`, `gold`, `balance` and every rate keep their definitions, so the hunt records and the end report, which adds the gold itself, do not move. An ended
-- hunt carries neither key: the report never counts the gold twice.
-- LOCKS: none (two reads). No new verb, table, grant or refusal word. No value moves.
-- COST: a hunt off the Tower pays one read by primary key; a climb one ledger read by its own index, a seat.
-- EDGE: none. CLIENT: src/session/hunt-sections.js reads both keys, src/shell/hud-predict.js adds them; an older client ignores them.
-- REVERSIBLE: put the old lines back (§1 holds both texts).
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES, md5 pinned before and after ──
do $mig$
declare f record; v_def text; v_md5 text; i int;
begin
  if to_regclass('public.hr_tower_first_paid') is null then raise exception 'PRECONDITION: 1591 first (the gold a first landing pays)'; end if;
  for f in select * from (values
    ('public.hr_hunt_analyzer_of(uuid,integer,uuid)', 'b834cb56187deafd6b1badec0f530adb', '920e3ecdf217fe4e207d66affcc2e4c9',
     array[$o$  v_party uuid[];
begin
$o$,
     $o$  return jsonb_build_object(
    'session', public.hr_hunt_view(v_s.id),
$o$,
     $o$    'hero', public.hr_hunt_stats_of(array[v_s.id], v_wall_h, p_user, p_slot),
$o$,
     $o$             || jsonb_build_object('heroes', coalesce(array_length(v_party, 1), 1)),
$o$],
     array[$n$  v_party uuid[];
  v_climb jsonb := '{}'::jsonb; v_climbs jsonb := '{}'::jsonb;
begin
$n$,
     $n$  -- CLIMB-GOLD (2960-climb-gold-live.sql): what a running climb's first landings paid, from the ledger, which the tally leaves out; the end report adds
  -- its own (hr_tower_section last.first_gold), so an ended hunt says nothing here
  if v_s.ended_at is null and exists (select 1 from public.tower_runs t where t.session_id = v_s.id) then
    select case when q.hero > 0 then jsonb_build_object('first_gold', q.hero, 'first_gold_h', case when v_wall_h * 60 >= 10 then round(q.hero / v_wall_h) end) else v_climb end,
           case when q.party > 0 then jsonb_build_object('first_gold', q.party, 'first_gold_h', case when v_wall_h * 60 >= 10 then round(q.party / v_wall_h) end) else v_climbs end
      into v_climb, v_climbs
      from (select coalesce(sum(l.gold) filter (where h.id = v_s.id), 0)::bigint as hero, coalesce(sum(l.gold), 0)::bigint as party
              from public.hunt_sessions h
              join public.player_ledger l on l.user_id = h.user_id and l.slot = h.slot and l.at >= h.entered_at and l.session_id = h.id and l.intent = 'tower_first'
             where h.id = any (coalesce(v_party, array[v_s.id]))) q;
  end if;
  return jsonb_build_object(
    'session', public.hr_hunt_view(v_s.id),
$n$,
     $n$    'hero', public.hr_hunt_stats_of(array[v_s.id], v_wall_h, p_user, p_slot) || v_climb,
$n$,
     $n$             || jsonb_build_object('heroes', coalesce(array_length(v_party, 1), 1)) || v_climbs,
$n$]),
    ('public.hr_hunt_analyzer_basic(jsonb)', '8d5fe398a14f4b44e0133e477b1ff2a4', '9a605adb835efbb1121fc0d3f2098169',
     array[$o$                    'kills', p_a->'hero'->'per_hour'->'kills') end))
$o$],
     array[$n$                    'kills', p_a->'hero'->'per_hour'->'kills') end)
      -- CLIMB-GOLD (2960-climb-gold-live.sql): what a running climb's first landings paid
      || case when p_a->'hero' ? 'first_gold' then jsonb_build_object('first_gold', p_a->'hero'->'first_gold', 'first_gold_h', p_a->'hero'->'first_gold_h') else '{}'::jsonb end)
$n$])) q(sig, pre, post, was, now) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 in (f.post, '6f3648c62dd333d6382643a8eba06570');   -- a second apply changes nothing; the second is 2981-party-clock.sql's body
    if v_md5 is distinct from f.pre then raise exception 'CLIMB-GOLD: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for i in 1..array_length(f.was, 1) loop
      if (length(v_def) - length(replace(v_def, f.was[i], ''))) <> length(f.was[i]) then
        raise exception 'CLIMB-GOLD: % does not hold this line exactly once: %', f.sig, left(f.was[i], 80); end if;
      v_def := replace(v_def, f.was[i], f.now[i]);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'CLIMB-GOLD: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- Two heroes climb one room, half an hour in. The first was paid two landings in this climb and one in an older one. (a) its analyzer carries this climb's
-- two alone, and their sum an hour; (b) the second hero's party carries them, its own figures nothing; (c) coins, gold and balance are the tally's; (d) without
-- Premium the hero's two keys are there; (e) an ended climb, and a hunt off the Tower, carry neither key; (f) no client role executes the two.
do $chk$
declare
  v_u constant uuid[] := array['000000c0-0000-4000-a000-000000296001', '000000c0-0000-4000-a000-000000296002']::uuid[];
  v_s uuid[] := '{}'; v jsonb; v_id uuid; v_hunt text; v_fn text; i int;
begin
  foreach v_fn in array array['public.hr_hunt_analyzer_of(uuid,integer,uuid)', 'public.hr_hunt_analyzer_basic(jsonb)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then raise exception 'climb-gold §2(f): a client role executes %', v_fn; end if;
  end loop;
  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    for i in 1..2 loop
      insert into auth.users (id) values (v_u[i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[i], 'climb-gold probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u[i]::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'climb-gold: hr_create_character refused: %', v - 'envelope'; end if;
      v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'climb-gold: enter refused: %', v - 'envelope'; end if;
      select id into v_id from public.hunt_sessions where user_id = v_u[i] and slot = 0 and ended_at is null;
      v_s := v_s || v_id;
      update public.hunt_sessions set instance_id = (select h.instance_id from public.hunt_sessions h where h.id = v_s[1]), seat = i - 1, entered_at = now() - interval '30 minutes' where id = v_id;
      update public.hunt_session_tally set coins = 7 where session_id = v_id;
    end loop;
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, session_id)
      values (v_u[1], 0, 'hunt', 'tower_first', 3400, 3400, v_s[1]), (v_u[1], 0, 'hunt', 'tower_first', 7000, 7000, v_s[1]), (v_u[1], 0, 'hunt', 'tower_first', 11000, 11000, gen_random_uuid());
    if public.hr_hunt_analyzer_of(v_u[1], 0, v_s[1])->'hero' ? 'first_gold' then raise exception 'climb-gold §2(e): a hunt off the Tower says climb gold'; end if;
    for i in 1..2 loop
      insert into public.tower_runs (session_id, user_id, slot, instance_id, hunt_id, start_floor, started_at)
        select h.id, h.user_id, h.slot, h.instance_id, r.hunt_id, 1, h.entered_at from public.hunt_sessions h, public.hr_tower_rules r where h.id = v_s[i] and r.id
        on conflict (session_id) do nothing;
    end loop;
    v := public.hr_hunt_analyzer_of(v_u[1], 0, v_s[1]);
    if (v->'hero'->>'first_gold')::bigint is distinct from 10400 or (v->'hero'->>'first_gold_h')::bigint is distinct from 20800 then
      raise exception 'climb-gold §2(a): the climb reads % gp, % an hour', v->'hero'->'first_gold', v->'hero'->'first_gold_h'; end if;
    if (v->'hero'->>'coins')::bigint is distinct from 7 or (v->'hero'->>'gold')::bigint is distinct from 7 or (v->'hero'->>'balance')::bigint is distinct from 7 then
      raise exception 'climb-gold §2(c): the tally''s figures moved: %', v->'hero'; end if;
    v := public.hr_hunt_analyzer_basic(v)->'hero';
    if (v->>'first_gold')::bigint is distinct from 10400 or (v->>'first_gold_h')::bigint is distinct from 20800 then raise exception 'climb-gold §2(d): without Premium the hero reads %', v; end if;
    v := public.hr_hunt_analyzer_of(v_u[2], 0, v_s[2]);
    if (v->'party'->>'first_gold')::bigint is distinct from 10400 or v->'hero' ? 'first_gold' then raise exception 'climb-gold §2(b): the second hero reads % and its party %', v->'hero'->'first_gold', v->'party'->'first_gold'; end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s[1];
    v := public.hr_hunt_analyzer_of(v_u[1], 0, v_s[1]);
    if v->'hero' ? 'first_gold' or v->'party' ? 'first_gold' or public.hr_hunt_analyzer_basic(v)->'hero' ? 'first_gold' then raise exception 'climb-gold §2(e): an ended climb still says its gold here'; end if;
    raise exception 'CLIMB-GOLD-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'CLIMB-GOLD-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
