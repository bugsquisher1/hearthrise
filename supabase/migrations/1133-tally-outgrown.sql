-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1133-tally-outgrown.sql — TAMSIN OFFERS NO TASK ON A GROUND THE HERO HAS OUTGROWN, TAKES NONE, AND LETS A HELD ONE GO
--   WHEN THE HERO COMES BACK TO TOWN, SAYING SO (lane/qa16-server, backend-architect, 2026-12-04; QA pass 16 player A, item 2, P3).
--
-- STATUS: supabase/migration-notes/1133-tally-outgrown.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1131-tally-terms-at-take.sql, whose hr_tally_claim and hr_tally_view
--   it restates whole, and after 2026-12-23-tally-tasks.sql, whose hr_tally_accept it restates whole (§0 pins all three). Applied as ONE
--   transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG (QA pass 16 player A, build c81f6b9891, a16 and a17) ─────────────
-- A Level 5 hero (the Mill Cellar's Enter reads "Outgrown") was offered and took Tamsin's Level 1 task, 15 Giant Rats in the Mill Cellar,
-- and then the crier kept saying "I'm still waiting on 15 Giant Rats ... Open the Mill Cellar". Her board listed every task, hr_tally_accept
-- asked nothing of the ground, and a held task never left when its ground was outgrown: a task the hero can never finish.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- THE RULE IS THE DOOR'S: hr_tally_outgrown(p_user, p_slot, p_hunt) -> boolean (NEW, internal) is true exactly when the hunt door
--   (hr_hunt_admit) answers `outgrown` for that hero and ground (2027-05-28-cellar-outgrown.sql: its Level at or over the ground's
--   ends_at_level). One rule, read where it is decided, never copied.
-- hr_tally_view (RESTATED WHOLE, marker TALLY-OUTGROWN): her board offers no task on a ground the hero has outgrown; a held task there
--   stays on it (its own line); every line says `outgrown`. The answer adds `released`: the tasks she let go in the last 24 hours, newest
--   first ({ task, hunt, at }, read from the journal), so her window can say it. 1131's four splice lines stay in both bodies verbatim.
-- 1131-tally-terms-at-take.sql AMENDED IN PLACE (STAGED): its pins and its §4(a) accept this file's two images, so a retry of the staged
--   tail lays 1131 again over them (its splices find their post text and move nothing) and this file after it.
-- hr_tally_accept (RESTATED WHOLE, marker TALLY-OUTGROWN; a keyed verb, its key and receipt untouched): a task on a ground the hero has
--   outgrown is refused `outgrown` { hunt, level }, before anything is written.
-- hr_tally_claim (RESTATED WHOLE, marker TALLY-OUTGROWN): the town visit (the settle that brings the hero home, Carry on, her window's
--   collect) first LETS GO each open task on a ground the hero has outgrown: the row goes, one journal row `tally_release:<task>` (meta
--   task, hunt, kills, target, why outgrown), and the answer carries `released`. A finished task there is still paid (she pays for work
--   done); a kept one is not taken again. The hero's envelope version moves with it.
-- Not swapped for another: what to hunt next is the player's pick from her board, which now lists only what fits.
-- REFUSAL CODES NEW: hr_tally_accept: outgrown (src/data/refusal-words.js already says it: "Ground outgrown, pick a harder one").
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- hr_tally_accept and hr_tally_claim keep their locks: the accept asks the rule after hr_hunt_lock, before its insert; the claim takes the
--   open rows FOR UPDATE before it deletes them (the same rows its pay loop locks, in place order), so a settle and a collect racing on one
--   hero let a task go once (the second finds no row). A replayed accept answers its receipt; a second claim finds nothing to let go.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Shrinks: no task can be taken where it can never be finished. No new verb, grant, table or column; the helper is owner-only (§4). No
--   gold, item or XP moves that did not before (a let-go task pays nothing; a finished one pays as before, its terms the take's).
--   ON THE EA SECURITY LIST (13-security-list.md S-67): hr_tally_claim pays gold and items.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- A town visit: one indexed read of the hero's open tasks on grounds with an end Level (at most three rows), and the door's rule for each.
--   Her board (a window read): the rule for each of its 11 rows and one read of the hero's last 24 hours of journal by its index. A
--   let-go task: one journal row. Nothing per tick.
--
-- EDGE: none. CLIENT: src/session/tally-intents.js (the answer's `released`), src/shell/windows/tally.js (her line), src/data/text/tally.js.
-- GUARDS: tests/tally-tasks.mjs TT-15 (the board, the accept, the town visit through the real settle, both doors; her line) and this
--   file's §4.
-- REVERSIBLE: restate hr_tally_claim and hr_tally_view from 1131-tally-terms-at-take.sql (md5 62b31c51, eadbf9c9) and hr_tally_accept from
--   2026-12-23-tally-tasks.sql (db73432b), then drop hr_tally_outgrown. A let-go task stays gone (journalled).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_r record; v_src text;
begin
  if to_regprocedure('public.hr_hunt_admit(uuid,integer,text)') is null or to_regprocedure('public.hr_tally_held_pick(uuid,integer,text)') is null then
    raise exception 'PRECONDITION: hr_hunt_admit and 1131''s hr_tally_held_pick are missing'; end if;
  if strpos((select replace(prosrc, chr(13), '') from pg_proc where oid = 'public.hr_hunt_admit(uuid,integer,text)'::regprocedure),
            '''error'', ''outgrown''') = 0 then
    raise exception 'PIN: the hunt door no longer answers outgrown (2027-05-28-cellar-outgrown.sql)'; end if;
  for v_r in select * from (values
      ('public.hr_tally_accept(integer,text,text,uuid)', 'db73432b35dee5c8dc7f5e3d93f4a086'),
      ('public.hr_tally_claim(uuid,integer,uuid)', '62b31c51ac66b7e97e5a77f37cdf3961'),
      ('public.hr_tally_view(integer)', 'eadbf9c9d9da0cf73af293e93b80e756')) x(fn, pre) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_src is null or (md5(v_src) <> v_r.pre and strpos(v_src, 'TALLY-OUTGROWN (1133') = 0) then
      raise exception 'PIN: % is not the image this file was written against (%) or this file''s. Re-cut this file.', v_r.fn, v_r.pre; end if;
  end loop;
end $mig$;

-- ── §1 THE RULE (the door's) ─────────────────────────────────────────────────
create or replace function public.hr_tally_outgrown(p_user uuid, p_slot int, p_hunt text)
returns boolean language plpgsql set search_path = public, pg_catalog as $fn$
-- TALLY-OUTGROWN (1133-tally-outgrown.sql): true when the hunt door refuses this hero this ground as outgrown (hr_hunt_admit).
begin
  if p_user is null or p_slot is null or p_hunt is null then return false; end if;
  return coalesce(public.hr_hunt_admit(p_user, p_slot, p_hunt)->>'error', '') = 'outgrown';
end $fn$;
revoke all on function public.hr_tally_outgrown(uuid, int, text) from public, anon, authenticated, service_role;
do $mig$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then revoke all on function public.hr_tally_outgrown(uuid, int, text) from hr_engine; end if;
end $mig$;

-- ── §2 HER BOARD (RESTATED WHOLE: 1131-tally-terms-at-take.sql's body + TALLY-OUTGROWN) ──
create or replace function public.hr_tally_view(p_slot integer)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  -- TALLY (2026-12-23-tally-tasks.sql): her board, as this hero would be paid from it now.
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): no task on a ground the hero has outgrown is offered (the door's rule, hr_tally_outgrown); a
  -- held one keeps its line, marked outgrown; `released` is what she let go in the last 24 hours, so her window can say it.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  return jsonb_build_object('ok', true,
    'board', coalesce((select jsonb_agg(jsonb_build_object('task', t.task_id, 'hunt', t.hunt_id, 'monster', t.monster_id,
                         'target', t.target, 'gold', coalesce((select x.gold from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id), t.gold), 'party', t.party, 'band_min', h.band_min,
                         'held', exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = t.task_id),
                         'outgrown', public.hr_tally_outgrown(v_uid, p_slot, t.hunt_id),
                         'pick', public.hr_tally_held_pick(v_uid, p_slot, t.task_id)) order by t.ord)
                         from public.hr_tally_tasks t left join public.hr_hunts h on h.hunt_id = t.hunt_id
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

-- ── §3a THE TAKE (RESTATED WHOLE: 2026-12-23-tally-tasks.sql's body + TALLY-OUTGROWN) ──
create or replace function public.hr_tally_accept(p_slot integer, p_task text, p_weight text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_s public.hunt_sessions%rowtype; v_t public.hr_tally_tasks%rowtype;
  v_cfg public.hr_tally_config%rowtype; v_w text; v_place int;
begin
  -- TALLY (2026-12-23-tally-tasks.sql): take a task at her board, in town.
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): never on a ground the hero has outgrown (the door's rule, hr_tally_outgrown).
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
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if v_s.id is not null then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'tally_in_town')); end if;
  select * into v_t from public.hr_tally_tasks where task_id = p_task;
  if not found then return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_task')); end if;
  if public.hr_tally_outgrown(v_uid, p_slot, v_t.hunt_id) then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'outgrown', 'hunt', v_t.hunt_id,
      'level', (select g.ends_at_level from public.hr_hunt_grounds g where g.hunt_id = v_t.hunt_id))); end if;
  if exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.task_id = p_task) then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'already_held')); end if;
  select min(g) into v_place from generate_series(1, v_cfg.held_max) g
   where not exists (select 1 from public.hero_tally_tasks x where x.user_id = v_uid and x.slot = p_slot and x.place = g);
  if v_place is null then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'tally_full', 'held_max', v_cfg.held_max)); end if;
  select h.weight into v_w from public.hero_tally h where h.user_id = v_uid and h.slot = p_slot;
  if p_weight is null and v_w is null then
    return public.hr_note_rejection('tally_accept', p_slot, jsonb_build_object('ok', false, 'error', 'weight_needed')); end if;
  if p_weight is not null and p_weight is distinct from v_w then
    insert into public.hero_tally as h (user_id, slot, weight) values (v_uid, p_slot, p_weight)
      on conflict (user_id, slot) do update set weight = excluded.weight, updated_at = now();
  end if;
  insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values (v_uid, p_slot, v_place, p_task, v_t.target);
  perform public.hr_tally_journal(v_uid, p_slot, v_verb, jsonb_build_object('task', p_task, 'place', v_place, 'target', v_t.target,
    'weight', coalesce(p_weight, v_w)));
  v_r := jsonb_build_object('ok', true, 'task', p_task, 'place', v_place, 'tally', public.hr_tally_section(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true, 'task', p_task, 'place', v_place), now())
    on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

