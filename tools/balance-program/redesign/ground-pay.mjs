// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/ground-pay.mjs — MEASURE WHAT EVERY GROUND PAYS, AND WRITE src/data/ground-pay.js (the designer, lane/qa12-advice,
// 2026-12-03; docs/design/redesign/12-targets.md 22.5 and 22.6).
//
//   node tools/balance-program/redesign/ground-pay.mjs --measure <out.json> [--workers N] [--seed S]   play the grid on the real settle, one seed a file (resumes)
//   node tools/balance-program/redesign/ground-pay.mjs --write <in.json>[,<in.json> ...]               the mean of the files, cut to the fewest Levels, into
//                                                                                                      src/data/ground-pay.js (then node tools/gen-gold-estimate.mjs)
//   --grounds a,b (with either): only those grounds are played, and only their rows are written; every other ground keeps the rows it has
//   --shapes pair,mage (with either): only those shapes are played, and only their rows are written (a rule that moves a small company's pay alone,
//                   S-125, leaves the four's rows to the number)
//   --past (with either): only the Levels past each ground's last one are played, and only those rows are written (a new fadeSteps moves nothing inside a band)
//   --recoin <old ground-rates.js>     only what a kill pays moved: every open ground's gold and net x its new coin level over the old, on the coin's
//                   share of its hour (ground-pay-rates.json), and its Level XP x its new lean (xpPm) over the old, and under its reference Level both x its new first Levels' steps (entrySteps). Seconds, where the whole grid is hours. tests/ground-advice.mjs plays cells of the result
//   --refade <old checkout>     once, after --lift and --write --past: the played rows past each last Level held to that checkout's table wherever a kill in this engine pays no less
//                   than in that one (refaded), so no estimate falls while pay rises. --played <ground-rates.js>: the steps the rows were played on, where they moved since. Repeat with
//                   ground-rates.mjs --past from the same played table until no steps move
//   --lift <cells.json>,... --grounds a,b   combat or gear moved: each of those grounds times what its cells played over what the table tells (lifted), the four and the smaller parties apart, where that is over RATE_RULE.goldBand
//   --measure <out.json> --sample   a few cells a ground: its first, reference and last Level on the given bar, from the hold the table tells
//   --lift <now.json> --against <was.json>   the same cells played in this checkout and in one without the change: each ground times now over was (pairedLift), whatever its size, since
//                   both halves met the same dice. For a change too small for a lone hour to show (more monster Health from Level 50, 2026-12-26)
//
// THE GRID: every open ground (and the Levels past its band, since a company may stay), seven shapes (the starter four and pair, and each role alone), two
// bars (`given`: start-kit.js START_BAR and the role's own moves; `own`: a recorded player's, tools/balance-sim/played.mjs), two openings (`floor`: Depth 1, a
// new company; `hold`: DANGER.startMargin under what that company held after its hour from the floor, a returning one), one hour on Steady, the Level held, the
// MID kit, each store use at the server's price. THE CELLAR (12-targets 22.9, QA pass 13: 21,000 and 12,000 told at Level 1, 15,127 and 6,908 made): it ends itself at
// Level 5, 7 to 17 minutes in, so its cells are that hunt, in the start kit, the Level not held, its rates an hour over the minutes hunted. A cell is { xpPm, grPm, netPm, held }: Level XP over the hours table, coin and sold loot over the wage, the
// same less the store's bill, and the step it held, permille.
// PURE ESM; Node only.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from '../../../tests/_is-main.mjs';
import { playCells, tableRate } from './held-four.mjs';
import { DANGER_GROUNDS, DANGER, PAY } from '../../../src/data/danger.js';
import { HUNT_INDEX } from '../../../src/data/hunts.js';
import { storeUsePrice } from '../../../src/data/supply-basics.js';
import { GROUND_PAY, GROUND_PAY_OWN } from '../../../src/data/ground-pay.js';
import { RATE_RULE } from '../../lib/ground-rates.mjs';
import { depthStep, wage, levelStep } from '../../../src/core/wage.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const KNOTS = Object.freeze([2, 4, 5, 8, 10, 12, 14, 16, 18, 20, 23, 27, 32, 38, 45, 50, 55, 60, 70, 85, 110, 125, 140, 157, 170]);
const CELLAR_KNOTS = Object.freeze([1, 2, 4]);
/* a ground's own band edges join the knots: its floor, its top and the Level past it, where a fade turns (2026-12-14: Hobb's Fell 62-70 was
   measured at 70 alone and the Saltings 77-88 at 85 alone, so 62-69 read the 70 row and 71 read halfway to 85 while the fade had already
   cut the hour, and tests/ground-advice.mjs GA-STEP told a four at 71 to stay) */
