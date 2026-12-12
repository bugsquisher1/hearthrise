#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/lone-ranged.mjs — A LONE BOW OR MAGE PAYS NO MORE TO STAY STANDING THAN A LONE HAMMER, WATCHED OR CLOSED (lane/lone-ranged,
// 2026-11-29; src/data/monster-roles.js CLOSE, 12-targets 8.9.1 the close, RD-Q7 a "a lone hero is slower and fair").
//
// On the supply bands' rows (tools/balance-program/redesign/econ/supply-bands.mjs ROWS: Levels 10, 20, 32 and 44 on the Thicket, the Glade
// and the Warrens), Steady from the held start, MID kits, each cell holding its Level (held-four.mjs, the real engine), a lone hammer, bow
// and mage, each played twice: in 10 s settles (the hunt watched) and in 10-minute settles (the browser closed, the world through the
// settle's JSON at every cut). Each store use is priced as the server charges it (supply-basics.js storeUsePrice at the held depth's store
// step, src/core/wage.js depthStep) against the hour's pay (coin and sold loot, cell.mjs incomePerH), summed over the seeds.
//   LR-1  THE CLOSE ALONE: a lone bow's and a lone mage's food (the store rows of kind heal) is at most the lone hammer's share of its pay
//         on the same row plus SURVIVE_MARGIN, on both paths. A brute that reached a lone bow once kept it (the close), so it stood in the
//         swings in medium armor and ate 253 to 325 heals an hour, 0.12 to 0.46 of its pay against the hammer's 0.04 to 0.17
//         (MEASURED before CLOSE.slipsAlone, 2 seeds x 1 h). Slipping it, the bow eats 0.04 to 0.17 and the mage 0.05 to 0.18
//   LR-2  ONE ENGINE (CLAUDE.md section 6): the watched and the closed hunt answer the same pay, store uses, eats and held step, digit for
//         digit, on every row and style, read on CARRIED cells (the hero's Level and skills grow as the server carries them). The hold is not
//         a path: it starts every settle again at the cell's Level and skills, and inside one settle the engine still grows them, so a held
//         cell moves with the cut (tests/hunt-core/fixtures/play-ground.mjs: "Compare cuts with neither"). MEASURED on LEVEL_HOURS.firstS 20
//         (lane/newcomer-pace): the held Level 10 mage's kit read 0.254 watched and 0.260 closed, its carried cuts alike digit for digit
//   (printed) each lone style's whole kit by line. The bow's arrows (a shot a swing, a whole gold a shot at Levels 20 to 44: 0.31 to 0.32
//   of its pay) are the store's price line, not the close's (.claude/coordination/HANDOFFS.md 2026-11-29 lane/lone-ranged); this guard
//   holds the close's half and names the arrow line in its print.
//
//   node tests/lone-ranged.mjs                         the guard (4 rows x 3 styles x 2 seeds x 2 cuts x held and carried x 1 h)
//   node tests/lone-ranged.mjs --keep-world            the guard, and its measured world written for the --mutate after it
//   node tests/lone-ranged.mjs --mutate [--reuse-world]  planted readings must each turn their own arm red (the rule in the engine is
//                                                      held by tests/hunt-core/monster-roles.mjs close and play, whose mutants plant it back)
// ci-step: economy-selftests | Lone bow - alone it slips a brute and eats no more than a lone hammer, watched or closed
// ci-run: node tests/lone-ranged.mjs --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/lone-ranged.mjs --mutate --reuse-world
// mutant-anchors: none — every mutant is a planted reading of the measured world, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { BASIC_SUPPLIES, storeUsePrice } from '../src/data/supply-basics.js';
import { depthStep } from '../src/core/wage.js';
import { playCells } from '../tools/balance-program/redesign/held-four.mjs';
import { ROWS } from '../tools/balance-program/redesign/econ/supply-bands-rows.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const STYLES = ['hammer', 'bow', 'mage'];
/* the two paths: the live view's settle cut, and a long one (any cut walks the same swings, TICK-1) */
export const CUTS = Object.freeze({ watched: 10000, closed: 600000 });
export const SURVIVE_MARGIN = 0.05;
const SEEDS = 2, HOURS = 1;
const WORLD_FILE = join(tmpdir(), 'hr-lone-ranged-world.json');
const KIND = Object.fromEntries(BASIC_SUPPLIES.map((b) => [b.id, b.kind]));

/* a held cell (LR-1: its Level's band) and a carried one (LR-2: the path, `carried` on the id) */
const cellId = (L, style, cut, carried) => L + ':' + style + ':' + cut + (carried ? ':carried' : '');

