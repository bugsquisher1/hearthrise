-- ════════════════════════════════════════════════════════════════════════
-- 1555-tally-daily-board.sql — TAMSIN'S DAILY BOARD: A BOARD THAT CHANGES EACH DAY, A SEALED CACHE A DAY, A TASK TAKEN DURING A HUNT
--   (backlog brief 2, 2026-12-22; 13-security-list.md S-172). STATUS: this file's sidecar.
-- ORDER: right after 1554-tally-daily-catalogue.generated.sql (its columns and rows), in the same sitting. One transaction by the apply
--   tool; never begin/commit here. EDGE: none. CLIENT: either order (today's client ignores what is new, the new one reads its absence).
--
-- ── THE SWITCH ── hr_feature_switches `tally_daily`, inserted OFF. Off, her board, her pay and her refusals are what they were, and the nine
--   new tasks are never shown or taken. 1556-tally-daily-arm.sql (handed over apart, not in the chain) turns it on once the board has been played. A task taken while it is on
--   keeps its terms if it goes off.
--
-- ── THE RULE (src/data/tally-tasks.js boardFacts; tests/tally-daily.mjs says it again and holds the two equal) ──
--   TURNS. Of a ground's turning tasks one sits out each UTC day, the next one the day after: no two days running post the same board.
--   CACHE. On a day, every other ground in Level order pays its own sealed cache with a task (1438-ground-caches.sql: a pick of one in
--     three, opened in town for a fee), and the sides swap four days in five. The cache is the task's from its take, as its gold is
--     (hr_tally_task_terms). ONE a hero a UTC day, whatever it holds.
--   HUNTING. A take during a hunt is allowed; the settle window it fell in counts nothing for it, so no kill made before a take is paid.
--     Pay is still made in town.
--
-- ── EXPLOIT SURFACE DELTA ── No new client verb, argument or grant; one new refusal (not_posted). ITEMS IN: at most one sealed cache a hero a
--   day, against about four a hero finds in a 10 h hunting day, inside the three pays a day. The day is the server's UTC day; the board is
--   one for everyone, computed from the date and the catalogue. A cache may trade once the Market is open, as a found one does. A task hoarded
--   from a cache day still pays one cache a day. Kills are the settle's own, bounded as before.
-- ── CONCURRENCY ── No new lock. The claim runs under the hero's lock (hr_hunt_lock, or the settle's), so two pays never both read "no cache
--   today"; the partial unique index hero_tally_claims_cache_day refuses a second one whatever the path.
-- ── COST ── A settle that finishes nothing reads and writes what it did (hr_tally_count reads two more columns of the rows it reads). A pay
--   with a cache: one more bag row and one more ledger row, once a hero a day.
-- REVERSIBLE: switch off; or restate the bodies §0 pins and drop the two columns.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS: each body is the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tally_tasks' and column_name = 'turns') then
    raise exception 'PRECONDITION: 1554-tally-daily-catalogue.generated.sql first'; end if;
  if to_regprocedure('public.hr_feature_on(text,uuid)') is null then raise exception 'PRECONDITION: the feature switches first'; end if;
  for r in select * from (values
    ('public.hr_tally_task_terms()', 'c50ea288f33833b694fe3db9b126c793'),
    ('public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', '224dd22cf118b419bdec5ec51aa9546f'),
    ('public.hr_tally_blocker(uuid,integer,text,text,boolean)', '2fc4da84e2d6fab293a14d6e3a99a559'),
    ('public.hr_tally_take_on_entry(uuid,integer,text)', '99906f68551480c80b82396b3af63fc4'),
    ('public.hr_tally_count(uuid,integer,uuid,jsonb)', 'f963df5e9390714276a06e830648171a'),
    ('public.hr_tally_claim(uuid,integer,uuid)', 'e88684cbb503f20392a08ace53695e7e'),
    ('public.hr_tally_section(uuid,integer)', '79231b957040ac348460fd316f8704ae'),
    ('public.hr_tally_accept(integer,text,text,uuid)', 'e728442d0483208ea9869f8d2b0a58b8'),
    ('public.hr_tally_drop(integer,text,uuid)', 'c6f71f0be529a470a305952989523fae'),
    ('public.hr_tally_view(integer)', 'aecd98785f681e2af268d80b9dd1f986')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('TALLY-DAILY (1555-tally-daily-board.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 %; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE SWITCH, THE COLUMNS, THE DAY'S BOARD ──
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('tally_daily', 'off', '1555-tally-daily-board.sql: Tamsin''s daily board (tasks that take turns, one sealed cache a hero a day, a take during a hunt). Off = her board as it was, the new tasks hidden')
  on conflict (switch_id) do nothing;

alter table public.hero_tally_tasks  add column if not exists cache_item text;
alter table public.hero_tally_tasks  add column if not exists taken_in   uuid;
alter table public.hero_tally_claims add column if not exists cache_item text;
-- the new uuid column, classed for account deletion and export (AP-CLASS): unclassed, hr_account_purge stops
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hero_tally_tasks', 'taken_in', 'none', 'no', '{}', '{}', 'Not an account id: the hunt session a task was taken during. The row goes with the account by its user_id.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;
create unique index if not exists hero_tally_claims_cache_day on public.hero_tally_claims (user_id, slot, day) where cache_item is not null;
comment on column public.hero_tally_tasks.cache_item is '1555-tally-daily-board.sql: the sealed cache this take pays (its ground''s, on a day the ground pays one), frozen at the take.';
comment on column public.hero_tally_tasks.taken_in is '1555-tally-daily-board.sql: the hunt session this task was taken during, else null. That session''s windows count from the first one opened after taken_at.';
comment on column public.hero_tally_claims.cache_item is '1555-tally-daily-board.sql: the sealed cache this pay brought, one a hero a UTC day.';

-- THE BOARD OF ONE DAY, p_day counted from 2026-01-01 (tests/tally-daily.mjs BOARD_EPOCH, boardOf).
create or replace function public.hr_tally_board(p_on boolean, p_day integer)
returns table (task_id text, posted boolean, cache_item text) language sql stable set search_path = public, pg_catalog as $fn$
  -- TALLY-DAILY (1555-tally-daily-board.sql)
  select t.task_id,
         case when not p_on then not t.daily
              when t.turns is null then true
              else mod(p_day + t.ground_ord, t.turns) <> t.sits end,
         case when p_on and mod(t.ground_ord + p_day + p_day / 5, 2) = 0 then t.cache_item end
    from public.hr_tally_tasks t
$fn$;
create or replace function public.hr_tally_today(p_user uuid)
returns table (task_id text, posted boolean, cache_item text) language sql stable set search_path = public, pg_catalog as $fn$
  -- TALLY-DAILY (1555-tally-daily-board.sql): today's board for this account: the server's UTC day, the switch's word.
  select b.task_id, b.posted, b.cache_item
    from public.hr_tally_board(public.hr_feature_on('tally_daily', p_user), (now() at time zone 'UTC')::date - date '2026-01-01') b
$fn$;

-- ── §2 THE BODIES, RESTATED WHOLE ──
create or replace function public.hr_tally_task_terms()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_len bigint; v_n bigint;
begin
  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): a held task's gold and material are the catalogue's AT THE TAKE: the
  -- insert, or a done task held again (the claim's keep). Nothing else moves them.
  -- TALLY-DAILY (1555-tally-daily-board.sql): so is the ground's sealed cache, held when the ground pays one on the UTC day of the take, null on any other day.
  if tg_op = 'INSERT' or (old.done_at is not null and new.done_at is null) or new.task_id is distinct from old.task_id then
    new.gold := (select c.gold from public.hr_tally_tasks c where c.task_id = new.task_id);
    new.cache_item := (select d.cache_item from public.hr_tally_today(new.user_id) d where d.task_id = new.task_id);
    new.reward_item := null;
    new.reward_qty := null;
    select count(*) into v_len from public.hr_tally_materials m where m.task_id = new.task_id;
    if v_len > 0 then
      select count(*) into v_n from public.hero_tally_claims k
       where k.user_id = new.user_id and k.slot = new.slot and k.task_id = new.task_id and k.pick = 'material';
      select m.item_id, m.qty into new.reward_item, new.reward_qty from public.hr_tally_materials m
       where m.task_id = new.task_id order by m.ord offset (v_n % v_len) limit 1;
    end if;
  elsif new.gold is distinct from old.gold or new.reward_item is distinct from old.reward_item or new.reward_qty is distinct from old.reward_qty
        or new.cache_item is distinct from old.cache_item then
    raise exception using errcode = 'HRT22', message = 'tally task ' || old.task_id || ': its gold, material and cache are its take''s ('
      || old.gold || '), never ' || coalesce(new.gold::text, 'null');
  end if;
  return new;
end $fn$;

create or replace function public.hr_tally_take(p_user uuid, p_slot integer, p_task text, p_weight text, p_wait boolean, p_via text, p_by jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_s public.hunt_sessions%rowtype; v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype;
        v_w text; v_place int; v_err jsonb; v_suits boolean := false;
begin
  -- TALLY-PARTY (1177-tally-party.sql): one take, for the caller (p_wait) or for another hero of its party (never waits on its lock).
  -- SEC-TALLY (Security 2026-12-06): p_by names who caused a take that is not the hero's own board press (the crown it follows:
  -- by_user, by_slot, party; the hero whose card it answered: from_user, from_slot, party). It rides in the journal row.
  -- SEC-S84 (1182-tally-decline-remembered.sql, Security 2026-12-07): a take for ANOTHER hero reads that hero's No again under its lock;
  -- the ask's own read ran before the lock was tried, so a No that committed in between was taken over. `declined` is internal.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): a hero with no armor weight chosen
  -- and none given takes in the one that suits it (hr_tally_weight_suits: the most worn, else its role's) and KEEPS it (hero_tally),
  -- journalled with the take (weight, weight_set 'suits'): every take path, her board, a card, a follow, an own take and a standing one.
  -- TALLY-DAILY (1555-tally-daily-board.sql): a take during a hunt (the switch on: hr_tally_blocker) notes that hunt (taken_in), so the settle window the take
  -- fell in counts nothing for it (hr_tally_count): no kill made before the take is ever paid for.
  if not p_wait then
    if not pg_try_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_slot::text, 0)) then
      return jsonb_build_object('ok', false, 'error', 'busy'); end if;
    perform 1 from public.player_state where user_id = p_user and slot = p_slot for update skip locked;
    if not found then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  end if;
  v_s := public.hr_hunt_lock(p_user, p_slot);
  if not p_wait and exists (select 1 from public.hero_tally_asks d where d.user_id = p_user and d.slot = p_slot and d.task_id = p_task
                              and d.declined_at > now() - interval '24 hours') then
    return jsonb_build_object('ok', false, 'error', 'declined'); end if;
  v_err := public.hr_tally_blocker(p_user, p_slot, p_task, p_weight, v_s.id is not null);
  if v_err is not null then return v_err; end if;
  select * into v_t from public.hr_tally_tasks where task_id = p_task;
  select * into v_cfg from public.hr_tally_config where only_row;
  select h.weight into v_w from public.hero_tally h where h.user_id = p_user and h.slot = p_slot;
  if p_weight is not null and p_weight is distinct from v_w then
    insert into public.hero_tally as h (user_id, slot, weight) values (p_user, p_slot, p_weight)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  if p_weight is null and v_w is null then
    v_w := public.hr_tally_weight_suits(p_user, p_slot);
    v_suits := true;
    insert into public.hero_tally as h (user_id, slot, weight) values (p_user, p_slot, v_w)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_user and x.slot = p_slot and x.place = g);
  insert into public.hero_tally_tasks (user_id, slot, place, task_id, target, taken_in) values (p_user, p_slot, v_place, p_task, v_t.target, v_s.id);
  perform public.hr_tally_journal(p_user, p_slot, 'tally_accept:' || p_task, jsonb_build_object('task', p_task, 'place', v_place,
    'target', v_t.target, 'weight', coalesce(p_weight, v_w)) || case when v_s.id is null then '{}'::jsonb else jsonb_build_object('hunting', true) end || case when p_via is null then '{}'::jsonb else jsonb_build_object('via', p_via) end
    || case when v_suits then jsonb_build_object('weight_set', 'suits') else '{}'::jsonb end
    || coalesce(p_by, '{}'::jsonb));
  delete from public.hero_tally_asks a where a.user_id = p_user and a.slot = p_slot and a.task_id = p_task;
  return jsonb_build_object('ok', true, 'task', p_task, 'place', v_place);
