#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/temper-steps.mjs — TEMPER ON STEPS AND CARRY-OVER, PROVEN IN NODE (lane/flame-temper-build, 2026-11-22; 21-flame-temper-imbue-loot.md
// section 2; src/data/temper.js TEMPER_STEPS, src/core/temper-steps.js, src/core/carry-over.js, the engine's gear part src/core/hunt/danger.js).
//
//   node tests/temper-steps.mjs            the rules
//   node tests/temper-steps.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: economy-selftests | Temper on steps (ranks by Level, prices, the seat, the gear part both paths read) and carry-over's quote
// ci-run: node tests/temper-steps.mjs
// ci-run: node tools/mutant-gate.mjs node tests/temper-steps.mjs --mutate
//
// mutant-anchors: src/core/temper-steps.js src/core/carry-over.js src/core/hunt/danger.js src/core/member.js src/core/trades.js src/core/hunt/amount.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   TS-1  RANKS BY LEVEL: rank 1 opens at Level 15 (firstAt, lane/temper-early), rank r >= 2 at Level 25r, at most 5 (D-2)
//   TS-2  THE PRICES (at item Level 60, wage 16,365): a rank is its fifteenths of the slot's hoursPm by its weight, kitSharePm of it in
//         kits and the rest in gold; the re-seat is 0.35 of the ranks' price at the new item Level (D-3)
//   TS-3  THE SEAT is the server's (hr_temper_steps_of; 1063-flame-temper.sql §7 (c) unseats on a higher tier and re-seats)
//   TS-4  THE GEAR PART (both paths: the tick door and the player door build the hero with heroSnapshot): ilPerRank item Levels a seated rank on
//         whatever the slot wears, slot-weighted; a whole kit at 5 is five ranks of them; a two-handed weapon carries its rank on both
//         weights; an empty slot gains nothing; no ranks: byte for byte what it was
//   TS-5  CARRY-OVER: every Trait moves (one on a Rare, two on a Very Rare), 2 + rank parts from the Trait's home ground, CARRY.hoursPerStepPm / 1000 h of wage a
//         step at the new base; refused onto a lower tier, another slot, a piece with a Trait, from a Signature or out of escrow
//   TS-6  THE KIT (lane/tp-im-steps, a K1 kit trade): a rank on a piece takes its band's Temper kit (Iron to Wolfram), never another band's;
//         Bronze and the bands past Wolfram have none (kits_owed); every kit band is a named Smithing recipe; the quote's kits are whole
//   TS-7  THE CAP HOLDS ON A FULL KIT (lane/tp-im-steps, 20 lane TP done-when): rank 5, or a forged 9, on every slot is five ranks of armor
//         and of ward as well as of the gear part, and never more; the old rungs are gone (src/data/temper.js holds Temper on steps alone)
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

