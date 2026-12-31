#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hud-growth.mjs — THE LAST PARTS OF A NEW ACCOUNT'S HUNT SCREEN COME A FEW LEVELS APART (src/session/hud-growth.js).
//
//   HG-1  each part waits for its Level, by the furthest hero, and no two of the fight's tools come at one Level
//   HG-2  an account older than the quests, and one with Skip Tutorial on, waits for nothing
//   HG-3  every part has its own rule in iron-hud.css, and that rule leaves alone what a card rings
//   --selftest: each planted fault turns its rule red
// ci-step: client-guards | A new account's hunt screen grows a few Levels apart, never for an older account
// ci-run: node tests/hud-growth.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hud-growth.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { GROWS_AT, growingParts } from '../src/session/hud-growth.js';
import { charXpForLevel } from '../src/core/xp.js';

const CSS = readFileSync(new URL('../src/styles/iron-hud.css', import.meta.url), 'utf8');
const hero = (level, quests = { claimed: [], open: [{ id: 'mill_cellar', done: false, gives: [] }] }, extra = {}) => { const s = { level: { xp: charXpForLevel(level), level, into: 0, need: 1 }, quests, ...extra }; return { record: {}, read: (k) => s[k] ?? null }; };

function check(parts, at, css) {
  const red = [], names = Object.keys(at), waits = (hs) => parts(hs).join();
  for (const k of names) {
    if (!parts([hero(at[k] - 1)]).includes(k) || parts([hero(at[k])]).includes(k)) red.push('HG-1 ' + k + ' does not come at Level ' + at[k]);
    if (parts([hero(1), hero(at[k])]).includes(k)) red.push('HG-1 ' + k + ' waits for the slowest hero');
  }
  const tools = names.filter((k) => k !== 'buy').map((k) => at[k]);
  if (new Set(tools).size !== tools.length) red.push('HG-1 two of the tools come at one Level');
  if (waits([hero(1, null)]) || waits([])) red.push('HG-2 an older account waits for ' + waits([hero(1, null)]));
  for (const k of names) { const rule = css.split('\n').filter((l) => l.includes('[data-later~="' + k + '"]')); if (!rule.length || rule.some((l) => !l.includes('[data-coach-ring]'))) red.push('HG-3 ' + k + ' has no rule, or one that hides what a card rings'); }
  return red;
}

const red = check(growingParts, GROWS_AT, CSS);
for (const r of red) console.log('  ✗ ' + r);
if (process.argv.includes('--selftest')) {
  const PLANTS = [['HG-1', growingParts, { ...GROWS_AT, rules: GROWS_AT.spare }, CSS], ['HG-1', () => [], GROWS_AT, CSS], ['HG-2', (hs) => (hs.length && hs[0].read('quests') ? growingParts(hs) : ['rules']), GROWS_AT, CSS], ['HG-3', growingParts, GROWS_AT, CSS.replace(/\[data-later~="rules"\]/g, '')]];
  for (const [rule, ...a] of PLANTS) if (!check(...a).some((r) => r.startsWith(rule))) { red.push('blind'); console.log('  ✗ a planted fault leaves ' + rule + ' green'); }
}
console.log('hud-growth: ' + (red.length ? red.length + ' RED' : 'green'));
process.exit(red.length ? 1 : 0);
