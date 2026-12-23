-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1947-depth-at-the-end.sql: A HERO KEEPS THE DEPTH ITS HUNT ENDED AT
--
-- STATUS: supabase/migration-notes/1947-depth-at-the-end.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1929-depth-limit.sql (whose hr_danger_end_stamp this restates) and over the images pinned in §2.
--
-- WHY (found 2026-12-23, the hunt-ending check): a settle closes each session before it stores its own world, so the end stamp read the world of the save BEFORE. A
--   party that fell back twice in its last minute kept the step above both falls (measured: 622 for 586), a climbing one the step under its last climbs, and the next
--   hunt opened there. The same order lost the last save's half of 1929's records: a hero's own death ends its hunt, so it was never recorded.
-- RULE: a hunt that ends inside a settle ends at the step and Risk the hero left at, as the engine says it (`hunt.ended.danger`, combat-sim.js endMember). A death's
--   own drop is for the hunt that goes on: the fallen, and those its fall sent home, keep the step it struck at, as before.
-- FUNCTIONS: hr_danger_ends(p_members jsonb) (new: how each hero that ends in this settle left), hr_hunt_apply_instance (spliced: hands it to the stamp beside the
--   window's proof), hr_danger_end_stamp (restated: reads it, and folds the window's own report into the records).
-- SECURITY (S-276): only the settle door (hr_engine) carries the step, and it is held to what hr_danger_prove proved this window could stand at (`hi`), to the
--   deepest its Risk may stand at, and to the Risk the hunt froze. Outside a settle (a kick, a forfeit) nothing is said and the stored world stands, as before.
-- COST: no statement added to a settle in which nobody ends (one jsonpath test); an end folds one report.
-- EDGE: either order. An engine before it says no step, and the stored world stands as before; a server before it reads none.
-- REVERSIBLE: re-create the two functions from the images pinned below, drop hr_danger_ends. No column, no row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 HOW EACH HERO LEFT ──
create or replace function public.hr_danger_ends(p_members jsonb)
returns jsonb language plpgsql immutable set search_path = public, pg_catalog as $fn$
begin
  -- DEPTH-AT-END (1947-depth-at-the-end.sql): of a settle's members, those whose hunt ends in it, by session: the step and Risk the engine says each left at, and
  --   its window's half of the records (the tally takes it only after the session has closed)
  return (select coalesce(jsonb_object_agg(e.value->>'session', jsonb_build_object('step', e.value->'hunt'->'ended'->'danger'->'step', 'risk', e.value->'hunt'->'ended'->'danger'->'risk',
           'report', jsonb_build_object('held', e.value->'analyzer'->'report'->'held', 'died', e.value->'analyzer'->'report'->'died'))), '{}'::jsonb)
    from jsonb_array_elements(p_members) e where jsonb_typeof(e.value->'hunt'->'ended') = 'object');
end $fn$;
revoke all on function public.hr_danger_ends(jsonb) from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_danger_ends(jsonb) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §2 THE SETTLE SAYS IT, THE STAMP KEEPS IT ──
do $mig$
declare
  c_mark constant text := 'DEPTH-AT-END (1947-depth-at-the-end.sql)';
  c_find constant text := $o$    perform set_config('hr.danger_window', coalesce(public.hr_danger_prove(p_instance, v_world, v_win)::text, ''), true);$o$;
  c_repl constant text := $n$    -- DEPTH-AT-END (1947-depth-at-the-end.sql): and how each hero whose hunt ends in this window left, for its end stamp (hr_danger_end_stamp)
    perform set_config('hr.danger_window', coalesce((public.hr_danger_prove(p_instance, v_world, v_win) || case when p_members @? '$[*].hunt.ended.reason'
      then jsonb_build_object('ends', public.hr_danger_ends(p_members)) else '{}'::jsonb end)::text, ''), true);$n$;
  v_def text; v_md5 text; v_n int; r record;
