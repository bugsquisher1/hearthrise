// tests/hunt-core/amount.mjs — THE AMOUNT PIPELINE: EVERY AMOUNT IN A FIGHT, IN STEPS (lane/stage3-pipeline; src/core/hunt/amount.js,
// src/data/amount.js; 27-formula-overhaul.md D-1 to D-8, 04-math-strategy.md sections 2, 3, 12 and 14). Run by run-all.mjs.
//
// The rules held here, each a case with mutants planted on a copy:
//   reference    the reference company on its ground's reference step is at a gap of 0: a hero's blow is its weapon's top share of the
//                ground Level's reference health, a monster's blow its row's blow x pressurePm, a heal its share of the healer's
//   slope        one tier of item Level on a whole kit is GEAR_STEPS.tierSteps steps on a blow at a monster and off a blow at the hero
//                (weightGear), half that under the base (weightGearBelow); armor reads a plain blow and ward an elemental one
//   scale        04 section 14's scale test, the pipeline's half: at a gap of 0 a heal and a monster's blow are the same SHARE of the
//                reference health at Levels 30, 300 and 3,000 (rounded once: within one point)
//   under        (lane/far-above-danger) a hero under its ground's entry Level reads POWER.underEntrySteps a Level against it: on its blows and its heals on
//                every stance (lane/qa9-far), on the blows it takes on Bold alone
//   exact        stepsOf and ratioOf are exact inverses on whole steps, with no logarithm (the browser and the edge agree)
//   sources      EVERY SOURCE ADDS UP (Tyler 2026-12-25): each mark, status, resistance piece, meal, imbuement and Trait moves a blow by its card's
//                number, and any two or more together by the sum: no limit no card says
//   conditional  D-8 multipliers are steps: a weapon answer and a bane, each held to conditionalStepsMax on its own;
//                a resistance a whole cost; Tempering in its own slice
//   roll         one draw a blow, from (1000 - rollSpreadPm) to (1000 + rollSpreadPm) permille of the mean
//   switch       27 K-2: with AMOUNT.hitRoll a basic blow on the scale rolls today's to-hit, without it every blow lands; never off it
//   run-gear     (2026-12-24) in the Tower and the Catacombs the gear part of a rating counts gearPm / 1000 times (src/data/tower.js), a skill's once
//   snapshot     a hero's snapshot carries the pipeline's reads (the weapon's top, the armor and ward gear parts), and the frozen peer too
//   reference    (refco) the monster formula's one door (src/core/reference-company.js refCompany) answers the pipeline's own output for a
//                ground on the scale: one share of a reference health a head a second at every Level, the blow reaching at pressurePm,
//                landing at the to-hit only while hitRoll holds; a Tower room (no refStep) keeps the old chain's measured table
//   imbue        worn imbuements on the blow: Undead Slayer on an Undead and no other, Fire Ward on a Fire blow, each its card's percent, a meal beside them
//   helmet       Thrift, Full Belly and what the Hunt Report counts of each worn imbuement
//   leech        a worn Leech through damage.js landHit, a status tick and a hero with none
//   temper-paths, imbue-paths   both paths: Temper 5 on every slot and three imbuements each change Muster's four through the real settle,
//                and 10-minute and 100-second windows play one hunt (a closed hunt and a viewed one)
//
// mutant-anchors: src/core/hunt/amount.js src/data/tower.js src/core/hunt/damage.js src/data/amount.js src/core/combat.js src/core/member.js src/core/combat-sim.js src/core/hunt/imbue-leech.js src/core/hunt/imbue-tally.js src/core/hunt/abilities.js
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCore, plant, makeReport, ROOT, groundRow, gridOf, mon, world, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
async function load(root) {
  const M = await loadCore(root);
  M.root = root;
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.amount = await imp('src/core/hunt/amount.js');
  M.amountData = (await imp('src/data/amount.js')).AMOUNT;
  M.dangerData = await imp('src/data/danger.js');
  M.runs = (await imp('src/data/tower.js')).RUN_GROUNDS;
  M.bands = await imp('src/core/bands.js');
  M.hunts = await imp('src/data/hunts.js');
  M.grounds = await imp('src/data/hunt-grounds.js');
  M.gearPart = (await imp('src/core/hunt/danger.js')).gearPartPm;
  M.strength = await imp('src/core/strength-part.js');
  M.gearStats = await imp('src/core/gear-stats.js');
  M.combat = await imp('src/core/combat.js');
  M.ITEMS = (await imp('src/data/items.js')).ITEMS;
  M.STATUSES = (await imp('src/data/statuses.js')).STATUSES;
  M.FOE_ATTACKS = (await imp('src/data/foe-attacks.js')).FOE_ATTACKS;
  M.refCo = await imp('src/core/reference-company.js');
  M.abilities = await imp('src/core/hunt/abilities.js');
  M.mformula = await imp('src/core/hunt/monster-formula.js');
  return M;
}

const G = 'muster_barrows';
/* an rng that always draws its lowest (a roll of 1000 - spread) and never lands a chance */
const LOW = Object.freeze({ chance: () => false, int: (a) => a });
/* Bold is fought past SAFE_DEPTH alone (src/core/hunt/danger.js stanceAt): its hunt stands one Depth past it */
const instOn = (risk, M) => ({ world: { risk, units: [], ...(risk === 'bold' ? { danger: M.dangerData.DANGER_GROUNDS[G].topStep + M.dangerData.DEEP.stepsPerDepth * (M.dangerData.SAFE_DEPTH + 1 - M.dangerData.DEPTHS) } : {}) }, ground: { id: G }, monsters: M.MONSTERS, tier: null });
/* a hero whose ratings sit at Level L with gear part `g` (thousandths) and its skill on its line */
const heroAt = (L, g, o = {}) => ({ side: 'hero', id: 1, alive: true, heroLv: L, gearPm: g, armorGearPm: g, wardPm: g, skillGapPm: 0, blowBp: 740, ...o });
const rat = Object.freeze({ side: 'mon', id: 2, kind: 'rat', alive: true });
const refL = (M) => M.dangerData.DANGER_GROUNDS[G].refLevel;
const gearL = (M) => M.dangerData.DANGER_GROUNDS[G].gearLevel;

/* the gear part (thousandths) that puts a hero of Level Lpm at rating R under Lpm: the gap read at POWER.weightGearBelowPm (lane/tuning-pass:
   the weight is a lever, so the fixture reads it instead of assuming a half) */
