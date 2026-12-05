#!/usr/bin/env node
// tools/balance-program/redesign/imbue/sum.mjs — THE READINGS of run.sh's reports (systems, lane/imbue-engine, 2026-11-27; 21 section 3.8
// I3 and section 11.4).
//
//   node tools/balance-program/redesign/imbue/sum.mjs
//
// Each set of three against the same four wearing nothing, on the same seeds: the held step's paired delta and PACE STEPS (the paired
// delta of the held pace, v1-climb payX from hour 4, %, over the pace one held step buys on the report's ground, signature-depth/pace-step.mjs), each a
// mean with its standard error; I3's bar is a held move of 0.4 or more (21 3.8) and the designer's 6 +- 2 pace steps on Krell's Hold (11.4),
// read on 36 seeds with its se at most 3 (11.6: on 12 the plain four's draw alone moved it by 6.5 pace steps).
// Beside them what the set did: damage dealt a second by seat, the share of the damage taken that heal spells and leech covered (sustain
// spellPm: a Life Leech's heal is the hero's own, healIn.self), Level XP an hour, deaths. Prints markdown. Exit 0 printed · 2 a report is missing.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
/* (the pace a held step buys on the report's own ground: signature-depth/pace-step.mjs, lane/pace-step-per-ground) */
import { paceStepPct } from '../signature-depth/pace-step.mjs';
const PAIRS = [
  ['I3 Krell\'s Hold L97: Brute Edge, Fire Ward, Life Leech (im-krell-fire)', 'k-plain', 'k-fire'],
  ['I3 as ruled: the Leech on the contest curve (im-krell-curve, 21 D-21)', 'k-plain', 'k-curve'],
  ['Muster Barrows L60: Brute Edge, Fire Ward, Mana Leech (im-muster-fire)', 'm-plain', 'm-fire'],
];
const cellOf = (name) => {
  const f = join(HERE, name + '.json');
  if (!existsSync(f)) return null;
  const r = JSON.parse(readFileSync(f, 'utf8'));
  return { ground: r.ground, ...Object.values(r.cells)[0] };
};
const stats = (d) => {
  if (!d.length) return null;
  const m = d.reduce((x, y) => x + y, 0) / d.length;
  const sd = Math.sqrt(d.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, d.length - 1));
  return { m, se: sd / Math.sqrt(d.length), n: d.length };
};
const zip = (a, b, f) => { const d = []; a.forEach((x, i) => { const y = b[i]; if (Number.isFinite(x) && Number.isFinite(y) && f(x, y) !== null) d.push(f(x, y)); }); return d; };
const heldOf = (p, s) => stats(zip(p.held.perSeed, s.held.perSeed, (x, y) => y - x));
const paceOf = (p, s) => {
  const k = paceStepPct(p.ground, p.seats.length);
  if (typeof k !== 'number') { console.error('imbue sum: ' + p.ground + ' has no measured pace step (signature-depth/pace-step.mjs)'); process.exit(2); }
  return p.payX.perSeed.length !== p.seedsRead || s.payX.perSeed.length !== s.seedsRead ? null
    : stats(zip(p.payX.perSeed, s.payX.perSeed, (x, y) => (x > 0 && y > 0 ? ((y / x - 1) * 100) / k : null)));
};
const sgn = (x) => (x >= 0 ? '+' : '') + x.toFixed(1);
const show = (d) => (d ? sgn(d.m) + ' (' + d.se.toFixed(1) + ', ' + d.n + ')' : 'no hold');
const pct = (a, b) => (b > 0 ? sgn((a / b - 1) * 100) + '%' : 'n/a');

let missing = 0;
console.log('| Set | Plain held | Held delta (se, seeds) | Pace steps (se, seeds) | DPS by seat, plain -> set | Spell+leech share of damage taken | Level XP/h | Deaths |');
console.log('|---|---|---|---|---|---|---|---|');
for (const [label, a, b] of PAIRS) {
  const p = cellOf(a), s = cellOf(b);
  if (!p || !s) { missing++; console.log('| ' + label + ' | owed |||||||'); continue; }
  const dps = p.seats.map((x, i) => x.style + ' ' + x.dps + ' -> ' + (s.seats[i] && s.seats[i].dps)).join(', ');
  const spell = (c) => (c.sustain ? c.sustain.spellPm / 10 : null);
  console.log('| ' + [label, p.held.mean.toFixed(1), show(heldOf(p, s)), show(paceOf(p, s)), dps,
    spell(p) + '% -> ' + spell(s) + '%', pct(s.xpPerHeroH, p.xpPerHeroH), p.deaths + ' / ' + s.deaths].join(' | ') + ' |');
}

