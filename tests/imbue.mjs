#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/imbue.mjs — IMBUEMENTS' ROWS, RULES AND SLICE, PROVEN IN NODE (src/data/imbue-rules.js, src/core/imbue.js, src/core/power-ledger.js,
// src/core/hunt/imbue-leech.js; the first nine, owner 2026-12-24). The timer and the verbs are the database's (tests/imbue-apply.mjs,
// tests/worn-imbues-db.mjs); one blow, a Leech, a Thrift and a Full Belly through the engine are tests/hunt-core/amount.mjs; how long a
// recipe's parts take to find is tests/imbue-supply.mjs.
//
//   node tests/imbue.mjs            the rules
//   node tests/imbue.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: economy-selftests | Imbuement rows (nine made in 25 sizes, ten retired that lose nobody anything), exact sizes, life, the fee, the worn set, the slice's room, Thrift and the Leech
// ci-run: node tests/imbue.mjs
// ci-run: node tools/mutant-gate.mjs node tests/imbue.mjs --mutate
//
// mutant-anchors: src/core/imbue.js src/data/imbue-rules.js src/data/checks/imbue-rules.js src/core/power-ledger.js src/core/hunt-spawn.js src/data/power-ledger.js src/core/hunt/imbue-leech.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   IM-1  THE ROWS: the 25 that are made and their sizes, as approved; one slot a kind; every part a body's own part on an open ground; the
//         validator refuses each planted bad row
//   IM-2  LIFE: plain 20, fine 25, master 30 hunted hours; no quality, no life
//   IM-3  NO FEE: applying costs nothing at any band
//   IM-4  THE RECIPE: its parts, the tier's Magic Essence, 4 Remains, the tier's band (worn from 15, 40 and 90)
//   IM-5  THE RETIRED TEN: none can be made; each keeps its item, its slot and the band it was made at, plays as a row of its slot that is
//         never weaker than it was, and a Mana Leech keeps its own size
//   IM-6  EXACT SIZES: the steps of a size give back that size through the ledger's straight line, a blow raised and a blow taken; no fade
//         with Level; a band more than wearAhead over the hero plays nothing
//   IM-7  THE SLICE: a Slayer or a Ward counts its whole size over a room of 4 on its own side and its own condition; waiting, it holds the
//         room; it takes none on the other side; Might adds up with a meal inside the 12; the helmet's three write no row
//   IM-8  THE RUN-OUT: heroSetup turns msLeft into the instant it runs out; imbuesAt drops it there; a re-read keeps the set whole
//   IM-9  THRIFT AND FULL BELLY: the share, by count and with no dice: 15% keeps exactly 150 of 1,000 shots, however the count is cut
//   IM-10 THE LEECH: floor((took x pm + carry) / 1000) a blow, the remainder carried, the same at every Level; never past max HP or mana,
//         nothing off a blow at an ally
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';
import { harnessFail } from './_mutant-verdict.mjs';

const near = (a, b) => Math.abs(a - b) < 1e-9;
/* THE APPROVED SIZES, permille by tier (the imbuement audit, section 3; owner 2026-12-24) */
const SIZES = { human_slayer: [30, 40, 50], undead_slayer: [null, 40, 50], elemental_slayer: [30, 40, 50], might: [15, 20, 25], iron_ward: [20, 40, 60],
  fire_ward: [80, 120], life_leech: [30, 45, 60], full_belly: [50, 100, 150], thrift: [50, 100, 150] };
/* what each retired one gave a hero at or under its band, permille (its steps before 2026-12-24) */
const WAS = { fire_edge: 15, brute_edge: 20, small_brute_edge: 10, swarm_edge: 10, fire_ward: 74, brute_ward: 20, life_leech: 40, small_life_leech: 20, mana_leech: 20, small_mana_leech: 10 };
/* a Brute or a Swarm Edge read one monster ROLE at up to 3.6%; Might reads every monster, so its size is held to the average, not the best blow */

