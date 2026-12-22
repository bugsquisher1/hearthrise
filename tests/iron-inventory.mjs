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
//   II-6  at 1366 the bag and Storage it is opened from both stay open, inside the World, their frames apart (IRON_LAP only narrower); a placed
//         window takes its short form to clear the action bar, and lies over it only where even that cannot
//   II-7  a Rare's row has Deposit with the switch on (Withdraw, and no Sell or Break Down, on a stored one) and nothing new with it off; the
//         press sends one intent for that piece alone, a stored one too
//   II-10 This Hunt and Key Ring pressed with a slot's list open show their page, the list shut (final walkthrough 2026-12-22 #10)
//   II-9  a window's title plate under a centred window over it (the Hunt Report over the bag at 1920) is hidden, and only then
//   II-8  the notice an Equip leaves when the role changes is one plain sentence (play-through 2026-12-22: "Style: a Ranger, bar updated")
//   II-9  a Rare deposited while the new Storage stands open on a chest goes into that chest: ONE hr_storage_chest_put naming the chest and the
//         piece, through the chest verbs piece-acts.js imports on need (off the town's load, tools/build-site.mjs SITE-10); none open, ONE hr_piece_store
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
import { createWindowManager, DOCK_GAP } from '../src/shell/window-manager.js';
import { IRON_LAP } from '../src/shell/iron-sizes.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import * as Doll from '../src/shell/windows/inventory/doll.js';
import * as Acts from '../src/shell/windows/inventory/piece-acts.js';
import { t } from '../src/render/player-text.js';
import { styleWords } from '../src/shell/bag-model.js';
import * as OpenChest from '../src/shell/open-chest.js';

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
  /* II-10 (final walkthrough 2026-12-22 #10): This Hunt or Key Ring pressed with a slot's list open shows that page, the list shut; a second press the bag */
  const foot = { group: 'all', cs: null, prefs: { advanced: false }, sc: { tab: 'bag', slot: 'helmet', cache: { id: 'x' } } }, to = K.pageShows(foot, () => {}, 'ring');
  must('II-10', to === 'ring' && foot.sc.slot === null && foot.sc.cache === null, 'a foot page under a slot\'s list: ' + JSON.stringify([to, foot.sc]));
  foot.sc.tab = 'ring';
  must('II-10', K.pageShows(foot, () => {}, 'ring') === 'bag', 'a second press stays on the page');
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
  const part = { bar: 1 }, top = (sel) => ({ querySelector: (q) => (sel && q.includes('.is-iron') ? part : null) });
  const plain0 = top(false);
  must('II-4', P.clearPart(top(true)) === part && P.clearPart(plain0) === plain0, 'a window stands under the target\'s frame, not the hunt\'s bar (at 1366 its foot was cut)');
  /* ...and under the target's frame too where the window still ends above the bar (final play-through 2026-12-22 s16: at 1920 the bag covered it) */
  const frame = { left: 828, top: 158, width: 262, height: 57 };
  must('II-4', P.underTarget(161, 1019, 1899, 474, frame, 860, 12) === 227, 'at 1920 the bag stands at ' + P.underTarget(161, 1019, 1899, 474, frame, 860, 12) + ', not under the target\'s frame');
  must('II-4', P.underTarget(161, 465, 1345, 378, frame, 583, 12) === 161, 'at 1366, with no room under the target\'s frame, the bag moved to ' + P.underTarget(161, 465, 1345, 378, frame, 583, 12));
  must('II-4', P.underTarget(161, 1110, 1899, 474, frame, 860, 12) === 161 && P.underTarget(161, 1019, 1899, 474, null, 860, 12) === 161, 'a window beside the frame, or with no target, moved');
  const shown = { querySelector: (q) => (q === '.hi-target:not([hidden])' ? part : null) };
  must('II-4', P.softPart(shown) === part && P.softPart(plain0) === null, 'the target\'s frame is not the part a window clears when it can');
  /* II-9 (final play-through 2026-12-22 r05: at 1920 "INVENTORY" stood over the Hunt Report's top edge) */
  const bag = { left: 1019, top: 175, width: 880, height: 474, z: 10 }, report = { left: 433, top: 175, width: 1052, height: 790, z: 12 };
  must('II-9', P.plateUnder(bag, [report]), 'the bag\'s title plate shows over the Hunt Report');
  must('II-9', !P.plateUnder(bag, [{ ...report, width: 500 }]) && !P.plateUnder(bag, [{ ...report, z: 9 }]) && !P.plateUnder(bag, []), 'a plate beside the report, or over it, is hidden');
  /* II-5 */
  const page = (iron) => { globalThis.document = { documentElement: { getAttribute: () => (iron ? 'iron' : null) } }; };
  const was = globalThis.document;
  try {
    for (const [key, own] of Object.entries(Words.IRON_WORDS)) {
      if (!(own.replace('bag.', '') in BAG_TEXT)) { must('II-5', false, own + ' is no line of the bag\'s'); continue; }
      page(false); must('II-5', tw(key, V) === t(key, V), key + ' changed with the switch off: ' + tw(key, V));
      page(true); must('II-5', tw(key, V) === t(own, V), key + ' with the switch on says ' + tw(key, V));
    }
    /* II-7 */
    const html = o.pieceFitHtml || Doll.pieceFitHtml, rare = { id: 'p1', base: 'iron_belt', slot: 'belt', rarity: 'rare', traits: [{ id: 'banked_coals', rank: 1 }] };
    const acts = (p) => [...html(null, p).matchAll(/data-hs-act="([a-z-]+)"/g)].map((m) => m[1]);
    page(false); must('II-7', !acts(rare).includes('store-piece'), 'the Deposit press shows with the switch off');
    page(true); must('II-7', acts(rare).includes('store-piece') && acts(rare).includes('sell-piece') && html(null, rare).includes(t('controls.deposit')), 'a free Rare has no Deposit: ' + acts(rare));
    const kept = { ...rare, stored: true };
    must('II-7', acts(kept).includes('store-piece') && acts(kept).includes('wear-piece') && !acts(kept).some((a) => /^(sell|break|carry|reroll|market)-piece$/.test(a)) && html(null, kept).includes(t('controls.withdraw')), 'a stored Rare offers ' + acts(kept));
  } finally { globalThis.document = was; }
  for (const stored of [false, true]) {
    const p = { id: '11111111-1111-4111-8111-111111111111', base: 'iron_belt', slot: 'belt', rarity: 'rare', traits: [], stored }, sent = [];
    const st = { cs: { slot: 0, status: 'ready', read: (k) => (k === 'pieces' ? { pieces: [p] } : null) }, sc: { pending: false, slot: 'belt' }, account: null };
    (o.actPiece || Acts.actPiece)(st, 'store-piece', { getAttribute: () => p.id }, () => {}, (_run, words) => sent.push(words), () => {});
    must('II-7', same(sent, [t(stored ? 'bag.store_taking' : 'bag.store_putting')]), (stored ? 'Withdraw' : 'Deposit') + ' sent ' + JSON.stringify(sent));
  }
  /* II-6 (a 1366 screen's World is 1348 wide) */
  for (const [w, a, b] of [[1348, 'storage', 'inventory'], [1348, 'inventory', 'storage'], [1262, 'storage', 'inventory']]) {
    const wm = (o.wm || createWindowManager)({ windows: SHELL_WINDOWS, isPhone: () => false, world: () => ({ width: w, height: 690 }), reducedMotion: () => true, schedule: () => {}, iron: () => true, stack: () => false });
    wm.open(a); wm.open(b);
    const at = wm.layout().filter((x) => x.right !== undefined && x.right !== null).map((x) => ({ id: x.id, r: x.right, w: x.width })).sort((x, y) => x.r - y.r);
    const say = b + ' opened beside ' + a + ' at ' + w + ' leaves ' + JSON.stringify(at);
    must('II-6', wm.openIds().includes(a) && wm.openIds().includes(b) && at.length === 2, say);
    if (at.length === 2) must('II-6', at[1].r + at[1].w <= w && at[0].r + at[0].w - at[1].r <= IRON_LAP, say);
    /* the screen drawn for laps nothing: IRON_LAP is for a World narrower than 1366 (final play-through 2026-12-22 f11: the bag over Storage by 12 px) */
    if (at.length === 2 && w >= 1348) must('II-6', at[0].r + at[0].w + DOCK_GAP <= at[1].r, say + ', the frames touching');
  }
  /* II-8 */
  const sw = o.styleWords || styleWords, bow = sw({ weapon: 'practice_club' }, { weapon: 'practice_bow' }), same0 = sw({ weapon: 'practice_bow' }, { weapon: 'shortbow' });
  must('II-8', bow === 'Action Bar set for Ranger.' && same0 === null, 'a club swapped for a bow reads ' + JSON.stringify(bow) + ' and a bow for a bow ' + JSON.stringify(same0));
  must('II-6', P.roomOver(134, 583, 378) === 449 && P.roomOver(300, 583, 378) === Infinity, 'a placed window over the action bar: ' + P.roomOver(134, 583, 378) + ', ' + P.roomOver(300, 583, 378));
  return bad;
}

