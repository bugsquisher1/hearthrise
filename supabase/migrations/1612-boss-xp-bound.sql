-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — 1612 A WALKING BOSS PAYS BY ITS HEALTH: THE SERVER'S CEILING (systems audit item 15, backend-architect, 2026-12-22)
--
-- WHY. The owner ruled (2026-12-22) that a boss gives more XP than the monsters around it. On four open grounds a boss walks among the pack, and the
-- engine now pays its kill bossXpPm of the Level share and every other kill there a little under it (src/core/hunt/danger.js killWeight), so an hour
-- pays what it paid. hr_danger_bound held a kill to the plain share's ceiling, so a settle whose only kill was the boss could be refused.
--
-- THE CHANGE. hr_danger_bound's level_xp_max is raised by the ground's boss_xp_pm (hr_danger_grounds, 1607), 1000 on every ground with no walking boss,
-- where nothing moves. It is a ceiling a kill, not what a kill pays: the engine alone writes a settle's XP. Rounded up, as the ceiling it raises is.
-- EDGE: before (an older engine pays under this ceiling; a newer engine needs it). REVERSIBLE: re-apply 1056's hr_danger_bound.
-- PRE-EA SECURITY LIST: S-199 (Level XP credit bound).
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_def text; c_fn constant text := 'public.hr_danger_bound(uuid,uuid,integer,bigint)';
  c_was constant text := '  return jsonb_build_object(''step'', (v_p->>''step'')::int';
  c_now constant text := '  v_xp := ceil(v_xp * v_g.boss_xp_pm / 1000.0)::bigint;  -- BOSS-XP-BOUND (1612-boss-xp-bound.sql): a walking boss''s kill
  return jsonb_build_object(''step'', (v_p->>''step'')::int';
begin
  if to_regprocedure(c_fn) is null or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_grounds' and column_name = 'boss_xp_pm') then
    raise exception 'PRECONDITION: 1056-danger-scale.sql and 1607-ash-gardens-coin-danger-catalogue.generated.sql first'; end if;
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), chr(13), '');
  if strpos(v_def, c_now) = 0 then
    if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then
      raise exception 'ANCHOR: hr_danger_bound no longer answers by this line once; another file moved it, re-derive'; end if;
    execute replace(v_def, c_was, c_now);
  end if;
end $mig$;

-- ── GRANTS: internal, as before ──
do $grants$
declare v_role text;
begin
  revoke all on function public.hr_danger_bound(uuid, uuid, int, bigint) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_danger_bound(uuid, uuid, int, bigint) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK, rolled back whole ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-00000016120a';
  v jsonb; v_iid uuid := gen_random_uuid(); v_pm int; v_max bigint; v_lv int; v_hunt text; v_role text;
begin
  -- (a) no client or engine role runs it
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_danger_bound(uuid,uuid,integer,bigint)', 'execute') then
      raise exception 'boss-xp-bound (a): % can execute hr_danger_bound', v_role; end if;
  end loop;
  -- (b) four grounds carry a boss's pay, every other the plain share
  if (select count(*) from public.hr_danger_grounds where boss_xp_pm > 1000) <> 4 then raise exception 'boss-xp-bound (b): % grounds pay a boss by its Health', (select count(*) from public.hr_danger_grounds where boss_xp_pm > 1000); end if;
  -- (c) the bound on a boss's ground is the plain ceiling x its boss_xp_pm, and on a plain ground the plain ceiling
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'boss-xp-bound probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'boss-xp-bound harness: no hero: %', v; end if;
    v_lv := public.hr_char_level((select level_xp from public.player_state where user_id = c_u and slot = 0));
    v_max := greatest(public.hr_danger_level_xp_max(v_lv), public.hr_danger_level_xp_max(greatest(1, v_lv - 1)), public.hr_danger_level_xp_max(greatest(1, v_lv - 2)));
    foreach v_hunt in array array['millrace_sewer', 'wickstead'] loop
      v_iid := gen_random_uuid();
      insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values (v_iid, v_hunt, now(), now());
      perform set_config('hr.danger_window', jsonb_build_object('instance', v_iid, 'step', 0, 'top', 0, 'hi', 0)::text, true);
      select boss_xp_pm into v_pm from public.hr_danger_grounds where hunt_id = v_hunt;
      v := public.hr_danger_bound(v_iid, c_u, 0, 10000);
      if (v->>'level_xp_max')::bigint is distinct from ceil(v_max * v_pm / 1000.0)::bigint or ((v_hunt = 'wickstead') <> (v_pm = 1000)) then
        raise exception 'boss-xp-bound (c): % bounds a kill at % with % permille over %', v_hunt, v->'level_xp_max', v_pm, v_max; end if;
    end loop;
    raise exception 'HR_PROBE_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_PROBE_ROLLBACK' then raise; end if;
  end;
  perform set_config('hr.danger_window', '', true);
end $chk$;
