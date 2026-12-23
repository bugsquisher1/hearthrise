// tests/hunt-core/area-spells-normal.mjs — THE MONSTERS' GROUP SPELLS REACH THE WHOLE FOUR (lane/b-area-data; Tyler 2026-11-08: "the point of
// Monsters having aoe spells is so the whole party takes damage to make the hunts feel engaging"; design: docs/planning/PRIORITY_BOARD.md
// "2026-11-08 Area spells" §4I). Run by run-all.mjs; `--only a,b` plays just those cases and their mutants.
//
//   warrens    plays the REAL engine through tools/balance-sim's cell runner (the settle the world tick runs, play-ground.mjs), deterministic on a
//              commit: the mixed four (tank, healer, bow, mage), one seed x one hour at the Coppercap Warrens' floor, on the ladder kit and the
//              reference bar. A regular's whole-group spell (the Goblin Digger's Blasting Charge) strikes every hero at least once.
//   wickstead  the data half alone: its regulars cast a group spell. No four is struck there since one Normal pack for every group (lane/c-brook-bear,
//              Tyler 2026-11-11): it fells the Turncoat before its windup ends, which is the AOE DENSITY ruling (spells are the tier wall).
// The spell is read off the ground's own casters, never typed here.
//
// THE TEST AUDIT (2026-12-23): this file also played each way to fight alone, and held no death and no dip under 25% Health on Normal. No hero can die off
// Bold now, which hunt-core/danger's `nodeath` holds, and nothing is tuned on a lone hero (owner 2026-12-12), so both left.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const { loadCellRunner } = await import(pathToFileURL(join(ROOT, 'tools/balance-sim/cell.mjs')).href);
const { PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const { HUNT_INDEX } = await import(pathToFileURL(join(ROOT, 'src/data/hunts.js')).href + V);
const G = await import(pathToFileURL(join(ROOT, 'src/data/hunt-grounds.js')).href + V);

const FOUR = Object.freeze(['tank', 'healer', 'bow', 'mage']);
const HOURS = 1, SEEDS = 1;
const GROUNDS = Object.freeze({ wickstead: 'wickstead', warrens: 'coppercap_warrens' });
const floorOf = (g) => HUNT_INDEX[G.OPEN_GROUNDS[g].hunt].band[0];

/** The whole-group spells the ground's regular casters cast (a boss's pulse may not meet every cell), from `root`'s data. */
async function groupSpellsOn(root, g) {
  const MS = await import(pathToFileURL(join(root, 'src/data/monster-spells.js')).href + V);
  const { MONSTERS } = await import(pathToFileURL(join(root, 'src/data/monsters.js')).href + V);
  const out = new Set();
  for (const p of G.OPEN_GROUNDS[g].pockets) for (const s of [...(p.spawns || []), ...(p.pack || [])]) {
    const m = MONSTERS[s.monster];
    if (!m || m.boss) continue;
    for (const id of MS.spellsOf(m)) if (!MS.marked(MS.spellRow(id))) out.add(id);
  }
  return [...out].sort();
}

/** The ground's data: null when a regular of it casts a group spell. */
const castsOn = (key) => async (RUN, root) => ((await groupSpellsOn(root, GROUNDS[key])).length ? null : GROUNDS[key] + ' has no regular casting a group spell');

/** The played four: null when a group spell struck every hero, else the first one it missed, in words. */
const strikesOn = (key) => async (RUN, root) => {
  const g = GROUNDS[key], L = floorOf(g);
  const groups = await groupSpellsOn(root, g);
  if (!groups.length) return g + ' has no regular casting a group spell';
  /* THE SPELLS ARE THIS GUARD'S SUBJECT: played with the switch on (the engine's own instance of the row), whichever way it ships */
  (await import(pathToFileURL(join(root, 'src/data/monster-spells.js')).href + V)).SPELL_SWITCH.live = true;
  const r = RUN.runCell({ id: 'as:' + g + ':four', ground: g, party: FOUR, level: L, hours: HOURS, seeds: SEEDS });
  const missed = r.heroes.find((h) => !groups.some((id) => h.spellsIn[id] && h.spellsIn[id].hits > 0));
  return missed ? g + ' four, ' + missed.style + ' at L' + missed.level + ': no group spell (' + groups.join(', ') + ') struck it in ' + missed.hours + ' h: the spells were not on (' + JSON.stringify(missed.spellsIn) + ')' : null;
};
const cases = { wickstead: castsOn('wickstead'), warrens: strikesOn('warrens') };

const MON = 'src/data/monsters.js';
const mutants = [
  /* the rows still list the spells, but the engine never starts one */
  { name: 'the engine never starts a spell', case: 'warrens', edits: [['src/core/hunt/monster-spells.js', '      if (begin(inst, sc, u, id, spellOn(mrow, id))) break;', '      if (false && begin(inst, sc, u, id, spellOn(mrow, id))) break;']] },
  /* and the data: a ground whose regulars cast no group spell */
  { name: 'the Turncoat throws no Smoke Pot', case: 'wickstead', edits: [[MON, "    spells: ['smoke_pot'],\n", '']] },
];

const R = makeReport('hunt-core/area-spells-normal');
const RUN = await loadCellRunner(ROOT);
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
for (const k of ONLY || []) R.ok(!!cases[k], '--only names no case ' + k);
for (const [cn, fn] of Object.entries(cases).filter(([k]) => !ONLY || ONLY.includes(k))) {
  let why = null;
  try { why = await fn(RUN, ROOT); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
const PICKED = process.argv.includes('--no-mutate') ? [] : mutants.filter((m) => !ONLY || ONLY.includes(m.case));
for (const mu of PICKED) {
  if (!cases[mu.case]) { R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case); continue; }
  const p = plant(mu.edits, [...PLAY_TREES, 'tests/hunt-core/fixtures']);
  try {
    let why = null;
    try { why = await cases[mu.case](await loadCellRunner(p.root), p.root); } catch (e) { why = 'threw ' + e.message; }
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
    if (why && process.argv.includes('--verbose')) console.log('  caught: ' + mu.name + ' -> ' + why);
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + (ONLY ? ONLY.length : Object.keys(cases).length) + ' cases, ' + PICKED.length + ' mutants caught');
R.finish();
