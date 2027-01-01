#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/item-details.mjs — THE ITEM DETAILS WINDOW'S OWN RULES (?ui=iron; approved 2026-12-22). The window on screen is
// tests/alpha-windows-inventory.mjs AW-141; this holds what it computes.
//
//   node tests/item-details.mjs             the guard
//   node tests/item-details.mjs --selftest  each check goes red on a planted defect
//
//   ID-1  the verdict: more of what the hero's role uses and none of it lost is an Upgrade, some lost a Trade-off, only lost a Downgrade,
//         a set that changes the role a Different Build, too low a Level Cannot Equip, the same piece Same Stats; a Whetstone and arrows by
//         the damage the fight gives them against the ammo loaded (H95, G1); a bonus against a monster type as the catalogue line says it (G2);
//         a one-handed weapon for a two-handed one leaves a hand empty, so it is never an Upgrade (G13)
//   ID-2  one hero of four is Recommended, the one it does most for, and never a hero it is not an Upgrade for
//   ID-3  a Trait lifts the verdict only of a hero who can use it, a Signature of one whose weapon plays its moves and rune spells (G4)
//   ID-8  a Trait names the Traits of its key as ones it never stacks with, open grounds only, and what this hero wears of them, or a party-wide one of another hero;
//         the piece it would replace is no clash
//   ID-4  a ring is read against an empty finger first, then the weaker of the two
//   ID-5  the window stands left of the Inventory, else right of it, clear of the party's cards and other windows, and over it only with room on
//         neither side; it never leaves the World
//   ID-6  every line is written in three languages, and Strength of each kind says where it counts (G9)
//   ID-7  a piece put on is never swapped for its neighbor in the bag: the window follows it to its slot once it is there, and shuts while it is
//         on its way in a hunt or on another hero; a piece sold still hands over to the next one
//   ID-9  a hero is led to its own role's armor in every role and slot: Equip Upgrades never puts another role's piece over it, a Rare whose Trait
//         does nothing for the hero never keeps it off, and Item Details and the Hunt Report light no Equip for such a piece
//   ID-10 a jewelry perk a swap would cost is named first, in red, and never read as an Upgrade: every ring, necklace and pair of earrings, every role
//   ID-11 a Rare's Defense is said as the fight counts it, its rarity's item Levels in it, on its card, in every comparison and in the worn set's sum: never under a Fine piece
//         of its tier it beats (2026-12-25: a Rare Iron Platebody read "−2 Defense" beside one). What a rarity does not move in a fight reads as its base's
//   ID-12  a damage or defense meal says what a hunt really gives for it (amount.js mealPct), a defense meal as less Damage Taken
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | Item Details - its verdicts, its place and its words
// ci-run: node tests/item-details.mjs
// ci-run: node tools/mutant-gate.mjs node tests/item-details.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import * as Verdicts from '../src/shell/item-verdicts.js';
import * as Names from '../src/shell/stat-names.js';
import * as Place from '../src/shell/windows/inventory/item-place.js';
import * as Facts from '../src/shell/windows/inventory/item-facts.js';
import { compare, roleOfSet, statLines } from '../src/shell/bag-model.js';
import { wornSum } from '../src/shell/windows/inventory/iron-sums.js';
import { upgradePlan } from '../src/shell/upgrade-plan.js';
import { heroSnapshot, loadoutOf } from '../src/core/member.js';
import { ITEMS } from '../src/data/items.js';
import { lendBuffs } from './_lent-buffs.mjs';
import { mealPct } from '../src/core/hunt/amount.js';
import { TRAITS } from '../src/data/traits.js';
import { baseOfCut } from '../src/data/gear-cuts.js';
import { fixedTraitsOf } from '../src/data/danger.js';
import { ARMOUR_SLOTS, ARMOUR_WEIGHT } from '../src/data/core-model.js';
import { WEIGHT_FOR_ROLE } from '../src/data/hunt-roles.js';
import { dressWeight, pickUpgrades, pieceStepsPm, plainStepsPm, traitHelps } from '../src/core/upgrade-pick.js';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';
import { DETAILS_TEXT } from '../src/data/text/details.js';
import { DETAILS as PT } from '../src/data/text/pt-BR/details.js';
import { DETAILS as PL } from '../src/data/text/pl-PL/details.js';

const hero = (slot, eq, level = 64) => ({ cs: {}, slot, name: 'H' + slot, level, skills: {}, eq, pieces: {}, role: roleOfSet(eq) });
const melee = { weapon: 'steel_sword', body: 'steel_platebody', helmet: 'steel_helm', boots: 'steel_boots' };
const TOP = { left: 1019, right: 1899, top: 75, bottom: 549 };
const party = { left: 21, right: 281, top: 75, bottom: 420 };

