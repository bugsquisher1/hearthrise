-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1693-tool-fittings.sql — A TRADE'S TOOL TAKES A FITTING THE PLAYER CHOOSES, DARK
--   (claude/project-thread-exm6eo, 2026-12-23; docs/design/redesign/09-crafting.md section 4.22; the owner: "Build all of it, in order").
--
-- STATUS: supabase/migration-notes/1693-tool-fittings.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1645-work-amounts.sql, 1676-bench-goods.sql, 1681-work-switch-marker.sql and 1689-work-row-each.sql (the bodies it restates and splices), 1690 (the items), 1691 (their recipes, and a
--   pace over 1200) and 1692 (hr_work_fits). Applied as ONE transaction by the apply tool; never begin/commit here.
-- ON THE PRE-EA SECURITY LIST (S-231, docs/design/redesign/13-security-list.md): it takes an item out of Storage and raises a job's goods and XP.
--
-- WHY. A tool was one item a trade with nothing to decide. A fitting is the choice: Quick (faster), Precise (fewer failed batches) or Keen (more
--   trade XP). Each is best at another job, and each is made from the common part of another hunting ground.
-- WHAT, under 1502's switch hr_flags 'work_benches' (off: nothing here is read, and the verb answers not_open):
--   (1) THE CHOICE is one fitting a trade, or none, kept on account_work_tools.fit and changed at any time (hr_work_fit_set). It costs nothing.
--   (2) THE TIME LEFT is one pool a kind for the whole company (account_work_fits.left_ms), whichever trades and heroes use it.
--   (3) A START of that trade has the fitting while any time is left on it. When none is, the start takes fresh ones from Storage. When Storage has
--       too few the job starts without one, at the plain terms: a choice never blocks work. A fitting that would give a recipe nothing (Precise on
--       a job that never fails) stays off it too, and loses no time.
--   (4) THE JOB KEEPS ITS TERMS. Its pace, added success and XP are frozen on its row, and its planned time leaves the pool at the start, so
--       heroes working at once each pay for theirs. The settle hands back the time it did not work.
--   Only Storage is read, as for a tool: a fitting is the whole company's.
--
-- THE CONTRACT
-- §2 hr_work_town_of(user): each trade's `pace` is now its bench's times its fitting's; `bench_pace` is the bench's alone; `yield` and `xp` the
--    fitting's; `fit` null or { id, on, take, left_ms, stock }: on false means chosen and none left.
-- §2 hr_work_fit_yield(trade's terms, level, recipe level) -> int   internal. The success it adds to one recipe: never past the last failed batch.
-- §2 hr_work_fit_for(trade's terms, level, recipe level) -> jsonb    internal. `fit` for one recipe: off and `idle` where it would give nothing.
-- §3 hr_trade_order_bound and hr_trade_order_roll gain a last argument, the success added. A job's bound without it stays, for a reader of its
--    time or its XP: the success added moves neither.
-- §4 a quote's `work` gains `fit`, and `made` counts its success. A shut row's `each` (1689) gives the XP with it. The client still sends the gold only.
-- §5 hr_work_fit_set(slot, trade, fit or null) -> the envelope + { work }   the client's one new verb. Refusals: not_open, bad_slot, bad_trade,
--    bad_fit, rate_limited, no_character.
--
-- CONCURRENCY. The fitting a start would use is read again, taken and charged under the account depot key the start already holds. A stack that
--   left Storage in between rolls the whole charge back and answers quote_changed, as for a made tool. The settle writes the pool under the same key.
-- EXPLOIT SURFACE. The client names a trade and a fitting, never an amount. An item goes out, journalled work_fit, and buys work_fits.life_ms of
--   terms. A pool may end one start under 0 (a tool's own rule: work past its life is on the next one), and then no start has that fitting until
--   whole new ones have paid it back. Stopping a job returns only time it did not work. XP and goods are bounded by the job's own row.
-- ROLLBACK: turn the switch off. To remove it, restore the bodies from the replay to 1689 and drop the verb, hr_work_fit_yield, hr_work_fit_for, the columns and the table.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
declare r record;
begin
  if to_regclass('public.hr_work_fits') is null then raise exception 'PRECONDITION: apply 1692-tool-fittings-catalogue.generated.sql first'; end if;
  if to_regprocedure('public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)') is null then raise exception 'PRECONDITION: apply 1645-work-amounts.sql first'; end if;
  if (public.hr_trade_job_bound('ore', 1, 1, false, 0, 1320, 1000, 1000000000000)->>'spent_ms')::bigint
     >= (public.hr_trade_job_bound('ore', 1, 1, false, 0, 1200, 1000, 1000000000000)->>'spent_ms')::bigint then
    raise exception 'PRECONDITION: a job cannot pass a pace of 1200 (apply 1691-tool-fittings-trade-formulas-catalogue.generated.sql first)'; end if;
  -- the bodies restated whole are 1523's, 1645's and 1676's, or this file's own: another file's change is never overwritten blind
  for r in select p.oid::regprocedure::text as sig, md5(replace(p.prosrc, chr(13), '')) as m, strpos(p.prosrc, 'TOOL-FITTINGS (1693') > 0 as mine
             from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('hr_work_town_of', 'hr_work_view', 'hr_trade_order_bound', 'hr_trade_order_roll', 'hr_trade_job_quote') loop
    if not r.mine and r.m <> all (array['21e74f25c2d9242b9c33a6b497b96f4d', 'b51b98cc66cf8aba55f391c67ad5160d', 'b46a55a9912a13b98aa5727c570e9de7', '6193d6834f008b9c7068437a2d8ad1d8', '2c654065c154a71d9fbbdcc1a3056a67']) then
      raise exception 'PIN: % moved since 1693 was cut from it; re-derive it', r.sig; end if;
  end loop;
end $mig$;

-- ── §1 THE CHOICE, THE TIME LEFT, AND A JOB'S OWN TERMS ─────────────────────
alter table public.account_work_tools add column if not exists fit text check (fit ~ '^[a-z]{1,16}$');
comment on column public.account_work_tools.fit is '1693-tool-fittings.sql: the fitting the player chose for this trade''s tool (hr_work_fits). Null: none.';

create table if not exists public.account_work_fits (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  fit        text        not null check (fit ~ '^[a-z]{1,16}$'),
  left_ms    bigint      not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, fit)
);
alter table public.account_work_fits enable row level security;
revoke all on public.account_work_fits from public, anon, authenticated, service_role;
comment on table public.account_work_fits is '1693-tool-fittings.sql: the work-ms left on each kind of fitting a company has in use (hr_trade_job_begin, hr_trade_job_close). Under 0: owed by the next ones.';

alter table public.trade_jobs add column if not exists fit text check (fit ~ '^[a-z]{1,16}$');
alter table public.trade_jobs add column if not exists yield_pm int not null default 0 check (yield_pm between 0 and 1000);
alter table public.trade_jobs add column if not exists xp_pm int not null default 1000 check (xp_pm between 1000 and 2000);
alter table public.trade_jobs add column if not exists fit_ms bigint not null default 0 check (fit_ms >= 0);
comment on column public.trade_jobs.fit is '1693-tool-fittings.sql: the fitting this job started with, null for none; never moved after.';
comment on column public.trade_jobs.yield_pm is '1693-tool-fittings.sql: the success in permille its fitting adds; never moved after.';
comment on column public.trade_jobs.xp_pm is '1693-tool-fittings.sql: the trade XP in permille its fitting earns; never moved after.';
comment on column public.trade_jobs.fit_ms is '1693-tool-fittings.sql: the work-ms its start took off the fitting''s pool; the settle hands back what was not worked.';

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_work_fits', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 WHAT THE COMPANY WORKS WITH (internal), RESTATED WHOLE ───────────────
create or replace function public.hr_work_town_of(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_life bigint; v_price bigint;
begin
  -- WORK-BENCHES (1502-work-benches.sql §2): null while the switch is off, so every reader keeps the old terms.
  -- WORK-TOOLS (1523-work-tools.sql §2): made tools in Storage go into use before one is bought.
  -- TOOL-FITTINGS (1693-tool-fittings.sql §2): the fitting chosen for a trade is on while time is left on it or Storage holds the ones it owes.
  if not public.hr_flag_on('work_benches') then return null; end if;
  select t.life_ms into v_life from public.hr_work_tool t;
  v_price := public.hr_work_tool_price(public.hr_faction_top_level(p_user));
  return (
    select jsonb_object_agg(k.trade, jsonb_build_object('tier', b.tier, 'pace', coalesce(b.pace_pm, 1000) * case when u.on_ then f.pace_pm else 1000 end / 1000,
             'bench_pace', coalesce(b.pace_pm, 1000), 'yield', case when u.on_ then f.yield_pm else 0 end, 'xp', case when u.on_ then f.xp_pm else 1000 end,
             'fit', case when f.fit is not null then jsonb_build_object('id', f.fit, 'on', u.on_, 'take', case when u.on_ then u.take else 0 end,
                                                                        'left_ms', greatest(0, u.left_ms), 'stock', u.stock) end,
             'worn_ms', coalesce(w.worn_ms, 0),
             'life_ms', coalesce(w.life_ms, v_life), 'stock', coalesce(s.qty, 0), 'tools', d.made + d.bought, 'made', d.made, 'tool_gold', d.bought * v_price))
      from (select distinct x.trade from public.hr_trade_kinds x where x.ships = 'v030') k
      left join public.hr_trade_tools i on i.trade = k.trade
      left join public.account_work_benches a on a.user_id = p_user and a.trade = k.trade
      left join public.hr_bench_tiers b on b.trade = k.trade and b.tier = coalesce(a.tier, 1)
      left join public.account_work_tools w on w.user_id = p_user and w.trade = k.trade
      left join public.account_bank s on s.user_id = p_user and s.item_id = i.item_id
      left join public.hr_work_fits f on f.fit = w.fit
      left join public.account_work_fits l on l.user_id = p_user and l.fit = f.fit
      left join public.account_bank z on z.user_id = p_user and z.item_id = f.item_id
     cross join lateral (select n.left_ms, n.stock, n.take, f.fit is not null and n.stock >= n.take as on_
                           from (select coalesce(l.left_ms, 0) as left_ms, coalesce(z.qty, 0) as stock,
                                        case when coalesce(l.left_ms, 0) > 0 then 0 else -coalesce(l.left_ms, 0) / f.life_ms + 1 end as take) n) u
     cross join lateral public.hr_work_tools_due(coalesce(w.worn_ms, 0), coalesce(w.life_ms, v_life), v_life, coalesce(i.life_ms, v_life), coalesce(s.qty, 0)) d);
end $fn$;

create or replace function public.hr_work_fit_yield(p_work jsonb, p_level int, p_r_level int)
returns int language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TOOL-FITTINGS (1693-tool-fittings.sql §2): the success a trade's fitting adds to a recipe of Level p_r_level, no more than the batches that would fail.
  return least(coalesce((p_work->>'yield')::int, 0), greatest(0, 1000 - coalesce(public.hr_trade_yield_pm(p_level, p_r_level, false, 0), 1000)));
end $fn$;

create or replace function public.hr_work_fit_for(p_work jsonb, p_level int, p_r_level int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TOOL-FITTINGS (1693-tool-fittings.sql §2): a trade's fitting on one recipe. One that would give it nothing (Precise on a job that never fails) stays
  -- off, `idle`: the start takes none and no time leaves it.
  return case when coalesce((p_work #>> '{fit,on}')::boolean, false) and p_work->'pace' = p_work->'bench_pace' and (p_work->>'xp')::int = 1000
                   and public.hr_work_fit_yield(p_work, p_level, p_r_level) = 0
              then (p_work->'fit') || '{"on": false, "take": 0, "idle": true}'::jsonb else p_work->'fit' end;
end $fn$;

create or replace function public.hr_work_view(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_w constant jsonb := public.hr_work_town_of(p_user);
begin
  -- WORK-BENCHES (1502-work-benches.sql §4; its tools 1523; the goods 1676-bench-goods.sql): every price here is priced again by the verb that takes it. Null while dark.
  if v_w is null then return null; end if;
  -- WORK-TOOLS (1523-work-tools.sql): a made tool's life, and each trade's stock of them
  -- TOOL-FITTINGS (1693-tool-fittings.sql): every fitting, what it does, the time left on it and Storage's stock; a bench's own pace is `bench_pace`
  return jsonb_build_object(
    'tool', (select jsonb_build_object('life_ms', t.life_ms, 'made_life_ms', (select max(m.life_ms) from public.hr_trade_tools m), 'price', public.hr_work_tool_price(public.hr_faction_top_level(p_user))) from public.hr_work_tool t),
    'fits', (select coalesce(jsonb_agg(jsonb_build_object('id', f.fit, 'item', f.item_id, 'life_ms', f.life_ms, 'pace_pm', f.pace_pm, 'yield_pm', f.yield_pm, 'xp_pm', f.xp_pm,
                               'left_ms', greatest(0, coalesce(l.left_ms, 0)), 'stock', coalesce(z.qty, 0)) order by f.seq), '[]'::jsonb)
               from public.hr_work_fits f
               left join public.account_work_fits l on l.user_id = p_user and l.fit = f.fit
               left join public.account_bank z on z.user_id = p_user and z.item_id = f.item_id),
    'trades', v_w,
    'benches', (
      select jsonb_agg(jsonb_build_object('trade', b.trade, 'tier', b.tier, 'top', b.top, 'pace_pm', (v_w->b.trade->>'bench_pace')::int, 'level', b.lv,
               'next', case when n.tier is not null then jsonb_build_object('tier', n.tier, 'opens', n.opens, 'price', n.price, 'goods', n.goods, 'pace_pm', n.pace_pm, 'open', b.lv >= n.opens) end,
               'later', (select coalesce(jsonb_agg(jsonb_build_object('tier', l.tier, 'opens', l.opens, 'price', l.price, 'goods', l.goods, 'pace_pm', l.pace_pm) order by l.tier), '[]'::jsonb)
                           from public.hr_bench_tiers l where l.trade = b.trade and l.tier > b.tier + 1))
               order by b.trade)
        from (select t.trade, max(t.tier) as top, (v_w->t.trade->>'tier')::int as tier, public.hr_trade_level_of(p_user, t.trade) as lv
                from public.hr_bench_tiers t group by t.trade) b
        left join public.hr_bench_tiers n on n.trade = b.trade and n.tier = b.tier + 1));
end $fn$;

-- ── §3 THE BOUND AND THE ROLL OF A JOB WITH ADDED SUCCESS, RESTATED WHOLE ────
-- A new last argument makes a new function. The old roll goes, so no settle can make a job's goods without its success; the old bound is the new one at
-- none, for a reader of a job's time or XP. No default: a call must never fit both.
drop function if exists public.hr_trade_order_roll(text, int, int, int, int, int, int, bigint, bigint);
create or replace function public.hr_trade_order_bound(p_kind text, p_rung int, p_level int, p_pace int, p_count int, p_tail int, p_out int, p_elapsed_ms bigint, p_yield int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_all jsonb; v_spent bigint;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): hr_trade_job_bound of a job whose last batch is p_tail of p_out goods. The bound at one attempt a
  -- good, over a batch's goods, is the short job's time: ceil(ceil(x) / out) is ceil(x / out).
  -- TOOL-FITTINGS (1693-tool-fittings.sql §3): p_yield is the success the job's fitting adds.
  if coalesce(p_tail, 0) = 0 or p_count < 1 then return public.hr_trade_job_bound(p_kind, p_rung, p_level, false, p_yield, p_pace, p_count, p_elapsed_ms); end if;
  v_all := public.hr_trade_job_bound(p_kind, p_rung, p_level, false, p_yield, p_pace, (p_count - 1) * p_out + p_tail, 1000000000000000);
  if v_all is null then return null; end if;
  v_spent := ((v_all->>'spent_ms')::bigint + p_out - 1) / p_out;
  -- the short batch is not over yet: the whole ones, as ever
  if coalesce(p_elapsed_ms, 0) < v_spent then
    return public.hr_trade_job_bound(p_kind, p_rung, p_level, false, p_yield, p_pace, p_count - 1, p_elapsed_ms); end if;
  return public.hr_trade_job_bound(p_kind, p_rung, p_level, false, p_yield, p_pace, p_count, 1000000000000000)
    || jsonb_build_object('spent_ms', v_spent, 'xp', (v_spent * public.hr_trade_xp_pm(p_level, (select 1 + (p_rung - 1) * c.rung_span from public.hr_trade_levers c))) / 1000000);
end $fn$;

create or replace function public.hr_trade_order_bound(p_kind text, p_rung int, p_level int, p_pace int, p_count int, p_tail int, p_out int, p_elapsed_ms bigint)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TOOL-FITTINGS (1693-tool-fittings.sql §3): WORK-AMOUNTS' bound with no success added: a job's time and XP, which none moves
  return public.hr_trade_order_bound(p_kind, p_rung, p_level, p_pace, p_count, p_tail, p_out, p_elapsed_ms, 0);
end $fn$;

create or replace function public.hr_trade_order_roll(p_kind text, p_rung int, p_level int, p_pace int, p_count int, p_tail int, p_out int, p_elapsed_ms bigint, p_seed bigint, p_yield int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare b jsonb; r jsonb; w jsonb; v_n int;
begin
  -- WORK-AMOUNTS (1645-work-amounts.sql): hr_trade_roll with the short batch on its own die, the next of the seed's. `last` is what that one batch
  -- did (the same dice rolled with and without it), so the settle knows which of its batches was short.
  -- TOOL-FITTINGS (1693-tool-fittings.sql §3): p_yield is the success the job's fitting adds.
  if coalesce(p_tail, 0) = 0 then return public.hr_trade_roll(p_kind, p_rung, p_level, false, p_yield, p_pace, p_count, p_elapsed_ms, p_seed); end if;
  b := public.hr_trade_order_bound(p_kind, p_rung, p_level, p_pace, p_count, p_tail, p_out, p_elapsed_ms, p_yield);
  if b is null then return null; end if;
  v_n := (b->>'attempts')::int;
  r := public.hr_trade_roll(p_kind, p_rung, p_level, false, p_yield, p_pace, v_n, 1000000000000000, p_seed) || jsonb_build_object('spent_ms', b->'spent_ms', 'xp', b->'xp');
  if v_n < p_count then return r; end if;
  w := public.hr_trade_roll(p_kind, p_rung, p_level, false, p_yield, p_pace, v_n - 1, 1000000000000000, p_seed);
  return r || jsonb_build_object('last', (select jsonb_object_agg(k, (r->>k)::bigint - (w->>k)::bigint) from unnest(array['plain', 'fine', 'master', 'returned']) k));
end $fn$;

-- the start's decision: 1523 had patched it already, so it is written out whole (tests/patch-chain-guard.mjs)
create or replace function public.hr_trade_job_quote(p_user uuid, p_slot int, p_recipe text, p_count int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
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
  -- WORK-TOOLS (1523-work-tools.sql): `made` of them come from Storage
  -- TOOL-FITTINGS (1693-tool-fittings.sql): `fit_yield` and `fit_xp` are what its fitting gives this recipe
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
    || case when v_w is null then '{}'::jsonb else jsonb_build_object('pace', v_pace, 'fit_yield', public.hr_work_fit_yield(v_w, g.lv, r.r_level), 'fit_xp', v_w->'xp', 'work', jsonb_build_object('tools', v_w->'tools', 'made', v_w->'made', 'fit', public.hr_work_fit_for(v_w, g.lv, r.r_level), 'tool_gold', v_w->'tool_gold',
              'gold', v_fee + (v_w->>'tool_gold')::bigint)) end;
end $fn$;

-- ── §4 THE JOB BODIES, SPLICED ───────────────────────────────────────────────
-- (function, times, the text that is there, the text that replaces it). A body already carrying the mark is this file's own and is left alone; any
-- other must hold each text exactly that often, so an edit of 1645 stops this file instead of being dropped by it.
do $mig$
declare r record; v_def text; v_sig text;
begin
  foreach v_sig in array array['public.hr_trade_quotes_of(uuid,integer,text)', 'public.hr_trade_order_row(uuid,integer,text,integer,jsonb,bigint,bigint,bigint,timestamptz,jsonb,bigint)',
                                   'public.hr_trade_order_decide(uuid,integer,text,bigint)',
                                   'public.hr_trade_job_count_quote(integer,text,integer)', 'public.hr_trade_job_begin(integer,text,integer,bigint,bigint,uuid)',
                                   'public.hr_trade_job_close(uuid,integer,timestamptz,boolean)', 'public.hr_trade_job_land(integer)', 'public.hr_trade_jobs_view(uuid,integer)'] loop
    v_def := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
    continue when strpos(v_def, 'TOOL-FITTINGS (1693') > 0;
    for r in select * from (values
      -- the list
      ('hr_trade_quotes_of', 1, $o$  v_w constant jsonb := public.hr_work_town_of(p_user);
$o$, $n$  -- TOOL-FITTINGS (1693-tool-fittings.sql): `fit` is the fitting its start would have; `made` counts the success it adds
  v_w constant jsonb := public.hr_work_town_of(p_user);
$n$),
      ('hr_trade_quotes_of', 2, $o$'made', v_w->r.trade->'made',$o$, $n$'made', v_w->r.trade->'made', 'fit', public.hr_work_fit_for(v_w->r.trade, g.lv, r.r_level),$n$),
      ('hr_trade_quotes_of', 1, $o$g.lv, false, 0, pc.n, m.n::int,$o$, $n$g.lv, false, public.hr_work_fit_yield(v_w->r.trade, g.lv, r.r_level), pc.n, m.n::int,$n$),
      -- ...and what one lot of a shut row would take and give (1689): the fitting's pace is in the workstation's, its XP goes on here.
      -- `offset 0`: a row's each is worked out once (merged into the select above it, it ran twice a row)
      ('hr_trade_quotes_of', 1, $o$             public.hr_trade_row_each(p_user, p_slot, z.kind, z.rung, z.r_level, z.out, z.inputs, z.lv, z.pace, v_w is null)) end$o$,
       $n$             (select e.j || jsonb_build_object('xp', (e.j->>'xp')::bigint * coalesce((v_w->z.trade->>'xp')::int, 1000) / 1000)
                from (select public.hr_trade_row_each(p_user, p_slot, z.kind, z.rung, z.r_level, z.out, z.inputs, z.lv, z.pace, v_w is null) as j offset 0) e)) end$n$),
      ('hr_trade_order_row', 1, $o$  if p_shut is not null then return p_shut; end if;
$o$, $n$  -- TOOL-FITTINGS (1693-tool-fittings.sql): `made` counts the success its trade's fitting adds
  if p_shut is not null then return p_shut; end if;
$n$),
      ('hr_trade_order_row', 1, $o$'made', p_work->'made',$o$, $n$'made', p_work->'made', 'fit', public.hr_work_fit_for(p_work, p_level, r.r_level),$n$),
      ('hr_trade_order_row', 1, $o$(v_max % v_out)::int, v_out, 1000000000000);$o$, $n$(v_max % v_out)::int, v_out, 1000000000000, public.hr_work_fit_yield(p_work, p_level, r.r_level));$n$),
      -- the start's decision by amount
      ('hr_trade_order_decide', 1, $o$  q := public.hr_trade_job_quote(p_user, p_slot, p_recipe, 1);
$o$, $n$  -- TOOL-FITTINGS (1693-tool-fittings.sql): `made` counts the success its fitting adds
  q := public.hr_trade_job_quote(p_user, p_slot, p_recipe, 1);
$n$),
      ('hr_trade_order_decide', 1, $o$v_n, v_tail, v_out, 1000000000000);$o$, $n$v_n, v_tail, v_out, 1000000000000, coalesce((q->>'fit_yield')::int, 0));$n$),
      ('hr_trade_job_count_quote', 1, $o$  v_b := public.hr_trade_job_bound(r.kind, r.rung, (v_q->>'level')::int, false, 0, 1000,$o$,
       $n$  -- TOOL-FITTINGS (1693-tool-fittings.sql): `made` counts the success its fitting adds
  v_b := public.hr_trade_job_bound(r.kind, r.rung, (v_q->>'level')::int, false, coalesce((v_q->>'fit_yield')::int, 0), 1000,$n$),
      -- the start: the fitting read again with the tools, fresh ones taken inside the charge, the job's planned time off its pool
      ('hr_trade_job_begin', 1, $o$  v_made bigint; v_tool text; v_due record;
$o$, $n$  v_made bigint; v_tool text; v_due record;
  -- TOOL-FITTINGS (1693-tool-fittings.sql): the fitting it starts with, its row, and how many fresh ones leave Storage
  v_fit jsonb; v_f public.hr_work_fits%rowtype; v_fresh bigint;
$n$),
      ('hr_trade_job_begin', 1, $o$(select row(t.w->'tools', t.w->'made', t.w->'tool_gold') from$o$,
       $n$(select row(t.w->'tools', t.w->'made', t.w->'tool_gold', t.w #> '{fit,id}', t.w #> '{fit,left_ms}', t.w #> '{fit,stock}') from$n$),
      ('hr_trade_job_begin', 1, $o$row(v_q #> '{work,tools}', v_q #> '{work,made}', v_q #> '{work,tool_gold}') then$o$,
       $n$row(v_q #> '{work,tools}', v_q #> '{work,made}', v_q #> '{work,tool_gold}', v_q #> '{work,fit,id}', v_q #> '{work,fit,left_ms}', v_q #> '{work,fit,stock}') then$n$),
      ('hr_trade_job_begin', 1, $o$       where user_id = v_uid and trade = v_q->>'trade'; end if;
  exception
$o$, $n$       where user_id = v_uid and trade = v_q->>'trade'; end if;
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
$n$),
      ('hr_trade_job_begin', 1, $o$took, seed, pace, tail, started_at, ends_at)$o$, $n$took, seed, pace, tail, fit, yield_pm, xp_pm, fit_ms, started_at, ends_at)$n$),
      ('hr_trade_job_begin', 1, $o$coalesce((v_q->>'pace')::int, 1000), v_tail, now(),$o$,
       $n$coalesce((v_q->>'pace')::int, 1000), v_tail,
          v_f.fit, case when v_f.fit is null then 0 else (v_q->>'fit_yield')::int end, coalesce(v_f.xp_pm, 1000), case when v_f.fit is null then 0 else (v_q->>'spent_ms')::bigint end, now(),$n$),
      -- the settle: the job's own terms, and the time it did not work back on the fitting
      ('hr_trade_job_close', 1, $o$  v_roll := public.hr_trade_order_roll(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms, j.seed);
  v_b := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms);
$o$, $n$  -- TOOL-FITTINGS (1693-tool-fittings.sql): at the success and the XP the job started with
  v_roll := public.hr_trade_order_roll(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms, j.seed, j.yield_pm);
  v_b := public.hr_trade_order_bound(j.kind, j.rung, j.level, j.pace, j.count, j.tail, j.out, v_ms, j.yield_pm);
$n$),
      ('hr_trade_job_close', 1, $o$  /* JOB-LANDING: the job's totals are never under$o$,
       $n$  v_roll := v_roll || jsonb_build_object('xp', (v_roll->>'xp')::bigint * j.xp_pm / 1000);
  /* JOB-LANDING: the job's totals are never under$n$),
      ('hr_trade_job_close', 1, $o$  -- the company's XP, last
$o$, $n$  if j.fit_ms > v_ms then
    update public.account_work_fits set left_ms = left_ms + (j.fit_ms - v_ms), updated_at = now() where user_id = p_user and fit = j.fit;
  end if;
  -- the company's XP, last
$n$),
      ('hr_trade_job_close', 1, $o$'took', j.took, 'back', jsonb_build_object('storage', v_back))
$o$, $n$'took', j.took, 'back', jsonb_build_object('storage', v_back))
             || case when j.fit is not null then jsonb_build_object('fit', j.fit) else '{}'::jsonb end
$n$),
      ('hr_trade_job_land', 2, $o$j.level, false, 0, j.pace,$o$, $n$j.level, false, j.yield_pm, j.pace,$n$),
      ('hr_trade_job_land', 1, $o$  -- WHAT IS NEW SINCE THE LAST LANDING, never under nothing; the row keeps the running totals
$o$, $n$  -- TOOL-FITTINGS (1693-tool-fittings.sql): at the success and the XP the job started with
  v_roll := v_roll || jsonb_build_object('xp', (v_roll->>'xp')::bigint * j.xp_pm / 1000);
  -- WHAT IS NEW SINCE THE LAST LANDING, never under nothing; the row keeps the running totals
$n$),
      -- the envelope's open job
      ('hr_trade_jobs_view', 1, $o$      -- WORK-AMOUNTS (1645-work-amounts.sql): the goods this job was asked for, while lit
$o$, $n$      -- TOOL-FITTINGS (1693-tool-fittings.sql): the fitting it started with, when it has one
      || case when v_open.fit is not null then jsonb_build_object('fit', v_open.fit) else '{}'::jsonb end
      -- WORK-AMOUNTS (1645-work-amounts.sql): the goods this job was asked for, while lit
$n$)
    ) x(fn, n, was, now_) where v_sig like 'public.' || x.fn || '(%' loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> r.n * length(r.was) then
        raise exception 'PIN: % no longer holds "%" % time(s); re-derive §4', v_sig, left(btrim(r.was), 60), r.n; end if;
      v_def := replace(v_def, r.was, r.now_);
    end loop;
    if strpos(v_def, 'TOOL-FITTINGS (1693') = 0 then raise exception 'PIN: % was spliced with no mark', v_sig; end if;
    execute v_def;
  end loop;
end $mig$;

-- ── §5 THE CHOICE ────────────────────────────────────────────────────────────
create or replace function public.hr_work_fit_set(p_slot int, p_trade text, p_fit text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'work_fit_set'; v_uid uuid := auth.uid(); v_n int;
begin
  -- TOOL-FITTINGS (1693-tool-fittings.sql §5): the fitting a trade's tool takes from its next start on, or none (p_fit null). A running job keeps its own.
  -- No key: a second press says the same thing. It moves no item and no gold.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('work_benches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_trade is null or not exists (select 1 from public.hr_trade_tools t where t.trade = p_trade) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_trade')); end if;
  if p_fit is not null and not exists (select 1 from public.hr_work_fits f where f.fit = p_fit) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_fit')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- the row a start and a settle also write, under their key
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  insert into public.account_work_tools as t (user_id, trade, fit) values (v_uid, p_trade, p_fit)
    on conflict (user_id, trade) do update set fit = excluded.fit, updated_at = now() where t.fit is distinct from excluded.fit;
  get diagnostics v_n = row_count;
  if v_n > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('work', public.hr_work_view(v_uid));
end $fn$;

-- ── §6 GRANTS: the client gets the one verb; everything else owner-only ──────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_work_town_of(uuid)', 'public.hr_work_view(uuid)', 'public.hr_work_fit_yield(jsonb,integer,integer)', 'public.hr_work_fit_for(jsonb,integer,integer)', 'public.hr_work_fit_set(integer,text,text)',
                                 'public.hr_trade_order_bound(text,integer,integer,integer,integer,integer,integer,bigint,integer)',
                                 'public.hr_trade_order_bound(text,integer,integer,integer,integer,integer,integer,bigint)',
                                 'public.hr_trade_order_roll(text,integer,integer,integer,integer,integer,integer,bigint,bigint,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_work_fit_set(integer, text, text) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_work_fit_set', 'p_slot integer, p_trade text, p_fit text', 'authenticated',
   'added 1693-tool-fittings.sql: the fitting one trade''s tool takes from its next start, or none; moves no item and no gold; not_open while hr_flags work_benches is off')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ────────────
-- (a) grants; every body that rolls a job's goods was moved to the roll's new last argument, and the old roll is gone; a fitting never adds success past the last failed batch.
-- (b) DARK: the verb is not_open and a job starts as before.
-- (c) LIT, chosen with none owned: the job is quoted plain. With one in Storage it is quoted faster; its start takes the one, journals it once and sets its
--     planned time aside; a second start on the time left takes none; the stop hands back exactly what was not worked.
-- (d) KEEN: the settle's XP is the plain XP times 1.2, and so is what a job with no materials says one lot gives, in the same time. PRECISE: a new recipe is quoted 100 permille more, and its row holds it; a job that never
--     fails starts without it, and none of its time or stock moves.
-- (e) no fitting again: plain terms. An unknown fitting and an unknown trade are refused.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000016930001';
  k   constant text := '000000c1-0000-4000-b000-00001693';
  v jsonb; q jsonb; p jsonb; j public.trade_jobs%rowtype; v_life bigint; v_l bigint; v_x bigint; v_t text; r record;
begin
  if has_function_privilege('anon', 'public.hr_work_fit_set(integer,text,text)', 'execute') or not has_function_privilege('authenticated', 'public.hr_work_fit_set(integer,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_work_fit_yield(jsonb,integer,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_work_fit_for(jsonb,integer,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trade_order_roll(text,integer,integer,integer,integer,integer,integer,bigint,bigint,integer)', 'execute')
     or has_table_privilege('authenticated', 'public.account_work_fits', 'select') or has_table_privilege('anon', 'public.account_work_fits', 'select') then
    raise exception 'VERIFY(a): a client role holds a wrong grant'; end if;
  for r in select p.oid::regprocedure::text as sig from pg_proc p where p.pronamespace = 'public'::regnamespace
             and strpos(p.prosrc, 'hr_trade_order_roll(') > 0 and strpos(p.prosrc, 'TOOL-FITTINGS (1693') = 0 loop
    raise exception 'VERIFY(a): % still calls the roll this file replaced', r.sig; end loop;
  perform public.hr_assert_grant_hygiene(true);
  for r in select l.lv, (select public.hr_trade_yield_pm(l.lv, 11, false, 0)) as base from generate_series(11, 40) l(lv) loop
    if r.base + public.hr_work_fit_yield('{"yield":100}'::jsonb, r.lv, 11) > greatest(r.base, 1000) then
      raise exception 'VERIFY(a): at Level % a fitting takes a yield of % past 1000', r.lv, r.base; end if;
  end loop;
  if public.hr_work_fit_yield('{"yield":100}'::jsonb, 11, 11) <> 100 or public.hr_work_fit_yield('{"yield":100}'::jsonb, 1, 1) <> 0 or public.hr_work_fit_yield(null, 11, 11) <> 0 then raise exception 'VERIFY(a): the added success reads wrong'; end if;

  update public.hr_flags set enabled = true where key = 'trade_jobs';
  update public.hr_flags set enabled = false where key in ('work_benches', 'beta_premium');
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1693 §7 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select c_u, 0, g.hunt_id, 1, 10 from public.hr_trade_ground_bands g
    on conflict (user_id, slot, hunt_id) do update set danger_held = 10;
  insert into public.company_trade_xp (user_id, trade_id, xp) select c_u, t.trade, (select x.xp from public.hr_trade_xp x where x.level = 11) from public.hr_trade_tools t
    on conflict (user_id, trade_id) do update set xp = excluded.xp;
  insert into public.account_wallet as aw (user_id, gold) values (c_u, 1000000) on conflict (user_id) do update set gold = excluded.gold, version = aw.version + 1, updated_at = now();

  -- (b)
  v := public.hr_work_fit_set(0, 'mining', 'quick');
  if v->>'error' is distinct from 'not_open' then raise exception 'VERIFY(b): dark, the choice answered %', v - 'envelope'; end if;

  -- (c)
  update public.hr_flags set enabled = true where key = 'work_benches';
  select f.life_ms into v_life from public.hr_work_fits f where f.fit = 'quick';
  p := public.hr_trade_job_quote(c_u, 0, 'ore_b0', 10);
  v := public.hr_work_fit_set(0, 'mining', 'quick');
  if coalesce(v->>'ok', 'true') <> 'true' or v #>> '{work,trades,mining,fit,id}' is distinct from 'quick' or v #>> '{work,trades,mining,fit,on}' is distinct from 'false' then
    raise exception 'VERIFY(c): the choice answered %', v->'work'->'trades'->'mining'; end if;
  q := public.hr_trade_job_quote(c_u, 0, 'ore_b0', 10);
  if q->'spent_ms' is distinct from p->'spent_ms' then raise exception 'VERIFY(c): a fitting no one owns quotes % for %', q->'spent_ms', p->'spent_ms'; end if;
  insert into public.account_bank (user_id, item_id, qty) select c_u, f.item_id, 1 from public.hr_work_fits f;
  q := public.hr_trade_job_quote(c_u, 0, 'ore_b0', 10);
  if q #>> '{work,fit,take}' is distinct from '1' or abs((q->>'spent_ms')::numeric * 1100 - (p->>'spent_ms')::numeric * 1000) > 2200 then
    raise exception 'VERIFY(c): Quick quotes % for %', q, p->'spent_ms'; end if;
  v := public.hr_trade_job_start(0, 'ore_b0', 10, 0, (k || '0001')::uuid);
  select * into j from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
  select a.left_ms into v_l from public.account_work_fits a where a.user_id = c_u and a.fit = 'quick';
  if coalesce(v->>'ok', 'false') <> 'true' or j.fit is distinct from 'quick' or j.pace <> 1100 or j.fit_ms <> (q->>'spent_ms')::bigint or v_l is distinct from v_life - j.fit_ms
     or exists (select 1 from public.account_bank b join public.hr_work_fits f on f.item_id = b.item_id where b.user_id = c_u and f.fit = 'quick')
     or (select count(*) from public.player_ledger where user_id = c_u and qty = -1 and meta->>'reason' = 'work_fit' and meta->>'fit' = 'quick') <> 1 then
    raise exception 'VERIFY(c): the start with Quick answered %, % left', v - 'envelope', v_l; end if;
  if v #>> '{envelope,trade_jobs,job,fit}' is distinct from 'quick' then raise exception 'VERIFY(c): the open job names no fitting: %', v #> '{envelope,trade_jobs,job}'; end if;
  update public.trade_jobs set started_at = started_at - interval '1 minute' where id = j.id;
  v := public.hr_trade_job_end(0, true, (k || '0002')::uuid);
  select a.left_ms into v_l from public.account_work_fits a where a.user_id = c_u and a.fit = 'quick';
  if v_l is distinct from v_life - (select (t.result->>'worked_ms')::bigint from public.trade_jobs t where t.id = j.id) or v_l >= v_life then
    raise exception 'VERIFY(c): a stopped job left % on the fitting', v_l; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  q := public.hr_trade_job_quote(c_u, 0, 'ore_b0', 10);
  if q #>> '{work,fit,on}' is distinct from 'true' or q #>> '{work,fit,take}' is distinct from '0' then raise exception 'VERIFY(c): with time left the next start reads %', q->'work'; end if;

  -- (d)
  v := public.hr_work_fit_set(0, 'mining', 'keen');
  select x.xp into v_x from public.company_trade_xp x where x.user_id = c_u and x.trade_id = 'mining';
  v := public.hr_trade_job_start(0, 'ore_b0', 10, 0, (k || '0003')::uuid);
  select * into j from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
  update public.trade_jobs set started_at = started_at - interval '10 hours', ends_at = ends_at - interval '9 hours' where id = j.id;
  v := public.hr_trade_job_end(0, true, (k || '0004')::uuid);
  if j.xp_pm is distinct from 1200 or (select x.xp from public.company_trade_xp x where x.user_id = c_u and x.trade_id = 'mining') - v_x
       is distinct from (public.hr_trade_job_bound(j.kind, j.rung, j.level, false, 0, 1000, 10, 1000000000000)->>'xp')::bigint * 1200 / 1000 then
    raise exception 'VERIFY(d): Keen settled %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  select x.recipe into v_t from public.hr_trade_recipes x join public.hr_trade_kinds d on d.kind = x.kind where x.trade = 'smithing' and x.r_level = 11 and d.ships = 'v030' order by x.recipe limit 1;
  insert into public.account_bank (user_id, item_id, qty) select c_u, e.key, 100000 from public.hr_trade_recipes x, jsonb_object_keys(x.inputs) e(key) where x.recipe = v_t
    on conflict (user_id, item_id) do update set qty = 100000;
  p := public.hr_trade_quotes_of(c_u, 0, v_t)->0->'quote';
  v := public.hr_work_fit_set(0, 'smithing', 'precise');
  q := public.hr_trade_quotes_of(c_u, 0, v_t)->0->'quote';
  if (q->>'made')::numeric <= (p->>'made')::numeric or (q->>'count') is distinct from (p->>'count') then raise exception 'VERIFY(d): Precise makes % where none makes %', q->'made', p->'made'; end if;
  v := public.hr_trade_job_start(0, v_t, 1, 0, (k || '0005')::uuid);
  select * into j from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
  if j.yield_pm is distinct from 100 or j.pace <> 1000 or j.xp_pm <> 1000 then raise exception 'VERIFY(d): Precise started %', v - 'envelope'; end if;
  v := public.hr_trade_job_end(0, true, (k || '0006')::uuid);
  delete from public.hr_rate_counters where user_id = c_u;
  select a.left_ms into v_l from public.account_work_fits a where a.user_id = c_u and a.fit = 'precise';
  v := public.hr_work_fit_set(0, 'mining', 'precise');
  q := public.hr_trade_job_quote(c_u, 0, 'ore_b0', 1);
  v := public.hr_trade_job_start(0, 'ore_b0', 1, 0, (k || '0007')::uuid);
  select * into j from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
  if q #>> '{work,fit,idle}' is distinct from 'true' or q #>> '{work,fit,on}' is distinct from 'false' or j.id is null or j.fit is not null or j.fit_ms <> 0
     or v_l is distinct from (select a.left_ms from public.account_work_fits a where a.user_id = c_u and a.fit = 'precise') then
    raise exception 'VERIFY(d): Precise was spent on a job that never fails: %, %', q->'work', v - 'envelope'; end if;
  v := public.hr_trade_job_end(0, true, (k || '0008')::uuid);

  delete from public.account_bank b using public.hr_trade_recipes x where b.user_id = c_u and x.recipe = v_t and x.inputs ? b.item_id;
  v := public.hr_work_fit_set(0, 'smithing', null);
  p := public.hr_trade_quotes_of(c_u, 0, v_t)->0->'each';
  v := public.hr_work_fit_set(0, 'smithing', 'keen');
  q := public.hr_trade_quotes_of(c_u, 0, v_t)->0->'each';
  if coalesce((p->>'xp')::bigint, 0) < 1 or (q->>'xp')::bigint is distinct from (p->>'xp')::bigint * 1200 / 1000 or q->'ms' is distinct from p->'ms' then
    raise exception 'VERIFY(d): with Keen a job with no materials says %, without it %', q, p; end if;

  -- (e)
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_work_fit_set(0, 'mining', null);
  if v #> '{work,trades,mining,fit}' is distinct from 'null'::jsonb or v #>> '{work,trades,mining,pace}' is distinct from '1000' then raise exception 'VERIFY(e): no fitting reads %', v #> '{work,trades,mining}'; end if;
  if public.hr_work_fit_set(0, 'mining', 'sturdy')->>'error' is distinct from 'bad_fit' or public.hr_work_fit_set(0, 'alchemy', 'quick')->>'error' is distinct from 'bad_trade' then
    raise exception 'VERIFY(e): an unknown fitting or trade was taken'; end if;

  raise exception 'TOOL-FITTINGS-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TOOL-FITTINGS-PROBE-ROLLBACK' then raise; end if;
end $chk$;
