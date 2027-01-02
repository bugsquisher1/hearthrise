#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/rare-lock-client.mjs — LOCK ITEM ON A RARE (2950-rare-lock.sql; owner, 2026-12-25, on a Rare's Item Details: "no lock?"). The server holds the
// lock (tests/rare-lock-db.mjs); this is what the page shows and sends.
//
//   node tests/rare-lock-client.mjs            the rules, over the windows' own markup and presses on a stub server
//   node tests/rare-lock-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Rare lock - Lock Item on a Rare, what is off while it is locked, and no sale or deposit of several takes it
// ci-run: node tests/rare-lock-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-lock-client.mjs --mutate
//
// mutant-anchors: src/session/piece-sections.js src/session/piece-intents.js src/shell/windows/inventory/iron-item.js src/shell/windows/inventory/item-presses.js src/shell/windows/inventory/item-acts.js src/shell/windows/inventory/rare-picks.js src/shell/windows/shop.js src/shell/windows/all-heroes/sell.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   LC-1  a Rare's row says locked only when the server does; the ask names each Rare once and what to set
//   LC-2  Item Details has Lock Item on a free and on a worn Rare; one press locks the whole cell of identical Rares, and unlocks it again
//   LC-3  locked: Sell, List on Market, Reroll Trait and Carry Over are off, Deposit is not, and Unlock Item stands with them
//   LC-4  several picked: a sale leaves the locked ones out and names them, one locked after the question stops it, and Lock covers stacks and Rares
//   LC-5  the Shop and All Heroes sell no locked Rare
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const id = (n) => String(n).repeat(8) + '-1111-4111-8111-' + String(n).repeat(12);
const DOC = { querySelector: () => null, documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null), dataset: { ui: 'iron' }, classList: { contains: () => false } } };
const wait = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)); };

