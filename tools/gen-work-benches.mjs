#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-work-benches.mjs — GENERATE THE SERVER'S WORKBENCH TIERS AND TOOL TERMS (docs/design/redesign/09-crafting.md section 4.19).
//
// src/data/trades.js holds the rule (WORK_BENCHES: which trades have a bench, the hours of wage a tier costs, the Levels it spans, its
// speed; src/data/bench-goods.js: what a tier takes besides gold; WORK_TOOL: a tool's hours and its Shop price in hours of wage). This writes the server's copy, so no price is typed twice:
//   hr_bench_tiers   one row a trade and tier: the trade Level its recipes open from, its gold, its goods, its work pace in permille. A tier no job
//                    recipe of the trade needs is not written, so it is never sold
//   hr_work_tool     one row: a tool's life in work-ms, its Shop price in micro-hours of the top hero's wage, and the top hero's Level tools wear from
//   hr_work_tool_price(L)   the gold of one tool for a company whose top hero is Level L
// and, in its own file (TOOLS_OUT_NAME, after the items and the recipes it names), what a crafter's tool is:
//   hr_trade_tools   one row a trade: the item that is its tool and a made one's life in work-ms (WORK_TOOL.madeHours)
// and, in a third (FITS_OUT_NAME, 09 4.22), what a fitting on that tool does:
//   hr_work_fits     one row a fitting: its item, its life in work-ms, its pace, its added success and its trade XP in permille (WORK_FITS)
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; changed rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-work-benches.mjs            write OUT_NAME, TOOLS_OUT_NAME and FITS_OUT_NAME
//   node tools/gen-work-benches.mjs --check    exit 1 if one is not what it would write
//   node tools/gen-work-benches.mjs --selftest every refusal bites
//
// mutant-anchors: none — --selftest plants defects in an in-memory copy of the rows; no tracked file is patched
//
// REFUSES (throws, nothing written): a bench trade with no job recipe or none past its first tier; a first tier that costs gold; a tier
// that costs no more than the one before it; a price past a safe integer; a pace that is not a whole permille; a tool with no life or price, or that wears from no hero Level;
// a made tool that lasts no longer than the Shop's; a trade that ships with no tool, or a tool no recipe makes; a tier past the first with no
// goods, a good that is no item, a bar or plank whose own job needs the tier it pays for or a later one, or goods for a tier that is never sold;
// a fitting no recipe makes, that lasts no time, that is worse than none in any way, that is better in no way, or that another beats in every way.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1799-tools-wear-from-benches-catalogue is APPLIED history; 2391-early-goods-benches-catalogue (09 4.23, the owner 2026-12-24): the second tiers take first-band goods. */
export const OUT_NAME = '2391-early-goods-benches-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
export const TOOLS_OUT_NAME = '1522-work-tools-catalogue.generated.sql';
const TOOLS_OUT = join(ROOT, 'supabase', 'migrations', TOOLS_OUT_NAME);
export const FITS_OUT_NAME = '1692-tool-fittings-catalogue.generated.sql';
const FITS_OUT = join(ROOT, 'supabase', 'migrations', FITS_OUT_NAME);
const HOUR_MS = 3600000;
const UH = 1e6;
/* the top-hero Levels the tool's price twin is pinned at */
export const PIN_LEVELS = Object.freeze([1, 2, 40, 99, 150, 400, 4000]);

async function load(root) {
  const q = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + q);
  const [data, core, wage, items, stock] = await Promise.all([imp('src/data/trades.js'), imp('src/core/trades.js'), imp('src/data/wage.js'), imp('src/data/items.js'), imp('src/data/bench-goods.js')]);
  return { benches: { ...data.WORK_BENCHES, goods: stock.WORK_BENCH_GOODS }, tool: { ...data.WORK_TOOL, wearsFrom: stock.TOOL_WEARS_FROM }, recipes: core.jobRecipes(), tierOf: core.benchTierOf, isItem: (id) => Object.hasOwn(items.ITEMS, id), paceOf: core.benchPacePm, listPrice: wage.wageListPrice, wage: wage.wage,
    kinds: data.KINDS, toolItemOf: data.toolItemOf, fits: data.WORK_FITS, fitItemOf: data.fitItemOf };
}

