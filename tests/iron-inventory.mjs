#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-inventory.mjs — THE NEW INVENTORY'S OWN SUMS AND PLACES (?ui=iron; approved 2026-12-22). The window on screen is
// tests/alpha-windows-inventory.mjs AW-141; this holds what it computes.
//
//   node tests/iron-inventory.mjs             the guard
//   node tests/iron-inventory.mjs --selftest  each check goes red on a planted defect
//
//   II-1  every item kind stands under exactly one tab, All holds them all, and no tab is named for junk
//   II-2  the one junk sale names every junk stack still held and nothing else, and never a locked one
//   II-3  the Combat rows add up what the worn set adds; Item Level is the worn gear's mean (a Rare's own, Temper's raise), none worn is null
//   II-4  a window let go near an edge docks there, anywhere else stays; the left dock stands beside the party's cards and under the hunt's bar
//   II-5  the words: with the switch off every shared line is today's; with it on it is the brief's, and each is a real line in three languages
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | Iron inventory - its tabs, its sums, its docks and its words
// ci-run: node tests/iron-inventory.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-inventory.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../src/data/items.js';
import { BAG_TEXT } from '../src/data/text/bag.js';
import { kindOf } from '../src/shell/bag-model.js';
import * as Kinds from '../src/shell/windows/inventory/iron-kinds.js';
import * as Sums from '../src/shell/windows/inventory/iron-sums.js';
import * as Place from '../src/shell/iron-place.js';
import * as Words from '../src/shell/windows/inventory/iron-words.js';
import { t } from '../src/render/player-text.js';

const ids = Object.keys(ITEMS), junk = ids.filter((id) => kindOf(id) === 'junk');
const V = { hero: 'Ada', from: 'Ada', gold: '5 gp' };   // every blank these lines hold
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Every finding as "RULE words"; `o` swaps in a planted defect. */
export function checks(o = {}) {
  const K = { ...Kinds, ...o }, S = { ...Sums, ...o }, P = { ...Place, ...o }, tw = o.tw || Words.tw, bad = [];
  const must = (rule, ok, say) => { if (!ok) bad.push(rule + ' ' + say); };
  /* II-1 */
  const tabs = K.IRON_CATS.map(([id]) => id).filter((id) => id !== 'all');
  for (const id of ids) { const under = tabs.filter((g) => K.inGroup(id, g)); if (under.length !== 1 || !K.inGroup(id, 'all')) { must('II-1', false, id + ' (' + kindOf(id) + ') stands under ' + JSON.stringify(under)); break; } }
  const n = K.groupCounts(ids.map((id) => ({ id })));
  must('II-1', n.all === ids.length && tabs.reduce((s, g) => s + n[g], 0) === ids.length, 'the tab counts do not add up to All: ' + JSON.stringify(n));
  must('II-1', !tabs.includes('junk'), 'a Junk tab is back');
  /* II-2 */
  const held = [...junk.slice(0, 3), 'iron_helm'].map((id) => ({ id }));
  must('II-2', junk.length >= 3, 'CONTROL: the catalogue holds fewer than three junk items, so the sale proves nothing');
  must('II-2', same(K.junkIds(held, { locked: new Set([junk[1]]) }), [junk[0], junk[2]]), 'the junk sale names ' + JSON.stringify(K.junkIds(held, { locked: new Set([junk[1]]) })));
  must('II-2', same(K.junkIds([{ id: 'iron_helm' }], null), []), 'the junk sale names gear');
  /* II-3 */
  const eq = { helmet: 'iron_helm', body: 'iron_platebody', cape: null };
  must('II-3', S.wornSum(eq, 'defB') === ITEMS.iron_helm.defB + ITEMS.iron_platebody.defB && ITEMS.iron_helm.defB > 0, 'Defense reads ' + S.wornSum(eq, 'defB'));
  const plain = S.wornItemLevel({ helmet: 'iron_helm' });
  must('II-3', S.wornItemLevel({ helmet: 'iron_helm', body: 'iron_platebody' }, { helmet: { il: plain + 10 } }) === Math.round((plain + 10 + S.wornItemLevel({ body: 'iron_platebody' })) / 2), 'a worn Rare\'s own item level is not read');
  must('II-3', S.wornItemLevel({ helmet: 'iron_helm' }, {}, { helmet: { rank: 2, seated: true } }) > plain, 'Temper does not raise Item Level');
  must('II-3', S.wornItemLevel({}) === null && S.wornItemLevel({ ammo: 'iron_arrow' }) === null, 'nothing worn must have no Item Level');
  /* II-4 */
  must('II-4', P.snapOf(10, 880, 1348) === 'left' && P.snapOf(456, 880, 1348) === 'right' && P.snapOf(200, 880, 1348) === null, 'a drop docks at ' + JSON.stringify([P.snapOf(10, 880, 1348), P.snapOf(456, 880, 1348), P.snapOf(200, 880, 1348)]));
  const card = { left: 14, top: 14, width: 278, height: 400 }, bar = { left: 300, top: 8, width: 990, height: 50 };
  must('II-4', same(P.leftDock(12, 8, []), { x: 12, y: 12 }), 'in town the left dock is the World\'s edge');
  must('II-4', same(P.leftDock(12, 8, [card], bar), { x: 300, y: 66 }), 'in a hunt the left dock covers the party or the hunt\'s bar: ' + JSON.stringify(P.leftDock(12, 8, [card], bar)));
  must('II-4', same(P.leftDock(12, 8, [{ ...card, left: 900 }]), { x: 12, y: 12 }), 'party cards the player moved off the left must not push the dock');
  /* II-5 */
  const page = (iron) => { globalThis.document = { documentElement: { getAttribute: () => (iron ? 'iron' : null) } }; };
  const was = globalThis.document;
  try {
    for (const [key, own] of Object.entries(Words.IRON_WORDS)) {
      if (!(own.replace('bag.', '') in BAG_TEXT)) { must('II-5', false, own + ' is no line of the bag\'s'); continue; }
      page(false); must('II-5', tw(key, V) === t(key, V), key + ' changed with the switch off: ' + tw(key, V));
      page(true); must('II-5', tw(key, V) === t(own, V), key + ' with the switch on says ' + tw(key, V));
    }
  } finally { globalThis.document = was; }
  return bad;
}