begin
  for r in select * from (values
    ('public.hr_danger_end_stamp()', '34ebe2475ced17d33c6851fc623789ac'),
    ('public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', '7822d8d9b30e837f527fe939e901d3f2')) x(sig, pin) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if strpos(v_def, c_mark) > 0 then continue; end if;
    v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
    if v_md5 <> r.pin then raise exception 'PIN: % is neither the image this file was cut from nor its own: md5 % - another file moved it; re-derive', r.sig, v_md5; end if;
    if r.sig like '%hr_hunt_apply_instance%' then
      v_n := (length(v_def) - length(replace(v_def, c_find, ''))) / length(c_find);
      if v_n <> 1 then raise exception 'SPLICE: % holds the proof''s line % times', r.sig, v_n; end if;
      execute replace(v_def, c_find, c_repl);
    end if;
  end loop;
end $mig$;

create or replace function public.hr_danger_end_stamp()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_i public.hunt_instances%rowtype; v_w jsonb; v_p jsonb; v_e jsonb; v_step int; v_risk text; v_rep jsonb; v_held int; v_died bigint;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): a session on the scale ends with the stance and step its hunt stood at, and the hero's held step there.
  select * into v_i from public.hunt_instances where id = new.instance_id;
  if not found or v_i.risk is null then return new; end if;
  v_w := public.hr_danger_world(v_i.world);
  v_step := coalesce(case when jsonb_typeof(v_w->'step') = 'number' then (v_w->>'step')::int end, v_i.danger, 0);
  v_risk := coalesce(nullif(v_w->>'risk', ''), v_i.risk);
  -- DEPTH-AT-END (1947-depth-at-the-end.sql): the stored world is the save before's. A hunt that ends inside a settle ends at the step and Risk this hero left at
  --   (hr.danger_window `ends`, this settle's own), held to the highest step the settle proved, to the deepest that Risk may stand at, and to the Risk it froze.
  v_p := nullif(current_setting('hr.danger_window', true), '')::jsonb;
  if v_p->>'instance' = new.instance_id::text then v_e := v_p->'ends'->(new.id::text); end if;
  if jsonb_typeof(v_e->'step') = 'number' and jsonb_typeof(v_p->'hi') = 'number'
     and exists (select 1 from public.hr_danger_stances s join public.hr_danger_stances f on f.risk = v_i.risk where s.risk = v_e->>'risk' and s.rank <= f.rank) then
    v_risk := v_e->>'risk';
    v_step := least(floor((v_e->>'step')::numeric), (v_p->>'hi')::int, public.hr_danger_deepest(v_i.hunt_id, v_risk, v_i.depth_limit))::int;
  end if;
  new.risk_end := v_risk;
  new.danger_end := greatest(0, v_step);
  -- DEPTH-RECORDS (1643-hunt-depth-records.sql): the Risk it was entered on, which a death never changes
  new.risk_from := v_i.risk;
  -- DEPTH-LIMIT (1929-depth-limit.sql): the hero's records on this ground, off the hunt's own report (hr_hunt_report_ok bounded both): the deepest
  -- step held, only ever raised, and the last death's step and instant, only ever a later one. The window that ends it is not in the tally yet: folded here.
  select t.report into v_rep from public.hunt_session_tally t where t.session_id = new.id;
  if v_e is not null then v_rep := public.hr_hunt_report_add(v_rep, v_e->'report'); end if;
  v_held := case when jsonb_typeof(v_rep->'held') = 'number' then (v_rep->>'held')::int end;
  v_died := case when jsonb_typeof(v_rep->'died') = 'object' then (v_rep->'died'->>'at')::bigint end;
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, danger_held, deepest_held, died_step, died_at, updated_at)
    values (new.user_id, new.slot, v_i.hunt_id, 0, greatest(0, v_step), v_held, case when v_died is not null then (v_rep->'died'->>'from')::int end,
            to_timestamp(v_died / 1000.0), now())
    on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held, deepest_held = greatest(d.deepest_held, excluded.deepest_held),
      died_step = case when excluded.died_at > coalesce(d.died_at, '-infinity') then excluded.died_step else d.died_step end,
      died_at = greatest(d.died_at, excluded.died_at);
  return new;
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), every probe rolled back ──
-- (a) hr_danger_ends names only the heroes that end, by session. (b) an end with no settle keeps the stored world's step, or the start's before one is stored.
-- (c) an end inside its settle keeps the step and Risk it left at, deeper or shallower than the stored one, and the window's own death and deepest step are recorded.
-- (d) a step past the window's proof is held to it, one past what Steady may stand at to the ground's top; a Risk over the frozen one, another hunt's settle and a
--     window off the scale say nothing. (e) the settle hands it over. (f) no role runs hr_danger_ends. (g) nothing leaked.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000001947'; v_hunt constant text := 'muster_barrows'; v jsonb; v_sid uuid; v_ins uuid; v_top int; v_start int; v_role text; r record; t record;
  v_at constant bigint := (extract(epoch from date_trunc('second', now())) * 1000)::bigint - 60000;
