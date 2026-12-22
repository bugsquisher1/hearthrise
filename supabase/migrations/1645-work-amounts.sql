-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1645-work-amounts.sql — WORK ORDERED BY AN EXACT AMOUNT, DARK
--   (claude/project-thread-yumn4s, 2026-12-22; docs/design/redesign/09-crafting.md section 4.20; the owner, 2026-12-22: "600 turnip juice"
--   "instead of 2 hours of turnip juice", then "ya build the server part").
--
-- STATUS: supabase/migration-notes/1645-work-amounts.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1502, 1523 and 1575, whose bodies it restates whole, each pinned to the text it was cut from. Applied as ONE transaction by the
--   apply tool; never begin/commit here.
-- ON THE PRE-EA SECURITY LIST (S-212, docs/design/redesign/13-security-list.md): a new client verb that takes materials and credits goods.
--
-- THE SWITCH is 1502's: hr_flags 'work_benches', off. Off: both verbs answer not_open, no answer gains a key, and every job is what it was.
--
-- THE RULE. A job is `count` batches of `out` goods. A batch may now be the LAST and SHORT: trade_jobs.tail goods of it (0: every batch is whole).
--   The short batch takes that share of a batch's inputs, of its time and so of its XP, and lands that share of its goods. Per good, nothing moves.
--   600 Turnip Juice is four batches of 146 and one of 16: 600 turnips, 600 juices, 600/146 of a batch's time.
--   THE LOT is the smallest amount whose inputs are whole (hr_trade_lot): 1 for a cook, a press, a catch, a crop, an essence or a blank; 15
--   whetstones, 100 arrowheads, 1,500 arrows, bolts or runes. An amount is a multiple of it, or bad_amount.
--   A recipe that can fail still can: an amount is what is WORKED, each batch on its own die, and `made` is what it should land.
--
-- THE CONTRACT
-- §2 hr_trade_lot(out, inputs) · hr_trade_order_bound and hr_trade_order_roll, hr_trade_job_bound and hr_trade_roll with a short last batch: tail 0 is
--    those two, unchanged. No formula is written twice: the short job's time is the bound's for its goods, over a batch's goods.
-- §3 hr_trade_order_decide(user, slot, recipe, amount)   internal, the start's decision: hr_trade_job_quote's gates and answer, with { amount, lot, tail, needs,
--    made }. Refusals: that quote's, bad_amount { lot }, count_cap { amount_cap }.
--    hr_trade_order_row(...)   internal, a list row's `order`: { ok, lot, max, amount: max, count, made, needs, level, spent_ms, rule_ms, ends_at, work }, `max` the
--    most goods the day, the time left and the materials (bag and Storage) allow, in whole lots; or what shuts it, `needs` then being one lot's.
-- §4 hr_trade_order_quote(p_slot, p_recipe, p_amount) -> { ok, at, recipe, order }   a read. The amount is brought down to `max` and to a whole lot.
--    hr_trade_order_start(p_slot, p_recipe, p_amount, p_gold, p_idem) -> hr_trade_job_start's answer. p_gold is order.work.gold, compared and never
--    used. A refusal that priced again carries `quote` and `order`. The refusals are hr_trade_job_start's, with bad_amount { lot } for bad_count.
-- §5 the job section gains `amount` while lit; a settled job's result gains `amount` when its last batch was short.
--
-- CONCURRENCY. None of its own: the start is hr_trade_job_start's body, moved whole into hr_trade_job_begin under both verbs, same locks and order.
-- EXPLOIT SURFACE. The client names an amount. It is held to a whole lot, to the hero's work day and to materials it holds; inputs are the lot's exact
--   share, never rounded down. Many small orders cost what one large one does: the time rounds up a millisecond each, the XP down.
-- COST. Lit, the jobs list reads each recipe's stock and bounds once more; nothing in an envelope or a settle grows with the recipes.
-- ROLLBACK: turn the switch off; a job already ordered settles by its row. To remove it, restore §5's bodies from the replay to 1639 and drop §2 to §4.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS ──────────────────────────────────────────────────────────────────
-- A body that is neither the text this was cut from nor already this file's is another file's newer one: restating over it would drop that work.
do $mig$
declare r record;
begin
  if to_regprocedure('public.hr_work_town_of(uuid)') is null or to_regprocedure('public.hr_hunt_after_trade_start(uuid)') is null then
    raise exception 'PRECONDITION: apply 1502, 1523 and 1575 first'; end if;
  for r in select * from (values
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', '7830a994bf82cb40ac2fbfbe696518f0'),
      ('hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'dcd184ce3b9b0d6aeae04081f05c8e70'),
      ('hr_trade_job_land(integer)', '515c978211c437537ba970d228c1f7b7'),
      ('hr_trade_job_wants_block(uuid,integer)', '1feec82cbd5b6f503ad301e28437ce98'),
      ('hr_trade_jobs_view(uuid,integer)', 'e420b630542e55cf09eaa2cab38595fc'),
      ('hr_trade_quotes_of(uuid,integer,text)', 'a9554e07ffe09f2fb5177d40c22a8663'),
      ('hr_hunt_after_trade(uuid,integer)', '92f6be3f352048a790af516941d5f64c'),
      ('hr_hunt_after_trade_start(uuid)', 'a4ae66a5c03b3a7a5b230f45a1af2599')
    ) x(sig, was) loop
    if to_regprocedure('public.' || r.sig) is null then raise exception 'PRECONDITION: % is absent', r.sig; end if;
    if not exists (select 1 from pg_proc p where p.oid = to_regprocedure('public.' || r.sig)
                    and (strpos(p.prosrc, 'WORK-AMOUNTS (1645') > 0 or md5(replace(p.prosrc, chr(13), '')) = r.was)) then
      raise exception 'PIN: % moved since 1645 was cut from it; re-derive §5', r.sig; end if;
  end loop;
end $mig$;

-- ── §1 THE SHORT LAST BATCH ──────────────────────────────────────────────────
alter table public.trade_jobs add column if not exists tail int not null default 0;
alter table public.trade_jobs drop constraint if exists trade_jobs_tail_check;
alter table public.trade_jobs add constraint trade_jobs_tail_check check (tail >= 0 and tail < greatest(out, 1));
comment on column public.trade_jobs.tail is '1645-work-amounts.sql: the goods of a short last batch, 0 when every batch is whole; set at the start, never moved after.';

-- ── §2 THE LOT, THE BOUND AND THE ROLL (internal) ────────────────────────────
create or replace function public.hr_trade_lot(p_out int, p_inputs jsonb)
returns int language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare v_out constant int := greatest(1, coalesce(p_out, 1)); v_g bigint := v_out; v_per bigint;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): the fewest goods whose share of every input is whole
  for v_per in select e.value::bigint from jsonb_each_text(coalesce(p_inputs, '{}'::jsonb)) e loop v_g := gcd(v_g, v_per); end loop;
  return (v_out / v_g)::int;