/** One tool's gold for a company whose top hero is Level L: shopHours of its wage, rounded up once. */
export const toolPrice = (tool, wage, L) => Number((BigInt(Math.round(tool.shopHours * UH)) * BigInt(wage(L)) + 999999n) / 1000000n);

/** The resolved rows and pins, refused on a defect. */
export function rowsOf(d) {
  const { benches: B, tool } = d;
  const tiers = [];
  for (const [trade, name] of Object.entries(B.trades)) {
    const top = Math.min(B.hours.length, Math.max(0, ...d.recipes.filter((r) => r.trade === trade).map((r) => d.tierOf(r.R))));
    if (top < 2) throw new Error('gen-work-benches: ' + trade + ' has no recipe past its first tier, so its bench would open nothing');
    for (let t = 1; t <= top; t++) {
      const hoursPm = Math.round(B.hours[t - 1] * 1000);
      /* the hours at the first band the tier opens (ten trade Levels a band, twenty steps a band) */
      const price = d.listPrice(hoursPm, 2 * B.levelSpan * (t - 1));
      const pace = d.paceOf(t);
      if (t === 1 && price !== 0) throw new Error('gen-work-benches: the first tier is owned, and it costs ' + price);
      if (t > 1 && !(price > tiers[tiers.length - 1].price)) throw new Error('gen-work-benches: ' + trade + ' tier ' + t + ' costs ' + price + ', no more than the tier before it');
      if (!Number.isSafeInteger(price)) throw new Error('gen-work-benches: ' + trade + ' tier ' + t + ' costs ' + price + ', past a safe integer');
      if (!Number.isInteger(pace) || pace < 1000) throw new Error('gen-work-benches: ' + trade + ' tier ' + t + ' works at ' + pace + ' permille');
      const goods = t === 1 ? {} : (B.goods[trade] || [])[t - 2] || {};
      if (t > 1 && !Object.keys(goods).length) throw new Error('gen-work-benches: ' + trade + ' tier ' + t + ' takes no goods');
      for (const [id, n] of Object.entries(goods)) {
        if (!d.isItem(id) || !Number.isSafeInteger(n) || n < 1) throw new Error('gen-work-benches: ' + trade + ' tier ' + t + ' takes ' + n + ' ' + id);
        const job = d.recipes.find((r) => r.face === id);
        if (job && d.tierOf(job.R) >= t) throw new Error('gen-work-benches: ' + trade + ' tier ' + t + ' takes ' + id + ', which needs a tier ' + d.tierOf(job.R) + ' workstation itself');
      }
      tiers.push({ trade, name, tier: t, opens: 1 + (t - 1) * B.levelSpan, hoursPm, price, pace, goods: Object.fromEntries(Object.entries(goods).sort(([a], [b]) => (a < b ? -1 : 1))) });
    }
    if ((B.goods[trade] || []).length !== top - 1) throw new Error('gen-work-benches: ' + trade + ' lists goods for ' + (B.goods[trade] || []).length + ' tiers and sells ' + (top - 1));
  }
  if (!tiers.length) throw new Error('gen-work-benches: no trade has a bench');
  const lifeMs = Math.round(tool.hours * HOUR_MS), priceUh = Math.round(tool.shopHours * UH);
  if (!(lifeMs > 0) || !(priceUh > 0)) throw new Error('gen-work-benches: a tool must last and cost');
  if (!Number.isInteger(tool.wearsFrom) || tool.wearsFrom < 1 || tool.wearsFrom > 99) throw new Error('gen-work-benches: tools wear from hero Level ' + tool.wearsFrom);
  return { tiers, lifeMs, priceUh, wearsFrom: tool.wearsFrom, pins: PIN_LEVELS.map((L) => ({ L, g: toolPrice(tool, d.wage, L) })) };
}

