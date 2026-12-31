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
//   II-7  a Rare's row has Deposit, with the switch on or off (Withdraw, and no Sell or Break Down, on a stored one); the
//         press sends one intent for that piece alone, a stored one too
//   II-10 This Hunt and Key Ring pressed with a slot's list open show their page, the list shut (final walkthrough 2026-12-22 #10)
//   II-9  a window's title plate under a centred window over it (the Hunt Report over the bag at 1920) is hidden, and only then
//   II-8  the notice an Equip leaves when the role changes is one plain sentence (play-through 2026-12-22: "Style: a Ranger, bar updated")
//   II-9  a Rare deposited while the new Storage stands open on a chest goes into that chest: ONE hr_storage_chest_put naming the chest and the
//         piece, through the chest verbs piece-acts.js imports on need (off the town's load, tools/build-site.mjs SITE-10); none open, ONE hr_piece_store
//   II-10 an empty equipment slot shows what goes there: every slot has its own drawn silhouette (the two rings share one), on the icons' 32 px grid
//         and light enough to read in its socket; a ring has a hole. A hover on one shows the slot's name, on the new screen only
//   II-11 stacks and Rares deposited together and the Rares refused: the answer says what moved and why the rest didn't, and nothing that moved reads as refused
//   II-13 a free Rare stands under the Rares tab alone, and under All or Gear only while a search finds it
//   II-12 a key's Deposit: ONE hr_key_ring_store for the whole count, Storage's own words when it is full, and nothing sent while the hero hunts
// Exit: 0 green · 1 a check failed · 2 harness error.
// ci-step: client-guards | Iron inventory - its tabs, its sums, its docks and its words
// ci-run: node tests/iron-inventory.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-inventory.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { itemLevelOf } from '../src/core/hunt/danger.js';
import { GEAR_STEPS } from '../src/data/gear-steps.js';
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
import * as Picks from '../src/shell/windows/inventory/rare-picks.js';
import * as Ring from '../src/shell/windows/inventory/key-ring.js';
import { decodePNG } from '../tools/world-art/png.mjs';