async function pure(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href + '?t=' + Date.now());
  const [D, C, PL, IT] = await Promise.all([(async () => ({ ...await imp('src/data/imbue-rules.js'), ...await imp('src/data/imbue-extend.js'), ...await imp('src/data/checks/imbue-rules.js') }))(), imp('src/core/imbue.js'), imp('src/core/power-ledger.js'), imp('src/data/imbuements.js')]);
  const out = [], R = D.IMBUE_RULES;
  /* IM-1 */
  for (const p of D.validateImbues()) out.push('IM-1 ' + p);
  /* a boss's piece adds hours only near its own Level: the rows hold, a cheap early piece among the late ones is refused, each band finds its own tier */
  for (const p of D.validateExtend()) out.push('IM-1 ' + p);
  const [t1, t2, t3] = D.EXTEND_TIERS;
  if (!D.validateExtend([t1.slice(1), t2, t3.concat(t1[0])]).length) out.push('IM-1 the validator passes an early boss\'s piece on a late imbuement');
  const at = [15, 25, 40, 50, 55, 100].map((b) => D.extendTierOf(b)).join();
  if (at !== '0,0,0,1,1,2' || [0, 1, 2].some((i) => { const [a, z] = D.extendBands(i); return D.extendTierOf(a) !== i || D.extendTierOf(z) !== i; })) out.push('IM-1 the bands take pieces of the tiers ' + at);
  const made = Object.keys(R).filter(D.imbueMade), want = [];
  for (const [f, by] of Object.entries(SIZES)) by.forEach((pm, i) => { if (pm !== null) want.push(f + '_' + (i + 1) + ':' + pm); });
  if (made.map((id) => id + ':' + R[id].pm).sort().join() !== want.sort().join()) out.push('IM-1 the made rows are ' + made.map((id) => id + ':' + R[id].pm).join());
  if (JSON.stringify(D.IMBUE_SLOTS) !== '{"edge":"weapon","ward":"body","leech":"helmet"}') out.push('IM-1 the slots are ' + JSON.stringify(D.IMBUE_SLOTS));
  const plant = (id, row) => D.validateImbues({ ...R, [id]: { ...R[id], ...row } }).length;
  for (const [what, id, row] of [['a condition that matches nothing', 'human_slayer_1', { when: { metric: 'target_family', eq: 'brute' } }], ['a Slayer that reads the blow it takes', 'might_1', { when: { metric: 'hit_element', eq: 'ember' } }],
    ['a part from nowhere', 'might_1', { parts: { nope: 5 } }], ['a part of a ground that is not open', 'might_1', { parts: { wyrm_tooth_of_no_ground: 5 } }], ['no part', 'might_1', { parts: {} }], ['a size of nothing', 'might_1', { pm: 0 }],
    ['a tip with no number', 'might_1', { tip: 'More damage.' }], ['a shared key and tier', 'might_1', { key: 'slay_human' }], ['a slot no kind has', 'might_1', { kind: 'boots' }],
    ['a leech of another size than its card', 'life_leech_1', { leech: { of: 'hp', pm: 99 } }], ['a retired row that plays another slot', 'fire_edge', { as: 'iron_ward_1' }], ['a retired row with no band', 'fire_edge', { band: 0 }]]) {
    if (!plant(id, row)) out.push('IM-1 the validator passes ' + what);
  }
  /* IM-2 */
  const H = 3600000;
  if (C.lifeMs('plain') !== 20 * H || C.lifeMs('fine') !== 25 * H || C.lifeMs('master') !== 30 * H || C.lifeMs('epic') !== 0) out.push('IM-2 life is not 20 / 25 / 30 hunted hours');
  /* IM-3 */
  for (const band of [0, 1, 15, 25, 50, 100, 70.9, 'x']) if (C.applyFee(band) !== 0) out.push('IM-3 a band ' + band + ' imbuement costs ' + C.applyFee(band) + ' to apply, want nothing');
  /* IM-4 */
  const rc = C.imbueRecipe('undead_slayer_3');
  if (!rc || rc.item !== 'imbue_undead_slayer_3' || rc.band !== 100 || JSON.stringify(rc.inputs) !== '{"flesher_blade":15,"nose_ring":3,"magic_essence":20}' || rc.remains !== 4 || rc.workPm !== 530) out.push('IM-4 the Undead Slayer III recipe is ' + JSON.stringify(rc));
  if ([1, 2, 3].map((i) => D.imbueBandOf('might_' + i)).join() !== '25,50,100' || C.imbueRecipe('might_1').inputs.magic_essence !== 10 || C.imbueRecipe('nope') !== null) out.push('IM-4 the tiers\' bands or essence moved');
  if ([[25, 15], [25, 14], [50, 40], [50, 39], [100, 90], [100, 89]].map(([b, L]) => (C.wearsImbue(b, L) ? 1 : 0)).join('') !== '101010') out.push('IM-4 tiers I, II and III are not worn from Level 15, 40 and 90');
  /* IM-5 */
  const old = Object.keys(R).filter((id) => !D.imbueMade(id));
  if (old.sort().join() !== Object.keys(WAS).sort().join()) out.push('IM-5 the retired rows are ' + old.join());
  if (old.map((id) => D.imbueBandOf(id)).join() !== '70,15,70,40,50,55,15,15,16,15') out.push('IM-5 a retired row\'s band moved: ' + old.map((id) => id + ' ' + D.imbueBandOf(id)).join());
  for (const id of old) {
    const p = D.imbueRuleOf(id);
    if (C.imbueRecipe(id) !== null) out.push('IM-5 ' + id + ' can still be made');
    if (!p || p.kind !== R[id].kind || !(p.pm >= WAS[id])) out.push('IM-5 ' + id + ' plays at ' + (p && p.pm) + ' permille in the ' + (p && p.kind) + ' slot, was ' + WAS[id] + ' in the ' + R[id].kind);
  }
  /* IM-6: the ledger's own line between two whole steps (src/core/hunt/amount.js ratioAt) */
  const line = (s) => { const n = Math.floor(s); return 1.0035 ** n * (1 + (s - n) * 0.0035); };
  for (const id of made) {
    const r = R[id];
    if (r.raises === 'offense' && Math.abs(line(C.stepsForPm(r.pm)) - 1 - r.pm / 1000) > 1e-6) out.push('IM-6 ' + id + ' raises a blow ' + (line(C.stepsForPm(r.pm)) - 1) * 100 + '%, its card says ' + r.pm / 10);
    if (r.raises === 'defense' && Math.abs(1 - 1 / line(C.stepsForPm(r.pm, true)) - r.pm / 1000) > 1e-6) out.push('IM-6 ' + id + ' cuts a blow ' + (1 - 1 / line(C.stepsForPm(r.pm, true))) * 100 + '%, its card says ' + r.pm / 10);
  }
  if (C.stepsForPm(0) !== 0) out.push('IM-6 a size of nothing is ' + C.stepsForPm(0) + ' steps');
  /* IM-7: rows through the one clamp */
  const worn = (...ids) => C.wornImbuesOf(ids.map((id) => ({ id, band: D.imbueBandOf(id), msLeft: 5 })));
  const food = (ch, s) => ({ slice: 'consumable', raises: ch, steps: s, key: 'food' });
  const read = (set, ch, ctx, extra = [], L = 200) => PL.clampLedger(C.imbueRows(set, ch, ctx, L).concat(extra), L)[ch];
  const dead = { family: 'undead', element: null }, man = { family: 'human', element: null }, fire = { family: null, element: 'ember' }, claw = { family: null, element: null };
  const three = worn('undead_slayer_3', 'fire_ward_2', 'life_leech_3'), U = C.stepsForPm(50), F = C.stepsForPm(120, true), M3 = C.stepsForPm(25);
  for (const L of [90, 200]) if (!near(read(three, 'offense', dead, [], L), U) || !near(read(three, 'offense', man, [], L), 0)) out.push('IM-7 Undead Slayer III at Level ' + L + ' reads ' + read(three, 'offense', dead, [], L) + ' on an Undead and ' + read(three, 'offense', man, [], L) + ' on a Human, want ' + U + ' and 0');
  if (!near(read(three, 'defense', fire), F) || !near(read(three, 'defense', claw), 0)) out.push('IM-7 Fire Ward II reads ' + read(three, 'defense', fire) + ' on a Fire blow and ' + read(three, 'defense', claw) + ' on a plain one, want ' + F + ' and 0');
  const iron = worn('iron_ward_3');
  if (!near(read(iron, 'defense', claw), C.stepsForPm(60, true)) || !near(read(iron, 'defense', { element: 'physical' }), C.stepsForPm(60, true)) || !near(read(iron, 'defense', fire), 0)) out.push('IM-7 Iron Ward III does not cut plain and Physical blows, and only them');
  /* a Slayer's room is 4 of the 12, firing or waiting; a Ward and a helmet take none of it */
  if (!near(read(three, 'offense', man, [food('offense', 12)]), 8) || !near(read(three, 'offense', dead, [food('offense', 12)]), U + 8)) out.push('IM-7 a meal of 12 beside a Slayer reads ' + read(three, 'offense', man, [food('offense', 12)]) + ' waiting and ' + read(three, 'offense', dead, [food('offense', 12)]) + ' firing, want 8 and ' + (U + 8));
  if (!near(read(worn('fire_ward_2', 'thrift_3'), 'offense', dead, [food('offense', 12)]), 12)) out.push('IM-7 a Ward or a helmet blocks a damage meal');
  const might = worn('might_3');
  if (!near(read(might, 'offense', man), M3) || !near(read(might, 'offense', man, [food('offense', 4)]), M3 + 4) || !near(read(might, 'offense', man, [food('offense', 12)]), 12)) out.push('IM-7 Might III does not add up with a meal inside the slice\'s 12');
  if (['life_leech_3', 'full_belly_3', 'thrift_3', 'mana_leech'].some((id) => ['offense', 'defense', 'heal'].some((ch) => C.imbueRows(worn(id), ch, dead, 200).length))) out.push('IM-7 a helmet imbuement writes a row of the slice');
  if (!near(read(three, 'offense', dead, [], 89), 0) || C.imbueRows(three, 'offense', dead, 89).length) out.push('IM-7 a Level 89 hero plays a tier III Slayer');
  if (!near(read(worn('brute_edge'), 'offense', man, [], 60), C.stepsForPm(20))) out.push('IM-7 a retired Brute Edge does not play as Might II');
  const four = ['a', 'b', 'c', 'd'].map((k) => ({ slice: 'consumable', raises: 'offense', steps: 10, room: 4, key: 'edge_' + k }));
  if (!near(PL.clampLedger(four, 200).offense, 30)) out.push('IM-7 four forged firing rows (rooms 16 of a cap of 12) read ' + PL.clampLedger(four, 200).offense + ', want 40 x 12 / 16 = 30');
  if (!near(PL.clampLedger([food('offense', 15)], 200).offense, 12) || !near(PL.sliceCap('consumable', 10), 12)) out.push('IM-7 a meal alone passes the slice\'s 12, or the 12 ramps with Level');
  /* one a kind, the first; nothing spent, unknown or bandless */
  const set = C.wornImbuesOf([{ id: 'might_1', band: 25, msLeft: 5 }, { id: 'human_slayer_1', band: 25, msLeft: 5 }, { id: 'fire_ward', band: 40, msLeft: 5 },
    { id: 'life_leech_1', band: 25, msLeft: 0 }, { id: 'thrift_1', band: 25, msLeft: 9 }, { id: 'nope', band: 25, msLeft: 9 }, { id: 'life_leech_1', band: 'x', msLeft: 9 }]);
  if (!set || set.map((w) => w.id).join() !== 'might_1,fire_ward,thrift_1') out.push('IM-7 the worn set is ' + JSON.stringify(set) + ': one a kind, the first, nothing spent or unknown');
  if (C.wornImbuesOf([]) !== null || C.wornImbuesOf(null) !== null) out.push('IM-7 an empty list is a worn set');
  /* IM-8: the run-out instant, through the settle's own door (heroSetup, then syncUnit's re-read at every boundary) */
  const T0 = 1764000000000;
  const list = [{ id: 'might_2', band: 50, msLeft: 5000 }, { id: 'fire_ward', band: 40, msLeft: 90000 }];
  const wantSet = JSON.stringify([{ id: 'might_2', band: 50, kind: 'edge', untilMs: T0 + 5000 }, { id: 'fire_ward', band: 40, kind: 'ward', untilMs: T0 + 90000 }]);
  const w8 = C.wornImbuesOf(list, T0);
  if (JSON.stringify(w8) !== wantSet) out.push('IM-8 the worn set is ' + JSON.stringify(w8) + ': want each one to the read\'s settled_to plus its msLeft, and no msLeft carried on (a peer\'s frozen key)');
  let SP = null;
  try { SP = await imp('src/core/hunt-spawn.js'); } catch (e) { out.push(harnessFail('IM-8 loading the hero builder', e)); }
  const hero = SP ? SP.heroSetup({ weaponType: 'sword', options: {}, bar: [], wornImbues: list, readAtMs: T0 }) : null;
  if (SP && JSON.stringify(hero && hero.wornImbues) !== wantSet) out.push('IM-8 heroSetup hands the fight ' + JSON.stringify(hero && hero.wornImbues) + ', want ' + wantSet);
  if (JSON.stringify(C.wornImbuesOf(w8)) !== JSON.stringify(w8)) out.push('IM-8 the set heroSetup made does not survive the engine\'s re-read: ' + JSON.stringify(C.wornImbuesOf(w8)));
  const idsOf = (s) => (s ? s.map((w) => w.id).join() : 'none');
  if (idsOf(C.imbuesAt(w8, T0)) !== 'might_2,fire_ward' || idsOf(C.imbuesAt(w8, T0 + 4999)) !== 'might_2,fire_ward') out.push('IM-8 an imbuement with time left does not stand: ' + idsOf(C.imbuesAt(w8, T0 + 4999)));
  if (idsOf(C.imbuesAt(w8, T0 + 5000)) !== 'fire_ward' || idsOf(C.imbuesAt(w8, T0 + 90000)) !== 'none') out.push('IM-8 an imbuement stands at or past its run-out: ' + idsOf(C.imbuesAt(w8, T0 + 5000)));
  const lab = C.wornImbuesOf(list);
  if (!lab || lab.some((w) => w.untilMs !== null) || idsOf(C.imbuesAt(lab, T0 + 1e9)) !== 'might_2,fire_ward') out.push('IM-8 a hero with no read instant does not last the span: ' + JSON.stringify(lab));
  /* IM-9 */
  for (const [id, keeps] of [['thrift_1', 50], ['thrift_2', 100], ['thrift_3', 150]]) {
    const pm = C.thriftPm(worn(id), 200);
    let carry = 0, free = 0;
    for (let i = 0; i < 1000; i++) { const r = C.thriftOn(1, pm, carry); free += r.free; carry = r.carry; }
    const lot = C.thriftOn(1000, pm, 0);
    if (free !== keeps || carry !== 0 || lot.free !== keeps) out.push('IM-9 ' + id + ' keeps ' + free + ' of 1,000 shots one by one and ' + lot.free + ' at once, want ' + keeps);
  }
  if (C.bellyPm(worn('full_belly_3'), 200) !== 150 || C.bellyPm(worn('thrift_3'), 200) !== 0 || C.thriftPm(worn('full_belly_3'), 200) !== 0 || C.bellyPm(worn('full_belly_3'), 89) !== 0) out.push('IM-9 Full Belly III does not read 150 permille on its own hero alone');
  /* IM-10 */
  const pmAt = (id, L) => { const l = C.leechOf(worn(id), L); return l ? l.pm : null; };
  if (['life_leech_1', 'life_leech_2', 'life_leech_3', 'mana_leech', 'life_leech', 'thrift_1'].map((id) => pmAt(id, 200)).join() !== '30,45,60,20,45,' || pmAt('life_leech_3', 90) !== 60 || pmAt('life_leech_3', 89) !== null) out.push('IM-10 a Leech\'s size is not its row\'s at every Level it is worn');
  let carry = 0;
  const pays = [];
  for (let i = 0; i < 5; i++) { const p = C.leechPay(30, 20, carry); pays.push(p.back + '/' + p.carry); carry = p.carry; }
  if (pays.join() !== '0/600,1/200,0/800,1/400,1/0') out.push('IM-10 five 30 HP blows at 20 permille pay ' + pays.join() + ', want 0/600,1/200,0/800,1/400,1/0');
  let LE = null;
  try { LE = await imp('src/core/hunt/imbue-leech.js'); } catch (e) { out.push(harnessFail('IM-10 loading the fight\'s leech', e)); }
  if (LE) {
    const foe = { side: 'mon', id: 9, alive: true };
    const h = { side: 'hero', id: 1, alive: true, heroLv: 60, hp: 50, maxHp: 100, mana: 0, maxMana: 0, leechMilli: 0, imbues: worn('life_leech_2') };
    const got = [];
    for (let i = 0; i < 5; i++) { const r = LE.leechOn(h, foe, 30); got.push((r ? r.hp : 0) + '/' + h.leechMilli); }
    if (got.join() !== '1/350,1/700,2/50,1/400,1/750' || h.hp !== 56) out.push('IM-10 a Life Leech II hero healed ' + got.join() + ' over five 30 HP blows (HP ' + h.hp + '), want 1/350,1/700,2/50,1/400,1/750 and 56');
    const full = { ...h, hp: 100, leechMilli: 900 };
    if (LE.leechOn(full, foe, 30) !== null || full.hp !== 100 || full.leechMilli !== 250) out.push('IM-10 a hero at full HP healed past max or lost its carry (HP ' + full.hp + ', carry ' + full.leechMilli + ')');
    const mage = { side: 'hero', id: 2, alive: true, heroLv: 60, hp: 10, maxHp: 100, mana: 95, maxMana: 100, leechMilli: 0, imbues: worn('mana_leech') };
    const mr = LE.leechOn(mage, foe, 1000);
    if (!mr || mr.mana !== 5 || mr.hp !== 0 || mage.mana !== 100 || mage.hp !== 10) out.push('IM-10 a Mana Leech on a 1,000 HP blow at 95 of 100 mana gave ' + JSON.stringify(mr) + ' (mana ' + mage.mana + ', HP ' + mage.hp + ')');
    if (LE.leechOn({ ...h }, { side: 'hero', id: 3, alive: true }, 3000) !== null) out.push('IM-10 a Leech paid back off a blow at an ally');
  }
  /* (every early part is a body's own, so the validator's open-ground rule reads them) */
  if (!IT.IMBUE_ITEMS.rat_incisor) out.push('IM-1 CONTROL: the first grounds\' parts moved out of imbuements.js');
  return out;
}