export const knotsOf = (g) => { const [lo, hi] = HUNT_INDEX[g].band; return [...new Set([...KNOTS, lo, hi, hi + 1])].sort((a, b) => a - b); };
/* past a band's top the pay moves slowly: these are enough (to 170 since the six grounds opened to Gallowgate's 168, 2026-12-18: a four past Krell's
   Hold was told nothing after 110, so no step up could be read) */
const PAST = Object.freeze([23, 32, 45, 60, 85, 110, 125, 140, 157, 170]);
export const SHAPE_STYLES = Object.freeze({ four: ['tank', 'bow', 'mage', 'healer'], pair: ['tank', 'healer'], melee_dps: ['hammer'], ranger: ['bow'], mage: ['mage'], healer: ['healer'], tank: ['tank'] });
export const OPEN = Object.freeze(Object.keys(DANGER_GROUNDS).filter((g) => HUNT_INDEX[g] && HUNT_INDEX[g].staged !== true));

/** One cell of the grid as held-four.mjs plays it. `hours`, `seeds`, `windowMs` may be moved by a caller (tests/ground-advice.mjs). */
export const cellOf = (ground, L, shape, bar, start, more = {}) => ({ id: [ground, L, shape, bar].join(' '), ground, L, styles: SHAPE_STYLES[shape], risk: 'steady', hours: 1, seeds: 1,
  holdLevel: ground !== 'mill_cellar', ...(ground === 'mill_cellar' ? { gear: 'low' } : {}), windowMs: 30000, start, ...(bar === 'given' ? { startBar: true } : {}), ...more });

/** A played cell's numbers: { xp, gold, net } a head an hour and { xpPm, grPm, netPm, held, deaths }. */
export async function readCell(c, x) {
  const bills = x.seats.map((seat, i) => {
    const held = Number.isFinite(x.heldSeeds[i]) ? x.heldSeeds[i] : DANGER_GROUNDS[c.ground].floorStep;
    return seat.reduce((a, s) => a + Object.entries(s.buysPerH).reduce((b, [id, n]) => b + n * (storeUsePrice(id, depthStep(c.ground, held)) || 0), 0), 0) / seat.length;
  });
  const net = x.incomeHeadH - bills.reduce((a, b) => a + b, 0) / bills.length, table = await tableRate(ROOT, c.L), w = wage(levelStep(c.L));
  return { xp: x.xpHeadH, gold: x.incomeHeadH, net, xpPm: Math.round(1000 * x.xpHeadH / table), grPm: Math.round(1000 * x.incomeHeadH / w), netPm: Math.round(1000 * net / w),
    held: Math.round(x.held), deaths: x.deaths };
}

async function measure(out, workers, seed, only = OPEN, shapes = Object.keys(SHAPE_STYLES), past = false, near = null) {
  const grid = [];
  for (const g of only) for (const L of g === 'mill_cellar' ? CELLAR_KNOTS : knotsOf(g)) {
    const [lo, hi] = HUNT_INDEX[g].band;
    if (past && L <= hi) continue;
    if (near !== null && L > hi + near) continue;
    if (g !== 'mill_cellar' && (L < lo || (L > hi + 12 && !PAST.includes(L)))) continue;
    for (const shape of shapes) for (const bar of ['given', 'own']) grid.push([g, L, shape, bar]);
  }
  const res = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
  for (const tag of ['floor', 'hold']) for (let i = 0; i < grid.length; i += 120) {
    const part = grid.slice(i, i + 120).map((k) => cellOf(...k, tag === 'floor' ? DANGER_GROUNDS[k[0]].floorStep
      : Math.max(DANGER_GROUNDS[k[0]].floorStep, res[k.join(' ') + ' floor'].held - DANGER.startMargin), { seedBase: seed })).filter((c) => !res[c.id + ' ' + tag]);
    if (!part.length) continue;
    const got = await playCells(ROOT, part, { workers });
    for (const c of part) res[c.id + ' ' + tag] = await readCell(c, got[c.id]);
    writeFileSync(out, JSON.stringify(res));
    console.log(tag, Math.min(grid.length, i + 120), '/', grid.length);
  }
}

