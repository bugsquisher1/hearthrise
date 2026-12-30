-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3692-quests-for-all.sql — THE OPTIONAL QUESTS FOR EVERY ACCOUNT, FIRST STEPS FOR NEW ONES ONLY
--
-- STATUS: supabase/migration-notes/3692-quests-for-all.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3592-account-quests.sql, 3642-work-quests.sql and 3691-seeds-to-storage.sql (its name). It writes 3592's hr_quests_view again whole and edits hr_quest_claim
--   in place, as 3691 left it: seeds a quest pays still go to Storage.
--   EDGE: none. CLIENT: before the page that shows them.
-- MONEY SURFACE: starter goods into the account that earned them, through 3592's own claim. No gold moves. Needs the Security read before it is applied.
--
-- WHY (Tyler 2026-12-30, on the quests for players who already play: "yeah they can have the optional ones if it doesn't break anything").
-- WHAT:
--   hr_quests_start(user)   the first quest, by ord, an account is offered: 1 for an account made after the quests came (3592 hr_quests_for), 9 for an older one, whose
--                           eight First Steps are neither listed nor paid
--   hr_quests_view          the same section for both, and `led`: do First Steps lead this account. An older one is led by nothing and no window of its is ever shut
--   hr_quest_claim          the same claim for both; for an older account a First Step is unknown_quest, as every quest was
--   hr_rpc_gate             one bucket more, 'quest', 40 a minute: Claim All asks once a quest, and an account that did 25 of them long ago stopped at the twelfth
--   player_ledger_hand_burn_idx   the 'burned' fact for an account with a long history: by index, and never the whole ledger at each answer
-- ALREADY DONE COUNTS: a quest is judged from the account's own rows whenever they were written, so a Level 40 account claims at once what it did long ago. That is the
--   approved list without First Steps (hr_quest_pays, ord 9 and up), once an account in its life (account_quests' primary key), the same goods a new account gets.
-- WHAT A PLAYER CAN FORGE: nothing new. The verb, its arguments, the locks and the grants are 3592's.
-- REVERSIBLE: 3592's view and 3691's claim again. Keep account_quests: a later apply never pays twice.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
begin
  if to_regprocedure('public.hr_quests_for(uuid)') is null or to_regprocedure('public.hr_quest_gives(uuid,integer,text,boolean)') is null
     or to_regprocedure('public.hr_is_seed(text)') is null or not exists (select 1 from public.hr_quests where quest_id = 'skill') then raise exception '3692 PRECONDITION: 3592-account-quests.sql, 3642-work-quests.sql and 3691-seeds-to-storage.sql first'; end if;
end $mig$;

-- ── §1 WHOSE QUESTS ──
create index if not exists player_ledger_hand_burn_idx on public.player_ledger using btree (user_id, at desc) where ((kind = 'shop'::text) and (intent like 'flame\_burn:%'::text));

create or replace function public.hr_quests_start(p_user uuid)
returns int language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- QUESTS (3692-quests-for-all.sql): ord 1 to 8 are First Steps (src/data/quests.js), for an account made after the quests came
  return case when public.hr_quests_for(p_user) then 1 else 9 end;
end $fn$;

-- the gate's own text with one line more (as 2026-10-25-character-sheet.sql added 'outfit'); a second apply finds it there
do $mig$
declare v_def text := pg_get_functiondef('public.hr_rpc_gate(text)'::regprocedure); c_at constant text := E'    else return false;\n';
begin
  if strpos(v_def, 'when ''quest'' then') = 0 then
    if (length(v_def) - length(replace(v_def, c_at, ''))) / length(c_at) <> 1 then raise exception '3692 §1: hr_rpc_gate has no one place for a bucket'; end if;
    execute replace(v_def, c_at, E'    -- QUESTS (3692-quests-for-all.sql): Claim All, one ask a quest.\n    when ''quest'' then v_limit := 40;\n' || c_at);
  end if;
end $mig$;

-- ── §2 THE SECTION AND THE CLAIM (the view whole, the claim edited in place) ──
create or replace function public.hr_quests_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_claimed text[]; v_lv int; v_open jsonb; v_first text; v_from int;
begin
  -- QUESTS (3592-account-quests.sql; whose, and `led`: 3692-quests-for-all.sql)
  v_from := public.hr_quests_start(p_user);
  select coalesce(array_agg(a.quest_id order by a.claimed_at, a.quest_id), '{}') into v_claimed from public.account_quests a where a.user_id = p_user;
  if not exists (select 1 from public.hr_quests q where q.ord >= v_from and not q.quest_id = any (v_claimed)) then return null; end if;
  v_lv := public.hr_quest_level(p_user);
  select q.quest_id into v_first from public.hr_quests q where q.ord >= v_from and q.level <= v_lv and not q.quest_id = any (v_claimed) order by q.ord limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('id', q.quest_id, 'done', public.hr_quest_fact(p_user, q.fact, q.arg, q.n, v_lv),
           'gives', (select coalesce(jsonb_agg(jsonb_build_object('slot', g.slot, 'item', g.item_id, 'qty', g.qty) || case when k.pick and g.quest_id = q.quest_id then '{"pick": true}'::jsonb else '{}'::jsonb end), '[]'::jsonb)
                       from (select exists (select 1 from public.hr_quest_pays p where p.quest_id = q.quest_id and p.who = 'pick') as pick) k,
                            public.hr_quest_gives(p_user, case when k.pick then null else p_slot end, q.quest_id, q.quest_id = v_first) g)) order by q.ord), '[]'::jsonb)
    into v_open from public.hr_quests q where q.ord >= v_from and q.level <= v_lv and not q.quest_id = any (v_claimed);
  return jsonb_build_object('claimed', to_jsonb(v_claimed), 'open', v_open, 'led', v_from = 1);