export function buildSql(r) {
  const digest = r.tiers.map((t) => [t.trade, t.tier, t.opens, t.price, t.pace, Object.entries(t.goods).map(([id, n]) => id + '=' + n).join('+')].join(':')).join(',');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — WORKBENCH TIERS AND THE COMPANY'S TOOL  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-work-benches.mjs from src/data/trades.js (WORK_BENCHES, WORK_TOOL), src/data/bench-goods.js, src/core/trades.js (jobRecipes) and
--   src/data/wage.js. Any hand edit FAILS \`node tools/gen-work-benches.mjs --check\`.
--
-- WHAT (09-crafting.md section 4.19): the numbers the server sells a workbench and a tool from.
--   hr_bench_tiers        ${r.tiers.length} rows, rewritten whole: a trade's bench tier, the trade Level its recipes open from, its gold, its goods and its pace.
--   hr_work_tool          a tool's life in work-ms, its Shop price in micro-hours of wage, and the top hero's Level tools wear from (TOOL_WEARS_FROM).
--   hr_work_tool_price(L) internal: ceil(price_uh x hr_wage(L) / 1,000,000).
-- READERS: 1502-work-benches.sql, 1676-bench-goods.sql and 1800-tools-wear-from.sql, dark until hr_flags 'work_benches' is lit.
-- Idempotent: a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none here. Catalogue tables, RLS on, no policy and no grant to any client role; the twin owner-only.
-- REVERSIBLE: drop the function and both tables (after 1502's readers).
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_wage(integer)') is null then
    raise exception 'PRECONDITION: the wage first (hr_wage, 1058-hunting-blocks-catalogue.generated.sql)'; end if;
end $mig$;

create table if not exists public.hr_bench_tiers (
  trade    text   not null check (trade ~ '^[a-z]{1,16}$'),
  tier     int    not null check (tier >= 1),
  opens    int    not null check (opens between 1 and 99),
  hours_pm bigint not null check (hours_pm >= 0),
  price    bigint not null check (price >= 0),
  pace_pm  int    not null check (pace_pm between 1000 and 10000),
  primary key (trade, tier)
);
create table if not exists public.hr_work_tool (
  id       boolean primary key default true check (id),
  life_ms  bigint not null check (life_ms > 0),
  price_uh bigint not null check (price_uh > 0)
);
alter table public.hr_bench_tiers add column if not exists goods jsonb not null default '{}'::jsonb;
alter table public.hr_work_tool add column if not exists wears_from int not null default 1 check (wears_from between 1 and 99);
alter table public.hr_bench_tiers enable row level security;
alter table public.hr_work_tool enable row level security;
revoke all on public.hr_bench_tiers, public.hr_work_tool from public, anon, authenticated, service_role;
comment on table public.hr_bench_tiers is '${OUT_NAME}: each workbench tier, the trade Level it opens, its gold, its goods and its work pace (src/data/trades.js WORK_BENCHES, src/data/bench-goods.js).';
comment on table public.hr_work_tool is '${OUT_NAME}: a company tool''s life and Shop price (src/data/trades.js WORK_TOOL), and the Level tools wear from (src/data/bench-goods.js).';

delete from public.hr_bench_tiers;
insert into public.hr_bench_tiers (trade, tier, opens, hours_pm, price, pace_pm, goods) values
${r.tiers.map((t) => `  ('${t.trade}', ${t.tier}, ${t.opens}, ${t.hoursPm}, ${t.price}, ${t.pace}, '${JSON.stringify(t.goods)}'::jsonb)`).join(',\n')};
insert into public.hr_work_tool (id, life_ms, price_uh, wears_from) values (true, ${r.lifeMs}, ${r.priceUh}, ${r.wearsFrom})
  on conflict (id) do update set life_ms = excluded.life_ms, price_uh = excluded.price_uh, wears_from = excluded.wears_from;

create or replace function public.hr_work_tool_price(p_level int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- WORK-BENCHES (${OUT_NAME}): one tool's gold, WORK_TOOL.shopHours of the wage at Level p_level, rounded up once.
  return (select div(t.price_uh::numeric * public.hr_wage(greatest(1, coalesce(p_level, 1))) + 999999, 1000000)::bigint from public.hr_work_tool t);
end $fn$;

do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_work_tool_price(integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_work_tool_price(integer) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── SELF-CHECK ───────────────────────────────────────────────────────────────
do $chk$
declare v text; r record;
begin
  select string_agg(t.trade || ':' || t.tier || ':' || t.opens || ':' || t.price || ':' || t.pace_pm || ':' || coalesce((select string_agg(g.key || '=' || g.value, '+' order by g.key collate "C") from jsonb_each_text(t.goods) g), ''), ',' order by array_position(array[${[...new Set(r.tiers.map((t) => t.trade))].map((t) => "'" + t + "'").join(', ')}], t.trade), t.tier)
    into v from public.hr_bench_tiers t;
  if v is distinct from '${digest}' then raise exception 'VERIFY: the bench tiers read %', v; end if;
  select string_agg(g.key, ', ') into v from public.hr_bench_tiers t, jsonb_each_text(t.goods) g where not exists (select 1 from public.hr_items i where i.item_id = g.key);
  if v is not null then raise exception 'VERIFY: % is no item', v; end if;
  for r in select * from (values ${r.pins.map((p) => `(${p.L}, ${p.g}::bigint)`).join(', ')}) p(l, g) loop
    if public.hr_work_tool_price(r.l) is distinct from r.g then
      raise exception 'VERIFY: a tool at Level % costs %, src/data/wage.js says %', r.l, public.hr_work_tool_price(r.l), r.g; end if;
  end loop;
  if (select t.wears_from from public.hr_work_tool t) is distinct from ${r.wearsFrom} then raise exception 'VERIFY: tools do not wear from Level ${r.wearsFrom}'; end if;
  if has_table_privilege('authenticated', 'public.hr_bench_tiers', 'select') or has_table_privilege('anon', 'public.hr_work_tool', 'select')
     or has_function_privilege('authenticated', 'public.hr_work_tool_price(integer)', 'execute') then
    raise exception 'VERIFY: a client role reaches the catalogue'; end if;
end $chk$;
`;
}