/** A few cells a ground, each from the hold the table tells, so two checkouts play the same hours (--lift --against). */
async function sample(out, workers, seed, only, shapes) {
  const cells = only.flatMap((g) => [...new Set([HUNT_INDEX[g].band[0], DANGER_GROUNDS[g].refLevel, HUNT_INDEX[g].band[1]])].flatMap((L) => shapes.map((shape) =>
    cellOf(g, L, shape, 'given', Math.round(rowAt(GROUND_PAY[g][shape], L)[7]), { seedBase: seed }))));
  const got = await playCells(ROOT, cells, { workers }), res = {};
  for (const c of cells) res[c.id + ' hold'] = await readCell(c, got[c.id]);
  writeFileSync(out, JSON.stringify(res));
  console.log('sampled ' + cells.length + ' cells into ' + out);
}

/* the fewest of `rows` ([Level, six numbers, hold]) that read every one of them back within `off` permille (the hold within 12 steps), straight between */
function cut(rows, off) {
  const keep = new Set([0, rows.length - 1]);
  const fit = (a, b, i) => rows[a].map((v, k) => (k === 0 ? 0 : v + ((rows[b][k] - v) * (rows[i][0] - rows[a][0])) / Math.max(1, rows[b][0] - rows[a][0])));
  const walk = (a, b) => {
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) { const f = fit(a, b, i); for (let k = 1; k < rows[i].length; k++) { const d = Math.abs(f[k] - rows[i][k]) / (k === 7 ? 12 / off : 1); if (d > worst) { worst = d; at = i; } } }
    if (worst > off) { keep.add(at); walk(a, at); walk(at, b); }
  };
  if (rows.length > 2) walk(0, rows.length - 1);
  return rows.filter((_, i) => keep.has(i));
}

/** Both tables into src/data/ground-pay.js, its header kept. */
function save(pay, own) {
  const block = (o, f) => Object.entries(o).map(([g, v]) => `  ${g}: Object.freeze({\n` + Object.entries(v).map(([s, r]) => `    ${s}: ${f(r)},`).join('\n') + '\n  }),').join('\n');
  const file = join(ROOT, 'src', 'data', 'ground-pay.js'), text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const head = text.slice(0, text.indexOf('export const GROUND_PAY'));
  writeFileSync(file, head + `export const GROUND_PAY = Object.freeze({\n${block(pay, (r) => JSON.stringify(r))}\n});\nexport const GROUND_PAY_OWN = Object.freeze({\n${block(own, (r) => JSON.stringify(r))}\n});\n`);
  return file;
}

/* `rows` with one at Level L, read between its neighbors: the first Levels' steps end at the reference Level, so the line must turn there */
function withRow(rows, L) {
  const k = rows.findIndex((r) => r[0] >= L);
  if (k < 1 || rows[k][0] === L) return rows;
  const [a, b] = [rows[k - 1], rows[k]], part = (L - a[0]) / (b[0] - a[0]);
  return [...rows.slice(0, k), a.map((v, i) => (i ? Math.round(v + (b[i] - v) * part) : L)), ...rows.slice(k)];
}