/* I1, EACH IMBUEMENT ALONE ON ITS BEST GROUND (lane/imbue-live; 21 section 3.8 I1, 11.6.4 "What is left"): run.sh's i1 steps, 36 seeds each
   against its own fresh plain four on the same dice. The bar is 21 3.8's: the held step +2 +- 1 on its best cell (an imbuement is rated
   2 steps). Read in PACE STEPS too (the pace one held step buys on its ground, I3's unit: its 6 +- 2 for three is the same bar three
   times), each judged IN (1 to 3), "out, inside 2 se" (the read cannot place it outside) or OUT.
   The Mana Leech's bar is coin (21 D-18): the mage's drink bill falls by at least twice the imbuement's price an hour, the price being
   what one costs over its 20 hunted hours: the goods (the made item's book value, its five parts and four Remains: src/data/items.js) and
   the fee at its band (src/core/imbue.js applyFee, D-19), 21 3.2's "0.53 h of wage". The four's drink line is a hunted hero-hour's
   (v1-climb kit.drink, the four's buys over the four's hours), so the mage's own fall an hour is four times its fall. */
const { IMBUE, imbueBandOf, imbueItemOf } = await import('../../../../src/data/imbue-rules.js');
const { applyFee } = await import('../../../../src/core/imbue.js');
const { ITEMS } = await import('../../../../src/data/items.js');
const I1 = [
  ['Brute Edge alone, Muster Barrows L60 (im-i1-brute-edge)', 'i1-m-plain', 'i1-brute-edge'],
  ['Fire Edge alone, Muster Barrows L60 (im-i1-fire-edge)', 'i1-m-plain', 'i1-fire-edge'],
  ["Fire Ward alone, Krell's Hold L97 (im-i1-fire-ward)", 'i1-k-plain', 'i1-fire-ward'],
  ["Life Leech alone, Krell's Hold L97 (im-i1-life-leech)", 'i1-k-plain', 'i1-life-leech'],
  ['Mana Leech on the mage alone, Pyre Field L80 (im-i1-mana-leech)', 'i1-p-plain', 'i1-mana-leech'],
];
let i1missing = 0;
console.log('\n| I1 | Plain held | Held delta (se, seeds) | 2 +- 1 held | Pace steps (se, seeds) | 2 +- 1 pace steps | DPS by seat, plain -> one | Level XP/h | Deaths |');
console.log('|---|---|---|---|---|---|---|---|---|');
const judge = (d) => (!d ? 'no hold' : d.m >= 1 && d.m <= 3 ? 'IN' : (d.m + 2 * d.se >= 1 && d.m - 2 * d.se <= 3 ? 'out, inside 2 se' : 'OUT'));
for (const [label, a, b] of I1) {
  const p = cellOf(a), s = cellOf(b);
  if (!p || !s) { i1missing++; console.log('| ' + label + ' | owed ||||||||'); continue; }
  const pace = paceOf(p, s), held = heldOf(p, s);
  const dps = p.seats.map((x, i) => x.style + ' ' + x.dps + ' -> ' + (s.seats[i] && s.seats[i].dps)).join(', ');
  console.log('| ' + [label, p.held.mean.toFixed(1), show(held), judge(held), show(pace), judge(pace), dps, pct(s.xpPerHeroH, p.xpPerHeroH), p.deaths + ' / ' + s.deaths].join(' | ') + ' |');
}
const { BASIC_INDEX } = await import('../../../../src/data/supply-basics.js');
/* the store's drink rows (supply-basics.js kind 'mana'): what a drink line counts in v1-climb */
const drinks = (c) => Object.entries(c.kitIds || {}).filter(([id]) => BASIC_INDEX[id] && BASIC_INDEX[id].kind === 'mana').map(([id, n]) => id + ' ' + n).join(', ');
const mp = cellOf('i1-p-plain');
const COIN = [['as built (10 permille)', 'i1-mana-leech'], ['at its band top (30 permille, im-i1-mana-leech-pm30)', 'i1-mana-leech-pm30']];
for (const [what, name] of COIN) {
  const ms = cellOf(name);
  if (!mp || !ms) { i1missing++; console.log('\nMana Leech coin bar ' + what + ': owed'); continue; }
  const band = imbueBandOf('mana_leech');
  const goods = ITEMS[imbueItemOf('mana_leech')].v, fee = applyFee(band), priceH = (goods + fee) / IMBUE.hours;
  const fall = 4 * ((mp.kit.drink || 0) - (ms.kit.drink || 0));
  console.log('\nMana Leech coin bar (21 D-18) ' + what + ", Pyre Field L80, 36 seeds: the four's drink bill " + mp.kit.drink + ' -> ' + ms.kit.drink + " gp a hunted hero-hour, so the mage's falls "
    + fall.toFixed(0) + ' gp an hour; the imbuement costs ' + priceH.toFixed(0) + ' gp an hour (goods ' + goods + ' + fee ' + fee + ' at band ' + band + ', over ' + IMBUE.hours + ' h); bar 2x = '
    + (2 * priceH).toFixed(0) + ': ' + (fall >= 2 * priceH ? 'PASSES' : 'FAILS') + ' (' + (fall / priceH).toFixed(2) + 'x the price). Drinks a hero-hour: ' + drinks(mp) + ' -> ' + drinks(ms) + '. Mage DPS '
    + (mp.seats[2] && mp.seats[2].dps) + ' -> ' + (ms.seats[2] && ms.seats[2].dps) + '; held ' + mp.held.mean + ' -> ' + ms.held.mean);
}
process.exit(missing === PAIRS.length && i1missing ? 2 : 0);