/** One row a trade that ships: its tool's item and a made one's life, refused on a defect. */
export function toolRowsOf(d) {
  const shop = Math.round(d.tool.hours * HOUR_MS), madeMs = Math.round(d.tool.madeHours * HOUR_MS);
  if (!(madeMs > shop)) throw new Error('gen-work-benches: a made tool lasts ' + madeMs + ' ms, no longer than the Shop\'s ' + shop + ', so no one would make it');
  const faces = new Set(d.recipes.map((r) => r.face));
  const trades = [...new Set(Object.values(d.kinds).filter((k) => k.ships === 'v030').map((k) => k.trade))].sort();
  return trades.map((trade) => {
    const item = d.toolItemOf(trade);
    if (!item) throw new Error('gen-work-benches: ' + trade + ' ships and has no tool');
    if (!faces.has(item)) throw new Error('gen-work-benches: no recipe makes ' + item);
    return { trade, item, madeMs };
  });
}

export function buildToolsSql(rows) {
  const digest = rows.map((r) => [r.trade, r.item, r.madeMs].join(':')).join(',');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE TOOL A CRAFTER MAKES FOR EACH TRADE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-work-benches.mjs from src/data/trades.js (WORK_TOOL.madeHours, KINDS, toolItemOf). Any hand edit FAILS
--   \`node tools/gen-work-benches.mjs --check\`.
--
-- WHAT (09-crafting.md section 4.19): hr_trade_tools, ${rows.length} rows, rewritten whole: the item that is a trade's tool, and how long a made one lasts in
--   work-ms. The Shop's life and price stay hr_work_tool's (1501-work-benches-catalogue.generated.sql).
-- READERS: 1523-work-tools.sql, dark until hr_flags 'work_benches' is lit. ORDER: after 1520 (the items) and 1521 (their recipes).
-- Idempotent: a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none here. A catalogue table, RLS on, no policy and no grant to any client role. REVERSIBLE: drop it after 1523's readers.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_trade_tools (
  trade   text   primary key check (trade ~ '^[a-z]{1,16}$'),
  item_id text   not null unique check (item_id ~ '^[a-z0-9_]{1,64}$'),
  life_ms bigint not null check (life_ms > 0)
);
alter table public.hr_trade_tools enable row level security;
revoke all on public.hr_trade_tools from public, anon, authenticated, service_role;
comment on table public.hr_trade_tools is '${TOOLS_OUT_NAME}: each trade''s tool as an item, and a made one''s life (src/data/trades.js WORK_TOOL, toolItemOf).';

delete from public.hr_trade_tools;
insert into public.hr_trade_tools (trade, item_id, life_ms) values
${rows.map((r) => `  ('${r.trade}', '${r.item}', ${r.madeMs})`).join(',\n')};

-- ── SELF-CHECK ───────────────────────────────────────────────────────────────
do $chk$
declare v text;
begin
  select string_agg(t.trade || ':' || t.item_id || ':' || t.life_ms, ',' order by t.trade collate "C") into v from public.hr_trade_tools t;
  if v is distinct from '${digest}' then raise exception 'VERIFY: the tools read %', v; end if;
  select string_agg(t.item_id, ', ') into v from public.hr_trade_tools t
   where not exists (select 1 from public.hr_items i where i.item_id = t.item_id) or not exists (select 1 from public.hr_trade_recipes r where r.face = t.item_id);
  if v is not null then raise exception 'VERIFY: no item or no recipe for % (apply 1520 and 1521 first)', v; end if;
  select string_agg(distinct k.trade, ', ') into v from public.hr_trade_kinds k where k.ships = 'v030' and not exists (select 1 from public.hr_trade_tools t where t.trade = k.trade);
  if v is not null then raise exception 'VERIFY: % ships with no tool', v; end if;
  if exists (select 1 from public.hr_trade_tools t, public.hr_work_tool w where t.life_ms <= w.life_ms) then raise exception 'VERIFY: a made tool lasts no longer than the Shop''s'; end if;
  if has_table_privilege('authenticated', 'public.hr_trade_tools', 'select') or has_table_privilege('anon', 'public.hr_trade_tools', 'select') then
    raise exception 'VERIFY: a client role reads the tools'; end if;
end $chk$;
`;
}

