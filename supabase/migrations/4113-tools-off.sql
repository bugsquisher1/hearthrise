-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/4113-tools-off.sql — TOWN JOBS NEED NO TOOL, FOR NOW: a switch, hr_flags 'work_tools', OFF
--
-- STATUS: supabase/migration-notes/4113-tools-off.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 4112, in the same sitting, before the page. EDGE: none of its bodies.
-- splices: public.hr_work_town_of(uuid)
-- splices: public.hr_work_view(uuid)
-- splices: public.hr_trade_open_of(uuid,integer,text)
-- splices: public.hr_trade_quotes_of(uuid,integer,text)
-- restates: public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean), whole
-- splices: public.hr_work_fit_set(integer,text,text)
-- splices: public.hr_market_wanted_open_good()
--
-- WHY (the owner, 2027-01-01: tools go for now, "unless people are making better tools"). Nobody was. Live, Dec 25 to Jan 1: 818 jobs by 18
--   accounts, no crafted tool used, no fitting ever put on, and 71 worn tools replaced by 11 accounts for 423,963 gp. A basic tool gave no speed
--   and no goods, only that bill.
-- WHAT, while the switch is off. Lit, every body reads as it did before this file (the switch is one word in each):
--   1. No start replaces a tool or takes its gold, no settle wears one, and no fitting is on a start (hr_work_town_of, hr_trade_job_close).
--   2. The jobs that make tools, Tool Hafts and fittings are in no list and start for nobody (hr_trade_open_of, hr_trade_quotes_of), a workstation's
--      tier does not count them (hr_work_view), no fitting is chosen (hr_work_fit_set: not_open), no Wanted order opens for one.
--   3. The jobs' read says no tool and no fittings (hr_work_view `tool` null, `fits` empty), so an open page draws none.
--   4. The quest `skill` pays 10 Tempering Salts, not a Marking Brush. Whoever was paid the brush keeps it and is not paid again.
--   5. A standing rule for town-work blocks set between 4110 and 4112 goes: the player has no way to clear one once the block is off sale.
-- NOT TOUCHED: every tool, Haft and brush a player owns stays and can still be sold; the wear on each tool stays as it stands; workstations, their
--   tiers, pace and recipes; a job open now, a tool or Haft job included, settles with its goods.
-- EXPLOIT SURFACE: no verb, argument, grant or table. Gold out of the game drops by about 60,000 gp a day over the live companies. No goods, XP or pace
--   move: a start that had a fitting on would lose it, and none ever had.
-- LOCKS: the switch row and one quest row. TWICE: the same bytes (the splices skip a body that carries the mark, the rows are written as they stand).
-- REVERSIBLE: first `select public.hr_trade_jobs_sweep(5000)`, and best every open job landed (a job open when the switch comes back wears its tool for its
--   whole length, the hours worked without one too: about 4 tools on 48 h), then update public.hr_flags set enabled = true where key = 'work_tools'. The brush is the quest's own row.
-- ════════════════════════════════════════════════════════════════════════

insert into public.hr_flags (key, enabled, note) values
  ('work_tools', false, '4113-tools-off.sql: trade tools that wear, their jobs and their fittings. Off: no town job needs, shows or breaks a tool.')
on conflict (key) do nothing;