end $fn$;

create or replace function public.hr_trade_order_bound(p_kind text, p_rung int, p_level int, p_pace int, p_count int, p_tail int, p_out int, p_elapsed_ms bigint)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_all jsonb; v_spent bigint;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): hr_trade_job_bound of a job whose last batch is p_tail of p_out goods. The bound at one attempt a
  -- good, over a batch's goods, is the short job's time: ceil(ceil(x) / out) is ceil(x / out).
  if coalesce(p_tail, 0) = 0 or p_count < 1 then return public.hr_trade_job_bound(p_kind, p_rung, p_level, false, 0, p_pace, p_count, p_elapsed_ms); end if;
  v_all := public.hr_trade_job_bound(p_kind, p_rung, p_level, false, 0, p_pace, (p_count - 1) * p_out + p_tail, 1000000000000000);
  if v_all is null then return null; end if;
  v_spent := ((v_all->>'spent_ms')::bigint + p_out - 1) / p_out;
  -- the short batch is not over yet: the whole ones, as ever
  if coalesce(p_elapsed_ms, 0) < v_spent then
    return public.hr_trade_job_bound(p_kind, p_rung, p_level, false, 0, p_pace, p_count - 1, p_elapsed_ms); end if;
  return public.hr_trade_job_bound(p_kind, p_rung, p_level, false, 0, p_pace, p_count, 1000000000000000)
    || jsonb_build_object('spent_ms', v_spent, 'xp', (v_spent * public.hr_trade_xp_pm(p_level, (select 1 + (p_rung - 1) * c.rung_span from public.hr_trade_levers c))) / 1000000);
end $fn$;

create or replace function public.hr_trade_order_roll(p_kind text, p_rung int, p_level int, p_pace int, p_count int, p_tail int, p_out int, p_elapsed_ms bigint, p_seed bigint)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare b jsonb; r jsonb; w jsonb; v_n int;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): hr_trade_roll with the short batch on its own die, the next of the seed's. `last` is what that one batch
  -- did (the same dice rolled with and without it), so the settle knows which of its batches was short.
  if coalesce(p_tail, 0) = 0 then return public.hr_trade_roll(p_kind, p_rung, p_level, false, 0, p_pace, p_count, p_elapsed_ms, p_seed); end if;
  b := public.hr_trade_order_bound(p_kind, p_rung, p_level, p_pace, p_count, p_tail, p_out, p_elapsed_ms);
  if b is null then return null; end if;
  v_n := (b->>'attempts')::int;
  r := public.hr_trade_roll(p_kind, p_rung, p_level, false, 0, p_pace, v_n, 1000000000000000, p_seed) || jsonb_build_object('spent_ms', b->'spent_ms', 'xp', b->'xp');
  if v_n < p_count then return r; end if;
  w := public.hr_trade_roll(p_kind, p_rung, p_level, false, 0, p_pace, v_n - 1, 1000000000000000, p_seed);
  return r || jsonb_build_object('last', (select jsonb_object_agg(k, (r->>k)::bigint - (w->>k)::bigint) from unnest(array['plain', 'fine', 'master', 'returned']) k));
end $fn$;