/** GROUND_PAY and GROUND_PAY_OWN with each ground's gold and net moved by its coin level, `share` the coin's part of its hour. */
export function recoined(before, after, share, pay = GROUND_PAY, own = GROUND_PAY_OWN) {
  const ten = (v) => Math.round(v / 10) * 10;
  const move = (table) => Object.fromEntries(Object.entries(table).map(([g, shapes]) => {
    const up = (after[g].coinPm / before[g].coinPm - 1) * share[g];
    if (!Number.isFinite(up)) throw new Error('ground-pay: no coin level or coin share for ' + g);
    const teach = (after[g].xpPm ?? 1000) / (before[g].xpPm ?? 1000);
    const row = DANGER_GROUNDS[g], stepsOf = (r) => r.entrySteps ?? PAY.levelSteps;
    return [g, Object.fromEntries(Object.entries(shapes).map(([s, rows]) => [s, (stepsOf(after[g]) === stepsOf(before[g]) ? rows : withRow(rows, row.refLevel)).map((r) => {
      /* a Level under the reference: the pay of its own steps, Level XP and the coin's part of the gold (gapOf's ceilings are not read) */
      const early = r[0] < row.refLevel && r[0] >= row.entryLevel ? (1 + PAY.payStepXp) ** ((stepsOf(after[g]) - stepsOf(before[g])) * (row.refLevel - r[0])) : 1, more = (1 + up) * (1 + (early - 1) * share[g]) - 1;
      return r.map((v, k) => (k === 1 || k === 4 ? ten(v * teach * early) : k === 2 || k === 5 ? ten(v * (1 + more)) : k === 3 || k === 6 ? ten(v + r[k - 1] * more) : v));
    })]))];
  }));
  return { pay: move(pay), own: move(own) };
}

const tens = (v) => Math.round(v / 10) * 10;
/** What `rows` say at Level L, read straight between its neighbors. */
export function rowAt(rows, L) {
  const k = rows.findIndex((r) => r[0] >= L);
  if (k < 0) return [L, ...rows[rows.length - 1].slice(1)];
  if (!k || rows[k][0] === L) return [L, ...rows[k].slice(1)];
  const [a, b] = [rows[k - 1], rows[k]];
  return a.map((v, i) => (i ? v + ((b[i] - v) * (L - a[0])) / (b[0] - a[0]) : L));
}

/**
 * THE LEVELS PAST A GROUND'S LAST ONE after its drop moved: `now`, the rows played on the new steps, never under `was`, the table before, where a kill pays no less than
 * it did (`paid(ground, level, step)`: { xp, coin }, the new over the old). One hour a cell is a tenth out by itself, and an estimate must not fall while pay rises.
 * `since`: the same for the played rows, where the drop moved again after they were played. Both tables keep a row at every Level either turns at, and run straight
 * between. `share`: the coin's part of the ground's gold. Rows at or under the last Level stand.
 */
export function refaded(was, now, paid, share, since = () => ({ xp: 1, coin: 1 }), grounds = DANGER_GROUNDS) {
  const out = { pay: {}, own: {} };
  for (const g of Object.keys(now.pay)) {
    const top = grounds[g].topLevel; out.pay[g] = {}; out.own[g] = {};
    for (const s of Object.keys(now.pay[g])) {
      const tables = [was.pay[g][s], was.own[g][s], now.pay[g][s], now.own[g][s]], past = [...new Set(tables.flat().map((r) => r[0]))].filter((L) => L > top).sort((a, b) => a - b);
      if (!past.length || JSON.stringify(tables.slice(0, 2)) === JSON.stringify(tables.slice(2))) { out.pay[g][s] = tables[2]; out.own[g][s] = tables[3]; continue; }
      const rows = past.map((L) => {
        const [wp, wo, np, no] = tables.map((r) => rowAt(r, L)), held = wp[7] + DANGER.startMargin, steps = [(grounds[g].floorStep + held) / 2, held].map(Math.round), at = steps.map((step) => paid(g, L, step)), then = steps.map((step) => since(g, L, step));
        const both = [0, 1].map((bar) => [1, 4].flatMap((k, i) => {
          const [xp, gold] = [0, 1].map((j) => wp[k + j] + bar * wo[k + j]), [xp1, gold1, net1] = [0, 1, 2].map((j) => np[k + j] + bar * no[k + j]), xp2 = xp1 * then[i].xp, gold2 = gold1 * (1 + (then[i].coin - 1) * share(g, L, at[i].step)), kept = (old, played, same) => Math.ceil((same ? Math.max(old, played) : played) / 10 - 1e-9) * 10;
          const more = kept(gold, gold2, at[i].coin >= 1);
          return [kept(xp, xp2, at[i].xp >= 1), more, more - tens(gold1 - net1)];
        }));
        return { pay: [L, ...both[0], Math.round(np[7])], own: [L, ...both[1].map((v, k) => v - both[0][k])] };
      });
      const straight = (list) => list.filter((r, i) => !i || i === list.length - 1 || JSON.stringify(rowAt([list[i - 1], list[i + 1]], r[0])) !== JSON.stringify(r));
      out.pay[g][s] = pastRows(tables[2], straight(rows.map((r) => r.pay)), top);
      out.own[g][s] = pastRows(tables[3], straight(rows.map((r) => r.own)), top);
    }
  }
  return out;
}