function selftest() {
  let n = 0;
  const say = (ok, words) => { if (!ok) n += 1; console.log((ok ? '  ok    ' : '  FAIL  ') + words); };
  const red = (o, rule) => checks(o).some((b) => b.startsWith(rule));
  say(!checks().length, 'the tree is green');
  say(red({ inGroup: (id, g) => g === 'all' || (kindOf(id) !== 'junk' && Kinds.inGroup(id, g)) }, 'II-1'), 'II-1: junk under no tab is red');
  say(red({ junkIds: (items) => Kinds.junkIds(items, null) }, 'II-2'), 'II-2: a locked stack in the sale is red');
  say(red({ junkIds: (items) => items.map((r) => r.id) }, 'II-2'), 'II-2: gear in the sale is red');
  say(red({ wornSum: (eq, k) => Sums.wornSum({ helmet: eq.helmet }, k) }, 'II-3'), 'II-3: one piece read for the set is red');
  say(red({ wornItemLevel: (eq, p, tp) => Sums.wornItemLevel(eq, {}, tp) }, 'II-3'), 'II-3: a Rare read as its base is red');
  say(red({ wornItemLevel: (eq, p) => Sums.wornItemLevel(eq, p) }, 'II-3'), 'II-3: Temper left out is red');
  say(red({ snapOf: () => null }, 'II-4'), 'II-4: a window that never docks is red');
  say(red({ leftDock: (e, g, panels) => Place.leftDock(e, g, panels) }, 'II-4'), 'II-4: a left dock over Leave Hunt is red');
  say(red({ leftDock: (e, g, panels, bar) => Place.leftDock(e, g, [], bar) }, 'II-4'), 'II-4: a left dock over the party is red');
  say(red({ tw: (k, v) => t(Words.IRON_WORDS[k] || k, v) }, 'II-5'), 'II-5: the new words with the switch off are red');
  say(red({ tw: (k, v) => t(k, v) }, 'II-5'), 'II-5: today\'s words with the switch on are red');
  console.log(n ? `iron-inventory selftest: ${n} FAILED` : 'iron-inventory selftest: ok');
  return n ? 1 : 0;
}

try {
  if (process.argv.includes('--selftest')) process.exitCode = selftest();
  else {
    const bad = checks();
    for (const b of bad) console.log('  ✗ ' + b);
    console.log(bad.length ? `iron-inventory: ${bad.length} problem(s)` : '✓ iron-inventory: every item has one tab, the junk sale spares locks and gear, the worn set adds up, and the docks clear the HUD');
    process.exitCode = bad.length ? 1 : 0;
  }
} catch (e) { console.error('iron-inventory: harness error: ' + (e && e.stack ? e.stack : e)); process.exitCode = 2; }
