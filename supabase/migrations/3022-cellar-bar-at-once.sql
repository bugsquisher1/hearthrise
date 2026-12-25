-- ═════════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3022-cellar-bar-at-once.sql — IN THE MILL CELLAR A CHANGE TO THE ACTION BAR OR A TALENT PLAYS AT ONCE (The First Adventure).
--
-- STATUS: supabase/migration-notes/3022-cellar-bar-at-once.sql.json (STAGED).
-- A bar changed in a hunt plays from the seed horizon of its press (1005-lever-horizon.sql: the browser already holds the rolls up to there,
-- about 35 s). In the first hunt the hero waits at a door for the bar to answer a lesson, so a new player added food and then watched the hero
-- stand still for 38 s, or go on without eating. In this one ground a bar change records no hold: it plays from the hunt's last save.
--   hr_hunt_setup_hold  spliced before its one hold: a write to player_action_sets by a session in mill_cellar records none.
-- EXPLOIT SURFACE: a player who reads the shown rolls could change the bar against up to 35 s of them, and
-- against the up to 20 s since the last save (the write is refused `settle_first` past that), in the Mill Cellar only: a ground a lone
-- hero leaves at Level 5 and a party at Level 8, whose loot rolls are never sent to the browser. Every other ground, and every other lever
-- (options of a set are the same row and move with it; the preset, the first target), keeps the horizon. Security reads this one.
--   hr_hunt_talents_hold  the same for a Talent (Tyler 2026-12-25: "pause, explain talents, then go to the next step"): the hero waits at a door
--     for its first Talent Point to be spent, so the point plays from the last save in this one ground.
-- REVERSIBLE: apply 1366's hr_hunt_setup_hold and hr_hunt_talents_hold again.
-- ═════════════════════════════════════════════════════════════════════════════
do $splice$
declare
  v_def text;
  c_was constant text := 'perform public.hr_hunt_setup_hold_put(v_s, public.hr_hunt_seed_horizon(v_s.id));';
begin
  v_def := pg_get_functiondef('public.hr_hunt_setup_hold()'::regprocedure);
  if position('CELLAR-BAR-AT-ONCE' in v_def) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then
    raise exception 'cellar-bar-at-once: hr_hunt_setup_hold does not hold its anchor once'; end if;
  execute replace(v_def, c_was,
    '-- CELLAR-BAR-AT-ONCE (3022): the first hunt waits at its doors for the bar, so there a bar change plays from the last save
  if v_s.hunt_id = ''mill_cellar'' and tg_table_name = ''player_action_sets'' then
    if tg_op = ''DELETE'' then return old; end if;
    return new;
  end if;
  ' || c_was);
end $splice$;

do $splice$
declare
  v_def text;
  c_was constant text := 'if found then perform public.hr_hunt_setup_hold_put(v_s, public.hr_hunt_seed_horizon(v_s.id)); end if;';
begin
  v_def := pg_get_functiondef('public.hr_hunt_talents_hold(uuid,integer)'::regprocedure);
  if position('CELLAR-TALENT-AT-ONCE' in v_def) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then
    raise exception 'cellar-bar-at-once: hr_hunt_talents_hold does not hold its anchor once'; end if;
  execute replace(v_def, c_was, '-- CELLAR-TALENT-AT-ONCE (3022): the first hunt waits at a door for the first Talent
  if found and v_s.hunt_id = ''mill_cellar'' then return; end if;
  ' || c_was);
end $splice$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
do $$
declare v_u uuid := gen_random_uuid(); v jsonb; v_s uuid; v_hunt text; v_n int;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '3022 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character__as(0, 'tank');
    if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: the probe hero answered %', v; end if;
    v := public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, 0, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the way into the Cellar answered %', v; end if;
    select id, hunt_id into v_s, v_hunt from public.hunt_sessions where user_id = v_u and slot = 0 and ended_at is null;
    if v_hunt is distinct from 'mill_cellar' then raise exception 'VERIFY: the probe hero hunts %, not the Mill Cellar', v_hunt; end if;
    delete from public.hunt_setup_holds where session_id = v_s;
    insert into public.player_action_sets (user_id, slot, preset, name, slots) values (v_u, 0, 0, 'probe', '[]'::jsonb)
      on conflict (user_id, slot, preset) do update set slots = '[null]'::jsonb;
    select count(*) into v_n from public.hunt_setup_holds where session_id = v_s;
    if v_n <> 0 then raise exception 'VERIFY: a bar change in the Cellar is held'; end if;
    perform public.hr_hunt_talents_hold(v_u, 0);
    select count(*) into v_n from public.hunt_setup_holds where session_id = v_s;
    if v_n <> 0 then raise exception 'VERIFY: a Talent in the Cellar is held'; end if;
    -- the same press in any other ground still waits for the horizon
    update public.hunt_sessions set hunt_id = 'millrace_sewer' where id = v_s;
    perform public.hr_hunt_talents_hold(v_u, 0);
    select count(*) into v_n from public.hunt_setup_holds where session_id = v_s and until > now();
    if v_n <> 1 then raise exception 'VERIFY: a Talent in the Sewer recorded % holds, not one', v_n; end if;
    delete from public.hunt_setup_holds where session_id = v_s;
    update public.player_action_sets set slots = '[null,null]'::jsonb where user_id = v_u and slot = 0 and preset = 0;
    select count(*) into v_n from public.hunt_setup_holds where session_id = v_s and until > now();
    if v_n <> 1 then raise exception 'VERIFY: a bar change in the Sewer recorded % holds, not one', v_n; end if;
    raise exception 'ROLLBACK_PROBE';
  exception when others then if sqlerrm <> 'ROLLBACK_PROBE' then raise; end if;
  end;
  raise notice 'cellar-bar-at-once: a bar change in the Mill Cellar plays at once';
end $$;