async function pure(base) {
  const t = '?t=' + Date.now();
  const imp = (p) => import(pathToFileURL(join(base, p)).href + t);
  const [T, C, danger, member, items, dd, traits, TR, TD, TRD, AM] = await Promise.all([imp('src/core/temper-steps.js'), imp('src/core/carry-over.js'),
    imp('src/core/hunt/danger.js'), imp('src/core/member.js'), imp('src/data/items.js'), imp('src/data/danger.js'), imp('src/data/traits.js'),
    imp('src/core/trades.js'), imp('src/data/temper.js'), imp('src/data/trades.js'), imp('src/core/hunt/amount.js')]);
  const out = [], ITEMS = items.ITEMS, W = dd.GEAR_STEPS.slotPm;
  /* TS-1 */
  /* the open dials (src/data/temper.js) are read, never typed twice; the rule around them is this test's own arithmetic */
  const D = TD.TEMPER_STEPS, slotsN = Object.keys(W).length;
  if ([0, 14, 15, 49, 50, 74, 75, 99, 100, 124, 125, 999].map(T.rankCapAt).join() !== '0,0,1,1,2,2,3,3,4,4,5,5') out.push('TS-1 ranks do not open at 15, 50, 75, 100, 125');
  /* TS-2 */
  /* rank r is r fifteenths of the slot's hoursPm x 13 x its weight */
  const mhOf = (s, r) => Math.ceil((D.hoursPm * slotsN * W[s] * r) / 15000);
  if (T.rankMilliHours('weapon', 1) !== mhOf('weapon', 1) || T.rankMilliHours('ring1', 4) !== mhOf('ring1', 4) || !(mhOf('weapon', 1) > mhOf('ring1', 1))) out.push('TS-2 a rank is not its fifteenths of the slot\'s weight in hours');
  const q = T.rankQuote('weapon', 1, 60);
  const feeWant = Math.ceil((mhOf('weapon', 1) * (1000 - D.kitSharePm) * 16365) / 1000000), kitsWant = Math.ceil((mhOf('weapon', 1) * D.kitSharePm) / (1000 * D.kitHoursPm));
  if (!q || q.fee !== feeWant || q.kits !== kitsWant) out.push('TS-2 weapon rank 1 at item Level 60 quotes ' + JSON.stringify(q) + ', want ' + feeWant + ' gold and ' + kitsWant + ' kits');
  const full = Object.keys(W).reduce((a, s) => a + [1, 2, 3, 4, 5].reduce((b, r) => b + T.rankMilliHours(s, r), 0), 0);
  if (!(full >= D.hoursPm * slotsN && full <= D.hoursPm * slotsN + 5 * slotsN)) out.push('TS-2 a whole kit at 5 is ' + full + ' milli-hours, want hoursPm a slot, ' + D.hoursPm * slotsN);
  const seatWant = Math.ceil(((mhOf('weapon', 1) + mhOf('weapon', 2)) * D.carryPm * 19199) / 1000000);
  if (T.seatPrice('weapon', 2, 100) !== seatWant) out.push('TS-2 re-seating weapon ranks 1-2 at item Level 100 costs ' + T.seatPrice('weapon', 2, 100) + ', want ' + seatWant);
  if (T.rankQuote('weapon', 6, 60) !== null || T.rankQuote('nose', 1, 60) !== null) out.push('TS-2 a rank off the table was quoted');
  /* TS-4: through heroSnapshot, the one builder both paths call */
  const KIT = { weapon: 'iron_sword', helmet: 'iron_helm', body: 'iron_platebody' };
  const { eq, setBonus, profile } = member.loadoutOf(KIT, ITEMS);
  const snap = (temperSteps) => member.heroSnapshot({ skills: { melee: 0, defense: 0 }, levelXp: 0 },
    { eq, equipment: KIT, items: ITEMS, bonus: () => 0, setBonus, profile, temperSteps });
  const bare = snap(null).gearPm;
  if (snap({}).gearPm !== bare) out.push('TS-4 empty ranks moved the gear part');
  if (snap({ weapon: 2, body: 1 }).gearPm !== bare + D.ilPerRank * (2 * W.weapon + W.body)) out.push('TS-4 seated ranks add ' + (snap({ weapon: 2, body: 1 }).gearPm - bare) + ', want ' + D.ilPerRank * (2 * W.weapon + W.body));
  if (snap({ boots: 5 }).gearPm !== bare) out.push('TS-4 a rank on an empty slot added to the gear part');
  if (snap({ weapon: 9 }).gearPm !== bare + 5 * D.ilPerRank * W.weapon) out.push('TS-4 a rank past 5 counted');
  /* TS-4 KEPT PARTS: a member's context keeps what the worn set alone decides (worn-effects.js wornPartsOf). Every change of the set, its ranks or
     its rarities must be read at once: one context changed step by step, its loadout kept while the set is, answers what a new one answers each time. */
  {
    const st = { skills: { melee: 5e4, defense: 5e4 }, levelXp: 2e5 }, ctx = (equipment, temperSteps, wornRarity) => ({ ...member.loadoutOf(equipment, ITEMS), equipment, items: ITEMS, bonus: () => 0, temperSteps, wornRarity });
    const held = ctx(KIT, null, null), rare = { weapon: 'rare' };
    const steps = [['the first set', KIT, null, null], ['a shield put on', { ...KIT, shield: 'apprentice_primer' }, null, null], ['the helmet taken off', { weapon: 'iron_sword', body: 'iron_platebody' }, null, null],
      ['ranks seated', KIT, { weapon: 2, body: 1 }, null], ['ranks gone', KIT, null, null], ['Rares worn', KIT, null, rare],
      ['a whetstone put on', { ...KIT, ammo: 'iron_whetstone' }, null, null], ['the last whetstone used', { ...KIT }, null, null]];
    const seen = new Set();
    for (const [name, eqp, ranks, rarity] of steps) {
      const fresh = JSON.stringify(member.heroSnapshot(st, ctx(eqp, ranks, rarity))), kept = JSON.stringify(member.heroSnapshot(st, Object.assign(held, eqp === held.equipment ? { temperSteps: ranks, wornRarity: rarity } : ctx(eqp, ranks, rarity))));
      seen.add(fresh);
      if (kept !== fresh) out.push('TS-4 ' + name + ': the snapshot kept the last set\'s parts, ' + kept + ', want ' + fresh);
    }
    if (seen.size !== steps.length - 2) out.push('TS-4 the kept-parts steps answer ' + seen.size + ' different snapshots, want ' + (steps.length - 2) + ': a step changes nothing');
  }
  const kit = Object.fromEntries(Object.keys(W).map((s) => [s, 'iron_helm']));
  const all5 = Object.fromEntries(Object.keys(W).map((s) => [s, 5]));
  if (danger.gearPartPm(kit, ITEMS, all5) - danger.gearPartPm(kit, ITEMS) !== 5000 * D.ilPerRank) out.push('TS-4 a whole kit at 5 is not five ranks of ilPerRank steps');
  const two = Object.keys(ITEMS).find((id) => ITEMS[id].twoHanded === true && ITEMS[id].slot === 'weapon' && ITEMS[id].reqLv > 1);
  if (two && danger.gearPartPm({ weapon: two }, ITEMS, { weapon: 1 }) - danger.gearPartPm({ weapon: two }, ITEMS) !== D.ilPerRank * (W.weapon + W.shield)) out.push('TS-4 a two-handed weapon does not carry its rank on both weights');
  /* TS-5 */
  const ids = Object.keys(traits.TRAITS);
  const a = ids[0], b = ids.find((id) => traits.TRAITS[id].slot === traits.TRAITS[a].slot && traits.TRAITS[id].key !== traits.TRAITS[a].key) || ids[1];
  const from = { slot: 'weapon', tier: 3, traits: [{ id: a, rank: 1 }] };
  /* the fee is CARRY.hoursPerStepPm / 1000 hours of wage a step (the data's dial: 500 until lane/loot-choices 2026-12-12 set it to 650,
     inside its 300 to 1000 band), at item Level 80's wage of 17,726 gold an hour */
  const pm = dd.CARRY.hoursPerStepPm, feeOf = (steps) => Math.ceil((steps * pm * 17726) / 1000);
  if (!(Number.isInteger(pm) && pm >= 300 && pm <= 1000)) out.push('TS-5 the carry fee dial hoursPerStepPm ' + pm + ' is outside its 300 to 1000 band');
  /* a carried Trait grows (lane/carry-rank 2026-12-20): rank 1 onto item Level 80 lands at rank 3, at rank 3's steps and parts, and 1.5 hours
     and 2 parts more for each of the two ranks gained; a rank is never lost, and one that does not grow pays its own rank alone */
  const q1 = C.carryQuote(from, { slot: 'weapon', tier: 4, traits: [], itemLevel: 80 });
  if (!q1.ok || q1.traits[0].rank !== 3 || q1.gained !== 2 || q1.steps !== 10 || q1.parts[traits.TRAITS[a].source] !== 9 || q1.fee !== feeOf(10) + 2 * 26589) out.push('TS-5 a rank 1 carry onto item Level 80 quotes ' + JSON.stringify(q1));
  for (const [rank, il, want] of [[1, 39, 1], [1, 40, 2], [1, 79, 2], [2, 20, 2], [3, 0, 3]]) {
    const q = C.carryQuote({ slot: 'weapon', tier: 0, traits: [{ id: a, rank }] }, { slot: 'weapon', tier: 4, traits: [], itemLevel: il });
    if (!q.ok || q.traits[0].rank !== want || q.gained !== want - rank) out.push('TS-5 rank ' + rank + ' onto item Level ' + il + ' lands at ' + JSON.stringify(q.traits) + ', want rank ' + want);
  }
  /* a Trait that adds nothing past rank I (gear-steps.js traitSizes `top`) is carried, and paid for, at rank I */
  const flat = C.carryQuote({ slot: 'boots', tier: 0, traits: [{ id: 'cracked_ore', rank: 1 }] }, { slot: 'boots', tier: 4, traits: [], itemLevel: 160 });
  if (!flat.ok || flat.traits[0].rank !== 1 || flat.gained !== 0) out.push('TS-5 Cracked Ore onto item Level 160 is ' + JSON.stringify(flat));
  const q2 = C.carryQuote({ slot: 'weapon', tier: 3, traits: [{ id: a, rank: 3 }, { id: b, rank: 3 }] }, { slot: 'weapon', tier: 3, traits: [], itemLevel: 80 });
  const parts2 = Object.values(q2.parts || {}).reduce((x, y) => x + y, 0);
  if (!q2.ok || q2.steps !== 20 || parts2 !== 10 || q2.fee !== feeOf(20)) out.push('TS-5 a Very Rare\'s two rank 3 Traits quote ' + JSON.stringify(q2) + ', want both, 10 parts, ' + (20 * pm / 1000) + ' h');
  const refuse = [[{ ...from, tier: 3 }, { slot: 'weapon', tier: 2, traits: [] }, 'lower_tier'], [from, { slot: 'body', tier: 3, traits: [] }, 'wrong_slot'],
    [from, { slot: 'weapon', tier: 3, traits: [{ id: b, rank: 1 }] }, 'not_plain'], [{ ...from, signature: true }, { slot: 'weapon', tier: 3, traits: [] }, 'signature'],
    [from, { slot: 'weapon', tier: 3, traits: [], escrow: true }, 'escrowed'], [{ ...from, traits: [] }, { slot: 'weapon', tier: 3, traits: [] }, 'no_trait']];
  for (const [f, to, why] of refuse) { const r = C.carryQuote(f, to); if (r.ok || r.why !== why) out.push('TS-5 want ' + why + ', got ' + JSON.stringify(r)); }
  /* TS-6 */
  /* Cobalt's and Wolfram's kits (bands 7 and 8, 09 4.16) answer at 140 and 160; nothing past Wolfram (180) */
  const kitAt = [0, 19, 20, 45, 60, 80, 100, 119, 120, 140, 160, 180].map((l) => TR.temperKitAt(l)).join();
  if (kitAt !== ',,temper_salts,fine_temper_salts,mithril_temper_salts,rune_temper_salts,ember_temper_salts,ember_temper_salts,dawn_temper_salts,cobalt_temper_salts,wolfram_temper_salts,') out.push('TS-6 the kits by item Level read ' + kitAt);
  const named = new Set(TRD.KIT_RECIPES.filter((r) => r.kind === 'temper_kit').map((r) => r.band));
  TD.TEMPER_KITS.forEach((id, band) => { if (id && !named.has(band)) out.push('TS-6 the band ' + band + ' kit ' + id + ' is no named recipe'); });
  if (!TR.temperKitAt(TD.TEMPER_STEPS.rankEvery)) out.push('TS-6 rank 1 opens where no kit is named');
  if (!Number.isInteger(q.kits) || q.kits < 1) out.push('TS-6 a rank quotes ' + q.kits + ' kits');
  /* TS-7 */
  const nine = Object.fromEntries(Object.keys(W).map((s) => [s, 9]));
  if (danger.gearPartPm(kit, ITEMS, nine) - danger.gearPartPm(kit, ITEMS) !== 5000 * D.ilPerRank) out.push('TS-7 a forged rank 9 on every slot is past rank 5');
  const d0 = AM.defenseGearPm(kit, ITEMS), d5 = AM.defenseGearPm(kit, ITEMS, all5), d9 = AM.defenseGearPm(kit, ITEMS, nine);
  if (d5.armorPm - d0.armorPm !== 5000 * D.ilPerRank || d5.wardPm - d0.wardPm !== 5000 * D.ilPerRank || d9.armorPm !== d5.armorPm) out.push('TS-7 Temper 5 moves armor ' + (d5.armorPm - d0.armorPm) + ' and ward ' + (d5.wardPm - d0.wardPm) + ', want five ranks of ilPerRank each, never more');
  /* TS-8: THE FIRST RANK REACHES THE BLOW (systems audit item 16: whole-step rounding hid it, so 20,000 gold bought nothing), on any one slot
     too, and a Level firstAt party's salts are not ten Smithing Levels past it */
  if (!(AM.ratioAt(0.1) > AM.ratioAt(0)) || AM.ratioAt(3) !== AM.ratioOf(3) || !(AM.ratioAt(-0.5) < 1 && AM.ratioAt(-0.5) > AM.ratioOf(-1))) out.push('TS-8 a part of a step moves nothing');
  const blowAt = (temper) => {
    const inst = { ground: { id: 'warrens' }, world: { risk: 'steady' } }, u = { heroLv: 40, gearPm: danger.gearPartPm(kit, ITEMS, temper) }, trace = {};
    AM.blowAmount(inst, { source: { ...u, side: 'hero', kind: 'hero' }, target: { side: 'mon', kind: 'monster' }, mean: 1000, el: 1000, critMult: 1, rng: { int: () => 1000 }, trace });
    return trace.ratio;
  };
  const rung1 = Object.fromEntries(Object.keys(W).map((s) => [s, 1]));
  if (!(blowAt(rung1) > blowAt(null)) || !(blowAt({ boots: 1 }) > blowAt(null))) out.push('TS-8 a first rank never reaches the blow: ' + [blowAt(null), blowAt({ boots: 1 }), blowAt(rung1)]);
  if (TRD.recipeLevel('temper_kit', 1) > TD.TEMPER_STEPS.firstAt) out.push('TS-8 the first salts open at Smithing ' + TRD.recipeLevel('temper_kit', 1) + ', past Level ' + TD.TEMPER_STEPS.firstAt);
  const left = Object.keys(TD).filter((k) => !['TEMPER_STEPS', 'TEMPER_KITS', 'TEMPER_KIT_NEW'].includes(k));
  if (left.length) out.push('TS-7 src/data/temper.js still exports the old rungs: ' + left.join(', '));
  return out;
}

