#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-ladder.mjs — HER BOARD AFTER THE RATS IS A LADDER, NOT A CLIFF (the designer, lane/d-tally-pacing, 2026-12-09; live audit
// 12-07 P3: after the 10-minute rat task every task on her board was 1.5 to 2.5 h for a lone hero).
//
// The new hero is played as tools/balance-sim/life.mjs --policy new plays one (the start kit and the start bar, the Mill Cellar until it
// ends, then the Thicket with Hunt again, Steady), the quickest way and the slowest. From the hunt it enters the Thicket on, it takes her
// Thicket tasks one after another (src/data/tally-tasks.js LADDER below), each the moment the last one finishes, and its kills of each
// task's monster are the engine's, chunk by chunk.
//   TL-1  each step finishes inside its band of hours, whichever way the hero fights
//   TL-2  no step is shorter than the one before it (a ladder), and the whole ladder fits a first evening (LADDER_H)
//
//   node tests/tally-ladder.mjs            the guard (two lives, about a minute)
//   node tests/tally-ladder.mjs --mutate   planted rows must each turn their own arm red
// ci-step: economy-selftests | Tally ladder - after the rats her Thicket tasks step up a quarter hour, an hour, an hour and more
// ci-run: node tests/tally-ladder.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-ladder.mjs --mutate
// mutant-anchors: none — every mutant is a planted row on the measured lives, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { TALLY_TASKS } from '../src/data/tally-tasks.js';
import { playLife } from '../tools/balance-sim/life.mjs';

/* [task, hours band [lo, hi]]: the pups a quarter hour, the wolves about an hour, the Briarcoats an hour and more */
export const LADDER = Object.freeze([['thicket_gray_whelps', [0.05, 0.5]], ['thicket_gray_wolves', [0.4, 1.3]], ['thicket_briarcoats', [0.6, 2]]]);
export const WAYS = Object.freeze(['hammer', 'tank']);
export const LADDER_H = 4;
const GROUND = 'meadowbrook_thicket';

/** The played chunks of each way on the Thicket: { [way]: [{ h, killsByPerH }] }. */
export async function measure() {
  const out = {};
  for (const way of WAYS) {
    const chunks = [];
    await playLife({ party: [way], policy: 'new', risk: 'steady', to: 13, maxHours: 6, onChunk: ({ m, ground }) => { if (ground === GROUND) chunks.push({ h: m.party.hours, killsByPerH: m.party.killsByPerH }); } });
    out[way] = chunks;
  }
  return out;
}

/** Hours each step of the ladder takes on a way's chunks, taken one after another: [hours | null (never finished)]. Pure. */
export function climb(chunks, tasks = TALLY_TASKS) {
  const took = [];
  let ci = 0, used = 0;
  for (const [id] of LADDER) {
    const t = tasks.find((x) => x.id === id);
    let need = t.count, h = 0;
    while (need > 0 && ci < chunks.length) {
      const c = chunks[ci], rate = c.killsByPerH[t.monster] || 0, left = c.h - used;
      const span = rate > 0 ? Math.min(left, need / rate) : left;
      need -= rate * span; h += span; used += span;
      if (used >= c.h - 1e-9) { ci++; used = 0; }
    }
    took.push(need > 1e-6 ? null : h);
  }
  return took;
}

/** The verdict: { lines, red }. Pure. */
export function judge(world, tasks = TALLY_TASKS) {
  const lines = [], red = [];
  for (const way of WAYS) {
    const took = climb(world[way], tasks);
    lines.push(`  ${way.padEnd(7)} ` + LADDER.map(([id], i) => `${id} ${took[i] === null ? 'never' : took[i].toFixed(2) + ' h'}`).join(', '));
    LADDER.forEach(([id, [lo, hi]], i) => {
      if (took[i] === null || took[i] < lo || took[i] > hi) red.push(`TL-1 ${way} ${id}: ${took[i] === null ? 'never finished' : took[i].toFixed(2) + ' h'}, band ${lo} to ${hi}`);
      if (i && took[i] !== null && took[i - 1] !== null && took[i] < took[i - 1]) red.push(`TL-2 ${way} ${id}: ${took[i].toFixed(2)} h, shorter than the step before (${took[i - 1].toFixed(2)} h)`);
    });
    const sum = took.reduce((s, x) => s + (x || 0), 0);
    if (sum > LADDER_H) red.push(`TL-2 ${way}: the ladder takes ${sum.toFixed(2)} h, over ${LADDER_H}`);
  }
  return { lines, red };
}

export function mutants(world) {
  const rows = (id, f) => TALLY_TASKS.map((x) => (x.id === id ? { ...x, ...f } : x));
  return [
    ['the pups are the old cliff (45 of them)', 'TL-1', rows('thicket_gray_whelps', { count: 45 })],
    ['the wolves take three minutes', 'TL-1', rows('thicket_gray_wolves', { count: 1 })],
    ['the Briarcoats are a day', 'TL-1', rows('thicket_briarcoats', { count: 200 })],
    ['the wolves step down under the pups', 'TL-2', rows('thicket_gray_wolves', { count: 3 })],
  ].map(([name, arm, tasks]) => [name, arm, judge(world, tasks)]);
}

async function main() {
  const world = await measure();
  if (WAYS.some((w) => !world[w].length)) { console.error('tally-ladder: CONTROL, a way never reached the Thicket'); process.exit(2); }
  const v = judge(world);
  for (const l of v.lines) console.log(l);
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, arm, got] of mutants(world)) {
      const hit = got.red.some((r) => r.startsWith(arm));
      console.log(`  ${hit ? 'caught' : 'MISSED'}  ${name} (${arm})`);
      if (!hit) missed++;
    }
    if (v.red.length) console.log(v.red.join('\n'));
    process.exit(missed || v.red.length ? 1 : 0);
  }
  if (v.red.length) { console.log(v.red.map((r) => '  ✗ ' + r).join('\n')); process.exit(1); }
  console.log('tally-ladder: green, ' + LADDER.length + ' steps x ' + WAYS.length + ' ways');
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
