#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-hours.mjs — HER BOARD'S HOURS ARE THE HOURS (the designer, lane/qa12-design, 2026-12-03; docs/design/redesign/12-targets.md
// section 22; src/data/tally-tasks.js fourPm).
//
// QA pass 11 read "1 h hunt" over 200 wolves and pass 12 "2 h" over 20 Turncoats that took a lone shield over 3.5 h, so the estimate broke twice:
// it was typed once and then measured on a best hero. Here her tasks are played on the real engine (tools/balance-program/redesign/
// held-four.mjs): the ground's entry Level, its floor kit, the bar a new hero is given, Steady from Depth 1.
//   TH-2  a four of the starter ways takes no longer than the board's party time
// Each to 6 minutes (GRACE_H): the board says half hours. TH-1 and TH-3 held a lone hero's times (the board's soloPm, three tasks in one hero's day): left with
// the test audit, 2026-12-23, nothing being tuned on a lone hero (owner 2026-12-12). The board still prints soloPm to a hero hunting alone, played by nothing.
//   TH-4  her first task's one time (timePm; QA pass 13: "5 min" over 15 rats that took 9) stands between the quickest and the slowest way of a new hero's own hunt: Level
//         1, the start kit, the Level not held, the Cellar until it ends itself
//   TH-5  the daily board's tasks (a four's count, no lone time) take a four no longer than the board's time: one a ground
//   TH-6  the board never says over twice the time a four takes, to 2 minutes (played 2026-12-23: "about 30 m" stood over 20 wolves a four was through in 9)
//   TH-7  every open hunting ground has a task (2026-12-27: eleven had none, every one past Level 85 among them)
//
//   node tests/tally-hours.mjs            the guard (22 cells, about 40 s)
//   node tests/tally-hours.mjs --mutate   planted rows and readings must each turn their own arm red
// ci-step: economy-selftests | Tally hours - Tamsin's board says the hours a four really takes
// ci-run: node tests/tally-hours.mjs --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/tally-hours.mjs --mutate --reuse-world
// mutant-anchors: none — every mutant is a planted row or a planted reading of the measured world, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { TALLY_TASKS } from '../src/data/tally-tasks.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { DANGER_GROUNDS } from '../src/data/danger.js';
import { OPEN_HUNTS } from '../src/data/hunts.js';
import { playCells } from '../tools/balance-program/redesign/held-four.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* the older tasks, each played by the starter four */
export const ROWS = Object.freeze(['thicket_gray_whelps', 'thicket_gray_wolves', 'thicket_briarcoats', 'wickstead_turncoats', 'glade_poachers']);
/* the daily board's tasks, counted for a four alone (soloPm null): the longest of each ground's three as first measured, 2026-12-22 */
export const FOURS = Object.freeze(['wickstead_orchard_boars', 'glade_brook_bears', 'bellstone_bowmen', 'warrens_foremen',
  /* the grounds that had none, 2026-12-27 */
  'quickthorn_rosehips', 'smelter_turncoats', 'icehouse_frozen_pikemen', 'fell_ogre_hurlers', 'ash_sowers', 'tanyards_hide_slingers', 'kilns_quicklime_wights', 'moss_hags',
  'delvings_kobold_lampers', 'charwood_dead_colliers', 'gallowgate_body_takers']);
const GROUNDS_OPEN = Object.keys(DANGER_GROUNDS).filter((g) => OPEN_HUNTS.some((h) => h.id === g));
export const GRACE_H = 0.1, LONG_H = 2 / 60;
const FIRST = 'cellar_giant_rats';
const FOUR = Object.freeze(['tank', 'bow', 'mage', 'healer']);
const WORLD_FILE = join(tmpdir(), 'hr-tally-hours-world.json');

/** The measured world: { [task:four, the first task:quick|slow]: kills of the task's monster an hour }. */
export async function measure() {
  const cells = [];
  for (const id of [...ROWS, ...FOURS]) {
    const task = TALLY_TASKS.find((x) => x.id === id), ground = Object.keys(HUNT_GROUNDS).find((g) => HUNT_GROUNDS[g].hunt === task.hunt);
    cells.push({ id: id + ':four', monster: task.monster, ground, L: DANGER_GROUNDS[ground].entryLevel, gear: 'low', styles: FOUR, risk: 'steady', start: DANGER_GROUNDS[ground].floorStep, hours: 1, seeds: 1, startBar: true });
  }
  for (const [what, style] of [['quick', 'hammer'], ['slow', 'tank']]) cells.push({ id: FIRST + ':' + what, monster: 'rat', ground: 'mill_cellar', L: 1, gear: 'low', styles: [style], risk: 'steady', start: DANGER_GROUNDS.mill_cellar.floorStep, hours: 1, seeds: 3, startBar: true });
  const got = await playCells(ROOT, cells), w = {};
  for (const c of cells) w[c.id] = got[c.id].killsBy[c.monster] || 0;
  return w;
}

