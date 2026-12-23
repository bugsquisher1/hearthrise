-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1681-work-switch-marker.sql — THE ENVELOPE SAYS WHEN WORKSTATIONS ARE OPEN
--
-- STATUS: supabase/migration-notes/1681-work-switch-marker.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1676-bench-goods.sql, and before hr_flags work_benches is lit.
--
-- WHY. While work_benches is off no workstation takes goods (1675), so an item's details must not name workstations; while it is on they
--   must. The client heard of the switch only by opening Work.
-- WHAT. hr_trade_jobs_view (the `trade_jobs` section of every envelope) restated from 1645-work-amounts.sql with one key: while lit,
--   `benches: true`. Dark, the section is unchanged. Nothing is written, priced or granted. Signature and grants as they were.
-- EDGE: none. CLIENT: src/session/work-switch.js reads the key; without it the switch reads as off.
-- REVERSIBLE: 1645's hr_trade_jobs_view.
-- ════════════════════════════════════════════════════════════════════════

do $pre$
declare v_md5 text;
begin
  -- the body restated is 1645's, or this file's own: another file's change is never overwritten blind
  -- ...or 1693-tool-fittings.sql's (this file's plus its fittings): a retry restates this file's, and 1693's retry splices again
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_trade_jobs_view(uuid,integer)'::regprocedure;
  if v_md5 is null or v_md5 not in ('4c8e13b9013dce390dd70c410a8c066f', '87bb6788ae11d32b586400e93a0b839c', 'b0f4f0b96d277803ad1f90c541a04acb') then
    raise exception 'WORK-SWITCH: hr_trade_jobs_view is not the body this file restates (md5 %)', v_md5; end if;
end $pre$;

CREATE OR REPLACE FUNCTION public.hr_trade_jobs_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_job jsonb; v_open public.trade_jobs%rowtype; v_end timestamptz; v_full jsonb;
begin
  -- WORK-BENCHES (1502-work-benches.sql): a running job is bounded at its own pace
  -- WORK-SWITCH (1681-work-switch-marker.sql): lit, the section says so (`benches`); dark, it is byte for byte what it was
  -- K1 (1073-k1-job-slice.sql): THE SECTION `trade_jobs` (header §7): the trades' XP and the open job, in every envelope. No quote, no
  -- last result and no stock here (the read's, §4b): nothing in this body grows with the recipes (TJ-LEAN). The seed never leaves.
  if not public.hr_flag_on('trade_jobs') then return null; end if;
  select * into v_open from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null;
  if found then
    v_full := public.hr_trade_order_bound(v_open.kind, v_open.rung, v_open.level, v_open.pace, v_open.count, v_open.tail, v_open.out, 1000000000000);
    v_end := greatest(v_open.started_at, least(v_open.started_at + (coalesce((v_full->>'spent_ms')::bigint, 0) * interval '1 millisecond'),
                                               coalesce(public.hr_trade_work_stop(p_user, p_slot, v_open.started_at), v_open.ends_at)));
    v_job := jsonb_build_object('id', v_open.id, 'recipe', v_open.recipe, 'name', (select name from public.hr_trade_recipes where recipe = v_open.recipe),
      'face', (select face from public.hr_trade_recipes where recipe = v_open.recipe), 'trade', v_open.trade, 'band', v_open.band,
      'count', v_open.count, 'fee', v_open.fee, 'level', v_open.level, 'started_at', v_open.started_at, 'ends_at', v_end,
      'attempt_ms', (public.hr_trade_job_bound(v_open.kind, v_open.rung, v_open.level, false, 0, v_open.pace, 1, 1000000000000)->>'spent_ms')::bigint,
      'due', v_end <= now(),
      -- JOB-LANDING (job-landing.sql): the tries whose goods are in Storage already, and those goods
      'landed', jsonb_build_object('tries', coalesce((v_open.landed->>'attempts')::bigint, 0),
        'made', (coalesce((v_open.landed->>'plain')::bigint, 0) + coalesce((v_open.landed->>'fine')::bigint, 0)
                 + coalesce((v_open.landed->>'master')::bigint, 0)) * v_open.out))
      -- WORK-AMOUNTS (1645-work-amounts.sql): the goods this job was asked for, while lit
      || case when v_open.tail > 0 or public.hr_flag_on('work_benches') then jsonb_build_object('amount',
           v_open.count::bigint * v_open.out - case when v_open.tail > 0 then v_open.out - v_open.tail else 0 end) else '{}'::jsonb end;
  end if;
  return jsonb_build_object(
    'trades', (select coalesce(jsonb_object_agg(t.trade, jsonb_build_object('xp', coalesce(x.xp, 0), 'level', public.hr_trade_level(coalesce(x.xp, 0)))), '{}'::jsonb)
                 from (select distinct trade from public.hr_trade_kinds where ships = 'v030') t
                 left join public.company_trade_xp x on x.user_id = p_user and x.trade_id = t.trade),
    'job', v_job)
    || case when public.hr_flag_on('work_benches') then jsonb_build_object('benches', true) else '{}'::jsonb end;
end $function$;

-- ── §4 SELF-CHECK ──
-- (a) lit, the section says so; (b) dark, it says nothing and is otherwise the same; (c) no player may call it.
do $chk$
declare c_u constant uuid := gen_random_uuid(); v_lit jsonb; v_dark jsonb;
begin
  update public.hr_flags set enabled = true where key in ('trade_jobs', 'work_benches');
  v_lit := public.hr_trade_jobs_view(c_u, 0);
  update public.hr_flags set enabled = false where key = 'work_benches';
  v_dark := public.hr_trade_jobs_view(c_u, 0);
  if v_lit->'benches' is distinct from 'true'::jsonb then raise exception 'VERIFY(a): lit, the section says %', v_lit; end if;
  if v_dark ? 'benches' or v_dark is distinct from v_lit - 'benches' or not v_dark ? 'trades' then
    raise exception 'VERIFY(b): dark, the section says %', v_dark; end if;
  if has_function_privilege('anon', 'public.hr_trade_jobs_view(uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_jobs_view(uuid,integer)', 'execute') then
    raise exception 'VERIFY(c): a player may call hr_trade_jobs_view'; end if;
  raise exception 'WORK-SWITCH-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'WORK-SWITCH-PROBE-ROLLBACK' then raise; end if;
end $chk$;
