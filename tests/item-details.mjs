#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/item-details.mjs — THE ITEM DETAILS WINDOW'S OWN RULES (?ui=iron; approved 2026-12-22). The window on screen is
// tests/alpha-windows-inventory.mjs AW-141; this holds what it computes.
//
//   node tests/item-details.mjs             the guard
//   node tests/item-details.mjs --selftest  each check goes red on a planted defect
//
//   ID-1  the verdict: more of what the hero's role uses and none of it lost is an Upgrade, some lost a Trade-off, only lost a Downgrade,
//         a set that changes the role a Different Build, too low a Level Cannot Equip, the same piece Same Stats
//   ID-2  one hero of four is Recommended, the one it does most for, and never a hero it is not an Upgrade for
//   ID-3  a Trait lifts the verdict only of a hero who can use it
//   ID-4  a ring is read against an empty finger first, then the weaker of the two
//   ID-5  the window stands left of the Inventory, else right of it, clear of the party's cards and other windows, and over it only with room on
//         neither side; it never leaves the World
//   ID-6  every line is written in three languages
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | Item Details - its verdicts, its place and its words
// ci-run: node tests/item-details.mjs
// ci-run: node tools/mutant-gate.mjs node tests/item-details.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import * as Verdicts from '../src/shell/item-verdicts.js';
import * as Place from '../src/shell/windows/inventory/item-place.js';
import { roleOfSet } from '../src/shell/bag-model.js';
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
  /* ID-2 */
  const four = [hero(0, Object.assign({}, melee, { helmet: 'mithril_helm' })), hero(1, melee), hero(2, Object.assign({}, melee, { helmet: null })), hero(3, melee, 10)];
  const rows = V.verdictsFor(V.itemOf('mithril_helm'), four), best = rows.filter((r) => r.verdict === 'best');
  must('ID-2', best.length === 1 && best[0].hero.slot === 2, 'Recommended is ' + JSON.stringify(rows.map((r) => r.verdict)));
  /* ID-3 */
  const rare = (use) => ({ id: 'p', base: 'mithril_helm', il: 60, signature: null, traits: [{ id: use, rank: 2 }] });
  const worn = four[0], arc = V.verdictFor(V.itemOf(rare('goaded')), worn), heal = V.verdictFor(V.itemOf(rare('long_rite')), worn);
  must('ID-3', arc.verdict === 'upgrade', 'a damage Trait on the same helm reads ' + arc.verdict + ' for a melee hero');
  must('ID-3', heal.verdict === 'same', 'a healing Trait reads ' + heal.verdict + ' for a melee hero');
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
  /* ID-6 */
  const keys = Object.keys(DETAILS_TEXT);
  for (const [lang, w] of [['pt-BR', PT], ['pl-PL', pl]]) { const lost = keys.filter((k) => !w[k]); must('ID-6', !lost.length, lang + ' lacks ' + lost.slice(0, 4).join(', ')); }
  return bad;
}

const over = (fn) => (item, h) => fn(Verdicts.verdictFor(item, h));
const MUTANTS = [
  ['ID-1', 'a Trade-off is called an Upgrade', { verdictFor: over((r) => Object.assign(r, { verdict: r.verdict === 'tradeoff' ? 'upgrade' : r.verdict })) }],
  ['ID-1', 'a low Level is not said', { verdictFor: (item, h) => Verdicts.verdictFor(item, Object.assign({}, h, { level: 99 })) }],
  ['ID-2', 'the first hero is Recommended', { verdictsFor: (item, hs) => hs.map((h, i) => Object.assign(Verdicts.verdictFor(item, h), i ? {} : { verdict: 'best' })) }],
  ['ID-3', 'any Trait counts for any hero', { verdictFor: over((r) => (r.gain.length && r.verdict === 'same' ? Object.assign(r, { verdict: 'upgrade' }) : r)) }],
  ['ID-4', 'the first finger always', { slotFor: () => 'ring1' }],
  ['ID-5', 'it covers the party', { placePane: (f, b, lo, hi, w) => Place.placePane(f, [], lo, hi, w) }],
  ['ID-5', 'always on the left', { placePane: (f, b, lo, hi, w) => ({ side: 'left', x: f.left - w - 4, width: w }) }],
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
if (!bad.length) console.log('✓ item-details: verdicts, place and words hold');
process.exit(bad.length ? 1 : 0);