/** One row a fitting, refused on a defect. */
export function fitRowsOf(d) {
  const lifeMs = Math.round(d.tool.madeHours * HOUR_MS), faces = new Set(d.recipes.map((r) => r.face));
  const rows = Object.entries(d.fits).map(([fit, f]) => ({ fit, item: d.fitItemOf(fit), lifeMs, pace: f.pacePm, yield: f.yieldPm, xp: f.xpPm }));
  if (!rows.length) throw new Error('gen-work-benches: no fitting');
  for (const r of rows) {
    if (!r.item || !faces.has(r.item)) throw new Error('gen-work-benches: no recipe makes the ' + r.fit + ' fitting');
    if (!(r.lifeMs > 0)) throw new Error('gen-work-benches: the ' + r.fit + ' fitting lasts ' + r.lifeMs + ' ms');
    const v = [r.pace, r.yield, r.xp], none = [1000, 0, 1000];
    if (!v.every(Number.isInteger) || v.some((n, i) => n < none[i])) throw new Error('gen-work-benches: the ' + r.fit + ' fitting is worse than none');
    if (v.every((n, i) => n === none[i])) throw new Error('gen-work-benches: the ' + r.fit + ' fitting does nothing');
    const over = rows.find((o) => o !== r && [o.pace, o.yield, o.xp].every((n, i) => n >= v[i]));
    if (over) throw new Error('gen-work-benches: the ' + over.fit + ' fitting beats the ' + r.fit + ' one in every way, so it is no choice');
  }
  return rows;
}

