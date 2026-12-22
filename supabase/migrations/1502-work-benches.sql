-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1502-work-benches.sql — WORK WITH NO JOB FEE: WORKBENCH TIERS AND ONE TOOL A TRADE, DARK
--   (claude/project-thread-ijmntn, 2026-12-22; docs/design/redesign/09-crafting.md section 4.19; Tyler: "scrap the gold sink entirely
--   for it, and charge an arm and a leg for workbench upgrades").
--
-- STATUS: supabase/migration-notes/1502-work-benches.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1501-work-benches-catalogue.generated.sql (the tiers and the tool) and 1500-work-pace-trade-formulas-catalogue.generated.sql
--   (hr_trade_job_bound admits a pace over 1000). It restates nine job bodies whole, each pinned to the text it was cut
--   from, and splices one line into hr_trade_job_quotes, so 1458 and 1470/1471 may replay before it.
--   Applied as ONE transaction by the apply tool; never begin/commit here.
-- ON THE PRE-EA SECURITY LIST (S-144, docs/design/redesign/13-security-list.md): two new gold debits and a price set to 0.
--
-- THE SWITCH: hr_flags 'work_benches', written OFF here. Off: a job is priced, gated, timed and settled exactly as before; the bench verb
--   answers not_open; no answer gains a key. Lit, for every job started from then on:
--   (1) THE FEE IS 0. A job open when it is lit keeps the fee it paid and its refund.
--   (2) A BENCH GATES ITS TRADE'S RECIPES. A recipe opening at trade Level R needs the bench's highest tier that opens at or under R, or it is
--       shut bench_locked {trade, tier, need, price}. A trade with no bench has no gate.
--   (3) A BENCH'S TIER WORKS FASTER. The tier's pace is frozen on the job at its start (trade_jobs.pace) and read by its bound, its roll, its
--       landing and its settle. Trade XP counts worked time, so a faster batch trains no faster.
--   (4) A TOOL A TRADE, FOR THE WHOLE COMPANY. Every settled job adds its worked ms to its trade's tool. A start replaces each tool
--       worn out since the last one (life_ms of work each), in the start's one charge. The first tool is owned. A running job never stops
--       for a tool; only a start is refused, insufficient_gold. A tool is never an item, so none can be sold.
--
-- THE CONTRACT
-- §2 hr_work_town_of(user) -> jsonb   internal. Null while dark; else { trade: { tier, pace, worn_ms, tools, tool_gold } } for every trade that
--    ships: tier null with no bench, tools the ones due, tool_gold their price.
-- §3 A quote carries `work` { tools, tool_gold, gold } while lit, `gold` being all the start takes (fee + tools). hr_trade_job_start keeps its
--    signature: p_fee is that total, compared with the server's and never used.
-- §4 hr_work_view(user) -> jsonb   internal. The jobs read's `work`: { tool: { life_ms, price }, trades, benches: [{ trade, tier, top, pace_pm, level,
--    next: { tier, opens, price, pace_pm, open } }] }.
-- §5 hr_bench_buy(p_slot, p_trade, p_tier, p_price, p_idem) -> the envelope with `charged` and `work` (rule 11). One press, one tier, the next one,
--    from the account purse at the server's price. Refusals: not_signed_in, not_open, bad_slot, bad_idem, bad_trade, bad_tier, bad_quote,
--    rate_limited, no_character, intent_mismatch, bench_complete, bench_out_of_order {next}, rung_locked {trade, level, need}, quote_changed
--    {price}, insufficient_gold {price, purse}.
--
-- CONCURRENCY. The buy: hero -> account sink key -> purse, every account sink verb's order; its key is read again under the locks. The tool: the
--   start holds the hero, then the account DEPOT key, and reads the tools due again under it; a settle takes the same key before it adds wear.
--   So two heroes starting one trade at once pay for one worn tool once: the second finds it replaced and is answered quote_changed.
-- EXPLOIT SURFACE. Gold out only. The client names a trade, a tier, a price and a key; the price is only compared. Stop and start: wear counts
--   worked time, so it is the same in one job or fifty. An empty purse owes its tools until it can pay, and starts nothing in that trade.
-- COST. A lit start reads one small set (nine trades) twice and writes one row; a settle writes one row. Two rows a trade an account at most.
-- ROLLBACK: turn the switch off. To remove it, restore §3's ten bodies from the replay to 1501 and drop §1's tables, §2, §4, §5.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_bench_tiers') is null or to_regprocedure('public.hr_work_tool_price(integer)') is null then
    raise exception 'PRECONDITION: apply 1501-work-benches-catalogue.generated.sql first'; end if;
  if (public.hr_trade_job_bound('meal', 1, 1, false, 0, (select max(pace_pm) from public.hr_bench_tiers), 100, 1000000000000)->>'spent_ms')::bigint
     >= (public.hr_trade_job_bound('meal', 1, 1, false, 0, 1000, 100, 1000000000000)->>'spent_ms')::bigint then
    raise exception 'PRECONDITION: apply 1500-work-pace-trade-formulas-catalogue.generated.sql first (the bound holds a pace at 1000)'; end if;
  if to_regprocedure('public.hr_sink_lock(uuid)') is null or to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null
     or to_regprocedure('public.hr_faction_top_level(uuid)') is null or to_regprocedure('public.hr_trade_level_of(uuid,text)') is null
     or to_regprocedure('public.hr_trade_job_land(integer)') is null or to_regclass('public.hr_account_data_map') is null then
    raise exception 'PRECONDITION: a helper this file calls is absent'; end if;
end $mig$;

-- ── §1 THE SWITCH AND THE STATE ──────────────────────────────────────────────
insert into public.hr_flags (key, enabled, note) values
  ('work_benches', false, '1502-work-benches.sql: jobs with no fee, workbench tiers and tools (09-crafting 4.19). OFF until the Work screen shows them. Off, jobs keep their fee.')
  on conflict (key) do nothing;

create table if not exists public.account_work_benches (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  trade      text        not null check (trade ~ '^[a-z]{1,16}$'),
  tier       int         not null check (tier >= 2),
  updated_at timestamptz not null default now(),
  primary key (user_id, trade)
);
create table if not exists public.account_work_tools (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  trade      text        not null check (trade ~ '^[a-z]{1,16}$'),
  worn_ms    bigint      not null default 0 check (worn_ms >= 0),
  replaced   bigint      not null default 0 check (replaced >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, trade)
);
alter table public.account_work_benches enable row level security;
alter table public.account_work_tools enable row level security;
revoke all on public.account_work_benches, public.account_work_tools from public, anon, authenticated, service_role;
comment on table public.account_work_benches is '1502-work-benches.sql: the tier of each workbench a company bought past its first (hr_bench_buy). No row: tier 1.';
comment on table public.account_work_tools is '1502-work-benches.sql: the work on each trade''s tool since it was last replaced, and how many were bought (hr_trade_job_close, hr_trade_job_start).';

