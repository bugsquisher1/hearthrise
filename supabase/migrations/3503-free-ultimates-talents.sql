-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3503-free-ultimates-talents.sql: AN ULTIMATE IS NEVER A PICK, AND AUTO-ALLOCATE SWEARS ITS VOW
--
-- STATUS: supabase/migration-notes/3503-free-ultimates-talents.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). It runs after 3502 (the Talent rows without the eight third choices). AFTER the
-- hr-accrue deploy (3500 is), before the client that reads them.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- Tyler, 2026-12-28: every Ultimate Ability is free with its Talent Tree at the eighth point, whichever Talent is picked there. Eight older ones were
-- the third choice at that pick.
-- hr_talent_walk     auto-spend also takes its own Road's Vow from the Vow's Level (but those of hr_talent_config.vow_by_hand, a point kept for each); on every Road
--                    it takes the recommended Talent, not only on its own. Same signature and grants.
-- hero_talents, hero_talent_builds   a build that picked one of the eight now holds the Road's recommended Talent there and has the Ultimate free. It
--   loses nothing, and the pick is free to switch in town. Each hero moved is journalled in hero_talent_log (verb 'learn', pick = the old one).
-- EXPLOIT SURFACE: none new. No point, price or limit moves: hr_talent_problem judges a build as before.
-- REVERSIBILITY: re-apply hr_talent_walk from 1946-talent-roads.sql and 2866's rows; the old picks are in hero_talent_log.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_talent_walk(text,jsonb,jsonb,integer,boolean)') is null or to_regclass('public.hero_talent_builds') is null then
    raise exception 'PRECONDITION: apply 1946-talent-roads.sql first'; end if;
  if exists (select 1 from public.hr_talent_roads where cardinality(c2) > 2) then
    raise exception 'PRECONDITION: apply 3502-free-ultimates-roads-catalogue.generated.sql first'; end if;
end $mig$;