/** II-9 (its own, async: the chest verbs load on need). Every finding as "RULE words"; `o` swaps in a planted defect. */
export async function chestChecks(o = {}) {
  const bad = [], must = (ok, say) => { if (!ok) bad.push('II-9 ' + say); };
  const p = { id: '22222222-2222-4222-8222-222222222222', base: 'iron_belt', slot: 'belt', rarity: 'rare', traits: [], stored: false };
  const note = o.noteOpenChest || OpenChest.noteOpenChest;
  for (const chest of ['millrace_crate', null]) {
    const calls = [];
    const account = { server: { rpc: async (name, args) => { calls.push({ name, args }); return { ok: true, body: { ok: true } }; } } };
    const cs = { slot: 0, status: 'ready', read: (k) => (k === 'pieces' ? { pieces: [p] } : null), load: async () => {} };
    let run = null;
    note(chest ? { isConnected: true } : null, chest);
    try {
      (o.actPiece || Acts.actPiece)({ cs, sc: { pending: false, slot: 'belt' }, account }, 'store-piece', { getAttribute: () => p.id }, () => {}, (r) => { run = r; }, () => {});
      const r = run ? await run() : null;
      const want = chest ? [{ name: 'hr_storage_chest_put', args: { p_slot: 0, p_chest: chest, p_items: [], p_pieces: [p.id] } }]
        : [{ name: 'hr_piece_store', args: { p_slot: 0, p_pieces: [p.id], p_stored: true } }];
      must(same(calls, want) && !!r && r.ok === true, (chest ? 'with Storage open on ' + chest : 'with no chest open') + ' a Deposit sent ' + JSON.stringify(calls) + ' and ended ' + JSON.stringify(r));
    } finally { OpenChest.noteOpenChest(null, null); }
  }
  return bad;
}

