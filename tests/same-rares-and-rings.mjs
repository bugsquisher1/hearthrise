#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/same-rares-and-rings.mjs — SEVERAL OF ONE RARE ARE ONE QUESTION, A THIRD RING ASKS WHICH IT REPLACES, AND THE SHOP DELIVERS A RING TO THE HERO
// ON SCREEN (?ui=iron; a player's report, 2026-12-24: item-presses.js, item-acts.js, item-verdicts.js ringsOf, shop-iron/compare.js buyerOf).
//
//   node tests/same-rares-and-rings.mjs            the rules, over the window's own markup and presses on a stub server
//   node tests/same-rares-and-rings.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Item Details - all of one Rare at once, which ring a third replaces, a ring bought goes to the hero on screen
// ci-run: node tests/same-rares-and-rings.mjs
// ci-run: node tools/mutant-gate.mjs node tests/same-rares-and-rings.mjs --mutate
//
// mutant-anchors: src/shell/windows/inventory/item-presses.js src/shell/windows/inventory/item-acts.js src/shell/windows/inventory/rare-picks.js src/shell/item-verdicts.js src/shell/windows/shop-iron/compare.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   SR-1  a cell of four identical Rares asks to sell or break down one or all four, a lone Rare asks as it did; never more than the day's sales left
//   SR-2  Sell All is one ask that names each, the cell's own last; Break Down All is one ask a Rare and stops at the first the server refuses; one sends
//         one, and the window stays on the cell;
//         a copy that came after the question was drawn is not sold by it
//   SR-3  Deposit puts the whole cell in with one ask
//   SR-4  with both ring slots filled Item Details has a press for each ring, named, the weaker first; each sends its own slot; a finger free, one press as before;
//         a second copy of a worn ring replaces the other one
//   SR-5  a perk ring bought while a hero with better plain rings is on screen goes to that hero; armor it has no use for still goes to the one it helps
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const id = (n) => String(n).repeat(8) + '-1111-4111-8111-' + String(n).repeat(12);
const DOC = { querySelector: () => null, documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null), dataset: { ui: 'iron' }, classList: { contains: () => false } } };
const wait = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)); };