end $fn$;

create or replace function public.hr_tally_blocker(p_user uuid, p_slot integer, p_task text, p_weight text, p_hunting boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype; v_place int;
begin
  -- TALLY-PARTY (1177-tally-party.sql): why this hero cannot take this task now, or null. The take's one rule (hr_tally_take, the card).
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- TALLY-DAILY (1555-tally-daily-board.sql): with the daily board on, a hunt is no stop: a task is taken from anywhere and paid in town
  p_hunting := p_hunting and not public.hr_feature_on('tally_daily', p_user);
  if p_hunting then return jsonb_build_object('ok', false, 'error', 'tally_in_town'); end if;
  select * into v_t from public.hr_tally_tasks where task_id = p_task;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown_task'); end if;
  if public.hr_tally_outgrown(p_user, p_slot, v_t.hunt_id) then
    return jsonb_build_object('ok', false, 'error', 'outgrown', 'hunt', v_t.hunt_id,
      'level', (select g.ends_at_level from public.hr_hunt_grounds g where g.hunt_id = v_t.hunt_id)); end if;
  if exists (select 1 from public.hero_tally_tasks x where x.user_id = p_user and x.slot = p_slot and x.task_id = p_task) then
    return jsonb_build_object('ok', false, 'error', 'already_held'); end if;
  select * into v_cfg from public.hr_tally_config where only_row;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_user and x.slot = p_slot and x.place = g);
  if v_place is null then return jsonb_build_object('ok', false, 'error', 'tally_full', 'held_max', v_cfg.held_max); end if;
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): a take never stops at armor weight
  -- while one suits (hr_tally_weight_suits: the chosen, else the most worn, else the role's); weight_needed is left to a hero nothing suits
  if p_weight is null and public.hr_tally_weight_suits(p_user, p_slot) is null then
    return jsonb_build_object('ok', false, 'error', 'weight_needed'); end if;
  return null;
end $fn$;

create or replace function public.hr_tally_take_on_entry(p_uid uuid, p_slot integer, p_hunt text)
returns text language plpgsql set search_path = public, pg_catalog as $fn$
declare v_t public.hr_tally_tasks%rowtype; v_cfg public.hr_tally_config%rowtype; v_place int; v_w text; v_verb text;
        v_suits boolean := false;
begin
  -- COMPANY-START (1051-company-start.sql): the ground's first task taken as the hero enters it (GR-78), best effort.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11, "the server picks the weight"): no weight chosen is no stop: the
  -- one that suits (hr_tally_weight_suits: the most worn, else the role's) is KEPT and journalled (weight_set 'suits'); the hero's
  -- standing take of the task, if any, is spent with it (as hr_tally_take spends a card), so a later freed place never takes it again.
  -- TALLY-DAILY (1555-tally-daily-board.sql): the first of the ground's tasks her board posts today.
  select t.* into v_t from public.hr_tally_tasks t join public.hr_tally_today(p_uid) d on d.task_id = t.task_id and d.posted
   where t.hunt_id = p_hunt and not t.party order by t.ord, t.task_id limit 1;
  if not found then return null; end if;
  if exists (select 1 from public.hero_tally_tasks x where x.user_id = p_uid and x.slot = p_slot and x.task_id = v_t.task_id) then return null; end if;
  select h.weight into v_w from public.hero_tally h where h.user_id = p_uid and h.slot = p_slot;
  if v_w is null then v_w := public.hr_tally_weight_suits(p_uid, p_slot); v_suits := v_w is not null; end if;
  if v_w is null then return null; end if;
  select * into v_cfg from public.hr_tally_config where only_row;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = p_uid and x.slot = p_slot and x.place = g);
  if v_place is null then return null; end if;
  if v_suits then
    insert into public.hero_tally as h (user_id, slot, weight) values (p_uid, p_slot, v_w)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  v_verb := 'tally_accept:' || v_t.task_id;
  insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (p_uid, p_slot, v_place, v_t.task_id, v_t.target);
  perform public.hr_tally_journal(p_uid, p_slot, v_verb, jsonb_build_object('task', v_t.task_id, 'place', v_place, 'target', v_t.target,
    'weight', v_w, 'on_entry', true) || case when v_suits then jsonb_build_object('weight_set', 'suits') else '{}'::jsonb end);
  delete from public.hero_tally_asks a where a.user_id = p_uid and a.slot = p_slot and a.task_id = v_t.task_id;
  return v_t.task_id;
end $fn$;

create or replace function public.hr_tally_count(p_user uuid, p_slot integer, p_session uuid, p_meta jsonb)
returns integer language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_from timestamptz; v_hunt text; v_kills numeric; v_sum numeric := 0; v_k text; v_v jsonb; v_r record; v_add int; v_done int := 0;
begin
  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-DAILY (1555-tally-daily-board.sql): a task taken during this hunt counts from the first window that opens after its take (taken_in, the window's
  -- journalled `from`): the window the take fell in holds kills made before it.
  if p_meta is null or jsonb_typeof(p_meta) <> 'object' or not (p_meta ? 'km') then return 0; end if;
  if jsonb_typeof(p_meta->'km') <> 'object' or jsonb_typeof(p_meta->'kills') is distinct from 'number'
     or (p_meta->>'kills') !~ '^[0-9]{1,9}$' then
    perform public.hr_reject('bad_kills', jsonb_build_object('why', 'shape'));
  end if;
  v_kills := (p_meta->>'kills')::numeric;
  for v_k, v_v in select key, value from jsonb_each(p_meta->'km') loop
    if v_k !~ '^[a-z0-9_]{1,48}$' or jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,9}$' then
      perform public.hr_reject('bad_kills', jsonb_build_object('why', 'km', 'monster', left(v_k, 48)));
    end if;
    v_sum := v_sum + (v_v #>> '{}')::numeric;
  end loop;
  if v_sum > v_kills then
    perform public.hr_reject('bad_kills', jsonb_build_object('why', 'sum', 'km', v_sum, 'kills', v_kills));
  end if;
  select h.hunt_id into v_hunt from public.hunt_sessions h where h.id = p_session and h.user_id = p_user and h.slot = p_slot;
  if v_hunt is null or v_sum = 0 then return 0; end if;
  v_from := (p_meta->>'from')::timestamptz;
  for v_r in select t.place, t.kills, t.target, c.monster_id
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and c.hunt_id = v_hunt and t.done_at is null
                and (t.taken_in is distinct from p_session or v_from >= t.taken_at)
              order by t.place for update of t loop
    v_add := least(v_r.target - v_r.kills, coalesce((p_meta->'km'->>v_r.monster_id)::bigint, 0))::int;
    continue when v_add <= 0;
    update public.hero_tally_tasks
       set kills = kills + v_add, done_at = case when kills + v_add >= target then now() end
     where user_id = p_user and slot = p_slot and place = v_r.place;
    if v_r.kills + v_add >= v_r.target then v_done := v_done + 1; end if;
  end loop;
  return v_done;
end $$;

create or replace function public.hr_tally_claim(p_user uuid, p_slot integer, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_cfg public.hr_tally_config%rowtype;
  v_day date := (now() at time zone 'UTC')::date;
  v_n int; v_r record; v_pick jsonb; v_id uuid; v_cap int; v_stacks int; v_purse bigint;
  v_paid jsonb := '[]'::jsonb; v_why text;
  v_o record; v_released jsonb := '[]'::jsonb; v_freed boolean := false; v_lesson text; v_free boolean;
  v_cache text; v_new int;
begin
  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): an open task on a ground the hero has outgrown (the door's rule, hr_tally_outgrown) is let go
  -- here, journalled (tally_release:<task>) and said (`released`); a finished one there is still paid, a kept one not taken again.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11): a place this pay or let-go frees (a task paid and not kept, or
  -- let go) goes to the hero's standing takes (hr_tally_own_land) once every kept task is taken again in its own place: Repeat goes
  -- first. A paid task's own standing take is spent with it, so the freed place never takes the same task again.
  -- TALLY-LESSON (1420-tally-lesson-free.sql): the board's first task (the lowest ord: the Cellar's rats, every hero's lesson) takes none of
  -- the day's pays the first time this hero is ever paid for it. Its claim is ordinal 0, which the day's count leaves out.
  -- TALLY-DAILY (1555-tally-daily-board.sql): a task taken on a day its ground pays a sealed cache pays that cache too, ONE a hero a UTC day (the first such
  -- pay of the day; a later one pays its gold and her pick). The cache is the take's (hr_tally_task_terms), its own journal row
  -- (tally_cache:<task>) and its column on the claim, and the bag must have room for both or the whole pay waits (bag_full).
  select * into v_cfg from public.hr_tally_config where only_row;
  select q.task_id into v_lesson from public.hr_tally_tasks q order by q.ord limit 1;
  if not found then return jsonb_build_object('paid', v_paid, 'wait', 'catalogue_missing'); end if;
  for v_o in select t.place, t.task_id, t.kills, t.target, c.hunt_id
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is null
                and exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = c.hunt_id and g.ends_at_level is not null)
              order by t.place for update of t loop
    continue when not public.hr_tally_outgrown(p_user, p_slot, v_o.hunt_id);
    delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_o.place;
    v_freed := true;
    perform public.hr_tally_journal(p_user, p_slot, 'tally_release:' || v_o.task_id, jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id,
      'kills', v_o.kills, 'target', v_o.target, 'why', 'outgrown'));
    v_released := v_released || jsonb_build_array(jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id, 'kills', v_o.kills, 'target', v_o.target));
  end loop;
  select count(*) into v_n from public.hero_tally_claims k where k.user_id = p_user and k.slot = p_slot and k.day = v_day and k.ordinal > 0;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): the gold is the held task's, frozen at its take
  for v_r in select t.place, t.task_id, t.kills, t.keep, c.hunt_id, t.gold, c.target as now_target,
                    (select i.item_id from public.hr_items i where i.item_id = t.cache_item) as cache_item   -- a cache cut since the take is never paid
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is not null
              order by t.done_at, t.place for update of t loop
    v_free := v_r.task_id = v_lesson and not exists (select 1 from public.hero_tally_claims k
                where k.user_id = p_user and k.slot = p_slot and k.task_id = v_lesson);
    if not v_free and v_n >= v_cfg.paid_per_day then v_why := 'cap'; continue; end if;
    v_pick := public.hr_tally_held_pick(p_user, p_slot, v_r.task_id);   -- TALLY-TERMS (1131): a material is the take's
    if v_pick is null then v_why := coalesce(v_why, 'catalogue_missing'); continue; end if;
    -- THE BAG: a new stack needs room (a stack already held always takes more).
    v_cache := case when not exists (select 1 from public.hero_tally_claims k where k.user_id = p_user and k.slot = p_slot
                                       and k.day = v_day and k.cache_item is not null) then v_r.cache_item end;
    select count(*) into v_new from (select v_pick->>'item' as item union select v_cache) n
     where n.item is not null and not exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot and i.item_id = n.item);
    if v_new > 0 then
      select count(*) into v_stacks from (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                            limit coalesce(v_cap, 0) + 1) s;
      if v_stacks + v_new > coalesce(v_cap, 0) then
        update public.hero_tally_tasks set wait = 'bag_full' where user_id = p_user and slot = p_slot and place = v_r.place;
        v_why := 'bag_full';
        continue;
      end if;
    end if;
    if not v_free then v_n := v_n + 1; end if;
    insert into public.hero_tally_claims (user_id, slot, day, ordinal, task_id, hunt_id, kills, gold, pick, item_id, qty, session_id, cache_item)
      values (p_user, p_slot, v_day, case when v_free then 0 else v_n end, v_r.task_id, v_r.hunt_id, v_r.kills, v_r.gold, v_pick->>'pick', v_pick->>'item',
              (v_pick->>'qty')::int, p_session, v_cache)
      returning id into v_id;
    if v_pick->>'pick' = 'piece' then
      insert into public.hero_tally_given (user_id, slot, item_id, task_id, claim_id) values (p_user, p_slot, v_pick->>'item', v_r.task_id, v_id);
    end if;
    insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_pick->>'item', (v_pick->>'qty')::int)
      on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
    v_purse := public.hr_purse_move(p_user, v_r.gold, 0);
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, qty_in, meta, session_id, purse, gold_kind)
      values (p_user, p_slot, 'hunt', 'tally_pay:' || v_r.task_id, v_pick->>'item', (v_pick->>'qty')::int, v_r.gold, v_r.gold,
              (v_pick->>'qty')::int,
              jsonb_build_object('reason', 'tally', 'claim', v_id, 'task', v_r.task_id, 'hunt', v_r.hunt_id, 'kills', v_r.kills,
                                 'pick', v_pick->>'pick', 'day', v_day, 'ordinal', case when v_free then 0 else v_n end, 'kept', v_r.keep),
              p_session, v_purse, 'tally');
    if v_cache is not null then
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_cache, 1)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta, session_id)
        values (p_user, p_slot, 'hunt', 'tally_cache:' || v_r.task_id, v_cache, 1, 0, 1,
                jsonb_build_object('reason', 'tally', 'claim', v_id, 'task', v_r.task_id, 'hunt', v_r.hunt_id, 'day', v_day), p_session);
    end if;
    -- TALLY-OUTGROWN: a kept task is taken again only on a ground the hero has not outgrown
    if v_r.keep and not public.hr_tally_outgrown(p_user, p_slot, v_r.hunt_id) then
      update public.hero_tally_tasks set kills = 0, target = v_r.now_target, taken_at = now(), done_at = null, wait = null
       where user_id = p_user and slot = p_slot and place = v_r.place;
    else
      delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_r.place;
      delete from public.hero_tally_asks a where a.user_id = p_user and a.slot = p_slot and a.task_id = v_r.task_id and a.from_user = p_user;
      v_freed := true;
    end if;
    v_paid := v_paid || jsonb_build_array(jsonb_build_object('claim', v_id, 'task', v_r.task_id, 'gold', v_r.gold,
                'item', v_pick->>'item', 'qty', (v_pick->>'qty')::int, 'pick', v_pick->>'pick')
                || case when v_cache is null then '{}'::jsonb else jsonb_build_object('cache', v_cache) end);
  end loop;
  if v_freed then perform public.hr_tally_own_land(p_user, p_slot); end if;
  -- The hero's envelope version moves with its bag and its tally (the client keeps the newest it has read).
  if jsonb_array_length(v_paid) > 0 or jsonb_array_length(v_released) > 0 then
    update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;
  end if;
  return jsonb_build_object('paid', v_paid, 'wait', v_why)
      || case when jsonb_array_length(v_released) > 0 then jsonb_build_object('released', v_released) else '{}'::jsonb end;
