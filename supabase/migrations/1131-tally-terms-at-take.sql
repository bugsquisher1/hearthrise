-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1131-tally-terms-at-take.sql — TAMSIN PAYS A TASK THE TERMS IT WAS TAKEN ON
--   (lane/sec-fix-b, backend-architect, 2026-12-04; pre-EA Security review part E, E-3: "Tamsin's Tally pays the catalogue's gold when
--   the hero collects, not when the task was taken"; the same class as part B's B-1, 1129-terms-at-start.sql).
--
-- STATUS: supabase/migration-notes/1131-tally-terms-at-take.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security
--   list (a gold and item faucet: docs/design/redesign/13-security-list.md S-64).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2026-12-23-tally-tasks.sql (hr_tally_claim, hr_tally_view, the
--   tables), 2027-04-08-tally-worn.sql (hr_tally_pick) and every tally catalogue file on its base (1066, 1113, 1118). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- hr_tally_claim read hr_tally_tasks.gold, and her material's qty (hr_tally_pick over hr_tally_materials), when the hero COLLECTED: a task
-- finished at 420 gold paid 4,200 after a x10 catalogue change, and the staged 1066 raises six tasks' gold under every held task. The rule
-- of 1129, here: THE TERMS ARE THE TAKE'S. A held task carries the gold and the material it was taken on; the collect pays those.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- hero_tally_tasks.gold bigint NOT NULL CHECK (gold > 0): the task's gold at the take. hero_tally_tasks.reward_item text /
--   reward_qty int: the material her pick would pay at the take (hr_tally_materials, the task's own rotation: its material claims so far,
--   in `ord`); both null for a task with no materials, both set or neither (CHECK). Written only by the trigger hr_tally_task_terms (SECURITY
--   DEFINER: it reads the catalogue and the claims whatever the writer may read; no client role runs it): at the
--   INSERT (hr_tally_accept, hr_tally_take_on_entry, any fixture) and when a DONE task is held again (done_at back to null: the claim's
--   "Keep this task", a new take on the then-catalogue). Any other UPDATE that moves them raises HRT22.
-- hr_tally_held_pick(p_user, p_slot, p_task) -> jsonb  NEW, owner-only, STABLE: her pick as she pays it: hr_tally_pick (a piece is a
--   selection, quantity 1, read live as before: what the hero holds, wears and was given), and where that pick is a material (or none),
--   the held task's frozen material. The ONE rule for the board and the payment.
-- hr_tally_claim: pays t.gold (never hr_tally_tasks.gold) and hr_tally_held_pick. Two splices.
-- hr_tally_view: a held task's board line shows its own gold and hr_tally_held_pick, so the line is what she pays (2027-02-15-panel-
--   truth.sql's rule). Two splices.
-- REFUSAL CODES NEW: none.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- The terms are written inside the inserting statement (the take holds the hero's character lock), so a catalogue apply either commits
-- before it (the new terms, which the board then shows) or after (the old terms, kept). The claim reads the held row FOR UPDATE under the
-- character lock, as before; its keep re-take re-freezes in the same statement, after the claim row is written (so the rotation counts it).
-- Keys and the per-day cap are untouched.
--
-- ── EXPLOIT SURFACE DELTA ──────────────────────────────────────────────────
-- Narrower: a catalogue re-render can no longer pay a held task at its new rate. No client value reaches either column (no client policy
-- on hero_tally_tasks; the trigger reads only server catalogues). No new grant: the trigger function and hr_tally_held_pick reach no
-- client role (§4).
--
-- ── COST (100x players) ────────────────────────────────────────────────────
-- 8 + ~20 bytes a held row (3 an account hero). Two catalogue reads a take; none on the count path (the trigger compares only). One
-- primary-key read of the held row a board line. No index, no ledger row.
--
-- EDGE: none. CLIENT: none (the board's gold and pick keys are unchanged; their numbers are now the held task's).
-- REVERSIBLE: restate hr_tally_claim and hr_tally_view from §0's pre pins, drop hr_tally_held_pick, the trigger, its function and the three
--   columns. No row moves value on the way back.
-- WIPE: nothing new to wipe. A task held at this apply takes the catalogue's terms of this apply (after 1066's, in the same release).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.hero_tally_tasks') is null or to_regclass('public.hr_tally_materials') is null
     or to_regprocedure('public.hr_tally_pick(uuid,integer,text)') is null then
    raise exception 'PRECONDITION: the tally (2026-12-23-tally-tasks.sql, 2027-04-08-tally-worn.sql) is missing'; end if;
  for v_r in select * from (values
    ('public.hr_tally_claim(uuid,integer,uuid)', '0f5a7f55d9289885c070407e42413a74', '62b31c51ac66b7e97e5a77f37cdf3961'),
    ('public.hr_tally_view(integer)', '29d106e22a5edac5d8bab9ef6873ccb1', 'eadbf9c9d9da0cf73af293e93b80e756')
  ) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    -- A RETRY AFTER 1133-tally-outgrown.sql (staged after this file; AMENDED IN PLACE, STAGED) finds both bodies at 1133's images:
    -- restated whole with this file's four splice lines in them verbatim, so the splices below find their post text and move nothing.
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post
       and not (v_r.fn = 'public.hr_tally_claim(uuid,integer,uuid)' and v_md5 = 'ae1fddc4b15a64df32a9dba7e6219040')
       and not (v_r.fn = 'public.hr_tally_view(integer)' and v_md5 = 'aecd98785f681e2af268d80b9dd1f986') then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-derive',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE TERMS, FROZEN AT THE TAKE ─────────────────────────────────────────
create or replace function public.hr_tally_task_terms()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_len bigint; v_n bigint;
begin
  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): a held task's gold and material are the catalogue's AT THE TAKE: the
  -- insert, or a done task held again (the claim's keep). Nothing else moves them.
  if tg_op = 'INSERT' or (old.done_at is not null and new.done_at is null) or new.task_id is distinct from old.task_id then
    new.gold := (select c.gold from public.hr_tally_tasks c where c.task_id = new.task_id);
    new.reward_item := null;
    new.reward_qty := null;
    select count(*) into v_len from public.hr_tally_materials m where m.task_id = new.task_id;
    if v_len > 0 then
      select count(*) into v_n from public.hero_tally_claims k
       where k.user_id = new.user_id and k.slot = new.slot and k.task_id = new.task_id and k.pick = 'material';
      select m.item_id, m.qty into new.reward_item, new.reward_qty from public.hr_tally_materials m
       where m.task_id = new.task_id order by m.ord offset (v_n % v_len) limit 1;
    end if;
  elsif new.gold is distinct from old.gold or new.reward_item is distinct from old.reward_item or new.reward_qty is distinct from old.reward_qty then
    raise exception using errcode = 'HRT22', message = 'tally task ' || old.task_id || ': its gold and material are its take''s ('
      || old.gold || '), never ' || coalesce(new.gold::text, 'null');
  end if;
  return new;
end $fn$;
revoke all on function public.hr_tally_task_terms() from public, anon, authenticated, service_role;

alter table public.hero_tally_tasks add column if not exists gold bigint;
alter table public.hero_tally_tasks add column if not exists reward_item text;
alter table public.hero_tally_tasks add column if not exists reward_qty int;
-- a task held at this apply: the catalogue's terms of this apply, and the material its rotation names now
update public.hero_tally_tasks h set gold = c.gold from public.hr_tally_tasks c where c.task_id = h.task_id and h.gold is null;
update public.hero_tally_tasks h
   set reward_item = m.item_id, reward_qty = m.qty
  from public.hr_tally_materials m
 where h.reward_item is null and m.task_id = h.task_id
   and m.ord = (select m2.ord from public.hr_tally_materials m2 where m2.task_id = h.task_id order by m2.ord
                 offset ((select count(*) from public.hero_tally_claims k where k.user_id = h.user_id and k.slot = h.slot
                           and k.task_id = h.task_id and k.pick = 'material')
                         % (select count(*) from public.hr_tally_materials m3 where m3.task_id = h.task_id)) limit 1);
alter table public.hero_tally_tasks alter column gold set not null;
do $mig$ begin
  if not exists (select 1 from pg_constraint where conname = 'hero_tally_tasks_gold_positive' and conrelid = 'public.hero_tally_tasks'::regclass) then
    alter table public.hero_tally_tasks add constraint hero_tally_tasks_gold_positive check (gold > 0); end if;
  if not exists (select 1 from pg_constraint where conname = 'hero_tally_tasks_reward_whole' and conrelid = 'public.hero_tally_tasks'::regclass) then
    alter table public.hero_tally_tasks add constraint hero_tally_tasks_reward_whole
      check ((reward_item is null) = (reward_qty is null) and (reward_qty is null or reward_qty > 0)); end if;
end $mig$;
comment on column public.hero_tally_tasks.gold is '1131-tally-terms-at-take.sql: the task''s gold at the take (hr_tally_task_terms); hr_tally_claim pays this, never the catalogue at the collect.';
comment on column public.hero_tally_tasks.reward_item is '1131-tally-terms-at-take.sql: the material her pick pays at the take (with reward_qty); null for a task with no materials.';

drop trigger if exists hr_tally_task_terms on public.hero_tally_tasks;
create trigger hr_tally_task_terms before insert or update of done_at, task_id, gold, reward_item, reward_qty on public.hero_tally_tasks
  for each row execute function public.hr_tally_task_terms();

create or replace function public.hr_tally_held_pick(p_user uuid, p_slot integer, p_task text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_pick jsonb; v_h record;
begin
  -- TALLY-TERMS (1131-tally-terms-at-take.sql): her pick as she pays it. A piece is a selection (quantity 1), read live by hr_tally_pick
  -- (what the hero holds, wears and was given); a material is the held task's own, frozen at its take.
  v_pick := public.hr_tally_pick(p_user, p_slot, p_task);
  if v_pick is null or v_pick->>'pick' = 'material' then
    select t.reward_item, t.reward_qty into v_h from public.hero_tally_tasks t where t.user_id = p_user and t.slot = p_slot and t.task_id = p_task;
    if found and v_h.reward_item is not null then
      v_pick := jsonb_build_object('pick', 'material', 'item', v_h.reward_item, 'qty', v_h.reward_qty); end if;
  end if;
  return v_pick;
end $fn$;
revoke all on function public.hr_tally_held_pick(uuid, integer, text) from public, anon, authenticated, service_role;

-- ── §2 THE SPLICES (marker TALLY-TERMS; one anchor each) ─────────────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    (1, 'public.hr_tally_claim(uuid,integer,uuid)',
     $a$  for v_r in select t.place, t.task_id, t.kills, t.keep, c.hunt_id, c.gold, c.target as now_target
$a$,
     $b$  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): the gold is the held task's, frozen at its take
  for v_r in select t.place, t.task_id, t.kills, t.keep, c.hunt_id, t.gold, c.target as now_target
$b$),
    (2, 'public.hr_tally_claim(uuid,integer,uuid)',
     $a$    v_pick := public.hr_tally_pick(p_user, p_slot, v_r.task_id);
$a$,
     $b$    v_pick := public.hr_tally_held_pick(p_user, p_slot, v_r.task_id);   -- TALLY-TERMS (1131): a material is the take's
$b$),
    (3, 'public.hr_tally_view(integer)',
     $a$'target', t.target, 'gold', t.gold, 'party', t.party,$a$,
     $b$'target', t.target, 'gold', coalesce((select x.gold from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id), t.gold), 'party', t.party,$b$),
    (4, 'public.hr_tally_view(integer)',
     $a$'pick', public.hr_tally_pick(v_uid, p_slot, t.task_id)) order by t.ord)$a$,
     $b$'pick', public.hr_tally_held_pick(v_uid, p_slot, t.task_id)) order by t.ord)$b$)
  ) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    if (v_n = 0 or strpos(v_r.repl, v_r.find) > 0) and strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'TALLY-TERMS splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the bodies on their post pins; the trigger function and hr_tally_held_pick reach no client role; the verbs' grants unmoved; the
