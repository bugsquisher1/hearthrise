#!/usr/bin/env node
// tools/balance-sim/challenge-table.mjs — WHAT THE TANK'S CHALLENGE HOLDS, ON THE REAL ENGINE (designer, lane/challenge-hold 2026-12-06).
//
//   node tools/balance-sim/challenge-table.mjs [--levels 30,60] [--seeds 3] [--hours 1] [--builds none,long_hold]
//
// The four [tank, bow, mage, healer] on the scale ground for the Level (alloc-run.mjs GROUND_AT), the matrix's MID kits, Steady, a held
// start, paired seeds. Per build of the tank's Roads (none, or the Challenge road's first stone with one option) it reads off the
// engine's own events (cell.tap): Challenge casts an hour, SLIPS an hour (a monster turning onto a hero who is not the tank), the share of
// monster damage the tank took (his hold), the back row's damage taken an hour, and each seat's deaths. A measuring tool: it grades nothing.
//
// THE RULING IT BACKS (2026-12-06, 2 paired seeds x 30 min, slips an hour none/Long Hold): base 8 s 357/330 (L30) 426/343 (L60);
// 10 s 300/251, 322/255; 12 s 218/225, 293/233. The tank's damage share, the back row's damage, deaths (none) and XP sat inside the
// seeds' noise at every hold. So the base is 10 s, and Long Hold is +4 s with no cooldown price (with the price it only traded casts for hold).
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const LEVELS = String(arg('levels', '30,60')).split(',').map(Number);
const SEEDS = Number(arg('seeds', 3)), HOURS = Number(arg('hours', 1));
const BUILDS = String(arg('builds', 'none,hard_challenge,long_hold')).split(',');
const GROUND_AT = (L) => (L < 50 ? 'hasks_ford' : L < 100 ? 'muster_barrows' : 'catacomb_bone_wing');
const FOUR = ['tank', 'bow', 'mage', 'healer'];

const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { loadCellRunner } = await imp('tools/balance-sim/cell.mjs');
const { loadGridData, buildCell } = await imp('tools/balance-program/progression-grid.mjs');
const { loadKits } = await imp('tools/balance-program/grid-kit.mjs');
const { heldStart } = await imp('tools/balance-program/redesign/held-four.mjs');
const T = await imp('src/core/talents.js');
const R = await loadCellRunner(ROOT);
const D = await loadGridData(ROOT), K = await loadKits(ROOT);

/* the Challenge road to Crossroads I with option `pick` (src/data/talents.js SHIELD_NODES), and on to Crossroads II with `pick2` when the pick
   is written 'a+b'; legal at Level L. 'none' spends nothing */
function buildOf(pick, L) {
  if (pick === 'none') return null;
  const [a, c] = pick.split('+');
  const order = [['challenge.r1', true], ['challenge.r2', true], ['challenge.r3', true], ['challenge.x1', a]];
  if (c) order.push(['challenge.w1', true], ['challenge.r4', true], ['challenge.r5', true], ['challenge.x2', c]);
  const b = T.spendAlong({}, order, null, L);
  if (T.buildProblems(b, L).length || b['challenge.x' + (c ? 2 : 1)] !== (c || a)) throw new Error('challenge-table: ' + pick + ' is not legal at L' + L);
  return b;
}

console.log(['L', 'ground', 'build', 'casts/h', 'slips/h', 'tank share', 'back taken/h', 'deaths t/b/m/h', 'xp/h'].join(' | '));
for (const L of LEVELS) {
  const ground = GROUND_AT(L), start = await heldStart(ROOT, ground);
  const b = buildCell(D, K, { L, gear: 'mid', styles: FOUR, tier: 'normal', ground });
  for (const pick of BUILDS) {
    const t = { casts: 0, slips: 0, onTank: 0, onBack: 0 }, deaths = [0, 0, 0, 0];
    let hours = 0, xp = 0;
    for (let s = 0; s < SEEDS; s++) {
      let tankKey = null;
      const tap = (e, unitKey) => {
        if (!tankKey) tankKey = Object.values(unitKey).find((k) => String(k).startsWith('00:')) || null;
        const tk = unitKey[e.t], uk = unitKey[e.u];
        if (e.type === 'challenge') t.casts++;
        else if (e.type === 'target' && tk && !unitKey[e.u] && tk !== tankKey) t.slips++;
        else if (e.type === 'dmg' && tk && !uk) { if (tk === tankKey) t.onTank += e.amount || 0; else t.onBack += e.amount || 0; }
      };
      const build = buildOf(pick, L);
      const out = R.runCell({ ...b.cell, id: `CH:${L}:${pick}#${s}`, seedBase: 1000 + s, hours: HOURS, seeds: 1, options: { risk: 'steady', danger: start },
        roadsBySeat: FOUR.map((_, i) => (i === 0 ? build : null)), tap });
      out.heroes.forEach((h, i) => { deaths[i] += h.deaths || 0; });
      hours += out.heroes[0].hours; xp += out.heroes.reduce((a, h) => a + (h.levelXpPerH || 0) * h.hours, 0) / out.heroes.length;
    }
    const r = (n) => Math.round(n / (hours || 1));
    console.log([L, ground, pick, r(t.casts), r(t.slips), Math.round((1000 * t.onTank) / Math.max(1, t.onTank + t.onBack)) / 10 + '%', r(t.onBack), deaths.join('/'), r(xp)].join(' | '));
  }
}