const gearRating = (M, R, Lpm) => {
  const under = M.dangerData.POWER.weightGearBelowPm / 1000, again = M.dangerData.POWER.groundGearPm / 1000 - 1;
  return Math.round((R - Lpm * (1 - under) + again * 1000 * gearL(M)) / (under + again));
};
/* what the second count of its gear adds to a hero on G, by hand: the gear part against the ground's own kit, never its Level */
const againOf = (M, h) => ((M.dangerData.POWER.groundGearPm / 1000 - 1) * (h.gearPm - 1000 * gearL(M))) / 1000;
const cases = {
  /* A WORN BANE IS IN A MOVE'S BLOW as it is in a swing's (2026-12-22, Wasp Sting): 7% more on its own kind of monster, nothing on another, and a
     swing keeps the answer it was priced with */
  'a-move-reads-the-bane': (M) => {
    const inst = instOn('steady', M), at = (o) => heroAt(refL(M), 1000 * gearL(M), { critPm: 0, ...o });
    const land = (u, kind, tag) => M.damage.hurt(inst, { side: 'mon', id: 2, kind, alive: true, hp: 1e9, maxHp: 1e9, x: 1, y: 1 }, 4000, u, null, tag, LOW).dmg;
    const move = { id: 'fireball' }, bane = { vermin: 1.07 };
    const plain = land(at(), 'barn_wasp', move), worn = land(at({ bane }), 'barn_wasp', move);
    if (!(plain > 100)) return 'CONTROL: the move landed ' + plain;
    if (!(worn / plain > 1.06 && worn / plain < 1.08)) return 'a Vermin bane moves a Fireball on a Barn Wasp x' + (worn / plain).toFixed(3) + ', want 1.07';
    if (land(at({ bane }), 'turncoat', move) !== land(at(), 'turncoat', move)) return 'a Vermin bane moved a Fireball on a Turncoat';
    const swing = { id: 'basic', answerPm: 1000, banePm: 1030 };
    if (land(at({ bane }), 'barn_wasp', swing) !== land(at(), 'barn_wasp', swing)) return 'a swing read the worn bane over the one on its own tag';
    return null;
  },
  reference(M) {
    const A = M.amount, D = M.amountData, inst = instOn('steady', M);
    if (!A.stepsOn(inst)) return 'CONTROL: the pipeline is off on ' + G + ' on Steady';
    if (A.stepsOn(instOn('', M))) return 'the pipeline is on off the scale';
    const L0 = refL(M), ref = heroAt(L0, 1000 * gearL(M));
    if (A.offensePm(ref) !== A.refRatingPm({ id: G })) return 'the reference company rates ' + A.offensePm(ref) + ', the ground\'s reference ' + A.refRatingPm({ id: G });
    const tr = {};
    const n = A.blowAmount(inst, { source: ref, target: rat, mean: 500, el: 1000, rng: LOW, trace: tr });
    const roll = 1000 - D.rollSpreadPm, want = Math.round(0.5 * (740 / 10000) * A.refHealth(L0) * (roll / 1000));
    if (tr.steps !== 0) return 'the reference blow reads ' + tr.steps + ' steps';
    if (n !== want) return 'the reference blow lands ' + n + ', want ' + want + ' (half the top of a ' + A.refHealth(L0) + ' reference health)';
    /* a hero 40 Levels up whose rating is the reference's (its kit under its Level) lands the same blow: a monster's reference health is its ground's */
    const R = A.refRatingPm({ id: G }), up = heroAt(L0 + 40, gearRating(M, R, 1000 * (L0 + 40)));
    if (Math.abs(A.offensePm(up) / 1000 + againOf(M, up) - R / 1000) > 0.005) return 'CONTROL: the Level ' + (L0 + 40) + ' hero rates ' + (A.offensePm(up) / 1000 + againOf(M, up));
    if (A.blowAmount(inst, { source: up, target: rat, mean: 500, el: 1000, rng: LOW }) !== want) return 'a hero at the reference rating 40 Levels up lands a different blow (its own Level read)';
    const t2 = {};
    const m = A.blowAmount(inst, { source: rat, target: ref, mean: 100, el: 1000, rng: LOW, trace: t2 });
    if (t2.steps !== 0 || m !== Math.round(100 * (D.pressurePm / 1000) * (roll / 1000))) return 'a monster\'s blow at the reference hero lands ' + m + ' on ' + t2.steps + ' steps';
    const h = A.healAmount(inst, ref, 1000, { rng: LOW });
    if (h !== Math.round((740 / 10000) * A.refHealth(L0) * (roll / 1000))) return 'a heal of one top lands ' + h;
    return null;
  },
  slope(M) {
    const A = M.amount, inst = instOn('steady', M), { GEAR_STEPS, POWER } = M.dangerData;
    const L0 = refL(M), g0 = 1000 * gearL(M), T = GEAR_STEPS.tierSteps;
    const steps = (from, to) => { const t = {}; A.blowAmount(inst, { source: from, target: to, mean: 1000, el: 1000, rng: LOW, trace: t }); return t.steps; };
    const again = POWER.groundGearPm - 1000, up = Math.round((T * (POWER.weightGearPm + again)) / 1000), dn = Math.round((T * (POWER.weightGearBelowPm + again)) / 1000);
    if (steps(heroAt(L0, g0 + 1000 * T), rat) !== up) return 'a tier of gear over the base is ' + steps(heroAt(L0, g0 + 1000 * T), rat) + ' steps at a monster, not ' + up;
    if (steps(heroAt(L0, g0 - 1000 * T), rat) !== -dn) return 'a tier of gear under the base is ' + steps(heroAt(L0, g0 - 1000 * T), rat) + ' steps, not ' + -dn;
    if (steps(rat, heroAt(L0, g0 + 1000 * T)) !== -up) return 'a tier of armor is ' + steps(rat, heroAt(L0, g0 + 1000 * T)) + ' steps at the hero, not ' + -up;
    /* armor answers a plain blow, ward an elemental one */
    const plate = heroAt(L0, g0, { armorGearPm: g0 + 1000 * T, wardPm: g0 });
    const t = {}, w = {};
    A.blowAmount(inst, { source: rat, target: plate, mean: 1000, el: 1000, rng: LOW, trace: t });
    A.blowAmount(inst, { source: rat, target: plate, mean: 1000, el: 1000, ward: true, rng: LOW, trace: w });
    if (t.steps !== -up || w.steps !== 0) return 'armor and ward read ' + t.steps + ' and ' + w.steps + ' steps, not ' + -up + ' and 0';
    /* the split: a heavy piece spends more of its item Level on armor, a light one on ward, a medium one evenly */
    const sp = M.amountData.defenseSplit;
    if (!(sp.heavy.armorSteps > sp.heavy.wardSteps && sp.light.wardSteps > sp.light.armorSteps && sp.medium.armorSteps === sp.medium.wardSteps)) return 'the armor and ward split is not heavy-armor, light-ward, medium-even';
    const heavy = Object.keys(M.ITEMS).find((id) => M.ITEMS[id].slot === 'body' && M.ITEMS[id].armourClass === 'plate' && M.ITEMS[id].reqLv > 10);
    const light = Object.keys(M.ITEMS).find((id) => M.ITEMS[id].slot === 'body' && M.ITEMS[id].armourClass === 'cloth' && M.ITEMS[id].reqLv > 10);
    if (!heavy || !light) return 'CONTROL: no plate or cloth body piece';
    const dh = A.defenseGearPm({ body: heavy }, M.ITEMS), dl = A.defenseGearPm({ body: light }, M.ITEMS);
    if (!(dh.armorPm > dh.wardPm) || !(dl.wardPm > dl.armorPm)) return 'a plate body splits ' + JSON.stringify(dh) + ', a cloth one ' + JSON.stringify(dl);
    /* a shield beside a one-hand weapon: heavy keeps more off (owner 2026-12-23), light and medium the same as without one */
    const shield = Object.keys(M.ITEMS).find((id) => id === 'bronze_rimmed_shield'), sword = 'practice_sword', book = 'oak_spellbook';
    if (!shield || !M.ITEMS[book]) return 'CONTROL: no shield or spellbook to wear';
    const gainOf = (id) => A.defenseGearPm({ body: id, weapon: sword, shield }, M.ITEMS).armorPm - A.defenseGearPm({ weapon: sword, shield }, M.ITEMS).armorPm;
    const more = M.dangerData.GEAR_STEPS.slotPm.body * (sp.heavy.shieldArmorSteps - sp.heavy.armorSteps);
    if (!(more > 0) || gainOf(heavy) - dh.armorPm !== more || gainOf(light) !== dl.armorPm) return 'a plate body beside a shield adds ' + gainOf(heavy) + ' to ' + dh.armorPm + ' without one, a cloth one ' + gainOf(light) + ' to ' + dl.armorPm;
    if (A.defenseGearPm({ body: heavy, weapon: sword, shield: book }, M.ITEMS).armorPm - A.defenseGearPm({ weapon: sword, shield: book }, M.ITEMS).armorPm !== dh.armorPm) return 'a plate body beside a spellbook is paid as beside a shield';
    /* in steps: the same plate 100 item Levels up keeps the same armor over ward (a share would grow) */
    const W = M.dangerData.GEAR_STEPS.slotPm.body, lv = M.ITEMS[heavy].iL; /* (its item Level, not its wear: 12-targets 8.3 wears a piece 10 under it) */
    if (dh.armorPm - dh.wardPm !== W * (sp.heavy.armorSteps - sp.heavy.wardSteps) || dh.armorPm !== W * (lv + sp.heavy.armorSteps)) return 'a plate body\'s split is not its steps on its item Level: ' + JSON.stringify(dh);
    return null;
  },
  scale(M) {
    const A = M.amount, inst = instOn('steady', M), L0 = refL(M), R = A.refRatingPm({ id: G });
    const shares = [];
    /* (60, not 30: a hero under the ground's entry Level reads POWER.underEntrySteps, case `under`; Muster's entry is 55) */
    for (const L of [60, 300, 3000]) {
      /* a hero at Level L, its kit and skill at its Level (a gap of 0 on its own heal) */
      const healer = heroAt(L, 1000 * L), th = {};
      const mean = A.healAmount(inst, healer, 1000, { rng: LOW, trace: th }), heal = mean / A.ratioAt(againOf(M, healer)) / A.refHealth(L);
      if (Math.abs(th.steps - againOf(M, healer)) > 1e-6) return 'a heal in the kit of Level ' + L + ' reads ' + th.steps + ' steps, not its second count of ' + againOf(M, healer);
      /* a monster's blow at a hero whose armor rating is the ground's reference (a gap of 0): its share of that hero's reference health */
      const g = L * 1000 >= R ? gearRating(M, R, 1000 * L) : R;
      const target = heroAt(L, g, { armorGearPm: g });
      const tr = {};
      const hit = A.blowAmount(inst, { source: rat, target, mean: 1000, el: 1000, rng: LOW, trace: tr }) / A.refHealth(L);
      if (Math.abs(tr.steps) > 0.005) return 'CONTROL: the blow at the Level ' + L + ' hero reads ' + tr.steps + ' steps';
      shares.push([L, heal, hit, 1 / A.refHealth(L)]);
    }
    for (const [L, heal, hit, pt] of shares) {
      if (Math.abs(heal - shares[0][1]) > pt + 1 / A.refHealth(60)) return 'a heal at a gap of 0 is ' + heal + ' of the reference health at Level ' + L + ', ' + shares[0][1] + ' at 60';
      /* (a monster's row number is a share of the ground's Level's health: at Level L it reads that share of L's) */
      const want = (1000 * (M.amountData.pressurePm / 1000) * ((1000 - M.amountData.rollSpreadPm) / 1000)) / A.refHealth(L0);
      if (Math.abs(hit - want) > pt) return 'a monster\'s blow at a gap of 0 is ' + hit + ' of the hero\'s reference health at Level ' + L + ', want ' + want;
    }
    return null;
  },
  /* UNDER THE ENTRY (owner 2026-12-22: no hero is weaker for its Level alone): a hero under its ground's entryLevel whose gear and skill bring what a
     company starting there brings (bands.js entryReadyPm, less POWER.underKitFree) reads no step at all; one short of it reads underKitSteps a Level
     short, on its blows and heals on every stance and on Bold alone on the blows it takes, never over underEntrySteps a Level under the entry; at
     the entry and over it nothing moves, whatever it wears */
  under(M) {
    const A = M.amount, inst = instOn('bold', M), { POWER, DANGER_GROUNDS } = M.dangerData;
    const row = DANGER_GROUNDS[G], E = row.entryLevel, CAP = POWER.underEntrySteps, RATE = POWER.underKitSteps, FREE = POWER.underKitFree;
    if (!(Number.isInteger(E) && CAP > 0 && RATE > 0 && FREE >= 0)) return 'CONTROL: no entry Level or no lever';
    const R = A.refRatingPm({ id: G }), top = M.hunts.HUNT_INDEX[G].band[1];
    const ready = 500 * (M.bands.companyKits(row, top).fresh + E), L = E - 8, half = 1000 * FREE + 1500;
    /* [who, the hero, its steps]: gear `g` and skill in thousandths, the shortfall by hand */
    const gearAt = (short, lv, sk = 1000 * lv) => 2 * (ready - short) - sk;
    const whole = [
      ['in the gear and skill of its Level', heroAt(L, 1000 * L), 0],
      ['exactly the free Levels short', heroAt(L, gearAt(1000 * FREE, L)), 0],
      ['a Level and a half past the free ones', heroAt(L, gearAt(half, L)), Math.round(1.5 * RATE)],
      ['the same in worse gear, its skill made up for it', heroAt(L, gearAt(1000 * FREE, L, 1000 * L + 6000), { skillGapPm: 6000 }), 0],
      ['in nothing at all', heroAt(L, 0), 8 * CAP],
      ['at the entry in nothing at all', heroAt(E, 0), 0], ['over the entry in nothing at all', heroAt(E + 20, 0), 0],
    ];
    if (!(1.5 * RATE < 8 * CAP)) return 'CONTROL: the middle hero sits at the ceiling';
    for (const [who, h, k] of whole) {
      const more = againOf(M, h), deals = (A.offensePm(h) - R) / 1000 + more - k, takes = (R - A.defensePm(h)) / 1000 - more, heals = (A.offensePm(h) - 1000 * h.heroLv) / 1000 + more - k, off = (a, b) => Math.abs(a - b) > 1e-6;
      for (const risk of ['careful', 'steady', 'bold']) {
        const on = instOn(risk, M), td = {}, tt = {}, th = {};
        A.blowAmount(on, { source: h, target: rat, mean: 1000, el: 1000, rng: LOW, trace: td });
        A.blowAmount(on, { source: rat, target: h, mean: 1000, el: 1000, rng: LOW, trace: tt });
        A.healAmount(on, h, 1000, { rng: LOW, trace: th });
        const taken = takes + (risk === 'bold' ? k : 0), what = 'on ' + risk + ' a Level ' + h.heroLv + ' hero (entry ' + E + ') ' + who;
        if (off(td.steps, deals)) return what + ' deals ' + td.steps + ' steps, want ' + deals;
        if (off(tt.steps, taken)) return what + ' takes ' + tt.steps + ' steps, want ' + taken + ' (grown past the safe Depths alone)';
        if (off(th.steps, heals)) return what + ' heals at ' + th.steps + ' steps, want ' + heals;
      }
    }
    return null;
  },
  exact(M) {
    const A = M.amount, s = 1 + M.dangerData.DANGER.powerStep;
    for (let n = -400; n <= 400; n++) if (A.stepsOf(A.ratioOf(n)) !== n) return 'stepsOf(ratioOf(' + n + ')) is ' + A.stepsOf(A.ratioOf(n));
    /* the NEAREST step: a hair under a whole step reads that step, not the one below */
    for (let n = -50; n <= 50; n++) if (A.stepsOf(A.ratioOf(n) / 1.0001) !== n) return 'a hair under ' + n + ' steps reads ' + A.stepsOf(A.ratioOf(n) / 1.0001);
    let p = 1;
    for (let n = 0; n <= 60; n++, p *= s) if (Math.abs(A.ratioOf(n) / p - 1) > 1e-12) return 'ratioOf(' + n + ') is ' + A.ratioOf(n) + ', not ' + p;
    /* the nearest whole step: x1.2 is 52 steps at 0.35% (1.0035^52 = 1.199) */
    if (A.stepsOf(1.2) !== Math.round(Math.log(1.2) / Math.log(s))) return 'stepsOf(1.2) is ' + A.stepsOf(1.2);
    if (A.stepsOf(1) !== 0 || A.stepsOf(0) !== 0 || A.stepsOf(-1) !== 0) return 'stepsOf of 1, 0 or a negative is not 0';
    return null;
  },
  conditional(M) {
    const A = M.amount, inst = instOn('steady', M), CAP = M.dangerData.GEAR_STEPS.conditionalStepsMax;
    const L0 = refL(M), ref = heroAt(L0, 1000 * gearL(M));
    const steps = (c) => { const t = {}; A.blowAmount(inst, { source: ref, target: rat, mean: 1000, el: 1000, rng: LOW, critMult: 1.5, trace: t, ...c }); return t.steps; };
    const s12 = A.stepsOf(1.2);
    if (!(s12 > CAP)) return 'CONTROL: x1.2 is under the cap';
    if (steps({ answerPm: 1200 }) !== CAP) return 'a weapon answer of x1.2 is ' + steps({ answerPm: 1200 }) + ' steps, not held to ' + CAP;
    if (steps({ answerPm: 1050 }) !== A.stepsOf(1.05)) return 'a small answer is not its whole steps';
    /* a critical chance is no step (the case `crit`); the weapon's answer, bane and a worn Trait's gear slice each hold their own cap */
    const crit = { ...ref, critPm: 200 };
    const t = {};
    A.blowAmount(inst, { source: crit, target: rat, mean: 1000, el: 1000, rng: LOW, critMult: 1.5, trace: t });
    if (t.steps !== 0) return 'a 20% critical chance adds ' + t.steps + ' steps to a blow that was no critical hit';
    const both = {};
    A.blowAmount(inst, { source: crit, target: rat, mean: 1000, el: 1000, rng: LOW, critMult: 1.5, answerPm: 1100, trace: both });
    if (both.steps !== CAP) return 'an answer beside a critical chance reads ' + both.steps + ' steps, not ' + CAP;
    if (steps({ banePm: 1400 }) !== CAP || steps({ banePm: 1400, answerPm: 1200 }) !== 2 * CAP) return 'a bane weapon that answers its monster reads ' + steps({ banePm: 1400, answerPm: 1200 }) + ' steps, not ' + 2 * CAP;
    const worn = {}, trait = { ...crit, ledger: [{ slice: 'gear', raises: 'offense', steps: 10, key: 't' }] };
    A.blowAmount(inst, { source: trait, target: rat, mean: 1000, el: 1000, rng: LOW, critMult: 1.5, answerPm: 1200, trace: worn });
    if (worn.steps !== CAP + 10) return 'a Trait beside a critical chance and an answer adds ' + (worn.steps - CAP) + ' steps, not its 10';
    /* a monster's resistance is a whole cost and its weakness a whole gain (owner 2026-12-23; it was held to the conditional stop) */
    if (steps({ el: 800 }) !== A.stepsOf(0.8)) return 'a resistance of 800 is ' + steps({ el: 800 }) + ' steps, not ' + A.stepsOf(0.8) + ' whole';
    if (steps({ el: 1500 }) !== A.stepsOf(1.5)) return 'a weakness of 1500 is ' + steps({ el: 1500 }) + ' steps, not ' + A.stepsOf(1.5) + ' whole';
    /* what several marks add up to is a whole gain on the target, several slows a whole cost on the source (the case `sources` holds each one) */
    if (steps({ markPm: 144 }) !== A.stepsOf(1.144) || steps({ markPm: 50 }) !== A.stepsOf(1.05)) return 'marks read ' + steps({ markPm: 144 }) + ' / ' + steps({ markPm: 50 });
    if (steps({ slowPm: 144 }) !== -A.stepsOf(1.144)) return 'slows read ' + steps({ slowPm: 144 }) + ' steps on their unit\'s blow';
    /* a steady meal's cut, whole */
    const te = {}, t0 = {};
    A.blowAmount(inst, { source: rat, target: { ...ref, armorPm: 50 }, mean: 1000, el: 1000, rng: LOW, trace: te });
    A.blowAmount(inst, { source: rat, target: ref, mean: 1000, el: 1000, rng: LOW, trace: t0 });
    const cut = Math.round((t0.cond - te.cond) * 1000) / 1000;
    if (Math.abs(A.ratioAt(-cut) - 0.95) > 0.0005) return 'a 5% steady cut leaves x' + A.ratioAt(-cut) + ' of a blow';
    return null;
  },
  round(M) {
    /* A TAVERN ROUND (owner 2026-12-22): 5% of the blow, on top of a hero whose conditional steps are already at their cap; a heal and a monster's blow unmoved */
    const A = M.amount, inst = instOn('steady', M), L0 = refL(M), ref = heroAt(L0, 1000 * gearL(M)), on = { ...ref, roundPm: 50 };
    const hit = (source, target, c) => A.blowAmount(inst, { source, target, mean: 40000, el: 1000, rng: LOW, critMult: 1.5, ...c });
    for (const c of [{}, { answerPm: 1200, el: 1500 }]) if (Math.abs(hit(on, rat, c) / hit(ref, rat, c) - 1.05) > 0.002) return 'a round is x' + hit(on, rat, c) / hit(ref, rat, c) + ' of a blow, not x1.05';
    if (hit(rat, on) !== hit(rat, ref)) return 'a round moved a monster\'s blow at the hero';
    return null;
  },
  roll(M) {
    const A = M.amount, D = M.amountData, inst = instOn('steady', M), L0 = refL(M), ref = heroAt(L0, 1000 * gearL(M));
    const asked = [];
    const rng = { chance: () => false, int: (a, b) => { asked.push([a, b]); return b; } };
    const hi = A.blowAmount(inst, { source: ref, target: rat, mean: 500, el: 1000, rng });
    const lo = A.blowAmount(inst, { source: ref, target: rat, mean: 500, el: 1000, rng: LOW });
    if (asked.length !== 1 || asked[0][0] !== 1000 - D.rollSpreadPm || asked[0][1] !== 1000 + D.rollSpreadPm) return 'a blow drew ' + JSON.stringify(asked) + ', not one roll of +-' + D.rollSpreadPm;
    if (!(hi > lo)) return 'the roll moves nothing: ' + lo + ' to ' + hi;
    const r = (1000 + D.rollSpreadPm) / (1000 - D.rollSpreadPm);
    if (Math.abs(hi / lo - r) > 0.05) return 'the roll spans x' + hi / lo + ', not x' + r;
    return null;
  },
  switch(M) {
    const D = M.amountData;
    if (typeof D.hitRoll !== 'boolean') return 'AMOUNT.hitRoll is not a switch';
    /* a monster beside a hero, its swing due: an rng that never lands a chance misses only while the switch holds */
    const swingOnce = (risk) => {
      const h = { ...heroAt(refL(M), 1000 * gearL(M)), x: 5, y: 5, hp: 500, maxHp: 500, role: 'tank', kind: 'tank', def: 1, acc: 1000, maxHit: 6, stance: 'balanced' };
      const units = [M.worldstate.makeUnit(h), mon(M, 2, 0, 5, 6, { kind: 'rat', target: 1, swingLeftMs: 0 })];
      const w = world(M, units, { phase: 'fight', leader: 1 });
      w.risk = risk; w.danger = M.dangerData.DANGER_GROUNDS[G].refStep; w.low = 1000; w.climb = 1;
      const inst = { world: w, ground: groundRow({ id: G }), grid: gridOf(M), occ: null, monsters: M.MONSTERS, tier: null, makeUnit: M.worldstate.makeUnit };
      const events = [];
      const sc = { atMs: 0, dtMs: 100, swing: 0, rng: { chance: () => false, int: (a) => a, next: () => 0.5 }, events, emit: (e) => events.push(e), track: () => {} };
      M.hunt.damage.resolveAttacks(inst, sc);
      return events.filter((e) => e.u === 2).map((e) => e.type);
    };
    const on = swingOnce('steady');
    if (D.hitRoll ? !on.includes('miss') : !on.includes('dmg')) return 'with hitRoll ' + D.hitRoll + ' the swing on the scale made ' + JSON.stringify(on);
    if (!swingOnce('').includes('miss')) return 'off the scale the to-hit roll was skipped';
    return null;
  },
  snapshot(M) {
    const HAMMER = Object.keys(M.ITEMS).find((id) => M.ITEMS[id].slot === 'weapon' && M.ITEMS[id].weaponType === 'hammer');
    if (!HAMMER) return 'CONTROL: no hammer';
    const kit = { weapon: HAMMER, body: 'iron_platebody', helmet: 'iron_helm' };
    const { eq, setBonus, profile } = M.member.loadoutOf(kit, M.ITEMS);
    const snap = M.member.heroSnapshot({ skills: {}, levelXp: 0 }, { eq, equipment: kit, items: M.ITEMS, bonus: () => 0, setBonus, profile });
    if (snap.blowBp !== M.amountData.blowTopBp.hammer) return 'a hammer\'s snapshot carries a top of ' + snap.blowBp;
    const dg = M.amount.defenseGearPm(kit, M.ITEMS);
    if (snap.armorGearPm !== dg.armorPm || snap.wardPm !== dg.wardPm || !(snap.armorGearPm > snap.wardPm)) return 'the snapshot carries armor ' + snap.armorGearPm + ' and ward ' + snap.wardPm;
    const side = M.member.memberSide({ key: 'a', seat: 0, equipment: kit, skills: {}, levelXp: 0, hp: 100, gold: 0, hero: { role: 'melee_dps', slots: [] } }, { items: M.ITEMS });
    const fr = M.member.frozenOf(side, [], 0, M.MONSTERS), peer = M.member.frozenSide({ key: 'a', seat: 0, unitId: 1, frozen: fr }).member.snapshot();
    for (const k of ['blowBp', 'armorGearPm', 'wardPm', 'critPm', 'buffDmgPm']) if (peer[k] !== snap[k]) return 'the browser\'s peer carries ' + k + ' ' + peer[k] + ', the server ' + snap[k];
    return null;
  },
};