/** The measured world: { [cellId]: { ground, L, seeds: [{ held, pay, uses, eats }] } }, one cell a row, style, cut and path (held, carried). */
export async function measure() {
  const cells = [];
  for (const [L, ground] of ROWS) for (const s of STYLES) for (const [cut, ms] of Object.entries(CUTS)) for (const carried of [false, true]) {
    cells.push({ id: cellId(L, s, cut, carried), ground, L, styles: [s], risk: 'steady', hours: HOURS, seeds: SEEDS, ...(carried ? {} : { holdLevel: true }), windowMs: ms });
  }
  const r = await playCells(ROOT, cells);
  const w = {};
  for (const c of cells) {
    const got = r[c.id];
    w[c.id] = { ground: c.ground, L: c.L, seeds: got.seats.map((seat, i) => ({ held: got.heldSeeds[i], pay: seat[0].incomePerH, uses: seat[0].buysPerH, eats: seat[0].eatsPerH })) };
  }
  return w;
}

/** A cell's store bill by row kind (heal, mana, ammo) and its pay, over its seeds, each use at the held depth's store step. Pure. */
export function billOf(cell) {
  const by = {};
  let pay = 0;
  for (const s of cell.seeds) {
    pay += s.pay;
    const step = depthStep(cell.ground, s.held) ?? cell.L;
    for (const [id, n] of Object.entries(s.uses || {})) {
      const k = KIND[id] || 'other';
      by[k] = (by[k] || 0) + n * (storeUsePrice(id, step) || 0);
    }
  }
  return { pay, by, share: (k) => (pay > 0 ? (by[k] || 0) / pay : NaN), total: pay > 0 ? Object.values(by).reduce((a, g) => a + g, 0) / pay : NaN };
}

/** The verdict on a world: { lines, red: [why] }. Pure. */
export function judge(w) {
  const lines = [], red = [];
  for (const [L, ground] of ROWS) for (const cut of Object.keys(CUTS)) {
    const at = (s) => w[cellId(L, s, cut)];
    if (STYLES.some((s) => !at(s) || !at(s).seeds || !at(s).seeds.length)) { red.push(`LR-1 Level ${L} ${cut}: a lone style was never measured`); continue; }
    const hammer = billOf(at('hammer')).share('heal');
    for (const s of STYLES) {
      const b = billOf(at(s)), heal = b.share('heal');
      const line = Object.entries(b.by).map(([k, g]) => k + ' ' + (g / b.pay).toFixed(3)).join(', ');
      lines.push(`  Level ${String(L).padEnd(3)} ${ground.padEnd(20)} ${cut.padEnd(8)} ${s.padEnd(7)} kit ${b.total.toFixed(3)} (${line})`);
      if (s === 'hammer') continue;
      if (!(Number.isFinite(heal) && Number.isFinite(hammer) && heal <= hammer + SURVIVE_MARGIN)) {
        red.push(`LR-1 Level ${L} ${cut}: a lone ${s}'s food is ${Number.isFinite(heal) ? heal.toFixed(3) : 'n/a'} of its pay, the lone hammer's ${Number.isFinite(hammer) ? hammer.toFixed(3) : 'n/a'} + ${SURVIVE_MARGIN}`);
      }
    }
  }
  const [first, ...rest] = Object.keys(CUTS);
  for (const [L] of ROWS) for (const s of STYLES) {
    const a = w[cellId(L, s, first, true)];
    for (const cut of rest) {
      const b = w[cellId(L, s, cut, true)];
      if (!a || !b || JSON.stringify(a.seeds) !== JSON.stringify(b.seeds)) red.push(`LR-2 Level ${L} ${s}: the ${first} hunt and the ${cut} one differ (one engine, any cut)`);
    }
  }
  return { lines, red };
}

/* ── the proof: planted readings, each red on its own arm, and the controls green ── */
const clone = (x) => JSON.parse(JSON.stringify(x));
/** `w` with cell `id`'s heal uses scaled so its food share reads `share` of its pay (each seed alike), on both cuts (so the two paths
    still agree and only LR-1 can turn). */
