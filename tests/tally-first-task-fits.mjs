#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-first-task-fits.mjs — A TALLY TASK ON A GROUND THAT ENDS ITSELF CAN BE FINISHED BEFORE IT DOES
// (audit 2026-11-29b B-02: Tamsin's first task asked 25 Giant Rats, the Cellar ended `outgrown` at Level 5 with 22, then refused re-entry).
//
//   node tests/tally-first-task-fits.mjs            the guard
//   node tests/tally-first-task-fits.mjs --mutate   a planted count of 40, and a quicker Level 5, must each turn it red
//
// ci-step: client-guards | A tally task fits the kills its ground gives before it ends itself
// ci-run: node tests/tally-first-task-fits.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-first-task-fits.mjs --mutate
// mutant-anchors: src/data/tally-tasks.js
//
//   TF-1  every task on a ground with an exit (hunt-grounds.js endsAtLevel) asks at most 90% of its monster's spawn-slot share of
//         the kills a fresh hero makes to the exit. The kills are MEASURED (KILLS_TO_EXIT, a fresh hero on the replayed chain through
//         tools/qa/local-world.mjs, Steady); a ground with an exit and no measurement is red.
//   TF-2  the measurement is the game's: the Level XP of the exit and the ground's monster health are the ones it was played at
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* re-measured 2026-12-25 (lighter monsters, hpPm 390 -> 357, with a new hero's own damage 9% less; the balance tool's settle, Steady, 2 seeds): still 18 kills for each of the six start sets. */
/* re-measured 2026-12-24 (v0.3.44's candidate, a local world, Steady; hpPm 380 -> 390, refKillsHead 124 -> 120): still 18 kills for each of the six start sets, 2.6 to 5.1 min. */
/* re-measured 2026-12-23 (claude/project-thread-b3aj5x, each weapon type's own abilities, refKillsHead 120 -> 124): still 18 kills for each of the six start sets, 2.8 to 5.2 min. */
/* re-measured 2026-12-19 (lane/cellar-pace, the replayed chain and shipped engine): 18 kills for a fresh hero in 3.1 to 5.0 min over the six start sets (37 in 6.5 to 10.7 until the Cellar's refKillsHead went 250 -> 120). It
   was 59 until LEVEL_HOURS.firstS went 36 -> 20 and nothing here noticed, so TF-2 holds the Level XP those kills were measured at. */
const KILLS_TO_EXIT = Object.freeze({ mill_cellar: 18 });
const MEASURED_AT = Object.freeze({ mill_cellar: { exitXp: 2977, hpPm: 357, refKillsHead: 120 } });
const MARGIN = 0.9;

export function check(tasks, grounds, now) {
  const bad = [];
  for (const [id, was] of Object.entries(MEASURED_AT)) {
    const at = { exitXp: now.charXpForLevel(grounds[id].endsAtLevel), hpPm: now.DANGER_GROUNDS[id].hpPm, refKillsHead: now.DANGER_GROUNDS[id].refKillsHead };
    if (JSON.stringify(at) !== JSON.stringify(was)) bad.push('TF-2 ' + id + '\'s kills to its exit were measured at ' + JSON.stringify(was) + ', the game is at ' + JSON.stringify(at) + ': measure KILLS_TO_EXIT again');
  }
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
  const now = { charXpForLevel: (await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href)).charXpForLevel, DANGER_GROUNDS: (await import(pathToFileURL(join(ROOT, 'src/data/danger.js')).href)).DANGER_GROUNDS };
  if (!TALLY_TASKS.some((t) => HUNT_GROUNDS[t.hunt] && HUNT_GROUNDS[t.hunt].endsAtLevel !== undefined)) { console.error('HARNESS: no tally task on a ground with an exit'); process.exit(2); }
  if (process.argv.includes('--mutate')) {
    const planted = TALLY_TASKS.map((t) => (t.id === 'cellar_giant_rats' ? { ...t, count: 40 } : t));
    const hit = check(planted, HUNT_GROUNDS, now).some((x) => x.startsWith('TF-1'));
    const quick = check(TALLY_TASKS, HUNT_GROUNDS, { ...now, charXpForLevel: (n) => Math.floor(now.charXpForLevel(n) * 0.6) }).some((x) => x.startsWith('TF-2'));
    console.log((hit ? '  caught ' : '  ESCAPED') + ' the Cellar task at 40 rats (more than the kills to the exit hold)');
    console.log((quick ? '  caught ' : '  ESCAPED') + ' the first Levels cost 40% less and the kills are not measured again');
    process.exit(hit && quick ? 0 : 1);
  }
  const bad = check(TALLY_TASKS, HUNT_GROUNDS, now);
  for (const b of bad) console.log('FAIL  ' + b);
  console.log(bad.length ? 'tally-first-task-fits: ' + bad.length + ' FAILED' : 'tally-first-task-fits: green');
  process.exit(bad.length ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
