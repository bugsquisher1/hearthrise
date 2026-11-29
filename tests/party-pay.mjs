#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/party-pay.mjs — A FOUR IS WORTH IT, AND A LONE HERO IS SLOWER BUT FAIR, IN LEVEL XP AND IN GOLD (the designer, lane/a29-econ,
// 2026-11-29; docs/design/redesign/12-targets.md C-6 and C-7, V6; the 2026-11-29 audit's R-05 "a four earns about 0.7x a head vs solo").
//
// On every Danger scale ground (src/data/danger.js DANGER_GROUNDS) at its reference Level (tests/level-curve.mjs refLevelOf), Steady, MID
// kits, each cell holding its Level (tools/balance-program/redesign/held-four.mjs, the real engine):
//   the mixed four (hammer, bow, mage, healer) from its held start, and the SAME heroes ALONE, each style a lone hero from the band's floor.
// "Alone" is the mean of the four lone heroes against the four's head, Level XP an hour and gold in an hour (coin and loot at the store's
// price, before supplies: supplies are the player's choice and the kit guard's, tests/econ-levers.mjs EL-KIT).
//   PP-1  gold: alone / the four's head inside KEEP_GOLD on every scale ground but at most ANSWER_MAX (C-6: a four earns 1.2x a head or more;
//         C-7: alone 0.5 to 0.8, printed as the target)
//   PP-2  Level XP: alone / the four's head inside KEEP_XP on every scale ground but at most ANSWER_MAX (C-7's keep: alone never out-earns
//         the four's head, and never falls under 0.4, where hunting alone is no choice)
//   PP-3  THE RULE THAT PAYS IT (pure, src/core/hunt/danger.js coinDepthRatio): at and over the reference a kill's coin ratio is the wage's
//         one ratio (nothing over the reference moved: the wage anchor and the server's coin ceiling a kill); under it the ratio is lower
//         than the wage's and never under PAY.coinFloor
// ONE GROUND MAY ANSWER (V4-1's rule): the Flooded Wing's four holds under its own reference at Level 160 and its lone heroes hold as deep
// (measured below), a ground calibration finding the designer logged (CONFLICTS 2026-11-29), not a pay rule.
//
// MEASURED 2026-11-29 (this lane, 2 seeds x 1 h, alone / the four's head, gold then XP): before (the wage's 0.4% under the reference too)
// alone read 0.85 to 1.10 gold on the Thicket, the Sewer and Krell's Hold while its XP read 0.46 to 0.87. After (PAY.coinBelow 1.2%,
// coinFloor 0.4): gold 0.46 to 0.81 on 15 of 16 grounds (the Flooded Wing 1.06), XP 0.46 to 0.87 (the Flooded Wing 1.01).
//
//   node tests/party-pay.mjs                 the guard (16 grounds x 5 cells x 2 seeds x 1 h, about a minute on 8 workers)
//   node tests/party-pay.mjs --keep-world    the guard, and its measured world written for the --mutate after it
//   node tests/party-pay.mjs --mutate [--reuse-world]   planted readings, and the measured world re-paid by the old rule, must each turn red
// ci-step: db-replay-8 | Party pay (C-6, C-7) - a four earns more a head than its heroes alone, in XP and gold, on the real engine
// ci-run: node tests/party-pay.mjs --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/party-pay.mjs --mutate --reuse-world
// mutant-anchors: none — every mutant is a planted reading or the measured world re-paid in memory, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { DANGER, DANGER_GROUNDS, PAY } from '../src/data/danger.js';
import { WAGE } from '../src/data/wage.js';
import { coinDepthRatio as coinRatioOn } from '../src/core/hunt/danger.js';
/* the engine's ratio by ground id (the engine reads a ground object) */
const coinDepthRatio = (g, step) => coinRatioOn({ id: g }, step);
import { playCells } from '../tools/balance-program/redesign/held-four.mjs';
import { refLevelOf } from './level-curve.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FOUR = ['hammer', 'bow', 'mage', 'healer'];
export const KEEP_GOLD = [0.4, 0.85];
export const KEEP_XP = [0.4, 1.0];
export const TARGET = [0.5, 0.8];
export const ANSWER_MAX = 1;
const SEEDS = 2, HOURS = 1;
const WORLD_FILE = join(tmpdir(), 'hr-party-pay-world.json');