alter table public.trade_jobs add column if not exists pace int not null default 1000 check (pace between 1000 and 10000);
comment on column public.trade_jobs.pace is '1502-work-benches.sql: the work pace in permille its bench gave it at the start; never moved after.';

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_work_benches', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_work_tools', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 WHAT THE COMPANY WORKS WITH (internal) ────────────────────────────────
create or replace function public.hr_work_town_of(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_life bigint; v_price bigint;
begin
  -- WORK-BENCHES (1502-work-benches.sql §2): null while the switch is off, so every reader keeps the old terms.
  if not public.hr_flag_on('work_benches') then return null; end if;
  select t.life_ms into v_life from public.hr_work_tool t;
  v_price := public.hr_work_tool_price(public.hr_faction_top_level(p_user));
  return (
    select jsonb_object_agg(k.trade, jsonb_build_object('tier', b.tier, 'pace', coalesce(b.pace_pm, 1000), 'worn_ms', coalesce(w.worn_ms, 0),
             'tools', coalesce(w.worn_ms, 0) / v_life, 'tool_gold', (coalesce(w.worn_ms, 0) / v_life) * v_price))
      from (select distinct x.trade from public.hr_trade_kinds x where x.ships = 'v030') k
      left join public.account_work_benches a on a.user_id = p_user and a.trade = k.trade
      left join public.hr_bench_tiers b on b.trade = k.trade and b.tier = coalesce(a.tier, 1)
      left join public.account_work_tools w on w.user_id = p_user and w.trade = k.trade);
end $fn$;

-- ── §3 THE JOB BODIES, RESTATED ──────────────────────────────────────────────
-- Nine bodies whole, each the installed text plus the lines under its WORK-BENCHES mark. The pin first: a body that is neither the text they were
-- cut from nor already this file's is another file's newer one, and restating over it would drop that file's work.
do $mig$
declare r record;
begin
  for r in select * from (values
      ('hr_trade_open_of(uuid,integer,text)', 'e18c8f27dffd91d1102525bf9b649f53'),
      ('hr_trade_quotes_of(uuid,integer,text)', '2297cd1731f9c6d9c58b7344caf5ae06'),
      ('hr_trade_job_quote(uuid,integer,text,integer)', '6f4cfdc15a9aaa6f32b0ba44e208280e'),
      ('hr_trade_job_count_quote(integer,text,integer)', '91ba95563c102377ad322e85f72e4167'),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 'eca168538585b5d1709233e4e4d50c8d'),
      ('hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'a1e2700647686146d5f6f73540d21681'),
      ('hr_trade_job_land(integer)', '6e5b52c82f20aa11aa5e221486c0b7b9'),
      ('hr_trade_job_wants_block(uuid,integer)', '028448ee589e07471ec6ac89de16c634'),
      ('hr_trade_jobs_view(uuid,integer)', '5ef4530b993e171810466da8b33db475')
    ) x(sig, was) loop
    if to_regprocedure('public.' || r.sig) is null then raise exception 'PRECONDITION: % is absent', r.sig; end if;
    if not exists (select 1 from pg_proc p where p.oid = to_regprocedure('public.' || r.sig)
                    and (strpos(p.prosrc, 'WORK-BENCHES (1502') > 0 or md5(replace(p.prosrc, chr(13), '')) = r.was)) then
      raise exception 'PIN: % moved since 1502 was cut from it; re-derive §3', r.sig; end if;
  end loop;
end $mig$;

CREATE OR REPLACE FUNCTION public.hr_trade_open_of(p_user uuid, p_slot integer, p_recipe text)
 RETURNS TABLE(recipe_id text, lv integer, cap bigint, stop_at timestamp with time zone, refusal jsonb)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare w jsonb; v_cap bigint; v_used bigint; v_stop timestamptz; v_day jsonb; v_lv jsonb; v_band jsonb; v_w jsonb;
begin
  -- K1 (1073-k1-job-slice.sql, lane/bench-cut-quotes): THE GATES of one recipe, or of every recipe (p_recipe null), in the spec's order.
  -- The hero's own reads are made ONCE here (the work day, its stop, each trade's Level, each band's record), then one statement judges
  -- every recipe asked. The items a recipe owes are one anti-join against hr_items, never a search a recipe: that search, scanning the
  -- whole catalogue 129 times, was 17.5 of a new company's 44.9 ms (MEASURED, the header's COST).
  w := public.hr_work_state(p_user, p_slot);
  if w is null then v_day := jsonb_build_object('ok', false, 'error', 'no_character');
  else
    v_cap := (w->>'base_ms')::bigint + (w->>'extra_ms')::bigint;
    v_used := case when w->>'day' = w->>'today' then (w->>'used_ms')::bigint else 0 end;
    v_stop := public.hr_trade_work_stop(p_user, p_slot, now());
    if v_stop <= now() then
      v_day := jsonb_build_object('ok', false, 'error', 'work_cap', 'left_ms', greatest(0, v_cap - v_used), 'cap_ms', v_cap); end if;
  end if;
  select jsonb_object_agg(t.trade, public.hr_trade_level_of(p_user, t.trade)) into v_lv
    from (select distinct x.trade from public.hr_trade_recipes x where p_recipe is null or x.recipe = p_recipe) t;
  select jsonb_object_agg(b.band::text, public.hr_trade_band_open(p_user, b.band)) into v_band
    from (select distinct x.band from public.hr_trade_recipes x where p_recipe is null or x.recipe = p_recipe) b;
  -- WORK-BENCHES (1502-work-benches.sql): the company's benches; null while dark, and then no gate and no pace
  v_w := public.hr_work_town_of(p_user);
  return query
  with owed as (
    select n.recipe, min(n.item) as item
      from (select x.recipe, x.face as item from public.hr_trade_recipes x where p_recipe is null or x.recipe = p_recipe
            union all
            select x.recipe, e.key from public.hr_trade_recipes x, jsonb_object_keys(x.inputs) e(key) where p_recipe is null or x.recipe = p_recipe) n
     where not exists (select 1 from public.hr_items i where i.item_id = n.item)
     group by n.recipe),
  g as (
    select r.recipe, r.kind, r.rung, l.lv0, coalesce((v_w->r.trade->>'pace')::int, 1000) as pace,
           case when k.ships is distinct from 'v030' then jsonb_build_object('ok', false, 'error', 'bad_recipe', 'why', 'ships_later')
                when o.item is not null then jsonb_build_object('ok', false, 'error', 'bad_recipe', 'why', 'item_owed', 'item_id', o.item)
                when l.lv0 < r.r_level then jsonb_build_object('ok', false, 'error', 'rung_locked', 'trade', r.trade, 'level', l.lv0, 'need', r.r_level)
                when v_w is not null and (v_w->r.trade->>'tier')::int < bn.tier then
                  jsonb_build_object('ok', false, 'error', 'bench_locked', 'trade', r.trade, 'tier', (v_w->r.trade->>'tier')::int, 'need', bn.tier, 'price', bn.price)
                when not (v_band->>(r.band::text))::boolean then jsonb_build_object('ok', false, 'error', 'band_locked', 'band', r.band)
                else v_day end as shut
      from public.hr_trade_recipes r
      left join public.hr_trade_kinds k on k.kind = r.kind
      left join owed o on o.recipe = r.recipe
      left join lateral (select t.tier, t.price from public.hr_bench_tiers t where v_w is not null and t.trade = r.trade and t.opens <= r.r_level
                          order by t.tier desc limit 1) bn on true
     cross join lateral (select (v_lv->>r.trade)::int as lv0) l
     where p_recipe is null or r.recipe = p_recipe)
  /* ONE WORK DAY OF ATTEMPTS at the company's speed: the bound over the day's whole cap, the count unlimited */
  select g.recipe, g.lv0, a.n, v_stop,
         coalesce(g.shut, case when a.n < 1 then jsonb_build_object('ok', false, 'error', 'count_cap', 'count_cap', a.n) end)
    from g
   cross join lateral (select case when g.shut is null then
                         coalesce((public.hr_trade_job_bound(g.kind, g.rung, g.lv0, false, 0, g.pace, 100000, v_cap)->>'attempts')::bigint, 0) end as n) a;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_trade_quotes_of(p_user uuid, p_slot integer, p_recipe text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_purse constant bigint := public.hr_purse_of(p_user); v_stop timestamptz; v_left bigint := 0; v_run bigint := 0;
  -- WORK-BENCHES (1502-work-benches.sql): null while dark
  v_w constant jsonb := public.hr_work_town_of(p_user);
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
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.recipe, 'name', r.name, 'trade', r.trade, 'kind', r.kind, 'band', r.band, 'face', r.face,
             'r_level', r.r_level, 'inputs', r.inputs, 'quote',
             case when g.refusal is not null then g.refusal
                  when t.n < 1 then jsonb_build_object('ok', false, 'error', 'work_cap', 'count_cap', g.cap, 'left_ms', v_run,
                         'need_ms', (public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, pc.n, 1, 1000000000000)->>'spent_ms')::bigint)
                  when n.n < 1 then jsonb_build_object('ok', false, 'error', 'short_inputs', 'count_cap', g.cap)
                  when (v_w->r.trade->>'tool_gold')::bigint > v_purse then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                         'fee', 0, 'work', jsonb_build_object('tools', v_w->r.trade->'tools', 'tool_gold', v_w->r.trade->'tool_gold', 'gold', v_w->r.trade->'tool_gold'))
                  when m.n < 1 then jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'count_cap', g.cap,
                                                       'fee', public.hr_trade_job_fee(r.kind, r.band, 1))
                  else jsonb_build_object('ok', true, 'count', m.n, 'count_cap', g.cap, 'level', g.lv,
                         'fee', m.fee, 'spent_ms', s.ms,
                         'made', (m.n * (case when k.stage = 'gather' then s.y else least(s.y, 1000) end) * greatest(1, r.out) + 500) / 1000,
                         'rule_ms', greatest(0, s.ms - v_left),
                         'ends_at', least(now() + (s.ms * interval '1 millisecond'), g.stop_at))
                       || case when v_w is null then '{}'::jsonb else jsonb_build_object('work', jsonb_build_object('tools', v_w->r.trade->'tools',
                                 'tool_gold', v_w->r.trade->'tool_gold', 'gold', m.fee + (v_w->r.trade->>'tool_gold')::bigint)) end end) order by r.trade, r.band, r.recipe)
      from public.hr_trade_open_of(p_user, p_slot, p_recipe) g
      join public.hr_trade_recipes r on r.recipe = g.recipe_id
      join public.hr_trade_kinds k on k.kind = r.kind and k.ships = 'v030'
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