-- ── §3 AN AMOUNT'S DECISION AND A ROW'S ORDER (internal) ─────────────────────
create or replace function public.hr_trade_order_decide(p_user uuid, p_slot int, p_recipe text, p_amount bigint)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare r public.hr_trade_recipes%rowtype; q jsonb; b jsonb; w jsonb; v_out int; v_lot int; v_cap bigint; v_n int; v_tail int; v_pace int; v_gather boolean;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): THE START'S DECISION FOR AN AMOUNT. The gates and the price are hr_trade_job_quote's own; the amount
  -- is a whole lot, inside the hero's work day.
  q := public.hr_trade_job_quote(p_user, p_slot, p_recipe, 1);
  if coalesce(q->>'ok', 'false') <> 'true' then return q; end if;
  select * into r from public.hr_trade_recipes where recipe = p_recipe;
  v_out := greatest(1, r.out);
  v_lot := public.hr_trade_lot(v_out, r.inputs);
  if p_amount is null or p_amount < 1 or p_amount % v_lot <> 0 then return jsonb_build_object('ok', false, 'error', 'bad_amount', 'lot', v_lot); end if;
  v_pace := coalesce((q->>'pace')::int, 1000);
  w := public.hr_work_state(p_user, p_slot);
  v_cap := (public.hr_trade_job_bound(r.kind, r.rung, (q->>'level')::int, false, 0, v_pace, 100000 * v_out,
             ((w->>'base_ms')::bigint + (w->>'extra_ms')::bigint) * v_out)->>'attempts')::bigint;
  v_cap := v_cap - v_cap % v_lot;
  if p_amount > v_cap then return jsonb_build_object('ok', false, 'error', 'count_cap', 'count_cap', q->'count_cap', 'amount_cap', v_cap, 'lot', v_lot); end if;
  v_n := ((p_amount + v_out - 1) / v_out)::int;
  v_tail := (p_amount % v_out)::int;
  b := public.hr_trade_order_bound(r.kind, r.rung, (q->>'level')::int, v_pace, v_n, v_tail, v_out, 1000000000000);
  v_gather := q->>'stage' = 'gather';
  return q || jsonb_build_object('count', v_n, 'tail', v_tail, 'amount', p_amount, 'lot', v_lot, 'amount_cap', v_cap, 'spent_ms', b->'spent_ms',
    'needs', (select coalesce(jsonb_object_agg(e.key, e.value::bigint * p_amount / v_out), '{}'::jsonb) from jsonb_each_text(r.inputs) e),
    'made', (p_amount * case when v_gather then (b->>'yield_pm')::bigint else least((b->>'yield_pm')::bigint, 1000) end + 500) / 1000,
    'ends_at', least(now() + ((b->>'spent_ms')::bigint * interval '1 millisecond'), public.hr_trade_work_stop(p_user, p_slot, now())));
end $fn$;

create or replace function public.hr_trade_order_row(p_user uuid, p_slot int, p_recipe text, p_level int, p_shut jsonb, p_day bigint, p_run bigint, p_left bigint,
  p_stop timestamptz, p_work jsonb, p_purse bigint)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare r public.hr_trade_recipes%rowtype; b jsonb; v_out int; v_lot int; v_pace int; v_day bigint; v_run bigint; v_have bigint; v_max bigint; v_gather boolean; v_w jsonb; v_need jsonb;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): THE MOST GOODS THE ROW'S START WOULD TAKE, or what shuts it, in hr_trade_quotes_of's order. The caller read the
  -- hero once for every row: its gates (p_shut), its work day, the time left and what of it the rule's blocks carry, its bench and its purse.
  if p_shut is not null then return p_shut; end if;
  select * into r from public.hr_trade_recipes where recipe = p_recipe;
  v_out := greatest(1, r.out);
  v_lot := public.hr_trade_lot(v_out, r.inputs);
  v_pace := coalesce((p_work->>'pace')::int, 1000);
  v_day := (public.hr_trade_job_bound(r.kind, r.rung, p_level, false, 0, v_pace, 100000 * v_out, p_day * v_out)->>'attempts')::bigint;
  v_run := (public.hr_trade_job_bound(r.kind, r.rung, p_level, false, 0, v_pace, 100000 * v_out, p_run * v_out)->>'attempts')::bigint;
  v_day := v_day - v_day % v_lot;
  v_need := (select coalesce(jsonb_object_agg(e.key, e.value::bigint * v_lot / v_out), '{}'::jsonb) from jsonb_each_text(r.inputs) e);
  if v_run < v_lot then
    return jsonb_build_object('ok', false, 'error', 'work_cap', 'lot', v_lot, 'needs', v_need, 'amount_cap', v_day, 'left_ms', p_run,
      'need_ms', public.hr_trade_order_bound(r.kind, r.rung, p_level, v_pace, 1, v_lot % v_out, v_out, 1000000000000)->'spent_ms'); end if;
  select min(floor((coalesce(i.qty, 0) + coalesce(k.qty, 0))::numeric * v_out / greatest(1, e.value::bigint)))::bigint into v_have
    from jsonb_each_text(r.inputs) e
    left join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = e.key
    left join public.account_bank k on k.user_id = p_user and k.item_id = e.key;
  v_max := least(v_day, v_run, coalesce(v_have, v_day));
  v_max := v_max - v_max % v_lot;
  if v_max < v_lot then return jsonb_build_object('ok', false, 'error', 'short_inputs', 'lot', v_lot, 'needs', v_need, 'amount_cap', v_day); end if;
  v_w := jsonb_build_object('tools', p_work->'tools', 'made', p_work->'made', 'tool_gold', p_work->'tool_gold', 'gold', p_work->'tool_gold');
  if (p_work->>'tool_gold')::bigint > p_purse then
    return jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'lot', v_lot, 'needs', v_need, 'amount_cap', v_day, 'fee', 0, 'work', v_w); end if;
  b := public.hr_trade_order_bound(r.kind, r.rung, p_level, v_pace, ((v_max + v_out - 1) / v_out)::int, (v_max % v_out)::int, v_out, 1000000000000);
  v_gather := (select k.stage from public.hr_trade_kinds k where k.kind = r.kind) = 'gather';
  return jsonb_build_object('ok', true, 'lot', v_lot, 'max', v_max, 'amount', v_max, 'count', (v_max + v_out - 1) / v_out, 'level', p_level,
    'spent_ms', b->'spent_ms', 'rule_ms', greatest(0, (b->>'spent_ms')::bigint - p_left), 'work', v_w,
    'needs', (select coalesce(jsonb_object_agg(e.key, e.value::bigint * v_max / v_out), '{}'::jsonb) from jsonb_each_text(r.inputs) e),
    'made', (v_max * case when v_gather then (b->>'yield_pm')::bigint else least((b->>'yield_pm')::bigint, 1000) end + 500) / 1000,
    'ends_at', least(now() + ((b->>'spent_ms')::bigint * interval '1 millisecond'), p_stop));