begin
  -- (f)
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_danger_ends(jsonb)', 'execute') then raise exception 'depth-at-end §4(f): % runs hr_danger_ends', v_role; end if;
  end loop;
  -- (a)
  v := public.hr_danger_ends('[{"session": "a", "hunt": {"ended": {"reason": "left", "danger": {"step": 7, "risk": "bold"}}}, "analyzer": {"report": {"held": 6}}}, {"session": "b", "hunt": {"ended": null}},
    {"session": "c", "hunt": {"ended": {"reason": "died"}}}]');
  if v->'a' is distinct from '{"step": 7, "risk": "bold", "report": {"held": 6, "died": null}}'::jsonb or v ? 'b' or not v ? 'c' or v->'c'->>'step' is not null then
    raise exception 'depth-at-end §4(a): hr_danger_ends answers %', v; end if;
  -- (e)
  if strpos(pg_get_functiondef('public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)'::regprocedure), 'jsonb_build_object(''ends'', public.hr_danger_ends(p_members))') = 0 then
    raise exception 'depth-at-end §4(e): the settle never says how a hero left'; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'depth-at-end §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'depth-at-end §4: hr_create_character refused: %', v; end if;
    select g.top_step into v_top from public.hr_danger_grounds g where g.hunt_id = v_hunt;
    insert into public.hero_plans (user_id, slot) values (v_u, 0) on conflict (user_id, slot) do nothing;
    -- each a hunt frozen at `opens` less the start margin (its world still unstored), then one end: `said` what its settle holds for it, `want` the step and Risk kept
    for t in select * from (values
      ('(b) no settle', 'bold', null::jsonb, 0, 'bold'),
      ('(c) a fall', 'bold', '{"hi": 200, "e": {"step": 60, "risk": "bold", "report": {"held": 78, "died": null}}}', 60, 'bold'),
      ('(c) a climb', 'steady', '{"hi": 200, "e": {"step": 130, "risk": "steady", "report": {"held": 90, "died": null}}}', 130, 'steady'),
      ('(c) after a death', 'bold', '{"hi": 200, "e": {"step": 20, "risk": "steady", "report": {}}}', 20, 'steady'),
      ('(d) past the proof', 'bold', '{"hi": 140, "e": {"step": 900, "risk": "bold", "report": {}}}', 140, 'bold'),
      ('(d) past the top on Steady', 'bold', '{"hi": 990, "e": {"step": 980, "risk": "steady", "report": {}}}', -1, 'steady'),
      ('(d) over the frozen Risk', 'steady', '{"hi": 200, "e": {"step": 60, "risk": "bold", "report": {}}}', 0, 'steady'),
      ('(d) another hunt''s settle', 'bold', '{"hi": 200, "other": true, "e": {"step": 60, "risk": "bold", "report": {}}}', 0, 'bold'),
      ('(d) off the scale', 'bold', '{"tier": true, "e": {"step": 60, "risk": "bold", "report": {}}}', 0, 'bold')) x(name, risk, said, step, ends) loop
      update public.hero_plans set risk = t.risk where user_id = v_u and slot = 0;
      insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values (v_u, 0, v_hunt, 0, 120)
        on conflict (user_id, slot, hunt_id) do update set danger_held = 120;
      v_sid := public.hr_hunt_new_session(v_u, 0, v_hunt, null, 0, null);
      select i.id, i.danger into v_ins, v_start from public.hunt_instances i join public.hunt_sessions h on h.instance_id = i.id where h.id = v_sid;
      if t.said is not null then
        perform set_config('hr.danger_window', (t.said - 'e' - 'other' || jsonb_build_object('instance', case when t.said ? 'other' then gen_random_uuid() else v_ins end,
          'ends', jsonb_build_object(v_sid::text, t.said->'e')))::text, true);
      end if;
      update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sid;
      perform set_config('hr.danger_window', '', true);
      select h.risk_end, h.danger_end, d.danger_held into r from public.hunt_sessions h join public.hunt_density d on d.user_id = h.user_id and d.slot = h.slot and d.hunt_id = h.hunt_id where h.id = v_sid;
      if r.risk_end is distinct from t.ends or r.danger_end is distinct from r.danger_held
         or r.danger_end is distinct from (case t.step when 0 then v_start when -1 then v_top else t.step end) then
        raise exception 'depth-at-end §4%: the hunt ended at % and the hero keeps %, want % %', t.name, r.risk_end || ' ' || r.danger_end, r.danger_held, t.ends, t.step; end if;
    end loop;
    select d.deepest_held, d.died_at into r from public.hunt_density d where d.user_id = v_u and d.slot = 0 and d.hunt_id = v_hunt;
    if r.deepest_held is distinct from 90 or r.died_at is not null then raise exception 'depth-at-end §4(c): the records read %', r; end if;
    -- the death that ends the hunt, over a tally that never saw it
    v_sid := public.hr_hunt_new_session(v_u, 0, v_hunt, null, 0, null);
    insert into public.hunt_session_tally (session_id, user_id, slot, report) values (v_sid, v_u, 0, jsonb_build_object('deep', 99, 'held', 95)) on conflict (session_id) do update set report = excluded.report;
    perform set_config('hr.danger_window', jsonb_build_object('instance', (select h.instance_id from public.hunt_sessions h where h.id = v_sid), 'hi', 200, 'ends', jsonb_build_object(v_sid::text,
      jsonb_build_object('step', 97, 'risk', 'bold', 'report', jsonb_build_object('held', 92, 'died', jsonb_build_object('at', v_at, 'from', 97)))))::text, true);
    update public.hunt_sessions set ended_at = now(), end_reason = 'died' where id = v_sid;
    perform set_config('hr.danger_window', '', true);
    select d.deepest_held, d.died_step, d.died_at, d.danger_held into r from public.hunt_density d where d.user_id = v_u and d.slot = 0 and d.hunt_id = v_hunt;
    if r.deepest_held is distinct from 95 or r.died_step is distinct from 97 or r.died_at is distinct from to_timestamp(v_at / 1000.0) or r.danger_held is distinct from 97 then
      raise exception 'depth-at-end §4(c): the death that ended the hunt reads %', r; end if;
    raise exception using errcode = 'HR947', message = 'depth-at-end §4 complete - rolling back';
  exception when sqlstate 'HR947' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.danger_window', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) then raise exception 'depth-at-end §4(g): a probe row leaked'; end if;
  raise notice 'depth-at-end: a hero keeps the depth its hunt ended at';
end $chk$;
