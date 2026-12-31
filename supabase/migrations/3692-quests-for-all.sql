-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3692-quests-for-all.sql — THE OPTIONAL QUESTS FOR EVERY ACCOUNT, FIRST STEPS FOR NEW ONES ONLY
--
-- STATUS: supabase/migration-notes/3692-quests-for-all.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3592-account-quests.sql, 3642-work-quests.sql and 3691-seeds-to-storage.sql (its name). It writes 3592's hr_quests_view and hr_quest_claim again whole,
--   the claim as 3691 left it: seeds a quest pays still go to Storage.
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

-- ── §2 THE SECTION AND THE CLAIM (both whole) ──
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

-- the claim whole, as 3691-seeds-to-storage.sql left it (its SEED-HOME lines stay) with whose quests they are; pinned before and after, so another file's change is
-- never overwritten blind
do $mig$
declare v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_quest_claim(integer,text)'::regprocedure);
begin
  if v_md5 is null or v_md5 not in ('ec54db290854470b66479aa08da366ac', '5e165464e0a7cc038bdf00709b67ce88') then
    raise exception '3692: hr_quest_claim is not the body this file writes again (md5 %); re-derive', v_md5; end if;
end $mig$;

create or replace function public.hr_quest_claim(p_slot int, p_quest text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'quest_claim';
  v_uid uuid := auth.uid(); v_q public.hr_quests%rowtype; v_lv int; v_g record; v_s public.hunt_sessions%rowtype;
  v_away int[] := '{}'; v_bag boolean; v_owed boolean; v_rows jsonb; v_from int;
begin
  -- QUEST-CLAIM (3592-account-quests.sql; whose: 3692-quests-for-all.sql): one press, one quest, paid once. Contract: the header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_quest is null or p_quest !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_quest')); end if;
  if not public.hr_rpc_gate('quest') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_q from public.hr_quests q where q.quest_id = p_quest;
  v_from := public.hr_quests_start(v_uid);
  if v_q.quest_id is null or v_q.ord < v_from then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_quest')); end if;
  if exists (select 1 from public.account_quests a where a.user_id = v_uid and a.quest_id = p_quest) then
    return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
  v_lv := public.hr_quest_level(v_uid);
  if v_lv < v_q.level then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quest_level', 'level', v_q.level)); end if;
  if not public.hr_quest_fact(v_uid, v_q.fact, v_q.arg, v_q.n, v_lv) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quest_unfinished')); end if;
  -- read once, so what is locked, paid and written down as paid are the same rows; the first quest on offer also carries what a later recruit is owed
  v_owed := not exists (select 1 from public.hr_quests q where q.ord >= v_from and q.ord < v_q.ord and q.level <= v_lv
                          and not exists (select 1 from public.account_quests a where a.user_id = v_uid and a.quest_id = q.quest_id));
  select coalesce(jsonb_agg(to_jsonb(g)), '[]'::jsonb) into v_rows from public.hr_quest_gives(v_uid, p_slot, p_quest, v_owed) g;
  begin
    -- the heroes paid, by slot, then Storage's key (hr_bank_move's order)
    for v_g in select distinct g.slot from jsonb_to_recordset(v_rows) g(slot int) order by g.slot loop
      v_s := public.hr_hunt_lock(v_uid, v_g.slot);
      if v_s.id is not null then v_away := v_away || v_g.slot; end if;
    end loop;
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
    insert into public.account_quests (user_id, quest_id, slot, paid)
      values (v_uid, p_quest, p_slot, array(select distinct g.slot::smallint from jsonb_to_recordset(v_rows) g(slot int, quest_id text) where g.quest_id = p_quest order by 1)) on conflict (user_id, quest_id) do nothing;
    if not found then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    update public.account_quests a set paid = a.paid || x.slots
      from (select g.quest_id, array_agg(distinct g.slot::smallint) as slots from jsonb_to_recordset(v_rows) g(slot int, quest_id text) where g.quest_id <> p_quest group by g.quest_id) x
     where a.user_id = v_uid and a.quest_id = x.quest_id;
    for v_g in select g.slot, g.item_id, g.qty, g.quest_id from jsonb_to_recordset(v_rows) g(slot int, item_id text, qty int, quest_id text) loop
      -- a hero out hunting carries the hunt's own bag: its pay waits in Storage
      -- SEED-HOME (3691-seeds-to-storage.sql): so do seeds, which every hero plants from there, while Storage has a place for them
      v_bag := not v_g.slot = any (v_away)
        and not (public.hr_is_seed(v_g.item_id) and public.hr_storage_room_fits(v_uid, v_g.item_id))
        and (exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = v_g.slot and i.item_id = v_g.item_id)
             or (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = v_g.slot)
                < (select ps.bank_cap from public.player_state ps where ps.user_id = v_uid and ps.slot = v_g.slot));
      if v_bag then
        insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, v_g.slot, v_g.item_id, v_g.qty)
          on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
      elsif public.hr_storage_room_fits(v_uid, v_g.item_id) then
        insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (v_uid, v_g.item_id, v_g.qty, now())
          on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
      else raise exception using errcode = 'HRQ05', message = 'quest_claim: no room'; end if;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
        values (v_uid, v_g.slot, 'quest', 'quest_pay:' || v_g.quest_id, v_g.item_id, v_g.qty, 0, v_g.qty,
                jsonb_build_object('reason', 'quest', 'quest', v_g.quest_id, 'by', p_slot) || case when v_bag then '{}'::jsonb else jsonb_build_object('to', 'storage') end);
      update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_g.slot;
    end loop;
  exception when sqlstate 'HRQ05' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full'));
  end;
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

do $mig$
declare v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_quest_claim(integer,text)'::regprocedure);
begin
  if v_md5 is distinct from '5e165464e0a7cc038bdf00709b67ce88' then raise exception '3692: hr_quest_claim came out as %, not the body reviewed', v_md5; end if;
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