end $fn$;

create or replace function public.hr_trade_fresh_quote(p_user uuid, p_slot int, p_recipe text, p_order boolean)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- WORK-AMOUNTS (1645-work-amounts.sql): the row a refused start hands back; an amount's start gets the row's order too
  select jsonb_build_object('quote', x.r->'quote') || case when p_order then jsonb_build_object('order', x.r->'order') else '{}'::jsonb end
    from (select public.hr_trade_quotes_of(p_user, p_slot, p_recipe)->0 as r) x
$fn$;

-- ── §5 THE JOB BODIES, RESTATED ──────────────────────────────────────────────
-- Each the installed text plus the lines under its WORK-AMOUNTS mark; the start's text is hr_trade_job_begin's now.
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
  if v_q ? 'work' and (select row(t.w->'tools', t.w->'made', t.w->'tool_gold') from (select public.hr_work_town_of(v_uid)->(v_q->>'trade') as w) t)
       is distinct from row(v_q #> '{work,tools}', v_q #> '{work,made}', v_q #> '{work,tool_gold}') then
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
  insert into public.trade_jobs (id, user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, pace, tail, started_at, ends_at)
  values (v_job, v_uid, p_slot, p_idem, p_recipe, v_q->>'kind', v_q->>'trade', v_q->>'face', (v_q->>'band')::int, (v_q->>'rung')::int, (v_q->>'level')::int,
          v_count, v_fee, v_q->'inputs', coalesce(v_take->'from', '{}'::jsonb), v_seed, coalesce((v_q->>'pace')::int, 1000), v_tail, now(), (v_q->>'ends_at')::timestamptz);
  if v_need <> '{}'::jsonb then
    select sum(value::bigint) into v_n from jsonb_each_text(v_need);
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (v_uid, p_slot, v_kind, 'trade_job:' || p_recipe, -v_n, 0,
            jsonb_build_object('reason', 'trade_in', 'recipe', p_recipe, 'job', v_job, 'count', v_count, 'items', v_need, 'took', v_take->'from'));
  end if;
  return case when v_q ? 'work' then jsonb_build_object('work', v_q->'work') else '{}'::jsonb end || jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_gold,
    'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.id = v_job), 'envelope', public.hr_state_of(v_uid, p_slot));
end $function$;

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
  v_roll := public.hr_trade_order_roll(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms, j.seed);
  v_b := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms);
  v_made := (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint;
  v_ret := (v_roll->>'returned')::bigint;
  /* THE BOUND, once more (09 6): attempts and XP exact, units and returned sets at most. A roller that ever passed it is a defect */
  if v_roll is null or v_b is null or (v_roll->>'attempts')::bigint <> (v_b->>'attempts')::bigint or (v_roll->>'xp')::bigint <> (v_b->>'xp')::bigint
     or v_made > (v_b->>'units_max')::bigint or v_ret > (v_b->>'returned_max')::bigint then
    raise exception using errcode = 'HRJ03', message = 'trade job: the roll ' || coalesce(v_roll::text, 'null') || ' passes the bound ' || coalesce(v_b::text, 'null'); end if;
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
  if v_ms > 0 and public.hr_flag_on('work_benches') then
    insert into public.account_work_tools as t (user_id, trade, worn_ms) values (p_user, j.trade, v_ms)
      on conflict (user_id, trade) do update set worn_ms = t.worn_ms + excluded.worn_ms, updated_at = now();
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
             || case when j.tail > 0 then jsonb_build_object('amount', j.count::bigint * v_out - v_cut) else '{}'::jsonb end;
  update public.trade_jobs set settled_at = now(), end_reason = v_reason, result = v_res where id = j.id;
  return jsonb_build_object('ok', true) || v_res;
end $function$;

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
  v_b := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, j.pace, j.count - case when j.tail > 0 then 1 else 0 end, v_ms);
  if (v_b->>'attempts')::bigint <= coalesce((v_had->>'attempts')::bigint, 0) then
    return jsonb_build_object('ok', true, 'landed', null, 'envelope', public.hr_state_of(v_uid, p_slot)); end if;
  -- THE SAME DICE: the settle's roll at this instant is the first part of the settle's roll at the end (one seed, one sequence)
  v_roll := public.hr_trade_roll(j.kind, j.rung, j.level, false, 0, j.pace, j.count - case when j.tail > 0 then 1 else 0 end, v_ms, j.seed);
  if v_roll is null or (v_roll->>'attempts')::bigint <> (v_b->>'attempts')::bigint or (v_roll->>'xp')::bigint <> (v_b->>'xp')::bigint
     or (v_roll->>'plain')::bigint + (v_roll->>'fine')::bigint + (v_roll->>'master')::bigint > (v_b->>'units_max')::bigint
     or (v_roll->>'returned')::bigint > (v_b->>'returned_max')::bigint then
    raise exception using errcode = 'HRJ03', message = 'trade job: the roll ' || coalesce(v_roll::text, 'null') || ' passes the bound ' || coalesce(v_b::text, 'null'); end if;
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

