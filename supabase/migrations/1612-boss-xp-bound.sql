-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — 1612 A WALKING BOSS PAYS BY ITS HEALTH: THE SERVER'S CEILING (systems audit item 15, backend-architect, 2026-12-22)
--
-- WHY. The owner ruled (2026-12-22) that a boss gives more XP than the monsters around it. On four open grounds a boss walks among the pack, and the
-- engine now pays its kill bossXpPm of the Level share and every other kill there a little under it (src/core/hunt/danger.js killWeight), so an hour
-- pays what it paid. hr_danger_bound held a kill to the plain share's ceiling, so a settle whose only kill was the boss could be refused.
--
-- THE CHANGE. hr_danger_bound, restated whole: its level_xp_max is raised by the ground's boss_xp_pm (hr_danger_grounds, 1607), 1000 on every ground with no walking boss,
-- where nothing moves. It is a ceiling a kill, not what a kill pays: the engine alone writes a settle's XP. Rounded up, as the ceiling it raises is.
-- EDGE: before (an older engine pays under this ceiling; a newer engine needs it). REVERSIBLE: re-apply 1056's hr_danger_bound.
-- PRE-EA SECURITY LIST: S-203 (Level XP credit bound).
-- ════════════════════════════════════════════════════════════════════════

do $pre$
begin
  if to_regprocedure('public.hr_danger_bound(uuid,uuid,integer,bigint)') is null or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_grounds' and column_name = 'boss_xp_pm') then
    raise exception 'PRECONDITION: 1056-danger-scale.sql and 1607-ash-gardens-coin-danger-catalogue.generated.sql first'; end if;
end $pre$;

-- RESTATED WHOLE (tests/patch-chain-guard.mjs PATCH-3: 1562-world-boss.sql spliced it once already): 1562's image with the boss's line.
CREATE OR REPLACE FUNCTION public.hr_danger_bound(p_instance uuid, p_user uuid, p_slot integer, p_window_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_p  jsonb;
  v_r  public.hr_danger_rules%rowtype;
  v_g  public.hr_danger_grounds%rowtype;
  v_lv int; v_xp bigint;
begin
  -- DANGER-SCALE (1056-danger-scale.sql)
  begin v_p := nullif(current_setting('hr.danger_window', true), '')::jsonb; exception when others then v_p := null; end;
  if v_p is null or v_p->>'instance' is distinct from p_instance::text then
    perform public.hr_reject('danger_unproved', jsonb_build_object('instance', p_instance)); end if;
  if v_p ? 'tier' then return null; end if;
  select * into v_r from public.hr_danger_rules r where r.id;
  if not found then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_danger_rules')); end if;
  select g.* into v_g from public.hunt_instances i join public.hr_danger_grounds g on g.hunt_id = i.hunt_id where i.id = p_instance;
  if not found then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_danger_grounds', 'instance', p_instance)); end if;
  v_lv := public.hr_char_level((select ps.level_xp from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot));
  v_xp := greatest(public.hr_danger_level_xp_max(v_lv), public.hr_danger_level_xp_max(greatest(1, v_lv - 1)),
                   public.hr_danger_level_xp_max(greatest(1, v_lv - 2)));
  v_xp := ceil(v_xp * v_g.boss_xp_pm / 1000.0)::bigint;  -- BOSS-XP-BOUND (1612-boss-xp-bound.sql): a walking boss's kill
  return jsonb_build_object('step', (v_p->>'step')::int, 'top', (v_p->>'top')::int,
    'hp_pm', ceil(1000 * power(1 + v_r.power_step_ppm / 1000000.0, (v_p->>'hi')::int) * v_g.share_pm_max / 1000.0),
    'coin_pm', v_g.coin_pm_max, 'level_xp_max', ceil(v_xp * v_g.kill_xp_pm / 1000.0)::bigint);  -- WORLD-BOSS (1562-world-boss.sql): kill_xp_pm
end $function$;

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