/** The cells: per scale ground the mixed four from its held start, and each style alone from the band's floor. */
export function cellsOf(grounds = Object.keys(DANGER_GROUNDS)) {
  const cells = [];
  for (const g of grounds) {
    const L = refLevelOf(g);
    cells.push({ id: g + ':four', ground: g, L, styles: FOUR, risk: 'steady', hours: HOURS, seeds: SEEDS, holdLevel: true });
    for (const s of FOUR) cells.push({ id: g + ':' + s, ground: g, L, styles: [s], risk: 'steady', hours: HOURS, seeds: SEEDS, holdLevel: true, start: DANGER_GROUNDS[g].floorStep || 0 });
  }
  return cells;
}

/** The world a measure reads: { [ground]: { four: { xp, gold, held }, alone: { [style]: { xp, gold, held } } } }. */
export async function measure(grounds) {
  const r = await playCells(ROOT, cellsOf(grounds));
  const w = {};
  for (const g of grounds || Object.keys(DANGER_GROUNDS)) {
    const pick = (c) => ({ xp: c.xpHeadH, gold: c.incomeHeadH, held: c.held });
    w[g] = { four: pick(r[g + ':four']), alone: Object.fromEntries(FOUR.map((s) => [s, pick(r[g + ':' + s])])) };
  }
  return w;
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Alone / the four's head on one ground, for `key` ('xp' | 'gold'). Pure. */
export const ratioOf = (row, key) => mean(FOUR.map((s) => row.alone[s][key])) / row.four[key];

/** The verdict on a world: { lines, red: [why] }. Pure. */
export function judge(w) {
  const lines = [], red = [];
  for (const [arm, key, keep] of [['PP-1', 'gold', KEEP_GOLD], ['PP-2', 'xp', KEEP_XP]]) {
    const out = [];
    for (const g of Object.keys(w)) {
      const r = ratioOf(w[g], key);
      const ok = Number.isFinite(r) && r >= keep[0] && r <= keep[1];
      if (!ok) out.push(g);
      lines.push(`  ${arm} ${g.padEnd(22)} ${key.padEnd(4)} alone/four ${Number.isFinite(r) ? r.toFixed(2) : 'n/a'}${ok ? '' : '  OUT of ' + keep.join('-')}`);
    }
    if (out.length > ANSWER_MAX) red.push(`${arm}: ${out.length} grounds out of ${keep.join('-')} (${out.join(', ')}); at most ${ANSWER_MAX} may answer`);
  }
  return { lines, red };
}

/** PP-3, the rule itself on the shipped data: [why] for each break. Pure. */
export function ruleBreaks(ratio = coinDepthRatio, pay = PAY) {
  const out = [];
  const wageStep = (1 + WAGE.payStepCoin) * (1 + DANGER.powerStep) - 1;
  for (const g of Object.keys(DANGER_GROUNDS)) {
    const row = DANGER_GROUNDS[g];
    for (const step of [row.refStep, Math.min(row.topStep, row.refStep + 30)]) {
      const gap = Math.min(PAY.gapMax, row.topStep - row.refStep, step - row.refStep);
      const want = Math.pow(1 + wageStep, gap), got = ratio(g, step);
      if (!(Math.abs(got - want) <= 0.02 * want)) out.push(`${g} step ${step}: coin ratio ${got.toFixed(4)}, the wage's is ${want.toFixed(4)}`);
    }
    for (const below of [10, 40, 200]) {
      const step = Math.max(0, row.refStep - below), gap = step - row.refStep;
      if (gap >= 0) continue;
      const wageRatio = Math.max(pay.floor, Math.pow(1 + wageStep, gap)), got = ratio(g, step);
      if (!(got < wageRatio || got <= pay.coinFloor + 1e-9)) out.push(`${g} step ${step}: coin ratio ${got.toFixed(4)} is not under the wage's ${wageRatio.toFixed(4)}`);
      if (!(got >= pay.coinFloor - 1e-9)) out.push(`${g} step ${step}: coin ratio ${got.toFixed(4)} under coinFloor ${pay.coinFloor}`);
    }
  }
  return out;
}

/** The measured world re-paid by the OLD rule (the wage's one coin ratio under the reference too, PAY.floor): each lone hero's gold
    times old / new ratio at its held step. Pure. */
export function repaidOld(w) {
  const wageStep = (1 + WAGE.payStepCoin) * (1 + DANGER.powerStep) - 1;
  const old = (g, step) => { const gap = Math.round(step) - DANGER_GROUNDS[g].refStep; return gap >= 0 ? coinDepthRatio(g, step) : Math.max(PAY.floor, Math.pow(1 + wageStep, gap)); };
  const out = JSON.parse(JSON.stringify(w));
  for (const g of Object.keys(out)) for (const s of FOUR) {
    const a = out[g].alone[s], step = Math.round(a.held);
    if (Number.isFinite(step)) a.gold *= old(g, step) / coinDepthRatio(g, step);
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const mutate = args.includes('--mutate');
  let w;
  if (args.includes('--reuse-world')) {
    try { w = JSON.parse(readFileSync(WORLD_FILE, 'utf8')); } catch { console.error('party-pay: no kept world at ' + WORLD_FILE + ' (run with --keep-world first)'); process.exit(2); }
  } else {
    try { w = await measure(); } catch (e) { console.error('party-pay: ' + e.message); process.exit(2); }
  }
  if (args.includes('--keep-world')) writeFileSync(WORLD_FILE, JSON.stringify(w));
  const v = judge(w), rule = ruleBreaks();
  if (!mutate) {
    console.log('party-pay: alone (the mean of four lone heroes) / the mixed four\'s head, target ' + TARGET.join('-') + ' (C-7), keep gold ' + KEEP_GOLD.join('-') + ', XP ' + KEEP_XP.join('-'));
    for (const l of v.lines) console.log(l);
    const red = [...v.red, ...rule.map((x) => 'PP-3: ' + x)];
    if (red.length) { for (const r of red) console.log('RED ' + r); process.exit(1); }
    console.log('PASS party-pay: PP-1 gold, PP-2 Level XP on every scale ground but at most ' + ANSWER_MAX + ', PP-3 the coin rule');
    return;
  }
  /* THE MUTANTS: each must turn its arm red on this world. */
  if (v.red.length || rule.length) { console.log('party-pay --mutate: the shipped world is red, nothing to prove (' + [...v.red, ...rule].join('; ') + ')'); process.exit(1); }
  const grounds = Object.keys(w);
  const plant = (fn) => { const c = JSON.parse(JSON.stringify(w)); fn(c); return c; };
  const cases = [
    ['two grounds where alone earns the four\'s gold (PP-1)', () => judge(plant((c) => { for (const g of grounds.slice(0, 2)) for (const s of FOUR) c[g].alone[s].gold = c[g].four.gold; })).red.some((r) => r.startsWith('PP-1'))],
    ['two grounds where alone out-earns the four\'s Level XP (PP-2)', () => judge(plant((c) => { for (const g of grounds.slice(0, 2)) for (const s of FOUR) c[g].alone[s].xp = c[g].four.xp * 1.1; })).red.some((r) => r.startsWith('PP-2'))],
    ['two grounds where alone earns nothing (PP-1 floor)', () => judge(plant((c) => { for (const g of grounds.slice(0, 2)) for (const s of FOUR) c[g].alone[s].gold = c[g].four.gold * 0.2; })).red.some((r) => r.startsWith('PP-1'))],
    ['a lone ground out answers, and stays green (ANSWER_MAX: every other ground set in band first)', () => judge(plant((c) => { for (const g of grounds) for (const s of FOUR) { c[g].alone[s].gold = c[g].four.gold * 0.6; c[g].alone[s].xp = c[g].four.xp * 0.6; } for (const s of FOUR) c[grounds[0]].alone[s].gold = c[grounds[0]].four.gold; })).red.length === 0 ? true : 'turned red'],
    ['the measured world re-paid by the wage\'s one coin ratio under the reference (the audit\'s R-05 rule)', () => judge(repaidOld(w)).red.some((r) => r.startsWith('PP-1'))],
    ['a coin ratio over the reference moved (PP-3)', () => ruleBreaks((g, s) => coinDepthRatio(g, s) * (s >= DANGER_GROUNDS[g].refStep ? 1.05 : 1)).length > 0],
    ['under the reference the wage\'s ratio again (PP-3)', () => ruleBreaks((g, s) => { const gap = s - DANGER_GROUNDS[g].refStep; return gap >= 0 ? coinDepthRatio(g, s) : Math.max(PAY.floor, Math.pow((1 + WAGE.payStepCoin) * (1 + DANGER.powerStep), gap)); }).length > 0],
    ['a coin ratio under coinFloor (PP-3)', () => ruleBreaks((g, s) => (s < DANGER_GROUNDS[g].refStep - 100 ? PAY.coinFloor / 2 : coinDepthRatio(g, s))).length > 0],
  ];
  let escaped = 0;
  for (const [name, run] of cases) {
    const got = run();
    if (got === true) console.log('  ✓ ' + name + ' — caught');
    else { escaped++; console.log('  ✗ ' + name + ' — NOT caught' + (typeof got === 'string' ? ' (' + got + ')' : '')); }
  }
  console.log('party-pay --mutate: ' + (cases.length - escaped) + '/' + cases.length + ' caught');
  process.exit(escaped ? 1 : 0);
}

if (isMain(import.meta.url)) await main();