CREATE OR REPLACE FUNCTION public.hr_trade_job_quote(p_user uuid, p_slot integer, p_recipe text, p_count integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare r public.hr_trade_recipes%rowtype; g record; v_full jsonb; v_one jsonb; v_w jsonb; v_pace int; v_fee bigint;
begin
  -- K1 (1073-k1-job-slice.sql): THE START'S DECISION WITHOUT A WRITE (header §3): the gates (hr_trade_open_of, the list's own), then the
  -- count and its price. Refusals in the spec's order, after `busy`.
  select * into r from public.hr_trade_recipes where recipe = p_recipe;
  if not found then return jsonb_build_object('ok', false, 'error', 'bad_recipe', 'why', 'not_a_recipe'); end if;
  select * into g from public.hr_trade_open_of(p_user, p_slot, p_recipe);
  if g.refusal is not null then return g.refusal; end if;
  /* p_count null: how many the day allows, no count priced */
  if p_count is null then return jsonb_build_object('ok', true, 'level', g.lv, 'count_cap', g.cap, 'stop', g.stop_at); end if;
  if p_count < 1 or p_count > g.cap then
    return jsonb_build_object('ok', false, 'error', 'count_cap', 'count_cap', g.cap); end if;
  -- WORK-BENCHES (1502-work-benches.sql): lit, no fee, the bench's pace and the tools this start replaces
  v_w := public.hr_work_town_of(p_user)->r.trade;
  v_pace := coalesce((v_w->>'pace')::int, 1000);
  v_fee := case when v_w is null then public.hr_trade_job_fee(r.kind, r.band, p_count) else 0 end;
  v_full := public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, v_pace, p_count, 1000000000000);
  v_one := public.hr_trade_job_bound(r.kind, r.rung, g.lv, false, 0, v_pace, 1, 1000000000000);
  return jsonb_build_object('ok', true, 'recipe', r.recipe, 'kind', r.kind, 'trade', r.trade,
    'stage', (select k.stage from public.hr_trade_kinds k where k.kind = r.kind), 'face', r.face, 'band', r.band,
    'rung', r.rung, 'r_level', r.r_level, 'level', g.lv, 'count', p_count, 'count_cap', g.cap, 'fee', v_fee,
    'spent_ms', (v_full->>'spent_ms')::bigint, 'attempt_ms', (v_one->>'spent_ms')::bigint, 'inputs', r.inputs,
    'ends_at', least(now() + ((v_full->>'spent_ms')::bigint * interval '1 millisecond'), g.stop_at))
    || case when v_w is null then '{}'::jsonb else jsonb_build_object('pace', v_pace, 'work', jsonb_build_object('tools', v_w->'tools', 'tool_gold', v_w->'tool_gold',
              'gold', v_fee + (v_w->>'tool_gold')::bigint)) end;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_trade_job_count_quote(p_slot integer, p_recipe text, p_count integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_limit constant int := 30;
  v_uid  uuid := auth.uid();
  v_w    bigint;
  v_row  jsonb;
  v_q    jsonb;
  v_b    jsonb;
  v_n    int;
  v_stop timestamptz;
  v_left bigint := 0;
  v_ms   bigint;
  r      public.hr_trade_recipes%rowtype;
  v_stage text;
begin
  -- JOB-AMOUNT (1128-job-amount.sql): THE CALLER'S OWN HERO'S QUOTE OF ONE RECIPE FOR A PICKED COUNT, clamped to whole tries from 1 to the
  -- list's own count. Every number is the start's own (hr_trade_job_quote), the made goods the list's rule. Never a price: the start prices again.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('trade_jobs') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_recipe is null or p_recipe !~ '^[a-z][a-z0-9_]{1,63}$' then return jsonb_build_object('ok', false, 'error', 'bad_recipe'); end if;
  if p_count is null or p_count < 1 or p_count > 100000 then return jsonb_build_object('ok', false, 'error', 'bad_count'); end if;
  if not public.hr_rate_ok(v_uid, 'trade_quotes', c_limit, interval '1 minute') then
    v_w := public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'trade_quotes') - c_limit);
    if v_w > 0 then
      perform public.hr_record_rejection(v_uid, p_slot, 'trade_quotes', 'rate_limited', jsonb_build_object('limit', c_limit, 'per', '1 minute'), v_w); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- THE LIST'S ROW: its whole quote, or what shuts it (a recipe that does not ship has no row)
  v_row := public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0;
  if v_row is null then return jsonb_build_object('ok', false, 'error', 'bad_recipe'); end if;
  if coalesce(v_row->'quote'->>'ok', 'false') <> 'true' or p_count >= (v_row->'quote'->>'count')::int then
    return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'quote', v_row->'quote'); end if;
  -- A SMALLER COUNT: the start's own decision at it, and the goods it should make by the list's rule
  v_n := p_count;
  v_q := public.hr_trade_job_quote(v_uid, p_slot, p_recipe, v_n);
  if coalesce(v_q->>'ok', 'false') <> 'true' then return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'quote', v_q); end if;
  select * into r from public.hr_trade_recipes where recipe = p_recipe;
  select k.stage into v_stage from public.hr_trade_kinds k where k.kind = r.kind;
  v_b := public.hr_trade_job_bound(r.kind, r.rung, (v_q->>'level')::int, false, 0, 1000, v_n, 1000000000000);
  v_ms := (v_q->>'spent_ms')::bigint;
  v_stop := public.hr_trade_work_stop(v_uid, p_slot, now());
  if v_stop is not null and v_stop > now() then v_left := floor(extract(epoch from (v_stop - now())) * 1000)::bigint; end if;
  return jsonb_build_object('ok', true, 'at', now(), 'recipe', p_recipe, 'quote', jsonb_build_object(
    'ok', true, 'count', v_n, 'count_cap', v_q->'count_cap', 'level', v_q->'level', 'fee', v_q->'fee', 'spent_ms', v_ms,
    'made', (v_n::bigint * (case when v_stage = 'gather' then (v_b->>'yield_pm')::bigint else least((v_b->>'yield_pm')::bigint, 1000) end)
             * greatest(1, r.out) + 500) / 1000,
    'rule_ms', greatest(0, v_ms - v_left), 'ends_at', v_q->'ends_at')
    -- WORK-BENCHES (1502-work-benches.sql): what the start takes with its tools, while lit
    || case when v_q ? 'work' then jsonb_build_object('work', v_q->'work') else '{}'::jsonb end);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_trade_job_start(p_slot integer, p_recipe text, p_count integer, p_fee bigint, p_idem uuid)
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
  v_room bigint;   -- TERMS-AT-START (1129-terms-at-start.sql): the Storage spaces the settle could open