-- ── §3b THE TOWN VISIT (RESTATED WHOLE: 1131-tally-terms-at-take.sql's body + TALLY-OUTGROWN) ──
create or replace function public.hr_tally_claim(p_user uuid, p_slot integer, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_cfg public.hr_tally_config%rowtype;
  v_day date := (now() at time zone 'UTC')::date;
  v_n int; v_r record; v_pick jsonb; v_id uuid; v_cap int; v_stacks int; v_purse bigint;
  v_paid jsonb := '[]'::jsonb; v_why text;
  v_o record; v_released jsonb := '[]'::jsonb;
begin
  -- TALLY (2026-12-23-tally-tasks.sql)
  -- TALLY-OUTGROWN (1133-tally-outgrown.sql): an open task on a ground the hero has outgrown (the door's rule, hr_tally_outgrown) is let go
  -- here, journalled (tally_release:<task>) and said (`released`); a finished one there is still paid, a kept one not taken again.
  select * into v_cfg from public.hr_tally_config where only_row;
  if not found then return jsonb_build_object('paid', v_paid, 'wait', 'catalogue_missing'); end if;
  for v_o in select t.place, t.task_id, t.kills, t.target, c.hunt_id
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is null
                and exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = c.hunt_id and g.ends_at_level is not null)
              order by t.place for update of t loop
    continue when not public.hr_tally_outgrown(p_user, p_slot, v_o.hunt_id);
    delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_o.place;
    perform public.hr_tally_journal(p_user, p_slot, 'tally_release:' || v_o.task_id, jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id,
      'kills', v_o.kills, 'target', v_o.target, 'why', 'outgrown'));
    v_released := v_released || jsonb_build_array(jsonb_build_object('task', v_o.task_id, 'hunt', v_o.hunt_id, 'kills', v_o.kills, 'target', v_o.target));
  end loop;
  select count(*) into v_n from public.hero_tally_claims k where k.user_id = p_user and k.slot = p_slot and k.day = v_day;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  -- TALLY-TERMS (1131-tally-terms-at-take.sql; Security E-3): the gold is the held task's, frozen at its take
  for v_r in select t.place, t.task_id, t.kills, t.keep, c.hunt_id, t.gold, c.target as now_target
               from public.hero_tally_tasks t join public.hr_tally_tasks c on c.task_id = t.task_id
              where t.user_id = p_user and t.slot = p_slot and t.done_at is not null
              order by t.done_at, t.place for update of t loop
    if v_n >= v_cfg.paid_per_day then v_why := 'cap'; exit; end if;
    v_pick := public.hr_tally_held_pick(p_user, p_slot, v_r.task_id);   -- TALLY-TERMS (1131): a material is the take's
    if v_pick is null then v_why := coalesce(v_why, 'catalogue_missing'); continue; end if;
    -- THE BAG: a new stack needs room (a stack already held always takes more).
    if not exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot and i.item_id = v_pick->>'item') then
      select count(*) into v_stacks from (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                            limit coalesce(v_cap, 0) + 1) s;
      if v_stacks >= coalesce(v_cap, 0) then
        update public.hero_tally_tasks set wait = 'bag_full' where user_id = p_user and slot = p_slot and place = v_r.place;
        v_why := 'bag_full';
        continue;
      end if;
    end if;
    v_n := v_n + 1;
    insert into public.hero_tally_claims (user_id, slot, day, ordinal, task_id, hunt_id, kills, gold, pick, item_id, qty, session_id)
      values (p_user, p_slot, v_day, v_n, v_r.task_id, v_r.hunt_id, v_r.kills, v_r.gold, v_pick->>'pick', v_pick->>'item',
              (v_pick->>'qty')::int, p_session)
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
                                 'pick', v_pick->>'pick', 'day', v_day, 'ordinal', v_n, 'kept', v_r.keep),
              p_session, v_purse, 'tally');
    -- TALLY-OUTGROWN: a kept task is taken again only on a ground the hero has not outgrown
    if v_r.keep and not public.hr_tally_outgrown(p_user, p_slot, v_r.hunt_id) then
      update public.hero_tally_tasks set kills = 0, target = v_r.now_target, taken_at = now(), done_at = null, wait = null
       where user_id = p_user and slot = p_slot and place = v_r.place;
    else
      delete from public.hero_tally_tasks where user_id = p_user and slot = p_slot and place = v_r.place;
    end if;
    v_paid := v_paid || jsonb_build_array(jsonb_build_object('claim', v_id, 'task', v_r.task_id, 'gold', v_r.gold,
                'item', v_pick->>'item', 'qty', (v_pick->>'qty')::int, 'pick', v_pick->>'pick'));
  end loop;
  -- The hero's envelope version moves with its bag and its tally (the client keeps the newest it has read).
  if jsonb_array_length(v_paid) > 0 or jsonb_array_length(v_released) > 0 then
    update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;
  end if;
  return jsonb_build_object('paid', v_paid, 'wait', v_why)
      || case when jsonb_array_length(v_released) > 0 then jsonb_build_object('released', v_released) else '{}'::jsonb end;
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the three restated bodies carry this file's marker; the helper runs for no client role and no engine; the verb and
--     the read keep their grants (authenticated, never anon); hygiene STRICT green
-- (b) ★ THE QA REPRO: a hero at the Mill Cellar's end Level: her board offers no Cellar task, the take is refused outgrown and writes
--     nothing; one a Level under: offered and taken
-- (c) a held Cellar task, the hero then outgrows the Cellar: the town visit lets it go (row gone, one tally_release row, `released`), her
--     board still lists it as outgrown until then and then says it in `released`; a second visit lets nothing go
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001133a1';
  v jsonb; v_end int; v_xp bigint; v_f text; v_r text;