/** Both tables with each ground's Level XP and gold times `by[ground].four` or `.few` ({ xp, gold }): cells played on a new combat or gear, the four apart from the smaller parties, which move further. */
export function lifted(by, pay = GROUND_PAY, own = GROUND_PAY_OWN) {
  const move = (table) => Object.fromEntries(Object.entries(table).map(([g, shapes]) => [g, !by[g] ? shapes : Object.fromEntries(Object.entries(shapes).map(([s, rows]) => [s,
    rows.map((r) => r.map((v, k) => { const up = by[g][sizeOf(s)] ?? { xp: 1, gold: 1 }; return k === 1 || k === 4 ? tens(v * up.xp) : k === 2 || k === 5 ? tens(v * up.gold) : k === 3 || k === 6 ? tens(v + r[k - 1] * (up.gold - 1)) : v; }))]))]));
  return { pay: move(pay), own: move(own) };
}
const sizeOf = (s) => (s === 'four' ? 'four' : 'few');
/** What `cells` (readings of --measure) paid over what the tables tell, a ground: { ground: { four, few: { xp, gold } } }, the mean of the logs over its cells. */
export function liftOf(cells, pay = GROUND_PAY, own = GROUND_PAY_OWN) {
  const by = {};
  for (const read of cells) for (const [id, c] of Object.entries(read)) {
    const [g, L, s, bar, tag] = id.split(' '), at = tag === 'hold' ? 4 : 1, p = rowAt(pay[g][s], Number(L)), o = bar === 'own' ? rowAt(own[g][s], Number(L)) : p.map(() => 0);
    const told = [p[at] + o[at], p[at + 1] + o[at + 1]];
    if (Math.min(...told, c.xpPm, c.grPm) > 30) ((by[g] ??= {})[sizeOf(s)] ??= []).push([Math.log(c.xpPm / told[0]), Math.log(c.grPm / told[1])]);
  }
  return Object.fromEntries(Object.entries(by).map(([g, sizes]) => [g, Object.fromEntries(Object.entries(sizes).map(([z, v]) => { const [xp, gold] = [0, 1].map((k) => Math.exp(v.reduce((a, x) => a + x[k], 0) / v.length)); return [z, { xp, gold }]; }))]));
}

/** What `now`'s cells paid over the same cells in `was`, a ground: { ground: { four, few: { xp, gold } } }, the mean of the logs. A cell only one of them has is refused. */
export function pairedLift(now, was) {
  const by = {}, ids = Object.keys(now);
  const odd = [...ids.filter((id) => !was[id]), ...Object.keys(was).filter((id) => !now[id])];
  if (odd.length) throw new Error('ground-pay: played on one side only: ' + odd.slice(0, 3).join(', '));
  for (const id of ids) {
    const [g, , s] = id.split(' '), [a, b] = [now[id], was[id]];
    if (Math.min(a.xpPm, a.grPm, b.xpPm, b.grPm) > 30) ((by[g] ??= {})[sizeOf(s)] ??= []).push([Math.log(a.xpPm / b.xpPm), Math.log(a.grPm / b.grPm)]);
  }
  return Object.fromEntries(Object.entries(by).map(([g, sizes]) => [g, Object.fromEntries(Object.entries(sizes).map(([z, v]) => { const [xp, gold] = [0, 1].map((k) => Math.exp(v.reduce((a, x) => a + x[k], 0) / v.length)); return [z, { xp, gold }]; }))]));
}

/** `rows` with every Level past `top` replaced by `more`, and one at `top` itself, where the line turns. */
export const pastRows = (rows, more, top) => [...withRow(rows, top).filter((r) => r[0] <= top), ...more];

/** The other way round: the Levels to `top` from `now`, every later one as it was (--near: a change that ends with the ground's own Levels). */
export const nearRows = (was, now, top) => [...now.filter((r) => r[0] <= top), ...withRow(was, top + 1).filter((r) => r[0] > top)];

