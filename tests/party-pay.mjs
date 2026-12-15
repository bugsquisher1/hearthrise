#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/party-pay.mjs — THE COIN UNDER A GROUND'S REFERENCE DEPTH (the designer, lane/a29-econ, 2026-11-29; docs/design/redesign/12-targets.md C-6;
// the 2026-11-29 audit's R-05).
//
//   PP-3  THE RULE THAT PAYS IT (pure, src/core/hunt/danger.js coinDepthRatio): at and over the reference a kill's coin ratio is the wage's
//         one ratio (nothing over the reference moved: the wage anchor and the server's coin ceiling a kill); under it the ratio is lower
//         than the wage's and never under PAY.coinFloor
// PP-1 and PP-2 (the same heroes alone against the four's head, gold and Level XP, measured on the real engine) are RETIRED (Tyler 2026-12-12,
// one kind of hunt: every account hunts as a four, so no lone hero is measured or held to a share of the four). PP-3 keeps its number.
//
//   node tests/party-pay.mjs            the guard (pure, under a second)
//   node tests/party-pay.mjs --mutate   planted coin rules must each turn red
// ci-step: in-page-9 | Party pay (C-6) - the coin under a ground's reference depth
// ci-run: node tests/party-pay.mjs
// ci-run: node tools/mutant-gate.mjs node tests/party-pay.mjs --mutate
// mutant-anchors: none — every mutant is a planted coin rule in memory, never a file
// Exit: 0 green · 1 a red arm or a missed mutant.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { DANGER, DANGER_GROUNDS, PAY, payRefOf } from '../src/data/danger.js';
import { WAGE } from '../src/data/wage.js';
import { coinDepthRatio as coinRatioOn } from '../src/core/hunt/danger.js';
/* the engine's ratio by ground id (the engine reads a ground object) */
const coinDepthRatio = (g, step) => coinRatioOn({ id: g }, step);

/** PP-3, the rule itself on the shipped data: [why] for each break. Pure. */
export function ruleBreaks(ratio = coinDepthRatio, pay = PAY) {
  const out = [];
  const wageStep = (1 + WAGE.payStepCoin) * (1 + DANGER.powerStep) - 1;
  for (const g of Object.keys(DANGER_GROUNDS)) {
    /* the reference is the pay's (danger.js payRefOf: the start ground pays from its opening step + PAY.openGap, early-pace EP-6) */
    const row = DANGER_GROUNDS[g], ref = payRefOf(row);
    for (const step of [ref, Math.min(row.topStep, ref + 30)]) {
      const gap = Math.min(PAY.gapMax, row.topStep - ref, step - ref);
      const want = Math.pow(1 + wageStep, gap), got = ratio(g, step);
      if (!(Math.abs(got - want) <= 0.02 * want)) out.push(`${g} step ${step}: coin ratio ${got.toFixed(4)}, the wage's is ${want.toFixed(4)}`);
    }
    for (const below of [10, 40, 200]) {
      const step = Math.max(0, ref - below), gap = step - ref;
      if (gap >= 0) continue;
      const wageRatio = Math.max(pay.floor, Math.pow(1 + wageStep, gap)), got = ratio(g, step);
      if (!(got < wageRatio || got <= pay.coinFloor + 1e-9)) out.push(`${g} step ${step}: coin ratio ${got.toFixed(4)} is not under the wage's ${wageRatio.toFixed(4)}`);
      if (!(got >= pay.coinFloor - 1e-9)) out.push(`${g} step ${step}: coin ratio ${got.toFixed(4)} under coinFloor ${pay.coinFloor}`);
    }
  }
  return out;
}

async function main() {
  const rule = ruleBreaks();
  if (!process.argv.includes('--mutate')) {
    if (rule.length) { for (const r of rule) console.log('RED PP-3: ' + r); process.exit(1); }
    console.log('PASS party-pay: PP-3 the coin rule on ' + Object.keys(DANGER_GROUNDS).length + ' scale grounds');
    return;
  }
  /* THE MUTANTS: each must turn PP-3 red. */
  if (rule.length) { console.log('party-pay --mutate: the shipped rule is red, nothing to prove (' + rule.join('; ') + ')'); process.exit(1); }
  const cases = [
    ['a coin ratio over the reference moved (PP-3)', () => ruleBreaks((g, s) => coinDepthRatio(g, s) * (s >= payRefOf(DANGER_GROUNDS[g]) ? 1.05 : 1)).length > 0],
    ['under the reference the wage\'s ratio again (PP-3)', () => ruleBreaks((g, s) => { const gap = s - payRefOf(DANGER_GROUNDS[g]); return gap >= 0 ? coinDepthRatio(g, s) : Math.max(PAY.floor, Math.pow((1 + WAGE.payStepCoin) * (1 + DANGER.powerStep), gap)); }).length > 0],
    ['a coin ratio under coinFloor (PP-3)', () => ruleBreaks((g, s) => (s < payRefOf(DANGER_GROUNDS[g]) - 100 ? PAY.coinFloor / 2 : coinDepthRatio(g, s))).length > 0],
  ];
  let escaped = 0;
  for (const [name, run] of cases) {
    if (run() === true) console.log('  ✓ ' + name + ' — caught');
    else { escaped++; console.log('  ✗ ' + name + ' — NOT caught'); }
  }
  console.log('party-pay --mutate: ' + (cases.length - escaped) + '/' + cases.length + ' caught');
  process.exit(escaped ? 1 : 0);
}

if (isMain(import.meta.url)) await main();