begin
  -- (a)
  foreach v_f in array array['public.hr_tally_view(integer)', 'public.hr_tally_accept(integer,text,text,uuid)', 'public.hr_tally_claim(uuid,integer,uuid)'] loop
    if strpos((select replace(prosrc, chr(13), '') from pg_proc where oid = v_f::regprocedure), 'TALLY-OUTGROWN (1133') = 0 then
      raise exception 'tally-outgrown §4(a): % is not this file''s body', v_f; end if;
  end loop;
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, 'public.hr_tally_outgrown(uuid,integer,text)', 'execute') then
      raise exception 'tally-outgrown §4(a): hr_tally_outgrown is executable by %', v_r; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_tally_accept(integer,text,text,uuid)', 'execute') or has_function_privilege('anon', 'public.hr_tally_view(integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_tally_accept(integer,text,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_tally_view(integer)', 'execute') then
    raise exception 'tally-outgrown §4(a): the verb or the read changed hands'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select g.ends_at_level into v_end from public.hr_hunt_grounds g where g.hunt_id = 'mill_cellar';
  if v_end is null or not exists (select 1 from public.hr_tally_tasks where task_id = 'cellar_giant_rats' and hunt_id = 'mill_cellar') then
    raise exception 'tally-outgrown §4-harness: the Mill Cellar has no end Level or no task'; end if;
  begin
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'tally-outgrown §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'tally-outgrown §4-harness: the hero was refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    -- (b) a Level under the end: offered and taken
    v_xp := public.hr_char_xp_for_level(v_end - 1);
    update public.player_state set level_xp = v_xp where user_id = c_a and slot = 0;
    if public.hr_level_of(c_a, 0) <> v_end - 1 then raise exception 'tally-outgrown §4-harness: the hero reads Level %, want %', public.hr_level_of(c_a, 0), v_end - 1; end if;
    if public.hr_tally_outgrown(c_a, 0, 'mill_cellar') or not exists (select 1 from jsonb_array_elements(public.hr_tally_view(0)->'board') b where b->>'task' = 'cellar_giant_rats') then
      raise exception 'tally-outgrown §4(b): a Level % hero is not offered the Cellar task', v_end - 1; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_accept(0, 'cellar_giant_rats', 'medium', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tally-outgrown §4(b): a Level % hero''s take answered %', v_end - 1, v; end if;
    -- (c) the hero outgrows the Cellar with the task held: her board keeps its line, marked; the town visit lets it go once
    update public.player_state set level_xp = public.hr_char_xp_for_level(v_end) where user_id = c_a and slot = 0;
    delete from public.hr_rate_counters where user_id = c_a;
    if not exists (select 1 from jsonb_array_elements(public.hr_tally_view(0)->'board') b
                    where b->>'task' = 'cellar_giant_rats' and (b->>'held')::boolean and (b->>'outgrown')::boolean) then
      raise exception 'tally-outgrown §4(c): the held Cellar task left her board unmarked: %', public.hr_tally_view(0)->'board'; end if;
    v := public.hr_tally_claim(c_a, 0, null);
    if v->'released' is distinct from jsonb_build_array(jsonb_build_object('task', 'cellar_giant_rats', 'hunt', 'mill_cellar', 'kills', 0,
                                                                          'target', (select target from public.hr_tally_tasks where task_id = 'cellar_giant_rats')))
       or exists (select 1 from public.hero_tally_tasks where user_id = c_a)
       or (select count(*) from public.player_ledger where user_id = c_a and intent = 'tally_release:cellar_giant_rats') <> 1 then
      raise exception 'tally-outgrown §4(c): the town visit answered % and left %', v,
        (select jsonb_agg(task_id) from public.hero_tally_tasks where user_id = c_a); end if;
    if public.hr_tally_claim(c_a, 0, null)->'released' is not null then raise exception 'tally-outgrown §4(c): a second visit let go again'; end if;
    -- (b) at the end Level: not offered, the take refused and nothing written; her board says what she let go
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_view(0);
    if exists (select 1 from jsonb_array_elements(v->'board') b where b->>'task' = 'cellar_giant_rats')
       or (v->'released'->0->>'task') is distinct from 'cellar_giant_rats' then
      raise exception 'tally-outgrown §4(b): an outgrown hero''s board reads % (released %)', v->'board', v->'released'; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_tally_accept(0, 'cellar_giant_rats', null, gen_random_uuid());
    if coalesce(v->>'error', '') <> 'outgrown' or (v->>'hunt') is distinct from 'mill_cellar' or (v->>'level')::int <> v_end
       or exists (select 1 from public.hero_tally_tasks where user_id = c_a) then
      raise exception 'tally-outgrown §4(b): an outgrown hero''s take answered %', v; end if;
    raise exception using errcode = 'HRQ09', message = 'tally-outgrown §4 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'tally-outgrown §4: LEAKED a probe row'; end if;
  raise notice 'tally-outgrown: no task on an outgrown ground is offered or taken, a held one is let go at the town visit; all green';
end $chk$;