end $fn$;

create or replace function public.hr_tally_section(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-LESSON (1420-tally-lesson-free.sql): the day's count leaves out ordinal 0, a hero's first pay for her lesson task
  select jsonb_build_object(
    'held', coalesce((select jsonb_agg(jsonb_build_object('place', t.place, 'task', t.task_id, 'hunt', c.hunt_id,
                        'monster', c.monster_id, 'kills', t.kills, 'target', t.target, 'keep', t.keep,
                        'done', t.done_at is not null, 'done_at', t.done_at, 'wait', t.wait) order by t.place)
                        from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
                       where t.user_id = p_user and t.slot = p_slot), '[]'::jsonb),
    'paid_today', (select count(*) from public.hero_tally_claims k
                    where k.user_id = p_user and k.slot = p_slot and k.day = (now() at time zone 'UTC')::date and k.ordinal > 0),
    'per_day', cfg.paid_per_day,
    'held_max', cfg.held_max,
    'weight', (select h.weight from public.hero_tally h where h.user_id = p_user and h.slot = p_slot),
    'order', to_jsonb(coalesce((select nullif(h.slot_order, '{}'::text[]) from public.hero_tally h
                                 where h.user_id = p_user and h.slot = p_slot), cfg.slot_order)),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('claim', k.id, 'at', k.at, 'task', k.task_id, 'gold', k.gold,
                          'item', k.item_id, 'qty', k.qty, 'pick', k.pick)
                          -- TALLY-DAILY (1555-tally-daily-board.sql): the sealed cache this pay brought, said only when it did
                          || case when k.cache_item is null then '{}'::jsonb else jsonb_build_object('cache', k.cache_item) end order by k.at desc)
                          from (select * from public.hero_tally_claims k
                                 where k.user_id = p_user and k.slot = p_slot and k.at > now() - interval '24 hours'
                                 order by k.at desc limit 3) k), '[]'::jsonb),
    'day_ends_at', date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '1 day')
    from public.hr_tally_config cfg where cfg.only_row
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_tally_accept(p_slot integer, p_task text, p_weight text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_cfg public.hr_tally_config%rowtype;
begin
  -- TALLY (2026-12-23-tally-tasks.sql): take a task at her board, in town.
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): never on a ground the hero has outgrown (the door's rule, in hr_tally_blocker).
  -- TALLY-PARTY (1177-tally-party.sql): the take is hr_tally_take; then the rest of the hero's party is asked (hr_tally_ask_party).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_task is null or p_task !~ '^[a-z0-9_]{1,40}$' then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_task')); end if;
  select * into v_cfg from public.hr_tally_config where only_row;
  if p_weight is not null and not (p_weight = any (v_cfg.weights)) then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'bad_weight')); end if;
  v_verb := 'tally_accept:' || p_task;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('tally_accept', p_slot, v_r); end if;
  -- TALLY-DAILY (1555-tally-daily-board.sql): her board takes only what it posts today (hr_tally_today). A task held already keeps its own refusal (already_held),
  -- an unknown one unknown_task. A follow, a card and a standing take answer a take made here, so they never ask this again.
  if exists (select 1 from public.hr_tally_today(v_uid) d where d.task_id = p_task and not d.posted)
     and not exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = p_task) then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'not_posted')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_tally_take(v_uid, p_slot, p_task, p_weight, true, null, null);
  if coalesce(v_r->>'ok', '') <> 'true' then return public.hr_note_rejection('tally_accept', p_slot, v_r); end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now())
    on conflict (user_id, intent_id) do nothing;
  perform public.hr_tally_ask_party(v_uid, p_slot, p_task);
  return v_r || jsonb_build_object('tally', public.hr_tally_section(v_uid, p_slot));