const ids = Object.keys(ITEMS), junk = ids.filter((id) => kindOf(id) === 'junk');
const V = { hero: 'Ada', name: 'Ada', from: 'Ada', gold: '5 gp' };   // every blank these lines hold
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* a kit PNG as { w, h, px }, 8-bit RGBA whatever its color type (the kit is packed losslessly) */
const png = (buf) => { const d = decodePNG(buf); return { w: d.width, h: d.height, px: d.data }; };
const KIT = new URL('../assets/ui/iron/kit/', import.meta.url), CSS = readFileSync(new URL('../src/styles/iron.css', import.meta.url), 'utf8');
const silOf = (slot) => { const m = CSS.match(new RegExp('\\[data-sil="' + slot + '"\\][^{]*\\{[^}]*/(sil-[a-z]+\\.png)')); return m && m[1]; };
const lum = (r, g, b) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
/** II-10's findings; `o.file(name)` answers a silhouette's bytes, `o.dim` darkens them, `o.dollTip` is the hover. */
export function slotChecks(o = {}) {
  const file = o.file || ((name) => readFileSync(new URL(name, KIT))), bad = [], seen = new Map(), must = (ok, say) => { if (!ok) bad.push('II-10 ' + say); };
  for (const [slot] of Doll.DOLL) {
    const name = silOf(slot);
    if (!name) { must(false, slot + ' has no silhouette'); continue; }
    const buf = file(name), im = png(buf), key = buf.toString('base64'), kind = slot.replace(/\d$/, '');
    must(im.w === 32 && im.h === 32, name + ' is ' + im.w + ' px, not on the icons\' 32 px grid');
    must(!seen.has(key) || seen.get(key) === kind, slot + ' and ' + seen.get(key) + ' look the same');
    seen.set(key, kind);
    let lit = 0, all = 0;   // 2.2:1 on the socket's floor (#13171d), for the part of the shape inside its dark outline
    for (let i = 0; i < im.px.length; i += 4) { if (im.px[i + 3] < 128) continue; const l = lum(im.px[i], im.px[i + 1], im.px[i + 2]) * (o.dim || 1); if (l < 0.02) continue; all++; if ((l + 0.05) / (lum(19, 23, 29) + 0.05) >= 2.2) lit++; }
    must(all > 0 && lit / all > 0.5, name + ' is too dark to read in its socket');
    if (kind === 'ring') must(im.px[(20 * 32 + 16) * 4 + 3] === 0, 'the ring has no hole');
  }
  const was = globalThis.document, hover = (skin) => {
    const tip = { innerHTML: '', at: {}, style: {}, offsetWidth: 90, offsetHeight: 30, classList: { add() {}, remove() {}, toggle() {} }, getAttribute(k) { return this.at[k] ?? null; }, setAttribute(k, v) { this.at[k] = String(v); } };
    const doc = { documentElement: { dataset: skin ? { ui: 'iron' } : {}, getAttribute: (k) => (k === 'data-ui' && skin ? 'iron' : null), classList: { contains: () => false } }, querySelector: () => tip, defaultView: { innerWidth: 1366, innerHeight: 768 } };
    const el = { getAttribute: (k) => (k === 'data-slot' ? 'earrings' : null), getBoundingClientRect: () => ({ left: 600, right: 640, top: 100 }), closest: () => null, classList: { contains: () => false } };
    globalThis.document = doc;
    try { (o.dollTip || Doll.dollTip)({ doc }, { eq: {}, sc: {} }, el, 'slot'); } finally { if (was === undefined) delete globalThis.document; else globalThis.document = was; }
    return tip.innerHTML;
  };
  must(hover(true).includes('Earrings'), 'a hover on the empty Earrings slot says ' + JSON.stringify(hover(true)));
  must(hover(false) === '', 'the hover card shows with the switch off');
  return bad;
}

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
  /* II-13: the free Rares are the account's and take no slot: the Rares tab holds them, and All or Gear only while a search finds one (Tyler 2026-12-31, 1 / 180 slots drawn with 40 items) */
  const free = { id: '33333333-3333-4333-8333-333333333333', base: 'iron_belt', slot: 'belt', rarity: 'rare', traits: [{ id: 'banked_coals', rank: 1 }], il: 20, worn: null, escrow: null, sell: 5 }, on = (group, query = '') => (o.rareShown || Picks.rareShown)({ cs: { slot: 0, read: (k) => (k === 'pieces' ? { pieces: [free], sell_left: 9 } : null) }, group, sc: { query } });
  must('II-13', on('rares').list.length === 1 && on('rares').all === 1, 'the Rares tab does not hold the free Rare: ' + JSON.stringify(on('rares').list));
  for (const g of ['all', 'gear', 'food', 'material', 'rare']) must('II-13', on(g).list.length === 0, 'a Rare no hero carries stands under ' + g);
  must('II-13', on('all', 'iron belt').list.length === 1 && on('all', 'zzz').list.length === 0, 'a search on All does not find the Rare by its name, or finds what is not named');
  must('II-13', Picks.BAG_TABS.map(([id]) => id).join() === 'all,rares,' + tabs.join() && ids.every((id) => !K.inGroup(id, 'rares')), 'the tabs are ' + Picks.BAG_TABS.map(([id]) => id).join());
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
  /* every slot by its weight, an empty one 0 (gear-steps.js slotPm; a two-handed weapon carries the shield's too) */
  const W = GEAR_STEPS.slotPm;
  const il = (id) => itemLevelOf(ITEMS[id]), worn = (e, p, tp) => S.wornItemLevel(e, p, tp), helm = { helmet: 'mithril_helm' };
  must('II-3', worn({ helmet: 'mithril_helm', body: 'mithril_platebody' }) === Math.round((W.helmet * il('mithril_helm') + W.body * il('mithril_platebody')) / 1000), 'the slots are not weighed: ' + worn({ helmet: 'mithril_helm', body: 'mithril_platebody' }));
  must('II-3', worn({ weapon: 'maple_bow' }) === Math.round((W.weapon + W.shield) * il('maple_bow') / 1000), 'a two-handed weapon does not carry the shield\'s weight: ' + worn({ weapon: 'maple_bow' }));
  must('II-3', worn({ ...helm, body: 'mithril_platebody', ring1: 'copper_ring' }) >= worn({ ...helm, body: 'mithril_platebody' }), 'a ring in an empty slot lowers Item Level');
  must('II-3', worn(helm, { helmet: { il: il('mithril_helm') + 100 } }) === Math.round(W.helmet * (il('mithril_helm') + 100) / 1000), 'a worn Rare\'s own item level is not read');
  must('II-3', worn({ weapon: 'maple_bow' }, {}, { weapon: { rank: 5, seated: true } }) > worn({ weapon: 'maple_bow' }), 'Temper does not raise Item Level');
  /* the first upgrade never reads as a step down (hunting review 2026-12-23 H33: 1 became 0) */
  must('II-3', S.wornItemLevel({ weapon: 'practice_sword' }) === 1 && S.wornItemLevel({ weapon: 'practice_sword', helmet: 'bronze_helm' }) === 1, 'a Bronze Helm put on takes Item Level to ' + S.wornItemLevel({ weapon: 'practice_sword', helmet: 'bronze_helm' }));
  /* the server's Temper row names the same 0 (hr_temper_steps_view): it is lifted too, before the ranks are added */
  const starter = { weapon: 'practice_bow', helmet: 'leather_hood', body: 'leather_body' }, row = (itemLevel) => ({ rank: 0, seated: false, itemLevel });
  must('II-3', S.wornItemLevel(starter, {}, { weapon: row(1), helmet: row(0), body: row(0) }) === 1, 'a Temper row at 0 takes starter gear to ' + S.wornItemLevel(starter, {}, { weapon: row(1), helmet: row(0), body: row(0) }));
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
  /* ...and in town at 1920x1080 HEROES, over its window's frame, covered the foot of "Last hunt"'s Report (review 2026-12-23 T135) */
  const last = { left: 782, top: 72, width: 356, height: 70, z: 0 }, heroes = { left: 444, top: 152, width: 1034, height: 612, z: 10 };
  must('II-9', P.plateUnder(last, [heroes], P.PLATE_RISE) && !P.plateUnder(last, [{ ...heroes, top: 156 }], P.PLATE_RISE), 'the hunt\'s name plate stands under a window\'s own title');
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
    page(false); must('II-7', acts(rare).includes('store-piece'), 'a free Rare has no Deposit with the switch off');   // both interfaces since 1627 (owner 2026-12-22)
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