CREATE OR REPLACE FUNCTION public.hr_trade_job_wants_block(p_user uuid, p_slot integer)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare j public.trade_jobs%rowtype; v_full jsonb; v_stop timestamptz;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): a short last batch ends the job sooner
  -- WORK-BENCHES (1502-work-benches.sql): a running job is bounded at its own pace
  -- ONE-TOWN-WORK (1073-k1-job-slice.sql §5b): the hero's open job would stop at the day's cap with sets left.
  select * into j from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null;
  if not found then return false; end if;
  v_full := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, 1000000000000);
  v_stop := public.hr_trade_work_stop(p_user, p_slot, j.started_at);
  return v_full is not null and v_stop is not null
     and j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond') > v_stop;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_trade_jobs_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_job jsonb; v_open public.trade_jobs%rowtype; v_end timestamptz; v_full jsonb;
begin
  -- WORK-BENCHES (1502-work-benches.sql): a running job is bounded at its own pace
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
    'job', v_job);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_trade_quotes_of(p_user uuid, p_slot integer, p_recipe text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_purse constant bigint := public.hr_purse_of(p_user); v_stop timestamptz; v_left bigint := 0; v_run bigint := 0;
  -- WORK-BENCHES (1502-work-benches.sql): null while dark. WORK-TOOLS (1523-work-tools.sql): `made` of the tools come from Storage
  v_w constant jsonb := public.hr_work_town_of(p_user);
  -- WORK-AMOUNTS (1645-work-amounts.sql): lit, each row gains `order`, the same job counted in goods (hr_trade_order_row)
  v_day bigint := 0;
begin
  -- K1 (1073-k1-job-slice.sql, lane/bench-cut-quotes): THE JOBS LIST'S ROWS (header §3), every recipe that ships or one (p_recipe). The
  -- quote is the job the start would take: the most sets the day (g.cap), the stock (bag + Storage) and the purse allow, at the start's
  -- own numbers for that count, or what shuts it. Read by hr_trade_job_quotes and by a refused start; never by the envelope (TJ-LEAN).
  -- JOB-QUOTE-TIME (1109-job-quote-time-left.sql): and THE TIME LEFT allows (the work to the hero's stop plus the blocks its standing
  -- rule will buy: v_run), so the count, the fee and the time are the job the time left can work; a row no attempt of which fits is
  -- shut work_cap {need_ms}. An open row says what its count should make (made) and what of its time the rule's blocks carry (rule_ms).
  v_stop := public.hr_trade_work_stop(p_user, p_slot, now());
  if v_stop is not null and v_stop > now() then
    v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint;
    v_run := v_left + public.hr_trade_job_rule_ms(p_user, p_slot, v_stop);
  end if;
  if v_w is not null then
    select (w.j->>'base_ms')::bigint + (w.j->>'extra_ms')::bigint into v_day from (select public.hr_work_state(p_user, p_slot) as j) w; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.recipe, 'name', r.name, 'trade', r.trade, 'kind', r.kind, 'band', r.band, 'face', r.face,
             'r_level', r.r_level, 'inputs', r.inputs, 'quote',
             case when g.refusal is not null then g.refusal
                  when t.n < 1 then jsonb_build_object('ok', false, 'error', 'work_cap', 'count_cap', g.cap, 'left_ms', v_run,
                         'need_ms', (public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, 1, 1000000000000)->>'spent_ms')::bigint)
                  when n.n < 1 then jsonb_build_object('ok', false, 'error', 'short_inputs', 'count_cap', g.cap)
                  when (v_w->r.trade->>'tool_gold')::bigint > v_purse then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                         'fee', 0, 'work', jsonb_build_object('tools', v_w->r.trade->'tools', 'made', v_w->r.trade->'made', 'tool_gold', v_w->r.trade->'tool_gold', 'gold', v_w->r.trade->'tool_gold'))
                  when m.n < 1 then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                                                       'fee', public.hr_trade_job_fee(r.kind, r.band, 1))
                  else jsonb_build_object('ok', true, 'count', m.n, 'count_cap', g.cap, 'level', g.lv,
                         'fee', m.fee, 'spent_ms', s.ms,
                         'made', (m.n * (case when k.stage = 'gather' then s.y else least(s.y, 1000) end) * greatest(1, r.out) + 500) / 1000,
                         'rule_ms', greatest(0, s.ms - v_left),
                         'ends_at', least(now() + (s.ms * interval '1 millisecond'), g.stop_at))
                       || case when v_w is null then '{}'::jsonb else jsonb_build_object('work', jsonb_build_object('tools', v_w->r.trade->'tools', 'made', v_w->r.trade->'made',
                                 'tool_gold', v_w->r.trade->'tool_gold', 'gold', m.fee + (v_w->r.trade->>'tool_gold')::bigint)) end end)
             || case when v_w is null then '{}'::jsonb else jsonb_build_object('order',
                  public.hr_trade_order_row(p_user, p_slot, r.recipe, g.lv, g.refusal, v_day, v_run, v_left, g.stop_at, v_w->r.trade, v_purse)) end order by r.trade, r.band, r.recipe)
      from public.hr_trade_open_of(p_user, p_slot, p_recipe) g
      join public.hr_trade_recipes r on r.recipe = g.recipe_id
      join public.hr_trade_kinds k on k.kind = r.kind and (k.ships = 'v030' or (k.ships = 'tools' and v_w is not null))
     cross join lateral (select coalesce((v_w->r.trade->>'pace')::int, 1000) as n) pc
     cross join lateral (select case when g.refusal is null then
                           coalesce((public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, 100000, v_run)->>'attempts')::bigint, 0) end as n) t
     cross join lateral (select least(g.cap, t.n, coalesce(min(floor((coalesce(i.qty, 0) + coalesce(b.qty, 0)) / greatest(1, e.value::bigint)))::bigint, g.cap)) as n
                           from jsonb_each_text(r.inputs) e
                           left join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = e.key
                           left join public.account_bank b on b.user_id = p_user and b.item_id = e.key
                          where g.refusal is null) n
     cross join lateral (select a.n, a.fee from public.hr_trade_afford(r.kind, r.band, case when g.refusal is null then n.n else 0 end, v_purse) a where v_w is null
                          union all select case when g.refusal is null then n.n else 0 end, 0::bigint where v_w is not null) m
     cross join lateral (select (x.j->>'spent_ms')::bigint as ms, (x.j->>'yield_pm')::bigint as y from (select case when m.n >= 1 then
                           public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, m.n::int, 1000000000000) end as j) x) s), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_after_trade(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_j record;
begin
  -- STAMINA-TO-WORK (1575-stamina-to-work.sql)
  -- WORK-AMOUNTS (1645-work-amounts.sql): a job ordered as an exact amount is started again as that amount
  if not public.hr_flag_on('trade_jobs') then return null; end if;
  select t.recipe, t.count, t.fee, t.tail, t.out into v_j from public.trade_jobs t where t.user_id = p_user and t.slot = p_slot order by t.started_at desc limit 1;
  if not found or not exists (select 1 from public.hr_trade_recipes r where r.recipe = v_j.recipe) then return null; end if;
  return jsonb_build_object('kind', 'trade_job', 'id', v_j.recipe, 'left', v_j.count, 'fee', v_j.fee)
    || case when v_j.tail > 0 then jsonb_build_object('amount', (v_j.count - 1)::bigint * v_j.out + v_j.tail) else '{}'::jsonb end;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_after_trade_start(p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_amt bigint;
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
      v_q := public.hr_trade_quotes_of(v_s.user_id, v_s.slot, v_j->>'id')->0;
      -- WORK-AMOUNTS (1645-work-amounts.sql): an exact amount again, or the most goods the same row allows
      v_amt := case when v_j ? 'amount' and v_q ? 'order' then coalesce(least((v_j->>'amount')::bigint, (v_q #>> '{order,max}')::bigint), 0) end;
      v_q := case when v_amt is null then v_q->'quote' else v_q->'order' end;
      if v_q is null then v_why := 'gone';
      elsif coalesce(v_q->>'ok', 'false') <> 'true' then v_why := coalesce(v_q->>'error', 'refused');
      else
        v_n := least((v_j->>'left')::int, (v_q->>'count')::int);
        v_q := case when v_amt is null then public.hr_trade_job_quote(v_s.user_id, v_s.slot, v_j->>'id', v_n)
                    else public.hr_trade_order_decide(v_s.user_id, v_s.slot, v_j->>'id', v_amt) end;
        v_gold := coalesce((v_q #>> '{work,gold}')::bigint, (v_q->>'fee')::bigint);
        if coalesce(v_q->>'ok', 'false') <> 'true' then v_why := coalesce(v_q->>'error', 'refused');
        elsif v_gold - coalesce((v_q #>> '{work,tool_gold}')::bigint, 0) > (v_j->>'fee')::bigint then v_why := 'dearer';   -- a tool worn out on the job is bought as a pressed start buys it
        else
          -- hr_trade_job_start is the ONE door: called as the hunt's own hero (its JWT subject for this call, then put back).
          v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
          perform set_config('request.jwt.claim.sub', v_s.user_id::text, true),
                  set_config('request.jwt.claims', jsonb_build_object('sub', v_s.user_id, 'role', 'authenticated')::text, true);
          v_r := case when v_amt is null then public.hr_trade_job_start(v_s.slot, v_j->>'id', v_n, v_gold, v_key)
                      else public.hr_trade_order_start(v_s.slot, v_j->>'id', v_amt, v_gold, v_key) end;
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
end $function$;

create or replace function public.hr_trade_job_start(p_slot integer, p_recipe text, p_count integer, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): the start's text, with its WORK-BENCHES (1502-work-benches.sql) and WORK-TOOLS (1523-work-tools.sql) lines,
  -- is hr_trade_job_begin's; this verb is that start for a count of whole batches
  -- the gate, before the body. A key already answered keeps its answer when the caller is over the limit (a press whose reply was lost)
  if auth.uid() is not null and not public.hr_rpc_gate('hunt')
     and not exists (select 1 from public.player_intents i where i.user_id = auth.uid() and i.intent_id = p_idem) then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return public.hr_trade_job_begin(p_slot, p_recipe, p_count, null, p_fee, p_idem);
end $fn$;

-- ── §4 THE VERBS ─────────────────────────────────────────────────────────────
create or replace function public.hr_trade_order_start(p_slot integer, p_recipe text, p_amount bigint, p_gold bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): START A JOB FOR AN AMOUNT OF GOODS. The contract is this file's header, §4.
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('work_benches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  -- the gate, before the body. A key already answered keeps its answer when the caller is over the limit (a press whose reply was lost)
  if auth.uid() is not null and not public.hr_rpc_gate('hunt')
     and not exists (select 1 from public.player_intents i where i.user_id = auth.uid() and i.intent_id = p_idem) then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return public.hr_trade_job_begin(p_slot, p_recipe, null, coalesce(p_amount, 0), p_gold, p_idem);
end $fn$;

create or replace function public.hr_trade_order_quote(p_slot integer, p_recipe text, p_amount bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_limit constant int := 30; v_uid uuid := auth.uid(); v_w bigint; v_row jsonb; o jsonb; q jsonb; v_n bigint; v_stop timestamptz; v_left bigint := 0;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): THE CALLER'S OWN HERO'S QUOTE OF ONE RECIPE FOR AN AMOUNT; hr_trade_job_count_quote's gates and rate bucket.
  -- Never a price: the start decides again.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('trade_jobs') or not public.hr_flag_on('work_benches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_recipe is null or p_recipe !~ '^[a-z][a-z0-9_]{1,63}$' then return jsonb_build_object('ok', false, 'error', 'bad_recipe'); end if;
  if p_amount is null or p_amount < 1 or p_amount > 100000000 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  if not public.hr_rate_ok(v_uid, 'trade_quotes', c_limit, interval '1 minute') then
    v_w := public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'trade_quotes') - c_limit);
    if v_w > 0 then
      perform public.hr_record_rejection(v_uid, p_slot, 'trade_quotes', 'rate_limited', jsonb_build_object('limit', c_limit, 'per', '1 minute'), v_w); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_row := public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0;
  if v_row is null then return jsonb_build_object('ok', false, 'error', 'bad_recipe'); end if;
  o := v_row->'order';
  if coalesce(o->>'ok', 'false') = 'true' then
    v_n := greatest((o->>'lot')::bigint, least(p_amount, (o->>'max')::bigint));
    v_n := v_n - v_n % (o->>'lot')::bigint;
    if v_n < (o->>'max')::bigint then
      q := public.hr_trade_order_decide(v_uid, p_slot, p_recipe, v_n);
      if coalesce(q->>'ok', 'false') <> 'true' then o := q;
      else
        v_stop := public.hr_trade_work_stop(v_uid, p_slot, now());
        if v_stop > now() then v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint; end if;
        o := o || jsonb_build_object('amount', v_n, 'count', q->'count', 'spent_ms', q->'spent_ms', 'needs', q->'needs', 'made', q->'made', 'ends_at', q->'ends_at',
                    'rule_ms', greatest(0, (q->>'spent_ms')::bigint - v_left));
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'order', o);
end $fn$;

-- ── §6 GRANTS ────────────────────────────────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_trade_lot(integer,jsonb)', 'public.hr_trade_order_bound(text,integer,integer,integer,integer,integer,integer,bigint)',
      'public.hr_trade_order_roll(text,integer,integer,integer,integer,integer,integer,bigint,bigint)', 'public.hr_trade_order_decide(uuid,integer,text,bigint)',
      'public.hr_trade_order_row(uuid,integer,text,integer,jsonb,bigint,bigint,bigint,timestamptz,jsonb,bigint)', 'public.hr_trade_fresh_quote(uuid,integer,text,boolean)',
      'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)', 'public.hr_trade_order_start(integer,text,bigint,bigint,uuid)',
      'public.hr_trade_order_quote(integer,text,bigint)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_trade_order_start(integer, text, bigint, bigint, uuid) to authenticated;
  grant execute on function public.hr_trade_order_quote(integer, text, bigint) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_trade_order_start', 'p_slot integer, p_recipe text, p_amount bigint, p_gold bigint, p_idem uuid', 'authenticated',
   'added 1645-work-amounts.sql: a job for an exact amount of goods, at the server''s terms; not_open while hr_flags work_benches is off'),
  ('hr_trade_order_quote', 'p_slot integer, p_recipe text, p_amount bigint', 'authenticated',
   'added 1645-work-amounts.sql: a read, one recipe''s terms for an amount; not_open while hr_flags work_benches is off')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ────────────
-- (a) GRANTS; tail 0 is the job bound itself. (b) DARK: both verbs are not_open and a row has no `order`. (c) LIT: 600 of a 146-good batch takes 600
--     goods' materials, no more, and lands 600; a stop part way hands back exactly what was not worked; a part of a lot is refused.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000016450001';
  k   constant text := '000000c1-0000-4000-b000-00001645';
  v jsonb; q jsonb; r public.hr_trade_recipes%rowtype; v_in text; v_h bigint; v_g bigint;
begin
  if has_function_privilege('anon', 'public.hr_trade_order_start(integer,text,bigint,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_trade_order_start(integer,text,bigint,bigint,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_trade_order_quote(integer,text,bigint)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_order_decide(uuid,integer,text,bigint)', 'execute') then
    raise exception 'VERIFY(a): a client role holds a wrong grant'; end if;
  if public.hr_trade_order_bound('meal', 1, 1, 1000, 7, 0, 146, 900000) is distinct from public.hr_trade_job_bound('meal', 1, 1, false, 0, 1000, 7, 900000) then
    raise exception 'VERIFY(a): a job of whole batches is bounded differently'; end if;
  perform public.hr_assert_grant_hygiene(true);

  update public.hr_flags set enabled = true where key = 'trade_jobs';
  update public.hr_flags set enabled = false where key in ('work_benches', 'beta_premium');
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1645 §7 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  select * into r from public.hr_trade_recipes where recipe = 'drink_b0';
  if r.recipe is null or r.out < 2 or 600 % r.out = 0 then raise exception 'VERIFY-harness: drink_b0 is no batch 600 cuts short'; end if;
  select key into v_in from jsonb_object_keys(r.inputs) key limit 1;
  insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select c_u, 0, b.hunt_id, 1, 10 from public.hr_trade_ground_bands b
    on conflict (user_id, slot, hunt_id) do update set danger_held = 10;
  delete from public.player_inventory where user_id = c_u and item_id in (v_in, r.face);
  insert into public.account_bank as b (user_id, item_id, qty) values (c_u, v_in, 5000), (c_u, r.face, 1) on conflict (user_id, item_id) do update set qty = excluded.qty;

  -- (b)
  v := public.hr_trade_order_start(0, 'drink_b0', 600, 0, (k || '0001')::uuid);
  q := public.hr_trade_order_quote(0, 'drink_b0', 600);
  if v->>'error' is distinct from 'not_open' or q->>'error' is distinct from 'not_open' or public.hr_trade_quotes_of(c_u, 0, 'drink_b0')->0 ? 'order' then
    raise exception 'VERIFY(b): dark, the start answered %, the quote %', v, q; end if;

  -- (c)
  update public.hr_flags set enabled = true where key = 'work_benches';
  q := public.hr_trade_order_quote(0, 'drink_b0', 600)->'order';
  if coalesce(q->>'ok', 'false') <> 'true' or (q->>'amount')::int <> 600 or (q #>> array['needs', v_in])::int <> 600 or (q->>'made')::int <> 600 then
    raise exception 'VERIFY(c): 600 reads %', q; end if;
  v := public.hr_trade_order_start(0, 'drink_b0', 600, 0, (k || '0002')::uuid);
  if coalesce(v->>'ok', 'false') <> 'true' or (select qty from public.account_bank where user_id = c_u and item_id = v_in) <> 4400 then
    raise exception 'VERIFY(c): the start answered %', v - 'envelope'; end if;
  update public.trade_jobs set started_at = started_at - interval '2 hours', ends_at = ends_at - interval '2 hours' where user_id = c_u and settled_at is null;
  v := public.hr_trade_job_end(0, false, (k || '0003')::uuid);
  if coalesce(v->>'ok', 'false') <> 'true' or (select qty from public.account_bank where user_id = c_u and item_id = r.face) <> 601
     or (select qty from public.account_bank where user_id = c_u and item_id = v_in) <> 4400 then raise exception 'VERIFY(c): the settle answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_trade_order_start(0, 'drink_b0', 600, 0, (k || '0004')::uuid);
  update public.trade_jobs set started_at = started_at - interval '9 minutes', ends_at = ends_at - interval '9 minutes' where user_id = c_u and settled_at is null;
  v := public.hr_trade_job_end(0, true, (k || '0005')::uuid);
  select qty into v_h from public.account_bank where user_id = c_u and item_id = v_in;
  select qty into v_g from public.account_bank where user_id = c_u and item_id = r.face;
  if coalesce(v->>'ok', 'false') <> 'true' or v_h + v_g <> 5001 or v_g <= 601 or v_h <= 3800 then
    raise exception 'VERIFY(c): the stop left % of % and % of %', v_h, v_in, v_g, r.face; end if;
  update public.company_trade_xp set xp = (select max(x.xp) from public.hr_trade_xp x) where user_id = c_u;
  insert into public.company_trade_xp (user_id, trade_id, xp) select c_u, 'smithing', max(x.xp) from public.hr_trade_xp x on conflict (user_id, trade_id) do update set xp = excluded.xp;
  insert into public.account_bank as b (user_id, item_id, qty) values (c_u, 'bronze_bar', 500) on conflict (user_id, item_id) do update set qty = excluded.qty;
  v := public.hr_trade_order_start(0, 'honing_stone_b0', 40, 0, (k || '0006')::uuid);
  if v->>'error' is distinct from 'bad_amount' or (v->>'lot')::int is distinct from 15 then raise exception 'VERIFY(c): 40 whetstones answered %', v - 'envelope'; end if;

  raise exception 'WORK-AMOUNTS-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'WORK-AMOUNTS-PROBE-ROLLBACK' then raise; end if;
end $chk$;