begin
  -- K1 (1073-k1-job-slice.sql): START A KIT-TRADE JOB. The contract and the refusals are this file's header, §4.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trade_jobs') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_recipe is null or p_recipe !~ '^[a-z][a-z0-9_]{1,63}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_recipe', 'why', 'not_a_recipe')); end if;
  if p_count is null or p_count < 1 or p_count > 100000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_count')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'trade_job:' || p_recipe || ':' || p_count || ':' || p_fee;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return jsonb_build_object('ok', true, 'replayed', true, 'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.user_id = v_uid and t.idem = p_idem)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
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
  v_q := public.hr_trade_job_quote(v_uid, p_slot, p_recipe, p_count);
  if v_q->>'error' = 'bad_recipe' then return public.hr_note_rejection(c_verb, p_slot, v_q); end if;
  if v_st.active_kind <> 'idle' or v_h.id is not null
     or exists (select 1 from public.trade_jobs t where t.user_id = v_uid and t.slot = p_slot and t.settled_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'busy',
             'doing', case when v_h.id is not null then 'hunt' when v_st.active_kind <> 'idle' then v_st.active_kind else 'trade_job' end)); end if;
  -- THE PRICE IS THE SERVER'S, HERE, under the hero's lock: the quote the player saw is compared and never used. What it would not take is
  -- refused before anything moves, and the refusal carries the row's fresh quote (header §4b, THE STALE QUOTE).
  if coalesce(v_q->>'ok', 'false') <> 'true' then
    return public.hr_note_rejection(c_verb, p_slot, v_q) || jsonb_build_object('quote', public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0->'quote'); end if;
  v_fee := (v_q->>'fee')::bigint;
  v_tools := coalesce((v_q #>> '{work,tools}')::bigint, 0);
  v_gold := coalesce((v_q #>> '{work,gold}')::bigint, v_fee);
  if v_gold <> p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_gold, 'count', p_count))
      || jsonb_build_object('quote', public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0->'quote'); end if;
  for l in select key as item, value::bigint as per from jsonb_each_text(v_q->'inputs') loop
    v_need := v_need || jsonb_build_object(l.item, l.per * p_count);
  end loop;
  /* TERMS-AT-START (1129-terms-at-start.sql; Security B-2): THE ROOM THE SETTLE WILL NEED, decided here, before anything is taken. The
     settle credits the face's Plain goods and every returned or unattempted set's inputs to the account's Storage; a kind Storage does not
     hold, and no listing keeps room for, takes a space there. Under the account DEPOT key (the house's order: the hero, the depot, the
     purse), so no deposit races the count. */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- the tools due, read again under the depot key: another hero's start may have replaced them, or its job's end worn one out
  if v_q ? 'work' and (public.hr_work_town_of(v_uid) #>> array[v_q->>'trade', 'tools'])::bigint is distinct from v_tools then
    v_q := public.hr_trade_job_quote(v_uid, p_slot, p_recipe, p_count);
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_q #> '{work,gold}', 'count', p_count))
      || jsonb_build_object('quote', public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0->'quote'); end if;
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
                                           'meta', jsonb_build_object('reason', case when v_tools > 0 then 'work_tool' else 'trade_fee' end, 'recipe', p_recipe, 'job', v_job, 'band', (v_q->>'band')::int,
                                                                      'count', p_count, 'fee', v_fee, 'level', (v_q->>'level')::int)
                                                   || case when v_tools > 0 then jsonb_build_object('trade', v_q->>'trade', 'tools', v_tools, 'tool_gold', v_gold - v_fee) else '{}'::jsonb end)));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRJ12', message = 'trade job: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRJ13', message = 'trade job: replayed'; end if;
    -- the tools it paid for are new; work past a tool's life is on the next one
    if v_tools > 0 then
      update public.account_work_tools set worn_ms = worn_ms - v_tools * (select t.life_ms from public.hr_work_tool t), replaced = replaced + v_tools, updated_at = now()
       where user_id = v_uid and trade = v_q->>'trade'; end if;
  exception
    when sqlstate 'HRJ11' then
      return public.hr_note_rejection(c_verb, p_slot, (v_take - 'error' - 'ok') || jsonb_build_object('ok', false, 'error', 'short_inputs'))
        || jsonb_build_object('quote', public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0->'quote');
    when sqlstate 'HRJ12' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then jsonb_build_object('quote', public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0->'quote')
                else '{}'::jsonb end;
    when sqlstate 'HRJ13' then
      return jsonb_build_object('ok', true, 'replayed', true, 'job', (select to_jsonb(t) - 'seed' from public.trade_jobs t where t.user_id = v_uid and t.idem = p_idem));
  end;
  insert into public.trade_jobs (id, user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, pace, started_at, ends_at)
  values (v_job, v_uid, p_slot, p_idem, p_recipe, v_q->>'kind', v_q->>'trade', v_q->>'face', (v_q->>'band')::int, (v_q->>'rung')::int, (v_q->>'level')::int,
          p_count, v_fee, v_q->'inputs', coalesce(v_take->'from', '{}'::jsonb), v_seed, coalesce((v_q->>'pace')::int, 1000), now(), (v_q->>'ends_at')::timestamptz);
  if v_need <> '{}'::jsonb then
    select sum(value::bigint) into v_n from jsonb_each_text(v_need);
    insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, meta)
    values (v_uid, p_slot, v_kind, 'trade_job:' || p_recipe, -v_n, 0,
            jsonb_build_object('reason', 'trade_in', 'recipe', p_recipe, 'job', v_job, 'count', p_count, 'items', v_need, 'took', v_take->'from'));
  end if;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_gold,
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
  v_had jsonb; v_new bigint; v_xp bigint; v_k text;
