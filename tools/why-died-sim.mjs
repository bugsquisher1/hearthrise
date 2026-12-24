#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/why-died-sim.mjs — HOW OFTEN "WHY DID WE DIE?" IS RIGHT: lost hunts whose fault is known, played on the real engine.
//
//   node tools/why-died-sim.mjs [--part i/n] [--seeds 11,12] [--set test|train] [--out file.jsonl]
//
// Takes a party that holds a ground, breaks ONE thing (no healer, no food, a hero ten Levels under, ...), and plays Bold until a hero dies. The same
// party with nothing broken is played on the same dice: a hunt it would have lost too is no proof of the fault and is left out. Then src/core/hunt/
// why-died.js reads the hunt's own report, as the server stores it, and its first cause is held against the fault.
// `train` grounds set the weights; `test` grounds were kept apart (Level 2 to 99). 2026-12-24: train 163 of 163, test 159 of 159 deaths.
// With TWO faults at once (whose bigger one is the repair that gains the most Depth) the first cause was right 34 times in 39, and 38 answers named it.
// WHAT IT IS NOT: real players' hunts. The faults are ours, and a party can be bad in ways nobody planted.
// About 20 minutes on four cores with --part 0/4 to 3/4. A person runs it when the engine or the weights move; tests/why-died.mjs holds recorded hunts.
// ════════════════════════════════════════════════════════════════════════
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCellRunner } from './balance-sim/cell.mjs';
import { loadPlay } from '../tests/hunt-core/fixtures/play-ground.mjs';
import { scaleRowOf } from '../src/data/danger.js';
import { BAG_GUIDE_BY_HUNT } from '../src/data/supplies.js';
import { addReport } from '../src/core/hunt/report.js';
import { whyDied } from '../src/core/hunt/why-died.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const arg = (name, d) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : d; };
const { runCell } = await loadCellRunner(ROOT);
const play = await loadPlay(ROOT);
const secret = (n) => String(-4611686018427387904n + BigInt(n) * 7919n * 104729n);
const cells = new Map();

function hunt({ ground, L, party, step, seed, min, gear = null, noFood, noDrink, dropAb, dry }) {
  const key = JSON.stringify([ground, L, party, gear]);
  if (!cells.has(key)) cells.set(key, runCell({ ground, party, level: L, profile: 'played', deathRule: 'real', hours: 1, seeds: 1, resolveOnly: true, ...(gear ? { gear } : {}) }));
  const r = cells.get(key), out = { deaths: [], rep: {}, keys: r.roles.map((x, i) => play.memberKey(x, i)) };
  const bar = (_, i) => structuredClone(r.bar[i]).filter((s) => !(noFood && /food/.test(s.id)) && !(noDrink && noDrink.includes(i) && /drink/.test(s.id)) && !(dropAb && dropAb.includes(s.action.id)))
    .map((s) => (dry && dry.id && s.id.includes(dry.kind) ? { ...s, action: { ...s.action, id: dry.id } } : s));
  const res = play.run(ground, r.levels, r.roles, { spanMs: min * 60000, secret: secret(seed), windowMs: 30000, equipment: (_, i) => r.equipment[i], bar,
    bag: (_, i) => ({ ...(r.bag ? r.bag[i] : {}), ...(dry && dry.id ? { [dry.id]: { loaded: 6 } } : {}) }), options: (_, i) => r.options[i], ...(r.start ? { start: (_, i) => r.start[i] } : {}),
    dropEnded: true, leaveTogether: true, fallTogether: true, plan: { risk: 'bold', danger: step },
    onWindow: (w) => { for (const p of w.members) {
      if (p.analyzer) out.rep[p.key] = addReport(out.rep[p.key], p.analyzer.report);
      for (const d of p.summary.deathLog || []) out.deaths.push({ key: p.key, monster: d.monster });
    } } });
  return Object.assign(out, { min: res.playedMs / 60000 });
}