/** The verdict of the rows on a world: { lines, red: [why] }. Pure. */
export function judge(w, tasks = TALLY_TASKS) {
  const lines = [], red = [], h = (n) => n.toFixed(2);
  for (const [arm, ids] of [['TH-2', ROWS], ['TH-5', FOURS]]) for (const id of ids) {
    const task = tasks.find((x) => x.id === id), kills = w[id + ':four'];
    if (!task || !(kills > 0)) { red.push(`${arm} ${id}: CONTROL, the four killed none of its monster`); continue; }
    const took4 = task.count / kills, says = task.fourPm / 1000;
    lines.push(`  ${String(task.count).padStart(3)} ${task.label.padEnd(16)} a four ${h(took4)} h (board ${says})`);
    if (took4 > says + GRACE_H) red.push(`${arm} ${id}: a four takes ${h(took4)} h, the board says ${says}`);
    if (says > 2 * took4 + LONG_H) red.push(`TH-6 ${id}: a four takes ${h(took4)} h, the board says ${says}`);
  }
  if (GROUNDS_OPEN.length < 20) red.push('TH-7 CONTROL: only ' + GROUNDS_OPEN.length + ' open grounds read');
  for (const g of GROUNDS_OPEN) if (!tasks.some((x) => x.hunt === g)) red.push(`TH-7 ${g}: an open ground with no task`);
  const first = tasks.find((x) => x.id === FIRST), took = ['quick', 'slow'].map((x) => first.count / w[FIRST + ':' + x]), said = (first.timePm || first.hoursPm) / 1000;
  lines.push(`  ${String(first.count).padStart(3)} ${first.label.padEnd(16)} ${(60 * took[0]).toFixed(1)} to ${(60 * took[1]).toFixed(1)} min (board ${(60 * said).toFixed(0)})`);
  if (!(took[0] > 0 && took[1] > took[0])) red.push('TH-4 CONTROL: the first task took ' + took);
  else if (said < took[0] || said > took[1]) red.push(`TH-4 ${FIRST}: ${(60 * took[0]).toFixed(1)} to ${(60 * took[1]).toFixed(1)} min played, the board says ${(60 * said).toFixed(0)}`);
  return { lines, red };
}

/* ── the proof ── */
export function mutants(w) {
  const plant = (f) => { const m = { ...w }; f(m); return m; };
  const rows = (id, f) => TALLY_TASKS.map((x) => (x.id === id ? { ...x, ...f } : x));
  const T = 'wickstead_turncoats';
  return [
    ['a party time twice too short', ['TH-2'], judge(w, rows(T, { fourPm: 250 }))],
    ['the half hour over a four\'s 7 minutes of wolves', ['TH-6'], judge(w, rows('thicket_gray_wolves', { fourPm: 500 }))],
    ['200 wolves', ['TH-2'], judge(w, rows('thicket_gray_wolves', { count: 200 }))],
    ['a four that kills a third as fast', ['TH-2'], judge(plant((m) => { m[T + ':four'] /= 3; }))],
    /* its gold's hours (90, 5.4 min) are inside the 18 rats' own 5.4 to 7.5 min since v0.3.16, so the plant is the old 30 rats' time */
    ['the first task says the time of the 30 rats it was', ['TH-4'], judge(w, rows(FIRST, { timePm: 167 }))],
    ['a daily task counted for twice its time', ['TH-5'], judge(w, rows(FOURS[0], { count: 25 }))],
    ['Gallowgate without its task', ['TH-5', 'TH-7'], judge(w, TALLY_TASKS.filter((x) => x.hunt !== 'gallowgate'))],
    ['a cell was never played', ['TH-2'], judge(plant((m) => { delete m[T + ':four']; }))],
    ['a daily cell was never played', ['TH-5'], judge(plant((m) => { delete m[FOURS[1] + ':four']; }))],
  ];
}

async function main() {
  const argv = process.argv.slice(2);
  let w = null;
  if (argv.includes('--reuse-world')) { try { w = JSON.parse(readFileSync(WORLD_FILE, 'utf8')); } catch { w = null; } }
  if (!w) w = await measure();
  if (argv.includes('--keep-world')) writeFileSync(WORLD_FILE, JSON.stringify(w));
  const v = judge(w);
  console.log(v.lines.join('\n'));
  if (!argv.includes('--mutate')) {
    for (const x of v.red) console.error('  ✗ ' + x);
    console.log(v.red.length ? `tally-hours: ${v.red.length} red` : `tally-hours: green (${ROWS.length + FOURS.length + 1} tasks)`);
    process.exit(v.red.length ? 1 : 0);
  }
  if (v.red.length) { console.error('HARNESS: the measured world is red before a plant: ' + v.red[0]); process.exit(2); }
  let missed = 0;
  for (const [name, arms, m] of mutants(w)) {
    const hit = new Set(m.red.map((x) => x.slice(0, 4))), caught = m.red.length > 0 && arms.every((a) => hit.has(a)) && [...hit].every((a) => arms.includes(a));
    if (!caught) missed++;
    console.log((caught ? '  caught  ' : '  MISSED  ') + arms.join('+') + ' ' + name + (caught ? '' : ': ' + JSON.stringify(m.red)));
  }
  console.log(missed ? `tally-hours --mutate: ${missed} missed` : `tally-hours --mutate: ${mutants(w).length} of ${mutants(w).length} caught`);
  process.exit(missed ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