export function buildFitsSql(rows) {
  const digest = rows.map((r) => [r.fit, r.item, r.lifeMs, r.pace, r.yield, r.xp].join(':')).join(',');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — WHAT A FITTING ON A TRADE'S TOOL DOES  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-work-benches.mjs from src/data/trades.js (WORK_FITS, WORK_TOOL.madeHours, fitItemOf). Any hand edit FAILS
--   \`node tools/gen-work-benches.mjs --check\`.
--
-- WHAT (09-crafting.md section 4.22): hr_work_fits, ${rows.length} rows, rewritten whole: each fitting's item, how long one lasts in work-ms, and what a job that
--   starts with it gets, in permille: its pace, success added until none fails, and its trade XP.
-- READERS: 1693-tool-fittings.sql, dark until hr_flags 'work_benches' is lit. ORDER: after 1690 (the items) and 1691 (their recipes).
-- Idempotent: a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none here. A catalogue table, RLS on, no policy and no grant to any client role. REVERSIBLE: drop it after 1693's readers.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_work_fits (
  fit      text   primary key check (fit ~ '^[a-z]{1,16}$'),
  seq      int    not null unique,
  item_id  text   not null unique check (item_id ~ '^[a-z0-9_]{1,64}$'),
  life_ms  bigint not null check (life_ms > 0),
  pace_pm  int    not null check (pace_pm between 1000 and 2000),
  yield_pm int    not null check (yield_pm between 0 and 200),
  xp_pm    int    not null check (xp_pm between 1000 and 2000)
);
alter table public.hr_work_fits enable row level security;
revoke all on public.hr_work_fits from public, anon, authenticated, service_role;
comment on table public.hr_work_fits is '${FITS_OUT_NAME}: each fitting of a trade tool as an item, its life and what it does (src/data/trades.js WORK_FITS).';

delete from public.hr_work_fits;
insert into public.hr_work_fits (fit, seq, item_id, life_ms, pace_pm, yield_pm, xp_pm) values
${rows.map((r, i) => `  ('${r.fit}', ${i + 1}, '${r.item}', ${r.lifeMs}, ${r.pace}, ${r.yield}, ${r.xp})`).join(',\n')};

-- ── SELF-CHECK ───────────────────────────────────────────────────────────────
do $chk$
declare v text;
begin
  select string_agg(f.fit || ':' || f.item_id || ':' || f.life_ms || ':' || f.pace_pm || ':' || f.yield_pm || ':' || f.xp_pm, ',' order by f.seq) into v from public.hr_work_fits f;
  if v is distinct from '${digest}' then raise exception 'VERIFY: the fittings read %', v; end if;
  select string_agg(f.item_id, ', ') into v from public.hr_work_fits f
   where not exists (select 1 from public.hr_items i where i.item_id = f.item_id) or not exists (select 1 from public.hr_trade_recipes r where r.face = f.item_id);
  if v is not null then raise exception 'VERIFY: no item or no recipe for % (apply 1690 and 1691 first)', v; end if;
  if has_table_privilege('authenticated', 'public.hr_work_fits', 'select') or has_table_privilege('anon', 'public.hr_work_fits', 'select') then
    raise exception 'VERIFY: a client role reads the fittings'; end if;
end $chk$;
`;
}