begin
  -- K1 (1073-k1-job-slice.sql): THE SETTLE (header §3). The caller holds the hero's lock (hr_hunt_lock, or the sweep's try-locks).
  -- MEAL-SET-KIT (1110-meal-set-makes-a-kit.sql): a made set credits hr_trade_recipes.out goods of its face (a meal-line set is an hour of
  -- uses); the result's plain, fine and master are the goods, `sets` the sets made.
  select * into j from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null for update;
  if not found then return null; end if;
  v_stop := public.hr_trade_work_stop(p_user, p_slot, j.started_at);
  v_full := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, j.pace, j.count, 1000000000000);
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
  v_roll := public.hr_trade_roll(j.kind, j.rung, j.level, false, 0, j.pace, j.count, v_ms, j.seed);
  v_b := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, j.pace, j.count, v_ms);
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
  /* THE ACCOUNT DEPOT, after the hero (the house's order), before any Storage row */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));
  -- the goods: Plain to Storage, Fine and Master to the company's stock, each made set its `out` goods
  v_n := ((v_roll->>'plain')::bigint - coalesce((v_had->>'plain')::bigint, 0)) * v_out;
  if v_n > 0 then
    insert into public.account_bank as b (user_id, item_id, qty) values (p_user, j.face, v_n)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  foreach v_q in array array[1, 2] loop
    v_k := case v_q when 1 then 'fine' else 'master' end;
    v_n := ((v_roll->>v_k)::bigint - coalesce((v_had->>v_k)::bigint, 0)) * v_out;
    if v_n > 0 then
      insert into public.company_stock as s (user_id, item_id, quality, qty) values (p_user, j.face, v_q, v_n)
        on conflict (user_id, item_id, quality) do update set qty = s.qty + excluded.qty, updated_at = now();
    end if;
  end loop;
  -- the sets: returned by a yield over 1000, and the unattempted ones, back to Storage
  for l in select key as item, value::bigint as per from jsonb_each_text(j.inputs) order by key loop
    if v_ret > 0 then v_retd := v_retd || jsonb_build_object(l.item, l.per * v_ret); end if;
    if v_unused > 0 then v_refd := v_refd || jsonb_build_object(l.item, l.per * v_unused); end if;
    v_n := l.per * (v_ret + v_unused);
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
    values (p_user, p_slot, v_kind, v_intent, j.face, v_new * v_out, 0, v_new * v_out,
            jsonb_build_object('reason', 'trade_out', 'recipe', j.recipe, 'job', j.id, 'band', j.band,
                               'plain', ((v_roll->>'plain')::bigint - coalesce((v_had->>'plain')::bigint, 0)) * v_out,
                               'fine', ((v_roll->>'fine')::bigint - coalesce((v_had->>'fine')::bigint, 0)) * v_out,
                               'master', ((v_roll->>'master')::bigint - coalesce((v_had->>'master')::bigint, 0)) * v_out, 'sets', v_new, 'out', v_out));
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
             'attempts', (v_roll->>'attempts')::bigint, 'plain', (v_roll->>'plain')::bigint * v_out, 'fine', (v_roll->>'fine')::bigint * v_out,
             'master', (v_roll->>'master')::bigint * v_out, 'sets', v_made, 'out', v_out, 'returned', (v_roll->>'returned')::bigint, 'refunded', v_unused,
             'fee_refund', v_fee_back, 'xp', (v_roll->>'xp')::bigint, 'worked_ms', v_ms,
             /* JOB-TOOK-FROM (1192-job-took-from.sql): the start's take by place (the job's own `took`: the bag first, then Storage),
                and this settle's hand-back and where it put it (every returned or unattempted set goes to the account's Storage) */
             'took', j.took, 'back', jsonb_build_object('storage', v_back));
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
  v_full := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, j.pace, j.count, 1000000000000);
  if v_full is null or v_stop is null then raise exception using errcode = 'HRJ02', message = 'trade job: the catalogue refuses job ' || j.id; end if;
  -- the job's own clock, as the settle reads it: never past its end (its count, or the day's work)
  v_end := greatest(j.started_at, least(now(), j.started_at + ((v_full->>'spent_ms')::bigint * interval '1 millisecond'), v_stop));
  v_ms := floor(extract(epoch from (v_end - j.started_at)) * 1000)::bigint;
  v_b := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, j.pace, j.count, v_ms);
  if (v_b->>'attempts')::bigint <= coalesce((v_had->>'attempts')::bigint, 0) then
    return jsonb_build_object('ok', true, 'landed', null, 'envelope', public.hr_state_of(v_uid, p_slot)); end if;
  -- THE SAME DICE: the settle's roll at this instant is the first part of the settle's roll at the end (one seed, one sequence)
  v_roll := public.hr_trade_roll(j.kind, j.rung, j.level, false, 0, j.pace, j.count, v_ms, j.seed);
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
  -- WORK-BENCHES (1502-work-benches.sql): a running job is bounded at its own pace
  -- ONE-TOWN-WORK (1073-k1-job-slice.sql §5b): the hero's open job would stop at the day's cap with sets left.
  select * into j from public.trade_jobs where user_id = p_user and slot = p_slot and settled_at is null;
  if not found then return false; end if;
  v_full := public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, j.pace, j.count, 1000000000000);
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
    v_full := public.hr_trade_job_bound(v_open.kind, v_open.rung, v_open.level, false, 0, v_open.pace, v_open.count, 1000000000000);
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
                 + coalesce((v_open.landed->>'master')::bigint, 0)) * v_open.out));
  end if;
  return jsonb_build_object(
    'trades', (select coalesce(jsonb_object_agg(t.trade, jsonb_build_object('xp', coalesce(x.xp, 0), 'level', public.hr_trade_level(coalesce(x.xp, 0)))), '{}'::jsonb)
                 from (select distinct trade from public.hr_trade_kinds where ships = 'v030') t
                 left join public.company_trade_xp x on x.user_id = p_user and x.trade_id = t.trade),
    'job', v_job);