-- ── §1 AUTO-SPEND ────────────────────────────────────────────────────────────
create or replace function public.hr_talent_walk(p_weapon text, p_mine jsonb, p_hearth jsonb, p_level integer, p_with_hearth boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  c public.hr_talent_config%rowtype; m public.hr_talent_roads%rowtype; r public.hr_talent_roads%rowtype;
  v_steps jsonb := coalesce(p_mine->'steps', '{}'::jsonb); v_picks jsonb := coalesce(p_mine->'picks', '{}'::jsonb);
  v_both jsonb := coalesce(p_mine->'both', '[]'::jsonb); v_bonus jsonb := coalesce(p_mine->'bonus', '{}'::jsonb); v_h jsonb := coalesce(p_hearth, '{}'::jsonb);
  v_left int; v_n int; v_far int; v_k int; v_id text; v_key text; v_placed int := 0; v_hand boolean; v_waits int;
begin
  -- FREE-ULTIMATES (3503; src/core/roads.js autoSpend): every point left, along the Road p_mine follows to its Vow (from the Vow's Level), then the
  -- others up to theirs, and the three attributes beside it. A Vow in c.vow_by_hand is the player's to take: one point waits for it.
  select * into c from public.hr_talent_config where id;
  select * into m from public.hr_talent_roads x where x.id = public.hr_talent_follow(p_weapon, p_mine);
  if not found then return jsonb_build_object('mine', p_mine, 'hearth', v_h, 'placed', 0); end if;
  v_left := public.hr_talent_road_points(p_level) - public.hr_talent_spent(p_mine);
  v_hand := m.id = any (c.vow_by_hand);
  if v_left > 0 then
    for r in select * from public.hr_talent_roads x where x.weapon = p_weapon order by (x.id <> m.id), x.ord loop
      v_n := coalesce((v_steps->>r.id)::int, 0);
      loop
        v_waits := case when v_hand and r.id <> m.id and coalesce((v_steps->>m.id)::int, 0) = c.steps - 1 and p_level >= c.vow_level then 1 else 0 end;
        exit when v_left <= v_waits or v_n >= case when r.id = m.id and not v_hand then c.steps else c.steps - 1 end;
        if v_n = c.half then
          select count(*) into v_far from jsonb_each_text(v_steps) e where e.value::int > c.half;
          exit when v_far > 1 or (v_far = 1 and p_level < c.second_road_level);
        end if;
        if v_n = c.steps - 1 then
          -- the Vow: a hero that swore another already waits for the second one's Level
          select count(*) into v_far from jsonb_each_text(v_steps) e where e.value::int = c.steps;
          exit when p_level < case when v_far > 0 then c.second_vow_level else c.vow_level end;
        end if;
        if v_n = 3 then v_picks := v_picks || jsonb_build_object(r.id || '.c1', r.c1[1 + r.picks[1]]); end if;
        if v_n = 7 then v_picks := v_picks || jsonb_build_object(r.id || '.c2', r.c2[1 + r.picks[2]]); end if;
        v_n := v_n + 1; v_left := v_left - 1; v_placed := v_placed + 1;
        v_steps := v_steps || jsonb_build_object(r.id, v_n);
      end loop;
    end loop;
    v_n := coalesce((v_steps->>m.id)::int, 0);
    v_k := v_left - case when v_hand and v_n = c.steps - 1 and p_level >= c.vow_level then 1 else 0 end;
    if v_n >= c.steps - 1 and v_k > 0 then
      v_bonus := v_bonus || jsonb_build_object(m.id, coalesce((v_bonus->>m.id)::int, 0) + v_k);
      v_placed := v_placed + v_k;
    end if;
  end if;
  if p_with_hearth then
    v_left := public.hr_talent_hearth_points(p_level) - public.hr_talent_hearth_spent(v_h);
    foreach v_id in array m.hearth loop
      v_n := coalesce((v_h->>v_id)::int, 0);
      v_k := least(v_left, c.hearth_max - v_n, c.hearth_points - public.hr_talent_hearth_spent(v_h, c.hearth_max));
      if v_k > 0 then v_h := v_h || jsonb_build_object(v_id, v_n + v_k); v_left := v_left - v_k; v_placed := v_placed + v_k; end if;
    end loop;
    while v_left > 0 loop
      -- past the thirty: Bonus Ranks, one full attribute after another
      select e.key into v_id from jsonb_each_text(v_h) e where e.value::int >= c.hearth_max order by e.value::int, array_position(c.attributes, e.key) limit 1;
      exit when not found;
      v_h := v_h || jsonb_build_object(v_id, (v_h->>v_id)::int + 1); v_left := v_left - 1; v_placed := v_placed + 1;
    end loop;
  end if;
  v_k := public.hr_talent_both_points(p_level) - jsonb_array_length(v_both);
  if v_k > 0 then
    for v_key in select x.id || '.' || p.c from public.hr_talent_roads x, (values ('c1'), ('c2')) p(c) where x.weapon = p_weapon order by (x.id <> m.id), x.ord, p.c loop
      exit when v_k <= 0;
      if v_picks ? v_key and not v_both ? v_key then v_both := v_both || to_jsonb(v_key); v_k := v_k - 1; v_placed := v_placed + 1; end if;
    end loop;
  end if;
  return jsonb_build_object('mine', coalesce(p_mine, '{}'::jsonb) || jsonb_build_object('steps', v_steps, 'picks', v_picks, 'both', v_both, 'bonus', v_bonus), 'hearth', v_h, 'placed', v_placed);
end $fn$;

-- ── §2 THE EIGHT OLD PICKS ───────────────────────────────────────────────────
do $mig$
declare
  v_old constant text[] := array['landslide.c2:hammerfall', 'thresher.c2:let_fly', 'arrow_storm.c2:short_fuse', 'firing_line.c2:bowled_over', 'pinned_down.c2:tear_loose', 'hearthkeeper.c2:breaking_wave', 'spreading_ink.c2:loose_binding', 'crosswind.c2:through_the_ranks'];
  o text; v_key text; v_was text; v_now text; r record; v_n int := 0; v_b int := 0; v_rows int;
begin
  foreach o in array v_old loop
    v_key := split_part(o, ':', 1); v_was := split_part(o, ':', 2);
    -- run again after 3563 the sword alone's trees are gone: nothing of theirs is left to move (this file ran once while they stood)
    continue when split_part(v_key, '.', 1) = 'crosswind' and not exists (select 1 from public.hr_talent_roads x where x.id = 'crosswind')
      and exists (select 1 from public.hr_talent_roads x where x.id = 'pinwheel');
    select x.c2[1 + x.picks[2]] into v_now from public.hr_talent_roads x where x.id || '.c2' = v_key;
    if v_now is null then raise exception 'FREE-ULTIMATES: no recommended Talent for %', v_key; end if;
    for r in select t.user_id, t.slot, w.key as weapon from public.hero_talents t cross join lateral jsonb_each(t.weapons) w
              where w.value->'picks'->>v_key = v_was loop
      update public.hero_talents t set weapons = jsonb_set(t.weapons, array[r.weapon, 'picks', v_key], to_jsonb(v_now)), updated_at = now()
        where t.user_id = r.user_id and t.slot = r.slot;
      insert into public.hero_talent_log (user_id, slot, verb, node, pick, n, level, meta)
        values (r.user_id, r.slot, 'learn', r.weapon, v_was, 0, coalesce(public.hr_level_of(r.user_id, r.slot), 1), jsonb_build_object('free_ultimate', v_key, 'now', v_now));
      v_n := v_n + 1;
    end loop;
    update public.hero_talent_builds b set build = jsonb_set(b.build, array['picks', v_key], to_jsonb(v_now)) where b.build->'picks'->>v_key = v_was;
    get diagnostics v_rows = row_count;
    v_b := v_b + v_rows;
  end loop;
  raise notice 'FREE-ULTIMATES: % learned builds and % saved builds moved', v_n, v_b;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
do $$
declare c public.hr_talent_config%rowtype; r public.hr_talent_roads%rowtype; m jsonb; lv int; v_why text; v_before jsonb;
begin
  select * into c from public.hr_talent_config where id;
  for r in select * from public.hr_talent_roads loop
    foreach lv in array array[1, 16, c.vow_level - 1, c.vow_level, 100, 1000] loop
      m := public.hr_talent_walk(r.weapon, jsonb_build_object('follow', r.id), '{}'::jsonb, lv, true)->'mine';
      v_why := public.hr_talent_problem(jsonb_build_object('steps', m->'steps', 'picks', m->'picks', 'both', m->'both', 'bonus', m->'bonus'), '{}'::jsonb, lv);
      if v_why is not null then raise exception 'VERIFY: auto-spend along % at Level % is refused: %', r.id, lv, v_why; end if;
      if exists (select 1 from jsonb_each_text(m->'steps') e where e.value::int = c.steps and (e.key <> r.id or lv < c.vow_level)) then
        raise exception 'VERIFY: auto-spend along % swore the wrong Vow at Level %: %', r.id, lv, m->'steps'; end if;
      if public.hr_talent_spent(m) <> public.hr_talent_road_points(lv) - (case when r.id = any (c.vow_by_hand) then 1 else 0 end) and lv >= 100 then
        raise exception 'VERIFY: auto-spend along % left points at Level %', r.id, lv; end if;
    end loop;
    if coalesce((m->'steps'->>r.id)::int, 0) <> c.steps - (case when r.id = any (c.vow_by_hand) then 1 else 0 end) then raise exception 'VERIFY: auto-spend along % and its Vow: %', r.id, m->'steps'; end if;
    -- walked again it places nothing
    v_before := public.hr_talent_walk(r.weapon, m, '{}'::jsonb, 1000, false);
    if (v_before->>'placed')::int <> 0 then raise exception 'VERIFY: a finished walk along % placed % more', r.id, v_before->>'placed'; end if;
  end loop;
  if exists (select 1 from public.hero_talents t cross join lateral jsonb_each(t.weapons) w cross join lateral jsonb_each_text(coalesce(w.value->'picks', '{}'::jsonb)) p
              join public.hr_talent_roads x on x.id || '.c2' = p.key where not (p.value = any (x.c2))) then
    raise exception 'VERIFY: a hero still holds a Talent the rows do not know'; end if;
  if public.hr_talent_build_of('dual_axe', '{"steps": {"thresher": 8}, "picks": {"thresher.c1": "wide_swing", "thresher.c2": "let_fly"}}'::jsonb) is not null then
    raise exception 'VERIFY: an Ultimate was taken as a pick'; end if;
end $$;