/* THE CUTS AND THE CAPES ON THE SCALE (owner 2026-12-22): Reinforced and Heavy cost accuracy and gave nothing back, Fitted and True the reverse,
   and every cape took off the same 1.7%. Each cut now moves its own rating, and a cape takes off what its card says. */
/* THE TOWER, THE CATACOMBS AND A KEYED HALL FIGHT ON THE HUNTING GROUNDS' DAMAGE (Tyler 2026-12-24), read at the hero's own Level: no Danger step stands
   there, so a hero at its own Level's rating lands its weapon's share and takes the row's number, and a rating over its Level moves both. Until then a
   gear part, a ward and Armor Break did nothing in these rooms. A called boss's room keeps the old chain. */
cases['own-level-rooms'] = (M) => {
  const A = M.amount, roll = 1000 - M.amountData.rollSpreadPm, P = M.amountData.pressurePm;
  for (const id of ['the_burning_tower', 'unmarked_flooded_wing', 'unmarked_bone_wing', 'krells_hold_hall']) {
    const ground = M.grounds.groundOfHunt(id);
    if (!ground) return 'CONTROL: no ground ' + id;
    const inst = { world: { risk: '', units: [] }, ground, monsters: M.MONSTERS, tier: null };
    if (!A.stepsOn(inst)) return id + ' plays the old chain';
    for (const L of [20, 85]) {
      const at = (g) => heroAt(L, g);
      const hit = (u) => A.blowAmount(inst, { source: u, target: rat, mean: 500000, el: 1000, rng: LOW }), took = (u) => A.blowAmount(inst, { source: rat, target: u, mean: 1000, el: 1000, rng: LOW });
      const want = Math.round(500 * (740 / 10000) * A.refHealth(L) * (roll / 1000)), own = Math.round(P * (roll / 1000));
      if (hit(at(1000 * L)) !== want) return id + ': a Level ' + L + ' hero in its own gear lands ' + hit(at(1000 * L)) + ', want ' + want;
      if (took(at(1000 * L)) !== own) return id + ': it takes ' + took(at(1000 * L)) + ' of a blow of 1000, want ' + own;
      if (!(hit(at(1000 * L - 15000)) < want && took(at(1000 * L - 15000)) > own)) return id + ': gear 15 Levels under changes no blow at Level ' + L;
    }
    const u = { ...heroAt(20, 20000), hp: 100, maxHp: 1000 };
    if (A.supplyOn(inst, u, 'hp', 90) !== 90 || A.manaOn(inst, u, 12) !== 12) return id + ': a food or a mana cost is no longer the item\'s own number';
  }
  return A.stepsOn({ world: { risk: '', units: [] }, ground: M.grounds.groundOfHunt('millrace_sewer_called') }) ? 'a called boss\'s room left the old chain' : null;
};
/* GEAR COUNTS AGAIN IN A RUN'S ROOMS (Tyler 2026-12-24; src/data/tower.js gearPm): counted once, two tiers low moved a climb by about five floors. The
   gear part's gap is gearPm / 1000 times a keyed hall's, on a blow, a heal and the armor or ward a blow reads; a skill's part is not moved. */
/* GEAR COUNTS TWICE ON A HUNTING GROUND (owner 2026-12-25), and a Level gained in the same gear never makes a hero weaker: at twice the rating's own gear weight
   it did (rating 2 x gear - Level), so a party that hunted on in one set lost strength with every Level */