function plantHeal(w, id, share) {
  const m = clone(w);
  for (const cut of Object.keys(CUTS)) healTo(m[id.replace(/:[a-z]+$/, ':' + cut)], share);
  return m;
}
function healTo(c, share) {
  const b = billOf(c), now = b.share('heal');
  const k = now > 0 ? share / now : null;
  for (const s of c.seeds) for (const u of Object.keys(s.uses)) if (KIND[u] === 'heal') s.uses[u] = k === null ? s.uses[u] : s.uses[u] * k;
  if (k === null) { const food = BASIC_SUPPLIES.find((x) => x.kind === 'heal').id; for (const s of c.seeds) s.uses[food] = (share * s.pay) / (storeUsePrice(food, depthStep(c.ground, s.held) ?? c.L) || 1); }
}
export function mutants(w) {
  const [L] = ROWS[ROWS.length - 1], ham = (cut) => billOf(w[cellId(L, 'hammer', cut)]).share('heal');
  const closedOne = (f, carried = true) => { const m = clone(w); f(m[cellId(L, 'bow', 'closed', carried)].seeds[0]); return m; };
  return [
    ['LR-1 the close holds a lone bow again (its food the held reading, the hammer\'s + 0.29)', plantHeal(w, cellId(L, 'bow', 'watched'), ham('watched') + 0.29), 'LR-1'],
    ['LR-1 a lone bow just over the margin', plantHeal(w, cellId(L, 'bow', 'closed'), ham('closed') + SURVIVE_MARGIN + 0.002), 'LR-1'],
    ['LR-1 a lone mage held to a tank\'s bill', plantHeal(w, cellId(ROWS[1][0], 'mage', 'watched'), billOf(w[cellId(ROWS[1][0], 'hammer', 'watched')]).share('heal') + 0.1), 'LR-1'],
    ['LR-1 a lone style never measured', (() => { const m = clone(w); delete m[cellId(ROWS[0][0], 'mage', 'closed')]; return m; })(), 'LR-1'],
    ['LR-2 the closed hunt eats one more', closedOne((s) => { s.eats = { ...s.eats, store: s.eats.store + 1 }; }), 'LR-2'],
    ['LR-2 the closed hunt pays one gold more', closedOne((s) => { s.pay += 1; }), 'LR-2'],
    ['LR-2 the closed hunt buys one more arrow', closedOne((s) => { const k = Object.keys(s.uses)[0]; s.uses[k] += 1; }), 'LR-2'],
    ['LR-2 the closed hunt holds one step deeper', closedOne((s) => { s.held += 1; }), 'LR-2'],
    ['LR-2 a carried cut never measured', (() => { const m = clone(w); delete m[cellId(ROWS[0][0], 'mage', 'closed', true)]; return m; })(), 'LR-2'],
    ['control: a lone bow just under the margin', plantHeal(w, cellId(L, 'bow', 'watched'), ham('watched') + SURVIVE_MARGIN - 0.002), null],
    /* the hold re-seats the hero every settle, so its two cuts may differ (the header); only the carried path is the engine's */
    ['control: the held closed hunt eats one more (the hold is not a path)', closedOne((s) => { s.eats = { ...s.eats, store: s.eats.store + 1 }; }, false), null],
  ];
}

async function main() {
  const args = process.argv.slice(2);
  let w;
  if (args.includes('--reuse-world')) {
    try { w = JSON.parse(readFileSync(WORLD_FILE, 'utf8')); } catch { console.error('lone-ranged: no kept world at ' + WORLD_FILE + ' (run with --keep-world first)'); process.exit(2); }
  } else {
    try { w = await measure(); } catch (e) { console.error('lone-ranged: ' + e.message); process.exit(2); }
  }
  if (args.includes('--keep-world')) writeFileSync(WORLD_FILE, JSON.stringify(w));
  const v = judge(w);
  if (args.includes('--mutate')) {
    if (v.red.length) { console.error('lone-ranged --mutate: the shipped game is already red (run the guard):\n  ' + v.red.join('\n  ')); process.exit(1); }
    let miss = 0;
    for (const [name, m, arm] of mutants(w)) {
      const red = judge(m).red.filter((x) => x.startsWith(arm || 'LR-')).length > 0, ok = red === (arm !== null);
      console.log(`  ${ok ? 'ok  ' : 'MISS'} ${name}`);
      if (!ok) miss += 1;
    }
    if (miss) { console.error(`lone-ranged --mutate: ${miss} case(s) wrong`); process.exit(1); }
    console.log('lone-ranged --mutate: every planted reading judged as it must be');
    return;
  }
  console.log(`lone-ranged: a lone style's store kit a head an hour, Steady, MID, held start, ${SEEDS} seeds x ${HOURS} h, watched (10 s settles) and closed (10 min)`);
  for (const l of v.lines) console.log(l);
  if (v.red.length) { console.error('FAIL lone-ranged:\n  ' + v.red.join('\n  ')); process.exit(1); }
  console.log('PASS lone-ranged: LR-1 a lone bow and mage eat no more than a lone hammer + ' + SURVIVE_MARGIN + ' of pay, LR-2 watched and closed alike on the carried path');
}

if (isMain(import.meta.url)) main().catch((e) => { console.error('lone-ranged: ' + (e && e.stack || e)); process.exit(2); });