function write(files, only = OPEN, shapes = Object.keys(SHAPE_STYLES), past = false, near = null) {
  const all = files.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const at = (k, tag) => { const xs = all.map((r) => r[k + ' ' + tag]).filter(Boolean); if (!xs.length) throw new Error('ground-pay: no cell ' + k + ' ' + tag);
    return ['xpPm', 'grPm', 'netPm', 'held'].map((f) => xs.reduce((a, x) => a + x[f], 0) / xs.length); };
  const ten = (v) => Math.round(v / 10) * 10;
  const pay = {}, own = {};
  let n = 0;
  for (const g of OPEN) {
    pay[g] = {}; own[g] = {};
    if (!only.includes(g)) { pay[g] = GROUND_PAY[g]; own[g] = GROUND_PAY_OWN[g]; continue; }
    const levels = [...new Set(Object.keys(all[0]).filter((k) => k.startsWith(g + ' ')).map((k) => Number(k.split(' ')[1])))].sort((a, b) => a - b);
    for (const s of Object.keys(SHAPE_STYLES)) {
      if (!shapes.includes(s)) { pay[g][s] = GROUND_PAY[g][s]; own[g][s] = GROUND_PAY_OWN[g][s]; continue; }
      const rows = levels.map((L) => { const f = at([g, L, s, 'given'].join(' '), 'floor'), h = at([g, L, s, 'given'].join(' '), 'hold');
        return [L, ...f.slice(0, 3).map(ten), ...h.slice(0, 3).map(ten), Math.max(DANGER_GROUNDS[g].floorStep, Math.round(f[3]) - DANGER.startMargin)]; });
      const top = HUNT_INDEX[g].band[1], join = (was, now) => (past ? pastRows(was, now, top) : near !== null ? nearRows(was, now, top + near) : now);
      pay[g][s] = join(GROUND_PAY[g] && GROUND_PAY[g][s], cut(rows, 45));
      n += pay[g][s].length;
      own[g][s] = join(GROUND_PAY_OWN[g] && GROUND_PAY_OWN[g][s], cut(levels.map((L) => { const at2 = (bar, t) => at([g, L, s, bar].join(' '), t); return [L, ...['floor', 'hold'].flatMap((t) => [0, 1, 2].map((k) => ten(at2('own', t)[k] - at2('given', t)[k])))]; }), 90));
      n += own[g][s].length;
    }
  }
  const file = save(pay, own);
  console.log('wrote ' + file + ': ' + n + ' Levels over ' + OPEN.length + ' grounds x ' + Object.keys(SHAPE_STYLES).length + ' shapes, ' + files.length + ' seed file(s)');
}

