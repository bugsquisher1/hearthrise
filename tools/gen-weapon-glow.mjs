#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-weapon-glow.mjs — GENERATE THE SERVER'S CATALOGUE OF THE WEAPON GLOW'S GOLD TIERS (lane/gl2-glow-buy, backend-architect,
//   2026-11-30; docs/design/redesign/12-targets.md section 9.5a, 11-build-audit.md GL-2).
//
// The glow is data (src/data/hall-works.js WEAPON_GLOW: scope 'hero' and the gold tiers in the order they are bought, each its own
// hoursPm milli-hours of the hero's own Level wage; GL-1 draws them). Tyler 2026-11-30: "top glows for Crowns, base glow for gold": the
// Crowns tiers are not rows here, the Crowns store holds them. The price function is the wage's one (src/data/wage.js wagePrice:
// ceil(hoursPm x wage(step) / 1000), the step being the hero's Level). This writes the server's copy and its twin, with a self-check that
// pins the twin to the JS:
//   hr_weapon_glows               one row a gold tier: tier (the data's id), ordinal (its place in the buying order), hours_pm. A tier's
//                                 name and color are the data's (the client's), never the server's
//   hr_weapon_glow_price(t, L)    gold tier t's gold at Level L: div(hours_pm x hr_wage(L) + 999, 1000); null for no such tier
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-weapon-glow.mjs            write OUT_NAME
//   node tools/gen-weapon-glow.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-weapon-glow.mjs --selftest every refusal bites
//
// mutant-anchors: none — --selftest plants defects in an in-memory copy of the data; no tracked file is patched
//
// REFUSES (throws, nothing written): a scope that is not 'hero' (the server sells and keeps a glow per hero; an account glow is another
// table and another lock); a tier list that is not 1 to 50 rows; a tier id that is not a short lower-case word, or one used twice; a tier
// of no hours or of a part of a milli-hour; a tier cheaper than or as cheap as the one before it (the ladder only climbs, so the order is
// the price's); and a last tier whose price at the wage's last step passes a safe integer (the client's number and the server's bigint
// must agree to the gold).
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1100-weapon-glow-catalogue.generated.sql is APPLIED history. 3295 (2026-12-27): Ember Glow 150 h to 20 h, Steel Glow 300 h to 430 h; two prices, no
   function body, no row of any player. */
export const OUT_NAME = '3295-ember-glow-price-weapon-glow-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
/* THE DATA: the gold tiers, in order, and the scope */
export const RULE_FILE = 'src/data/hall-works.js';
/* the Levels the twin is pinned at: the first, the band of the open grounds, the 20-400 checkpoints, past them, and the wage's last step */
export const PIN_LEVELS = Object.freeze([1, 2, 10, 30, 60, 97, 100, 151, 200, 258, 400, 1000, 2000, 4000]);
/* a tier id the server keys rows on and the client sends: the verbs refuse anything else before a lock is taken */
export const TIER_ID = /^[a-z0-9_]{1,32}$/;

async function load(root) {
  const q = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + q);
  const [data, wageData, danger] = await Promise.all([imp(RULE_FILE), imp('src/data/wage.js'), imp('src/data/danger.js')]);
  return { WEAPON_GLOW: data.WEAPON_GLOW, wagePrice: wageData.wagePrice, wage: wageData.wage, stepMax: danger.DANGER.stepMax };
}

