#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/ground-advice.mjs — WHAT THE HUNTS LIST SAYS A GROUND PAYS A PARTY IS WHAT THE ENGINE PAYS IT (the designer, lane/qa11-design2, 2026-12-02;
// docs/design/redesign/12-targets.md section 21; QA pass 11 A10; src/data/ground-pay.js, read by src/shell/hunt-list.js and src/data/hunt-tutorial.js).
//
// QA: a Level 14 to 16 four earned 39,799 XP an hour in the Sewer, 33,588 in Wickstead and 21,227 in the Glade, and three screens named three grounds.
// Every screen reads one table now (tests/hunt-floor-warning.mjs G8, tests/needs-you.mjs NY-TOP hold the readers). This holds the table.
//   GA-SHAPE  every Danger scale ground has a row for 2 and for 4: whole permille at three Levels or two, climbing from its band's floor to its top (the Mill
//             Cellar's from 2, its first Level has no room for the sim's held Level), and the reader is straight between them and held past them
//   GA-PLAY   three of its cells, the QA four's own grounds (the starter tank, bow, mage and staff at Level 16, where the Sewer, Wickstead and the Glade all
//             hold it), played again on the real settle: each pays within OFF_PM of its row, and the Glade pays the least of the three by more than a tie, as the list says
//
//   node tests/ground-advice.mjs            the guard (3 cells x 2 seeds x 1 h, about 20 s)
//   node tests/ground-advice.mjs --mutate   planted tables and readings must each turn their own arm red
// ci-step: economy-selftests | Ground advice - the Hunts list's one measure of what a ground pays a party is what the engine pays
// ci-run: node tests/ground-advice.mjs --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/ground-advice.mjs --mutate --reuse-world
// mutant-anchors: none — every mutant is a planted table or reading in memory, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { storeUsePrice } from '../src/data/supply-basics.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { GROUND_PAY, TIE_PM, MOVE_ON_PM, groundPay } from '../src/data/ground-pay.js';
import { depthStep, wage, levelStep } from '../src/core/wage.js';
import { playCells, tableRate } from '../tools/balance-program/redesign/held-four.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVEL = 16, FOUR = ['tank', 'bow', 'mage', 'healer'], PLAYED = ['millrace_sewer', 'wickstead', 'mosslight_glade'];
/* a cell is 2 seeds of an hour; the table's own spread between two such readings is under 60 */
export const OFF_PM = 120;
const WORLD_FILE = join(tmpdir(), 'hr-ground-advice-world.json');

/** The played cells' pay, permille of the reference hour (half Level XP over the hours table, half net gold over the wage): { [ground]: pm }. */
async function measure() {
  const got = await playCells(ROOT, PLAYED.map((g) => ({ id: g, ground: g, L: LEVEL, styles: FOUR, risk: 'steady', hours: 1, seeds: 2, holdLevel: true, windowMs: 30000 })));
  const table = await tableRate(ROOT, LEVEL), w = wage(levelStep(LEVEL));
  return Object.fromEntries(PLAYED.map((g) => {
    const x = got[g];
    const bills = x.seats.map((seat, i) => {
      const held = Number.isFinite(x.heldSeeds[i]) ? x.heldSeeds[i] : DANGER_GROUNDS[g].floorStep;
      return seat.reduce((a, s) => a + Object.entries(s.buysPerH).reduce((b, [id, n]) => b + n * (storeUsePrice(id, depthStep(g, held)) || 0), 0), 0) / seat.length;
    });
    const net = x.incomeHeadH - bills.reduce((a, b) => a + b, 0) / bills.length;
    return [g, Math.round(500 * x.xpHeadH / table + 500 * net / w)];
  }));
}