async function selftest() {
  let n = 0;
  const say = (ok, words) => { if (!ok) n += 1; console.log((ok ? '  ok    ' : '  FAIL  ') + words); };
  const red = (o, rule) => checks(o).some((b) => b.startsWith(rule));
  say(!checks().length && !(await chestChecks()).length, 'the tree is green');
  say(red({ inGroup: (id, g) => g === 'all' || (kindOf(id) !== 'junk' && Kinds.inGroup(id, g)) }, 'II-1'), 'II-1: junk under no tab is red');
  say(red({ junkIds: (items) => Kinds.junkIds(items, null) }, 'II-2'), 'II-2: a locked stack in the sale is red');
  say(red({ junkIds: (items) => items.map((r) => r.id) }, 'II-2'), 'II-2: gear in the sale is red');
  say(red({ wornSum: (eq, k) => Sums.wornSum({ helmet: eq.helmet }, k) }, 'II-3'), 'II-3: one piece read for the set is red');
  say(red({ wornItemLevel: (eq, p, tp) => Sums.wornItemLevel(eq, {}, tp) }, 'II-3'), 'II-3: a Rare read as its base is red');
  say(red({ wornItemLevel: (eq, p) => Sums.wornItemLevel(eq, p) }, 'II-3'), 'II-3: Temper left out is red');
  say(red({ pageShows: (st, set, tab) => (st.sc.tab === tab ? 'bag' : tab) }, 'II-10'), 'II-10: a foot page left under the slot\'s list is red');
  say(red({ snapOf: () => null }, 'II-4'), 'II-4: a window that never docks is red');
  say(red({ leftDock: (e, g, panels) => Place.leftDock(e, g, panels) }, 'II-4'), 'II-4: a left dock over Leave Hunt is red');
  say(red({ leftDock: (e, g, panels, bar) => Place.leftDock(e, g, [], bar) }, 'II-4'), 'II-4: a left dock over the party is red');
  say(red({ clearPart: (e) => e }, 'II-4'), 'II-4: a window pushed under the target\'s frame is red');
  say(red({ plateUnder: () => false }, 'II-9'), 'II-9: a plate over the Hunt Report is red');
  say(red({ plateUnder: () => true }, 'II-9'), 'II-9: a plate hidden beside the report is red');
  say(red({ underTarget: (top) => top }, 'II-4'), 'II-4: a bag over the target\'s frame with room under it is red');
  say(red({ underTarget: (top, l, r, h, q, floor, gap) => (q ? Math.round(q.top + q.height + gap) : top) }, 'II-4'), 'II-4: a bag pushed under the frame into the action bar is red');
  say(red({ tw: (k, v) => t(Words.IRON_WORDS[k] || k, v) }, 'II-5'), 'II-5: the new words with the switch off are red');
  say(red({ tw: (k, v) => t(k, v) }, 'II-5'), 'II-5: today\'s words with the switch on are red');
  /* the bag kept at its full width beside Storage (its row's besideWidth gone) closes the Storage it was opened from; a World 100 px narrower
     no longer does since the bag folds there (Storage lane, 2026-12-22), so that arm planted no defect */
  say(red({ wm: (c) => createWindowManager({ ...c, windows: c.windows.map((r) => (r.besideWidth ? { ...r, besideWidth: undefined } : r)) }) }, 'II-6'), 'II-6: a bag that closes the Storage it was opened from is red');
  say(red({ wm: (c) => createWindowManager({ ...c, world: () => ({ width: c.world().width - 300, height: 690 }) }) }, 'II-6'), 'II-6: a bag that closes the Storage it was opened from is red');   // 300: since Storage folds the bag to 472, 100 px narrower still holds both
  say(red({ roomOver: () => Infinity }, 'II-6'), 'II-6: a placed window over the action bar is red');
  const lapped = SHELL_WINDOWS.map((r) => (r.id === 'storage' ? { ...r, size: 's' } : r.id === 'inventory' ? { ...r, besideWidth: undefined } : r));
  say(red({ wm: (c) => createWindowManager({ ...c, windows: lapped }) }, 'II-6'), 'II-6: the bag lapping Storage by 12 px at 1366 is red');
  say(red({ pieceFitHtml: (g, p) => Doll.pieceFitHtml(g, { ...p, stored: false }) }, 'II-7'), 'II-7: a stored Rare offered for sale is red');
  say(red({ pieceFitHtml: (g, p) => Doll.pieceFitHtml(g, p).replace('store-piece', 'x') }, 'II-7'), 'II-7: no Deposit is red');
  say(red({ actPiece: (st, a, el, r, send, tell) => Acts.actPiece({ ...st, sc: { ...st.sc, pending: true } }, a, el, r, send, tell) }, 'II-7'), 'II-7: a press that sends nothing is red');
  say(red({ styleWords: () => 'Style: a Ranger, bar updated' }, 'II-8'), 'II-8: the old Equip notice is red');
  say((await chestChecks({ noteOpenChest: () => {} })).length > 0, 'II-9: a Deposit that forgets the open chest is red');
  say((await chestChecks({ actPiece: (st, a, el, r, send, tell) => Acts.actPiece(st, a, el, r, (run, ...w) => send(async () => ({ ok: true }), ...w), tell) })).length > 0, 'II-9: a Deposit that never reaches the chest verbs is red');
  console.log(n ? `iron-inventory selftest: ${n} FAILED` : 'iron-inventory selftest: ok');
  return n ? 1 : 0;
}

try {
  if (process.argv.includes('--selftest')) process.exitCode = await selftest();
  else {
    const bad = checks().concat(await chestChecks());
    for (const b of bad) console.log('  ✗ ' + b);
    console.log(bad.length ? `iron-inventory: ${bad.length} problem(s)` : '✓ iron-inventory: every item has one tab, the junk sale spares locks and gear, the worn set adds up, the docks clear the HUD, and Storage keeps its bag');
    process.exitCode = bad.length ? 1 : 0;
  }
} catch (e) { console.error('iron-inventory: harness error: ' + (e && e.stack ? e.stack : e)); process.exitCode = 2; }