end $fn$;

-- splices: public.hr_quest_claim(integer,text)
-- the claim as 3691-seeds-to-storage.sql left it (its SEED-HOME lines stay), pinned before and after, so another file's change is never overwritten blind
do $mig$
declare v_def text; v_md5 text; e record; c_sig constant regprocedure := 'public.hr_quest_claim(integer,text)'::regprocedure;
  c_was constant text := 'ec54db290854470b66479aa08da366ac'; c_want constant text := '5e165464e0a7cc038bdf00709b67ce88';
begin
  v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = c_sig);
  if v_md5 = c_want then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from c_was then raise exception '3692: hr_quest_claim is not the body this file edits (md5 %); re-derive', v_md5; end if;
  v_def := replace(pg_get_functiondef(c_sig), chr(13), '');
  for e in select * from (values
    (1, $was$v_rows jsonb;
begin$was$, $now$v_rows jsonb; v_from int;
begin$now$),
    (2, $was$-- QUEST-CLAIM (3592-account-quests.sql):$was$, $now$-- QUEST-CLAIM (3592-account-quests.sql; whose: 3692-quests-for-all.sql):$now$),
    (3, $was$public.hr_rpc_gate('hr_claim_quest')$was$, $now$public.hr_rpc_gate('quest')$now$),
    (4, $was$  if v_q.quest_id is null or not public.hr_quests_for(v_uid) then$was$, $now$  v_from := public.hr_quests_start(v_uid);
  if v_q.quest_id is null or v_q.ord < v_from then$now$),
    (5, $was$q where q.ord < v_q.ord and$was$, $now$q where q.ord >= v_from and q.ord < v_q.ord and$now$)) y(n, was, now) order by y.n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception '3692: hr_quest_claim does not hold edit % exactly once', e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = c_sig);
  if v_md5 is distinct from c_want then raise exception '3692: hr_quest_claim came out as %, not the body reviewed', v_md5; end if;
end $mig$;