const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
if (isMain(import.meta.url)) {
  const only = opt('--grounds') ? opt('--grounds').split(',') : OPEN;
  const odd = only.filter((g) => !OPEN.includes(g));
  if (odd.length) { console.error('ground-pay: not an open ground: ' + odd.join(', ')); process.exit(2); }
  const shapes = opt('--shapes') ? opt('--shapes').split(',') : Object.keys(SHAPE_STYLES);
  if (shapes.some((s) => !(s in SHAPE_STYLES))) { console.error('ground-pay: not a shape: ' + shapes.join(', ')); process.exit(2); }
  const near = opt('--near') === null ? null : Number(opt('--near'));   // the last Level past a ground's band to measure or write
  if (opt('--measure') && argv.includes('--sample')) await sample(opt('--measure'), Number(opt('--workers')) || 6, Number(opt('--seed')) || 0, only, shapes);
  else if (opt('--measure')) await measure(opt('--measure'), Number(opt('--workers')) || 6, Number(opt('--seed')) || 0, only, shapes, argv.includes('--past'), near);
  else if (opt('--recoin')) {
    const imp = (f) => import(pathToFileURL(f).href), before = (await imp(resolve(opt('--recoin')))).GROUND_RATES, after = (await imp(join(ROOT, 'src', 'data', 'ground-rates.js'))).GROUND_RATES;
    const read = JSON.parse(readFileSync(join(ROOT, 'tools', 'balance-program', 'ground-pay-rates.json'), 'utf8')).grounds;
    const share = Object.fromEntries(Object.entries(read).map(([g, r]) => { const coin = (r.coinH * before[g].coinPm) / r.played.coinPm; return [g, coin / (coin + r.lootH)]; }));
    const { pay, own } = recoined(before, after, share);
    console.log('wrote ' + save(pay, own) + ': gold and net moved by the coin level, Level XP by the lean, the first Levels by their steps');
  }
  else if (opt('--refade')) {
    const imp = (...f) => import(pathToFileURL(join(...f)).href), old = resolve(opt('--refade')), was = await imp(old, 'src', 'core', 'hunt', 'danger.js'), now = await imp(ROOT, 'src', 'core', 'hunt', 'danger.js'), told = await imp(old, 'src', 'data', 'ground-pay.js');
    const read = JSON.parse(readFileSync(join(ROOT, 'tools', 'balance-program', 'ground-pay-rates.json'), 'utf8')).grounds;
    const paid = (id, L, step) => ({ step, xp: now.levelShareXp(L, step, { id }) / was.levelShareXp(L, step, { id }), coin: now.coinDepthRatio({ id }, step, L) / was.coinDepthRatio({ id }, step, L) });
    /* a drop of n steps where the rows were played on p is the pay n - p steps a Level deeper, on today's steps */
    const on = opt('--played') ? (await imp(resolve(opt('--played')))).GROUND_RATES : {};
    const since = (id, L, step) => { const row = DANGER_GROUNDS[id], more = on[id] && Number.isInteger(on[id].fadeSteps) ? (row.fadeSteps - on[id].fadeSteps) * (L - row.topLevel) : 0;
      return { xp: now.levelShareXp(L, step, { id }) / now.levelShareXp(L, step + more, { id }), coin: now.coinDepthRatio({ id }, step, L) / now.coinDepthRatio({ id }, step + more, L) }; };
    const share = (id, L, step) => { const coin = read[id].coinH * (was.coinDepthRatio({ id }, step, L) / was.coinDepthRatio({ id }, step, DANGER_GROUNDS[id].refLevel)); return coin / (coin + read[id].lootH); };
    const { pay, own } = refaded({ pay: told.GROUND_PAY, own: told.GROUND_PAY_OWN }, { pay: GROUND_PAY, own: GROUND_PAY_OWN }, paid, share, since);
    console.log('wrote ' + save(pay, own) + ': the Levels past each last one moved by what a kill pays');
  }
  else if (opt('--lift') && opt('--against')) {
    const read = (k) => JSON.parse(readFileSync(opt(k), 'utf8')), by = Object.fromEntries(Object.entries(pairedLift(read('--lift'), read('--against'))).filter(([g]) => only.includes(g))), { pay, own } = lifted(by);
    console.log('wrote ' + save(pay, own) + ': ' + Object.entries(by).map(([g, x]) => `${g} ` + Object.entries(x).map(([z, u]) => `${z} Level XP x${u.xp.toFixed(3)}, gold x${u.gold.toFixed(3)}`).join(', ')).join('; '));
  }
  else if (opt('--lift')) {
    const by = liftOf(opt('--lift').split(',').map((f) => JSON.parse(readFileSync(f, 'utf8')))), off = (u) => (Math.max(Math.abs(u.xp - 1), Math.abs(u.gold - 1)) > RATE_RULE.goldBand ? u : { xp: 1, gold: 1 });
    /* a reading inside the rule's own band is done: it stands */
    const mine = Object.fromEntries(Object.entries(by).filter(([g]) => only.includes(g)).map(([g, x]) => [g, Object.fromEntries(Object.entries(x).map(([z, u]) => [z, off(u)]))]).filter(([, x]) => Object.values(x).some((u) => u.gold !== 1))), { pay, own } = lifted(mine);
    console.log('wrote ' + save(pay, own) + ': ' + Object.entries(mine).map(([g, x]) => `${g} ` + Object.entries(x).map(([z, u]) => `${z} Level XP x${u.xp.toFixed(3)}, gold x${u.gold.toFixed(3)}`).join(', ')).join('; '));
  }
  else if (opt('--write')) write(opt('--write').split(','), only, shapes, argv.includes('--past'), near);
  else { console.error('ground-pay: --measure <out.json> --write <in.json>,... or --recoin <old ground-rates.js> or --refade <old checkout> or --lift <cells.json>,...'); process.exit(2); }
}