cases['ground-gear'] = (M) => {
  const A = M.amount, inst = instOn('steady', M), { POWER, GEAR_STEPS } = M.dangerData, L0 = refL(M), kit = 1000 * gearL(M), T = GEAR_STEPS.tierSteps;
  if (POWER.groundGearPm !== 2000) return 'gear counts ' + POWER.groundGearPm / 1000 + ' times on a hunting ground, not twice';
  const reads = (u) => { const d = {}, t = {}, h = {}; A.blowAmount(inst, { source: u, target: rat, mean: 1000, el: 1000, rng: LOW, trace: d }); A.blowAmount(inst, { source: rat, target: u, mean: 1000, el: 1000, rng: LOW, trace: t });
    A.healAmount(inst, u, 1000, { rng: LOW, trace: h }); return [d.steps, -t.steps, h.steps]; };
  for (const g of [kit - 1000 * T, kit, kit + 1000 * T, kit + 2000 * T]) {
    let last = null;
    for (let L = L0 - 4; L <= L0 + 60; L++) {
      const now = reads(heroAt(L, g));
      /* (its blow at a monster and the blow it takes; a heal is a share of its own Level's health, so it is read against that Level) */
      if (last && (now[0] < last[0] - 1e-9 || now[1] < last[1] - 1e-9)) return 'in gear of ' + g / 1000 + ' Level ' + L + ' reads ' + now + ' steps, Level ' + (L - 1) + ' read ' + last;
      last = now;
    }
  }
  /* a tier more is the same steps on a hit, a heal and what it takes */
  const at = reads(heroAt(L0 - 4, kit)), up = reads(heroAt(L0 - 4, kit + 1000 * T));
  return up.some((x, i) => Math.abs(x - at[i] - 2 * T) > 1e-6) ? 'a tier of gear moves ' + up.map((x, i) => x - at[i]) + ' steps, not ' + 2 * T : null;
};
cases['run-gear'] = (M) => {
  const A = M.amount, room = (id) => ({ world: { risk: '', units: [] }, ground: M.grounds.groundOfHunt(id), monsters: M.MONSTERS, tier: null });
  const gapOf = (fn) => { const trace = {}; fn(trace); return trace.gap; };
  const gaps = (inst, u) => [
    gapOf((trace) => A.blowAmount(inst, { source: u, target: rat, mean: 500, el: 1000, rng: LOW, trace })),
    gapOf((trace) => A.blowAmount(inst, { source: rat, target: u, mean: 1000, el: 1000, rng: LOW, trace })),
    gapOf((trace) => A.blowAmount(inst, { source: rat, target: u, mean: 1000, el: 1000, ward: true, rng: LOW, trace })),
    gapOf((trace) => A.healAmount(inst, u, 500, { rng: LOW, trace }))];
  const hall = room('krells_hold_hall');
  for (const id of ['the_burning_tower', 'unmarked_flooded_wing', 'unmarked_bone_wing']) {
    const times = M.runs[id].gearPm / 1000;
    if (!(times > 1)) return id + ': gear counts ' + times + ' times, no more than on a hunting ground';
    for (const [gear, ward] of [[5000, 9000], [45000, 45000], [61000, 53000]]) {
      const u = { ...heroAt(45, gear), wardPm: ward }, once = gaps(hall, u), run = gaps(room(id), u);
      if (once.some((g, i) => Math.abs(run[i] - times * g) > 1e-9)) return id + ': gear part ' + gear + ' / ' + ward + ' is ' + run + ' steps, want ' + times + ' times ' + once;
      const skilled = gaps(room(id), { ...u, skillOffPm: 8000, skillDefPm: 8000 });
      if (skilled.some((g, i) => Math.abs(g - run[i] - (i === 1 || i === 2 ? -8 : 8)) > 1e-9)) return id + ': 8 steps of skill move ' + run + ' to ' + skilled;
    }
  }
  return null;
};
cases['cuts-and-capes'] = (M) => {
  const A = M.amount, C = M.amountData.cutSteps, W = M.dangerData.GEAR_STEPS.slotPm, I = M.ITEMS;
  const both = (kit) => A.defenseGearPm(kit, I), part = (kit) => M.gearPart(kit, I) + M.strength.strengthPartPm(kit, I, I[kit.weapon || kit.body].iL);
  for (const [base, w] of [['steel_platebody', 'heavy'], ['boarhide_body', 'medium'], ['scholar_body', 'light']]) {
    const b = both({ body: base }), n = W.body * C.armor[w];
    if (!(n > 0)) return 'CONTROL: no step for ' + w;
    for (const [cut, sign] of [['reinforced', 1], ['fitted', -1]]) {
      const c = both({ body: base + '_' + cut });
      if (c.armorPm - b.armorPm !== sign * n || c.wardPm - b.wardPm !== sign * n) return base + '_' + cut + ' moves armor ' + (c.armorPm - b.armorPm) + ' and ward ' + (c.wardPm - b.wardPm) + ', want ' + sign * n;
      if (part({ body: base + '_' + cut }) !== part({ body: base })) return base + '_' + cut + ' moved the offense part';
    }
  }
  for (const base of ['steel_sword', 'steel_warhammer', 'maple_bow', 'dawn_sword']) {
    if (!I[base]) return 'CONTROL: no ' + base;
    for (const [cut, sign] of [['heavy', 1], ['true', -1]]) {
      const by = part({ weapon: base + '_' + cut }) - part({ weapon: base });
      if (!(sign * by >= 1500 && sign * by <= 8000)) return base + '_' + cut + ' moves the offense part by ' + by + ', want about 2 to 7 steps';
      if (JSON.stringify(both({ weapon: base + '_' + cut })) !== JSON.stringify(both({ weapon: base }))) return base + '_' + cut + ' moved a defense rating';
    }
  }
  /* each cape, as a hero wears it: within half a power step of its own card, and never less than a cape of a lower tier */
  const inst = instOn('steady', M), L0 = refL(M), R = 1000 * gearL(M);
  const steps = (o) => { const trace = {}; A.blowAmount(inst, { source: rat, target: heroAt(L0, R, o), mean: 1000, el: 1000, rng: LOW, trace }); return trace.steps; };
  const bare = steps({}), capes = Object.values(I).filter((it) => it.slot === 'cape');
  const best = {};
  for (const it of capes) {
    const { eq, setBonus, profile } = M.member.loadoutOf({ cape: Object.keys(I).find((k) => I[k] === it) }, I);
    const snap = M.member.heroSnapshot({ skills: {}, levelXp: 0 }, { eq, equipment: {}, items: I, bonus: () => 0, setBonus, profile });
    if (snap.wornCutPm !== it.steadyPm) return it.n + ' carries a worn cut of ' + snap.wornCutPm + ', its card ' + it.steadyPm;
    const got = (1 - A.ratioOf(steps({ armorPm: snap.armorPm, wornCutPm: snap.wornCutPm }) - bare)) * 1000;
    if (Math.abs(got - it.steadyPm) > 2.5) return it.n + ' takes off ' + got.toFixed(1) + ' permille, its card says ' + it.steadyPm;
    if (it.tier) best[it.tier] = Math.max(best[it.tier] || 0, it.steadyPm);
  }
  /* a meal's cut stacks on the cape's, whole */
  const fed = steps({ armorPm: 80, wornCutPm: 30 }), caped = steps({ armorPm: 30, wornCutPm: 30 });
  if (Math.abs(A.ratioAt(fed - caped) - 0.95) > 0.0005) return 'a 5% meal over a cape leaves x' + A.ratioAt(fed - caped) + ' of a blow';
  return null;
};

/* EVERY SOURCE ADDS UP. Each alone moves a blow by what its card says; every pair, and all of them, by the sum. */
cases.sources = (M) => {
  const A = M.amount, inst = instOn('steady', M), L0 = refL(M), ref = { ...heroAt(L0, 1000 * gearL(M)), x: 1, y: 2 };
  const mon = { side: 'mon', id: 2, kind: 'rat', alive: true, hp: 1e12, maxHp: 1e12, x: 1, y: 1, statuses: [] }, sc = { atMs: 1000, emit: () => {}, track: () => {}, rng: { int: (a) => a, chance: () => false, next: () => 0 } };
  const st = (s) => ({ s, left: 5000, src: 1 }), S = M.STATUSES;
  const land = (h, m, atHero, el) => { const u = { ...ref, hp: 1e12, maxHp: 1e12, ...h }, x = { ...mon, ...m }, at = { ...inst, world: { ...inst.world, units: [u, x] } };
    return M.damage.landHit(at, sc, atHero ? x : u, atHero ? u : x, 1e8, el || null, { id: 'basic' }, false).dmg; };
  /* [what, on the hero, on the monster, the card's percent]: `slot` the field the pair adds to (statuses go in one list) */
  const row = (what, says, h, m = {}) => ({ what, says, h, m }), ledger = (key, steps) => ({ slice: 'gear', raises: 'offense', steps, key });
  const card = (pm) => A.heldMorePct(pm), shown = M.dangerData.GEAR_STEPS.shownPct.rank[2], r3 = M.dangerData.GEAR_STEPS.traitPower * M.dangerData.GEAR_STEPS.traitSteps[2];
  const dealt = [row('Hunter\'s Mark', card(200), {}, { markPm: 200, markUntil: 1e9 }), row('Sickness', card(S.sickness.takenPm), {}, { statuses: [st('sickness')] }),
    row('Emboldened', card(S.emboldened.dealtPm), { statuses: [st('emboldened')] }), row('a 4% meal', 4, { buffDmgPm: 40 }), row('Might I', 1.5, { imbues: [{ id: 'might_1', band: 25, msLeft: 1e7 }] }),
    ...['a', 'b', 'c', 'd'].map((k) => row('Trait ' + k, shown, { ledger: [ledger(k, r3)] }))];
  const taken = [row('Chill', -A.heldLessPct(S.chill.slowPm), {}, { statuses: [st('chill')] }), row('Weakened', S.weakened.dealtPm / 10, {}, { statuses: [st('weakened')] }), row('a 5% meal', -5, { armorPm: 50 }),
    row('a resistance of 6.5%', -6.5, { resistPm: { ember: 65 } }), row('Dug In', card(S.dug_in.takenPm), { statuses: [st('dug_in')] })];
  const mix = (rows) => { const out = { h: {}, m: {} }; for (const r of rows) for (const side of ['h', 'm']) for (const [k, v] of Object.entries(r[side])) out[side][k] = Array.isArray(v) ? (out[side][k] || []).concat(v) : v; return out; };
  for (const [list, atHero] of [[dealt, false], [taken, true]]) {
    const el = atHero ? 'ember' : null, bare = land({}, {}, atHero, el);
    const by = (rows) => { const { h, m } = mix(rows); return land(h, m, atHero, el) / bare; };
    const alone = list.map((r) => by([r]));
    for (const [i, r] of list.entries()) if (Math.abs(alone[i] - (1 + r.says / 100)) > 0.007) return r.what + ' moves a blow x' + alone[i].toFixed(3) + ', its card says ' + r.says + '%';
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const got = by([list[i], list[j]]), want = alone[i] * alone[j];
      if (Math.abs(got / want - 1) > 0.012) return list[i].what + ' and ' + list[j].what + ' together move a blow x' + got.toFixed(3) + ', each alone makes x' + want.toFixed(3);
    }
    const all = by(list), want = alone.reduce((a, x) => a * x, 1);
    if (Math.abs(all / want - 1) > 0.02) return 'all ' + list.length + ' together move a blow x' + all.toFixed(3) + ', each alone makes x' + want.toFixed(3);
  }
  /* two worn pieces that resist one element */
  const two = land({ resistPm: { ember: 130 } }, {}, true, 'ember') / land({}, {}, true, 'ember');
  if (Math.abs(two - 0.87) > 0.004) return 'two pieces of 6.5% resistance leave x' + two.toFixed(3) + ' of a blow, not x0.870';
  /* what a boss's attack does to a blow at a hero, and the number its line says */
  for (const [boss, id, h, m] of [['lord_krell', 'raise_the_colors', {}, { statuses: [st('colors_raised')] }], ['captain_hask', 'hasks_price', { statuses: [st('hasks_price')] }, {}]]) {
    const by = land(h, m, true) / land({}, {}, true), line = M.FOE_ATTACKS[boss].find((x) => x.id === id).does, says = Number(/damage (?:taken |it takes )?by (\d+)%/.exec(line)?.[1]);
    if (!(Math.abs(by - (1 + says / 100)) <= 0.007)) return id + ' makes a blow x' + by.toFixed(3) + ', its line says "' + line + '"';
  }
  return null;
};

/* A CRITICAL HIT IS A ROLL OF ITS OWN (Tyler 2026-12-25): x1.5 on the blow it lands on and on no other, at the hero's chance (gear and Talents, at
   most the game's cap), told on the blow's own event, and never drawn by a hero with no chance */
cases.crit = (M) => {
  const A = M.amount, CB = M.combat.COMBAT_BALANCE, inst = instOn('steady', M), ref = heroAt(refL(M), 1000 * gearL(M));
  const roads = { dealt: 0, crit: 1000, party: { dealt: 0, taken: 0 }, on: null, types: null, roles: null, rolesBp: 0 };
  const land = (o, chance) => { let asked = null; const c = { source: { ...ref, ...o }, target: rat, mean: 1000, el: 1000, critMult: CB.critMult, rng: { int: (a) => a, chance: (p) => { asked = p; return chance; } } }; return { n: A.blowAmount(inst, c), crit: c.crit, asked }; };
  const plain = land({ critPm: 200 }, false), hit = land({ critPm: 200 }, true), none = land({ critPm: 0 }, true);
  if (none.asked !== null || none.crit) return 'a hero with no critical chance draws for one';
  if (plain.crit !== false || plain.n !== none.n) return 'a blow that is no critical hit lands ' + plain.n + ', without the chance ' + none.n;
  if (hit.crit !== true || Math.abs(hit.n / none.n - CB.critMult) > 0.02) return 'a critical hit lands ' + hit.n + ', a plain one ' + none.n + ', want x' + CB.critMult;
  for (const [what, o, want] of [['20% on gear', { critPm: 200 }, 0.2], ['20% on gear and 10% in Talents', { critPm: 200, roads }, 0.3], ['Talents alone', { critPm: 0, roads }, 0.1], ['590 permille and Talents', { critPm: 590, roads }, CB.critCap]]) {
    const got = land(o, false).asked;
    if (Math.abs((got || 0) - want) > 1e-9) return what + ' rolls a chance of ' + got + ', not ' + want;
  }
  /* and the chance its gear gives reaches the fight */
  const kit = { weapon: 'iron_sword' }, lo = M.member.loadoutOf(kit, M.ITEMS);
  const worn = M.member.heroSnapshot({ skills: {}, levelXp: 0 }, { ...lo, eq: { ...lo.eq, critB: 0.2 }, equipment: kit, items: M.ITEMS, bonus: () => 0 }).critPm;
  if (worn !== 200) return 'gear with 20% Critical Chance reaches the fight as ' + worn + ' permille';
  /* the event a client draws says so, and says the health the monster lost */
  const evs = [], mon = { side: 'mon', id: 2, kind: 'rat', alive: true, hp: 1e6, maxHp: 1e6, x: 1, y: 1, statuses: [] }, u = { ...ref, critPm: 200, x: 1, y: 2 };
  const fight = { ...inst, world: { ...inst.world, units: [u, mon] } }, sc = (yes) => ({ atMs: 1000, emit: (e) => evs.push(e), rng: { int: (a) => a, chance: () => yes } });
  /* on a hunting ground, in the Burning Tower, in the Catacombs and in Krell's Hall */
  const rooms = [fight, ...['the_burning_tower', 'unmarked_flooded_wing', 'krells_hold_hall'].map((id) => ({ ...fight, ground: M.grounds.groundOfHunt(id) }))];
  for (const at of rooms) for (const yes of [true, false]) {
    const was = mon.hp; evs.length = 0;
    if (!A.stepsOn(at)) return 'CONTROL: ' + JSON.stringify(at.ground && at.ground.id) + ' is off the pipeline';
    M.damage.landHit(at, sc(yes), u, mon, 1000, null, { id: 'basic' }, false);
    const d = evs.find((e) => e.type === 'dmg');
    if (!d || (d.crit === true) !== yes || d.amount !== was - mon.hp) return 'a ' + (yes ? 'critical' : 'plain') + ' hit tells ' + JSON.stringify(d) + ' for ' + (was - mon.hp) + ' health';
  }
  return null;
};

