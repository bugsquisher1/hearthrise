-- supabase/current/hr_trade_job_begin.sql: hr_trade_job_begin AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_job_begin

CREATE OR REPLACE FUNCTION public.hr_trade_job_begin(p_slot integer, p_recipe text, p_count integer, p_amount bigint, p_fee bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'trade_job';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ver bigint; v_h public.hunt_sessions%rowtype; v_st public.player_state%rowtype;
  v_q jsonb; v_need jsonb := '{}'::jsonb; l record; v_take jsonb; v_a jsonb; v_job uuid := gen_random_uuid(); v_seed bigint; v_kind text;
  v_fee bigint; v_n bigint;
  -- WORK-BENCHES (1502-work-benches.sql): the tools this start replaces, and all the gold it takes (the fee while dark)
  v_tools bigint; v_gold bigint;
  -- WORK-TOOLS (1523-work-tools.sql): how many of them are made ones from Storage, which item, and the tool in use after
  v_made bigint; v_tool text; v_due record;
  -- TOOL-FITTINGS (1693-tool-fittings.sql): the fitting it starts with, its row, and how many fresh ones leave Storage
  v_fit jsonb; v_f public.hr_work_fits%rowtype; v_fresh bigint;
  -- WORK-AMOUNTS (1645-work-amounts.sql): the batches it runs, the last one short when an amount asked for less
  v_count int := p_count; v_tail int := 0;
  v_room bigint;   -- TERMS-AT-START (1129-terms-at-start.sql): the Storage spaces the settle could open
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): THE ONE START, for a count of batches (hr_trade_job_start, p_amount null) and for an amount of
  -- goods (hr_trade_order_start, p_count null). Never a client's: both verbs are its only callers.
  -- K1 (1073-k1-job-slice.sql): START A KIT-TRADE JOB. The contract and the refusals are this file's header, §4.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trade_jobs') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_recipe is null or p_recipe !~ '^[a-z][a-z0-9_]{1,63}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_recipe', 'why', 'not_a_recipe')); end if;
  if p_amount is not null then
    if p_amount < 1 or p_amount > 100000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_amount')); end if;
  elsif p_count is null or p_count < 1 or p_count > 100000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_count')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'trade_job:' || p_recipe || ':' || case when p_amount is null then p_count::text else 'a' || p_amount end || ':' || p_fee;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return jsonb_build_object('ok', true, 'replayed', true, 'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.user_id = v_uid and t.idem = p_idem)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_h := public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on the lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return jsonb_build_object('ok', true, 'replayed', true, 'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.user_id = v_uid and t.idem = p_idem)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_ver := v_st.version;
  -- bad_recipe (the catalogue's) before busy, then the rest in the quote's order
  v_q := case when p_amount is null then public.hr_trade_job_quote(v_uid, p_slot, p_recipe, p_count)
              else public.hr_trade_order_decide(v_uid, p_slot, p_recipe, p_amount) end;
  if v_q->>'error' = 'bad_recipe' then return public.hr_note_rejection(c_verb, p_slot, v_q); end if;
  if v_st.active_kind <> 'idle' or v_h.id is not null
     or exists (select 1 from public.trade_jobs t where t.user_id = v_uid and t.slot = p_slot and t.settled_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'busy',
             'doing', case when v_h.id is not null then 'hunt' when v_st.active_kind <> 'idle' then v_st.active_kind else 'trade_job' end)); end if;
  -- THE PRICE IS THE SERVER'S, HERE, under the hero's lock: the quote the player saw is compared and never used. What it would not take is
  -- refused before anything moves, and the refusal carries the row's fresh quote (header §4b, THE STALE QUOTE).
  if coalesce(v_q->>'ok', 'false') <> 'true' then
    return public.hr_note_rejection(c_verb, p_slot, v_q) || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null); end if;
  v_fee := (v_q->>'fee')::bigint;
  if p_amount is not null then v_count := (v_q->>'count')::int; v_tail := (v_q->>'tail')::int; end if;
  v_tools := coalesce((v_q #>> '{work,tools}')::bigint, 0);
  v_gold := coalesce((v_q #>> '{work,gold}')::bigint, v_fee);
  v_made := coalesce((v_q #>> '{work,made}')::bigint, 0);
  if v_gold <> p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_gold, 'count', v_count))
      || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null); end if;
  for l in select key as item, value::bigint as per from jsonb_each_text(v_q->'inputs') loop
    v_need := v_need || jsonb_build_object(l.item, l.per * v_count);
  end loop;
  -- an amount takes what its goods need and no more: a short last batch its own share of a batch's inputs
  if p_amount is not null then v_need := v_q->'needs'; end if;
  /* TERMS-AT-START (1129-terms-at-start.sql; Security B-2): THE ROOM THE SETTLE WILL NEED, decided here, before anything is taken. The
     settle credits the face's Plain goods and every returned or unattempted set's inputs to the account's Storage; a kind Storage does not
     hold, and no listing keeps room for, takes a space there. Under the account DEPOT key (the house's order: the hero, the depot, the
     purse), so no deposit races the count. */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- the tools due, read again under the depot key: another hero's start may have replaced them, or its job's end worn one out
  if v_q ? 'work' and (select row(t.w->'tools', t.w->'made', t.w->'tool_gold', t.w #> '{fit,id}', t.w #> '{fit,left_ms}', t.w #> '{fit,stock}') from (select public.hr_work_town_of(v_uid)->(v_q->>'trade') as w) t)
       is distinct from row(v_q #> '{work,tools}', v_q #> '{work,made}', v_q #> '{work,tool_gold}', v_q #> '{work,fit,id}', v_q #> '{work,fit,left_ms}', v_q #> '{work,fit,stock}') then
    v_q := public.hr_trade_job_quote(v_uid, p_slot, p_recipe, 1);   -- the tools' price moves with no count
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_q #> '{work,gold}', 'count', v_count))
      || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null); end if;
  select count(*) into v_room
    from (select v_q->>'face' as item union select ik from jsonb_object_keys(coalesce(v_q->'inputs', '{}'::jsonb)) ik) w
   where not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = w.item)
     and not exists (select 1 from public.market_listings ml where ml.user_id = v_uid and ml.item_id = w.item);
  if v_room > 0 and public.hr_storage_room_used(v_uid) + v_room > public.hr_storage_room_cap(v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full', 'need', v_room,
             'used', public.hr_storage_room_used(v_uid), 'cap', public.hr_storage_room_cap(v_uid))); end if;
  v_kind := case when v_q->>'stage' = 'gather' then 'gather' else 'craft' end;
  /* THE CHARGE, all or nothing: the inputs (the bag, then the account's Storage), then the purse. A refusal after the take raises, and
     the block's rollback puts the inputs back. The SEED: 32 bits of a CSPRNG uuid, drawn here, stored, never projected. */
  v_seed := ('x' || substr(md5(gen_random_uuid()::text), 1, 8))::bit(32)::bigint;
  begin
    v_take := public.hr_materials_take(v_uid, p_slot, v_need, true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRJ11', message = 'trade job: inputs short'; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_gold,
             'journal', jsonb_build_object('kind', v_kind, 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', case when v_tools > v_made then 'work_tool' else 'trade_fee' end, 'recipe', p_recipe, 'job', v_job, 'band', (v_q->>'band')::int,
                                                                      'count', v_count, 'fee', v_fee, 'level', (v_q->>'level')::int)
                                                   || case when p_amount is null then '{}'::jsonb else jsonb_build_object('amount', p_amount) end
                                                   || case when v_tools > 0 then jsonb_build_object('trade', v_q->>'trade', 'tools', v_tools - v_made, 'made', v_made, 'tool_gold', v_gold - v_fee) else '{}'::jsonb end)));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRJ12', message = 'trade job: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRJ13', message = 'trade job: replayed'; end if;
    -- the tools it paid for are new; work past a tool's life is on the next one
    if v_tools > 0 then
      select i.item_id, d.* into v_due from public.account_work_tools w join public.hr_trade_tools i on i.trade = w.trade cross join public.hr_work_tool s
       cross join lateral public.hr_work_tools_due(w.worn_ms, coalesce(w.life_ms, s.life_ms), s.life_ms, i.life_ms, v_made) d
       where w.user_id = v_uid and w.trade = v_q->>'trade';
      if v_due.made is distinct from v_made or v_due.made + v_due.bought is distinct from v_tools then raise exception using errcode = 'HRJ14', message = 'trade job: the tools due moved'; end if;
      if v_made > 0 then
        v_tool := v_due.item_id;
        /* a stack that reaches 0 is deleted (account_bank's own CHECK); one already moved out of Storage takes nothing, and the charge rolls back */
        delete from public.account_bank where user_id = v_uid and item_id = v_tool and qty = v_made;
        if not found then
          update public.account_bank set qty = qty - v_made, updated_at = now() where user_id = v_uid and item_id = v_tool and qty > v_made;
          if not found then raise exception using errcode = 'HRJ14', message = 'trade job: the made tools left Storage'; end if;
        end if;
        insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, meta)
        values (v_uid, p_slot, v_kind, 'trade_job:' || p_recipe, v_tool, -v_made, 0,
                jsonb_build_object('reason', 'work_tool_made', 'recipe', p_recipe, 'job', v_job, 'trade', v_q->>'trade', 'from', 'storage'));
      end if;
      update public.account_work_tools set worn_ms = v_due.worn_ms, life_ms = v_due.life_ms, replaced = replaced + v_tools, updated_at = now()
       where user_id = v_uid and trade = v_q->>'trade'; end if;
    if (v_q #>> '{work,fit,on}')::boolean then
      v_fit := v_q #> '{work,fit}';
      v_fresh := (v_fit->>'take')::bigint;
      select * into strict v_f from public.hr_work_fits f where f.fit = v_fit->>'id';
      if v_fresh > 0 then
        delete from public.account_bank where user_id = v_uid and item_id = v_f.item_id and qty = v_fresh;
        if not found then
          update public.account_bank set qty = qty - v_fresh, updated_at = now() where user_id = v_uid and item_id = v_f.item_id and qty > v_fresh;
          if not found then raise exception using errcode = 'HRJ14', message = 'trade job: the fittings left Storage'; end if;
        end if;
        insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, meta)
        values (v_uid, p_slot, v_kind, 'trade_job:' || p_recipe, v_f.item_id, -v_fresh, 0,
                jsonb_build_object('reason', 'work_fit', 'recipe', p_recipe, 'job', v_job, 'trade', v_q->>'trade', 'fit', v_f.fit, 'from', 'storage'));
      end if;
      insert into public.account_work_fits as a (user_id, fit, left_ms) values (v_uid, v_f.fit, v_fresh * v_f.life_ms - (v_q->>'spent_ms')::bigint)
        on conflict (user_id, fit) do update set left_ms = a.left_ms + excluded.left_ms, updated_at = now(); end if;
  exception
    when sqlstate 'HRJ11' then
      return public.hr_note_rejection(c_verb, p_slot, (v_take - 'error' - 'ok') || jsonb_build_object('ok', false, 'error', 'short_inputs'))
        || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null);
    when sqlstate 'HRJ12' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null)
                else '{}'::jsonb end;
    when sqlstate 'HRJ14' then
      v_q := public.hr_trade_job_quote(v_uid, p_slot, p_recipe, 1);
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_q #> '{work,gold}', 'count', v_count))
        || public.hr_trade_fresh_quote(v_uid, p_slot, p_recipe, p_amount is not null);
    when sqlstate 'HRJ13' then
      return jsonb_build_object('ok', true, 'replayed', true, 'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.user_id = v_uid and t.idem = p_idem));
  end;
  insert into public.trade_jobs (id, user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, pace, tail, fit, yield_pm, xp_pm, fit_ms, started_at, ends_at)
  values (v_job, v_uid, p_slot, p_idem, p_recipe, v_q->>'kind', v_q->>'trade', v_q->>'face', (v_q->>'band')::int, (v_q->>'rung')::int, (v_q->>'level')::int,
          v_count, v_fee, v_q->'inputs', coalesce(v_take->'from', '{}'::jsonb), v_seed, coalesce((v_q->>'pace')::int, 1000), v_tail,
          v_f.fit, case when v_f.fit is null then 0 else (v_q->>'fit_yield')::int end, coalesce(v_f.xp_pm, 1000), case when v_f.fit is null then 0 else (v_q->>'spent_ms')::bigint end, now(), (v_q->>'ends_at')::timestamptz);
  if v_need <> '{}'::jsonb then
    select sum(value::bigint) into v_n from jsonb_each_text(v_need);
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (v_uid, p_slot, v_kind, 'trade_job:' || p_recipe, -v_n, 0,
            jsonb_build_object('reason', 'trade_in', 'recipe', p_recipe, 'job', v_job, 'count', v_count, 'items', v_need, 'took', v_take->'from'));
  end if;
  return case when v_q ? 'work' then jsonb_build_object('work', v_q->'work') else '{}'::jsonb end || jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_gold,
    'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.id = v_job), 'envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