do $mig$
declare r record; v_def text; v_sig text;
begin
  foreach v_sig in array array['public.hr_work_town_of(uuid)', 'public.hr_work_view(uuid)', 'public.hr_trade_open_of(uuid,integer,text)', 'public.hr_trade_quotes_of(uuid,integer,text)',
    'public.hr_work_fit_set(integer,text,text)', 'public.hr_market_wanted_open_good()'] loop
    if to_regprocedure(v_sig) is null then raise exception 'PRECONDITION: % is missing (1502, 1693, 1800 first)', v_sig; end if;
    v_def := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
    continue when strpos(v_def, 'TOOLS-OFF (4113') > 0;
    for r in select * from (values
    ('public.hr_work_town_of(uuid)', $o$declare v_life bigint; v_price bigint;
begin
$o$, $n$declare v_life bigint; v_price bigint; v_tools constant boolean := public.hr_flag_on('work_tools');
begin
  -- TOOLS-OFF (4113-tools-off.sql): while the switch is off no trade has a tool, so none is worn, due, in stock or fitted
$n$),
    ('public.hr_work_town_of(uuid)', $o$      left join public.hr_trade_tools i on i.trade = k.trade$o$, $n$      left join public.hr_trade_tools i on v_tools and i.trade = k.trade$n$),
    ('public.hr_work_town_of(uuid)', $o$      left join public.account_work_tools w on w.user_id = p_user$o$, $n$      left join public.account_work_tools w on v_tools and w.user_id = p_user$n$),
    ('public.hr_work_town_of(uuid)', $o$'life_ms', coalesce(w.life_ms, v_life), 'stock'$o$, $n$'life_ms', case when v_tools then coalesce(w.life_ms, v_life) end, 'stock'$n$),
    ('public.hr_work_view(uuid)', $o$  if v_w is null then return null; end if;
$o$, $n$  if v_w is null then return null; end if;
  -- TOOLS-OFF (4113-tools-off.sql): while the switch is off: `tool` null, no fittings, and no tier counts a tool's recipes
$n$),
    ('public.hr_work_view(uuid)', $o$from public.hr_work_tool t),$o$, $n$from public.hr_work_tool t where public.hr_flag_on('work_tools')),$n$),
    ('public.hr_work_view(uuid)', $o$left join public.account_bank z on z.user_id = p_user and z.item_id = f.item_id),$o$,
     $n$left join public.account_bank z on z.user_id = p_user and z.item_id = f.item_id
              where public.hr_flag_on('work_tools')),$n$),
    ('public.hr_work_view(uuid)', $o$k.ships in ('v030', 'tools')$o$, $n$(k.ships = 'v030' or (k.ships = 'tools' and (select public.hr_flag_on('work_tools'))))$n$),
    ('public.hr_trade_open_of(uuid,integer,text)', $o$  v_w := public.hr_work_town_of(p_user);
$o$, $n$  v_w := public.hr_work_town_of(p_user);
  -- TOOLS-OFF (4113-tools-off.sql): and only while work_tools is on
$n$),
    ('public.hr_trade_open_of(uuid,integer,text)', $o$(k.ships = 'tools' and v_w is not null)$o$, $n$(k.ships = 'tools' and v_w is not null and (select public.hr_flag_on('work_tools')))$n$),
    ('public.hr_trade_quotes_of(uuid,integer,text)', $o$      join public.hr_trade_kinds k on k.kind = r.kind and (k.ships = 'v030' or (k.ships = 'tools' and v_w is not null))
$o$, $n$      -- TOOLS-OFF (4113-tools-off.sql): a tool's recipes only while work_tools is on
      join public.hr_trade_kinds k on k.kind = r.kind and (k.ships = 'v030' or (k.ships = 'tools' and v_w is not null and (select public.hr_flag_on('work_tools'))))
$n$),
    ('public.hr_work_fit_set(integer,text,text)', $o$  if not public.hr_flag_on('work_benches') then return$o$,
     $n$  -- TOOLS-OFF (4113-tools-off.sql): and none to choose while work_tools is off
  if not public.hr_flag_on('work_benches') or not public.hr_flag_on('work_tools') then return$n$),
    ('public.hr_market_wanted_open_good()', $o$  if not public.hr_flag_on('work_benches')
$o$, $n$  -- TOOLS-OFF (4113-tools-off.sql): nor while work_tools is off
  if (not public.hr_flag_on('work_benches') or not public.hr_flag_on('work_tools'))
$n$)
    ) x(sig, was, now_) where x.sig = v_sig loop
      if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception 'PIN: % no longer holds "%" once; re-derive', v_sig, left(btrim(r.was), 60); end if;
      v_def := replace(v_def, r.was, r.now_);
    end loop;
    if strpos(v_def, 'TOOLS-OFF (4113') = 0 then raise exception 'PIN: % was spliced with no mark', v_sig; end if;
    execute v_def;
  end loop;