/* STRENGTH COUNTS (Tyler 2026-12-25; src/core/strength-part.js): each point over the usual the same worth, only its weapon's kind, and a kit in its
   weapon's own gear is what its item Levels say */
cases.strength = (M) => {
  const I = M.ITEMS, S = M.strength, L = 60, GEAR = M.gearStats;
  const snapOf = (kit, items = I) => { const { eq, setBonus, profile } = M.member.loadoutOf(kit, items); return M.member.heroSnapshot({ skills: {}, levelXp: 0 }, { eq, equipment: kit, items, bonus: () => 0, setBonus, profile }).gearPm; };
  const own = [['dawn_sword', 'dawn_shield', 'dawn_platebody'], ['duskwood_bow', null, null], ['duskwood_wand', null, null]];
  for (const [weapon, shield, body] of own) {
    const kit = { weapon, ...(shield ? { shield } : {}), ...(body ? { body } : {}) };
    if (Object.values(kit).some((id) => !I[id])) return 'CONTROL: no such piece in ' + JSON.stringify(kit);
    if (S.strengthPartPm(kit, I, L) !== 0) return JSON.stringify(kit) + ' has a Strength part of ' + S.strengthPartPm(kit, I, L) + ', want 0';
  }
  /* the worth of a point: the same for a Heavy blade, a True one, and the plate a mage wears in place of cloth */
  const point = S.strengthPointPm(L), pick = (o) => Object.keys(I).find((id) => Object.entries(o).every(([k, v]) => I[id][k] === v));
  const plate = pick({ slot: 'body', armourClass: 'plate', iL: 60 }) || Object.keys(I).find((id) => I[id].slot === 'body' && I[id].armourClass === 'plate' && I[id].iL >= 40);
  const lost = GEAR.gearStats({ slot: 'body', iL: I[plate].iL, profile: 'cloth', rarity: 'common' }).magicStrB;
  for (const [what, kit, points] of [['a Heavy sword', { weapon: 'dawn_sword_heavy' }, I.dawn_sword_heavy.strB - I.dawn_sword.strB], ['a True sword', { weapon: 'dawn_sword_true' }, I.dawn_sword_true.strB - I.dawn_sword.strB],
    ['a mage in plate', { weapon: 'duskwood_wand', body: plate }, -lost], ['a sword hero in plate', { weapon: 'dawn_sword', body: plate }, 0]]) {
    if (points === undefined || Number.isNaN(points)) return 'CONTROL: ' + what;
    const got = S.strengthPartPm(kit, I, L);
    if (got !== (points ? Math.round(points * point) : 0)) return what + ' (' + points + ' Strength) reads ' + got + ', not ' + points + ' x ' + point.toFixed(1);
  }
  if (!(I.dawn_sword_heavy.strB > I.dawn_sword.strB && lost > 0)) return 'CONTROL: no Strength to tell apart';
  /* it reaches the hero's offense, and a scale ground's view of the catalogue changes nothing */
  const heavy = snapOf({ weapon: 'dawn_sword_heavy' }) - snapOf({ weapon: 'dawn_sword' });
  if (!(heavy > 0)) return 'a Heavy sword adds ' + heavy + ' to its hero\'s offense';
  const view = GEAR.scaleItems(I, { id: G });
  if (view === I || view.dawn_sword_heavy.strB === I.dawn_sword_heavy.strB) return 'CONTROL: the ground\'s view re-derives no Strength';
  const seen = snapOf({ weapon: 'dawn_sword_heavy' }, view) - snapOf({ weapon: 'dawn_sword' }, view);
  return seen === heavy ? null : 'on a ground\'s own view of the catalogue the Heavy sword adds ' + seen + ', off it ' + heavy;
};

/* DAMAGE AND HEALING ON A WORN PIECE (owner 2026-12-23: the Catacombs' helmets; src/data/catacomb-armor.js CATACOMB_ATTRS): each reads its card */
cases.might = (M) => {
  const A = M.amount, I = M.ITEMS, inst = instOn('steady', M), off = instOn('', M), L0 = refL(M), R = 1000 * gearL(M);
  const ids = Object.keys(I).filter((id) => I[id].mightPm > 0);
  if (ids.length < 12) return 'CONTROL: ' + ids.length + ' pieces carry mightPm, not the Catacombs\' twelve helmets';
  const snapOf = (kit) => { const { eq, setBonus, profile } = M.member.loadoutOf(kit, I); return M.member.heroSnapshot({ skills: {}, levelXp: 0 }, { eq, equipment: kit, items: I, bonus: () => 0, setBonus, profile }); };
  const hit = (at, o) => { const t = {}; A.blowAmount(at, { source: heroAt(L0, R, o), target: rat, mean: 1000, el: 1000, critMult: 1.5, rng: LOW, trace: t }); return t.steps; };
  const heal = (o) => { const t = {}; A.healAmount(inst, heroAt(L0, R, o), 1000, { rng: LOW, trace: t }); return t.steps; };
  const taken = (o) => { const t = {}; A.blowAmount(inst, { source: rat, target: heroAt(L0, R, o), mean: 1000, el: 1000, rng: LOW, trace: t }); return t.steps; };
  const chain = (o, ch) => A.chainSteps(off, heroAt(L0, R, o), ch, { el: 1000, critMult: 1.5 }, ch === 'heal' ? null : rat);
  const card = (steps) => (A.ratioOf(steps) - 1) * 1000;
  for (const id of ids) {
    const snap = snapOf({ helmet: id }), want = I[id].mightPm, worn = { mightPm: snap.mightPm };
    if (snap.mightPm !== want) return id + ' is worn as ' + snap.mightPm + ', its card ' + want;
    const full = { critPm: 600, buffDmgPm: 60 };   // a crit build on a damage meal: both of those caps are full, and the helmet still lands whole
    for (const [what, got] of [['blow', hit(inst, worn) - hit(inst, {})], ['blow over a crit build', hit(inst, { ...full, ...worn }) - hit(inst, full)], ['heal', heal(worn) - heal({})],
      ['blow off the scale', chain(worn, 'offense') - chain({}, 'offense')], ['heal off the scale', chain(worn, 'heal') - chain({}, 'heal')]]) {
      if (Math.abs(card(got) - want) > 2.5) return id + ' moves a ' + what + ' by ' + card(got).toFixed(1) + ' permille, its card says ' + want;
    }
    if (taken(worn) !== taken({}) || chain(worn, 'defense') !== chain({}, 'defense')) return id + ' moved a blow at its wearer';
  }
  if (snapOf({ helmet: 'iron_helm' }).mightPm !== undefined) return 'a plain helm carries a damage bonus';
  const side = M.member.memberSide({ key: 'a', seat: 0, equipment: { helmet: ids[0] }, skills: {}, levelXp: 0, hp: 100, gold: 0, hero: { role: 'melee_dps', slots: [] } }, { items: I });
  const peer = M.member.frozenSide({ key: 'a', seat: 0, unitId: 1, frozen: M.member.frozenOf(side, [], 0, M.MONSTERS) }).member.snapshot();
  return peer.mightPm === I[ids[0]].mightPm ? null : 'the browser\'s peer carries ' + peer.mightPm;
};

/* THE STARTING GROUNDS' BONUS (owner 2026-12-25; data/amount.js firstBonus): a filled helmet, legs or boots slot and the first Road Talents add to every
   blow there. NOBODY HITS SOFTER FOR LACKING THEM, there or anywhere: a bare hero's blow is the blow of a hero that carries no such field at all */
cases.first = (M) => {
  const A = M.amount, I = M.ITEMS, inst = instOn('steady', M), L0 = refL(M), R = 1000 * gearL(M), { slots: W, grounds } = M.amountData.firstBonus, all = Object.values(W).reduce((a, n) => a + n, 0);
  const set = { helmet: 'leather_helmet', pants: 'leather_pants', boots: 'leather_boots' };
  const snapOf = (kit) => { const { eq, setBonus, profile } = M.member.loadoutOf(kit, I); return M.member.heroSnapshot({ skills: {}, levelXp: 0 }, { eq, equipment: kit, items: I, bonus: () => 0, setBonus, profile }); };
  if (all < 350 || all > 600) return 'the three slots are worth ' + all / 100 + '%, not about a twentieth';
  if (snapOf(set).emptyBp !== undefined || snapOf({}).emptyBp !== all) return 'a dressed hero lacks ' + snapOf(set).emptyBp + ', a bare one ' + snapOf({}).emptyBp;
  for (const slot of Object.keys(W)) if (snapOf({ ...set, [slot]: undefined }).emptyBp !== W[slot]) return 'an empty ' + slot + ' slot leaves ' + snapOf({ ...set, [slot]: undefined }).emptyBp;
  const three = { roads: { first: 450 } }, at = (id, o) => A.firstBonus({ id }, o);
  for (const id of Object.keys(M.dangerData.DANGER_GROUNDS)) {
    const on = grounds.includes(id), got = [at(id, { emptyBp: all }), at(id, {}), at(id, { emptyBp: all, ...three }), at(id, three)];
    const want = on ? [1, 1 + all / 1e4, 1.045, 1 + (all + 450) / 1e4] : [1, 1, 1, 1];
    if (got.some((x, i) => Math.abs(x - want[i]) > 1e-9)) return id + ' multiplies a bare, a dressed, a learned and a ready hero by ' + got;
  }
  const start = { ...inst, ground: { ...inst.ground, id: grounds[0] } }, hit = (on, o) => A.blowAmount(on, { source: heroAt(L0, R, o), target: rat, mean: 1e7, el: 1000, critMult: 1.5, rng: LOW });
  if (hit(inst, { emptyBp: all }) !== hit(inst, {})) return 'an empty slot moves a blow past the starting grounds';
  if (Math.abs(hit(start, {}) / hit(start, { emptyBp: all }) - (1 + all / 1e4)) > 1e-3) return 'the first set makes a blow ' + hit(start, {}) / hit(start, { emptyBp: all }) + ' of a bare one';
  const side = M.member.memberSide({ key: 'a', seat: 0, equipment: {}, skills: {}, levelXp: 0, hp: 100, gold: 0, hero: { role: 'melee_dps', slots: [] } }, { items: I });
  const peer = M.member.frozenSide({ key: 'a', seat: 0, unitId: 1, frozen: M.member.frozenOf(side, [], 0, M.MONSTERS) }).member.snapshot();
  return peer.emptyBp === all ? null : 'the browser\'s peer carries ' + peer.emptyBp;
};

/* THE FIRST REAL WEAPON (2026-12-29; data/amount.js firstArm): a Level 10 weapon of every kind adds its bonus to blows and heals on the first three grounds,
   less for each of the last three Levels before the ground's own end, and nothing anywhere else. A practice weapon's blow is the blow of a hero with no such field. */
