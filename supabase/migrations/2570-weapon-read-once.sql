-- ════════════════════════════════════════════════════════════════════════
-- 2570-weapon-read-once.sql — A HERO'S WEAPON IS LOOKED UP ONCE A READ, AND A HERO WITH NO TALENT POINT WAITING WALKS NO ROAD.
--
-- STAGED, NOT APPLIED. After 2260-town-health-talents.sql. Applied as ONE transaction by the apply tool; never begin/commit here.
-- Ends with its §3 self-check. No number, rule or answer moves: every function below answers exactly what it did.
--
-- ── WHY (MEASURED) ───────────────────────────────────────────────────────────
-- tools/perf/hunt-profile.mjs --stmts, a watched Level 80 four on PostgreSQL 17, a save with its polls (2026-12-24): hr_vitals_of is read 38
--   times and took 101 of 407 ms, nearly all of it in hr_talent_hp_bp (2260). Three causes. Three pairs of runs with this file laid over: database CPU 15.4 to 13.3 s a party-hour.
-- (1) `where d.role_key = public.hr_hunt_weapon_of(...)` runs the function for every row of the table it filters: 675 weapon lookups a save.
--     In a scalar sub-select it is an init plan, run once.
-- (2) hr_talent_hp_bp held back the point auto-spend leaves for the Vow only when the hero had CHOSEN its Road (`follow`). A hero whose Road
--     is the one walked furthest (hr_talent_follow, the walk's own rule) looked as if a point waited, so every read walked its Roads again.
-- (3) its closing sum was planned again on every call.
--
-- ── EXPLOIT SURFACE / CONCURRENCY ───────────────────────────────────────────
-- None new: STABLE reads, no grant, signature or lock changed. Money surface: none.
-- ── REVERSIBLE ──────────────────────────────────────────────────────────────
-- Restate hr_talent_hp_bp from 2260; replace `(select public.hr_hunt_weapon_of(` with the bare call in the other two.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $pre$
begin
  if to_regprocedure('public.hr_talent_hp_bp(uuid,integer,integer)') is null then raise exception 'weapon-read-once §0: 2260-town-health-talents.sql comes first'; end if;
  if (select p.prosrc from pg_proc p where p.oid = 'public.hr_talent_hp_bp(uuid,integer,integer)'::regprocedure) not like all (array['%TOWN-HEALTH-TALENTS (2260)%', '%c.vow_level%']) then
    raise exception 'weapon-read-once §0: hr_talent_hp_bp is not 2260''s body: re-derive §1 from the live one'; end if;
end $pre$;

-- ── §1 THE TALENTS' SHARE OF HEALTH ──────────────────────────────────────────
create or replace function public.hr_talent_hp_bp(p_user uuid, p_slot integer, p_level integer)
returns integer language plpgsql stable set search_path = public, pg_catalog set plan_cache_mode = force_generic_plan as $fn$
declare v_auto boolean; v_hand text; v_mine jsonb; v_h jsonb; s jsonb; v_left int;
begin
  -- TOWN-HEALTH-TALENTS (2260): what the hero's own Talents add to its maximum Health with the weapon in hand, in hundredths of a percent, as
  -- the engine adds them (src/core/roads.js effectsOf: a pick from its step on, the Vow at the last, an attribute's Bonus Ranks at 5n / (n + 4)).
  -- WEAPON-READ-ONCE (2570): the weapon looked up once, and the closing sum planned once.
  if not coalesce((select c.live from public.hr_talent_config c where c.id), false) then return 0; end if;
  select coalesce(ps.talent_auto, false), t.weapons, t.hearth into v_auto, v_mine, v_h
    from public.player_state ps left join public.hero_talents t on t.user_id = ps.user_id and t.slot = ps.slot
   where ps.user_id = p_user and ps.slot = p_slot;
  if not found or (not v_auto and v_mine is null) then return 0; end if;
  select d.discipline into v_hand from public.hr_talent_disciplines d where d.role_key = (select public.hr_hunt_weapon_of(p_user, p_slot));
  v_mine := coalesce(v_mine->v_hand, '{}'::jsonb); v_h := coalesce(v_h, '{}'::jsonb);
  -- auto-spend's points for a weapon type first taken in hand are placed when they are read (hr_talent_now); a hero with none waiting skips
  -- the walk, and the point auto-spend leaves for its Road's Vow is not one that waits (the Road the walk itself takes, hr_talent_follow)
  if v_auto then
    v_left := public.hr_talent_road_points(p_level) - coalesce(public.hr_talent_spent(v_mine), 0);
    if v_left = 1 and p_level >= (select c.vow_level from public.hr_talent_config c where c.id)
       and v_mine->'steps'->>public.hr_talent_follow(v_hand, v_mine) = '11' then v_left := 0; end if;
    if v_left > 0 or public.hr_talent_hearth_points(p_level) > public.hr_talent_hearth_spent(v_h)
       or coalesce(jsonb_array_length(v_mine->'both'), 0) < public.hr_talent_both_points(p_level) then
      s := public.hr_talent_now(p_user, p_slot);
      v_mine := coalesce(s->'weapons'->v_hand, '{}'::jsonb); v_h := coalesce(s->'hearth', '{}'::jsonb);
    end if;
  end if;
  return coalesce((
    select round(sum(case h.kind
        when 'hearth' then h.bp * least(r.n, c.hearth_max) + case when r.n > c.hearth_max then h.bp * 5.0 * (r.n - c.hearth_max) / (r.n - c.hearth_max + 4) else 0 end
        when 'vow' then case when r.n >= c.steps then h.bp else 0 end
        else case when r.n >= case h.pick when 'c1' then 4 else 8 end
                   and (v_mine->'picks'->>(h.road || '.' || h.pick) = h.id or coalesce(v_mine->'both', '[]'::jsonb) ? (h.road || '.' || h.pick)) then h.bp else 0 end end))::int
      from public.hr_talent_health h cross join public.hr_talent_config c
      cross join lateral (select coalesce((case when h.kind = 'hearth' then v_h->>h.id else v_mine->'steps'->>h.road end)::int, 0) as n) r
     where c.id), 0);
end $fn$;
revoke all on function public.hr_talent_hp_bp(uuid, integer, integer) from public, anon, authenticated, service_role;

-- ── §2 THE OTHER READS OF THE WEAPON, SPLICED: ONE LOOKUP, NOT ONE A ROW ─────
do $splice$
declare f record; v_was text; v_now text;
begin
  for f in select * from (values ('public.hr_talent_now(uuid,integer)', 'd.role_key', 1), ('public.hr_hunt_settings_view(uuid,integer)', 'w.weapon_type', 2)) x(sig, col, n) loop
    if to_regprocedure(f.sig) is null then raise exception 'weapon-read-once §2: % is missing', f.sig; end if;
    v_was := pg_get_functiondef(f.sig::regprocedure);
    v_now := replace(v_was, f.col || ' = public.hr_hunt_weapon_of(p_user, p_slot)', f.col || ' = (select public.hr_hunt_weapon_of(p_user, p_slot))');
    if (length(v_now) - length(v_was)) <> f.n * length('(select )') and position(f.col || ' = (select public.hr_hunt_weapon_of(p_user, p_slot))' in v_was) = 0 then
      raise exception 'weapon-read-once §2: % does not read the weapon % times as it did', f.sig, f.n; end if;
    execute v_now;
  end loop;
end $splice$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ────────
do $check$
declare
  c_u constant uuid := '000000d7-0000-4000-a000-000000002570';
  v jsonb; s jsonb; v_lv int; n int := 0;
begin
  begin
    if has_function_privilege('authenticated', 'public.hr_talent_hp_bp(uuid,integer,integer)', 'execute') then raise exception '§3(a): a client can read the share'; end if;
    update public.hr_talent_config set live = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'weapon-read-once §3 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '§3-harness: hr_create_character refused: %', v; end if;

    -- (b) at every tenth Level, a hero whose Talents auto-spend has placed answers what the same hero answers with nothing stored (the walk's own answer)
    for v_lv in select generate_series(1, 151, 10) loop
      update public.player_state set active_kind = 'idle', active_id = null, talent_auto = true, level_xp = public.hr_char_xp_for_level(v_lv) where user_id = c_u and slot = 0;
      delete from public.hero_talents where user_id = c_u;
      v := to_jsonb(public.hr_talent_hp_bp(c_u, 0, v_lv));
      s := public.hr_talent_now(c_u, 0);
      insert into public.hero_talents (user_id, slot, weapons, hearth) values (c_u, 0, s->'weapons', s->'hearth');
      if to_jsonb(public.hr_talent_hp_bp(c_u, 0, v_lv)) is distinct from v then
        raise exception '§3(b): Level %: % waiting, % placed', v_lv, v, public.hr_talent_hp_bp(c_u, 0, v_lv); end if;
      if v <> '0'::jsonb then n := n + 1; end if;
      if (public.hr_talent_now(c_u, 0)->>'placed')::int <> 0 then raise exception '§3(b): Level %: placed Talents were walked again', v_lv; end if;
    end loop;
    if n = 0 then raise exception '§3(b): no Level gave the hero any Health from Talents: nothing was compared'; end if;
    -- (c) the settings window still names the weapon's role
    if public.hr_hunt_settings_view(c_u, 0) is null then raise exception '§3(c): the settings view reads nothing'; end if;
    raise exception using errcode = 'HR257', message = 'rollback';
  exception when sqlstate 'HR257' then null;
  end;
  raise notice '2570-weapon-read-once: §3 green';
end $check$;
