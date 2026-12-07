-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1175-saved-bar-untouched.sql — A SPELL SWAPPED STAYS SWAPPED: the role's default moves stand only on a bar
--   whose ability lane is empty (lane/slot-edit-dup, systems-engineer, 2026-12-06; Tyler's P1 from live the same day).
--
-- STATUS: supabase/migration-notes/1175-saved-bar-untouched.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It splices hr_hunt_settings_view
--   as 1125-drink-own-first.sql left it (PINNED in §0).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: the same rule in the engine (src/core/hunt/conditions.js placeBar), so the edge bundle moves with it and deploys after this apply.
-- CLIENT: none (the bar renders the view's slots).
--
-- ── THE BUG ──────────────────────────────────────────────────────────────────────────────────────────────────────────
-- The view placed the role's default moves (hr_hunt_role_rules) in the first empty slots whenever the stored bar held no move of the
-- worn discipline. A player who changed the LAST such move to another spell (Configure action, Save) or emptied it saw it come back in
-- the next empty slot: the change read as a spell ADDED, not the slot replaced. Repro (tools/qa/local-world.mjs, a new sword hero):
-- slot 1 Power Strike -> Fireball, slot 2 Turning Cut -> Frost Lance; the bar then shows Power Strike and Turning Cut again in 7 and 8.
-- rule-subjects.js ROLE_RULES says it plainly: "A saved bar is never touched."
--
-- ── WHAT MOVES ───────────────────────────────────────────────────────────────────────────────────────────────────────
--   hr_hunt_settings_view   ONE SPLICE: the role defaults stand only when the stored bar holds no valid ability slot of any
--                           discipline (was: none of the worn one). Nothing else moves. Same signature, same grants (none to clients).
--   KNOWN, NOT CHANGED: a bar whose every move is EMPTIED still plays the role's moves (an empty ability lane is an untouched one).
-- No player row, table, grant or catalogue moves. NOT on the pre-EA Security list: no value, price or purchase moves.
-- REVERSIBILITY: the splice with its find and replace swapped. No begin/commit. No cron.* write.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_hunt_role_rules') is null then raise exception 'PRECONDITION: hr_hunt_role_rules is absent'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settings_view(uuid,integer)');
  -- 1125-drink-own-first.sql's image (the chain end), or this file's own (a second apply: §1 then finds its marker and does nothing)
  if v_md5 is null or (v_md5 <> 'f97c9df84fc5752e1918987e7e6be736'
     and (select position('SAVED-BAR-UNTOUCHED (1175-saved-bar-untouched.sql)' in prosrc) from pg_proc
           where oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure) = 0) then
    raise exception 'PIN: hr_hunt_settings_view is neither 1125-drink-own-first.sql''s image nor this file''s own: md5 % - another file moved it; re-pin', v_md5; end if;
end $mig$;

-- ── §1 THE SPLICE (marker SAVED-BAR-UNTOUCHED) ───────────────────────────────────────────────────────────────────────
do $mig$
declare
  v_fn   constant text := 'public.hr_hunt_settings_view(uuid,integer)';
  v_find constant text := $a$  if not exists (select 1 from jsonb_array_elements(v_list) e join public.hr_hunt_abilities ab on ab.ability_id = e->'action'->>'id'
                  where e->'action'->>'type' = 'ability' and v_disc = any (ab.disciplines)) then
$a$;
  v_repl constant text := $b$  -- SAVED-BAR-UNTOUCHED (1175-saved-bar-untouched.sql): the role's moves stand only on a bar whose ability lane holds no
  -- valid slot of ANY discipline, as the engine places them (conditions.js placeBar). Placed whenever a bar held no move of the
  -- worn discipline, they came back in the first empty slot when a player swapped the last one for another weapon's spell.
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') then
$b$;
  v_def  text := replace(pg_get_functiondef(v_fn::regprocedure), chr(13), '');
  v_n    int;
begin
  if strpos(v_def, v_repl) > 0 then return; end if;   -- a second apply
  v_n := (length(v_def) - length(replace(v_def, v_find, ''))) / length(v_find);
  if v_n <> 1 then raise exception 'SAVED-BAR-UNTOUCHED splice: hr_hunt_settings_view holds its anchor % times, want 1', v_n; end if;
  execute replace(v_def, v_find, v_repl);
end $mig$;

revoke execute on function public.hr_hunt_settings_view(uuid, int) from public, anon, authenticated, service_role;

do $grants$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_settings_view(uuid, integer) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────────────────────────────────────────────
do $$
declare
  c_u constant uuid := '000000d7-0000-4000-a000-00000b175001';
  v jsonb; v_ids text;
begin
  -- (a) NO CLIENT REACHES THE VIEW.
  if has_function_privilege('anon', 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure, 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure, 'execute') then
    raise exception 'saved-bar-untouched §4(a): hr_hunt_settings_view is client-reachable'; end if;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'saved-bar-untouched §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'saved-bar-untouched §4-harness: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    -- (b) A BAR NEVER SAVED still shows the role's moves and the starter bar.
    delete from public.player_action_sets where user_id = c_u and slot = 0;
    v := public.hr_hunt_settings_view(c_u, 0);
    if not exists (select 1 from jsonb_array_elements(v->'slots') e where e->>'id' like 'd\_%' and e->'action'->>'type' = 'ability') then
      raise exception 'saved-bar-untouched §4(b): a new hero''s bar holds no default move: %', v->'slots'; end if;
    -- (c) THE BUG: a saved bar whose spells are all of another discipline reads EXACTLY as saved, no default move in an empty slot.
    insert into public.player_action_sets (user_id, slot, preset, name, slots, options) values (c_u, 0, 0, 'Probe', jsonb_build_array(
        jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', 'fireball', 'store', 'plain_fire_rune'), 'conditions', '[]'::jsonb, 'join', 'and'),
        null,
        jsonb_build_object('action', jsonb_build_object('type', 'consume', 'id', 'salted_shrimp'), 'conditions', '[]'::jsonb, 'join', 'and')),
      '{}'::jsonb);
    v := public.hr_hunt_settings_view(c_u, 0);
    select string_agg(coalesce(e->'action'->>'id', '-'), ',' order by n) into v_ids from jsonb_array_elements(v->'slots') with ordinality x(e, n);
    if v_ids is distinct from 'fireball,-,salted_shrimp' then
      raise exception 'saved-bar-untouched §4(c): a saved bar read %, not fireball,-,salted_shrimp', v_ids; end if;
    raise exception 'saved-bar-untouched §4-rollback';
  exception when others then
    if sqlerrm <> 'saved-bar-untouched §4-rollback' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  raise notice 'saved-bar-untouched §4 OK';
end $$;
