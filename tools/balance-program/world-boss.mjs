#!/usr/bin/env node
// tools/balance-program/world-boss.mjs — THE WORLD BOSS MEASURED ON FOURS (src/data/world-boss.js, src/data/danger.js EVENT_GROUNDS).
//
// Plays the reference four on the Mill Pond on the real engine (redesign/held-four.mjs, the path every scale ground is measured on) at each Level, and reads
// per party hour: his falls, the step held against the step the Level calls for (src/core/world-boss.js calledStep), the points, the deaths and the
// Level XP against the hours table.
//
//   node tools/balance-program/world-boss.mjs [--levels 13,25,41,60,90] [--hours 3] [--seeds 2] [--risk steady] [--gear mid] [--party 4] [--window ms]
//
// Read by hand after a change to his rows. Pinned by tests/world-boss.mjs (a short cell).
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { playCells, tableRate } from './redesign/held-four.mjs';
import { WORLD_BOSS } from '../../src/data/world-boss.js';
import { EVENT_GROUNDS, DANGER, PAY } from '../../src/data/danger.js';
import { pointsOfFall, calledStep } from '../../src/core/world-boss.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const levels = arg('levels', '13,25,41,60,90').split(',').map(Number), hours = Number(arg('hours', 3)), seeds = Number(arg('seeds', 2));
const risk = arg('risk', 'steady'), gear = arg('gear', 'mid'), size = Number(arg('party', 4)), win = Number(arg('window', 0));
const G = EVENT_GROUNDS[WORLD_BOSS.hunt];
const cells = levels.map((L) => ({ id: 'L' + L, ground: WORLD_BOSS.hunt, L, gear, risk, hours, seeds, styles: ['hammer', 'bow', 'mage', 'healer'].slice(0, size), holdLevel: true,
  start: Math.max(G.floorStep, calledStep(L) - DANGER.startMargin), ...(win ? { windowMs: win } : {}) }));
const out = await playCells(ROOT, cells);
for (const L of levels) {
  const r = out['L' + L], at = Math.round(r.held);
  const falls = r.killsBy[WORLD_BOSS.monster] || 0;
  console.log(`L${L} ${risk} ${gear} x${size}: ${falls.toFixed(1)} falls/h, held ${r.held.toFixed(0)} (called ${calledStep(L)}, seeds ${r.heldSeeds.map(Math.round).join('/')}), `
    + `${Math.round(falls * pointsOfFall(at, L))} points/h, ${r.deaths} deaths, XP ${(r.xpHeadH / await tableRate(ROOT, L)).toFixed(2)} of the table (party pay ${PAY.partyPay}), store ${Math.round(r.storeHeadH)} g/h a head`);
}