/** The resolved rows and pins of the data, refused on a defect. */
export function rowsOf(d) {
  const problems = [];
  const g = d.WEAPON_GLOW || {};
  if (g.scope !== 'hero') problems.push('WEAPON_GLOW.scope is ' + JSON.stringify(g.scope) + ': the server sells and keeps a glow per hero');
  const tiers = Array.isArray(g.gold) ? g.gold : null;
  if (!tiers || tiers.length < 1 || tiers.length > 50) problems.push('the gold tiers must be 1 to 50 rows, got ' + (tiers ? tiers.length : String(g.gold)));
  const rows = [];
  const seen = new Set();
  for (let k = 0; tiers && k < Math.min(tiers.length, 50); k++) {
    const t = tiers[k] || {};
    const h = t.hoursPm;
    if (typeof t.id !== 'string' || !TIER_ID.test(t.id)) { problems.push('tier ' + k + ' has id ' + JSON.stringify(t.id) + ': a short lower-case word is the key'); continue; }
    if (seen.has(t.id)) { problems.push('tier id ' + t.id + ' is used twice'); continue; }
    seen.add(t.id);
    if (!Number.isSafeInteger(h) || h < 1) { problems.push('tier ' + t.id + ' costs ' + h + ' milli-hours: a whole, positive number of them is the unit'); continue; }
    if (rows.length && h <= rows[rows.length - 1].hoursPm) problems.push('tier ' + t.id + ' (' + h + ') is not dearer than ' + rows[rows.length - 1].tier + ' (' + rows[rows.length - 1].hoursPm + ')');
    rows.push({ tier: t.id, ordinal: k, hoursPm: h });
  }
  if (problems.length) throw new Error('gen-weapon-glow: ' + problems.join('; '));
  /* the dearest price there can be stays a safe integer */
  const top = d.wagePrice(rows[rows.length - 1].hoursPm, d.stepMax);
  if (!Number.isSafeInteger(top)) throw new Error('gen-weapon-glow: the last tier at step ' + d.stepMax + ' costs ' + top + ', past a safe integer');
  const pins = [];
  for (const L of PIN_LEVELS) for (const r of rows) pins.push({ L, tier: r.tier, price: d.wagePrice(r.hoursPm, L) });
  return { rows, pins, stepMax: d.stepMax, wageTop: d.wage(d.stepMax) };
}

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw(r) {
  const values = r.rows.map((w) => `  ('${w.tier}', ${w.ordinal}, ${w.hoursPm})`).join(',\n');
  const digest = r.rows.map((w) => w.ordinal + ':' + w.tier + ':' + w.hoursPm).join(',');
  const pinValues = r.pins.map((p) => `    (${p.L}, '${p.tier}', ${p.price}::bigint)`).join(',\n');
  const first = r.rows[0];
  const last = r.rows[r.rows.length - 1];
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE WEAPON GLOW'S GOLD TIERS  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-weapon-glow.mjs from ${RULE_FILE} (WEAPON_GLOW.gold, scope hero) and src/data/wage.js (wagePrice).
--   Any hand edit FAILS \`node tools/gen-weapon-glow.mjs --check\`.
--
-- WHAT (lane/gl2-glow-buy, backend-architect, 2026-11-30; 12-targets section 9.5a, 11-build-audit GL-2): the numbers the server prices a
-- glow from, so none is typed twice.
--   hr_weapon_glows        ${r.rows.length} rows, rewritten whole: the gold tiers in the order a hero buys them (ordinal 0 to ${r.rows.length - 1}), each
--                          hours_pm milli-hours of the wage at the hero's own Level (${first.tier} ${first.hoursPm}, ${last.tier} ${last.hoursPm}).
--                          A tier's name and color are the data's, keyed by the same id; the server never holds them. The Crowns
--                          tiers are not here (Tyler 2026-11-30: "top glows for Crowns, base glow for gold"); the Crowns store holds them.
--   hr_weapon_glow_price   internal, restated: tier t's gold at Level L, div(hours_pm x hr_wage(L) + 999, 1000) (src/data/wage.js wagePrice);
--                          null for no such tier.
-- READERS: 1101-weapon-glow.sql (hr_weapon_glow_quote: the section \`weapon_glow\` and the verb hr_weapon_glow_buy).
-- ORDER: ${OUT_NAME.slice(0, 4)} in its name, after 1100 and 1101-weapon-glow.sql (a re-seed: the readers are in place). Idempotent: the table is made if missing and its rows rewritten whole, the
-- function restated, so a second apply is byte-identical. No begin/commit (CLAUDE.md §2).
-- EXPLOIT SURFACE: none added here. A catalogue table, RLS on, no policy, no grant to any client role; the twin revoked from every
-- client role. No row of any player is read or written.
-- REVERSIBLE: apply 1100-weapon-glow-catalogue.generated.sql again.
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
create table if not exists public.hr_weapon_glows (
  tier     text   primary key check (tier ~ '^[a-z0-9_]{1,32}$'),
  ordinal  int    not null unique check (ordinal >= 0),
  hours_pm bigint not null check (hours_pm > 0)
);
alter table public.hr_weapon_glows enable row level security;
revoke all on public.hr_weapon_glows from public, anon, authenticated, service_role;
comment on table public.hr_weapon_glows is '${OUT_NAME}: the weapon glow''s gold tiers, one row a tier in the order a hero buys them (src/data/hall-works.js WEAPON_GLOW.gold), its price in milli-hours of the wage at the hero''s own Level (tools/gen-weapon-glow.mjs).';
delete from public.hr_weapon_glows;
insert into public.hr_weapon_glows (tier, ordinal, hours_pm) values
${values};

-- ── §2 THE PRICE'S TWIN (internal) ───────────────────────────────────────────
create or replace function public.hr_weapon_glow_price(p_tier text, p_level int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_h bigint;
begin
  -- WEAPON-GLOW (${OUT_NAME}; src/data/wage.js wagePrice): gold tier p_tier's hours_pm milli-hours of the wage at Level p_level,
  -- rounded up to the gold. hr_wage holds the step to 1 .. the scale's last step, as wageStep does. No such tier: null.
  select g.hours_pm into v_h from public.hr_weapon_glows g where g.tier = p_tier;
  if v_h is null then return null; end if;
  return div(v_h::numeric * public.hr_wage(greatest(1, coalesce(p_level, 1))) + 999, 1000)::bigint;
end $fn$;

do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_weapon_glow_price(text, integer) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke execute on function public.hr_weapon_glow_price(text, integer) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4) ──────────────────────────────────────────────
-- The rows are the data's, in order; no client role reads the table or runs the twin; the twin answers the JS to the gold at every
-- pinned Level for every tier; no tier the data does not name is priced.
do $mig$
declare v_r record; v_p bigint;
begin
  if (select string_agg(g.ordinal || ':' || g.tier || ':' || g.hours_pm, ',' order by g.ordinal) from public.hr_weapon_glows g)
     is distinct from '${digest}' then
    raise exception 'VERIFY(a): hr_weapon_glows is not the data''s ${r.rows.length} gold tiers'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_table_privilege(g.r, 'public.hr_weapon_glows', 'select')
                 or has_table_privilege(g.r, 'public.hr_weapon_glows', 'insert')
                 or has_table_privilege(g.r, 'public.hr_weapon_glows', 'update')
                 or has_table_privilege(g.r, 'public.hr_weapon_glows', 'delete')
                 or has_function_privilege(g.r, 'public.hr_weapon_glow_price(text,integer)', 'execute')) then
    raise exception 'VERIFY(b): a client role reads or writes the weapon glow''s tiers'; end if;
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.hr_weapon_glows'::regclass) then
    raise exception 'VERIFY(b): hr_weapon_glows has no row level security'; end if;
  for v_r in select * from (values
${pinValues}) p(l, tier, price) loop
    v_p := public.hr_weapon_glow_price(v_r.tier, v_r.l);
    if v_p is distinct from v_r.price then
      raise exception 'VERIFY(c): tier % at Level % costs % in SQL, % in src/data/wage.js wagePrice', v_r.tier, v_r.l, v_p, v_r.price; end if;
  end loop;
  if public.hr_weapon_glow_price('no_such_tier', 100) is not null or public.hr_weapon_glow_price(null, 100) is not null then
    raise exception 'VERIFY(c): a tier past the catalogue is priced'; end if;
  raise notice 'gen-weapon-glow: % gold tiers, the twin pinned at % points; all green', ${r.rows.length}, ${r.pins.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const plant = (name, patch) => {
    const d = { ...base, WEAPON_GLOW: { ...base.WEAPON_GLOW, gold: base.WEAPON_GLOW.gold.map((t) => ({ ...t })) } };
    patch(d);
    try { rowsOf(d); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  const n = base.WEAPON_GLOW.gold.length;
  plant('an account scope', (d) => { d.WEAPON_GLOW.scope = 'account'; });
  plant('no scope', (d) => { delete d.WEAPON_GLOW.scope; });
  plant('no tiers', (d) => { d.WEAPON_GLOW.gold = []; });
  plant('no tier list', (d) => { delete d.WEAPON_GLOW.gold; });
  plant('more than fifty tiers', (d) => { d.WEAPON_GLOW.gold = Array.from({ length: 51 }, (_, i) => ({ id: 't' + i, hoursPm: 1000 + i })); });
  plant('a tier id with a capital', (d) => { d.WEAPON_GLOW.gold[0].id = 'Ember'; });
  plant('a tier id with a quote', (d) => { d.WEAPON_GLOW.gold[0].id = "em'ber"; });
  plant('a tier id used twice', (d) => { d.WEAPON_GLOW.gold[n - 1].id = d.WEAPON_GLOW.gold[0].id; });
  plant('a tier of no hours', (d) => { d.WEAPON_GLOW.gold[0].hoursPm = 0; });
  plant('a tier in a part of a milli-hour', (d) => { d.WEAPON_GLOW.gold[0].hoursPm += 0.5; });
  plant('a tier as cheap as the one before it', (d) => { d.WEAPON_GLOW.gold[n - 1].hoursPm = d.WEAPON_GLOW.gold[n - 2].hoursPm; });
  plant('a last tier past a safe integer at the last step', (d) => { d.WEAPON_GLOW.gold[n - 1].hoursPm *= 1e6; });
  if (n < 2) bites.push('the shipped data has ' + n + ' gold tier(s): the order plants need two');
  const shipped = rowsOf(base);
  if (shipped.rows.length !== n) bites.push('the shipped data makes ' + shipped.rows.length + ' rows, not its ' + n + ' tiers');
  const sql = buildSql(shipped);
  for (const k of ['VERIFY(a)', 'VERIFY(b)', 'VERIFY(c)', 'hr_weapon_glows', 'hr_weapon_glow_price']) if (!sql.includes(k)) bites.push('the file does not carry ' + k);
  if (bites.length) { console.error('gen-weapon-glow --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-weapon-glow --selftest: 12 refusals bite, the twin is pinned');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-weapon-glow --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-weapon-glow.mjs'); process.exit(1); }
      console.log('gen-weapon-glow --check: catalogue matches WEAPON_GLOW.gold and the wage');
    } else {
      await writeFile(OUT, sql);
      console.log('wrote ' + OUT);
    }
  }
}
