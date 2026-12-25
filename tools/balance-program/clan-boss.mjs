#!/usr/bin/env node
// tools/balance-program/clan-boss.mjs — THE CLAN BOSS MEASURED ON REAL PARTIES (src/data/clan-boss.js, src/data/danger.js EVENT_GROUNDS).
//
// Plays parties in the Great Drain on the real engine, as world-boss.mjs plays the Mill Pond, with his attacks: off (as the game ships), on, on with
// one Counter condition set for each hero, and with every attack Broken. Reads per party hour: falls, points, deaths, XP against the hours table, and each attack countered.
//
//   node tools/balance-program/clan-boss.mjs [--levels 12,40,80] [--hours 3] [--seeds 2] [--risk steady] [--parties four,three,duo,pair,solo,bow,mage,tank,nobow] [--ways off,on,set,broken] [--window ms]
//
// Read by hand after a change to his rows.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { playCells, tableRate } from './redesign/held-four.mjs';
import { CLAN_BOSS } from '../../src/data/clan-boss.js';
import { EVENT_GROUNDS, DANGER } from '../../src/data/danger.js';
import { pointsOfFall, calledStep } from './world-boss-points.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const list = (k, d) => arg(k, d).split(',');
const levels = list('levels', '12,40,80').map(Number), hours = Number(arg('hours', 3)), seeds = Number(arg('seeds', 2)), risk = arg('risk', 'steady'), win = Number(arg('window', 0));
const G = EVENT_GROUNDS[CLAN_BOSS.hunt];
const PARTIES = { three: ['tank', 'bow', 'healer'], bow: ['bow'], mage: ['mage'], tank: ['tank'], pair: ['bow', 'mage'], four: ['tank', 'bow', 'mage', 'healer'], hammer: ['hammer', 'bow', 'mage', 'healer'], nobow: ['tank', 'hammer', 'mage', 'healer'], melee: ['tank', 'hammer', 'hammer', 'mage'], duo: ['tank', 'healer'], solo: ['hammer'] };
const slot = (id, metric, extra) => ({ id: 'c_' + id, action: { type: 'ability', id }, conditions: [{ metric, op: 'eq', value: true, ...extra }] });
/* the one condition a player adds for each Counter (docs/design/bosses/three-bosses.md "Counters set") */
const SET = { ranger: { slots: [slot('hunters_mark', 'enemy_hiding')] }, healer: { slots: [slot('clear_spring', 'party_poisoned')] }, tank: { slots: [slot('stand_fast', 'enemy_casting', { op: 'gte', value: 1, subject: 'self' })] } };
const OWN = { bow: ['hunters_mark'], healer: ['clear_spring'], tank: ['stand_fast'] };
const ALL = ['drain_ambush', 'sewer_fever', 'crushing_lash'];
const WAYS = { off: {}, on: { attacks: true }, set: { attacks: true, addSlots: SET }, broken: { attacks: true, broken: ALL } };

for (const way of list('ways', 'off,on,set,broken')) {
  const cells = levels.flatMap((L) => list('parties', 'four').map((p) => ({ id: `L${L} ${p}`, L, p, ground: CLAN_BOSS.hunt, gear: 'mid', risk, hours, seeds, styles: PARTIES[p], holdLevel: true, dropSlotsBySeat: PARTIES[p].map((s) => OWN[s] || []),
    start: Math.max(G.floorStep, calledStep(L, G) - DANGER.startMargin), ...WAYS[way], ...(win ? { windowMs: win } : {}) })));
  const out = await playCells(ROOT, cells);
  for (const c of cells) {
    const r = out[c.id], falls = r.killsBy[CLAN_BOSS.monster] || 0, a = r.attacks;
    console.log(`${way.padEnd(6)} ${c.id.padEnd(10)} ${falls.toFixed(1)} falls/h, step ${r.held.toFixed(0)} (called ${calledStep(c.L, G)}), ${Math.round(falls * pointsOfFall(Math.round(r.held), c.L, G, CLAN_BOSS.fallPoints))} points/h, `
      + `${(r.deaths / hours / seeds).toFixed(2)} deaths/h, XP ${(r.xpHeadH / await tableRate(ROOT, c.L)).toFixed(2)} of the table`
      + (a && way !== 'broken' ? ', countered ' + ALL.map((id) => `${(a.countered[id] || 0).toFixed(0)}/${(a.met[id] || 0).toFixed(0)}`).join(' ') : a && ALL.some((id) => a.met[id]) ? ' BROKEN ATTACKS MET ' + JSON.stringify(a.met) : ''));
  }
}