async function pure(base) {
  const out = [], u = async (p) => import(pathToFileURL(join(base, p)).href), must = (ok, say) => { if (!ok) out.push(say); };
  const A = await u('src/shell/windows/inventory/item-acts.js'), P = await u('src/shell/windows/inventory/item-presses.js'), F = await u('src/shell/windows/inventory/item-facts.js');
  const S = await u('src/shell/windows/inventory/state.js'), C = await u('src/shell/windows/shop-iron/compare.js');

  /* one hero with `rares` identical Rares and what it wears; the server takes `takes` asks, then refuses */
  const world = ({ rares = 4, left = 25, eq = {}, bag = {}, takes = 99 } = {}) => {
    const row = (n) => ({ id: id(n), base: 'mithril_helm', rarity: 'rare', il: 5, sell: 900, traits: [{ id: 'goaded', rank: 1 }], signature: null, worn: null, escrow: null });
    const sent = [], view = { equipment: { weapon: 'steel_sword', ...eq }, inventory: bag, skills: {}, level: { xp: 1, level: 64, into: 0, need: 100 }, state: { gold: 5, name: 'Hollis' },
      pieces: { pieces: Array.from({ length: rares }, (_, i) => row(i + 1)), sell_left: left, give_left: 1 } };
    const gone = (x) => { view.pieces = { ...view.pieces, pieces: view.pieces.pieces.filter((p) => !x.includes(p.id)) }; };
    const cs = { slot: 0, status: 'ready', record: { residue: {} }, read: (k) => view[k], now: () => 1, load: async () => true, resync: async () => true, setResidue: () => {},
      edgeIntent: async (verb, args) => { sent.push([verb, args]); return { ok: true }; } };
    const account = { characters: () => [cs], server: { rpc: async (name, args) => {
      sent.push([name, args.p_piece || args.p_pieces]);
      if (sent.length > takes) return { ok: true, body: { ok: false, error: 'rate_limited' } };
      gone([].concat(args.p_piece || args.p_pieces));
      return { ok: true, body: { ok: true } };
    } } };
    const ctx = { character: cs, account, peers: () => [], doc: DOC, wm: null, refresh: () => {} }, sc = S.stateOf(ctx).sc;
    const html = () => { const st = S.stateOf(ctx), sub = F.subjectOf(st); if (!sub) return ''; const rows = F.heroRows(st, sub);
      return P.actsHtml(Object.assign({}, st, { level: 64, away: false }), ctx, sub, { rows, mine: rows[0], price: sub.piece ? sub.piece.sell : null, slim: false }); };
    const press = async (act, attrs = {}) => { const el = { disabled: false, getAttribute: (k) => (k in attrs ? String(attrs[k]) : null), hasAttribute: (k) => k in attrs, matches: () => false, classList: { contains: () => false } };
      A.actItem(ctx, act, { type: 'click' }, el, () => {}); await wait(); };
    return { sent, view, sc, html, press, row };
  };
  const words = (h) => [...h.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
  const allOf = (h) => Number((/data-all="(\d+)"/.exec(h) || [])[1] || 0);

  /* SR-1, SR-2 */
  const w = world(); w.sc.piece = id(1);
  await w.press('it-sell');
  must(words(w.html()).join() === 'Cancel,Sell One,Sell All (4)' && /3,600/.test(w.html()), 'SR-1 four of one Rare ask to sell ' + words(w.html()).join());
  w.view.pieces.pieces.push(w.row(5));
  await w.press('it-yes', { 'data-all': 4 });
  must(w.sent.length === 1 && w.sent[0][0] === 'hr_piece_sell_many' && new Set(w.sent[0][1]).size === 4, 'SR-2 Sell All (4) with a fifth just found sent ' + JSON.stringify(w.sent));
  const last = world(); last.sc.piece = id(1); await last.press('it-sell'); await last.press('it-yes', { 'data-all': 4 });
  must(last.sent.length === 1 && last.sent[0][1].length === 4 && last.sent[0][1][3] === id(1), 'SR-2 the cell\'s own Rare did not go last: ' + JSON.stringify(last.sent));
  const one = world(); one.sc.piece = id(1); await one.press('it-sell'); await one.press('it-yes');
  must(one.sent.length === 1 && one.sent[0][1] !== id(1) && one.sc.piece === id(1), 'SR-2 Sell One sent ' + JSON.stringify(one.sent) + ' and the window stands on ' + one.sc.piece);
  const cut = world({ takes: 2 }); cut.sc.piece = id(1); await cut.press('it-ask', { 'data-ask': 'break' });
  must(words(cut.html()).join() === 'Cancel,Break Down One,Break Down All (4)', 'SR-1 four of one Rare ask to break down ' + words(cut.html()).join());
  await cut.press('it-yes', { 'data-all': 4 });
  must(cut.sent.length === 3 && cut.sent.every(([v]) => v === 'hr_piece_break') && cut.view.pieces.pieces.length === 2, 'SR-2 a refusal did not stop Break Down All: ' + JSON.stringify(cut.sent));
  const lone = world({ rares: 1 }); lone.sc.piece = id(1); await lone.press('it-sell');
  must(words(lone.html()).join() === 'Cancel,Sell', 'SR-1 a lone Rare asks ' + words(lone.html()).join());
  const few = world({ left: 2 }); few.sc.piece = id(1); await few.press('it-sell');
  must(allOf(few.html()) === 2, 'SR-1 with two sales left today All is ' + allOf(few.html()));
  /* SR-3 */
  const put = world(); put.sc.piece = id(1); await put.press('it-rest');   // Deposit stands under More (Tyler 2026-12-28)
  must(words(put.html()).includes('Deposit All (4)'), 'SR-3 the presses of four of one Rare: ' + words(put.html()).join());
  await put.press('it-store');
  must(put.sent.length === 1 && put.sent[0][0] === 'hr_piece_store' && put.sent[0][1].length === 4, 'SR-3 Deposit sent ' + JSON.stringify(put.sent));

  /* SR-4 */
  const third = world({ rares: 0, eq: { ring1: 'flint_ring', ring2: 'seam_jasper_band' }, bag: { bellows_ring: 1 } });
  third.sc.cursor = 'bellows_ring';
  const over = [...third.html().matchAll(/data-hs-act="it-equip"[^>]*data-slot="(\w+)"[^>]*>([^<]*)</g)].map((m) => m[1] + ' ' + m[2]);
  must(over.join() === 'ring1 Replace Flint Ring,ring2 Replace Seam Jasper Band', 'SR-4 a third ring offers ' + over.join() + ' of ' + words(third.html()).join());
  await third.press('it-equip', { 'data-hero': 0, 'data-slot': 'ring2' });
  must(third.sent.length === 1 && JSON.stringify(third.sent[0][1]) === '{"equip":{"ring2":"bellows_ring"}}', 'SR-4 replacing the second ring sent ' + JSON.stringify(third.sent));
  const free = world({ rares: 0, eq: { ring1: 'flint_ring' }, bag: { bellows_ring: 1 } }); free.sc.cursor = 'bellows_ring';
  must(/^Equip on/.test(words(free.html())[0]) && !/Replace/.test(free.html()), 'SR-4 with a finger free the presses are ' + words(free.html()).join());
  const twin = world({ rares: 0, eq: { ring1: 'flint_ring', ring2: 'seam_jasper_band' }, bag: { flint_ring: 1 } }); twin.sc.cursor = 'flint_ring';
  must(words(twin.html())[0] === 'Replace Seam Jasper Band' && !/Replace Flint/.test(twin.html()), 'SR-4 a second Flint Ring offers ' + words(twin.html()).join());

  /* SR-5 */
  const wearer = (slot, equipment, level = 64) => ({ slot, status: 'ready', record: { residue: {} }, read: (k) => ({ equipment, inventory: {}, skills: {}, level: { xp: 1, level, into: 0, need: 100 }, state: { gold: 5, name: 'H' + slot } })[k] });
  const rich = wearer(0, { weapon: 'steel_sword', ring1: 'seam_jasper_band', ring2: 'seam_jasper_band', body: 'mithril_platebody' }), bare = wearer(1, { weapon: 'steel_sword' });
  const goes = (item) => C.buyerOf(C.fitsOf([rich, bare], item), rich).slot;
  must(goes('flint_ring') === 0, 'SR-5 a Flint Ring bought on the hero with better plain rings goes to hero ' + goes('flint_ring'));
  /* a copy for the other hand, a pair already on, a Level still to reach: the hero on screen all the same, whichever of the party it is */
  for (const [what, item, eq, lvl] of [['a copy of the worse ring it wears', 'flint_ring', { ring1: 'flint_ring', ring2: 'seam_jasper_band' }, 64], ['a third copy', 'flint_ring', { ring1: 'flint_ring', ring2: 'flint_ring' }, 64], ['a ring for a later Level', 'seam_jasper_band', {}, 1], ['the first ring', 'flint_ring', {}, 64]]) {
    for (const at of [0, 1, 2, 3]) {
      const party = [0, 1, 2, 3].map((n) => (n === at ? wearer(n, { weapon: 'steel_sword', ...eq }, lvl) : wearer(n, { weapon: 'steel_sword' }))), to = C.buyerOf(C.fitsOf(party, item), party[at]).slot;
      must(to === at, 'SR-5 ' + what + ' bought on hero ' + at + ' goes to hero ' + to);
    }
  }
  must(goes('steel_platebody') === 1, 'SR-5 a weaker body armor goes to hero ' + goes('steel_platebody') + ', not the one it helps');
  return out;
}

const W = 'src/shell/windows/inventory/';
const MUTANTS = [
  ['SR-1 more is offered than the day sells', W + 'item-presses.js', 'Math.min(sub.same.length, piecesOf(st.cs).sellLeft)', 'sub.same.length'],
  ['SR-2 what is there now is sold, not what was asked', W + 'item-acts.js', 'sellPicked(st, [], sub.same.slice(0, all))', 'sellPicked(st, [], sub.same)'],
  ['SR-2 the window leaves a cell that still has copies', W + 'item-acts.js', 'one = sub.same[0]', 'one = p'],
  ['SR-2 a refusal does not stop it', W + 'rare-picks.js', 'if (!r.ok) return n ? { ok: true, n, stopped: r } : r;\n    n++;', 'if (r.ok) n++;'],
  ['SR-3 one Rare of the cell is deposited', W + 'item-acts.js', 'putAway(st, [], sub.same, chest)', 'putAway(st, [], [p], chest)'],
  ['SR-4 the press forgets its slot', W + 'item-acts.js', "repaint, false, el.getAttribute('data-slot'))", 'repaint)'],
  ['SR-4 one press for two rings', 'src/shell/item-verdicts.js', 'if (all.length < 2 || item.worn', 'if (all.length < 9 || item.worn'],
  ['SR-5 a copy goes to another hero', 'src/shell/windows/shop-iron/compare.js', 'WORN_ON.includes(mine.slot)', "(WORN_ON.includes(mine.slot) && mine.verdict !== 'worn')"],
  ['SR-5 a perk ring goes to whoever it helps most', 'src/shell/windows/shop-iron/compare.js', "Object.freeze(['ring1', 'ring2', 'necklace', 'earrings', 'cape'])", 'Object.freeze([])'],
];

process.exitCode = await runPureGuard({ guard: 'tests/same-rares-and-rings.mjs', green: 'all of one Rare in one question, each ring by name, a ring bought for the hero on screen', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