async function selftest() {
  const d = await load(ROOT);
  const B = d.benches;
  const plants = {
    'a trade with no ladder': { ...d, benches: { ...B, trades: { ...B.trades, artificing: 'Studio' } } },
    'a first tier that costs gold': { ...d, benches: { ...B, hours: [1, 10, 30, 75, 150] }, listPrice: (h) => h },
    'a ladder that does not climb': { ...d, benches: { ...B, hours: [0, 10, 10, 75, 150] }, listPrice: (h) => h },
    'a price past a safe integer': { ...d, listPrice: (h) => (h ? h * 1e13 : 0) },
    'a pace of part of a permille': { ...d, paceOf: () => 1000.5 },
    'a tool that never wears': { ...d, tool: { ...d.tool, hours: 0 } },
    'a free tool': { ...d, tool: { ...d.tool, shopHours: 0 } },
    'tools that wear from no Level': { ...d, tool: { ...d.tool, wearsFrom: 0 } },
    'a tier with no goods': { ...d, benches: { ...B, goods: { ...B.goods, runecutting: [{}, B.goods.runecutting[1]] } } },
    'a good that is no item': { ...d, isItem: (id) => id !== 'crow_quill' && d.isItem(id) },
    'a tier that waits on itself': { ...d, benches: { ...B, goods: { ...B.goods, smithing: [{ steel_bar: 1 }, ...B.goods.smithing.slice(1)] } } },
    'goods for a tier never sold': { ...d, benches: { ...B, goods: { ...B.goods, runecutting: [...B.goods.runecutting, { iron_bar: 1 }] } } },
    'no bench at all': { ...d, benches: { ...B, trades: {} } },
  };
  let bad = 0;
  rowsOf(d); toolRowsOf(d); fitRowsOf(d);
  for (const [name, p] of Object.entries(plants)) {
    let threw = false;
    try { rowsOf(p); } catch { threw = true; }
    if (!threw) { bad++; console.error('NOT REFUSED: ' + name); }
  }
  const toolPlants = {
    'a made tool that lasts as long as the Shop\'s': { ...d, tool: { ...d.tool, madeHours: d.tool.hours } },
    'a trade with no tool': { ...d, toolItemOf: (t) => (t === 'mining' ? null : d.toolItemOf(t)) },
    'a tool no recipe makes': { ...d, recipes: d.recipes.filter((r) => r.face !== 'pickaxe') },
  };
  for (const [name, p] of Object.entries(toolPlants)) {
    let threw = false;
    try { toolRowsOf(p); } catch { threw = true; }
    if (!threw) { bad++; console.error('NOT REFUSED: ' + name); }
  }
  const fit = (k, o) => ({ ...d, fits: { ...d.fits, [k]: { ...d.fits[k], ...o } } });
  const fitPlants = {
    'a fitting no recipe makes': { ...d, recipes: d.recipes.filter((r) => r.face !== 'copper_gauge') },
    'a fitting that lasts no time': { ...d, tool: { ...d.tool, madeHours: 0 } },
    'a fitting that slows the work': fit('keen', { pacePm: 900 }),
    'a fitting that does nothing': fit('keen', { xpPm: 1000 }),
    'a fitting another beats in every way': fit('quick', { xpPm: 1200 }),
    'no fitting at all': { ...d, fits: {} },
  };
  for (const [name, p] of Object.entries(fitPlants)) {
    let threw = false;
    try { fitRowsOf(p); } catch { threw = true; }
    if (!threw) { bad++; console.error('NOT REFUSED: ' + name); }
  }
  console.log(bad ? 'gen-work-benches --selftest: ' + bad + ' escaped' : 'gen-work-benches --selftest: ' + (Object.keys(plants).length + Object.keys(toolPlants).length + Object.keys(fitPlants).length) + ' refusals bite');
  return bad ? 1 : 0;
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) process.exit(await selftest());
  const d = await load(ROOT);
  const files = [[OUT, OUT_NAME, guardLists(buildSql(rowsOf(d)), OUT_NAME)], [TOOLS_OUT, TOOLS_OUT_NAME, guardLists(buildToolsSql(toolRowsOf(d)), TOOLS_OUT_NAME)], [FITS_OUT, FITS_OUT_NAME, guardLists(buildFitsSql(fitRowsOf(d)), FITS_OUT_NAME)]];
  for (const [path, name, sql] of files) {
    if (!process.argv.includes('--check')) { await writeFile(path, sql); console.log('wrote ' + name); continue; }
    const have = (await readFile(path, 'utf8').catch(() => '')).replace(/\r/g, '');
    if (have !== sql) { console.error('gen-work-benches --check: ' + name + ' is not what src/data says; run node tools/gen-work-benches.mjs'); process.exit(1); }
  }
  if (process.argv.includes('--check')) console.log('gen-work-benches --check: the bench and tool catalogues match src/data');
}