end $fn$;

create or replace function public.hr_tally_drop(p_slot integer, p_task text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_s public.hunt_sessions%rowtype; v_t public.hero_tally_tasks%rowtype;
begin
  -- TALLY (2026-12-23-tally-tasks.sql): give a task up, anywhere; its count is lost.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_task is null or p_task !~ '^[a-z0-9_]{1,40}$' then
    return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_task')); end if;
  v_verb := 'tally_drop:' || p_task;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('tally_drop', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select * into v_t from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = p_task;
  if not found then return public.hr_note_rejection('tally_drop', p_slot, jsonb_build_object('ok', false, 'error', 'not_held')); end if;
  delete from public.hero_tally_tasks where user_id = v_uid and slot = p_slot and place = v_t.place;
  perform public.hr_tally_journal(v_uid, p_slot, v_verb, jsonb_build_object('task', p_task, 'place', v_t.place, 'kills', v_t.kills,
    'target', v_t.target, 'done', v_t.done_at is not null, 'hunting', v_s.id is not null));
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11): an abandon in town frees a place for the hero's standing takes
  -- (hr_tally_own_land); the abandoned task's own standing take goes with it, so the abandon sticks.
  delete from public.hero_tally_asks a where a.user_id = v_uid and a.slot = p_slot and a.task_id = p_task and a.from_user = v_uid;
  -- TALLY-DAILY (1555-tally-daily-board.sql): with the daily board on, a place freed during a hunt goes to them too (a hunt no longer stops a take).
  if v_s.id is null or public.hr_feature_on('tally_daily', v_uid) then perform public.hr_tally_own_land(v_uid, p_slot); end if;
  v_r := jsonb_build_object('ok', true, 'task', p_task, 'tally', public.hr_tally_section(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true, 'task', p_task), now())
    on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

create or replace function public.hr_tally_view(p_slot integer)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_on boolean; v_had boolean;
begin
  -- TALLY (2026-12-23-tally-tasks.sql): her board, as this hero would be paid from it now.
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): no task on a ground the hero has outgrown is offered (the door's rule, hr_tally_outgrown); a
  -- held one keeps its line, marked outgrown; `released` is what she let go in the last 24 hours, so her window can say it.
  -- TALLY-DAILY (1555-tally-daily-board.sql): a task sitting out today is not offered (a held one keeps its line). `cache`: the sealed cache a row pays, null once
  -- today's was paid. `daily`: null while the switch is off, else { cache_paid } (and a task may be taken during a hunt).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_on := public.hr_feature_on('tally_daily', v_uid);
  v_had := exists (select 1 from public.hero_tally_claims k where k.user_id = v_uid and k.slot = p_slot
                    and k.day = (now() at time zone 'UTC')::date and k.cache_item is not null);
  return jsonb_build_object('ok', true, 'daily', case when v_on then jsonb_build_object('cache_paid', v_had) end,
    'board', coalesce((select jsonb_agg(jsonb_build_object('task', t.task_id, 'hunt', t.hunt_id, 'monster', t.monster_id,
                         'target', t.target, 'gold', coalesce((select x.gold from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id), t.gold), 'party', t.party, 'band_min', h.band_min,
                         'held', exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id),
                         'outgrown', public.hr_tally_outgrown(v_uid, p_slot, t.hunt_id),
                         'cache', case when v_had then null
                                       when exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id)
                                         then (select x.cache_item from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id)
                                       else d.cache_item end,
                         'pick', public.hr_tally_held_pick(v_uid, p_slot, t.task_id)) order by t.ord)
                         from public.hr_tally_tasks t join public.hr_tally_today(v_uid) d on d.task_id = t.task_id
                          and (d.posted or exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id))
                         left join public.hr_hunts h on h.hunt_id = t.hunt_id
                        -- TALLY-OUTGROWN: a held task keeps its line; no other task on a ground the hero has outgrown is offered
                        where exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id)
                           or not public.hr_tally_outgrown(v_uid, p_slot, t.hunt_id)), '[]'::jsonb),
    'hunting', exists (select 1 from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot and s.ended_at is null),
    'released', coalesce((select jsonb_agg(jsonb_build_object('task', l.meta->>'task', 'hunt', l.meta->>'hunt', 'at', l.at) order by l.at desc, l.id desc)
                            from (select x.meta, x.at, x.id from public.player_ledger x
                                   where x.user_id = v_uid and x.slot = p_slot and x.at > now() - interval '24 hours'
                                     and x.kind = 'hunt' and x.intent like 'tally\_release:%'
                                   order by x.at desc, x.id desc limit 3) l), '[]'::jsonb),
    'tally', public.hr_tally_section(v_uid, p_slot));