const FOUR = ['tank', 'bow', 'mage', 'healer'], ALL = [0, 1, 2, 3];
const SETS = {
  train: [['meadowbrook_thicket', 10], ['wickstead', 14], ['quickthorn_maze', 22], ['bellstone_cut', 29], ['greenfire_smelter', 41], ['the_icehouse', 49], ['muster_barrows', 62], ['pyre_field', 75], ['ash_gardens', 94]],
  test: [['mill_cellar', 2], ['millrace_sewer', 7], ['mosslight_glade', 21], ['coppercap_warrens', 39], ['hasks_ford', 46], ['the_slake', 57], ['hobbs_fell', 66], ['the_saltings', 82], ['krells_hold', 96], ['the_tanyards', 99]],
};
/* [name, the true cause, the party that holds the ground, what is broken] */
const FAULTS = [
  ['too deep', 'deep', FOUR, { over: 60 }], ['too deep alone', 'deep', ['sword'], { over: 60 }], ['too deep, two', 'deep', ['tank', 'healer'], { over: 60 }],
  ['no healer', 'no_healing', FOUR, { party: ['tank', 'bow', 'mage', 'mage'] }], ['healer without heals', 'no_healing', FOUR, { dropAb: ['spring_tide', 'circle_of_renewal', 'greater_mend', 'protective_ward'] }],
  ['three, no healer', 'no_healing', ['tank', 'mage', 'healer'], { party: ['tank', 'mage', 'bow'] }],
  ['no drink', 'no_mana', FOUR, { noDrink: ALL }], ['healer without drink', 'no_mana', FOUR, { noDrink: [3] }], ['drinks run out', 'no_mana', FOUR, { dry: 'drink' }],
  ['no food', 'no_food', FOUR, { noFood: true }], ['no food alone', 'no_food', ['sword'], { noFood: true }], ['no food, two', 'no_food', ['tank', 'bow'], { noFood: true }], ['food runs out', 'no_food', ['axes'], { dry: 'food' }],
  ['no tank', 'no_tank', FOUR, { party: ['axes', 'bow', 'mage', 'healer'] }],
  ['gear two tiers old', 'low_gear', FOUR, { gear: { tierOffset: -2, only: 'all' } }], ['old gear alone', 'low_gear', ['sword'], { gear: { tierOffset: -2, only: 'all' } }], ['gear three tiers old', 'low_gear', FOUR, { gear: { tierOffset: -3, only: 'all' } }],
  ['ten Levels under', 'low_level', FOUR, { under: 10 }], ['ten under alone', 'low_level', ['axes'], { under: 10 }], ['one hero fourteen under', 'low_level', FOUR, { one: 14 }],
];

const held = new Map();
function heldAt(ground, L, party) {
  const key = ground + L + party;
  if (!held.has(key)) held.set(key, Object.values(hunt({ ground, L, party, step: scaleRowOf(ground).refStep + 30, seed: 77, min: 30 }).rep)[0].held);
  return held.get(key);
}

const [part, parts] = arg('part', '0/1').split('/').map(Number), seeds = arg('seeds', '11,12,13,14').split(',').map(Number), out = arg('out', null);
const tally = new Map();
let at = 0;
for (const [ground, L0] of SETS[arg('set', 'test')]) for (const [name, truth, base, f] of FAULTS) {
  if (at++ % parts !== part) continue;
  const L = f.over ? scaleRowOf(ground).entryLevel : L0, top = heldAt(ground, L, base), guide = BAG_GUIDE_BY_HUNT[ground];
  const Lf = f.under ? Math.max(1, L - f.under) : f.one ? FOUR.map((_, i) => (i === 1 ? Math.max(1, L - f.one) : L)) : L;
  if (f.under && Lf === L) continue;
  for (const seed of seeds) {
    const step = Math.max(0, top - 12 + (seed % 4) * 7 + (f.over || 0));
    const dry = f.dry && { kind: f.dry, id: guide ? (f.dry === 'food' ? guide.melee.heal.id : guide.magic.mana.id) : null };
    const lost = hunt({ ground, step, seed, min: f.over ? 12 : 20, ...f, L: Lf, party: f.party || base, dry });
    if (!lost.deaths.length) continue;
    if (!f.over && hunt({ ground, L, party: base, step, seed, min: lost.min + 3 }).deaths.length) continue;
    const facts = { hunt: ground, monster: lost.deaths[0].monster, step: ((Object.values(lost.rep)[0] || {}).died || {}).from ?? null,
      seats: lost.keys.map((k, seat) => ({ seat, died: lost.deaths.some((d) => d.key === k), level: Array.isArray(Lf) ? Lf[seat] : Lf, report: lost.rep[k] || null })) };
    const said = whyDied(facts), row = tally.get(name) || { deaths: 0, right: 0, wrong: [] };
    row.deaths += 1;
    if (said && said.causes[0].id === truth) row.right += 1; else row.wrong.push(ground + ' ' + (said ? said.causes.map((c) => c.id).join('+') : 'no cause'));
    tally.set(name, row);
    if (out) appendFileSync(out, JSON.stringify({ name, truth, ground, L, seed, facts }) + '\n');
  }
}
let deaths = 0, right = 0;
for (const [name, r] of tally) { deaths += r.deaths; right += r.right; console.log(`${name.padEnd(24)} ${r.right}/${r.deaths}${r.wrong.length ? '   ' + r.wrong.join(', ') : ''}`); }
console.log(`first cause right in ${right} of ${deaths} deaths`);