/** II-11 (async too): stacks and Rares deposited together, the Rares refused. `o.putAway`, `o.putWords`: a planted defect. */
export async function halfChecks(o = {}) {
  const bad = [], must = (ok, say) => { if (!ok) bad.push('II-11 ' + say); }, rare = (n) => ({ id: '22222222-2222-4222-8222-' + String(n).padStart(12, '0') });
  const run = async (stacks, rares, no) => {
    const account = { server: { rpc: async (name, args) => (name === 'hr_bank_move_many' ? { ok: true, body: { ok: true, count: args.p_items.length } } : { ok: true, body: no() ? { ok: false, error: 'hunt_open' } : { ok: true } }) } };
    return (o.putAway || Picks.putAway)({ account, cs: { slot: 0, status: 'ready', read: () => null, load: async () => {}, resync: async () => {} } }, stacks, rares, null);
  };
  const said = (r) => (o.putWords || Picks.putWords)(r, null), two = ['wolf_pelt', 'coal'], many = Array.from({ length: 201 }, (_, i) => rare(i));
  const half = await run(two, [rare(1)], () => true);
  must(half.ok === true && half.count === 2 && !half.pieces.length && !!half.stopped, 'two stacks in and the Rare refused answered ' + JSON.stringify(half));
  if (half.ok) must(said(half).startsWith('Deposited 2 stacks') && said(half).length > 'Deposited 2 stacks · '.length, 'a deposit that stopped half way reads ' + JSON.stringify(said(half)));
  let n = 0;
  const part = await run([], many, () => ++n > 1);
  must(part.ok === true && part.pieces.length === 200 && !!part.stopped, 'the second 200 Rares refused answered ' + JSON.stringify([part.ok, part.pieces && part.pieces.length]));
  const none = await run([], [rare(1)], () => true), all = await run(two, [rare(1)], () => false);
  must(none.ok === false && none.error === 'hunt_open', 'a deposit that moved nothing answered ' + JSON.stringify(none));
  must(all.ok === true && !all.stopped && said(all) === 'Deposited 2 stacks, 1 Rare', 'a whole deposit reads ' + JSON.stringify(all.ok ? said(all) : all));
  return bad;
}