const RULES = 'src/data/imbue-rules.js', CHECKS = 'src/data/checks/imbue-rules.js', CORE = 'src/core/imbue.js', LEECH = 'src/core/hunt/imbue-leech.js', PLC = 'src/core/power-ledger.js';
const MUTANTS = [
  ['a condition that matches nothing passes', CHECKS, '!(own(METRICS, r.when.metric) && METRICS[r.when.metric](r.when.eq))', 'false'],
  ['a condition of the wrong side passes', CHECKS, "(r.when.metric === 'target_family') !== (r.raises === 'offense')", 'false'],
  ['a part from nowhere passes', CHECKS, 'if (PART_OPEN.get(part) !== true) out.push(', 'if (false) out.push('],
  ['a leech pays another size than its card', CHECKS, "['heal', 'mana'].includes(r.raises) !== !!r.leech || (r.leech && r.leech.pm !== r.pm)", 'false'],
  ['a retired row may play another slot', CHECKS, '|| heir.kind !== r.kind', ''],
  ['a size moved', RULES, "'You deal {pct}% more damage to Humans.' }, [30, 40, 50]", "'You deal {pct}% more damage to Humans.' }, [30, 40, 60]"],
  ['a retired one can be made', RULES, 'own(IMBUE_RULES, id) && IMBUE_RULES[id].parts !== null', 'own(IMBUE_RULES, id)'],
  ['a retired one plays nothing', RULES, 'IMBUE_RULES[IMBUE_RULES[id].as || id]', 'IMBUE_RULES[id]'],
  ['a retired one is worn at another band', RULES, "key: 'ward_fire_old', band: 40,", "key: 'ward_fire_old', band: 50,"],
  ['quality sets no life', CORE, '(1000 + IMBUE.lifeRungPm * rung)', '(1000)'],
  ['applying costs gold again', RULES, '  feeHoursPm: 0,', '  feeHoursPm: 400,'],
  ['a make takes no essence', CORE, 'inputs: { ...r.parts, [ESSENCE]: IMBUE.essence[r.tier - 1] }', 'inputs: { ...r.parts }'],
  ['a second of one kind is worn', CORE, 'if (!byKind.has(kind)) byKind.set(kind,', 'byKind.set(kind + byKind.size,'],
  ['a spent imbuement is worn', CORE, ': whole(x.msLeft) ? (from === null', ': true ? (from === null'],
  ['the run-out instant is the read\'s own', CORE, '(from === null ? null : from + whole(x.msLeft))', '(from === null ? null : from)'],
  ['an imbuement never runs out in the fight', CORE, '(from === null ? null : from + whole(x.msLeft))', '(null)'],
  ['the engine\'s own set does not survive a re-read', CORE, "own(x, 'untilMs') ? (Number.isSafeInteger(x.untilMs) ? x.untilMs : null)", 'false ? (null)'],
  ['msLeft rides on into the hero', CORE, 'kind, untilMs }));', 'kind, untilMs, msLeft: x.msLeft }));'],
  ['a run-out imbuement still stands', CORE, 'w.untilMs === null || w.untilMs > atMs', 'true'],
  ['a run-out lands one boundary late', CORE, 'w.untilMs === null || w.untilMs > atMs', 'w.untilMs === null || w.untilMs >= atMs'],
  ['heroSetup never reads the read\'s instant', 'src/core/hunt-spawn.js', 'wornImbuesOf(o.wornImbues, o.readAtMs)', 'wornImbuesOf(o.wornImbues)'],
  ['a band past wearAhead is worn', CORE, 'b <= L + GEAR_STEPS.wearAhead', 'true'],
  ['a size is rounded to a whole step', CORE, 'n + (mult / powSquare(S, n) - 1) / DANGER.powerStep)', 'n)'],
  ['a Ward counts as a blow raised', CORE, 'const mult = cut ? 1000 / (1000 - pm) : 1 + pm / 1000,', 'const mult = 1 + pm / 1000,'],
  ['a Slayer fires on any monster', CORE, "return !!ctx && ctx.family === w.eq;", 'return true;'],
  ['a Ward cuts any blow', CORE, "ctx.element === w.eq);", 'true);'],
  ['Iron Ward cuts nothing', CORE, "w.eq === 'physical' ? !ctx.element || ctx.element === 'physical'", "w.eq === 'physical' ? false"],
  ['a Ward takes room from a damage meal', CORE, "if (r.raises !== channel || (channel !== 'offense' && channel !== 'defense')) continue;", "if (channel !== 'offense' && channel !== 'defense') continue;"],
  ['a firing Slayer counts inside the room', CORE, 'raises: channel, steps, room: IMBUE.steps, key: r.key }', 'raises: channel, steps, key: r.key }'],
  ['a waiting Slayer takes no room', CORE, 'steps: IMBUE.steps, key: r.key, holds: false }', 'steps: 0, key: r.key, holds: false }'],
  ['a waiting row takes no room', PLC, 'if (ch.fire.has(key) || !ch.mine.has(key) || ch.mine.get(key)[0] <= 0) room += g;', 'if (false) room += g;'],
  ['a firing row reserves no room', PLC, '      ch.room.set(key, Math.max(ch.room.get(key) || 0, r.room));\n', ''],
  ['a forged fourth fires past the cap', PLC, 'const scale = room > cap ? cap / room : 1;', 'const scale = 1;'],
  ['the consumable slice has no cap', PLC, 'Math.max(0, Math.min(cap, gains + room) - room)', 'Math.max(0, gains)'],
  ['the consumable slice ramps again', 'src/data/power-ledger.js', 'max: POWER_LEDGER.consumableStepsMax, ramps: false,', 'max: POWER_LEDGER.consumableStepsMax, ramps: true,'],
  ['Thrift forgets its count', CORE, 'return { free, carry: milli - free * 1000 };', 'return { free, carry: 0 };'],
  ['Full Belly reads any helmet', CORE, "helmOf(worn, heroLevel, 'food')", "helmOf(worn, heroLevel, 'supply')"],
  ['the leech carries nothing', CORE, 'return { back: Math.floor(milli / 1000), carry: milli % 1000 };', 'return { back: Math.floor(milli / 1000), carry: 0 };'],
  ['the leech forgets the carry it held', LEECH, 'const pay = leechPay(took, l.pm, u.leechMilli);', 'const pay = leechPay(took, l.pm, 0);'],
  ['the leech heals past max HP', LEECH, 'Math.min(healTaken(u, pay.back), int(u.maxHp) - int(u.hp))', 'healTaken(u, pay.back)'],
  ['a Mana Leech fills past max mana', LEECH, 'Math.min(pay.back, int(u.maxMana) - int(u.mana))', 'pay.back'],
  ['a Mana Leech heals HP', LEECH, "if (l.of === 'mana') {", 'if (false) {'],
  ['the leech pays off a blow at an ally', LEECH, ' || !t || !isEnemy(u, t)) return null;', ') return null;'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/imbue.mjs', pure, mutants: MUTANTS,
  green: 'the 25 rows and their exact sizes, the ten retired, life, the fee, the recipe, the slice\'s room, the run-out instant, Thrift, Full Belly and the Leech all hold' });
