#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-hall-works.mjs — GENERATE THE SERVER'S CATALOGUE OF THE HALL'S WORKS (lane/sw2-hall-work-buy, backend-architect, 2026-11-30;
//   docs/design/redesign/12-targets.md section 9.5, 11-build-audit.md SW-2).
//
// The works are data (src/data/hall-works.js HALL_WORKS: firstPm, growth and one row a work, in order; SW-1): work n (from 0) costs
// workHoursPm(n) milli-hours of the wage at the company's top hero's Level (the rule's JS twin, tools/balance-program/redesign/sinks/
// ledger.mjs, the one the designer's band was measured with), and there are HALL_WORKS.rows.length works; past the last nothing is for
// sale. The price function is the wage's one (src/data/wage.js wagePrice: ceil(hoursPm x wage(step) / 1000)). This writes the server's
// copy and its twin, with a self-check that pins the twin to the JS:
//   hr_hall_works                  one row a work: ordinal (0 to count - 1) and hours_pm. Keyed by ordinal: a work's name and look are the
//                                  data's (the client's), never the server's
//   hr_hall_work_price(n, L)       work n's gold at Level L: div(hours_pm x hr_wage(L) + 999, 1000); null for no such work
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-hall-works.mjs            write OUT_NAME
//   node tools/gen-hall-works.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-hall-works.mjs --selftest every refusal bites
//
// mutant-anchors: none — --selftest plants defects in an in-memory copy of the data; no tracked file is patched
//
// REFUSES (throws, nothing written): a row list that is not 1 to 1,000 works; a work of no hours or of a part of a milli-hour; a rule that
// prices a work past the last row (the data's rows are the catalogue);
// a work cheaper than the one before it (the ladder only climbs, so a price names its work); and a last work whose price at the wage's
// last step passes a safe integer (the client's number and the server's bigint must agree to the gold).
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1098-hall-works-catalogue is APPLIED history; 1330-works-drawn-hall-works-catalogue (lane/levels-19-31, 2026-12-17): the works the home draws, 10 rows. */
export const OUT_NAME = '1330-works-drawn-hall-works-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
/* THE DATA (the rows, so the count) and THE RULE'S JS TWIN (workHoursPm) */
export const RULE_FILE = 'src/data/hall-works.js';
export const TWIN_FILE = 'tools/balance-program/redesign/sinks/ledger.mjs';
/* the Levels the twin is pinned at: the first, the band of the open grounds, the 20-400 checkpoints, past them, and the wage's last step */
export const PIN_LEVELS = Object.freeze([1, 2, 10, 30, 60, 97, 100, 151, 200, 258, 400, 1000, 2000, 4000]);

async function load(root) {
  const q = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + q);
  const [data, twin, wageData, danger] = await Promise.all([imp(RULE_FILE), imp(TWIN_FILE), imp('src/data/wage.js'), imp('src/data/danger.js')]);
  return { HALL_WORKS: data.HALL_WORKS, workHoursPm: twin.workHoursPm, wagePrice: wageData.wagePrice, wage: wageData.wage, stepMax: danger.DANGER.stepMax };
}

/** How many works there are: the data's rows (a work's name and look are the client's, keyed by the same ordinal). */
const countOf = (d) => (Array.isArray(d.HALL_WORKS.rows) ? d.HALL_WORKS.rows.length : NaN);

