-- ═════════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3024-no-cellar-task-at-the-door.sql — THE GNAWLER'S DOOR HANDS OUT NO GIANT RATS TASK (The First Adventure).
--
-- STATUS: supabase/migration-notes/3024-no-cellar-task-at-the-door.sql.json (STAGED).
-- A ground's first task is taken as a hero carries on into it (1051-company-start.sql). The Mill Cellar's is Giant Rats, and the Cellar now
-- holds three, once, before the party walks in to fight the Gnawler: every hero left with a task that can never be finished, and Tamsin
-- pointed back at a shut door.
--   hr_tally_take_on_entry  spliced: the Mill Cellar gives none. Every other ground is as it was.
-- EXPLOIT SURFACE: none; one task fewer is given.
-- REVERSIBLE: apply 1555's hr_tally_take_on_entry again.
-- ═════════════════════════════════════════════════════════════════════════════
do $splice$
declare
  v_def text;
  c_was constant text := 'where t.hunt_id = p_hunt and not t.party order by t.ord, t.task_id limit 1;';
begin
  select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'hr_tally_take_on_entry';
  if position('NO-CELLAR-TASK' in v_def) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then
    raise exception 'no-cellar-task: hr_tally_take_on_entry does not hold its anchor once'; end if;
  execute replace(v_def, c_was, 'where t.hunt_id = p_hunt and not t.party
     and t.hunt_id <> ''mill_cellar''  -- NO-CELLAR-TASK (3024): the first walk teaches one thing at a time; Tamsin is met in town
   order by t.ord, t.task_id limit 1;');
end $splice$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
do $$
declare v_u uuid := gen_random_uuid(); v jsonb; v_t text;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '3024 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character__as(0, 'tank');
    if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: the probe hero answered %', v; end if;
    v_t := public.hr_tally_take_on_entry(v_u, 0, 'mill_cellar');
    if v_t is not null then raise exception 'VERIFY: the Mill Cellar gave %', v_t; end if;
    v_t := public.hr_tally_take_on_entry(v_u, 0, 'meadowbrook_thicket');
    if v_t is null then raise exception 'VERIFY: the Thicket gives no task any more'; end if;
    raise exception 'ROLLBACK_PROBE';
  exception when others then if sqlerrm <> 'ROLLBACK_PROBE' then raise; end if;
  end;
  raise notice 'no-cellar-task: the Mill Cellar hands out no task at its door';
end $$;
