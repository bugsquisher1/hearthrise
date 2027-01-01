#!/usr/bin/env node
// tests/ammo-order.mjs — THE ORDER EQUIP UPGRADES LOADS AMMO IN IS EARNED IN FIGHTS (src/data/ammo-order.js).
//
//   node tests/ammo-order.mjs             the guard, then its planted orders
//   node tests/ammo-order.mjs --table     every pair it read
//
// mutant-anchors: none — every planted order is judged in memory on the fights already played
//
// Real ten-minute hunts on the shipped engine, every ammo's own effect in them: a party of four, Bold, one archer with a plain bow or crossbow of the Level,
// the same seeds for both sides. A pair is played at the higher Required Level of the two.
//   AO-1 UP      ammo on a rung does no less than any on the rung under it: neither the archer's own damage nor the party's
//   AO-2 FIRST   the first ammo a rung names does no less for the party than the others on it (so a shared rung hides no better pick)
//   AO-3 WHOLE   every arrow and bolt stands on one rung
// "Less" is past twice the error of the mean over the seeds. The seeds are fixed, so a run reads the same every time.
//
// ci-step: economy-selftests-5 | Ammo order - each rung of arrows and bolts out-damages the one under it in real hunts
// ci-run: node tests/ammo-order.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlay } from './hunt-core/fixtures/play-ground.mjs';
import { AMMO_ORDER } from '../src/data/ammo-order.js';
import { ITEMS } from '../src/data/items.js';
import { disciplineAbilities } from '../src/data/abilities.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SEEDS = 8;
/* Required Level -> where it is played, how deep, and the plain bow and crossbow of that Level */
const AT = { 9: ['millrace_sewer', 10, 'shortbow', 'oak_crossbow'], 19: ['millrace_sewer', 25, 'longbow', 'oak_crossbow'], 39: ['coppercap_warrens', 25, 'willow_longbow', 'willow_crossbow'],
  66: ['muster_barrows', 25, 'maple_bow', 'maple_crossbow'], 100: ['muster_barrows', 150, 'runewood_bow', 'runewood_crossbow'], 120: ['muster_barrows', 300, 'duskwood_bow', 'duskwood_crossbow'] };
const KINDS = ['_arrows', '_bolts'], kindOf = (id) => KINDS.find((k) => id.endsWith(k));
const cast = (id) => ({ action: { type: 'ability', id }, conditions: [], join: 'and' });

const P = await loadPlay(ROOT), played = new Map();
/* [the archer's damage, the party's] a seed, with `id` loaded at Level `level` */
function play(id, level) {
  const key = id + '@' + level;
  if (played.has(key)) return played.get(key);
  const [ground, danger, bow, crossbow] = AT[level], bolts = kindOf(id) === '_bolts', bar = disciplineAbilities(bolts ? 'crossbow' : 'ranged').slice(0, 4).map(cast), rows = [];
  for (let s = 0; s < SEEDS; s++) {
    let own = 0, all = 0;
    P.run(ground, level, ['ranger', 'tank', 'healer', 'mage'], { secret: String(1000003 + s * 7919), spanMs: 600000, windowMs: 120000, plan: { risk: 'bold', danger }, session: { supplySource: 'store', onEmpty: 'switch' },
      equipment: (r) => (r === 'ranger' ? { weapon: bolts ? crossbow : bow, ammo: id } : r === 'tank' ? { weapon: 'steel_sword', shield: 'coppercap_shield', body: 'steel_platebody' } : { weapon: 'willow_staff' }),
      bag: (r) => (r === 'ranger' ? { [id]: { loaded: 9000 } } : {}), bar: (r) => (r === 'ranger' ? bar : []),
      onWindow: (w) => {
        const ids = w.members.map((m) => m.hunt.unit_id);
        for (const e of w.events || []) if (e.type === 'dmg' && ids.includes(e.u)) { all += e.amount || 0; if (e.u === ids[0]) own += e.amount || 0; }
      } });
    rows.push([own, all]);
  }
  played.set(key, rows);
  return rows;
}
/* how much more `b` does than `a`: { own, party }, each [mean share, twice its error] */
function against(b, a) {
  const level = Math.max(ITEMS[a].reqLv, ITEMS[b].reqLv), x = play(b, level), y = play(a, level);
  const read = (i) => { const d = x.map((r, n) => r[i] / y[n][i] - 1), m = d.reduce((p, q) => p + q, 0) / d.length; return [m, 2 * Math.sqrt(d.reduce((p, q) => p + (q - m) ** 2, 0) / d.length / (d.length - 1))]; };
  return { level, own: read(0), party: read(1) };
}
const less = ([m, e]) => m + e < 0, say = ([m, e]) => (100 * m).toFixed(1) + '% (±' + (100 * e).toFixed(1) + ')';