/** II-12 (async too): the Key Ring's Deposit. `o.deposit`: a planted defect. */
export async function ringChecks(o = {}) {
  const bad = [], must = (ok, say) => { if (!ok) bad.push('II-12 ' + say); };
  const press = async (body, hunt) => {
    const calls = [], sc = { pending: false, msg: '' }, env = { key_ring: { unlocked: true, offer: null, keys: [{ item: 'tower_key_bronze', qty: 2 }] }, hunt };
    const cs = { slot: 1, status: 'ready', read: (k) => env[k] ?? null, load: async () => {}, resync: async () => {} };
    await (o.deposit || Ring.depositRingKey)({ sc, cs, account: { server: { rpc: async (name, a) => { calls.push([name, a.p_slot, a.p_item, a.p_qty]); return { ok: true, body }; } } } }, () => {});
    return { calls, msg: sc.msg };
  };
  const ok = await press({ ok: true }, null), full = await press({ ok: false, error: 'bank_full' }, null);
  must(same(ok.calls, [['hr_key_ring_store', 1, 'tower_key_bronze', 2]]) && ok.msg === 'Deposited 1 stack', 'a key\'s Deposit sent ' + JSON.stringify(ok));
  const out = await press({ ok: true }, { session_id: 'h1', ended: false });
  must(!out.calls.length, 'a key was sent to Storage from a hunt');
  must(full.msg === 'Storage full', 'a full Storage reads ' + JSON.stringify(full.msg));
  return bad;
}