end $fn$;

-- ── §3 GRANTS: as they stood; the two new functions are the owner's alone ──
do $grants$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_tally_board(boolean,integer)', 'public.hr_tally_today(uuid)', 'public.hr_tally_task_terms()',
      'public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', 'public.hr_tally_blocker(uuid,integer,text,text,boolean)',
      'public.hr_tally_take_on_entry(uuid,integer,text)', 'public.hr_tally_count(uuid,integer,uuid,jsonb)', 'public.hr_tally_claim(uuid,integer,uuid)',
      'public.hr_tally_section(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
end $grants$;

-- ── §4 SELF-CHECK, executed and rolled back ──
do $chk$
declare v_u uuid := gen_random_uuid(); v jsonb; v_bad text; v_c text; v_o text; v_s uuid; v_i uuid; v_n int; v_t timestamptz;
begin
  -- off: the board of before, whole, and no cache; on: over 60 days no two days running post one board, every turning ground posts all but
  -- one, and each ground pays its cache on some days and not on others
  if exists (select 1 from public.hr_tally_board(false, 355) b join public.hr_tally_tasks t using (task_id) where b.posted = t.daily or b.cache_item is not null) then
    raise exception 'CHECK: off, the board is not the old one'; end if;
  select t.hunt_id into v_bad from generate_series(355, 414) d cross join public.hr_tally_tasks t
    join lateral public.hr_tally_board(true, d) a on a.task_id = t.task_id join lateral public.hr_tally_board(true, d + 1) b on b.task_id = t.task_id
   where t.turns is not null group by t.hunt_id, d
  having count(*) filter (where a.posted) <> count(*) - 1 or count(*) filter (where a.posted <> b.posted) = 0 limit 1;
  if v_bad is not null then raise exception 'CHECK: % posts a wrong number, or the same tasks two days running', v_bad; end if;
  select t.task_id into v_bad from public.hr_tally_tasks t cross join generate_series(355, 414) d join lateral public.hr_tally_board(true, d) b on b.task_id = t.task_id
   where t.cache_item is not null group by t.task_id having count(b.cache_item) not between 20 and 40 limit 1;
  if v_bad is not null then raise exception 'CHECK: % pays its cache on almost every day or almost none', v_bad; end if;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot, bank_cap) values (v_u, 0, 40);
    insert into public.hero_tally (user_id, slot, weight) values (v_u, 0, 'light');
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u] where switch_id = 'tally_daily';
    -- two tasks taken on a cache day: the first pays its cache, the second only its gold and pick
    select d.task_id into v_c from public.hr_tally_today(v_u) d join public.hr_tally_tasks t using (task_id) where d.cache_item is not null order by t.ord limit 1;
    select d.task_id into v_o from public.hr_tally_today(v_u) d join public.hr_tally_tasks t using (task_id) where d.cache_item is not null and d.task_id <> v_c order by t.ord limit 1;
    insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (v_u, 0, 1, v_c, 5), (v_u, 0, 2, v_o, 5);
    if (select count(*) from public.hero_tally_tasks h join public.hr_tally_tasks t using (task_id) where h.user_id = v_u and h.cache_item = t.cache_item) <> 2 then
      raise exception 'CHECK: a take on a cache day does not hold its cache'; end if;
    -- taken during a hunt: the window the take fell in counts nothing, the next one counts
    v_i := gen_random_uuid(); v_s := gen_random_uuid(); v_t := now();
    insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) select v_i, t.hunt_id, now(), now() from public.hr_tally_tasks t where t.task_id = v_c;
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      select v_s, v_u, 0, i.hunt_id, now(), now(), now(), now(), v_i from public.hunt_instances i where i.id = v_i;
    update public.hero_tally_tasks set taken_in = v_s where user_id = v_u and place = 1;
    select t.monster_id into v_bad from public.hr_tally_tasks t where t.task_id = v_c;
    perform public.hr_tally_count(v_u, 0, v_s, jsonb_build_object('kills', 9, 'km', jsonb_build_object(v_bad, 9), 'from', v_t - interval '30 seconds'));
    if (select kills from public.hero_tally_tasks where user_id = v_u and place = 1) <> 0 then raise exception 'CHECK: kills made before the take were counted'; end if;
    perform public.hr_tally_count(v_u, 0, v_s, jsonb_build_object('kills', 9, 'km', jsonb_build_object(v_bad, 9), 'from', v_t + interval '1 second'));
    if (select done_at from public.hero_tally_tasks where user_id = v_u and place = 1) is null then raise exception 'CHECK: a task taken during a hunt never counts'; end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
    update public.hero_tally_tasks set kills = target, done_at = now() + interval '1 second' where user_id = v_u and place = 2;
    v := public.hr_tally_claim(v_u, 0, null);
    if jsonb_array_length(v->'paid') <> 2 or v->'paid'->0->>'cache' is null or v->'paid'->1 ? 'cache'
       or (select sum(i.qty) from public.player_inventory i where i.user_id = v_u and i.item_id like 'cache\_%') <> 1
       or (select count(*) from public.player_ledger l where l.user_id = v_u and l.intent like 'tally\_cache:%') <> 1 then
      raise exception 'CHECK: two pays on a cache day brought % (want one cache)', v; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
