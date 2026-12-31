-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3317-work-item-lock.sql — A WORK JOB NEVER USES UP A LOCKED WEAPON OR ARMOR PIECE (claude/project-thread-qg9uug,
--   2026-12-27; Security's read of 4abc30423a: a Masterwork job took every Steel Sword of a hero that had locked it).
--
-- STATUS: supabase/migration-notes/3317-work-item-lock.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in its name, before 3318, which opens the first jobs that take gear. EDGE: none, either side of the deploy. No begin/commit
--   (CLAUDE.md §2).
-- WHAT. hr_trade_open_of, the one gate the jobs list, both quotes and both starts read, refuses a recipe that takes a wearable piece the hero
--   has locked: item_locked { item_id }, after the Level, bench and metal gates and before the work day. So the row reads "Item locked" with its
--   Start off, and a Start sent anyway moves nothing. The lock is the hero's own (player_item_rules), as Carry Over (2835) and the Signature
--   upgrade (2833) read it; it covers the copies in Storage too, since the job would take them for that hero.
-- NOT CHANGED: a job that takes only materials, ammunition or food (a locked stack of ore still smelts, as before), every price, the order of
--   locks and every grant.
-- EXPLOIT SURFACE: none added; one more refusal. REVERSIBLE: re-run 1523's hr_trade_open_of.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regclass('public.hr_item_slots') is null or to_regclass('public.player_item_rules') is null then
    raise exception 'PRECONDITION: the item slots and the bag''s locks first (2026-08-11-catalogue, 2026-10-25-bag-rules.sql)'; end if;
end $mig$;

do $mig$
declare
  c_mark constant text := 'WORK-LOCK (3317-work-item-lock.sql)';
  v_edits constant jsonb := jsonb_build_array(
    jsonb_build_object('f', 'hr_trade_open_of(uuid,integer,text)', 'md5', '9ece636a31fd9c13bea079275738962b', 'e', jsonb_build_array(
      jsonb_build_array($o$     group by n.recipe),
  g as ($o$,
$n$     group by n.recipe),
  -- WORK-LOCK (3317-work-item-lock.sql): a wearable piece the hero has locked is never used up; read from the hero's own locks, a few rows
  kept as (
    select x.recipe, min(e.key) as item
      from public.hr_trade_recipes x cross join lateral jsonb_object_keys(x.inputs) e(key)
      join public.player_item_rules l on l.user_id = p_user and l.slot = p_slot and l.item_id = e.key and l.locked
     where (p_recipe is null or x.recipe = p_recipe)
       and exists (select 1 from public.hr_item_slots s where s.item_id = e.key and s.equip_slot <> 'ammo')
     group by x.recipe),
  g as ($n$),
      jsonb_build_array($o$                else v_day end as shut$o$,
$n$                when kp.item is not null then jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', kp.item)
                else v_day end as shut$n$),
      jsonb_build_array($o$      left join owed o on o.recipe = r.recipe$o$,
$n$      left join owed o on o.recipe = r.recipe
      left join kept kp on kp.recipe = r.recipe$n$))));
  v_f jsonb; v_e jsonb; v_oid oid; v_src text; v_def text; v_n int;
begin
  for v_f in select e.value from jsonb_array_elements(v_edits) e loop
    v_oid := to_regprocedure('public.' || (v_f->>'f'));
    if v_oid is null then raise exception 'PIN: % is missing', v_f->>'f'; end if;
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = v_oid);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f->>'md5' then raise exception 'PIN: % is not the image this file splices (md5 %): another file moved it; re-derive', v_f->>'f', md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
    for v_e in select e.value from jsonb_array_elements(v_f->'e') e loop
      v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
      if v_n <> 1 then raise exception 'SPLICE: % holds the line % times: %', v_f->>'f', v_n, left(v_e->>0, 120); end if;
      v_def := replace(v_def, v_e->>0, v_e->>1);
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ───────────────
do $$
declare v_u constant uuid := '000000c0-0000-4000-a000-000007143317'; v_r public.hr_trade_recipes%rowtype; v_x record; v_free jsonb; v_all bigint;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'work-item-lock probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused'; end if;
    -- a first-Level recipe made to take a sword and an ore: today's own rows take no gear until 3318
    select * into v_r from public.hr_trade_recipes r where r.r_level = 1 and r.band = 0 and r.recipe in (select g.recipe_id from public.hr_trade_open_of(v_u, 0, null) g where g.refusal is null) order by r.recipe limit 1;
    if v_r.recipe is null then raise exception 'VERIFY: a new hero has no open recipe'; end if;
    update public.hr_trade_recipes set inputs = '{"steel_sword": 1, "copper_ore": 2}'::jsonb where recipe = v_r.recipe;
    select g.refusal into v_free from public.hr_trade_open_of(v_u, 0, v_r.recipe) g;
    if v_free is not null then raise exception 'VERIFY: an unlocked sword is refused: %', v_free; end if;
    select count(*) into v_all from public.hr_trade_open_of(v_u, 0, null) g where g.refusal is null;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 0, 'copper_ore', true);
    select g.refusal into v_free from public.hr_trade_open_of(v_u, 0, v_r.recipe) g;
    if v_free is not null then raise exception 'VERIFY: a locked ore shut a job: %', v_free; end if;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 0, 'steel_sword', true);
    for v_x in select p from (values (v_r.recipe), (null::text)) t(p) loop
      select g.refusal into v_free from public.hr_trade_open_of(v_u, 0, v_x.p) g where g.recipe_id = v_r.recipe;
      if v_free->>'error' is distinct from 'item_locked' or v_free->>'item_id' is distinct from 'steel_sword' then raise exception 'VERIFY: a locked sword answers %', v_free; end if;
    end loop;
    if public.hr_trade_job_quote(v_u, 0, v_r.recipe, 1)->>'error' is distinct from 'item_locked' then raise exception 'VERIFY: the start''s own decision takes a locked sword'; end if;
    if (select count(*) from public.hr_trade_open_of(v_u, 0, null) g where g.refusal is null) <> v_all - 1 then raise exception 'VERIFY: the lock shut another job'; end if;
    raise exception using errcode = 'HRP08', message = 'probe done';
  exception when sqlstate 'HRP08' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY: the probe leaked'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_trade_open_of(uuid,integer,text)', 'execute')) then
    raise exception 'VERIFY: a client role reaches the gate'; end if;
  raise notice 'work-item-lock: a job never takes a locked piece of gear, and a locked material changes nothing';
end $$;