async function selftest() {
  let n = 0;
  const say = (ok, words) => { if (!ok) n += 1; console.log((ok ? '  ok    ' : '  FAIL  ') + words); };
  const red = (o, rule) => checks(o).some((b) => b.startsWith(rule));
  say(!checks().length && !(await chestChecks()).length, 'the tree is green');
  say(red({ inGroup: (id, g) => g === 'all' || (kindOf(id) !== 'junk' && Kinds.inGroup(id, g)) }, 'II-1'), 'II-1: junk under no tab is red');
  say(red({ rareShown: (st) => Picks.rareShown({ ...st, group: st.group === 'all' ? 'rares' : st.group }) }, 'II-13'), 'II-13: the account\'s Rares drawn in the bag again is red');
  say(red({ junkIds: (items) => Kinds.junkIds(items, null) }, 'II-2'), 'II-2: a locked stack in the sale is red');
  say(red({ junkIds: (items) => items.map((r) => r.id) }, 'II-2'), 'II-2: gear in the sale is red');
  say(red({ wornSum: (eq, k) => Sums.wornSum({ helmet: eq.helmet }, k) }, 'II-3'), 'II-3: one piece read for the set is red');
  say(red({ wornItemLevel: (eq, p, tp) => Sums.wornItemLevel(eq, {}, tp) }, 'II-3'), 'II-3: a Rare read as its base is red');
  say(red({ wornItemLevel: (eq, p) => Sums.wornItemLevel(eq, p) }, 'II-3'), 'II-3: Temper left out is red');
  say(red({ wornItemLevel: (eq, p, tp) => (eq.helmet === 'bronze_helm' ? 0 : Sums.wornItemLevel(eq, p, tp)) }, 'II-3'), 'II-3: a starter piece counted as 0 is red');
  say(red({ wornItemLevel: (eq, p, tp) => (Object.values(tp || {}).some((r) => r.itemLevel === 0) ? 0 : Sums.wornItemLevel(eq, p, tp)) }, 'II-3'), 'II-3: a Temper row at 0 left at 0 is red');
  say(red({ pageShows: (st, set, tab) => (st.sc.tab === tab ? 'bag' : tab) }, 'II-10'), 'II-10: a foot page left under the slot\'s list is red');
  say(red({ snapOf: () => null }, 'II-4'), 'II-4: a window that never docks is red');
  say(red({ leftDock: (e, g, panels) => Place.leftDock(e, g, panels) }, 'II-4'), 'II-4: a left dock over Leave Hunt is red');
  say(red({ leftDock: (e, g, panels, bar) => Place.leftDock(e, g, [], bar) }, 'II-4'), 'II-4: a left dock over the party is red');
  say(red({ clearPart: (e) => e }, 'II-4'), 'II-4: a window pushed under the target\'s frame is red');
  say(red({ plateUnder: () => false }, 'II-9'), 'II-9: a plate over the Hunt Report is red');
  say(red({ plateUnder: () => true }, 'II-9'), 'II-9: a plate hidden beside the report is red');
  say(red({ PLATE_RISE: 0 }, 'II-9'), 'II-9: HEROES over the hunt\'s name plate is red (T135)');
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
  say(!(await ringChecks()).length, 'II-12: the tree is green');
  say((await ringChecks({ deposit: async () => {} })).length > 0, 'II-12: a Deposit that sends nothing is red');
  say(!(await halfChecks()).length, 'II-11: the tree is green');
  say((await halfChecks({ putAway: async (...a) => { const r = await Picks.putAway(...a); return r.stopped || r; } })).length > 0, 'II-11: a refusal said alone over stacks that moved is red');
  say((await halfChecks({ putWords: (r) => Picks.putWords({ ...r, stopped: null }) })).length > 0, 'II-11: a refusal nobody hears of is red');
  const kit = (name) => readFileSync(new URL(name, KIT));
  say(slotChecks({ file: (n2) => kit(n2 === 'sil-belt.png' ? 'sil-gloves.png' : n2) }).some((b) => b.includes('look the same')), 'II-10: two slots with one picture are red');
  say(slotChecks({ dim: 0.35 }).some((b) => b.includes('too dark')), 'II-10: a silhouette as dark as its socket is red');
  say(slotChecks({ file: (n2) => kit(n2 === 'sil-ring.png' ? 'sil-shield.png' : n2) }).some((b) => b.includes('no hole')), 'II-10: a ring with no hole is red');
  say(slotChecks({ dollTip: () => {} }).length > 0, 'II-10: an empty slot that names nothing is red');
  console.log(n ? `iron-inventory selftest: ${n} FAILED` : 'iron-inventory selftest: ok');
  return n ? 1 : 0;
}

try {
  if (process.argv.includes('--selftest')) process.exitCode = await selftest();
  else {
    const bad = checks().concat(slotChecks(), await chestChecks(), await halfChecks(), await ringChecks());
    for (const b of bad) console.log('  ✗ ' + b);
    console.log(bad.length ? `iron-inventory: ${bad.length} problem(s)` : '✓ iron-inventory: every item has one tab, the junk sale spares locks and gear, the worn set adds up, the docks clear the HUD, and Storage keeps its bag');
    process.exitCode = bad.length ? 1 : 0;
  }
} catch (e) { console.error('iron-inventory: harness error: ' + (e && e.stack ? e.stack : e)); process.exitCode = 2; }
