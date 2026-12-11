#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-first-task-fits.mjs — A TALLY TASK ON A GROUND THAT ENDS ITSELF CAN BE FINISHED BEFORE IT DOES
// (audit 2026-11-29b B-02: Tamsin's first task asked 25 Giant Rats, the Cellar ended `outgrown` at Level 5 with 22, then refused re-entry).
//
//   node tests/tally-first-task-fits.mjs            the guard
//   node tests/tally-first-task-fits.mjs --mutate   a planted count of 40 must turn it red
//
// ci-step: client-guards | A tally task fits the kills its ground gives before it ends itself
// ci-run: node tests/tally-first-task-fits.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-first-task-fits.mjs --mutate
// mutant-anchors: src/data/tally-tasks.js
//
//   TF-1  every task on a ground with an exit (hunt-grounds.js endsAtLevel) asks at most 90% of its monster's spawn-slot share of
//         the kills a fresh hero makes to the exit. The kills are MEASURED (KILLS_TO_EXIT, a fresh hero on the replayed chain through
//         tools/qa/local-world.mjs, Steady, 2026-11-29: 29 kills to Level 5); a ground with an exit and no measurement is red.
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* re-measured 2026-12-08 (lane/levers-1208: the Cellar's monsters at hpPm 400, its kill rate 340): 59 kills to Level 5 in about 14 min (was 29) */
const KILLS_TO_EXIT = Object.freeze({ mill_cellar: 59 });
const MARGIN = 0.9;

export function check(tasks, grounds) {
  const bad = [];
  for (const t of tasks) {
    const g = grounds[t.hunt];
    if (!g || g.endsAtLevel === undefined) continue;
    const kills = KILLS_TO_EXIT[t.hunt];
    if (!Number.isInteger(kills)) { bad.push('TF-1 ' + t.hunt + ' ends at Level ' + g.endsAtLevel + ' with no measured kills to its exit'); continue; }
    const spawns = g.pockets.flatMap((p) => p.spawns || []);
    const mine = spawns.filter((s) => (s.monster || s[0]) === t.monster).length;
    const most = Math.floor(kills * (mine / spawns.length) * MARGIN);
    if (!(t.count <= most)) bad.push('TF-1 ' + t.id + ' asks ' + t.count + ' ' + t.monster + ', the ground ends after about ' + kills + ' kills (' + mine + ' of ' + spawns.length + ' spawns): at most ' + most);
  }
  return bad;
}

async function main() {
  const { TALLY_TASKS } = await import(pathToFileURL(join(ROOT, 'src/data/tally-tasks.js')).href);
  const { HUNT_GROUNDS } = await import(pathToFileURL(join(ROOT, 'src/data/hunt-grounds.js')).href);
  if (!TALLY_TASKS.some((t) => HUNT_GROUNDS[t.hunt] && HUNT_GROUNDS[t.hunt].endsAtLevel !== undefined)) { console.error('HARNESS: no tally task on a ground with an exit'); process.exit(2); }
  if (process.argv.includes('--mutate')) {
    const planted = TALLY_TASKS.map((t) => (t.id === 'cellar_giant_rats' ? { ...t, count: 40 } : t));
    const hit = check(planted, HUNT_GROUNDS).length > 0;
    console.log((hit ? '  caught ' : '  ESCAPED') + ' the Cellar task at 40 rats (more than the 59 kills to the exit hold)');
    process.exit(hit ? 0 : 1);
  }
  const bad = check(TALLY_TASKS, HUNT_GROUNDS);
  for (const b of bad) console.log('FAIL  ' + b);
  console.log(bad.length ? 'tally-first-task-fits: ' + bad.length + ' FAILED' : 'tally-first-task-fits: green');
  process.exit(bad.length ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
