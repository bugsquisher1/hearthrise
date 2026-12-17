// tools/balance-program/redesign/far-gold-lines.mjs — A GROUND'S FAR-GOLD LINES, MEASURED (src/shell/hunt-list.js LOSES_GOLD_UNDER).
//
//   node tools/balance-program/redesign/far-gold-lines.mjs <ground> [<ground> ...]
//
// 12-targets section 22's way, the one that wrote every row there (the script itself was never kept): the Level held, its MID kit, from the
// ground's floor, store uses at the server's price (as tests/far-ground.mjs), a lone hammer, bow, mage and shield and the starter four, the bar
// a new hero is given and a veteran's, 1 h x 2 seeds, at 13 steps of Levels under the entry. Prints each step and the row:
// [Steady: every cell loses from, Careful: every cell loses from, Careful: some cell loses from], 0 never. Reads only.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { storeUsePrice } from '../../../src/data/supply-basics.js';
import { DANGER_GROUNDS } from '../../../src/data/danger.js';
import { depthStep } from '../../../src/core/wage.js';
import { playCells } from './held-four.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PARTIES = [['hammer'], ['bow'], ['mage'], ['tank'], ['hammer', 'bow', 'mage', 'healer']];
const STEPS = [10, 11, 13, 16, 18, 20, 23, 25, 27, 30, 35, 45, 60, 80];
for (const ground of process.argv.slice(2)) {
  const g = DANGER_GROUNDS[ground];
  const unders = STEPS.filter((u) => g.entryLevel - u >= 1).slice(0, 13), cells = [];
  for (const u of unders) for (const risk of ['steady', 'careful']) for (const styles of PARTIES) for (const startBar of [true, false]) {
    cells.push({ id: [u, risk, styles.join('+'), startBar].join(':'), ground, L: g.entryLevel - u, styles, risk, start: g.floorStep, hours: 1, seeds: 2, holdLevel: true, windowMs: 10000, startBar });
  }
  const got = await playCells(ROOT, cells);
  const net = (c) => {
    const x = got[c.id];
    const bills = x.seats.map((seat, i) => Object.entries(seat[0].buysPerH)
      .reduce((s, [id, n]) => s + n * (storeUsePrice(id, depthStep(ground, Number.isFinite(x.heldSeeds[i]) ? x.heldSeeds[i] : g.floorStep)) || 0), 0));
    return x.incomeHeadH - bills.reduce((a, b) => a + b, 0) / bills.length;
  };
  const read = {};
  for (const risk of ['steady', 'careful']) read[risk] = unders.map((u) => {
    const nets = cells.filter((c) => c.risk === risk && c.id.startsWith(u + ':')).map(net);
    console.log(`${ground} ${risk} ${u} under: ${nets.filter((n) => n < 0).length} of ${nets.length} lost; ${nets.map(Math.round).join(', ')}`);
    return { u, all: nets.every((n) => n < 0), some: nets.some((n) => n < 0) };
  });
  const from = (rows, k) => { let i = rows.length; while (i > 0 && rows[i - 1][k]) i--; return i < rows.length ? rows[i].u : 0; };
  const some = (read.careful.find((r) => r.some) || { u: 0 }).u;
  console.log(`${ground}: [${from(read.steady, 'all')}, ${from(read.careful, 'all')}, ${some}]  (${cells.length} cells, deaths ${cells.reduce((s, c) => s + got[c.id].deaths, 0)})`);
}