async function pure(base) {
  const out = [], u = async (p) => import(pathToFileURL(join(base, p)).href), must = (ok, say) => { if (!ok) out.push(say); };
  const I = 'src/shell/windows/inventory/', A = await u(I + 'item-acts.js'), P = await u(I + 'item-presses.js'), F = await u(I + 'item-facts.js'), D = await u(I + 'iron-item.js');
  const S = await u(I + 'state.js'), R = await u(I + 'rare-picks.js'), Sec = await u('src/session/piece-sections.js'), Ask = await u('src/session/piece-intents.js');
  const Shop = await u('src/shell/windows/shop.js'), All = await u('src/shell/windows/all-heroes/sell.js');

  /* one hero with `rares` identical Rares, the first `held` of them locked, on a server that does as it is asked */
  const world = ({ rares = 2, held = 0, worn = false, lockedStacks = [] } = {}) => {
    const row = (n) => ({ id: id(n), base: 'mithril_helm', rarity: 'rare', il: 5, sell: 900, traits: [{ id: 'goaded', rank: 1 }], signature: null, worn: worn ? { slot: 0, equip_slot: 'helmet' } : null, escrow: null, ...(n <= held ? { locked: true } : {}) });
    const sent = [], view = { equipment: { weapon: 'steel_sword', ...(worn ? { helmet: 'mithril_helm' } : {}) }, inventory: { coal: 5 }, skills: {}, level: { xp: 1, level: 64, into: 0, need: 100 }, state: { gold: 5, name: 'Hollis' },
      pieces: { pieces: Array.from({ length: rares }, (_, i) => row(i + 1)), sell_left: 25, give_left: 1 } };
    const cs = { slot: 0, status: 'ready', record: { residue: {} }, read: (k) => view[k], now: () => 1, load: async () => true, resync: async () => true, setResidue: () => {}, edgeIntent: async () => ({ ok: true }) };
    const account = { characters: () => [cs], server: { rpc: async (name, args) => {
      sent.push([name, args]);
      if (name === 'hr_piece_lock') view.pieces = { ...view.pieces, pieces: view.pieces.pieces.map((p) => { const q = { ...p }; if (args.p_pieces.includes(p.id)) { delete q.locked; if (args.p_locked) q.locked = true; } return q; }) };
      return { ok: true, body: { ok: true } };
    } } };
    const ctx = { character: cs, account, peers: () => [], doc: DOC, wm: null, refresh: () => {} }, sc = S.stateOf(ctx).sc;
    const st = () => Object.assign({}, S.stateOf(ctx), { level: 64, away: false, rules: { locked: new Set(lockedStacks), loot: {} } });
    const html = () => { const s = st(), sub = F.subjectOf(s), rows = F.heroRows(s, sub); return P.actsHtml(s, ctx, sub, { rows, mine: rows[0], price: sub.piece ? sub.piece.sell : null, slim: false }); };
    const press = async (act) => { A.actItem(ctx, act, { type: 'click' }, { disabled: false, getAttribute: () => null, hasAttribute: () => false, matches: () => false, classList: { contains: () => false } }, () => {}); await wait(); };
    return { sent, view, cs, ctx, sc, st, html, press };
  };
  const off = (h) => [...h.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].filter((m) => /\bdisabled\b/.test(m[1])).map((m) => m[2]);
  const has = (h) => [...h.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

  /* LC-1 */
  const two = world({ held: 1 }), seen = Sec.freePiecesOf(two.cs);
  two.view.pieces.pieces[1].locked = 'yes';
  must(seen[0].locked === true && Sec.freePiecesOf(two.cs)[1].locked === false, 'LC-1 the rows read locked ' + Sec.freePiecesOf(two.cs).map((p) => p.locked).join());
  const bad = [[], [seen[0], seen[0]], [{ id: 'x' }]];
  for (const l of bad) { const r = await Ask.lockPieces(two.ctx.account, two.cs, l, true); must(!r.ok && !two.sent.length, 'LC-1 a malformed list was sent'); }

  /* LC-2, LC-3 */
  const w = world(); w.sc.piece = id(1);
  must(!off(w.html()).length && !has(w.html()).includes('Unlock Item'), 'LC-2 unlocked, the presses are ' + has(w.html()).join() + ', off ' + off(w.html()).join());
  await w.press('m-lock');
  const [verb, args] = w.sent[0] || ['', {}];
  must(w.sent.length === 1 && verb === 'hr_piece_lock' && args.p_locked === true && args.p_pieces.slice().sort().join() === [id(1), id(2)].join(), 'LC-2 Lock Item on two of one Rare sent ' + JSON.stringify(w.sent));
  /* its presses stand in two groups, one open at a time: Rework and More (Tyler 2026-12-28) */
  const shut = w.html(); await w.press('it-rework'); const works = w.html(); await w.press('it-rest'); const h = w.html();
  must(off(shut).join().startsWith('Sell') && off(shut).length === 1 && has(shut).includes('Unlock Item') && works.includes('<b>Reroll Trait</b>') && works.includes('<b>Move Trait</b>') && off(works).filter((x) => x === 'Choose').length === 2 && off(works).length === 3, 'LC-3 locked, off with its groups shut is ' + off(shut).join() + ', with Rework open ' + off(works).join());
  must(off(h).length === 2 && off(h).some((y) => y.startsWith('List on Market')) && off(h).some((x) => x.startsWith('Sell')), 'LC-3 locked, what is off is ' + off(h).join());
  must(has(h).includes('Unlock Item') && /Item Locked/.test(h) && has(h).some((x) => x.startsWith('Deposit')) && !off(h).some((x) => x.startsWith('Deposit')), 'LC-3 locked, the presses are ' + has(h).join());
  await w.press('m-lock');
  must(w.sent.length === 2 && w.sent[1][1].p_locked === false && !off(w.html()).length, 'LC-2 Unlock Item sent ' + JSON.stringify(w.sent[1]));
  for (const worn of [false, true]) {
    const x = world({ rares: 1, worn }), s = x.st(), piece = worn ? Sec.wornPieceOf(x.cs, 'helmet') : Sec.freePiecesOf(x.cs)[0];
    const icon = (/<button[^>]*data-hs-act="m-lock"[^>]*>/.exec(D.headHtml(s, x.ctx, { id: 'mithril_helm', slot: worn ? 'helmet' : null, piece, qty: 1 }, 900, false)) || [''])[0];
    must(/Lock Item/.test(icon) && !/disabled/.test(icon), 'LC-2 a ' + (worn ? 'worn' : 'free') + ' Rare\'s lock is ' + icon);
  }

  /* LC-4 */
  const mix = world({ rares: 3, held: 1 }), st = mix.st(), plan = (s) => R.rarePlan(s);
  mix.sc.sel = new Set(Sec.freePiecesOf(mix.cs).map((p) => R.rareKey(p.id)));
  const sale = plan(st);
  must(sale.list.length === 2 && sale.total === 1800 && sale.locked.length === 1 && !sale.list.some((p) => p.locked), 'LC-4 a sale of three with one locked is ' + sale.list.length + ' for ' + sale.total + ', locked ' + (sale.locked || []).length);
  must(R.planStands(st, sale) === true, 'LC-4 CONTROL an unchanged sale does not stand');
  mix.view.pieces = { ...mix.view.pieces, pieces: mix.view.pieces.pieces.map((p) => ({ ...p, locked: true })) };
  must(R.planStands(mix.st(), sale) === false, 'LC-4 a Rare locked after the question is still sold');
  const lk = world({ rares: 2, held: 1, lockedStacks: ['coal'] }), free = Sec.freePiecesOf(lk.cs);
  must(R.allLocked(lk.st(), ['coal'], [free[0]]) && !R.allLocked(lk.st(), ['coal'], free) && !R.allLocked(lk.st(), ['iron_ore'], [free[0]]), 'LC-4 what counts as all locked');
  await R.lockPicked(lk.st(), ['coal'], free, true);
  must(lk.sent.length === 1 && lk.sent[0][0] === 'hr_piece_lock' && lk.sent[0][1].p_pieces.join() === id(2), 'LC-4 Lock over a locked stack, a locked Rare and a free one sent ' + JSON.stringify(lk.sent));

  /* LC-5 */
  const sales = Shop.pieceSales(world({ held: 1 }).cs).pieces;
  must(sales.length === 2 && !!sales.find((x) => x.piece.locked).why && !sales.find((x) => !x.piece.locked).why, 'LC-5 the Shop\'s reasons are ' + sales.map((x) => x.why).join());
  const cells = Sec.freePiecesOf(world({ held: 1 }).cs).map((p) => ({ kind: 'p', id: p.base, piece: p, locked: p.locked, qty: 1 }));
  const gone = All.salePlan({ account: { characters: () => [] }, peers: () => [], character: world({ held: 1 }).cs }, cells);
  must(gone.rares.length === 1 && gone.total === 900 && gone.locked === 1, 'LC-5 All Heroes sells ' + gone.rares.length + ' for ' + gone.total);
  return out;
}

const W = 'src/shell/windows/inventory/';
const MUTANTS = [
  ['LC-1 any word from the server locks', 'src/session/piece-sections.js', 'locked: r.locked === true', 'locked: !!r.locked'],
  ['LC-1 one Rare named twice', 'src/session/piece-intents.js', ' && new Set(ids).size === ids.length', ''],
  ['LC-2 one of the cell locks', W + 'item-acts.js', 'lockPieces(st.account, st.cs, sub.same || [sub.piece], on)', 'lockPieces(st.account, st.cs, [sub.piece], on)'],
  ['LC-2 a Rare has no lock (the report)', W + 'iron-item.js', "sub.slot && !piece ? ''", "piece ? ''"],
  ['LC-3 the Shop press stays on', W + 'item-presses.js', 'sellPress(st, sub, o, k, p.locked)', 'sellPress(st, sub, o, k, false)'],
  ['LC-3 the Market press stays on', W + 'item-presses.js', "market(st, under, { 'data-piece': p.id }, p.locked)", "market(st, under, { 'data-piece': p.id }, false)"],
  ['LC-3 no way to unlock beside them', W + 'item-presses.js', "if (held) k.btn(k.rest, t('details.unlock'), 'm-lock', '');", ''],
  ['LC-4 a sale of several takes the locked one', W + 'rare-picks.js', 'pieces = all.filter((p) => !p.locked), priced', 'pieces = all, priced'],
  ['LC-4 locked after the question, it is sold', W + 'rare-picks.js', 'free(st).filter((p) => !p.locked).map', 'free(st).map'],
  ['LC-5 the Shop offers it', 'src/shell/windows/shop.js', 'why: p.locked ? REFUSAL_WORDS.item_locked : p.sell', 'why: p.sell'],
  ['LC-5 All Heroes sells it', 'src/shell/windows/all-heroes/sell.js', "x.kind === 'p' && !x.locked && x.piece.sell", "x.kind === 'p' && x.piece.sell"],
];

process.exitCode = await runPureGuard({ guard: 'tests/rare-lock-client.mjs', green: 'Lock Item is on every Rare, a locked one is off for what would take it, and no sale of several has it', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