--     column NOT NULL, the trigger installed.
-- (b) ★ E-3: a task taken at the catalogue's gold; the catalogue's gold and its materials' qty x10 under the held task (a re-render);
--     finished and claimed: the purse and the claim row get the take's gold, the bag the take's material qty; the board line before the
--     claim said the same; moving a held task's gold is refused HRT22.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000c5e01131';
  v jsonb; v_task text; v_gold bigint; v_item text; v_qty int; v_g0 bigint; v_b0 bigint; v_ok boolean; v_line jsonb; v_r text;
begin
  -- (a)
  -- (a retry of the staged tail after 1133-tally-outgrown.sql finds 1133's images, which carry these splices: AMENDED IN PLACE, STAGED)
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_tally_claim(uuid,integer,uuid)'::regprocedure)
       not in ('62b31c51ac66b7e97e5a77f37cdf3961', 'ae1fddc4b15a64df32a9dba7e6219040')
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_tally_view(integer)'::regprocedure)
       not in ('eadbf9c9d9da0cf73af293e93b80e756', 'aecd98785f681e2af268d80b9dd1f986') then
    raise exception 'tally-terms-at-take §4(a): a body did not land on its post pin'; end if;
  foreach v_r in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_r, 'public.hr_tally_task_terms()', 'execute') or has_function_privilege(v_r, 'public.hr_tally_held_pick(uuid,integer,text)', 'execute')
       or has_function_privilege(v_r, 'public.hr_tally_claim(uuid,integer,uuid)', 'execute') then
      raise exception 'tally-terms-at-take §4(a): % reaches a tally internal', v_r; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_tally_view(integer)', 'execute') or has_function_privilege('anon', 'public.hr_tally_view(integer)', 'execute')
     or (select is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'hero_tally_tasks' and column_name = 'gold') <> 'NO'
     or not exists (select 1 from pg_trigger where tgname = 'hr_tally_task_terms' and not tgisinternal) then
    raise exception 'tally-terms-at-take §4(a): a grant, the column or the trigger is not as written'; end if;
  perform public.hr_assert_grant_hygiene(true);

  -- (b) the cheapest solo task that has materials; her pick forced to its materials (the ground's pieces set aside, rolled back)
  select t.task_id, t.gold into v_task, v_gold from public.hr_tally_tasks t
   where not t.party and exists (select 1 from public.hr_tally_materials m where m.task_id = t.task_id) order by t.ord limit 1;
  if v_task is null then raise exception 'tally-terms-at-take §4-harness: no solo task with materials'; end if;
  select m.item_id, m.qty into v_item, v_qty from public.hr_tally_materials m where m.task_id = v_task order by m.ord limit 1;
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'tally-terms-at-take §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-terms-at-take §4-harness: hr_create_character refused: %', v; end if;
    delete from public.hr_tally_pieces where hunt_id = (select hunt_id from public.hr_tally_tasks where task_id = v_task);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_tally_accept(0, v_task, 'heavy', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-terms-at-take §4-harness: the take answered %', v; end if;
    if (select gold from public.hero_tally_tasks where user_id = c_u and task_id = v_task) is distinct from v_gold
       or (select reward_item from public.hero_tally_tasks where user_id = c_u and task_id = v_task) is distinct from v_item then
      raise exception 'tally-terms-at-take §4(b): the take froze % gold and % (catalogue % and %)', (select gold from public.hero_tally_tasks where user_id = c_u and task_id = v_task),
        (select reward_item from public.hero_tally_tasks where user_id = c_u and task_id = v_task), v_gold, v_item; end if;
    update public.hr_tally_tasks set gold = gold * 10 where task_id = v_task;          -- a re-render applied under the held task
    update public.hr_tally_materials set qty = qty * 10 where task_id = v_task;
    update public.hero_tally_tasks set kills = target, done_at = now() where user_id = c_u and task_id = v_task;
    delete from public.hr_rate_counters where user_id = c_u;
    select b into v_line from jsonb_array_elements(public.hr_tally_view(0)->'board') b where b->>'task' = v_task;
    if (v_line->>'gold')::bigint is distinct from v_gold or v_line->'pick'->>'item' is distinct from v_item or (v_line->'pick'->>'qty')::int is distinct from v_qty then
      raise exception 'tally-terms-at-take §4(b): the board line reads % for a task taken at % gold and % %', v_line, v_gold, v_qty, v_item; end if;
    v_g0 := public.hr_purse_of(c_u);
    v_b0 := coalesce((select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = v_item), 0);
    v := public.hr_tally_claim(c_u, 0, null);
    if jsonb_array_length(coalesce(v->'paid', '[]'::jsonb)) <> 1 or (v->'paid'->0->>'gold')::bigint <> v_gold
       or public.hr_purse_of(c_u) - v_g0 <> v_gold
       or coalesce((select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = v_item), 0) - v_b0 <> v_qty
       or (select gold from public.hero_tally_claims where user_id = c_u and task_id = v_task) <> v_gold then
      raise exception 'tally-terms-at-take §4(b): under a moved catalogue the claim answered % (purse +%, want % gold and % %)', v,
        public.hr_purse_of(c_u) - v_g0, v_gold, v_qty, v_item; end if;
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (c_u, 0, 1, v_task, 1)
      on conflict (user_id, slot, place) do nothing;
    v_ok := false;
    begin
      update public.hero_tally_tasks set gold = gold + 1 where user_id = c_u and task_id = v_task;
    exception when sqlstate 'HRT22' then v_ok := true;
    end;
    if not v_ok then raise exception 'tally-terms-at-take §4(b): a held task''s gold moved after its take'; end if;
    raise exception using errcode = 'HR131', message = 'tally-terms-at-take §4 complete - rolling back';
  exception when sqlstate 'HR131' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.hero_tally_tasks where user_id = c_u) then
    raise exception 'tally-terms-at-take §4: a probe row outlived the check'; end if;
  raise notice 'tally-terms-at-take: a held task pays the gold and material it was taken on; all green';
end $chk$;
