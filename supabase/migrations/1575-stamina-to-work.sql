-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1575-stamina-to-work.sql — WHEN THE STAMINA IS SPENT, THE HERO GOES TO WORK (systems audit item 7; owner, 2026-12-22:
-- "Nah fix it all").
--
-- STATUS: supabase/migration-notes/1575-stamina-to-work.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-183 (a job may take gold and goods with nobody pressing).
-- ORDER: after the file that wrote hr_hunt_resume, hr_hunt_after_start and hr_trade_job_start last. §2 and §3 splice the live bodies at anchors
--   and refuse a body that no longer has them.
--
-- THE GAP. The stamina tooltip says "When it runs out your heroes go to work in town." "Go back to the job" is every hero's standing choice, and
-- it read player_state.last_activity_*, which the old gathering and bench jobs set. Those retired (1079). A town job is a trade_jobs row and
-- never sets it, so the choice was never offered and every hero waited: 31 of 31 stamina ends on live, December 19 to 22.
-- THE RULE. A hero whose choice is the job, and whose hunt ends because its stamina or its hunting hours are spent, starts its LAST town job
-- again once it has walked home: the same recipe, as many sets as last time, or as many as the day, the time left and the goods allow.
--   ONLY those two ends. After any other end (a death, a full bag) the hero can hunt again, and a job would be in the way.
--   THE GOLD: never more than that last job's own fee, plus a tool worn out on the job once `work_benches` is lit (a pressed start buys it too).
--   A start at a dearer rate waits in town.
--   THE DOOR: hr_trade_job_start, called as the hero's own account as the yard's start is (hr_hunt_after_start): every gate, price, take and
--   journal row is the press's own, on a key made from the hunt, so it can happen once.
--   A PLAYER WHO ACTS FIRST WINS: a hero that is no longer idle, or has hunted since, is left alone. The job stops like any other.
-- WHAT THE PAGE READS: hunt_after.job says that job ({ kind: trade_job, id: recipe, left: sets }), so the hunt page offers it and says it.
-- COST: one short index read of trade_jobs an envelope (§1's index), and at a stamina end one start in the minute's sweep.
-- EDGE: none. REVERSIBLE: re-apply the images §0 names; drop the two functions and the index.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $mig$
declare v_sig text;
begin
  if to_regclass('public.trade_jobs') is null or to_regclass('public.hr_trade_recipes') is null then
    raise exception 'PRECONDITION: 1073-k1-job-slice.sql first'; end if;
  foreach v_sig in array array['public.hr_hunt_after_job(uuid,integer)', 'public.hr_hunt_after_start(uuid)', 'public.hr_hunt_after_sweep(integer)',
      'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', 'public.hr_trade_quotes_of(uuid,integer,text)', 'public.hr_trade_job_quote(uuid,integer,text,integer)',
      'public.hr_trade_job_start(integer,text,integer,bigint,uuid)', 'public.hr_flag_on(text)'] loop
    if to_regprocedure(v_sig) is null then raise exception 'PRECONDITION: % is missing', v_sig; end if;
  end loop;
end $mig$;

-- ── §1 THE LAST TOWN JOB, and the start of it ──
create index if not exists trade_jobs_last on public.trade_jobs (user_id, slot, started_at desc);

-- The town job hero p_slot worked last, { kind: trade_job, id: recipe, left: sets, fee }, or null: none yet, town jobs switched off, or a recipe
-- that left the catalogue.
create or replace function public.hr_hunt_after_trade(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_j record;
begin
  -- STAMINA-TO-WORK (1575-stamina-to-work.sql)
  if not public.hr_flag_on('trade_jobs') then return null; end if;
  select t.recipe, t.count, t.fee into v_j from public.trade_jobs t where t.user_id = p_user and t.slot = p_slot order by t.started_at desc limit 1;
  if not found or not exists (select 1 from public.hr_trade_recipes r where r.recipe = v_j.recipe) then return null; end if;
  return jsonb_build_object('kind', 'trade_job', 'id', v_j.recipe, 'left', v_j.count, 'fee', v_j.fee);
end $fn$;

-- THE START, one hunt at a time, for a hunt whose after_done is { state: pending, kind: trade_job }. Called by hr_hunt_after_start, which holds the
-- hunt's row. Answers what it wrote on the hunt, or { state: pending } while the hero walks home or a press must wait.
create or replace function public.hr_hunt_after_trade_start(p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_s public.hunt_sessions%rowtype; v_j jsonb; v_q jsonb; v_r jsonb; v_done jsonb; v_why text; v_n int; v_gold bigint;
  v_sub text; v_claims text;
  v_key constant uuid := md5('hunt_after_trade:' || p_session::text)::uuid;
begin
  -- STAMINA-TO-WORK (1575-stamina-to-work.sql)
  select * into v_s from public.hunt_sessions where id = p_session for update;
  if not found or v_s.after_done->>'state' is distinct from 'pending' or v_s.after_done->>'kind' is distinct from 'trade_job' then return null; end if;
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_s.user_id and h.slot = v_s.slot and h.entered_at > v_s.entered_at)
     or coalesce((select ps.active_kind from public.player_state ps where ps.user_id = v_s.user_id and ps.slot = v_s.slot), 'gone') <> 'idle'
     or exists (select 1 from public.trade_jobs t where t.user_id = v_s.user_id and t.slot = v_s.slot and t.started_at > v_s.ended_at) then
    v_why := 'moved_on';
  elsif (v_s.after_done->>'at')::timestamptz > now() then
    return jsonb_build_object('state', 'pending', 'why', 'walking');
  else
    v_j := public.hr_hunt_after_trade(v_s.user_id, v_s.slot);
    if v_j is null then v_why := 'none';
    else
      -- as many sets as last time, or the most the day, the time left, the goods and the purse allow (the jobs list's own row)
      v_q := public.hr_trade_quotes_of(v_s.user_id, v_s.slot, v_j->>'id')->0->'quote';
      if v_q is null then v_why := 'gone';
      elsif coalesce(v_q->>'ok', 'false') <> 'true' then v_why := coalesce(v_q->>'error', 'refused');
      else
        v_n := least((v_j->>'left')::int, (v_q->>'count')::int);
        v_q := public.hr_trade_job_quote(v_s.user_id, v_s.slot, v_j->>'id', v_n);
        v_gold := coalesce((v_q #>> '{work,gold}')::bigint, (v_q->>'fee')::bigint);
        if coalesce(v_q->>'ok', 'false') <> 'true' then v_why := coalesce(v_q->>'error', 'refused');
        elsif v_gold - coalesce((v_q #>> '{work,tool_gold}')::bigint, 0) > (v_j->>'fee')::bigint then v_why := 'dearer';   -- a tool worn out on the job is bought as a pressed start buys it
        else
          -- hr_trade_job_start is the ONE door: called as the hunt's own hero (its JWT subject for this call, then put back).
          v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
          perform set_config('request.jwt.claim.sub', v_s.user_id::text, true),
                  set_config('request.jwt.claims', jsonb_build_object('sub', v_s.user_id, 'role', 'authenticated')::text, true);
          v_r := public.hr_trade_job_start(v_s.slot, v_j->>'id', v_n, v_gold, v_key);
          perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
          if coalesce(v_r->>'ok', 'false') = 'true' then
            v_done := jsonb_build_object('state', 'started', 'kind', 'trade_job', 'id', v_j->>'id', 'left', v_n, 'fee', v_gold, 'at', now());
          elsif v_r->>'error' in ('rate_limited', 'quote_changed', 'intent_in_flight') and v_s.ended_at > now() - interval '10 minutes' then
            return jsonb_build_object('state', 'pending', 'why', v_r->>'error');   -- the next sweep tries again
          else v_why := coalesce(v_r->>'error', 'refused');
          end if;
        end if;
      end if;
    end if;
  end if;
  if v_done is null then
    v_done := jsonb_build_object('state', 'waited', 'why', v_why, 'kind', 'trade_job', 'id', coalesce(v_j->>'id', v_s.after_done->>'id'), 'at', now()); end if;
  update public.hunt_sessions set after_done = v_done where id = p_session;
  -- the plan's outcome, journalled as the yard's is (no gold: the start wrote its own rows)
  insert into public.player_ledger (user_id, slot, kind, intent, meta)
    values (v_s.user_id, v_s.slot, 'hunt', 'after_hunt', v_done || jsonb_build_object('hunt_session', p_session, 'plan', v_s.after_choice));
  return v_done;
end $fn$;

-- ── §2 THE HUNT PAGE'S JOB: with no old job to go back to, the last town job ──
-- ── §3 THE END AND THE SWEEP: the settle marks the hunt pending, the minute's sweep starts the job ──
-- Splices at anchors, each present exactly once; a body that already carries this file's mark is left as it is (a second apply).
do $mig$
declare r record; v_def text;
begin
  for r in select * from (values
    (1, 'public.hr_hunt_after_job(uuid,integer)',
     'if v_k is null or not exists (select 1 from public.hr_activities a where a.kind = v_k and a.activity_id = v_i) then return null; end if;',
     '-- STAMINA-TO-WORK (1575-stamina-to-work.sql): the last town job, where there is no old one to go back to
  if v_k is null or not exists (select 1 from public.hr_activities a where a.kind = v_k and a.activity_id = v_i) then return public.hr_hunt_after_trade(p_user, p_slot) - ''fee''; end if;'),
    (2, 'public.hr_hunt_after_job(uuid,integer)',
     'if v_counted and v_left is null then return null; end if;',
     'if v_counted and v_left is null then return public.hr_hunt_after_trade(p_user, p_slot) - ''fee''; end if;'),
    (3, 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)',
     'v_def text; v_choice text; v_skill text; v_c public.hr_hunt_after_choices%rowtype; v_done jsonb;',
     'v_def text; v_choice text; v_skill text; v_c public.hr_hunt_after_choices%rowtype; v_done jsonb;
  v_tj jsonb;   -- STAMINA-TO-WORK (1575-stamina-to-work.sql): the last town job, when the stamina or the hours ended this hunt'),
    (4, 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)',
     'v_ok := v_why is null;',
     'if v_why is not null and v_c.runs = ''job'' and p_end in (''stamina'', ''hours'') and v_home is not null then
    -- STAMINA-TO-WORK: the job starts by its ONE door in its own transaction (hr_hunt_after_trade_start), never here
    v_tj := public.hr_hunt_after_trade(p_user, p_slot);
    if v_tj is not null then v_why := ''pending''; end if;
  end if;
  v_ok := v_why is null;'),
    (5, 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)',
     'when v_c.runs = ''training'' then jsonb_build_object(''state'', ''pending'', ''skill'', v_skill, ''place'', v_c.place, ''at'', v_home)',
     'when v_c.runs = ''training'' then jsonb_build_object(''state'', ''pending'', ''skill'', v_skill, ''place'', v_c.place, ''at'', v_home)
    when v_tj is not null then jsonb_build_object(''state'', ''pending'', ''kind'', ''trade_job'', ''id'', v_tj->>''id'', ''left'', v_tj->''left'', ''at'', v_home)'),
    (6, 'public.hr_hunt_after_start(uuid)',
     'if not found or v_s.after_done->>''state'' is distinct from ''pending'' then return null; end if;',
     'if not found or v_s.after_done->>''state'' is distinct from ''pending'' then return null; end if;
  -- STAMINA-TO-WORK (1575-stamina-to-work.sql): a hunt waiting to start its hero''s last town job
  if v_s.after_done->>''kind'' = ''trade_job'' then return public.hr_hunt_after_trade_start(p_session); end if;')) t(n, fn, was, now_) order by n loop
    v_def := replace(pg_get_functiondef(r.fn::regprocedure), chr(13), '');
    continue when strpos(v_def, r.now_) > 0;
    if (length(v_def) - length(replace(v_def, r.was, ''))) / length(r.was) <> 1 then
      raise exception 'ANCHOR %: % no longer holds this text once; another file moved it, re-derive: %', r.n, r.fn, left(r.was, 80); end if;
    execute replace(v_def, r.was, r.now_);
  end loop;
end $mig$;

-- ── §4 GRANTS: nothing here is client-callable ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_hunt_after_trade(uuid,integer)', 'public.hr_hunt_after_trade_start(uuid)', 'public.hr_hunt_after_job(uuid,integer)',
                               'public.hr_hunt_after_start(uuid)', 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §5 SELF-CHECK, rolled back whole: a hero that worked, hunted and ran dry goes back to work once; one that moved on, waits ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-00000015750a';
  c_hunt constant text := 'mill_cellar';
  v jsonb; v_s text; v_role text; v_rec text; v_n int; v_fee bigint; v_sid uuid; v_done jsonb; v_g0 bigint; v_g1 bigint; v_raised boolean := false;
  v_from timestamptz := now() - interval '3 hours';
begin
  foreach v_s in array array['public.hr_hunt_after_trade(uuid,integer)', 'public.hr_hunt_after_trade_start(uuid)', 'public.hr_hunt_after_job(uuid,integer)',
                             'public.hr_hunt_after_start(uuid)', 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_s, 'execute') then
        raise exception 'stamina-to-work §5(a): % can execute %', v_role, v_s; end if;
    end loop;
  end loop;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'stamina-to-work §5 probe') on conflict (user_id) do nothing;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    perform set_config('request.jwt.claim.sub', c_u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'stamina-to-work §5-harness: no hero: %', v; end if;
    if public.hr_hunt_after_job(c_u, 0) is not null then raise exception 'stamina-to-work §5(b): a hero that never worked has a job: %', public.hr_hunt_after_job(c_u, 0); end if;
    -- a gathering job this hero can start, worked and stopped
    select e->>'id', least(3, (e->'quote'->>'count')::int) into v_rec, v_n
      from jsonb_array_elements(public.hr_trade_quotes_of(c_u, 0, null)) e where e->'quote'->>'ok' = 'true' and e->'inputs' = '{}'::jsonb order by e->>'id' limit 1;
    if v_rec is null then raise exception 'stamina-to-work §5-harness: a new hero can start no gathering job'; end if;
    v := public.hr_trade_job_quote(c_u, 0, v_rec, v_n);
    v_fee := coalesce((v #>> '{work,gold}')::bigint, (v->>'fee')::bigint);
    v := public.hr_trade_job_start(0, v_rec, v_n, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'stamina-to-work §5-harness: the first job refused: %', v; end if;
    update public.trade_jobs set started_at = v_from - interval '1 hour', ends_at = v_from - interval '30 minutes', settled_at = v_from - interval '30 minutes', end_reason = 'done', result = '{}'::jsonb
     where user_id = c_u;
    if public.hr_hunt_after_job(c_u, 0) is distinct from jsonb_build_object('kind', 'trade_job', 'id', v_rec, 'left', v_n) then
      raise exception 'stamina-to-work §5(b): the page''s job is %, the last was % x %', public.hr_hunt_after_job(c_u, 0), v_rec, v_n; end if;
    -- (c) the stamina ends a hunt: pending, then one start by the door, once, for no more than last time
    v := public.hr_hunt_enter(0, c_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'stamina-to-work §5-harness: entering refused: %', v; end if;
    select h.id into v_sid from public.hunt_sessions h where h.user_id = c_u and h.ended_at is null;
    update public.hunt_sessions set entered_at = v_from, hunt_from = v_from where id = v_sid;
    perform public.hr_hunt_close(v_sid, 'stamina', v_from + interval '1 hour', true);
    perform public.hr_hunt_resume(c_u, 0, v_sid, 'stamina', 0);
    select after_done into v_done from public.hunt_sessions where id = v_sid;
    if v_done->>'state' is distinct from 'pending' or v_done->>'id' is distinct from v_rec then raise exception 'stamina-to-work §5(c): the end left %', v_done; end if;
    v_g0 := public.hr_purse_of(c_u);
    v_done := public.hr_hunt_after_start(v_sid);
    v_g1 := public.hr_purse_of(c_u);
    if v_done->>'state' is distinct from 'started' or not exists (select 1 from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null and recipe = v_rec and count <= v_n)
       or v_g0 - v_g1 > v_fee then
      raise exception 'stamina-to-work §5(c): the sweep did %, gold % to %', v_done, v_g0, v_g1; end if;
    if public.hr_hunt_after_start(v_sid) is not null then raise exception 'stamina-to-work §5(c): a second sweep started it again'; end if;
    if current_setting('request.jwt.claim.sub', true) is distinct from c_u::text then raise exception 'stamina-to-work §5(c): the caller''s identity was not put back'; end if;
    -- (d) any other end waits in town; a hero that moved on is left alone; a dearer start waits
    delete from public.trade_jobs where user_id = c_u and settled_at is null;
    update public.hunt_sessions set end_reason = 'bag_full', after_done = null where id = v_sid;
    perform public.hr_hunt_resume(c_u, 0, v_sid, 'bag_full', 0);
    if (select after_done->>'state' from public.hunt_sessions where id = v_sid) is distinct from 'waited' then raise exception 'stamina-to-work §5(d): a full bag sent the hero to work'; end if;
    update public.hunt_sessions set end_reason = 'stamina', after_done = null where id = v_sid;
    perform public.hr_hunt_resume(c_u, 0, v_sid, 'stamina', 0);
    update public.player_state set active_kind = 'gather', active_id = 'x' where user_id = c_u and slot = 0;
    if public.hr_hunt_after_start(v_sid)->>'why' is distinct from 'moved_on' then raise exception 'stamina-to-work §5(d): a busy hero was sent to work'; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u and slot = 0;
    raise exception 'HR_PROBE_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_PROBE_ROLLBACK' then raise; end if;
    v_raised := true;
  end;
  if not v_raised then raise exception 'stamina-to-work §5: the probe did not roll back'; end if;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
end $chk$;