/** The verdict on the table `pay` (its rows), the reader `read` and the played world `w`: [why]. Pure. */
export function judge(pay, read, w) {
  const red = [];
  for (const g of Object.keys(DANGER_GROUNDS)) {
    const [lo, hi] = HUNT_INDEX[g].band, r = pay[g];
    if (!r) { red.push(`GA-SHAPE ${g} has no row`); continue; }
    for (const n of [2, 4]) {
      const p = r[n];
      if (!Array.isArray(p) || p.length < 2 || p.some(([L, v], i) => !Number.isInteger(L) || !Number.isInteger(v) || v < 200 || v > 2000 || (i > 0 && L <= p[i - 1][0]))) { red.push(`GA-SHAPE ${g} for ${n}: ${JSON.stringify(p)}`); continue; }
      const from = p[0][0], to = p[p.length - 1][0];
      if (g === 'mill_cellar' ? from !== 2 || to > hi : from !== lo || to !== hi) red.push(`GA-SHAPE ${g} for ${n} is read from Level ${from} to ${to}, its band is ${lo} to ${hi}`);
      const mid = Math.floor((p[0][0] + p[1][0]) / 2), want = Math.round(p[0][1] + ((p[1][1] - p[0][1]) * (mid - p[0][0])) / (p[1][0] - p[0][0]));
      if (read(g, n, p[0][0]) !== p[0][1] || read(g, n, to) !== p[p.length - 1][1] || read(g, n, 1) !== p[0][1] || read(g, n, 999) !== p[p.length - 1][1] || read(g, n, mid) !== want) red.push(`GA-SHAPE ${g} for ${n} is not read straight between its Levels and held past them`);
    }
    if (read(g, 3, lo) !== read(g, 4, lo) || read(g, 1, lo) !== null) red.push(`GA-SHAPE ${g}: three heroes do not read the four's row, or one reads a party's`);
  }
  if (read('no_such_ground', 4, 10) !== null) red.push('GA-SHAPE a ground nobody measured pays ' + read('no_such_ground', 4, 10));
  if (!(TIE_PM >= 20 && TIE_PM <= 100 && MOVE_ON_PM >= 1050)) red.push(`GA-SHAPE the tie ${TIE_PM} and the move ${MOVE_ON_PM} are not a small tie and C-11's 1.1x`);
  for (const g of PLAYED) {
    if (!Number.isFinite(w[g])) { red.push(`GA-PLAY ${g} was never played`); continue; }
    if (Math.abs(w[g] - read(g, 4, LEVEL)) > OFF_PM) red.push(`GA-PLAY a Level ${LEVEL} four in ${g} is paid ${w[g]} of the reference hour, the list reads ${read(g, 4, LEVEL)}`);
  }
  if (!(w.mosslight_glade < w.millrace_sewer - TIE_PM && w.mosslight_glade < w.wickstead - TIE_PM)) red.push(`GA-PLAY the Glade no longer pays a Level ${LEVEL} four least (${PLAYED.map((g) => g + ' ' + w[g]).join(', ')}): the list, the next step up and the rows move with it`);
  return red;
}

export function mutants(w) {
  const copy = (f) => { const p = JSON.parse(JSON.stringify(GROUND_PAY)); f(p); return p; };
  const reader = (p) => (g, n, L) => { const r = n >= 2 && p[g]; if (!r) return null; const q = r[n > 2 ? 4 : 2]; if (L <= q[0][0]) return q[0][1]; for (let i = 1; i < q.length; i++) if (L <= q[i][0]) return Math.round(q[i - 1][1] + ((q[i][1] - q[i - 1][1]) * (L - q[i - 1][0])) / (q[i][0] - q[i - 1][0])); return q[q.length - 1][1]; };
  const on = (f) => { const p = copy(f); return [p, reader(p), w]; };
  return [
    ['a scale ground with no row', 'GA-SHAPE', on((p) => { delete p.pyre_field; })],
    ['a row that stops short of its band', 'GA-SHAPE', on((p) => { p.wickstead[4].pop(); })],
    ['a lone hero reads a party\'s row', 'GA-SHAPE', [GROUND_PAY, (g, n, L) => groundPay(g, Math.max(2, n), L), w]],
    ['the reader steps between Levels', 'GA-SHAPE', [GROUND_PAY, (g, n, L) => { const r = GROUND_PAY[g] && n >= 2 ? GROUND_PAY[g][n > 2 ? 4 : 2] : null; return r ? (r.filter((x) => x[0] <= L).pop() || r[0])[1] : null; }, w]],
    ['the Glade listed as the Sewer pays', 'GA-PLAY', on((p) => { p.mosslight_glade[4] = [[16, 1000], [24, 1000], [31, 1000]]; })],
    ['Wickstead pays half of its row', 'GA-PLAY', [GROUND_PAY, groundPay, { ...w, wickstead: Math.round(w.wickstead / 2) }]],
    ['a cell was never played', 'GA-PLAY', [GROUND_PAY, groundPay, { ...w, millrace_sewer: undefined }]],
  ];
}

async function main() {
  const argv = process.argv.slice(2);
  let w = null;
  if (argv.includes('--reuse-world')) { try { w = JSON.parse(readFileSync(WORLD_FILE, 'utf8')); } catch { w = null; } }
  if (!w) w = await measure();
  if (argv.includes('--keep-world')) writeFileSync(WORLD_FILE, JSON.stringify(w));
  const red = judge(GROUND_PAY, groundPay, w);
  console.log(PLAYED.map((g) => `  Level ${LEVEL} four in ${g.padEnd(16)} played ${w[g]}, the list reads ${groundPay(g, 4, LEVEL)}`).join('\n'));
  if (!argv.includes('--mutate')) {
    for (const x of red) console.error('  ✗ ' + x);
    console.log(red.length ? `ground-advice: ${red.length} red` : `ground-advice: green (${Object.keys(GROUND_PAY).length} grounds, 3 cells played)`);
    process.exit(red.length ? 1 : 0);
  }
  if (red.length) { console.error('HARNESS: the measured world is red before a plant: ' + red[0]); process.exit(2); }
  let missed = 0;
  for (const [name, arm, args] of mutants(w)) {
    const got = judge(...args), caught = got.some((x) => x.startsWith(arm));
    if (!caught) missed++;
    console.log((caught ? '  caught  ' : '  MISSED  ') + arm + ' ' + name + (caught ? '' : ': ' + JSON.stringify(got)));
  }
  console.log(missed ? `ground-advice --mutate: ${missed} missed` : `ground-advice --mutate: ${mutants(w).length} of ${mutants(w).length} caught`);
  process.exit(missed ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