/** Every finding as "RULE words"; `o` swaps in a planted defect. */
export function checks(o = {}) {
  const V = { ...Verdicts, ...o }, P = { ...Place, ...o }, pl = o.pl || PL, bad = [];
  const must = (rule, ok, say) => { if (!ok) bad.push(rule + ' ' + say); };
  const of = (id, h) => V.verdictFor(V.itemOf(id), h).verdict;
  /* ID-1 */
  const m = hero(0, melee);
  const want = [['mithril_sword', 'upgrade'], ['bronze_sword', 'downgrade'], ['mithril_sword_true', 'tradeoff'], ['maple_bow', 'build'], ['rune_sword', 'cannot'], ['steel_helm', 'same']];
  const wear = Object.assign({}, m, { eq: Object.assign({}, melee, { weapon: 'mithril_sword' }) });
  for (const [id, v] of want) { const got = of(id, id === 'mithril_sword_true' ? wear : m); must('ID-1', got === v, id + ' reads ' + got + ', not ' + v); }
  /* a hero with no weapon on keeps the role the server says: its armor is no Different Build, while a shield that takes its weapon off still is one */
  const unarmed = { ...hero(0, { helmet: 'steel_helm' }), role: 'tank' }, off = { ...hero(0, { weapon: 'stone_maul' }) };
  must('ID-1', of('steel_platelegs', unarmed) === 'upgrade' && of('coppercap_shield', off) === 'build', 'legs for a hero with no weapon read ' + of('steel_platelegs', unarmed) + ', a shield over a two-handed weapon ' + of('coppercap_shield', off));
  const ammoOf = (id, eq) => { const r = V.verdictFor(V.itemOf(id), hero(0, eq)); return r.verdict + ' ' + r.changes.filter((c) => c.main).map((c) => c.key + c.delta).join(); };
  const bow = { weapon: 'maple_bow' };
  for (const [id, eq, v] of [['coarse_whetstone', melee, 'same '], ['iron_whetstone', melee, 'upgrade damage0.0141'], ['coarse_whetstone', Object.assign({ ammo: 'iron_whetstone' }, melee), 'downgrade damage-0.0141'], ['iron_whetstone', Object.assign({ ammo: 'iron_whetstone' }, melee), 'worn '],
    ['rune_arrows', Object.assign({ ammo: 'mithril_arrows' }, bow), 'upgrade damage0.011'], ['iron_arrows', Object.assign({ ammo: 'mithril_arrows' }, bow), 'downgrade damage-0.0287'], ['coarse_whetstone', bow, 'cannot ']]) { const got = ammoOf(id, eq); must('ID-1', got === v, id + ' over ' + (eq.ammo || 'nothing') + ' reads "' + got + '", not "' + v + '"'); }
  const bane = V.verdictFor(V.itemOf('bramble_blade'), m).changes.find((c) => c.key.startsWith('bane.')), line = statLines('bramble_blade').find((s) => s.key.startsWith('bane.'));
  must('ID-1', bane && line && bane.key === line.key && Math.abs(bane.delta - line.value) < 1e-9, 'Bramble Blade: a hero\'s row says ' + JSON.stringify(bane) + ', the piece ' + JSON.stringify(line));
  /* five pieces of a tier are a set (G5): the sixth slot's better piece keeps it, one in the set's place breaks it */
  const five = { weapon: 'steel_sword', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', gloves: 'steel_gauntlets' };
  const broke = V.verdictFor(V.itemOf('mithril_helm'), hero(0, five)), crit = broke.changes.find((c) => c.key === 'critB');
  must('ID-1', broke.verdict === 'tradeoff' && crit && crit.delta < -0.02, 'a piece that breaks the set reads ' + broke.verdict + ' ' + JSON.stringify(broke.changes));
  const hands = [['oak_crossbow', { weapon: 'longbow' }, 'downgrade', false], ['iron_sword', { weapon: 'stone_maul' }, 'tradeoff', true], ['iron_sword', { weapon: 'bronze_sword' }, 'upgrade', false], ['maple_bow', { weapon: 'longbow' }, 'upgrade', false]];
  for (const [id, eq, v, freed] of hands) { const r = V.verdictFor(V.itemOf(id), hero(0, eq)); must('ID-1', r.verdict === v && r.freed === freed, id + ' over ' + eq.weapon + ' reads ' + r.verdict + ', off-hand ' + (r.freed ? 'empty' : 'as it was')); }
  /* the first weapon a player buys is an Upgrade for the kind it is, Spirit Blades' Magic numbers read from the front row too (first-hour reviews 2026-12-29: 21,000 gp, No Difference) */
  for (const kind of ['sword', 'hatchets', 'warhammer', 'scythe', 'javelin', 'spirit_blades', 'grimoire', 'wand', 'staff', 'bow']) {
    const real = { grimoire: 'oak_grimoire', wand: 'oak_wand', staff: 'oak_staff', bow: 'longbow' }[kind] || 'iron_' + kind, old = 'practice_' + (kind === 'warhammer' ? 'club' : kind);
    must('ID-1', ITEMS[real] && ITEMS[old] && of(real, hero(0, { weapon: old }, 10)) === 'upgrade', real + ' over ' + old + ' reads ' + (ITEMS[real] && ITEMS[old] ? of(real, hero(0, { weapon: old }, 10)) : 'nothing: no such item'));
  }
  /* a Catacombs helmet's Damage and Healing is a number of every role: the plain helm a tier up gives it away, so it is no plain Upgrade (gear check 2026-12-23 G18) */
  const cap = V.verdictFor(V.itemOf('rune_helm'), hero(0, Object.assign({}, melee, { helmet: 'cranemans_helm' }), 85)), might = cap.changes.find((c) => c.key === 'mightPm');
  must('ID-1', cap.verdict === 'tradeoff' && might && might.delta === -15 && might.main, 'a Rune Helm over a Craneman\'s Helm reads ' + cap.verdict + ' ' + JSON.stringify(cap.changes));
  must('ID-1', !Facts.isWorn('carved_fire_rune') && Facts.isWorn('iron_arrows') && Facts.isWorn('steel_helm'), 'a rune is offered to be put on, or arrows are not');
  /* ID-2 */
  const four = [hero(0, Object.assign({}, melee, { helmet: 'mithril_helm' })), hero(1, melee), hero(2, Object.assign({}, melee, { helmet: null })), hero(3, melee, 10)];
  const rows = V.verdictsFor(V.itemOf('mithril_helm'), four), best = rows.filter((r) => r.verdict === 'best');
  must('ID-2', best.length === 1 && best[0].hero.slot === 2, 'Recommended is ' + JSON.stringify(rows.map((r) => r.verdict)));
  /* a Signature the hero's weapon cannot play is never Recommended: its numbers read as an Upgrade, and the healer who plays it is the one (played 2026-12-25) */
  const sigRows = (...eqs) => (o.verdictsFor || Verdicts.verdictsFor)(V.itemOf({ id: 's', base: 'spidereye_studs', il: 70, signature: 'riverstone_earrings', traits: [] }), eqs.map((eq, i) => hero(i, eq, 99))).map((r) => r.verdict).join();
  const hammer = { weapon: 'steel_warhammer' }, alone = sigRows(hammer), pair = sigRows(hammer, { weapon: 'maple_staff' });
  must('ID-2', alone === 'upgrade' && pair === 'upgrade,best', 'Riverstone Earrings read ' + alone + ' for a hammer hero, ' + pair + ' beside a healer');
  /* ID-3 */
  const rare = (use) => ({ id: 'p', base: 'mithril_helm', il: 60, signature: null, traits: [{ id: use, rank: 2 }] });
  const worn = four[0], arc = V.verdictFor(V.itemOf(rare('goaded')), worn), heal = V.verdictFor(V.itemOf(rare('long_rite')), worn);
  must('ID-3', arc.verdict === 'upgrade', 'a damage Trait on the same helm reads ' + arc.verdict + ' for a melee hero');
  must('ID-3', heal.verdict === 'same', 'a healing Trait reads ' + heal.verdict + ' for a melee hero');
  /* the plain item over a worn Rare of it is a swap that loses the Trait (G11, 1716-plain-over-rare.sql), as the Rare over the plain one is a gain; a plain copy is no press */
  const twin = V.verdictFor(V.itemOf('mithril_helm'), Object.assign({}, worn, { pieces: { helmet: rare('goaded') } }));
  const copy = V.verdictFor(V.itemOf('mithril_helm'), worn);
  must('ID-3', twin.copy === false && twin.verdict === 'downgrade' && arc.copy === false && copy.copy === true, 'Equip: plain over its Rare ' + !twin.copy + ' (' + twin.verdict + '), Rare over plain ' + !arc.copy + ', plain over plain ' + !copy.copy);
  /* a Signature helps whoever's weapon plays its moves and runes (G4) */
  const sigOn = (sig, base, eq) => { const r = V.verdictFor(V.itemOf({ id: 's', base, il: 70, signature: sig, traits: [] }), hero(0, eq, 99)); return r.gain.some((x) => x.signature && x.used); };
  const tank = { weapon: 'steel_sword', shield: 'mithril_faced_shield' }, mage = { weapon: 'maple_wand' }, healer = { weapon: 'maple_staff' }, axes = { weapon: 'practice_hatchets' };
  for (const [sig, base, eq, who, on] of [['riverstone_earrings', 'spidereye_studs', healer, 'healer', true], ['riverstone_earrings', 'spidereye_studs', tank, 'tank', false], ['riverstone_earrings', 'spidereye_studs', mage, 'mage', false],
    ['grave_guards_mail', 'mithril_platebody', tank, 'tank', true], ['grave_guards_mail', 'mithril_platebody', mage, 'mage', true], ['grave_guards_mail', 'mithril_platebody', axes, 'hatchet hero', false],
    ['pikemans_gauntlets', 'mithril_gauntlets', tank, 'tank', true], ['pikemans_gauntlets', 'mithril_gauntlets', axes, 'hatchet hero', false], ['stokers_ring', 'ruby_signet', mage, 'mage', true], ['stokers_ring', 'ruby_signet', bow, 'ranger', false],
    ['slake_waders', 'steel_boots', bow, 'ranger', true], ['bannermans_pavise', 'coppercap_shield', { weapon: 'steel_sword', shield: 'mithril_faced_shield' }, 'tank', true],
    ['bannermans_pavise', 'coppercap_shield', { weapon: 'iron_javelin', shield: 'mithril_faced_shield' }, 'javelin hero', true],
    ['ledgehide_breeches', 'mithril_platelegs', { weapon: 'steel_spirit_blades' }, 'Spirit Blades hero', true], ['ledgehide_breeches', 'mithril_platelegs', tank, 'tank', false], ['ledgehide_breeches', 'mithril_platelegs', { weapon: 'iron_javelin', shield: 'mithril_faced_shield' }, 'javelin hero', true], ['quarry_chain', 'ruby_signet', mage, 'mage', true]]) must('ID-3', sigOn(sig, base, eq) === on, sig + ' reads as ' + (on ? 'no ' : '') + 'help for a ' + who);
  /* a rule that names an ability holds for each weapon's own in that place (abilities.js isMove), and one of several is enough (review 2026-12-24: six Signatures read as unused on weapons that play them) */
  const sword = { weapon: 'steel_sword' }, xbow = { weapon: 'maple_crossbow' };
  for (const [sig, base, eq, who, on] of [['kobold_idol', 'ruby_signet', sword, 'sword hero', true], ['charred_sabre', 'steel_sword', sword, 'sword hero', true], ['pikemans_gauntlets', 'mithril_gauntlets', sword, 'sword hero', true], ['barrow_knights_blade', 'steel_sword', sword, 'sword hero', true],
    ['barrow_knights_blade', 'steel_sword', tank, 'tank', true], ['fleshers_strop', 'ruby_signet', xbow, 'crossbow hero', true], ['ferry_pennies', 'ruby_signet', axes, 'hatchet hero', true], ['ferry_pennies', 'ruby_signet', healer, 'healer', true], ['ferry_pennies', 'ruby_signet', mage, 'mage', false],
    ['kobold_idol', 'ruby_signet', axes, 'hatchet hero', false], ['fleshers_strop', 'ruby_signet', tank, 'tank', false]]) must('ID-3', sigOn(sig, base, eq) === on, sig + ' reads as ' + (on ? 'no ' : '') + 'help for a ' + who);
  /* ID-4 */
  const ring = V.itemOf('ruby_signet'), one = V.slotFor(ring, hero(0, Object.assign({ ring1: 'ruby_signet' }, melee))), two = V.slotFor(ring, hero(0, Object.assign({ ring1: 'ruby_signet', ring2: 'copper_ring' }, melee)));
  must('ID-4', one === 'ring2' && two === 'ring2', 'a second ring goes to ' + one + ', a third to ' + two);
  /* ID-5 */
  const at = (f, blocks, hi = 1912) => P.placePane(f, blocks, 8, hi, 484);
  const free = at(TOP, [party]);
  must('ID-5', free.side === 'left' && free.width === 484 && free.x + free.width < TOP.left && free.x > party.right, 'at 1920: ' + JSON.stringify(free));
  const docked = at({ left: 21, right: 901, top: 75, bottom: 549 }, []);
  must('ID-5', docked.side === 'right' && docked.x > 901, 'left-docked: ' + JSON.stringify(docked));
  const hunt = at({ left: 629, right: 1345, top: 161, bottom: 539 }, [Object.assign({}, party, { right: 181 })], 1358);
  must('ID-5', hunt.side === 'left' && hunt.width === 440 && hunt.x === 185, 'a hunt at 1366: ' + JSON.stringify(hunt));
  const none = at({ left: 171, right: 640, top: 75, bottom: 605 }, [{ left: 650, right: 1345, top: 75, bottom: 585 }], 1358);
  must('ID-5', none.side === 'over' && none.x === 171 && none.width === 469, 'beside Storage: ' + JSON.stringify(none));
  /* Open Chat, over a window that reaches down to Chat's foot: under the window beside the action bar, never on its frame (hunting review H140) */
  const chat = { left: 24, right: 384, top: 420, bottom: 606 }, press = { w: 107, h: 34 }, bar = { left: 197, right: 1168, top: 617, bottom: 748 };
  const spots = [[535, chat], [612, chat], [612, { left: 260, right: 620, top: 420, bottom: 606 }], [740, chat]].map(([low, c]) => P.chatPressAt({ left: 12, right: 460, top: 75, bottom: low }, c, press, bar, 768));
  must('ID-5', spots.join() === '572,616,572,572', 'Open Chat stands at ' + spots.join() + ', under a short window, a long one, a long one with Chat over the action bar, and one to the screen\'s foot');
  /* ID-6 */
  const keys = Object.keys(DETAILS_TEXT);
  for (const k of [...V.STAT_KEYS, 'hp', 'mana']) { const told = (o.statTip || Names.statTip)(k); must('ID-6', !!told === /^(range|magic)?str|Plus$/i.test(k), k + (told ? ' says it counts only in ' + told : ' does not say where it counts')); }
  /* every number a piece of gear gives has a name and is read by the verdicts: one without either drew a row with no label (G18) */
  const given = [...new Set(Object.keys(ITEMS).filter((id) => ITEMS[id].slot).flatMap((id) => statLines(id).map((s) => s.key)))];
  const nameless = given.filter((k) => !(o.statName || Names.statName)(k)), unread = given.filter((k) => !/^(resistPm|bane)\./.test(k) && !V.STAT_KEYS.includes(k));
  must('ID-6', !nameless.length && !unread.length, 'no name for ' + nameless.join() + ', not compared: ' + unread.join());
  for (const [lang, w] of [['pt-BR', PT], ['pl-PL', pl]]) { const lost = keys.filter((k) => !w[k]); must('ID-6', !lost.length, lang + ' lacks ' + lost.slice(0, 4).join(', ')); }
  /* ID-7: a Rare hat between two others, on the Rares tab where a free Rare stands (All and Gear hold what the hero carries, 2026-12-31); `gone` is the bag after the press, `eq` and `on` what the viewed hero wears by then */
  const F = { ...Facts, ...o }, pid = (n) => String(n).repeat(8) + '-1111-4111-8111-' + String(n).repeat(12);
  const row = (n, base, slot = null) => ({ id: pid(n), base, rarity: 'rare', il: 5, traits: [], worn: slot && { slot: 0, equip_slot: slot } });
  const after = (worn, eq, slot) => {
    const rows = [row(1, 'steel_helm'), row(2, 'mithril_helm'), row(3, 'maple_bow')], view = { equipment: { helmet: 'steel_helm' }, pieces: { pieces: rows, sell_left: 1, give_left: 1 } };
    const cs = { slot: 0, read: (k) => view[k] }, sc = { tab: 'bag', query: '', piece: pid(2), worn: null, cursor: null, itNext: null };
    const st = { cs, sc, group: 'rares', shown: [], items: [], qty: new Map(), eq: view.equipment };
    F.afterIt(st, F.subjectOf(st), worn);
    view.pieces.pieces = slot === 'gone' ? [rows[0], rows[2]] : [rows[0], row(2, 'mithril_helm', slot), rows[2]];
    st.eq = view.equipment = { helmet: eq };
    F.settleNext(st);
    return sc.worn || sc.piece || sc.cursor || 'shut';
  };
  const HAT = { slot: 'helmet' };
  for (const [what, got, meant] of [['put on in town', after(HAT, 'mithril_helm', 'helmet'), 'helmet'], ['on its way in a hunt', after(HAT, 'steel_helm', 'gone'), 'shut'],
    ['on its way over one of the same base', after(HAT, 'mithril_helm', 'gone'), 'shut'], ['on another hero', after({ slot: null }, 'steel_helm', 'gone'), 'shut'], ['sold', after(null, 'steel_helm', 'gone'), pid(3)]]) {
    must('ID-7', got === meant, 'a Rare ' + what + ' leaves the window on ' + got + ', not ' + meant);
  }
  /* ID-8: a shield of Stand Between beside a ring of Banded Oath, one key; over another shield of the key nothing clashes */
  const relic = (base, id, worn = null) => V.itemOf({ id: base, base, rarity: 'rare', il: 5, traits: [{ id, rank: 1 }], signature: null }, worn);
  const wears = (slot, eq, pieces) => Object.assign(hero(slot, eq), { pieces: Object.fromEntries(Object.entries(pieces).map(([k, id]) => [k, { id: k, base: eq[k], il: 5, traits: [{ id, rank: 1 }], signature: null }])) });
  const clash = (id, item, heroes) => { const rows = heroes.map((h) => V.verdictFor(item, h)), x = V.stackClash(id, item, rows[0], rows); return x ? x.id + ' ' + x.item.id + (x.hero ? ' ' + x.hero.name : '') : null; };
  const shield = relic('bronze_rimmed_shield', 'stand_between'), onRing = { ...melee, ring1: 'copper_ring' }, held = { ...melee, shield: 'bronze_rimmed_shield' };
  for (const [what, got, meant] of [['beside a ring of its kind', clash('stand_between', shield, [wears(0, onRing, { ring1: 'banded_oath' })]), 'banded_oath copper_ring'], ['over a shield of its kind', clash('stand_between', shield, [wears(0, held, { shield: 'stand_between' })]), null],
    ['beside a ring of another kind', clash('stand_between', shield, [wears(0, onRing, { ring1: 'first_bloom' })]), null], ['of a hero\'s own, with a copy on another hero', clash('stand_between', shield, [wears(0, melee, {}), wears(1, onRing, { ring1: 'banded_oath' })]), null],
    ['that counts once a party, with a copy on another hero', clash('banded_oath', relic('copper_ring', 'banded_oath'), [wears(0, melee, {}), wears(1, onRing, { ring1: 'banded_oath' })]), 'banded_oath copper_ring H1']]) must('ID-8', got === meant, 'a Trait ' + what + ' clashes with ' + got + ', not ' + meant);
  const mates = V.stackMates('stand_between'), fresh = V.stackMates('full_wick');
  must('ID-8', mates.includes('banded_oath') && !mates.includes('stand_between') && mates.every((id) => TRAITS[id].key === TRAITS.stand_between.key), 'Stand Between names ' + mates);
  must('ID-8', fresh.includes('low_lamp') && Object.keys(TRAITS).some((id) => TRAITS[id].key === TRAITS.full_wick.key && !Object.hasOwn(OPEN_GROUNDS, TRAITS[id].source)) && !fresh.some((id) => !Object.hasOwn(OPEN_GROUNDS, TRAITS[id].source)), 'Full Wick (which needs a Trait of its key on a ground not open yet) names ' + fresh.join());
  /* the sweep is played for the tree itself and for the mutants that touch it */
  if (o.gear || !Object.keys(o).length) rightGear(V, must);
  if (o.perks || !Object.keys(o).length) perksKept(V, must);
  if (o.rares || !Object.keys(o).length) rareChecks(V, o, must);
  /* ID-12 */
  const meals = Object.keys(LENT_BUFFS);
  for (const id of meals) {
    const b = ITEMS[id].buff, cut = b.type === 'defense', row = (o.effectsOf || Facts.effectsOf)(id, 40).find((x) => x[0] === DETAILS_TEXT['buff_' + b.type]);
    const shown = row ? row[1] : 'nothing', real = mealPct(b.type, b.magnitude), n = Number(shown.replace(/[^\d.]/g, ''));
    must('ID-12', Math.abs(n - real) <= 0.051 && /^\+/.test(shown) !== cut, id + ' says ' + shown + ', a hunt gives ' + (cut ? '-' : '+') + real.toFixed(2) + '%');
  }
  return bad;
}

/* ID-12's meals: no food in the game carries a long buff since 2026-12-27, and the card still says one a row holds, so three lend it here */
const LENT_BUFFS = Object.freeze({ cooked_shark: ['damage', 4, 300000], cooked_swordfish: ['damage', 3, 300000], cooked_frostfin: ['defense', 5, 300000] });
await lendBuffs(ITEMS, LENT_BUFFS);

/* ID-9, one way of fighting a role */
const WAYS = Object.freeze({ tank: { weapon: 'practice_sword', shield: 'practice_shield' }, melee_dps: { weapon: 'practice_hatchets' }, ranger: { weapon: 'practice_bow' }, skirmisher: { weapon: 'practice_javelin', shield: 'practice_shield' }, mage: { weapon: 'practice_wand' }, healer: { weapon: 'practice_staff' } });
/* the plain armor of a slot, by weight, a piece a tier */
const SUITS = ARMOUR_SLOTS.map((slot) => [slot, Object.keys(ITEMS).filter((id) => ITEMS[id].slot === slot && ARMOUR_WEIGHT[ITEMS[id].armourClass] && baseOfCut(id) === id && Number.isInteger(ITEMS[id].tier) && !fixedTraitsOf(id).length && !ITEMS[id].resistPm && !ITEMS[id].effects && !ITEMS[id].awayEffect && !ITEMS[id].mightPm)]);
function rightGear(V, must) {
  const pick = V.pickUpgrades || pickUpgrades, helps = V.traitHelps || traitHelps, rareOf = (base, id, n = 'r') => ({ id: n, base, rarity: 'rare', il: 0, signature: null, traits: [{ id, rank: 1 }] });
  const plan = (eq, bag, pieces = {}, free = [], level = 200, start = false) => pick({ start, equipment: eq, bag: bag.map((id) => ({ id, qty: 1 })), skills: {}, level, pieces, free, chosen: dressWeight(eq), prefer: dressWeight(eq) });
  const on = (p, slot) => { const x = p.picks.find((k) => k.slot === slot); return x ? x.id : null; };
  /* the tank of 2026-12-25, as the server held it: Rare robe legs with a healing Trait on, the platelegs in the bag */
  const apollo = { weapon: 'iron_sword_fine', shield: 'ironbound_shield', helmet: 'bronze_helm_fitted', body: 'iron_platebody_fitted', gloves: 'bronze_gauntlets', boots: 'iron_boots', belt: 'bronze_belt' }, robe = rareOf('apprentice_pants', 'empty_wagon');
  const got = on(plan({ ...apollo, pants: 'apprentice_pants' }, ['iron_platelegs_fitted'], { pants: robe }, [], 21), 'pants');
  must('ID-9', got === 'iron_platelegs_fitted', 'a tank in a Rare robe with a healing Trait is offered ' + got + ', not the Fitted Iron Platelegs in its bag');
  const lead = (eq, bag = []) => { const h = Object.assign(hero(0, eq, 21), { bag: bag.map((id) => ({ id, qty: 1 })) }); const r = V.verdictFor(V.itemOf(robe), h); return V.ledTo(r) || r.verdict === 'upgrade'; };
  must('ID-9', !lead({ ...apollo, pants: 'bronze_platelegs_fine' }), 'a tank is led to a Rare robe over Fine Bronze Platelegs');
  must('ID-9', !lead(apollo, ['iron_platelegs_fitted']), 'a tank with bare legs is led to a Rare robe with platelegs in the bag');
  /* the +Skill a role fights with is never given away at one item Level; a Rare whose Trait is idle gives way to the first
     plain piece whose Item Level passes its own (33 for Iron: a Banded Helm at 30 no longer does, a Steel one at 40 does) */
  const cloak = on(plan({ ...apollo, cape: 'mossback_cloak_defense_1' }, ['mossback_cloak_focus_1']), 'cape'), helm = (id) => on(plan({ ...apollo, helmet: 'iron_helm' }, [id], { helmet: rareOf('iron_helm', 'keepers_carry') }), 'helmet');
  must('ID-9', cloak === null && helm('banded_helm') === null && helm('steel_helm') === 'steel_helm', 'a tank\'s Defense Cloak goes off for ' + cloak + ', and a Rare Iron Helm with a healing Trait gives way to ' + helm('banded_helm') + ' and ' + helm('steel_helm'));
  /* every role, every armor slot, every piece of its own weight against every piece of another */
  let n = 0, outgrown = 0;
  for (const [role, hands] of Object.entries(WAYS)) {
    must('ID-9', roleOfSet(hands) === role, 'the ' + role + ' of this test plays as ' + roleOfSet(hands));
    const own = WEIGHT_FOR_ROLE[role], weigh = (id) => ARMOUR_WEIGHT[ITEMS[id].armourClass];
    for (const [slot, all] of SUITS) {
      const traits = Object.keys(TRAITS).filter((id) => TRAITS[id].slot === slot), idle = traits.find((id) => !helps(id, role)), used = traits.find((id) => helps(id, role));
      for (const mine of all.filter((id) => weigh(id) === own)) for (const other of all.filter((id) => weigh(id) !== own && Math.abs(ITEMS[id].tier - ITEMS[mine].tier) < 2)) {
        n++;
        const say = role + ', ' + slot + ': ' + mine + ' and ' + other + ', ', bare = { ...hands }, wearing = { ...hands, [slot]: mine }, free = used ? [rareOf(other, used)] : [];
        must('ID-9', on(plan(wearing, [other], {}, free), slot) === null, say + 'the other role\'s piece goes on over its own');
        /* ...and a Start (no press) never moves a hero out of its own weight, plain or a Rare with an idle Trait, however much better the other piece (gear counts twice, 2026-12-25) */
        for (const pcs of [{}, ...(idle ? [{ [slot]: rareOf(mine, idle) }] : [])]) must('ID-9', on(plan(wearing, [other], pcs, [], 200, true), slot) === null, say + 'a Start puts the other role\'s piece on');
        must('ID-9', on(plan(bare, [mine, other]), slot) === mine, say + 'a bare slot takes ' + on(plan(bare, [mine, other]), slot));
        const r = V.verdictFor(V.itemOf(used ? rareOf(other, used) : other), hero(0, wearing, 200));
        must('ID-9', r.verdict !== 'upgrade' && !V.ledTo(r), say + 'the other role\'s piece reads ' + r.verdict + ' and is led to');
        if (idle && ITEMS[mine].tier >= ITEMS[other].tier) must('ID-9', on(plan({ ...hands, [slot]: other }, [mine], { [slot]: rareOf(other, idle) }), slot) === mine, say + 'a Rare whose Trait (' + idle + ') does nothing for it stays on');
        /* a Start counts every Trait worn, so the Rare gives way only to a plain piece of more steps than all of it (gear counts twice since 2026-12-25: Item Level 80 over 38 does) */
        const beaten = idle && plainStepsPm(slot, mine) > pieceStepsPm(slot, rareOf(other, idle));
        if (beaten) outgrown++;
        if (idle) must('ID-9', on(plan({ ...hands, [slot]: other }, [mine], { [slot]: rareOf(other, idle) }, [], 200, true), slot) === (beaten ? mine : null), say + 'a Start, with no press, ' + (beaten ? 'leaves a Rare on that the plain piece outgrew' : 'takes the Rare off'));
      }
    }
  }
  must('ID-9', n > 500 && outgrown <= 8, n + ' pairs were read, and ' + outgrown + ' Rares gave way at a Start: only the biggest gear step may do it');
}

/* ID-10 (2026-12-25: a ring that cost a hero Surge read as an Upgrade, with no word of Surge) */
function perksKept(V, must) {
  const say = V.statName || Names.statName, words = V.statText || Names.statText, perksOf = (id) => ITEMS[id].jewelPerks || {};
  let n = 0;
  for (const [role, hands] of Object.entries(WAYS)) for (const slot of ['ring', 'necklace', 'earrings']) {
    const at = slot === 'ring' ? 'ring1' : slot, all = Object.keys(ITEMS).filter((id) => ITEMS[id].slot === slot);
    for (const mine of all) for (const other of all.filter((id) => id !== mine)) {
      const eq = { ...hands, [at]: mine }, r = V.verdictFor(V.itemOf(other), hero(0, eq, 200), at), lost = Object.keys(perksOf(mine)).filter((p) => !(perksOf(other)[p] >= perksOf(mine)[p])), pair = role + ': ' + other + ' over ' + mine + ' ';
      if (slot !== 'ring') must('ID-10', (pickUpgrades({ equipment: eq, bag: [{ id: other, qty: 1 }], skills: {}, level: 200, pieces: {}, free: [] }).picks.length > 0) === (r.verdict === 'upgrade'), pair + 'reads ' + r.verdict + ', and Equip Upgrades says otherwise');
      if (!lost.length) continue;
      n++;
      must('ID-10', r.verdict !== 'upgrade' && lost.every((p) => r.changes.some((c) => c.key === 'perk.' + p && c.main && c.delta < 0)) && r.changes[0].key.startsWith('perk.'), pair + 'reads ' + r.verdict + ', its changes ' + r.changes.map((c) => c.key + c.delta).join());
    }
  }
  must('ID-10', n > 300, 'only ' + n + ' pairs that cost a perk were read');
  const two = V.verdictFor(V.itemOf('banded_signet'), hero(0, { ...WAYS.tank, ring1: 'bellows_ring', ring2: 'bellows_ring' }, 200), 'ring1');
  must('ID-10', !two.changes.some((c) => c.key.startsWith('perk.')), 'a perk the other ring still gives reads as lost');
  must('ID-10', say('perk.surge') + ' ' + words('perk.surge', -0.067) === 'Surge −6.7%', 'a lost Surge is said as ' + say('perk.surge') + ' ' + words('perk.surge', -0.067));
}

/* ID-11 */
function rareChecks(V, o, must) {
  const lines = o.statLines || statLines, stat = (id, p) => Object.fromEntries(lines(id, p).map((s) => [s.key, s.value])), rare = (base, rarity = 'rare') => ({ id: 'r1', base, rarity, traits: [], signature: null });
  /* what the engine makes of one piece, plain or a Rare: its protection, its aim and its critical chance */
  const fight = (slot, id, rarity) => { const equipment = { [slot]: id }, s = heroSnapshot({ skills: { melee: 5e4, defense: 5e4 }, levelXp: 2e5 }, { ...loadoutOf(equipment, ITEMS), equipment, items: ITEMS, bonus: () => 0, wornRarity: rarity ? { [slot]: rarity } : null }); return s; };
  let n = 0;
  for (const id of Object.keys(ITEMS)) {
    const it = ITEMS[id], fine = ITEMS[id + '_fine'];
    if (!fine || !it.slot) continue;
    n++;
    const slot = it.slot === 'ring' ? 'ring1' : it.slot, own = stat(id), as = stat(id, rare(id)), up = stat(id, rare(id, 'very_rare')), a = fight(slot, id), b = fight(slot, id, 'rare');
    must('ID-11', a.acc === b.acc && a.critPm === b.critPm && a.def === b.def && b.armorGearPm > a.armorGearPm, id + ': the fight counts a rarity in another way than its card says');
    for (const k of Object.keys(own)) if (k !== 'defB' || !it.armourClass) must('ID-11', as[k] === own[k], id + ': a Rare\'s ' + k + ' reads ' + as[k] + ', which no fight counts');
    if (it.armourClass) must('ID-11', as.defB >= (stat(id + '_fine').defB || 0) && as.defB > (own.defB || 0) && up.defB >= as.defB, id + ': Defense reads ' + own.defB + ' plain, ' + as.defB + ' Rare, ' + up.defB + ' Very Rare');
  }
  must('ID-11', n > 100, 'only ' + n + ' pieces were read');
  /* the same number in every place that says it */
  const body = 'iron_platebody', p = rare(body), was = ITEMS.iron_platebody_fine.defB, now = stat(body, p).defB, h = hero(0, { ...WAYS.tank, body: 'iron_platebody_fine' }, 30), row = V.verdictFor(V.itemOf(p), h), change = (r) => (r.changes.find((c) => c.key === 'defB') || { delta: 0 }).delta;
  must('ID-11', change(row) === now - was && now > was && row.verdict === 'upgrade', 'a Rare Iron Platebody over a Fine one reads Defense ' + change(row) + ', ' + row.verdict);
  const back = V.verdictFor(V.itemOf('iron_platebody_fine'), { ...h, eq: { ...h.eq, body }, pieces: { body: p } });
  must('ID-11', change(back) === was - now && back.verdict === 'downgrade', 'a Fine one over the Rare reads Defense ' + change(back) + ', ' + back.verdict);
  must('ID-11', compare(body, 'iron_platebody_fine', null, { piece: p }).find((d) => d.key === 'defB').delta === now - was, 'the hover card says another Defense than Item Details');
  must('ID-11', wornSum({ body }, 'defB', { body: p }) === now && wornSum({ body }, 'defB') === ITEMS[body].defB, 'the worn set\'s Defense is not its cards\'');
  const pick = upgradePlan({ equipment: { ...WAYS.tank, body: 'iron_platebody_fine' }, bag: [], skills: {}, level: 30, pieces: {}, free: [p] }).picks.find((x) => x.slot === 'body');
  must('ID-11', !!pick && pick.piece === 'r1' && pick.gains.some((g) => g.text.startsWith('+' + (now - was) + ' ')), 'Equip Upgrades says the Rare gives ' + (pick ? pick.gains.map((g) => g.text).join(', ') : 'nothing'));
}

const over = (fn) => (item, h) => fn(Verdicts.verdictFor(item, h));
const MUTANTS = [
  ['ID-1', 'any ammo that fits is an Upgrade', { verdictFor: over((r) => (r.slot === 'ammo' && r.verdict === 'downgrade' ? Object.assign(r, { verdict: 'upgrade' }) : r)) }],
  ['ID-1', 'a monster bonus in the raw multiplier', { verdictFor: over((r) => Object.assign(r, { changes: r.changes.map((c) => (c.key.startsWith('bane.') ? { ...c, delta: 0.4 } : c)) })) }],
  ['ID-1', 'a Trade-off is called an Upgrade', { verdictFor: over((r) => Object.assign(r, { verdict: r.verdict === 'tradeoff' ? 'upgrade' : r.verdict })) }],
  ['ID-1', 'a low Level is not said', { verdictFor: (item, h) => Verdicts.verdictFor(item, Object.assign({}, h, { level: 99 })) }],
  ['ID-1', 'a hand left empty is not counted', { verdictFor: over((r) => (r.freed ? Object.assign(r, { verdict: 'upgrade' }) : r)) }],
  ['ID-6', 'Strength does not say where it counts', { statTip: () => '' }],
  ['ID-1', 'Damage and Healing given away is not counted', { verdictFor: over((r) => Object.assign(r, { verdict: r.verdict === 'tradeoff' && r.changes.some((c) => c.key === 'mightPm') ? 'upgrade' : r.verdict })) }],
  ['ID-6', 'a number with no name', { statName: (k) => (k === 'mightPm' ? '' : Names.statName(k)) }],
  ['ID-6', 'a number no verdict reads', { STAT_KEYS: Verdicts.STAT_KEYS.filter((k) => k !== 'mightPm') }],
  ['ID-2', 'the first hero is Recommended', { verdictsFor: (item, hs) => hs.map((h, i) => Object.assign(Verdicts.verdictFor(item, h), i ? {} : { verdict: 'best' })) }],
  ['ID-1', 'Spirit Blades read by the melee numbers', { verdictFor: over((r) => (r.changes.some((c) => c.key === 'magicAtkB') && r.hero.role === 'melee_dps' ? Object.assign(r, { verdict: 'same' }) : r)) }],
  ['ID-2', 'a Signature the weapon cannot play is Recommended', { verdictsFor: (item, hs) => { const out = Verdicts.verdictsFor(item, hs), top = out.find((r) => r.verdict === 'best') || out.find((r) => r.verdict === 'upgrade'); if (top) top.verdict = 'best'; return out; } }],
  ['ID-3', 'a plain piece is no press over its own Rare', { verdictFor: (item, h) => { const r = Verdicts.verdictFor(item, h); return Object.assign(r, { copy: r.copy || (!item.piece && h.eq[r.slot] === item.id) }); } }],
  ['ID-3', 'any Trait counts for any hero', { verdictFor: over((r) => (r.gain.length && r.verdict === 'same' ? Object.assign(r, { verdict: 'upgrade' }) : r)) }],
  ['ID-3', 'a Signature helps everyone', { verdictFor: over((r) => Object.assign(r, { gain: r.gain.map((x) => (x.signature ? { ...x, used: true } : x)) })) }],
  ['ID-4', 'the first finger always', { slotFor: () => 'ring1' }],
  ['ID-5', 'it covers the party', { placePane: (f, b, lo, hi, w) => Place.placePane(f, [], lo, hi, w) }],
  ['ID-5', 'always on the left', { placePane: (f, b, lo, hi, w) => ({ side: 'left', x: f.left - w - 4, width: w }) }],
  ['ID-5', 'Open Chat stays on the window\'s frame', { chatPressAt: (o, c, k) => c.bottom - k.h }],
  ['ID-8', 'the piece it replaces is a clash', { stackClash: (id, item, row, rows) => Verdicts.stackClash(id, item, row, rows) || (row.worn && row.worn.traits[0] ? { ...row.worn.traits[0], item: row.worn, hero: null } : null) }],
  ['ID-8', 'a party\'s copy is not seen', { stackClash: (id, item, row) => Verdicts.stackClash(id, item, row) }],
  ['ID-8', 'Traits nobody can find are named', { stackMates: (id) => Object.keys(TRAITS).filter((x) => x !== id && TRAITS[x].key === TRAITS[id].key) }],
  ['ID-7', 'the neighbor takes the place of a piece put on (H79)', { afterIt: (st, sub) => Facts.afterIt(st, sub) }],
  ['ID-7', 'the piece still worn is read as the new one', { settleNext: (st) => { const n = st.sc.itNext; Facts.settleNext(st); if (n.worn && st.eq[n.worn]) st.sc.worn = n.worn; } }],
  ['ID-9', 'every Trait holds a slot, whoever wears it', { gear: 1, pickUpgrades: (o) => pickUpgrades({ ...o, pieces: Object.fromEntries(Object.entries(o.pieces || {}).map(([k, p]) => [k, { ...p, traits: [{ id: 'still_lantern', rank: 1 }, { id: 'den_watch', rank: 1 }] }])) }) }],
  ['ID-9', 'another role\'s armor is led to', { gear: 1, ledTo: (r) => !(r.score < 0) }],
  ['ID-10', 'a perk is no number of the verdict', { perks: 1, verdictFor: (item, h, at) => { const r = Verdicts.verdictFor(item, h, at), gone = r.changes.filter((c) => c.key.startsWith('perk.')); return gone.length && r.verdict === 'tradeoff' ? Object.assign(r, { verdict: 'upgrade' }) : r; } }],
  ['ID-10', 'the perk is not said', { perks: 1, verdictFor: (item, h, at) => { const r = Verdicts.verdictFor(item, h, at); return Object.assign(r, { changes: r.changes.filter((c) => !c.key.startsWith('perk.')) }); } }],
  ['ID-10', 'a perk in permille', { perks: 1, statText: (k, v) => Names.statText('steadyPm', v) }],
  ['ID-9', 'a Start picks as a press does', { gear: 1, pickUpgrades: (o) => pickUpgrades({ ...o, start: false }) }],
  ['ID-9', 'a plan with no role\'s weight', { gear: 1, pickUpgrades: (o) => pickUpgrades({ ...o, chosen: null, prefer: null }) }],
  ['ID-11', 'a Rare\'s card prints its plain base', { rares: 1, statLines: (id) => statLines(id) }],
  ['ID-11', 'a comparison reads the plain base', { rares: 1, verdictFor: (item, h, at) => Verdicts.verdictFor({ ...item, rare: null }, h, at) }],
  ['ID-12', 'a meal says the number on its row', { effectsOf: (id, lv) => Facts.effectsOf(id, lv).map(([k, v]) => [k, [DETAILS_TEXT.buff_damage, DETAILS_TEXT.buff_defense].includes(k) ? '+' + ITEMS[id].buff.magnitude + '%' : v]) }],
  ['ID-6', 'a Polish line is missing', { pl: Object.assign({}, PL, { title: '' }) }],
];

const bad = checks();
if (process.argv.includes('--selftest')) {
  let red = bad.length;
  for (const b of bad) console.log('✗ clean tree: ' + b);
  for (const [rule, what, o] of MUTANTS) { const hit = checks(o).some((b) => b.startsWith(rule)); console.log((hit ? '✓ caught: ' : '✗ MISSED: ') + rule + ' ' + what); if (!hit) red++; }
  process.exit(red ? 1 : 0);
}
for (const b of bad) console.log('✗ ' + b);
if (!bad.length) console.log('✓ item-details: verdicts, place, words and what follows a press hold');
process.exit(bad.length ? 1 : 0);
