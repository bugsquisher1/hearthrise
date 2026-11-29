// tools/balance-sim/sink-band.mjs — WHAT A LEVEL 10-20 HERO EARNS AN HOUR, AGAINST WHAT GOLD BUYS THEN (lane/a29-sinks, the designer, 2026-11-29;
//   audit 2026-11-29 R-08: 577k gold at Level 20 and nothing worth buying).
//
// Plays one hero on the grounds a Level 10-20 hero stands on (hunts.js bands), on the real engine (cell.mjs), and prints its gross (coin + loot at
// the store's price), its store bill and its net an hour, beside the sink prices src/data/gold-sinks.js SINK_BAND names for that Level. The sink
// band is judged on the NET: a full sink day (SINK_BAND.dayShare) must sit inside its band of a hunting day's net. Nothing here computes a gold
// number: every gold value is read off the engine's events.
//   node tools/balance-sim/sink-band.mjs [--hours 2] [--seeds 2]
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCellRunner } from './cell.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const ROWS = [['meadowbrook_thicket', [10, 12]], ['wickstead', [12, 15]], ['millrace_sewer', [15, 20]]];
const STYLES = ['tank', 'hammer', 'bow', 'mage'];

const R = await loadCellRunner(ROOT);
const hours = Number(arg('hours', 2)), seeds = Number(arg('seeds', 2));
console.log('ground | Level | style | gross g/h | store g/h | net g/h | deaths');
for (const [ground, levels] of ROWS) for (const level of levels) for (const s of STYLES) {
  let m;
  try { m = R.runCell({ id: ['SB', ground, level, s].join(':'), ground, party: [s], level, hours, seeds, startBar: true }); }
  catch (e) { console.log([ground, level, s, 'ERROR ' + e.message].join(' | ')); continue; }
  const h = m.heroes[0];
  console.log([ground, level, s, h.incomePerH, h.storePerH, h.profitPerH, h.deaths].join(' | '));
}