end $function$;

-- The jobs read is spliced, one anchored line: 1458-kit-real-hours.sql, on its own branch, edits the same body, so either order keeps both.
do $mig$
declare
  c_at constant text := $o$  return jsonb_build_object('ok', true, 'at', now(), 'until',$o$;
  c_to constant text := $n$  -- WORK-BENCHES (1502-work-benches.sql): lit, `work`: the benches, their next tiers and the tools
  return coalesce((select jsonb_build_object('work', w.v) from (select public.hr_work_view(v_uid) as v) w where w.v is not null), '{}'::jsonb)
      || jsonb_build_object('ok', true, 'at', now(), 'until',$n$;
  v_def text;
begin
  v_def := pg_get_functiondef('public.hr_trade_job_quotes(integer)'::regprocedure);
  if strpos(v_def, 'WORK-BENCHES (1502') > 0 then return; end if;
  if length(v_def) - length(replace(v_def, c_at, '')) <> length(c_at) then raise exception 'PIN: hr_trade_job_quotes no longer holds this line once; re-derive'; end if;
  v_def := replace(v_def, c_at, c_to);
  execute v_def;
end $mig$;

-- ── §4 WHAT THE SCREEN READS (internal) ──────────────────────────────────────
create or replace function public.hr_work_view(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_w constant jsonb := public.hr_work_town_of(p_user);
begin
  -- WORK-BENCHES (1502-work-benches.sql §4): every price here is priced again by the verb that takes it. Null while dark.
  if v_w is null then return null; end if;
  return jsonb_build_object(
    'tool', (select jsonb_build_object('life_ms', t.life_ms, 'price', public.hr_work_tool_price(public.hr_faction_top_level(p_user))) from public.hr_work_tool t),
    'trades', v_w,
    'benches', (
      select jsonb_agg(jsonb_build_object('trade', b.trade, 'tier', b.tier, 'top', b.top, 'pace_pm', (v_w->b.trade->>'pace')::int, 'level', b.lv,
               'next', case when n.tier is not null then jsonb_build_object('tier', n.tier, 'opens', n.opens, 'price', n.price, 'pace_pm', n.pace_pm, 'open', b.lv >= n.opens) end)
               order by b.trade)
        from (select t.trade, max(t.tier) as top, (v_w->t.trade->>'tier')::int as tier, public.hr_trade_level_of(p_user, t.trade) as lv
                from public.hr_bench_tiers t group by t.trade) b
        left join public.hr_bench_tiers n on n.trade = b.trade and n.tier = b.tier + 1));
end $fn$;

-- ── §5 THE BENCH, BOUGHT ─────────────────────────────────────────────────────
create or replace function public.hr_bench_buy(p_slot int, p_trade text, p_tier int, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'bench_buy';
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_b jsonb; v_tier int; v_level int; v_purse bigint; n public.hr_bench_tiers%rowtype;
begin
  -- WORK-BENCHES (1502-work-benches.sql §5): one press, one tier, the next one, at the server's price, from the account purse.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('work_benches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_trade is null or not exists (select 1 from public.hr_bench_tiers t where t.trade = p_trade) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_trade')); end if;
  if p_tier is null or p_tier < 2 or p_tier > 99 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_tier')); end if;
  if p_price is null or p_price < 1 or p_price > 9007199254740991 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE KEY names the trade, the tier and the price, so a key never buys a second tier or a price the player was not shown.
  v_verb := 'work_bench:' || p_trade || ':' || p_tier || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'work', public.hr_work_view(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_sink_lock(v_uid);
  -- A SECOND PRESS OF ONE KEY that waited on those locks answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'work', public.hr_work_view(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE DECISION, under the locks. A refusal a reload would answer differently carries the envelope and the benches.
  select b.tier into v_tier from public.account_work_benches b where b.user_id = v_uid and b.trade = p_trade;
  v_tier := coalesce(v_tier, 1);
  select * into n from public.hr_bench_tiers t where t.trade = p_trade and t.tier = v_tier + 1;
  v_level := public.hr_trade_level_of(v_uid, p_trade);
  v_b := case when n.tier is null then jsonb_build_object('error', 'bench_complete')
              when p_tier <> n.tier then jsonb_build_object('error', 'bench_out_of_order', 'detail', jsonb_build_object('next', n.tier, 'sent', p_tier))
              when v_level < n.opens then jsonb_build_object('error', 'rung_locked', 'trade', p_trade, 'level', v_level, 'need', n.opens)
              when p_price <> n.price then jsonb_build_object('error', 'quote_changed', 'detail', jsonb_build_object('price', n.price, 'sent', p_price)) end;
  if v_b is not null then
    return public.hr_state_of(v_uid, p_slot) || public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false) || v_b)
           || jsonb_build_object('work', public.hr_work_view(v_uid)); end if;
  -- THE CLAIM before the purse moves; the purse last, its row lock held to commit.
  insert into public.player_intents (user_id, intent_id, slot, intent, result) values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true))
    on conflict (user_id, intent_id) do nothing;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'intent_in_flight')); end if;
  v_purse := public.hr_purse_move(v_uid, -n.price, 0);
  if v_purse is null then
    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;
    return public.hr_state_of(v_uid, p_slot) || public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_gold',
             'detail', jsonb_build_object('price', n.price, 'purse', public.hr_purse_of(v_uid)))) || jsonb_build_object('work', public.hr_work_view(v_uid)); end if;
  insert into public.account_work_benches as b (user_id, trade, tier) values (v_uid, p_trade, n.tier)
    on conflict (user_id, trade) do update set tier = excluded.tier, updated_at = now();
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)
  values (v_uid, p_slot, 'shop', v_verb, -n.price, 0, 0, 0, v_purse, 'town_work',
          jsonb_build_object('reason', 'work_bench', 'trade', p_trade, 'tier', n.tier, 'level', v_level, 'hours_pm', n.hours_pm));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  return public.hr_state_of(v_uid, p_slot)
         || jsonb_build_object('charged', jsonb_build_object('trade', p_trade, 'tier', n.tier, 'gold', n.price), 'work', public.hr_work_view(v_uid));