cases.arm = (M) => {
  const A = M.amount, I = M.ITEMS, G = M.dangerData.DANGER_GROUNDS;
  const snapOf = (weapon) => { const kit = { weapon }, { eq, setBonus, profile } = M.member.loadoutOf(kit, I); return M.member.heroSnapshot({ skills: {}, levelXp: 0 }, { eq, equipment: kit, items: I, bonus: () => 0, setBonus, profile }); };
  const old = Object.keys(I).filter((id) => I[id].slot === 'weapon' && /^practice_/.test(id)), real = Object.keys(I).filter((id) => I[id].slot === 'weapon' && I[id].reqLv === 10 && /^(iron|oak|long)/.test(id));
  if (old.length < 9 || real.length < 9) return 'CONTROL: ' + old.length + ' practice weapons and ' + real.length + ' of Level 10';
  for (const id of old) if (snapOf(id).realArm !== undefined) return id + ' counts as a real weapon';
  for (const id of real) if (snapOf(id).realArm !== 1) return id + ' does not count as a real weapon';
  const END = { millrace_sewer: 12, meadowbrook_thicket: 17, wickstead: 19 };
  for (const id of Object.keys(G)) for (const [back, want] of [[9, 1.16], [4, 1.16], [3, 1.12], [1, 1.04], [0, 1], [-150, 1]]) {
    const lv = (END[id] || 14) - back, got = A.armBonus({ id }, { heroLv: lv, realArm: 1 }), on = id in END;
    if (Math.abs(got - (on ? want : 1)) > 1e-9) return id + ' multiplies a real weapon at Level ' + lv + ' by ' + got;
    if (A.armBonus({ id }, { heroLv: lv }) !== 1) return id + ' moves a practice weapon';
  }
  const inst = instOn('steady', M), L0 = refL(M), R = 1000 * gearL(M), start = { ...inst, ground: { ...inst.ground, id: 'wickstead' } }, at = (on, o) => A.blowAmount(on, { source: heroAt(15, R, o), target: rat, mean: 1e7, el: 1000, critMult: 1.5, rng: LOW });
  if (Math.abs(at(start, { realArm: 1 }) / at(start, {}) - 1.16) > 1e-3) return 'a real weapon makes a blow ' + at(start, { realArm: 1 }) / at(start, {}) + ' of a practice one';
  if (at(inst, { realArm: 1 }) !== at(inst, {})) return 'a real weapon moves a blow at Level ' + L0;
  const heal = (o) => A.healAmount(start, heroAt(15, R, o), 1e6, { rng: LOW });
  if (Math.abs(heal({ realArm: 1 }) / heal({}) - 1.16) > 1e-3) return 'a real staff makes a heal ' + heal({ realArm: 1 }) / heal({});
  const side = M.member.memberSide({ key: 'a', seat: 0, equipment: { weapon: real[0] }, skills: {}, levelXp: 0, hp: 100, gold: 0, hero: { role: 'melee_dps', slots: [] } }, { items: I });
  const peer = M.member.frozenSide({ key: 'a', seat: 0, unitId: 1, frozen: M.member.frozenOf(side, [], 0, M.MONSTERS) }).member.snapshot();
  return peer.realArm === 1 ? null : 'the browser\'s peer carries ' + peer.realArm;
};

const A = 'src/core/hunt/amount.js';
cases.refco = (M) => {
  const A = M.amount, D = M.amountData, R = M.refCo.refCompany;
  const share = (L) => R(L, 'steps').dpsHead / A.refHealth(L);
  for (const L of [30, 60, 175, 300, 3000]) {
    const c = R(L, 'steps');
    if (Math.abs(share(L) - share(60)) > 1e-12) return 'the pipeline reference deals ' + share(L) + ' of a reference health a second at Level ' + L + ', ' + share(60) + ' at 60';
    if (c.hp !== A.refHealth(L) || c.takePm !== D.pressurePm || c.hit !== (D.hitRoll ? 0.7 : 1)) return 'the pipeline reference at Level ' + L + ' reads ' + JSON.stringify(c);
  }
  if (Math.abs(R(D.fitLevel, 'steps').dpsHead - R(D.fitLevel).dpsHead) > 1e-9) return 'at the fit Level the pipeline and the table disagree';
  if (R(175).dpsHead === R(175, 'steps').dpsHead) return 'CONTROL: the old chain\'s table holds the pipeline\'s share at 175';
  /* the derivation reads the door by the ground: a ground row on the scale the pipeline's, a Tower room (no refStep) the old chain's */
  const role = 'brute';
  const g = { refLevel: 175, refStep: 540 };
  const onScale = M.mformula.roleStats(role, g).hp, room = M.mformula.roleStats(role, { refLevel: 175 }).hp;
  if (!(onScale > room * 2)) return 'a scale ground\'s brute at 175 has ' + onScale + ' health, a Tower room\'s ' + room + ': the scale is not read off the pipeline';
  return null;
};
/* IMBUEMENTS ON THE SCALE (src/core/imbue.js; owner 2026-12-24): one blow through the pipeline. A Level 200 hero in Undead Slayer III, Fire
   Ward II and Life Leech III lands 5% more on an Undead and nothing more on a Goblin, takes 12% less of a Fire blow and no less of a plain one,
   and a damage meal beside them still counts; the blow is the card's percent, not a whole step near it. */
cases.imbue = (M) => {
  const A = M.amount, inst = instOn('steady', M), L = 200;
  const knight = { side: 'mon', id: 3, kind: 'muster_knight', alive: true }, goblin = { side: 'mon', id: 4, kind: 'goblin_coaler', alive: true };
  if (M.MONSTERS.muster_knight.cls !== 'undead' || M.MONSTERS.goblin_coaler.cls === 'undead') return 'CONTROL: Muster\'s knight is no Undead or the coaler is one';
  const worn = (...ids) => ids.map((id) => ({ id, band: 100, kind: { undead: 'edge', might_: 'edge', fire_w: 'ward', iron_w: 'ward' }[id.slice(0, 6)] || 'leech' }));
  const steps = (src, tgt, element) => { const t = {}; A.blowAmount(inst, { source: src, target: tgt, mean: 1000, el: 1000, ward: !!element, element, rng: LOW, trace: t }); return t.cond; };
  const bare = heroAt(L, 1000 * L), set = heroAt(L, 1000 * L, { imbues: worn('undead_slayer_3', 'fire_ward_2', 'life_leech_3') });
  const fed = heroAt(L, 1000 * L, { buffDmgPm: 50 }), both = heroAt(L, 1000 * L, { buffDmgPm: 50, imbues: worn('undead_slayer_3', 'fire_ward_2', 'life_leech_3') });
  /* the percent `a` moves a blow over `b`, off the ledger's steps */
  const pct = (a, b) => Math.round((A.ratioAt(a) / A.ratioAt(b) - 1) * 100000) / 1000;
  if (pct(steps(set, knight), steps(bare, knight)) !== 5) return 'Undead Slayer III on an Undead moves the blow ' + pct(steps(set, knight), steps(bare, knight)) + '%, want 5';
  if (steps(set, goblin) !== steps(bare, goblin)) return 'Undead Slayer III moves a blow on a Goblin';
  const cut = Math.round((1 - A.ratioAt(steps(knight, set, 'ember')) / A.ratioAt(steps(knight, bare, 'ember'))) * 100000) / 1000;
  if (cut !== 12 || steps(knight, set) !== steps(knight, bare)) return 'Fire Ward II takes ' + cut + '% off a Fire blow at its hero, want 12, and nothing off a plain one';
  const meal = steps(fed, goblin) - steps(bare, goblin);
  if (!(meal > 0)) return 'CONTROL: a damage meal alone moves nothing';
  if (Math.abs(steps(both, goblin) - steps(set, goblin) - meal) > 1e-9 || Math.abs(steps(both, knight) - steps(set, knight) - meal) > 1e-9) return 'a damage meal beside three imbuements adds ' + (steps(both, goblin) - steps(set, goblin)) + ' steps, want its own ' + meal;
  const iron = heroAt(L, 1000 * L, { imbues: worn('iron_ward_3') });
  if (!(steps(knight, iron) < steps(knight, bare)) || steps(knight, iron, 'ember') !== steps(knight, bare, 'ember')) return 'Iron Ward III does not cut a plain blow alone';
  return null;
};
/* THRIFT AND FULL BELLY IN THE FIGHT, and the Hunt Report's count of each (src/core/hunt/imbue-tally.js): a Thrift II hero's 100 basic shots
   take 90 arrows from the bag and its report counts 10; a practice hunt counts none; a Full Belly III hero's food restores 15% more; a priced
   Slayer blow is counted at its added part, and a reaction's blow never leeches. */
cases.helmet = (M) => {
  const inst = instOn('steady', M);
  const h = M.worldstate.makeUnit({ id: 1, side: 'hero', kind: 'hero', alive: true, hp: 100, maxHp: 4000, x: 4, y: 3 });
  const m = mon(M, 2, 0, 5, 3, { kind: 'muster_knight', hp: 1000000, maxHp: 1000000 });
  Object.assign(h, { heroLv: 200, imbues: [{ id: 'thrift_2', band: 50, kind: 'leech', untilMs: null }], cds: {} });
  const hs = { bag: { iron_arrows: { left: 500 } }, tally: { supplies: {}, bought: {} }, basics: {} };
  inst.world.units = [h, m]; inst.heroes = { 1: { hs, ammo: 'iron_arrows' } };
  const sc = { atMs: 0, dtMs: 100, swing: 0, rng: LOW, emit: () => {}, track: () => {} };
  for (let i = 0; i < 100; i++) if (!M.abilities.payBasic(inst, h, { ammo: 'iron_arrows' }, sc)) return 'CONTROL: shot ' + i + ' was not paid';
  if (hs.bag.iron_arrows.left !== 410 || (hs.tally.imb || {}).thrift_2 !== 10000) return 'Thrift II over 100 shots left ' + hs.bag.iron_arrows.left + ' of 500 arrows and counted ' + JSON.stringify(hs.tally.imb) + ', want 410 and 10 kept';
  hs.free = true;
  for (let i = 0; i < 100; i++) M.abilities.payBasic(inst, h, { ammo: 'iron_arrows' }, sc);
  if (hs.tally.imb.thrift_2 !== 10000) return 'a practice hunt counts kept shots';
  hs.free = false; hs.tally.imb = {};
  const plain = M.amount.supplyOn(inst, { ...h, imbues: undefined }, 'hp', 100000), more = M.amount.supplyOn(inst, { ...h, imbues: [{ id: 'full_belly_3', band: 100, kind: 'leech' }] }, 'hp', 100000);
  if (Math.abs(more / plain - 1.15) > 0.001) return 'Full Belly III restores ' + more + ' where a plain meal restores ' + plain;
  h.imbues = [{ id: 'undead_slayer_3', band: 100, kind: 'edge', untilMs: null }, { id: 'life_leech_3', band: 100, kind: 'leech', untilMs: null }]; h.leechMilli = 0;
  const r = M.damage.landHit(inst, sc, h, m, 100000, null, { id: 'basic' }, false);
  const added = Math.floor((r.dmg * 50 * 1000) / 1050), back = Math.floor((r.dmg * 60) / 1000);
  if (!(r.dmg > 100) || hs.tally.imb.undead_slayer_3 !== added || hs.tally.imb.life_leech_3 !== back * 1000) return 'a blow of ' + r.dmg + ' counted ' + JSON.stringify(hs.tally.imb) + ', want ' + added + ' thousandths added and ' + back + ' healed';
  const was = h.hp; inst.reacting = true;
  M.damage.landHit(inst, sc, h, m, 100000, null, { id: 'basic' }, false);
  return h.hp === was ? null : 'a blow a Trait set off leeched';
};
/* THE LEECH IN THE FIGHT (21 D-18, lane/imbue-engine; src/core/hunt/imbue-leech.js through damage.js landHit, the one door every blow takes):
   a Level 60 Life Leech II hero's (45 permille) five 30 HP swings at a monster heal 1 or 2 each and carry the rest, each a `heal` from the hero to itself naming the imbuement, after its `dmg`; a status tick (a `dot` piece) heals nothing and moves no carry; a Mana Leech's mana rides
   the blow's `dmg` as `back` and fills no HP; the same hero with nothing worn (imbuements dark) writes no heal and keeps a carry of 0. */