/** The resolved rows and pins of the data, refused on a defect. */
export function rowsOf(d) {
  const problems = [];
  const n = countOf(d);
  if (!Number.isInteger(n) || n < 1 || n > 1000) problems.push('the works must be 1 to 1,000 rows, got ' + n);
  if (Number.isInteger(n) && d.workHoursPm(n) !== null) problems.push('the rule prices work ' + n + ', past the last row (' + d.workHoursPm(n) + ')');
  const rows = [];
  for (let k = 0; Number.isInteger(n) && k < Math.min(n, 1000); k++) {
    const h = d.workHoursPm(k);
    if (!Number.isSafeInteger(h) || h < 1) { problems.push('work ' + k + ' costs ' + h + ' milli-hours: a whole, positive number of them is the unit'); continue; }
    if (rows.length && h < rows[rows.length - 1].hoursPm) problems.push('work ' + k + ' (' + h + ') costs less than work ' + (k - 1) + ' (' + rows[rows.length - 1].hoursPm + ')');
    rows.push({ ordinal: k, hoursPm: h });
  }
  if (problems.length) throw new Error('gen-hall-works: ' + problems.join('; '));
  /* the dearest price there can be stays a safe integer */
  const top = d.wagePrice(rows[rows.length - 1].hoursPm, d.stepMax);
  if (!Number.isSafeInteger(top)) throw new Error('gen-hall-works: the last work at step ' + d.stepMax + ' costs ' + top + ', past a safe integer');
  const ords = [...new Set([0, 1, Math.floor((rows.length - 1) / 2), rows.length - 1])].filter((k) => k < rows.length);
  const pins = [];
  for (const L of PIN_LEVELS) for (const k of ords) pins.push({ L, k, price: d.wagePrice(rows[k].hoursPm, L) });
  return { rows, pins, stepMax: d.stepMax, wageTop: d.wage(d.stepMax) };
}

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw(r) {
  const values = r.rows.map((w) => `  (${w.ordinal}, ${w.hoursPm})`).join(',\n');
  const digest = r.rows.map((w) => w.ordinal + ':' + w.hoursPm).join(',');
  const pinValues = r.pins.map((p) => `    (${p.L}, ${p.k}, ${p.price}::bigint)`).join(',\n');
  const last = r.rows[r.rows.length - 1];
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE HALL'S WORKS  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-hall-works.mjs from ${RULE_FILE} (HALL_WORKS.rows), ${TWIN_FILE} (workHoursPm)
--   and src/data/wage.js (wagePrice). Any hand edit FAILS \`node tools/gen-hall-works.mjs --check\`.
--
-- WHAT (lane/sw2-hall-work-buy, backend-architect, 2026-11-30; 12-targets section 9.5, 11-build-audit SW-2): the numbers the server
-- prices a work from, so none is typed twice.
--   hr_hall_works        ${r.rows.length} rows, rewritten whole: work n (ordinal 0 to ${r.rows.length - 1}) costs hours_pm milli-hours of the wage at the
--                        company's top hero's Level (${r.rows[0].hoursPm} for the first, ${last.hoursPm} for the last). A work's name and what
--                        it shows are the data's, keyed by the same ordinal; the server never holds them.
--   hr_hall_work_price   NEW, internal: work n's gold at Level L, div(hours_pm x hr_wage(L) + 999, 1000) (src/data/wage.js wagePrice);
--                        null for no such work.
-- READERS: 1099-hall-work-buy.sql (hr_hall_work_quote: the section \`hall_works\` and the verb hr_hall_work_buy).
-- ORDER: 1098 in its name, before 1099-hall-work-buy.sql. Idempotent: the table is made if missing and its rows rewritten whole, the
-- function restated, so a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added here. A catalogue table, RLS on, no policy, no grant to any client role; the twin revoked from every
-- client role. No row of any player is read or written.
-- REVERSIBLE: drop hr_hall_work_price and hr_hall_works (after 1099-hall-work-buy.sql's readers).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_wage(integer)') is null then
    raise exception 'PRECONDITION: the wage first (hr_wage, 1058-hunting-blocks-catalogue.generated.sql)'; end if;
  if public.hr_wage(${r.stepMax}) is distinct from ${r.wageTop}::bigint then
    raise exception 'PRECONDITION: hr_wage at the last step is %, src/data/wage.js says ${r.wageTop}: the wage moved without its twin', public.hr_wage(${r.stepMax}); end if;
end $mig$;

-- ── §1 THE TABLE AND ITS ROWS ────────────────────────────────────────────────
create table if not exists public.hr_hall_works (
  ordinal  int    primary key check (ordinal >= 0),
  hours_pm bigint not null check (hours_pm > 0)
);
alter table public.hr_hall_works enable row level security;
revoke all on public.hr_hall_works from public, anon, authenticated, service_role;
comment on table public.hr_hall_works is '${OUT_NAME}: the hall''s works, one row a work by ordinal (src/data/hall-works.js HALL_WORKS.rows), its price in milli-hours of the wage at the top hero''s Level (tools/gen-hall-works.mjs).';
delete from public.hr_hall_works;
insert into public.hr_hall_works (ordinal, hours_pm) values
${values};

-- ── §2 THE PRICE'S TWIN (internal) ───────────────────────────────────────────
create or replace function public.hr_hall_work_price(p_ordinal int, p_level int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_h bigint;
begin
  -- HALL-WORKS (${OUT_NAME}; src/data/wage.js wagePrice): work p_ordinal's hours_pm milli-hours of the wage at Level p_level, rounded
  -- up to the gold. hr_wage holds the step to 1 .. the scale's last step, as wageStep does. No such work: null.
  select h.hours_pm into v_h from public.hr_hall_works h where h.ordinal = p_ordinal;
  if v_h is null then return null; end if;
  return div(v_h::numeric * public.hr_wage(greatest(1, coalesce(p_level, 1))) + 999, 1000)::bigint;
end $fn$;

do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_hall_work_price(integer, integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke execute on function public.hr_hall_work_price(integer, integer) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4) ──────────────────────────────────────────────
-- The rows are the data's, in order; no client role reads the table or runs the twin; the twin answers the JS to the gold at every
-- pinned Level for the first, second, middle and last work; no work past the last is priced.
do $mig$
declare v_r record; v_p bigint;
begin
  if (select string_agg(h.ordinal || ':' || h.hours_pm, ',' order by h.ordinal) from public.hr_hall_works h)
     is distinct from '${digest}' then
    raise exception 'VERIFY(a): hr_hall_works is not the data''s ${r.rows.length} works'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_table_privilege(g.r, 'public.hr_hall_works', 'select')
                 or has_table_privilege(g.r, 'public.hr_hall_works', 'insert')
                 or has_table_privilege(g.r, 'public.hr_hall_works', 'update')
                 or has_table_privilege(g.r, 'public.hr_hall_works', 'delete')
                 or has_function_privilege(g.r, 'public.hr_hall_work_price(integer,integer)', 'execute')) then
    raise exception 'VERIFY(b): a client role reads or writes the hall''s works'; end if;
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.hr_hall_works'::regclass) then
    raise exception 'VERIFY(b): hr_hall_works has no row level security'; end if;
  for v_r in select * from (values
${pinValues}) p(l, k, price) loop
    v_p := public.hr_hall_work_price(v_r.k, v_r.l);
    if v_p is distinct from v_r.price then
      raise exception 'VERIFY(c): work % at Level % costs % in SQL, % in src/data/wage.js wagePrice', v_r.k, v_r.l, v_p, v_r.price; end if;
  end loop;
  if public.hr_hall_work_price(${r.rows.length}, 100) is not null or public.hr_hall_work_price(-1, 100) is not null then
    raise exception 'VERIFY(c): a work past the catalogue is priced'; end if;
  raise notice 'gen-hall-works: % works, the twin pinned at % points; all green', ${r.rows.length}, ${r.pins.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const plant = (name, patch) => {
    const d = { ...base, HALL_WORKS: { ...base.HALL_WORKS } };
    patch(d);
    try { rowsOf(d); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  /* a planted rule keeps the data's end (null past the last row), so each plant is refused for its own defect */
  const within = (fn) => (k) => (base.workHoursPm(k) === null ? null : fn(k));
  plant('no works', (d) => { d.HALL_WORKS.rows = []; });
  plant('no row list', (d) => { delete d.HALL_WORKS.rows; });
  plant('more than a thousand works', (d) => { d.HALL_WORKS.rows = Array.from({ length: 1001 }, (_, i) => ({ id: 'w' + i })); d.workHoursPm = (k) => (k < 1001 ? 1000 + k : null); });
  plant('a rule that prices a work past the last row', (d) => { d.workHoursPm = (k) => base.workHoursPm(Math.min(k, base.HALL_WORKS.rows.length - 1)); });
  plant('a work of no hours', (d) => { d.workHoursPm = within((k) => (k === 3 ? 0 : base.workHoursPm(k))); });
  plant('a work in a part of a milli-hour', (d) => { d.workHoursPm = within((k) => base.workHoursPm(k) + 0.5); });
  plant('a work cheaper than the one before it', (d) => { d.workHoursPm = within((k) => (k === 5 ? base.workHoursPm(4) - 1 : base.workHoursPm(k))); });
  plant('a last work past a safe integer at the last step', (d) => { d.workHoursPm = within((k) => base.workHoursPm(k) * 1e6); });
  const shipped = rowsOf(base);
  if (shipped.rows.length !== countOf(base)) bites.push('the shipped rule makes ' + shipped.rows.length + ' rows, not its count ' + countOf(base));
  const sql = buildSql(shipped);
  for (const k of ['VERIFY(a)', 'VERIFY(b)', 'VERIFY(c)', 'hr_hall_works', 'hr_hall_work_price']) if (!sql.includes(k)) bites.push('the file does not carry ' + k);
  if (bites.length) { console.error('gen-hall-works --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-hall-works --selftest: 8 refusals bite, the twin is pinned');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-hall-works --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-hall-works.mjs'); process.exit(1); }
      console.log('gen-hall-works --check: catalogue matches the hall works rule and the wage');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
