-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1929-depth-limit.sql: A DEPTH LIMIT ON BOLD, AND WHAT EACH HERO'S DEPTHS WERE
--
-- STATUS: supabase/migration-notes/1929-depth-limit.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1928-deep-bold-danger-catalogue.generated.sql (the limits, each ground's top) and the images pinned in §2.
--
-- WHY (owner 2026-12-23, "Build all four"): Bold may go past Depth 20, to a limit the player sets. The party's records on a ground (the deepest Depth it
--   held, the last death) are saved from the same day, for the control that will show them.
-- VERB (client): hr_hunt_depth_limit_set(p_slot int, p_limit int, p_idem uuid) -> { ok, limit, envelope } | { ok:false, error }: the caller's plan's Depth
--   Limit, a whole Depth inside hr_danger_rules depth_limit_min..max, refused never clamped; the leader's in a party; plays from the next hunt.
-- COLUMNS: hero_plans.depth_limit (null: hr_danger_rules.depth_limit_start), hunt_instances.depth_limit (frozen with the Risk, null off the scale or on a
--   hunt that ended before this file; one open at it: the top), hunt_density.deepest_held (only ever raised), .died_step and .died_at (the last death on that ground).
-- SPLICED, each over the one image pinned: hr_danger_freeze (freezes the limit; a start held past the top opens there on Bold alone),
--   hr_danger_prove (the stored step at or under the deepest one its Risk may stand at), hr_danger_end_stamp (the records),
--   hr_danger_view (`limit`, `deepest`, `deaths`, playing.limit), hr_hunt_instance_read (`depth_limit` beside the Risk), hr_hunt_report_ok and
--   hr_hunt_report_add (`held`, `died`), hr_store_step (a supply's price follows the pay past the top).
-- SECURITY (S-266): the client names one whole number and the catalogue bounds it. The step a world stands at is proved against the FROZEN limit and the
--   world's own Risk each settle, so neither a forged plan nor a forged world pays a deeper step. The records are display only: no gate, price or rank reads them.
-- COST: no statement added to a settle; the end stamp's one upsert writes three more columns.
-- EDGE: this file before the engine that reads `depth_limit`; an older engine stops at the top as before. A newer engine without it plays the start.
-- REVERSIBLE: re-create the eight functions from the images pinned below, drop the verb and its baseline row, then the columns. No hero loses anything it plays by.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE COLUMNS ──
do $mig$
begin
  if not exists (select 1 from public.hr_danger_rules r where r.id and r.depth_limit_start is not null)
     or exists (select 1 from public.hr_danger_grounds g where g.top_step is null or g.deep_steps is null) then
    raise exception 'PRECONDITION: 1928-deep-bold-danger-catalogue.generated.sql first (the Depth Limits and each ground''s top)'; end if;
end $mig$;
alter table public.hero_plans add column if not exists depth_limit int check (depth_limit between 1 and 1000);
alter table public.hunt_instances add column if not exists depth_limit int check (depth_limit between 1 and 1000);
alter table public.hunt_density add column if not exists deepest_held int check (deepest_held >= 0);
alter table public.hunt_density add column if not exists died_step int check (died_step >= 0);
alter table public.hunt_density add column if not exists died_at timestamptz;
-- A HUNT OPEN AT THIS APPLY was started under the ground's top, so it keeps the top (the lowest limit); a hunt started after it plays its leader's limit.
update public.hunt_instances i set depth_limit = r.depth_limit_min
  from public.hr_danger_rules r
 where r.id and i.risk is not null and i.depth_limit is null and exists (select 1 from public.hunt_sessions h where h.instance_id = i.id and h.ended_at is null);
comment on column public.hero_plans.depth_limit is '1929-depth-limit.sql: the deepest Depth this hero''s party may reach on Bold; null = hr_danger_rules.depth_limit_start. Written only by hr_hunt_depth_limit_set.';
comment on column public.hunt_instances.depth_limit is '1929-depth-limit.sql: the leader''s Depth Limit, frozen with the Risk (hr_danger_freeze); null off the scale, or on a hunt that ended before it.';
comment on column public.hunt_density.deepest_held is '1929-depth-limit.sql: the deepest step this hero ever held on the ground (a pull fought there with no fall back); only raised.';
comment on column public.hunt_density.died_step is '1929-depth-limit.sql: the step of the last death in a hunt this hero was on, and its instant (died_at).';

-- THE DEEPEST STEP a hunt on `p_hunt` may stand at on Risk `p_risk` under Depth Limit `p_limit` (src/core/hunt/danger.js deepestStep): the ground's top, and
-- past it only on a Risk that fights its pulls out.
create or replace function public.hr_danger_deepest(p_hunt text, p_risk text, p_limit int)
returns int language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- DEPTH-LIMIT (1929-depth-limit.sql)
  return (select least(r.step_max, g.top_step + case when s.break_off then 0
                   else g.deep_steps * greatest(0, coalesce(p_limit, r.depth_limit_start) - r.depth_limit_min) end)
            from public.hr_danger_grounds g cross join public.hr_danger_rules r join public.hr_danger_stances s on s.risk = p_risk
           where g.hunt_id = p_hunt and r.id);
end $fn$;
revoke all on function public.hr_danger_deepest(text, text, int) from public, anon, authenticated, service_role;

-- ── §2 THE EIGHT SPLICES ──
do $mig$
declare
  v_def text; v_md5 text; v_n int; r record;
begin
  for r in select * from (values
    ('public.hr_danger_freeze()', 'e92e49112bf0e9adc63a58d797536eb3', array[
      $o$v_start int; v_margin int; v_floor int;$o$,
      $o$  select hp.risk into v_risk from public.hero_plans hp$o$,
      $o$set risk = null, danger = null, danger_top = null, room_risk = v_room where$o$,
      $o$  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start, room_risk = null where$o$], array[
      $n$v_start int; v_margin int; v_floor int; v_limit int;$n$,
      $n$  select hp.risk, hp.depth_limit into v_risk, v_limit from public.hero_plans hp$n$,
      $n$set risk = null, danger = null, danger_top = null, depth_limit = null, room_risk = v_room where$n$,
      $n$  -- DEPTH-LIMIT (1929-depth-limit.sql): frozen with the Risk, and a start held from past the ground's top opens there on Bold alone
  v_limit := coalesce(v_limit, (select r.depth_limit_start from public.hr_danger_rules r where r.id));
  v_start := least(v_start, public.hr_danger_deepest(v_i.hunt_id, v_risk, v_limit));
  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start, depth_limit = v_limit, room_risk = null where$n$]),
    ('public.hr_danger_prove(uuid,text,bigint)', 'f05a6945d7d4d5754b6105f1ed3885db', array[
      $o$  v_step int; v_top int; v_climb int;$o$,
      $o$    if v_step > v_top + v_climb then$o$,
      $o$'hi', least(v_r.step_max, v_top + v_climb));$o$], array[
      $n$  v_step int; v_top int; v_climb int; v_deep int;$n$,
      $n$    -- DEPTH-LIMIT (1929-depth-limit.sql): no step past the deepest its own Risk may stand at, under the limit this hunt froze. A hunt still on the Risk
    -- it froze may stand where a settle already took it, so a later file that lowers the ground's top never refuses a hunt open past it
    v_deep := greatest(public.hr_danger_deepest(v_i.hunt_id, v_w->>'risk', v_i.depth_limit), case when v_w->>'risk' = v_i.risk then v_top end);
    if v_deep is null or v_step > v_deep then
      perform public.hr_reject('danger_deep', jsonb_build_object('step', v_step, 'deepest', v_deep, 'risk', v_w->'risk', 'limit', v_i.depth_limit)); end if;
    if v_step > v_top + v_climb then$n$,
      $n$'hi', least(v_r.step_max, v_top + v_climb, greatest(v_top, public.hr_danger_deepest(v_i.hunt_id, v_i.risk, v_i.depth_limit))));$n$]),
    ('public.hr_danger_end_stamp()', '747cd3cc0dcc70c328ecaacc8a6ac513', array[
      $o$v_w jsonb; v_step int;$o$,
      $o$  insert into public.hunt_density as d (user_id, slot, hunt_id, density, danger_held, updated_at)
    values (new.user_id, new.slot, v_i.hunt_id, 0, greatest(0, v_step), now())
    on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held;$o$], array[
      $n$v_w jsonb; v_step int; v_rep jsonb; v_held int; v_died bigint;$n$,
      $n$  -- DEPTH-LIMIT (1929-depth-limit.sql): the hero's records on this ground, off the hunt's own report (hr_hunt_report_ok bounded both): the deepest
  -- step held, only ever raised, and the last death's step and instant, only ever a later one
  select t.report into v_rep from public.hunt_session_tally t where t.session_id = new.id;
  v_held := case when jsonb_typeof(v_rep->'held') = 'number' then (v_rep->>'held')::int end;
  v_died := case when jsonb_typeof(v_rep->'died') = 'object' then (v_rep->'died'->>'at')::bigint end;
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, danger_held, deepest_held, died_step, died_at, updated_at)
    values (new.user_id, new.slot, v_i.hunt_id, 0, greatest(0, v_step), v_held, case when v_died is not null then (v_rep->'died'->>'from')::int end,
            to_timestamp(v_died / 1000.0), now())
    on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held, deepest_held = greatest(d.deepest_held, excluded.deepest_held),
      died_step = case when excluded.died_at > coalesce(d.died_at, '-infinity') then excluded.died_step else d.died_step end,
      died_at = greatest(d.died_at, excluded.died_at);$n$]),
    ('public.hr_danger_view(uuid,integer)', '47436074fda8a59cbb90d59e0af69fdc', array[
      $o$'from', v_i.risk, 'start', v_i.danger,$o$,
      $o$    -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): the pick remembered$o$,
      $o$    'playing', v_play);$o$], array[
      $n$'from', v_i.risk, 'start', v_i.danger, 'limit', coalesce(v_i.depth_limit, (select r.depth_limit_start from public.hr_danger_rules r where r.id)),$n$,
      $n$    -- DEPTH-LIMIT (1929-depth-limit.sql): the plan's limit on Bold, and each ground's records: the deepest step held, the last death's step and instant
    'limit', coalesce((select hp.depth_limit from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot), (select r.depth_limit_start from public.hr_danger_rules r where r.id)),
    'deepest', coalesce((select jsonb_object_agg(d.hunt_id, d.deepest_held order by d.hunt_id) from public.hunt_density d
                          where d.user_id = p_user and d.slot = p_slot and d.deepest_held is not null), '{}'::jsonb),
    'deaths', coalesce((select jsonb_object_agg(d.hunt_id, jsonb_build_array(d.died_step, (extract(epoch from d.died_at) * 1000)::bigint) order by d.hunt_id)
                          from public.hunt_density d where d.user_id = p_user and d.slot = p_slot and d.died_at is not null), '{}'::jsonb),
    -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): the pick remembered$n$,
      $n$    'playing', v_play);$n$]),
    ('public.hr_hunt_instance_read(uuid,integer)', '0daec9d89f3dd75447a9bb1d1996f937 011cef3aa2e758e5f68e36477004eb25', array[
      $o$|| jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)) end,$o$], array[
      $n$|| jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)
                                   -- DEPTH-LIMIT (1929-depth-limit.sql): how deep Bold may go, the limit the instance froze; null plays the start
                                   || jsonb_build_object('depth_limit', v_i.depth_limit)) end,$n$]),
    ('public.hr_hunt_report_ok(jsonb)', 'afb7343b94a8e5666681f082d7e12363', array[
      $o$  if p ? 'deep' or p ? 'falls' then$o$,
      $o$      when 'deep' then
        null;  -- DANGER-FALLS: proved above$o$], array[
      $n$  if p ? 'deep' or p ? 'falls' or p ? 'held' or p ? 'died' then$n$,
      $n$      when 'deep' then
        null;  -- DANGER-FALLS: proved above
      when 'held' then
        -- DEPTH-LIMIT (1929-depth-limit.sql): the deepest step held, at or under the deepest reached
        if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,4}$' then return false; end if;
        if (v_v #>> '{}')::int > (p->>'deep')::int then return false; end if;
      when 'died' then
        -- DEPTH-LIMIT: the last death, { at, from }, at or under the deepest reached
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) <> 2
           or jsonb_typeof(v_v->'at') is distinct from 'number' or (v_v->>'at') !~ '^[0-9]{1,14}$'
           or jsonb_typeof(v_v->'from') is distinct from 'number' or (v_v->>'from') !~ '^[0-9]{1,4}$' then return false; end if;
        if (v_v->>'from')::int > (p->>'deep')::int then return false; end if;$n$]),
    ('public.hr_hunt_report_add(jsonb,jsonb)', 'cc73af84580f8e193ff68a2744b727b2', array[
      $o$    'deep', greatest((a->>'deep')::bigint, (b->>'deep')::bigint), 'falls', v_falls,$o$], array[
      $n$    'deep', greatest((a->>'deep')::bigint, (b->>'deep')::bigint), 'falls', v_falls,
    -- DEPTH-LIMIT (1929-depth-limit.sql): the deepest step held, and the later of the two deaths (the first of one instant)
    'held', greatest((a->>'held')::bigint, (b->>'held')::bigint),
    'died', case when coalesce((b->'died'->>'at')::bigint, -1) > coalesce((a->'died'->>'at')::bigint, -1) then b->'died' else a->'died' end,$n$]),
    ('public.hr_store_step(uuid,uuid,integer)', '3d671527ad007866894e60f8adba64a8', array[
      $o$        select g.ref_step, s.ref_wage_step, r.gap_max into v_g$o$], array[
      $n$        -- DEPTH-LIMIT (1929-depth-limit.sql): past the ground's top the pay's ceiling rises a step a step, and the price with it (wage.js depthStep)
        select g.ref_step, s.ref_wage_step,
               r.gap_max + greatest(0, least(v_step - g.top_step, g.deep_steps * (r.depth_limit_max - r.depth_limit_min)))::int as gap_max into v_g$n$])
  ) x(sig, pin, a, b) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if strpos(v_def, 'DEPTH-LIMIT (1929-depth-limit.sql)') > 0 then continue; end if;
    v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
    -- (two pins: hr_hunt_instance_read before and after 1913-party-fall-together.sql, so the two files go on in either order)
    if v_md5 <> all (string_to_array(r.pin, ' ')) then raise exception 'PIN: % is neither the image this file was cut from nor its own: md5 % - another file moved it; re-derive', r.sig, v_md5; end if;
    for i in 1 .. array_length(r.a, 1) loop
      v_n := (length(v_def) - length(replace(v_def, r.a[i], ''))) / length(r.a[i]);
      if v_n <> 1 then raise exception 'SPLICE: % holds anchor % % times', r.sig, i, v_n; end if;
      v_def := replace(v_def, r.a[i], r.b[i]);
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── §3 THE VERB ──
create or replace function public.hr_hunt_depth_limit_set(p_slot int, p_limit int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'hunt_depth_limit_set'; v_uid uuid := auth.uid(); v_r jsonb; v_party uuid;
begin
  -- DEPTH-LIMIT (1929-depth-limit.sql): how deep the caller's plan may go on Bold, refused never clamped; the leader's in a party; plays from the next hunt.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not exists (select 1 from public.hr_danger_rules r where r.id and p_limit between r.depth_limit_min and r.depth_limit_max) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_limit')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties where id = v_party for update; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- the leader chooses the hunt settings, as hr_hunt_risk_set (Tyler 2026-10-20)
  if v_party is not null and not exists (select 1 from public.hunt_parties p where p.id = v_party and p.leader_user = v_uid and p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- (never updated_at: hr_hero_ground_of reads that clock for the plan's ground)
  insert into public.hero_plans as hp (user_id, slot, depth_limit) values (v_uid, p_slot, p_limit)
    on conflict (user_id, slot) do update set depth_limit = excluded.depth_limit;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  v_r := jsonb_build_object('ok', true, 'limit', p_limit);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;
revoke all on function public.hr_hunt_depth_limit_set(int, int, uuid) from public, anon, service_role;
grant execute on function public.hr_hunt_depth_limit_set(int, int, uuid) to authenticated;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_depth_limit_set(int, int, uuid) from %I', v_role);
      execute format('revoke all on function public.hr_danger_deepest(text, text, int) from %I', v_role); end if;
  end loop;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_hunt_depth_limit_set';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_depth_limit_set', 'p_slot integer, p_limit integer, p_idem uuid', 'authenticated',
   'added 1821 (depth-limit): how deep the caller''s own plan may go on Bold, a whole Depth inside the catalogue''s bounds; own slot, leader only, idempotent, the hunt gate; moves no value');

-- ── §4 SELF-CHECK (CLAUDE.md §4), every probe rolled back ──
-- (a) the verb: a limit past the catalogue, under it and none are refused, a good one is stored, projected and answered with the envelope, a replay repeats it.
-- (b) the freeze: Bold opens a hero held past the top there, Steady at the top, the limit frozen with it. (c) the prove: a step at the limit stands, one past
--     it and one past the top on Steady are refused. (d) the end stamp raises the deepest held and never lowers it, and keeps the later death.
-- (e) the report's bounds. (f) no client role runs hr_danger_deepest and the verb is authenticated's alone. (g) nothing leaked. (h) a hunt open at the apply is limited to the top.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000001821'; v_hunt constant text := 'muster_barrows'; v jsonb; v_top int; v_deep int; v_max int; v_min int; v_w public.hr_hunt_world_shape%rowtype;
  v_sid uuid; v_idem uuid := gen_random_uuid(); v_at timestamptz := date_trunc('second', now()) - interval '1 hour'; v_role text; r record; t record; q record;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_danger_deepest(text,text,integer)', 'execute') then raise exception 'depth-limit §4(f): % runs hr_danger_deepest', v_role; end if;
    if has_function_privilege(v_role, 'public.hr_hunt_depth_limit_set(integer,integer,uuid)', 'execute') <> (v_role = 'authenticated') then
      raise exception 'depth-limit §4(f): the verb''s grant to % is wrong', v_role; end if;
  end loop;
  -- (h)
  if exists (select 1 from public.hunt_instances i join public.hunt_sessions h on h.instance_id = i.id
              where h.ended_at is null and i.risk is not null and i.depth_limit is null) then raise exception 'depth-limit §4(h): an open hunt has no limit'; end if;
  select x.depth_limit_max, x.depth_limit_min into v_max, v_min from public.hr_danger_rules x where x.id;
  select g.top_step, g.top_step + g.deep_steps * (v_max - v_min) into v_top, v_deep from public.hr_danger_grounds g where g.hunt_id = v_hunt;
  if public.hr_danger_deepest(v_hunt, 'bold', v_max) <> v_deep or public.hr_danger_deepest(v_hunt, 'bold', v_min) <> v_top
     or public.hr_danger_deepest(v_hunt, 'steady', v_max) <> v_top or v_deep <= v_top then raise exception 'depth-limit §4: the deepest step reads wrong'; end if;
  -- (e)
  if not public.hr_hunt_report_ok('{"deep": 700, "held": 690, "died": {"at": 1800000000000, "from": 700}}') or public.hr_hunt_report_ok('{"deep": 700, "held": 701}')
     or public.hr_hunt_report_ok('{"held": 5}') or public.hr_hunt_report_ok('{"deep": 700, "died": {"at": 1, "from": 701}}') or public.hr_hunt_report_ok('{"deep": 700, "died": {"at": 1}}') then
    raise exception 'depth-limit §4(e): the report''s bounds do not hold'; end if;
  v := public.hr_hunt_report_add('{"deep": 700, "held": 690, "died": {"at": 5, "from": 700}}', '{"deep": 650, "held": 650, "died": {"at": 9, "from": 640}}');
  if v->>'held' <> '690' or v->'died' <> '{"at": 9, "from": 640}' or public.hr_hunt_report_add(v, '{}')->'died' <> v->'died' then raise exception 'depth-limit §4(e): two reports fold to %', v; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'depth-limit §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'depth-limit §4: hr_create_character refused: %', v; end if;
    -- (a)
    if public.hr_danger_view(v_u, 0)->>'limit' is distinct from (select x.depth_limit_start::text from public.hr_danger_rules x where x.id) then raise exception 'depth-limit §4(a): a hero who set none does not read the start'; end if;
    for r in select n from unnest(array[v_max + 1, v_min - 1, null]) u(n) loop
      if public.hr_hunt_depth_limit_set(0, r.n, gen_random_uuid())->>'error' is distinct from 'bad_limit' then raise exception 'depth-limit §4(a): a limit of % was not refused', r.n; end if;
    end loop;
    v := public.hr_hunt_depth_limit_set(0, v_max - 2, v_idem);
    if v->>'ok' <> 'true' or v->'envelope'->'danger'->>'limit' is distinct from (v_max - 2)::text then raise exception 'depth-limit §4(a): the verb answered %', left(v::text, 300); end if;
    if public.hr_hunt_depth_limit_set(0, v_min, v_idem)->>'limit' is distinct from (v_max - 2)::text then raise exception 'depth-limit §4(a): a replay wrote again'; end if;
    -- (b) and (c)
    insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values (v_u, 0, v_hunt, 0, v_deep + 200);
    select w.* into v_w from public.hr_hunt_world_shape w where w.id;
    for t in select * from (values (1, 'bold', v_max - 2, v_deep - 2 * (v_deep - v_top) / (v_max - v_min)), (2, 'bold', null, v_deep), (3, 'steady', v_max, v_top)) x(n, risk, lim, want) order by n loop
      update public.hero_plans set risk = t.risk, depth_limit = t.lim where user_id = v_u and slot = 0;
      update public.hunt_density set danger_held = v_deep + 200 where user_id = v_u and slot = 0 and hunt_id = v_hunt;   -- (each hunt's end writes its own)
      v_sid := public.hr_hunt_new_session(v_u, 0, v_hunt, null, 0, null);
      select i.* into r from public.hunt_instances i join public.hunt_sessions h on h.instance_id = i.id where h.id = v_sid;
      if r.danger <> t.want or r.depth_limit is distinct from coalesce(t.lim, v_max) then raise exception 'depth-limit §4(b): % limited to % opened at %, want %', t.risk, t.lim, r.danger, t.want; end if;
      -- (c) a stored world at the deepest step stands, one a step past it is refused, and so is one past the top once a death left it on Steady
      for q in select * from (values (t.risk, t.want, true), (t.risk, t.want + 1, false), ('steady', v_top + 1, false)) x(risk, step, stands) loop
        select jsonb_agg(case k.key when 'risk' then to_jsonb(q.risk) when 'danger' then to_jsonb(q.step) when 'cool' then '0'::jsonb else 'null'::jsonb end order by k.value::int)
          into v from jsonb_each_text(v_w.fields->'world') k;
        begin
          perform public.hr_danger_prove(r.id, jsonb_build_object('v', v_w.version, 's', v_w.shape, 'w', v)::text, 16000);
          if not q.stands then raise exception using errcode = 'HR822', message = format('depth-limit §4(c): a %s world at step %s was stored under a limit of %s', q.risk, q.step, t.lim); end if;
        exception when sqlstate 'HR822' then raise;
          when others then if q.stands or sqlerrm not like '%danger_deep%' then raise; end if;
        end;
      end loop;
      -- (c) a hunt open past a top lowered since: where a settle already took it stands on the Risk it froze, a step deeper does not, nor another Risk there
      update public.hunt_instances set danger_top = t.want + 3 where id = r.id;
      for q in select * from (values (t.risk, t.want + 3, true), (t.risk, t.want + 4, false), ('careful', t.want + 3, false)) x(risk, step, stands) loop
        select jsonb_agg(case k.key when 'risk' then to_jsonb(q.risk) when 'danger' then to_jsonb(q.step) when 'cool' then '0'::jsonb else 'null'::jsonb end order by k.value::int)
          into v from jsonb_each_text(v_w.fields->'world') k;
        begin
          perform public.hr_danger_prove(r.id, jsonb_build_object('v', v_w.version, 's', v_w.shape, 'w', v)::text, 16000);
          if not q.stands then raise exception using errcode = 'HR822', message = format('depth-limit §4(c): a %s world at step %s was stored past a lowered top', q.risk, q.step); end if;
        exception when sqlstate 'HR822' then raise;
          when others then if q.stands or sqlerrm not like '%danger_deep%' then raise; end if;
        end;
      end loop;
      update public.hunt_instances set danger_top = r.danger_top where id = r.id;
      -- (d) the records, off the report
      insert into public.hunt_session_tally (session_id, user_id, slot, report) values (v_sid, v_u, 0,
        jsonb_build_object('deep', v_deep, 'held', case t.n when 2 then v_deep else v_top - 5 end,
          'died', jsonb_build_object('at', (extract(epoch from v_at) * 1000)::bigint - case t.n when 2 then 0 else 60000 end, 'from', v_top + t.n)))
        on conflict (session_id) do update set report = excluded.report;
      update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sid;
    end loop;
    select d.deepest_held, d.died_step, d.died_at into r from public.hunt_density d where d.user_id = v_u and d.slot = 0 and d.hunt_id = v_hunt;
    if r.deepest_held is distinct from v_deep or r.died_at is distinct from v_at or r.died_step is distinct from v_top + 2 then raise exception 'depth-limit §4(d): the records read %', r; end if;
    if public.hr_danger_view(v_u, 0)->'deepest'->>v_hunt is distinct from v_deep::text or jsonb_array_length(public.hr_danger_view(v_u, 0)->'deaths'->v_hunt) <> 2 then
      raise exception 'depth-limit §4(d): the section reads %', public.hr_danger_view(v_u, 0); end if;
    raise exception using errcode = 'HR821', message = 'depth-limit §4 complete - rolling back';
  exception when sqlstate 'HR821' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) then raise exception 'depth-limit §4(g): a probe row leaked'; end if;
  raise notice 'depth-limit: the verb, the freeze, the records and the report hold';
end $chk$;