cases.leech = (M) => {
  const h = M.worldstate.makeUnit({ id: 1, side: 'hero', kind: 'hero', alive: true, hp: 100, maxHp: 400, mana: 0, maxMana: 0, x: 4, y: 3 });
  /* (the settle writes these at every boundary, never persisted: combat-sim.js syncUnit) */
  Object.assign(h, { heroLv: 60, imbues: [{ id: 'life_leech_2', band: 50, kind: 'leech', untilMs: null }] });
  const m = mon(M, 2, 0, 5, 3, { hp: 1000000, maxHp: 1000000 });
  const w = world(M, [h, m], { phase: 'fight', leader: 1 });
  const inst = { world: w, ground: groundRow(), grid: gridOf(M), occ: null, monsters: M.MONSTERS, tier: null };
  const events = [];
  const sc = { atMs: 0, dtMs: 100, swing: 0, rng: LOW, emit: (e) => events.push(e), track: () => {} };
  if (h.leechMilli !== 0) return 'CONTROL: a new hero unit carries ' + h.leechMilli + ' (the persisted field is not blank 0)';
  const heals = [];
  for (let i = 0; i < 5; i++) {
    const before = events.length;
    const r = M.damage.landHit(inst, sc, h, m, 30, null, { id: 'basic', exact: true }, false);
    if (r.dmg !== 30) return 'CONTROL: an exact 30 landed ' + r.dmg;
    const mine = events.slice(before);
    const heal = mine.find((e) => e.type === 'heal');
    if (heal && (heal.u !== 1 || heal.t !== 1 || heal.ability !== 'life_leech_2' || mine.indexOf(heal) < mine.findIndex((e) => e.type === 'dmg'))) return 'the leech\'s heal is ' + JSON.stringify(heal) + ', want the hero to itself naming life_leech_2, after its dmg';
    heals.push((heal ? heal.amount : 0) + '/' + h.leechMilli);
  }
  if (heals.join() !== '1/350,1/700,2/50,1/400,1/750' || h.hp !== 106) return 'five 30 HP swings healed ' + heals.join() + ' (HP ' + h.hp + '), want 1/350,1/700,2/50,1/400,1/750 and 106';
  h.leechMilli = 500;
  const n0 = events.length;
  M.damage.landHit(inst, sc, h, m, 3000, null, { id: 'bleed', dot: true, exact: true });
  if (events.slice(n0).some((e) => e.type === 'heal') || h.leechMilli !== 500 || h.hp !== 106) return 'a status tick leeched (carry ' + h.leechMilli + ', HP ' + h.hp + ')';
  /* a Mana Leech */
  h.imbues = [{ id: 'mana_leech', band: 55, kind: 'leech', untilMs: null }]; h.maxMana = 100; h.mana = 0; h.leechMilli = 0;
  const n1 = events.length;
  M.damage.landHit(inst, sc, h, m, 1000, null, { id: 'basic', exact: true }, false);
  const dmg = events.slice(n1).find((e) => e.type === 'dmg');
  if (!dmg || dmg.back !== 20 || h.mana !== 20 || h.hp !== 106 || events.slice(n1).some((e) => e.type === 'heal')) return 'a Mana Leech on a 1,000 HP blow wrote ' + JSON.stringify(dmg) + ' (mana ' + h.mana + ', HP ' + h.hp + '), want back 20, 20 mana and no heal';
  /* dark: nothing worn */
  delete h.imbues; h.leechMilli = 0;
  const n2 = events.length;
  M.damage.landHit(inst, sc, h, m, 30, null, { id: 'basic', exact: true }, false);
  if (events.slice(n2).some((e) => e.type === 'heal' || e.back !== undefined) || h.leechMilli !== 0) return 'a hero with nothing worn leeched';
  return null;
};
/* BOTH PATHS (CLAUDE.md section 4; lane/tp-im-steps): Temper on steps and three imbuements on Muster Barrows' four, through the real settle
   (play-ground.mjs: the server's one settle), in 10-minute windows (a closed hunt) and 100-second ones (a viewed hunt): each changes the
   hunt, and the two cuts play one hunt. Read from the settle of the tree M was loaded from: the repository's own, or a mutant's (PATH_TREES). */