update public.hr_state_sections set note = '3592-account-quests.sql, 3692-quests-for-all.sql: an account''s quests: { claimed, open: [{ id, done, gives: [{ slot, item, qty, pick? }] }], led }; led false: an account older than the quests, without First Steps; null once every one is paid'
 where key = 'quests';
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_quests_start(uuid)', 'public.hr_quests_view(uuid,integer)', 'public.hr_quest_claim(integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_quest_claim(int, text) to authenticated;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
--   (a) no client role reaches a helper; the verb is the signed-in client's alone; ord 1 to 8 are First Steps and nothing else
--   (b) a new account: led, First Steps first, as before
--   (c) the same account made older than the quests: not led, no First Step listed or paid, a quest already done is, once, and the same press again pays nothing
--   (d) unfinished refuses; a hero recruited later is paid with the first optional quest on offer, once, whatever stands unclaimed in First Steps
--   (f) the seeds a quest pays an older account are in Storage, none in the bag (3691)
--   (e) with every optional quest paid the section is gone
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003692001';
  v jsonb; v_role text; v_sig text; v_n int; v_try text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_quests_start(uuid)', 'public.hr_quests_view(uuid,integer)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3692 §3(a): % can execute %', v_role, v_sig; end if;
    end loop;
    if has_function_privilege(v_role, 'public.hr_quest_claim(integer,text)', 'execute') <> (v_role = 'authenticated') then raise exception '3692 §3(a): % and the claim', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  if (select string_agg(q.quest_id, ',' order by q.ord) from public.hr_quests q where q.ord < 9) is distinct from 'mill_cellar,bar,sewer,talents,task,meal,gear,again' then
    raise exception '3692 §3(a): First Steps are not ord 1 to 8'; end if;
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3692 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3692 §3: hr_create_character refused: %', v->>'error'; end if;
    -- (b)
    v := public.hr_quests_view(c_u, 0);
    if v->>'led' is distinct from 'true' or v->'open'->0->>'id' is distinct from 'mill_cellar' then raise exception '3692 §3(b): a new account reads %', v; end if;
    -- (c) every quest stands at Level 1 for the probe, and all but one are finished by the Level
    update public.account_kits set granted_at = (select s.value::timestamptz - interval '1 second' from public.hr_settings s where s.key = 'quests_from') where user_id = c_u and grant_key = 'account';
    update public.hr_quests set level = 1;
    update public.hr_quests set fact = 'level', arg = null, n = 1 where quest_id <> 'fish';
    v := public.hr_quests_view(c_u, 0);
    if v->>'led' is distinct from 'false' or v->'open'->0->>'id' is distinct from 'rare' or jsonb_array_length(v->'open') <> (select count(*) from public.hr_quests q where q.ord > 8) then
      raise exception '3692 §3(c): an older account reads %', v; end if;
    foreach v_try in array array['mill_cellar', 'bar', 'sewer', 'talents', 'task', 'meal', 'gear', 'again'] loop
      if public.hr_quest_claim(0, v_try)->>'error' is distinct from 'unknown_quest' then raise exception '3692 §3(c): an older account was paid for %', v_try; end if;
    end loop;
    -- the last one by ord first: it is not the first on offer, so nobody is owed anything with it
    foreach v_try in array array['the claim', 'the same press again'] loop
      v := public.hr_quest_claim(0, 'ratking');
      select count(*) into v_n from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:ratking';
      if coalesce(v->>'ok', '') <> 'true' or v_n <> 1 or v->'quests'->'claimed' is distinct from '["ratking"]'::jsonb then raise exception '3692 §3(c): %: % rows, %', v_try, v_n, coalesce(v->>'error', (v->'quests'->'claimed')::text); end if;
    end loop;
    -- (d)
    if public.hr_quest_claim(0, 'fish')->>'error' is distinct from 'quest_unfinished' then raise exception '3692 §3(d): an unfinished quest paid'; end if;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3692 §3(d): a second hero refused: %', v->>'error'; end if;
    perform public.hr_quest_claim(0, 'bestiary');
    if exists (select 1 from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:ratking' and l.slot = 1) then raise exception '3692 §3(d): a recruit was paid out of turn'; end if;
    perform public.hr_quest_claim(0, 'rare'); perform public.hr_quest_claim(0, 'havora');
    if (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:ratking' and l.slot = 1) <> 1 then raise exception '3692 §3(d): a later recruit was not paid once'; end if;
    -- (f)
    perform public.hr_quest_claim(0, 'farm');
    if not exists (select 1 from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:farm' and l.meta->>'to' = 'storage')
       or exists (select 1 from public.player_inventory i where i.user_id = c_u and public.hr_is_seed(i.item_id)) then raise exception '3692 §3(f): a quest''s seeds are not in Storage'; end if;
    -- (e)
    insert into public.account_quests (user_id, quest_id, slot, paid) select c_u, q.quest_id, 0, '{0,1}' from public.hr_quests q where q.ord > 8 on conflict do nothing;
    if public.hr_quests_view(c_u, 0) is not null then raise exception '3692 §3(e): every quest is paid and the section stays'; end if;
    raise exception using errcode = 'HR692', message = '3692 complete - rolling back';
  exception when sqlstate 'HR692' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or not exists (select 1 from public.hr_quests where quest_id = 'skill' and level = 10 and n = 12418) then raise exception '3692 §3: LEAKED a probe row'; end if;
  raise notice '3692-quests-for-all: an older account has the optional quests and no First Step, each paid once; a new one is led as before; all green';
end $chk$;
