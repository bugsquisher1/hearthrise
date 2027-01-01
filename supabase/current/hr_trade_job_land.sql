-- supabase/current/hr_trade_job_land.sql: hr_trade_job_land AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_job_land

CREATE OR REPLACE FUNCTION public.hr_trade_job_land(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'trade_job_land';
  v_uid uuid := auth.uid(); j public.trade_jobs%rowtype; v_stop timestamptz; v_full jsonb; v_end timestamptz; v_ms bigint; v_roll jsonb; v_b jsonb;
  v_had jsonb; v_d jsonb := '{}'::jsonb; v_sum jsonb := '{}'::jsonb; v_k text; v_was bigint; v_now bigint; v_made bigint; v_n bigint;
  v_retd jsonb := '{}'::jsonb; l record; v_kind text; v_intent text; v_landed jsonb;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): a short last batch is the settle's to land, never this one's; every batch before it is whole
  -- WORK-BENCHES (1502-work-benches.sql): a running job is bounded at its own pace
  -- JOB-LANDING (job-landing.sql): THE TRIES A RUNNING JOB HAS FINISHED GO TO STORAGE NOW, the job left running. The contract is this
  -- file's header. No key: a second call finds nothing new. The caller names a hero and nothing else.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trade_jobs') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into j from public.trade_jobs where user_id = v_uid and slot = p_slot and settled_at is null for update;
  if not found then
    -- the sweep collected it first: nothing to land, and the envelope says so
    return jsonb_build_object('ok', true, 'landed', null, 'envelope', public.hr_state_of(v_uid, p_slot)); end if;
  v_had := j.landed;
  v_stop := public.hr_trade_work_stop(v_uid, p_slot, j.started_at);
  v_full := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, 1000000000000);
  if v_full is null or v_stop is null then raise exception using errcode = 'HRJ02', message = 'trade job: the catalogue refuses job ' || j.id; end if;
  -- the job's own clock, as the settle reads it: never past its end (its count, or the day's work)
  v_end := greatest(j.started_at, least(now(), j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond'), v_stop));
  v_ms := floor(extract(epoch from (v_end - j.started_at)) * 1000)::bigint;
  v_b := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, j.yield_pm, j.pace, j.count - case when j.tail > 0 then 1 else 0 end, v_ms);
  if (v_b->>'attempts')::bigint <= coalesce((v_had->>'attempts')::bigint, 0) then
    return jsonb_build_object('ok', true, 'landed', null, 'envelope', public.hr_state_of(v_uid, p_slot)); end if;
  -- THE SAME DICE: the settle's roll at this instant is the first part of the settle's roll at the end (one seed, one sequence)
  v_roll := public.hr_trade_roll(j.kind, j.rung, j.level, false, j.yield_pm, j.pace, j.count - case when j.tail > 0 then 1 else 0 end, v_ms, j.seed);
  if v_roll is null or (v_roll->>'attempts')::bigint <> (v_b->>'attempts')::bigint or (v_roll->>'xp')::bigint <> (v_b->>'xp')::bigint
     or (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint > (v_b->>'units_max')::bigint
     or (v_roll->>'returned')::bigint > (v_b->>'returned_max')::bigint then
    raise exception using errcode = 'HRJ03', message = 'trade job: the roll ' || coalesce(v_roll::text, 'null') || ' passes the bound ' || coalesce(v_b::text, 'null'); end if;
  -- TOOL-FITTINGS (1693-tool-fittings.sql): at the success and the XP the job started with
  v_roll := v_roll || jsonb_build_object('xp', (v_roll->>'xp')::bigint * j.xp_pm / 1000);
  -- WHAT IS NEW SINCE THE LAST LANDING, never under nothing; the row keeps the running totals
  foreach v_k in array array['attempts', 'plain', 'fine', 'master', 'returned', 'xp'] loop
    v_was := coalesce((v_had->>v_k)::bigint, 0);
    v_now := greatest(v_was, (v_roll->>v_k)::bigint);
    v_d := v_d || jsonb_build_object(v_k, v_now - v_was);
    v_sum := v_sum || jsonb_build_object(v_k, v_now);
  end loop;
  v_sum := v_sum || jsonb_build_object('ms', greatest(v_ms, coalesce((v_had->>'ms')::bigint, 0)));
  v_made := (v_d->>'plain')::bigint + (v_d->>'fine')::bigint + (v_d->>'master')::bigint;
  /* THE ACCOUNT DEPOT, after the hero (the house's order), before any Storage row */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_n := (v_d->>'plain')::bigint * j.out;
  if v_n > 0 then
    insert into public.account_bank as b (user_id, item_id, qty) values (v_uid, j.face, v_n)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  for l in select * from (values (1, 'fine'), (2, 'master')) x(quality, name) loop
    v_n := (v_d->>l.name)::bigint * j.out;
    if v_n > 0 then
      insert into public.company_stock as s (user_id, item_id, quality, qty) values (v_uid, j.face, l.quality, v_n)
        on conflict (user_id, item_id, quality) do update set qty = s.qty + excluded.qty, updated_at = now();
    end if;
  end loop;
  -- the sets a yield over 1000 handed back
  if (v_d->>'returned')::bigint > 0 then
    for l in select key as item, value::bigint as per from jsonb_each_text(j.inputs) order by key loop
      v_n := l.per * (v_d->>'returned')::bigint;
      v_retd := v_retd || jsonb_build_object(l.item, v_n);
      insert into public.account_bank as b (user_id, item_id, qty) values (v_uid, l.item, v_n)
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    end loop;
  end if;
  if (v_d->>'xp')::bigint > 0 then
    insert into public.company_trade_xp as x (user_id, trade_id, xp) values (v_uid, j.trade, (v_d->>'xp')::bigint)
      on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp, updated_at = now();
  end if;
  update public.trade_jobs set landed = v_sum where id = j.id;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  -- the journal: the settle's own rows, for this part of the job
  v_kind := case when (select stage from public.hr_trade_kinds where kind = j.kind) = 'gather' then 'gather' else 'craft' end;
  v_intent := 'trade_job:' || j.recipe;
  if v_made > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
    values (v_uid, p_slot, v_kind, v_intent, j.face, v_made * j.out, 0, v_made * j.out,
            jsonb_build_object('reason', 'trade_out', 'recipe', j.recipe, 'job', j.id, 'band', j.band, 'plain', (v_d->>'plain')::bigint * j.out,
                               'fine', (v_d->>'fine')::bigint * j.out, 'master', (v_d->>'master')::bigint * j.out, 'sets', v_made, 'out', j.out, 'landing', true));
  end if;
  if v_retd <> '{}'::jsonb then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (v_uid, p_slot, v_kind, v_intent, (select sum(value::bigint) from jsonb_each_text(v_retd)), 0,
            jsonb_build_object('reason', 'trade_return', 'recipe', j.recipe, 'job', j.id, 'sets', (v_d->>'returned')::bigint, 'items', v_retd, 'landing', true));
  end if;
  if (v_d->>'xp')::bigint > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
    values (v_uid, p_slot, v_kind, v_intent, 0,
            jsonb_build_object('reason', 'trade_xp', 'recipe', j.recipe, 'job', j.id, 'trade', j.trade, 'xp', (v_d->>'xp')::bigint, 'level', j.level,
                               'worked_ms', (v_sum->>'ms')::bigint - coalesce((v_had->>'ms')::bigint, 0), 'landing', true));
  end if;
  v_landed := jsonb_build_object('job', j.id, 'face', j.face, 'tries', (v_d->>'attempts')::bigint, 'made', v_made * j.out, 'xp', (v_d->>'xp')::bigint);
  return jsonb_build_object('ok', true, 'landed', v_landed, 'envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