end $fn$;

-- ── §6 GRANTS: the client gets the one verb; everything else owner-only ──────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_work_town_of(uuid)', 'public.hr_work_view(uuid)', 'public.hr_bench_buy(integer,text,integer,bigint,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_bench_buy(integer, text, integer, bigint, uuid) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_bench_buy', 'p_slot integer, p_trade text, p_tier integer, p_price bigint, p_idem uuid', 'authenticated',
   'added 1502-work-benches.sql: the next tier of one workbench, at the server''s price, from the account purse; not_open while hr_flags work_benches is off')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ────────────
-- (a) GRANTS and the verb's definition; no job row is bounded at a typed pace; grant hygiene is quiet.
-- (b) DARK: the verb is not_open, a finished recipe keeps its fee, the read's `work` is null.
-- (c) LIT: that recipe's fee is 0; tier 2 under its trade Level is rung_locked; at Level 21 a Level 21 recipe is bench_locked; a forged price moves
--     nothing; the right press takes exactly the price, journals it once and opens the recipe; its key again takes nothing; a skipped tier is refused.
-- (d) A TOOL: a worn tool is in the start's quote, a start at the old price is quote_changed, the right one takes it once and the tool is new; the
--     job runs at the bench's pace, and its stop puts its worked time on the tool.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000015020001';
  k   constant text := '000000c1-0000-4000-b000-00001502';
  v jsonb; q jsonb; r public.hr_trade_recipes%rowtype; v_price bigint; v_tool bigint; v_life bigint; v_g bigint; v_ms bigint; v_txt text;