end $mig$;

-- the settle, whole: a tool wears only while work_tools is on
do $pin$
declare v_src text;
begin
  select replace(p.prosrc, chr(13), '') into v_src from pg_proc p where p.oid = to_regprocedure('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)');
  if v_src is null or (md5(v_src) <> '1aca88a26fd573988508e068e58355e7' and strpos(v_src, 'TOOLS-OFF (4113') = 0) then raise exception 'PIN: hr_trade_job_close is not the body this file restates; re-derive'; end if;
end $pin$;
CREATE OR REPLACE FUNCTION public.hr_trade_job_close(p_user uuid, p_slot integer, p_at timestamp with time zone, p_early boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  j public.trade_jobs%rowtype; v_stop timestamptz; v_full jsonb; v_end timestamptz; v_at timestamptz; v_reason text; v_ms bigint;
  v_roll jsonb; v_b jsonb; v_made bigint; v_ret bigint; v_unused bigint; v_back jsonb := '{}'::jsonb; v_retd jsonb := '{}'::jsonb;
  v_refd jsonb := '{}'::jsonb; l record; v_n bigint; w jsonb; f jsonb; v_kind text; v_intent text; v_res jsonb; v_q int;
  v_fee_back bigint := 0; v_claim text; v_ver bigint; v_a jsonb; v_out bigint;
  -- WORK-AMOUNTS (1645-work-amounts.sql): what a short last batch lacks of a whole one, in goods, and the goods credited here
  v_cut bigint; v_goods bigint;
  v_had jsonb; v_new bigint; v_xp bigint; v_k text;
begin
  -- K1 (1073-k1-job-slice.sql): THE SETTLE (header §3). The caller holds the hero's lock (hr_hunt_lock, or the sweep's try-locks).
  -- WORK-AMOUNTS (1645-work-amounts.sql): a job for an amount ends with a short batch (j.tail goods): its time, XP, inputs and goods are that
  -- share of a whole batch's (hr_trade_order_bound, hr_trade_order_roll). tail 0 is every other job, and reads as before.
  -- MEAL-SET-KIT (1110-meal-set-makes-a-kit.sql): a made set credits hr_trade_recipes.out goods of its face (a meal-line set is an hour of
  -- uses); the result's plain, fine and master are the goods, `sets` the sets made.
  select * into j from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null for update;
  if not found then return null; end if;
  v_stop := public.hr_trade_work_stop(p_user, p_slot, j.started_at);
  v_full := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, 1000000000000);
  if v_full is null or v_stop is null then raise exception using errcode = 'HRJ02', message = 'trade job: the catalogue refuses job ' || j.id; end if;
  v_end := greatest(j.started_at, least(j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond'), v_stop));
  -- JOB-LANDING (job-landing.sql): what this job already put in Storage (hr_trade_job_land); its end is never before that instant
  v_had := j.landed;
  v_end := greatest(v_end, j.started_at + coalesce((v_had->>'ms')::bigint, 0) * interval '1 millisecond');
  if not coalesce(p_early, false) and v_end > p_at then
    -- NOT DONE YET (bought work lengthened the day under it): the planned end moves up to the true one, never down.
    update public.trade_jobs set ends_at = greatest(ends_at, v_end) where id = j.id;
    return jsonb_build_object('ok', false, 'error', 'not_due', 'ends_at', greatest(j.ends_at, v_end));
  end if;
  v_at := greatest(j.started_at, least(p_at, v_end));
  v_reason := case when v_at < v_end then 'stop'
                   when v_end >= j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond') then 'done' else 'work_cap' end;
  v_ms := floor(extract(epoch from (v_at - j.started_at)) * 1000)::bigint;
  -- TOOL-FITTINGS (1693-tool-fittings.sql): at the success and the XP the job started with
  v_roll := public.hr_trade_order_roll(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms, j.seed, j.yield_pm);
  v_b := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms, j.yield_pm);
  v_made := (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint;
  v_ret := (v_roll->>'returned')::bigint;
  /* THE BOUND, once more (09 6): attempts and XP exact, units and returned sets at most. A roller that ever passed it is a defect */
  if v_roll is null or v_b is null or (v_roll->>'attempts')::bigint <> (v_b->>'attempts')::bigint or (v_roll->>'xp')::bigint <> (v_b->>'xp')::bigint
     or v_made > (v_b->>'units_max')::bigint or v_ret > (v_b->>'returned_max')::bigint then
    raise exception using errcode = 'HRJ03', message = 'trade job: the roll ' || coalesce(v_roll::text, 'null') || ' passes the bound ' || coalesce(v_b::text, 'null'); end if;
  v_roll := v_roll || jsonb_build_object('xp', (v_roll->>'xp')::bigint * j.xp_pm / 1000);
  /* JOB-LANDING: the job's totals are never under what it already landed, and only the difference is credited and journalled below */
  foreach v_k in array array['attempts', 'plain', 'fine', 'master', 'returned', 'xp'] loop
    v_roll := v_roll || jsonb_build_object(v_k, greatest((v_roll->>v_k)::bigint, coalesce((v_had->>v_k)::bigint, 0)));
  end loop;
  v_made := (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint;
  v_new := v_made - coalesce((v_had->>'plain')::bigint, 0) - coalesce((v_had->>'fine')::bigint, 0) - coalesce((v_had->>'master')::bigint, 0);
  v_ret := (v_roll->>'returned')::bigint - coalesce((v_had->>'returned')::bigint, 0);
  v_xp := (v_roll->>'xp')::bigint - coalesce((v_had->>'xp')::bigint, 0);
  v_unused := j.count - (v_roll->>'attempts')::bigint;
  /* A SET'S GOODS (MEAL-SET-KIT), AS THE START FROZE THEM (TERMS-AT-START, 1129-terms-at-start.sql; Security B-1): the job's own `out`,
     written when its inputs and fee were taken (hr_trade_job_terms), never the catalogue at the settle */
  v_out := j.out;
  v_cut := case when j.tail > 0 then v_out - j.tail else 0 end;   -- a landing never lands the short batch, so its lack is taken here alone
  /* THE ACCOUNT DEPOT, after the hero (the house's order), before any Storage row */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));
  -- the goods: Plain to Storage, Fine and Master to the company's stock, each made set its `out` goods
  v_n := ((v_roll->>'plain')::bigint - coalesce((v_had->>'plain')::bigint, 0)) * v_out - coalesce((v_roll #>> '{last,plain}')::bigint, 0) * v_cut;
  v_goods := v_n;
  if v_n > 0 then
    insert into public.account_bank as b (user_id, item_id, qty) values (p_user, j.face, v_n)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  foreach v_q in array array[1, 2] loop
    v_k := case v_q when 1 then 'fine' else 'master' end;
    v_n := ((v_roll->>v_k)::bigint - coalesce((v_had->>v_k)::bigint, 0)) * v_out - coalesce((v_roll #>> array['last', v_k])::bigint, 0) * v_cut;
    v_goods := v_goods + v_n;
    if v_n > 0 then
      insert into public.company_stock as s (user_id, item_id, quality, qty) values (p_user, j.face, v_q, v_n)
        on conflict (user_id, item_id, quality) do update set qty = s.qty + excluded.qty, updated_at = now();
    end if;
  end loop;
  -- the sets: returned by a yield over 1000, and the unattempted ones, back to Storage
  for l in select key as item, value::bigint as per from jsonb_each_text(j.inputs) order by key loop
    if v_ret > 0 then v_retd := v_retd || jsonb_build_object(l.item, l.per * v_ret - l.per * v_cut * coalesce((v_roll #>> '{last,returned}')::bigint, 0) / v_out); end if;
    if v_unused > 0 then v_refd := v_refd || jsonb_build_object(l.item, l.per * v_unused - l.per * v_cut / v_out); end if;
    -- the short batch's inputs are its share: handed back once, returned by its yield or never attempted
    v_n := l.per * (v_ret + v_unused) - l.per * v_cut * case when v_unused > 0 then 1 else coalesce((v_roll #>> '{last,returned}')::bigint, 0) end / v_out;
    -- JOB-TOOK-FROM (1192-job-took-from.sql): the result's `back` is this credit, item by item, with what the job's landings handed back
    if v_n + l.per * coalesce((v_had->>'returned')::bigint, 0) > 0 then
      v_back := v_back || jsonb_build_object(l.item, v_n + l.per * coalesce((v_had->>'returned')::bigint, 0)); end if;
    if v_n > 0 then
      insert into public.account_bank as b (user_id, item_id, qty) values (p_user, l.item, v_n)
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    end if;
  end loop;
  v_kind := case when (select stage from public.hr_trade_kinds where kind = j.kind) = 'gather' then 'gather' else 'craft' end;
  v_intent := 'trade_job:' || j.recipe;
  -- THE FEE OF EVERY SET NEVER ATTEMPTED comes back (09 4.11 row 5, ONE-TOWN-WORK): fee - ceil(fee x attempted / count), the same instant
  -- the materials do, through ONE hr_apply gold credit journalled trade_fee_refund under a key derived from the job (a job settles once;
  -- the key makes a second credit impossible on any path). At most the fee this job burned, never more; the attempted sets keep theirs.
  -- The purse after the Storage rows (the house's lock order). A refusal (the account's daily budget, a fuse) raises: nothing of the
  -- settle lands, the sweep retries next minute.
  if v_unused > 0 and j.fee > 0 then
    v_fee_back := j.fee - ((j.fee * (j.count - v_unused) + j.count - 1) / j.count);
  end if;
  if v_fee_back > 0 then
    v_claim := current_setting('request.jwt.claim.sub', true);
    if auth.uid() is distinct from p_user then perform set_config('request.jwt.claim.sub', p_user::text, true); end if;
    select version into v_ver from public.player_state where user_id = p_user and slot = p_slot;
    v_a := public.hr_apply(p_user, p_slot, v_ver, md5('trade_fee_refund:' || j.id::text)::uuid, jsonb_build_object(
             'gold', v_fee_back,
             'journal', jsonb_build_object('kind', v_kind, 'intent', v_intent,
                                           'meta', jsonb_build_object('reason', 'trade_fee_refund', 'recipe', j.recipe, 'job', j.id, 'band', j.band,
                                                                      'fee', j.fee, 'count', j.count, 'sets', v_unused, 'refund', v_fee_back,
                                                                      'end', v_reason))));
    perform set_config('request.jwt.claim.sub', coalesce(v_claim, ''), true);
    if coalesce(v_a->>'ok', 'false') <> 'true' or coalesce(v_a->>'replayed', 'false') = 'true' then
      raise exception using errcode = 'HRJ04', message = 'trade job: the fee refund was refused: ' || coalesce(v_a::text, 'null'); end if;
  end if;
  -- WORK-BENCHES (1502-work-benches.sql): the job's worked time wears its trade's tool, once, here (a landing adds none), under the depot key
  -- TOOLS-WEAR-FROM (1800-tools-wear-from.sql): none while no hero of the company has reached hr_work_tool.wears_from
  -- TOOLS-OFF (4113-tools-off.sql): and none while work_tools is off
  if v_ms > 0 and public.hr_flag_on('work_benches') and public.hr_flag_on('work_tools') and public.hr_faction_top_level(p_user) >= (select t.wears_from from public.hr_work_tool t) then
    insert into public.account_work_tools as t (user_id, trade, worn_ms) values (p_user, j.trade, v_ms)
      on conflict (user_id, trade) do update set worn_ms = t.worn_ms + excluded.worn_ms, updated_at = now();
  end if;
  if j.fit_ms > v_ms then
    update public.account_work_fits set left_ms = left_ms + (j.fit_ms - v_ms), updated_at = now() where user_id = p_user and fit = j.fit;
  end if;
  -- the company's XP, last
  if v_xp > 0 then
    insert into public.company_trade_xp as x (user_id, trade_id, xp) values (p_user, j.trade, v_xp)
      on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp, updated_at = now();
  end if;
  -- the work day: the job's own span [started, the settle's instant], folded as the town work it was
  w := public.hr_work_state(p_user, p_slot);
  f := public.hr_work_fold(nullif(w->>'day', '')::date, (w->>'used_ms')::bigint, j.started_at, v_at, (w->>'base_ms')::bigint,
                           (w->>'extra_ms')::bigint, (w->>'today')::date);
  update public.player_state set work_day = (f->>'day')::date, work_ms = least(86400000, greatest(0, (f->>'used_ms')::bigint)),
         version = version + 1, updated_at = now()
   where user_id = p_user and slot = p_slot;
  -- the journal: one row a reason that moved something (the fee refund is hr_apply's own row, above); trade_out counts the goods
  if v_new > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
    values (p_user, p_slot, v_kind, v_intent, j.face, v_goods, 0, v_goods,
            jsonb_build_object('reason', 'trade_out', 'recipe', j.recipe, 'job', j.id, 'band', j.band,
                               'plain', ((v_roll->>'plain')::bigint - coalesce((v_had->>'plain')::bigint, 0)) * v_out - coalesce((v_roll #>> '{last,plain}')::bigint, 0) * v_cut,
                               'fine', ((v_roll->>'fine')::bigint - coalesce((v_had->>'fine')::bigint, 0)) * v_out - coalesce((v_roll #>> '{last,fine}')::bigint, 0) * v_cut,
                               'master', ((v_roll->>'master')::bigint - coalesce((v_had->>'master')::bigint, 0)) * v_out - coalesce((v_roll #>> '{last,master}')::bigint, 0) * v_cut, 'sets', v_new, 'out', v_out));
  end if;
  if v_retd <> '{}'::jsonb then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (p_user, p_slot, v_kind, v_intent, (select sum(value::bigint) from jsonb_each_text(v_retd)), 0,
            jsonb_build_object('reason', 'trade_return', 'recipe', j.recipe, 'job', j.id, 'sets', v_ret, 'items', v_retd));
  end if;
  if v_refd <> '{}'::jsonb then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (p_user, p_slot, v_kind, v_intent, (select sum(value::bigint) from jsonb_each_text(v_refd)), 0,
            jsonb_build_object('reason', 'trade_refund', 'recipe', j.recipe, 'job', j.id, 'sets', v_unused, 'items', v_refd, 'end', v_reason));
  end if;
  if v_xp > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
    values (p_user, p_slot, v_kind, v_intent, 0,
            jsonb_build_object('reason', 'trade_xp', 'recipe', j.recipe, 'job', j.id, 'trade', j.trade, 'xp', v_xp,
                               'level', j.level, 'worked_ms', greatest(0, v_ms - coalesce((v_had->>'ms')::bigint, 0))));
  end if;
  v_res := jsonb_build_object('job', j.id, 'recipe', j.recipe, 'end', v_reason, 'at', v_at, 'count', j.count,
             'attempts', (v_roll->>'attempts')::bigint, 'plain', (v_roll->>'plain')::bigint * v_out - coalesce((v_roll #>> '{last,plain}')::bigint, 0) * v_cut, 'fine', (v_roll->>'fine')::bigint * v_out - coalesce((v_roll #>> '{last,fine}')::bigint, 0) * v_cut,
             'master', (v_roll->>'master')::bigint * v_out - coalesce((v_roll #>> '{last,master}')::bigint, 0) * v_cut, 'sets', v_made, 'out', v_out, 'returned', (v_roll->>'returned')::bigint, 'refunded', v_unused,
             'fee_refund', v_fee_back, 'xp', (v_roll->>'xp')::bigint, 'worked_ms', v_ms,
             /* JOB-TOOK-FROM (1192-job-took-from.sql): the start's take by place (the job's own `took`: the bag first, then Storage),
                and this settle's hand-back and where it put it (every returned or unattempted set goes to the account's Storage) */
             'took', j.took, 'back', jsonb_build_object('storage', v_back))
             || case when j.fit is not null then jsonb_build_object('fit', j.fit) else '{}'::jsonb end
             || case when j.tail > 0 then jsonb_build_object('amount', j.count::bigint * v_out - v_cut) else '{}'::jsonb end;
  update public.trade_jobs set settled_at = now(), end_reason = v_reason, result = v_res where id = j.id;
  return jsonb_build_object('ok', true) || v_res;
end $function$;

-- the quest's reward (src/data/quests.js; tests/quests.mjs Q-1 holds the two together)
update public.hr_quest_pays set item_id = 'temper_salts', qty = 10 where quest_id = 'skill' and item_id = 'marking_brush';

-- a rule set after 4110 and before 4112 (security read, 2027-01-02)
delete from public.hero_time_rules where kind = 'work';

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ───────────────
-- A made-up company with a tool far past its life and a fitting picked: off, its next start owes no tool, no gold and no fitting, no tool job is on its
-- list and no tier counts one; lit, the same rows owe a tool again, so nothing was taken from it.
do $chk$
declare c_u constant uuid := '00000000-0000-4000-a000-000000004113'; v jsonb; v_w jsonb; v_n int; v_was boolean;
begin
  if exists (select 1 from public.hero_time_rules where kind = 'work') then raise exception 'VERIFY(a): a standing town-work purchase is still there'; end if;
  if (select string_agg(p.item_id || ':' || p.qty, ',') from public.hr_quest_pays p where p.quest_id = 'skill') is distinct from 'temper_salts:10' then
    raise exception 'VERIFY(b): the quest skill does not pay 10 Tempering Salts'; end if;
  select f.enabled into v_was from public.hr_flags f where f.key = 'work_tools';
  if v_was is null then raise exception 'VERIFY(c): the switch is missing'; end if;
  if not public.hr_flag_on('work_benches') then raise notice '4113-tools-off: workstations are dark here, the probe has nothing to read'; return; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict do nothing;
    insert into public.account_work_tools (user_id, trade, worn_ms, fit) values (c_u, 'mining', 1000000000, 'keen');
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'marking_brush', 5);
    update public.hr_flags set enabled = false where key = 'work_tools';
    v_w := public.hr_work_town_of(c_u)->'mining'; v := public.hr_work_view(c_u);
    if (v_w->>'tools')::int <> 0 or (v_w->>'tool_gold')::bigint <> 0 or v_w->'fit' <> 'null'::jsonb or v_w->'life_ms' <> 'null'::jsonb or (v_w->>'xp')::int <> 1000 then
      raise exception 'VERIFY(d): off, a start still owes a tool or has a fitting: %', v_w; end if;
    if v->'tool' <> 'null'::jsonb or v->'fits' <> '[]'::jsonb then raise exception 'VERIFY(e): off, the jobs'' read still has a tool or a fitting: %', v->'tool'; end if;
    update public.hr_flags set enabled = true where key = 'work_tools';
    v_w := public.hr_work_town_of(c_u)->'mining'; v := public.hr_work_view(c_u);
    if (v_w->>'tools')::int < 1 or (v_w->>'tool_gold')::bigint < 1 or v_w #>> '{fit,id}' is distinct from 'keen' or v->'tool' = 'null'::jsonb or jsonb_array_length(v->'fits') <> 3 then
      raise exception 'VERIFY(f): lit, the tools do not come back as they were: %', v_w; end if;
    raise exception using errcode = 'HRV13', message = 'probe done';
  exception when sqlstate 'HRV13' then null; end;
  if (select f.enabled from public.hr_flags f where f.key = 'work_tools') is distinct from v_was or exists (select 1 from auth.users where id = c_u) then
    raise exception 'VERIFY(g): the probe stayed'; end if;
  raise notice '4113-tools-off: no start owes a tool, no list makes one, the rows stand; all green';
end $chk$;