const PATH_TREES = Object.freeze(['src/render', 'supabase/functions/hr-accrue', 'tests/hunt-core/fixtures']);
async function pathsOf(M, opts) {
  const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href + V);
  const P = await loadPlay(M.root);
  const four = ['tank', 'melee_dps', 'mage', 'healer'];
  const go = (o, windowMs) => {
    const r = P.run(G, 70, four, { spanMs: 600000, windowMs, secret: '-4611686018427387904', options: () => ({ risk: 'steady', danger: 570 }),
      equipment: (role, i, L) => P.kitFor(L, role), ...o });
    /* key order is the order a window first met each buy, so the signature sorts every key (the counts are the hunt) */
    const sorted = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
    return JSON.stringify(sorted({ t: r.totals, x: r.heroXp }));
  };
  const plain = go({}, 600000), closed = go(opts, 600000), viewed = go(opts, 100000);
  return { plain, closed, viewed };
}
const ALL5 = Object.freeze(Object.fromEntries(['weapon', 'shield', 'helmet', 'body', 'pants', 'boots', 'gloves', 'cape', 'amulet', 'ring1', 'ring2', 'ammo', 'belt'].map((s) => [s, 5])));
const pathCases = {
  'temper-paths': async (M) => {
    const p = await pathsOf(M, { temperSteps: ALL5 });
    if (p.plain === p.closed) return 'Temper 5 on every slot played the hunt of no Temper: the seated ranks never reached the gear part';
    return p.closed === p.viewed ? null : 'Temper settled in 10-minute and 100-second windows played two hunts';
  },
  'imbue-paths': async (M) => {
    const set = [{ id: 'undead_slayer_2', band: 50, msLeft: 3600000 }, { id: 'iron_ward_2', band: 50, msLeft: 3600000 }, { id: 'thrift_2', band: 50, msLeft: 3600000 }];
    const p = await pathsOf(M, { wornImbues: () => set });
    if (p.plain === p.closed) return 'three imbuements on Muster\'s Undead played the hunt of no imbuement: the worn set never reached the fight';
    return p.closed === p.viewed ? null : 'imbuements settled in 10-minute and 100-second windows played two hunts';
  },
  'might-paths': async (M) => {
    const HELM = { tank: 'cranemans_helm', melee_dps: 'cranemans_helm', mage: 'bakers_cap', healer: 'bakers_cap' };
    /* the plain twin counts the Catacombs' own item Levels too (core/gear-level.js ownLevels 10, a Rare's), so only the worn bonus parts them */
    const TWIN = { cranemans_helm: 'mithril_helm', bakers_cap: 'warlock_helmet' };
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href + V);
    const { kitFor } = await loadPlay(M.root);
    const on = (pick) => ({ equipment: (role, i, L) => ({ ...kitFor(L, role), helmet: pick(HELM[role]) }) });
    const twin = await pathsOf(M, { ...on((id) => TWIN[id]), wornRarity: { helmet: 'rare' } }), p = await pathsOf(M, on((id) => id));
    if (twin.closed === p.closed) return 'four Catacombs helmets played the hunt of their plain twins: the bonus never reached the settle';
    return p.closed === p.viewed ? null : 'the helmets settled in 10-minute and 100-second windows played two hunts';
  },
};
const mutants = [
  { name: 'a move never reads the bane', case: 'a-move-reads-the-bane', edits: [['src/core/hunt/damage.js', '(ability && ability.banePm) || moveBanePm(inst, source, target)', 'ability && ability.banePm']] },
  { name: 'a move reads the bane on every monster', case: 'a-move-reads-the-bane', edits: [['src/core/hunt/damage.js', 'baneMultFor(classOfMonster(rowOf(inst, target.kind)), source.bane)', "baneMultFor('vermin', source.bane)"]] },
  { name: 'a swing reads the worn bane over its own tag', case: 'a-move-reads-the-bane', edits: [['src/core/hunt/damage.js', '(ability && ability.banePm) || moveBanePm(inst, source, target)', 'moveBanePm(inst, source, target) || (ability && ability.banePm)']] },
  { name: 'no step under the entry', case: 'under', edits: [[A, 'return Math.min(under * POWER.underEntrySteps, Math.max(0, Math.round((short * POWER.underKitSteps) / 1000)));', 'return 0;']] },
  { name: 'the Level alone weakens a hero under the entry (the rule the owner retired)', case: 'under', edits: [[A, 'return Math.min(under * POWER.underEntrySteps, Math.max(0, Math.round((short * POWER.underKitSteps) / 1000)));', 'return under * POWER.underEntrySteps;']] },
  { name: 'a hero far short reads past the old rule', case: 'under', edits: [[A, 'Math.min(under * POWER.underEntrySteps, Math.max(0, Math.round((short * POWER.underKitSteps) / 1000)))', 'Math.max(0, Math.round((short * POWER.underKitSteps) / 1000))']] },
  { name: 'a hero at the entry in poor gear reads the shortfall', case: 'under', edits: [[A, 'ready = under > 0 ? entryReadyPm', 'ready = true ? entryReadyPm'], [A, 'Math.min(under * POWER.underEntrySteps, ', 'Math.min(1e6, ']] },
  { name: 'skill does not make up for gear under the entry', case: 'under', edits: [[A, '(int(u.gearPm) + skillPmOf(u)) / 2', 'int(u.gearPm)']] },
  { name: 'the first Levels short are not free', case: 'under', edits: [[A, ' - 1000 * POWER.underKitFree', '']] },
  { name: 'the entry steps on the blow taken only', case: 'under', edits: [[A, '/ 1000 - underEntrySteps(inst, source);', '/ 1000;']] },
  { name: 'the entry steps on the blow dealt only', case: 'under', edits: [[A, '/ 1000 + underEntryTaken(inst, target);', '/ 1000;']] },
  { name: 'a blow at a hero under the entry is grown on every stance', case: 'under', edits: [[A, "(stanceOf(inst) === 'bold' ? underEntrySteps(inst, u) : 0)", 'underEntrySteps(inst, u)']] },
  { name: 'the entry steps on Bold alone', case: 'under', edits: [[A, 'const g = inst ? groundRow(inst.ground) : null;', "const g = inst && inst.world.risk === 'bold' ? groundRow(inst.ground) : null;"]] },
  { name: 'a heal reads no step under the entry', case: 'under', edits: [[A, ' / 1000 - underEntrySteps(inst, u);', ' / 1000;']] },
  { name: 'an imbuement never reaches the fight', case: 'imbue', edits: [[A, 'const rows = u.imbues ? imbueRows(', 'const rows = false ? imbueRows(']] },
  { name: 'an imbuement reads no monster family', case: 'imbue', edits: [[A, '{ family: other ? familyOf(inst, other) : null,', '{ family: null,']] },
  { name: 'an imbuement reads no element', case: 'imbue', edits: [[A, 'element: c.element || null }, u.heroLv)', 'element: null }, u.heroLv)']] },
  { name: 'Thrift keeps no shot', case: 'helmet', edits: [['src/core/hunt/abilities.js', 'if (hero.imbues && thriftUse(inst, hero, h.hs)) return l;', '']] },
  { name: 'a practice counts kept shots', case: 'helmet', edits: [['src/core/hunt/abilities.js', 'hs && hs.free !== true ? thriftPm', 'hs ? thriftPm']] },
  { name: 'Full Belly restores nothing more', case: 'helmet', edits: [[A, '1 + bellyPm(u.imbues, u.heroLv) / 1000', '1']] },
  { name: 'the report counts the whole blow', case: 'helmet', edits: [['src/core/hunt/imbue-tally.js', '(took * r.pm * 1000) / (1000 + r.pm));\n    }\n  }\n  if (target', 'took * 1000);\n    }\n  }\n  if (target']] },
  { name: 'a blow a Trait set off leeches', case: 'helmet', edits: [['src/core/hunt/damage.js', 'plain && !inst.reacting && r.dmg > 0 ?', 'plain && r.dmg > 0 ?']] },
  { name: 'the leech never reaches the blow', case: 'leech', edits: [['src/core/hunt/damage.js', '&& r.dmg > 0 ? leechOn(source, target, r.dmg) : null;', '&& r.dmg > 0 ? null : null;']] },
  { name: 'a status tick leeches', case: 'leech', edits: [['src/core/hunt/damage.js', 'source.imbues && plain && !inst.reacting && r.dmg > 0 ?', 'source.imbues && r.dmg > 0 ?']] },
  { name: 'the leech heals with no event', case: 'leech', edits: [['src/core/hunt/damage.js', "  if (lee && lee.hp) sc.emit(makeEvent('heal', sc.atMs, { u, t: u, amount: lee.hp, ability: lee.id }));\n", '']] },
  { name: 'a Mana Leech\'s mana rides no event', case: 'leech', edits: [['src/core/hunt/damage.js', '...(lee && lee.mana ? { back: lee.mana } : {}), ', '']] },
  { name: 'the carry is never kept on the unit', case: 'leech', edits: [['src/core/hunt/imbue-leech.js', '  u.leechMilli = pay.carry;\n', '']] },
  { name: 'the scale reads the old chain\'s table', case: 'refco', edits: [['src/core/hunt/monster-formula.js', "refCompany(g.refLevel, Number.isInteger(g.refStep) ? 'steps' : null)", 'refCompany(g.refLevel, null)']] },
  { name: 'the pipeline reference grows like the table', case: 'refco', edits: [['src/core/reference-company.js', '    const dpsHead = share * refHealth(L);', '    const dpsHead = tableDps(L);']] },
  { name: 'the pipeline reference takes the armor chain\'s share', case: 'refco', edits: [['src/core/reference-company.js', '      takePm: AMOUNT.pressurePm,', '      takePm: R.takePm + 1,']] },
  { name: 'the Tower and the Catacombs back on the old chain', case: 'own-level-rooms', edits: [[A, 'ground.tower === true || typeof ground.hall', 'typeof ground.hall']] },
  { name: 'a keyed hall back on the old chain', case: 'own-level-rooms', edits: [[A, "ground.tower === true || typeof ground.hall === 'string'", 'ground.tower === true']] },
  { name: 'gear counts once on a ground again', case: 'ground-gear', edits: [['src/data/danger.js', 'groundGearPm: 2000,', 'groundGearPm: 1000,']] },
  { name: 'the second count is against the hero\'s own Level', case: 'ground-gear', edits: [[A, 'gearTwice(gearPm, row.gearLevel) *', 'gearTwice(gearPm, L / 1000) *']] },
  { name: 'gear counts once in a run again', case: 'run-gear', edits: [['src/data/tower.js', '  gearPm: 2000,', '  gearPm: 1000,']] },
  { name: 'a run counts gear once on a blow', case: 'run-gear', edits: [[A, '      gap += gearAgainSteps(inst.ground, source, source.gearPm);\n', '']] },
  { name: 'a run counts gear once on a heal', case: 'run-gear', edits: [[A, 'gearAgainSteps(inst.ground, u, u.gearPm) + ', '']] },
  { name: 'a run counts armor once', case: 'run-gear', edits: [[A, '    gap -= gearAgainSteps(inst.ground, target, c.ward ? target.wardPm : target.armorGearPm);\n', '']] },
  { name: 'a run reads armor for ward', case: 'run-gear', edits: [[A, 'c.ward ? target.wardPm : target.armorGearPm)', 'target.armorGearPm)']] },
  { name: 'the gap never reaches the blow', case: 'slope', edits: [[A, '  const steps = gap + cond;\n  const sp = AMOUNT.rollSpreadPm;\n  const roll = c.rng.int(', '  const steps = cond;\n  const sp = AMOUNT.rollSpreadPm;\n  const roll = c.rng.int(']] },
  { name: 'Reinforced gives nothing back again', case: 'cuts-and-capes', edits: [[A, "  return it.cut === 'reinforced' ? n :", "  return it.cut === 'reinforced' ? 0 :"]] },
  { name: 'the Critical Chance on gear never reaches the fight', case: 'crit', edits: [['src/core/member.js', 'const critPm = Math.round((Number(roll.critChance) || 0) * 1000);', 'const critPm = 0;']] },
  { name: 'Heavy gives nothing back again', case: 'cuts-and-capes', edits: [['src/data/amount.js', '  strengthSteps: 70,', '  strengthSteps: 0,']] },
  { name: 'Strength never reaches the snapshot', case: 'strength', edits: [['src/core/member.js', 'const gearPm = worn.itemsPm + strengthPartPm(c.equipment, c.items, level);', 'const gearPm = worn.itemsPm;']] },
  { name: 'any Strength counts under any weapon', case: 'strength', edits: [['src/core/strength-part.js', "weapon.weaponType === 'magic' ? 'magicStrB' :", "weapon.weaponType === 'magic' ? 'strB' :"]] },
  { name: 'a mage gives up nothing for plate', case: 'strength', edits: [['src/core/strength-part.js', "own(ARMOUR_WEIGHT, it.armourClass) ? 'cloth' : profile", 'profile']] },
  { name: 'the scale view\'s Strength is read for the card\'s', case: 'strength', edits: [['src/core/strength-part.js', '(gearStats(base)[field] || 0)', '(it[field] || 0)']] },
  { name: 'every cape back under the meal cap', case: 'cuts-and-capes', edits: [[A, '    cond -= cutStepsOf(int(target.wornCutPm));', ''], [A, "add('meal', stepsForPm(int(u.armorPm) - int(u.wornCutPm), true)", "add('meal', stepsForPm(int(u.armorPm), true)"]] },
  { name: 'the worn bonus never reaches the snapshot', case: 'might', edits: [['src/core/combat.js', '  if (might) Object.assign(s, { mightPm: might });', '']] },
  { name: 'the settle never puts the worn bonus on the unit', case: 'might-paths', edits: [['src/core/worn-effects.js', 'for (const r of ON_UNIT) u[r.name]', "for (const r of ON_UNIT) if (r.name !== 'mightPm') u[r.name]"]] },
  { name: 'the worn bonus never reaches a blow', case: 'might', edits: [[A, ' + mightSteps(source);', ';']] },
  { name: 'the worn bonus never reaches a heal', case: 'might', edits: [[A, "c)) + mightSteps(u);", 'c));']] },
  { name: 'the worn bonus does nothing against a called boss', case: 'might', edits: [[A, " + (channel === 'defense' ? 0 : mightSteps(u));", ';']] },
  { name: 'the worn bonus guards its wearer', case: 'might', edits: [[A, "(channel === 'defense' ? 0 : mightSteps(u))", 'mightSteps(u)']] },
  { name: 'a real weapon adds nothing to a blow', case: 'arm', edits: [[A, ' * armBonus(inst.ground, source);', ';']] },
  { name: 'a real staff adds nothing to a heal', case: 'arm', edits: [[A, ' * armBonus(inst.ground, u)) * (u.roads', ') * (u.roads']] },
  { name: 'a practice weapon counts as a real one', case: 'arm', edits: [['src/data/amount.js', 'fromLevel: 20, bp: 1600', 'fromLevel: 1, bp: 1600']] },
  { name: 'the bonus never fades', case: 'arm', edits: [[A, 'Math.min(ARM.bp, ARM.fadeBp * (ARM.to[g.id] - lvOf(u)))', 'ARM.bp']] },
  { name: 'the peer forgets its real weapon', case: 'arm', edits: [['src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'realArm').map((r) => [r.name, snap"]] },
  { name: 'the first set adds nothing', case: 'first', edits: [[A, 'firstBonus(inst.ground, source) * armBonus', 'armBonus']] },
  { name: 'an empty slot costs a blow (the first build of 2026-12-25)', case: 'first', edits: [[A, '(10000 + FIRST_SET - int(u.emptyBp)', '(10000 - int(u.emptyBp)']] },
  { name: 'the bonus holds on every ground', case: 'first', edits: [[A, 'g && FIRST.grounds.includes(g.id)', 'g']] },
  { name: 'the peer forgets its empty slots', case: 'first', edits: [['src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'emptyBp').map((r) => [r.name, snap"]] },
  { name: 'the peer drops the worn bonus', case: 'might', edits: [['src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'mightPm').map((r) => [r.name, snap"]] },
  { name: 'armor and ward swapped', case: 'slope', edits: [[A, 'gearPm: int(ward ? u.wardPm : u.armorGearPm)', 'gearPm: int(ward ? u.armorGearPm : u.wardPm)']] },
  { name: 'a heavy piece spends evenly', case: 'slope', edits: [['src/data/amount.js', 'heavy: Object.freeze({ armorSteps: 15, wardSteps: -15,', 'heavy: Object.freeze({ armorSteps: 0, wardSteps: 0,']] },
  { name: 'every hero in heavy is paid as a tank', case: 'slope', edits: [['src/core/hunt/amount.js', "tank = wornRoleKey(eq, items) === 'shield'", 'tank = true']] },
  { name: 'a shield adds nothing to heavy', case: 'slope', edits: [['src/core/hunt/amount.js', '(tank && split.shieldArmorSteps) || split.armorSteps', 'split.armorSteps']] },
  { name: 'the split is a share of the item Level', case: 'slope', edits: [['src/core/hunt/amount.js', '    armorPm += w * (il + (split ? (tank && split.shieldArmorSteps) || split.armorSteps : 0) + cut);', '    armorPm += Math.floor((w * il * (split ? 1000 + 17 * split.armorSteps : 1000)) / 1000);']] },
  { name: 'the reference health read at the hero\'s Level for a blow at a monster', case: 'reference', edits: [[A, '(topBpOf(source) / 10000) * refHealth(L0);', '(topBpOf(source) / 10000) * refHealth(lvOf(source));']] },
  { name: 'pressure never read', case: 'reference', edits: [[A, 'base = whole = c.mean * (AMOUNT.pressurePm / 1000) *', 'base = whole = c.mean *']] },
  { name: 'a monster\'s blow at a hero read on the ground\'s Level alone', case: 'scale', edits: [[A, ' * (refHealth(Lh) / refHealth(L0));', ';']] },
  { name: 'a heal read on the ground\'s Level', case: 'scale', edits: [[A, ': (mean / 1000) * (topBpOf(u) / 10000) * refHealth(L) * armBonus(inst.ground, u)) *', ': (mean / 1000) * (topBpOf(u) / 10000) * refHealth(refLevelOf(inst.ground))) *']] },
  { name: 'nearest is the lower step', case: 'exact', edits: [[A, '  const n = mult * mult <= ratioOf(lo) * ratioOf(hi) ? lo : hi;', '  const n = lo;']] },
  { name: 'marks share one limit again', case: 'sources', edits: [[A, '  if (c.markPm) cond += sumSteps(c.markPm);', '  if (c.markPm) cond += held(sumSteps(c.markPm));']] },
  { name: 'slows share one limit again', case: 'conditional', edits: [[A, 'cond -= sumSteps(c.slowPm);', 'cond -= held(sumSteps(c.slowPm));']] },
  { name: 'resistance is held to one source again', case: 'sources', edits: [[A, '    cond -= stepsOf(1000 / Math.max(1, c.el));', '    cond -= held(stepsOf(1000 / Math.max(1, c.el)));']] },
  { name: 'Traits share one limit again', case: 'sources', edits: [['src/core/power-ledger.js', 's.max === null ? Infinity :', 's.max === null ? 20 :']] },
  { name: 'a meal gives half of its card', case: 'sources', edits: [[A, 'const mealSteps = (pm) => stepsForPm(pm);', 'const mealSteps = (pm) => Math.min(6, stepsForPm(pm));']] },
  { name: 'one status gives its raw number', case: 'sources', edits: [['src/core/hunt/damage.js', 'const mostOn = (inst) => (stepsOn(inst) ? SOURCE_MOST_PM : Infinity);', 'const mostOn = () => Infinity;']] },
  { name: 'no conditional ceiling', case: 'conditional', edits: [[A, 'const held = (n) => (n > CAP ? CAP : n);', 'const held = (n) => n;']] },
  { name: 'a round is not read', case: 'round', edits: [[A, 'if (source.roundPm > 0) base *= (1000 + source.roundPm) / 1000;', '']] },
  { name: 'no hit is ever critical', case: 'crit', edits: [[A, '  c.crit = (chance > 0 && c.rng.chance(chance / 1000)) || (isFoe(target) && isHero(source) && sureCrit(source, target, c.tag));', '  c.crit = false;']] },
  { name: 'a critical hit hits no harder', case: 'crit', edits: [[A, '(c.crit ? c.critMult : 1)', '1']] },
  { name: 'the Talents\' chance is not rolled', case: 'crit', edits: [[A, ' + (u.roads ? int(u.roads.crit) / 10 : 0)', '']] },
  { name: 'a critical hit is not told', case: 'crit', edits: [['src/core/hunt/damage.js', '    if (c.crit) Object.assign(r, { crit: true });\n', '']] },
  { name: 'a hero with no chance draws for one', case: 'crit', edits: [[A, 'c.crit = (chance > 0 && c.rng', 'c.crit = (c.rng']] },
  { name: 'bane adds nothing', case: 'conditional', edits: [[A, 'held(stepsOf(int(c.banePm || 1000) / 1000))', '0']] },
  { name: 'a slow is a gain', case: 'conditional', edits: [[A, '  if (c.slowPm > 0) cond -= sumSteps(', '  if (c.slowPm > 0) cond += sumSteps(']] },
  { name: 'no roll', case: 'roll', edits: [[A, '  const roll = c.rng.int(1000 - sp, 1000 + sp);\n  /* A CRITICAL HIT:', '  const roll = 1000;\n  /* A CRITICAL HIT:']] },
  { name: 'the switch ignored', case: 'switch', edits: [['src/core/hunt/damage.js', '    if (AMOUNT.hitRoll && !sc.rng.chance(accuracy))', '    if (!AMOUNT.hitRoll && !sc.rng.chance(accuracy))']] },
  { name: 'the snapshot reads no weapon top', case: 'snapshot', edits: [['src/core/worn-effects.js', "{ name: 'blowBp', none: 0, of: (g) => (", "{ name: 'blowBp', none: 0, of: (g) => (true ? 0 : "]] },
  { name: 'the peer drops the ward', case: 'snapshot', edits: [['src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'wardPm').map((r) => [r.name, snap"]] },
];

const R = makeReport('hunt-core/amount');
if (!inMutantBatch()) {
  const M = await load(ROOT);
  for (const [cn, fn] of Object.entries(cases)) {
    let why = null;
    try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
  }
  for (const [cn, fn] of Object.entries(pathCases)) {
    let why = null;
    try { why = await fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
  }
}
casesDone(R);
/* a batch of mutants a process (fixtures/h1.js judgeMutants): one process held every planted copy, 1,053 MB at exit */
const whys = await judgeMutants(mutants, async (mu) => {
  const p = plant(mu.edits, pathCases[mu.case] ? PATH_TREES : ['src/render']);
  try { return await (cases[mu.case] || pathCases[mu.case])(await load(p.root)); } catch (e) { return 'threw ' + e.message; } finally { p.done(); }
}, { per: 15 });
mutants.forEach((mu, i) => {
  if (process.env.H2_WHY) console.log('  mutant "' + mu.name + '" -> ' + whys[i]);
  R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i]));
});
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + mutants.length + ' mutants caught');
R.finish();