begin
  if has_function_privilege('anon', 'public.hr_bench_buy(integer,text,integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_bench_buy(integer,text,integer,bigint,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_work_town_of(uuid)', 'execute') or has_function_privilege('authenticated', 'public.hr_work_view(uuid)', 'execute')
     or has_table_privilege('authenticated', 'public.account_work_benches', 'select') or has_table_privilege('anon', 'public.account_work_tools', 'select') then
    raise exception 'VERIFY(a): a client role holds a wrong grant'; end if;
  if not (select p.prosecdef and p.proconfig::text like '%search_path%' from pg_proc p where p.oid = 'public.hr_bench_buy(integer,text,integer,bigint,uuid)'::regprocedure) then
    raise exception 'VERIFY(a): hr_bench_buy is not SECURITY DEFINER with a pinned search_path'; end if;
  select string_agg(p.proname, ', ') into v_txt from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ '[a-z_]+\.level, false, 0, 1000,';
  if v_txt is not null then raise exception 'VERIFY(a): % bounds a job row at a typed pace', v_txt; end if;
  perform public.hr_assert_grant_hygiene(true);

  update public.hr_flags set enabled = true where key = 'trade_jobs';
  update public.hr_flags set enabled = false where key in ('work_benches', 'beta_premium');
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1502 §7 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  select x.* into r from public.hr_trade_recipes x join public.hr_trade_kinds d on d.kind = x.kind where x.trade = 'cooking' and d.final and x.r_level between 21 and 40 order by x.r_level, x.recipe limit 1;
  if r.recipe is null then raise exception 'VERIFY-harness: no Cooking recipe opens on tier 2'; end if;
  select t.price into v_price from public.hr_bench_tiers t where t.trade = 'cooking' and t.tier = 2;
  select t.life_ms into v_life from public.hr_work_tool t;
  insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select c_u, 0, b.hunt_id, 1, 10 from public.hr_trade_ground_bands b
    on conflict (user_id, slot, hunt_id) do update set danger_held = 10;
  insert into public.account_bank (user_id, item_id, qty) select c_u, e.key, 100000 from jsonb_object_keys(r.inputs) e(key) on conflict (user_id, item_id) do update set qty = 100000;
  insert into public.company_trade_xp (user_id, trade_id, xp) values (c_u, 'cooking', (select x.xp from public.hr_trade_xp x where x.level = 20))
    on conflict (user_id, trade_id) do update set xp = excluded.xp;
  insert into public.account_wallet as w (user_id, gold) values (c_u, 2 * v_price + 1000000) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();

  -- (b)
  v := public.hr_bench_buy(0, 'cooking', 2, v_price, (k || '0001')::uuid);
  q := public.hr_trade_job_quote(c_u, 0, 'meal_b0', 1);
  if v->>'error' is distinct from 'not_open' then raise exception 'VERIFY(b): dark, the press answered %', v; end if;
  if coalesce((q->>'fee')::bigint, 0) <= 0 or q ? 'work' or public.hr_work_view(c_u) is not null then raise exception 'VERIFY(b): dark, the quote reads %', q; end if;

  -- (c)
  update public.hr_flags set enabled = true where key = 'work_benches';
  q := public.hr_trade_job_quote(c_u, 0, 'meal_b0', 1);
  if (q->>'fee')::bigint is distinct from 0 or (q #>> '{work,gold}')::bigint is distinct from 0 then raise exception 'VERIFY(c): lit, the quote reads %', q; end if;
  v := public.hr_bench_buy(0, 'cooking', 2, v_price, (k || '0002')::uuid);
  if v->>'error' is distinct from 'rung_locked' then raise exception 'VERIFY(c): tier 2 at Cooking 20 answered %', v->'error'; end if;
  update public.company_trade_xp set xp = (select x.xp from public.hr_trade_xp x where x.level = r.r_level) where user_id = c_u and trade_id = 'cooking';
  q := public.hr_trade_job_quote(c_u, 0, r.recipe, 1);
  if q->>'error' is distinct from 'bench_locked' or (q->>'need')::int <> 2 then raise exception 'VERIFY(c): % on tier 1 reads %', r.recipe, q; end if;
  select gold into v_g from public.account_wallet where user_id = c_u;
  v := public.hr_bench_buy(0, 'cooking', 2, 1, (k || '0003')::uuid);
  if v->>'error' is distinct from 'quote_changed' or (select gold from public.account_wallet where user_id = c_u) <> v_g then raise exception 'VERIFY(c): a forged price answered %', v->'error'; end if;
  v := public.hr_bench_buy(0, 'cooking', 3, v_price, (k || '0004')::uuid);
  if v->>'error' is distinct from 'bench_out_of_order' then raise exception 'VERIFY(c): a skipped tier answered %', v->'error'; end if;
  v := public.hr_bench_buy(0, 'cooking', 2, v_price, (k || '0005')::uuid);
  if coalesce(v->>'ok', 'false') <> 'true' or (v #>> '{charged,gold}')::bigint is distinct from v_price then raise exception 'VERIFY(c): the press answered %', v->'error'; end if;
  v := public.hr_bench_buy(0, 'cooking', 2, v_price, (k || '0005')::uuid);
  if v->>'replayed' is distinct from 'true' or (select gold from public.account_wallet where user_id = c_u) <> v_g - v_price
     or (select count(*) from public.player_ledger where user_id = c_u and intent like 'work\_bench:%' and gold = -v_price and gold_kind = 'town_work') <> 1 then
    raise exception 'VERIFY(c): the key again answered %, or the price moved more than once', v->'error'; end if;
  q := public.hr_trade_job_quote(c_u, 0, r.recipe, 2);
  if coalesce(q->>'ok', 'false') <> 'true' or (q->>'pace')::int <> 1050 then raise exception 'VERIFY(c): on tier 2 % reads %', r.recipe, q; end if;

  -- (d)
  insert into public.account_work_tools (user_id, trade, worn_ms) values (c_u, 'cooking', v_life + 7);
  v_tool := public.hr_work_tool_price(public.hr_faction_top_level(c_u));
  select gold into v_g from public.account_wallet where user_id = c_u;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_trade_job_start(0, r.recipe, 2, 0, (k || '0006')::uuid);
  if v->>'error' is distinct from 'quote_changed' or (v->>'fee')::bigint is distinct from v_tool then raise exception 'VERIFY(d): a start at the old price answered %', v; end if;
  v := public.hr_trade_job_start(0, r.recipe, 2, v_tool, (k || '0007')::uuid);
  if coalesce(v->>'ok', 'false') <> 'true' or (select gold from public.account_wallet where user_id = c_u) <> v_g - v_tool
     or (select worn_ms from public.account_work_tools where user_id = c_u and trade = 'cooking') <> 7
     or (select pace from public.trade_jobs where user_id = c_u and settled_at is null) <> 1050 or (select fee from public.trade_jobs where user_id = c_u and settled_at is null) <> 0 then
    raise exception 'VERIFY(d): the start with a worn tool answered %', v - 'envelope'; end if;
  update public.trade_jobs set started_at = started_at - interval '1 minute', ends_at = ends_at - interval '1 minute' where user_id = c_u and settled_at is null;
  v := public.hr_trade_job_end(0, true, (k || '0008')::uuid);
  select (result->>'worked_ms')::bigint into v_ms from public.trade_jobs where user_id = c_u order by started_at desc limit 1;
  if coalesce(v->>'ok', 'false') <> 'true' or coalesce(v_ms, 0) <= 0 or (select worn_ms from public.account_work_tools where user_id = c_u and trade = 'cooking') <> 7 + v_ms
     or (select gold from public.account_wallet where user_id = c_u) <> v_g - v_tool then
    raise exception 'VERIFY(d): the stop answered % with % ms worked', v - 'envelope', v_ms; end if;

  raise exception 'WORK-BENCHES-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'WORK-BENCHES-PROBE-ROLLBACK' then raise; end if;
end $chk$;