const MUTANTS = [
  ['a blow reads whole steps again', 'src/core/hunt/amount.js', '  return f ? ratioOf(n) * (1 + (f / 1000) * (S - 1)) : ratioOf(n);', '  return ratioOf(steps);'],
  ['the first salts open at Smithing 21', 'src/data/trades.js', "budget: 'temperKit', opens: 2,", "budget: 'temperKit', opens: 3,"],
  ['ranks open every 40 Levels', 'src/core/temper-steps.js', 'return L < T.firstAt ? 0 : Math.min(T.ranks, Math.max(1, Math.floor(L / T.rankEvery)));', 'return L < T.firstAt ? 0 : Math.min(T.ranks, Math.max(1, Math.floor(L / 40)));'],
  ['the fee is the whole price', 'src/core/temper-steps.js', 'fee: Math.ceil((mh * (1000 - T.kitSharePm) * w) / 1000000),', 'fee: Math.ceil((mh * 1000 * w) / 1000000),'],
  ['slot weights ignored in the price', 'src/core/temper-steps.js', 'return Math.ceil((T.hoursPm * SLOTS.length * GEAR_STEPS.slotPm[slot] * r) / (1000 * RANK_SUM));', 'return Math.ceil((T.hoursPm * r) / RANK_SUM);'],
  ['the re-seat costs the whole ranks', 'src/core/temper-steps.js', 'Math.ceil((mh * T.carryPm * wage(whole(itemLevel) || 1)) / 1000000)', 'Math.ceil((mh * 1000 * wage(whole(itemLevel) || 1)) / 1000000)'],
  ['the gear part reads no Temper', 'src/core/hunt/danger.js', 'il + plus(slot) + temperLevelsOn(temperSteps, slot) : 0; };', 'il + plus(slot) : 0; };'],
  ['an empty slot takes its rank', 'src/core/hunt/danger.js', 'il + plus(slot) + temperLevelsOn(temperSteps, slot) : 0; };', 'il + plus(slot) + temperLevelsOn(temperSteps, slot) : temperLevelsOn(temperSteps, slot); };'],
  ['the snapshot drops the ranks', 'src/core/worn-effects.js', 'itemsPm: gearPartPm(equipment, items, c.temperSteps, c.wornRarity)', 'itemsPm: gearPartPm(equipment, items, null, c.wornRarity)'],
  ['the snapshot keeps the last set', 'src/core/worn-effects.js', 'kept && kept.equipment === c.equipment && kept.eq === c.eq && kept.profile === c.profile && ', 'kept && '],
  ['the snapshot keeps the last ranks', 'src/core/worn-effects.js', ' && kept.temperSteps === c.temperSteps', ''],
  ['the snapshot keeps the last rarities', 'src/core/worn-effects.js', ' && kept.wornRarity === c.wornRarity', ''],
  ['a rank past 5 counts', 'src/core/temper-steps.js', 'return temperSteps && own(temperSteps, slot) ? Math.min(T.ranks, whole(temperSteps[slot])) * T.ilPerRank : 0;', 'return temperSteps && own(temperSteps, slot) ? whole(temperSteps[slot]) * T.ilPerRank : 0;'],
  ['carry onto a lower tier', 'src/core/carry-over.js', "t.tier - f.tier < GEAR_STEPS.carryOver.tierMin) return { ok: false, why: 'lower_tier' };", "t.tier - f.tier < -9) return { ok: false, why: 'lower_tier' };"],
  ['carry onto a piece with a Trait', 'src/core/carry-over.js', "if (Array.isArray(t.traits) && t.traits.length > 0) return { ok: false, why: 'not_plain' };", ''],
  ['a Very Rare carries one Trait', 'src/core/carry-over.js', '  for (const tr of traits) {', '  for (const tr of traits.slice(0, 1)) {'],
  ['the carry fee ignores its dial', 'src/core/carry-over.js', 'Math.ceil((s * CARRY.hoursPerStepPm * wage(', 'Math.ceil((s * 500 * wage('],
  ['the carry fee ignores the new base\'s Level', 'src/core/carry-over.js', 'wage(Math.max(1, Math.floor(Number(itemLevel) || 1)))', 'wage(60)'],
  ['a carried Trait never grows', 'src/core/carry-over.js', 'Math.max(was, Math.min(rankHeldAt(t.itemLevel), traitSizeOf(row).top || GEAR_STEPS.traitSteps.length))', 'was'],
  ['a carry lowers a rank', 'src/core/carry-over.js', 'Math.max(was, Math.min(rankHeldAt(t.itemLevel), traitSizeOf(row).top || GEAR_STEPS.traitSteps.length))', 'rankHeldAt(t.itemLevel)'],
  ['a Trait at its most is charged for more ranks', 'src/core/carry-over.js', 'traitSizeOf(row).top || GEAR_STEPS', 'GEAR_STEPS'],
  ['a rank gained costs no gold', 'src/core/carry-over.js', ' + raiseFee(gained, t.itemLevel)', ''],
  ['the parts ignore rank', 'src/core/carry-over.js', 'CARRY.partsBase + rank;', 'CARRY.partsBase + 1;'],
  ['a rank takes the kit of the band below', 'src/core/trades.js', "export const temperKitAt = (itemLevel) => faceOf('temper_kit', bandOf(itemLevel));", "export const temperKitAt = (itemLevel) => faceOf('temper_kit', Math.max(0, bandOf(itemLevel) - 1));"],
  ['the defense part reads no Temper', 'src/core/hunt/amount.js', '    const il = itemLevelOf(it) + temperLevelsOn(temperSteps, slot) +', '    const il = itemLevelOf(it) +'],
  ['a forged rank counts past 5 on the defense part', 'src/core/temper-steps.js', 'return temperSteps && own(temperSteps, slot) ? Math.min(T.ranks, whole(temperSteps[slot])) * T.ilPerRank : 0;', 'return temperSteps && own(temperSteps, slot) ? Math.min(9, whole(temperSteps[slot])) * T.ilPerRank : 0;'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/temper-steps.mjs', pure, mutants: MUTANTS,
  green: 'ranks by Level, prices, the seat, the gear part both paths read, carry-over, the kit by band and the cap on a full kit all hold' });