function judge(order, tell = () => {}) {
  const bad = [], all = Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'ammo' && ITEMS[id].reqSkill === 'ranged');
  let pairs = 0;
  for (const id of all) if (order.flat().filter((x) => x === id).length !== 1) bad.push('AO-3 ' + id + ' stands on ' + order.flat().filter((x) => x === id).length + ' rungs');
  for (const k of KINDS) {
    const rungs = order.map((r) => r.filter((id) => id.endsWith(k)));
    rungs.forEach((r, i) => {
      for (const b of r) for (const a of i ? rungs[i - 1] : []) {
        const g = against(b, a); pairs++; tell('AO-1', b, a, g);
        if (less(g.own) || less(g.party)) bad.push('AO-1 ' + b + ' stands over ' + a + ' and at Level ' + g.level + ' does ' + say(g.own) + ' for the archer, ' + say(g.party) + ' for the party');
      }
      for (const a of r.slice(1)) {
        const g = against(r[0], a); pairs++; tell('AO-2', r[0], a, g);
        if (less(g.party)) bad.push('AO-2 ' + r[0] + ' is named before ' + a + ' and at Level ' + g.level + ' does ' + say(g.party) + ' for the party');
      }
    });
  }
  if (pairs < 26) bad.push('the order has ' + pairs + ' pairs to play: the check looks at too little');
  return bad;
}

const table = process.argv.includes('--table');
const bad = judge(AMMO_ORDER, (rule, b, a, g) => { if (table) console.log(rule, b.padEnd(17), 'over', a.padEnd(17), 'Level', String(g.level).padEnd(4), 'archer', say(g.own).padEnd(16), 'party', say(g.party)); });
for (const b of bad) console.log('  ✗ ' + b);
if (bad.length) process.exit(1);

/* THE PLANTED ORDERS, on the same fights */
const rung = (...m) => m.flatMap((x) => KINDS.map((k) => x + k));
const PLANTED = [
  { name: 'the metals\' own order', order: () => [rung('bronze'), rung('iron'), rung('steel'), rung('mithril'), rung('rune'), rung('emberhead'), rung('dawnpoint')], want: /AO-1 steel_arrows stands over iron_arrows/ },
  { name: 'Dawnpoint over Rune and Emberhead', order: () => [rung('bronze'), rung('iron', 'steel'), rung('mithril'), rung('rune', 'emberhead'), rung('dawnpoint')], want: /AO-1 dawnpoint_arrows stands over emberhead_arrows/ },
  { name: 'Emberhead over Rune, by the archer\'s own damage alone', order: () => [rung('bronze'), rung('iron', 'steel'), rung('mithril', 'dawnpoint'), rung('rune'), rung('emberhead')], want: /AO-1 emberhead_arrows stands over rune_arrows/ },
  { name: 'Steel named before Iron', order: () => [rung('bronze'), rung('steel', 'iron'), rung('mithril', 'dawnpoint'), rung('rune', 'emberhead')], want: /AO-2 steel_arrows is named before iron_arrows/ },
  { name: 'Bronze over everything', order: () => [rung('iron', 'steel'), rung('mithril', 'dawnpoint'), rung('rune', 'emberhead'), rung('bronze')], want: /AO-1 bronze_arrows stands over rune_arrows/ },
  { name: 'an ammo left out', order: () => [rung('bronze'), rung('iron', 'steel'), rung('mithril', 'dawnpoint'), rung('rune')], want: /AO-3 emberhead_bolts stands on 0 rungs/ },
];
let missed = 0;
for (const { name, order, want } of PLANTED) {
  const caught = judge(order()).find((b) => want.test(b));
  if (!caught) missed++;
  console.log((caught ? '  caught  ' : '  ESCAPED ') + name + (caught ? ': ' + caught : ''));
}
console.log(missed ? 'ammo-order: ' + missed + ' planted order(s) escaped' : '✓ ammo-order: ' + AMMO_ORDER.length + ' rungs, each earned, ' + played.size * SEEDS + ' hunts');
process.exit(missed ? 1 : 0);
