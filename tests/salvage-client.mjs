#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/salvage-client.mjs — SALVAGE ON THE SCREEN (src/session/salvage.js, src/shell/salvage-words.js; 3440-salvage.sql; Tyler, 2026-12-28).
//
//   node tests/salvage-client.mjs            the guard
//   node tests/salvage-client.mjs --mutate   the proof: each planted defect turns its case red
//
// THE MEASURE: the real Item Details (item-presses.js, item-acts.js) and the Shop's sale over a stand-in server.
//   SV-1 A RARE HAS ONE PRESS: Salvage at the server's price, never Sell or Break Down beside it. It asks first, naming the gold, the parts and how far the
//        next second Trait is, and sends ONE hr_piece_salvage with each Rare at its own price. All of a cell goes in one press.
//   SV-2 WHAT DOES NOT SALVAGE IS SOLD: a Signature, and every Rare while the server says nothing of salvage. A pick of both sends one ask for each.
//   SV-3 MAKE VERY RARE is off under the count, saying it; on at it, it asks with the fee and sends that fee. A Rare that holds two Traits shows them and
//        nothing else, sends the one taken, and is in no list of free Rares.
//
// ci-step: client-guards | Salvage - one press for a spare Rare, its gold and parts said first; a second Trait paid once and chosen
// ci-run: node tests/salvage-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/salvage-client.mjs --mutate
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
  const S = await u('src/shell/windows/inventory/state.js'), V = await u('src/session/salvage.js'), Q = await u('src/session/piece-sections.js'), B = await u('src/core/break-down.js');

  const row = (n, o = {}) => ({ id: id(n), base: 'mithril_helm', rarity: 'rare', il: 45, sell: 900, traits: [{ id: 'goaded', rank: 1 }], signature: null, worn: null, escrow: null, forge_fee: 50000, ...o });
  const world = (pieces, { have = 12, salvage = true, gold = 90000, left = 25 } = {}) => {
    const sent = [], view = { equipment: { weapon: 'steel_sword' }, inventory: {}, skills: {}, level: { xp: 1, level: 64, into: 0, need: 100 }, state: { gold, name: 'Hollis' },
      pieces: { pieces, sell_left: left, give_left: 1, ...(salvage ? { salvage: { have, need: 20, rare: 1, very_rare: 5 } } : {}) } };
    const cs = { slot: 0, status: 'ready', record: { residue: {} }, read: (k) => view[k], now: () => 1, load: async () => true, resync: async () => true, setResidue: () => {} };
    const account = { characters: () => [cs], server: { rpc: async (name, args) => { sent.push([name, args]); return { ok: true, body: { ok: true } }; } } };
    const ctx = { character: cs, account, peers: () => [], doc: DOC, wm: null, refresh: () => {} }, sc = S.stateOf(ctx).sc;
    const html = () => { const st = S.stateOf(ctx), sub = F.subjectOf(st); if (!sub) return ''; const rows = F.heroRows(st, sub);
      return P.actsHtml(Object.assign({}, st, { level: 64, away: false }), ctx, sub, { rows, mine: rows[0], price: sub.piece ? sub.piece.sell : null, slim: false }); };
    const press = async (act, attrs = {}) => { const el = { disabled: false, getAttribute: (k) => (k in attrs ? String(attrs[k]) : null), hasAttribute: (k) => k in attrs, matches: () => false, classList: { contains: () => false } };
      A.actItem(ctx, act, { type: 'click' }, el, () => {}); await wait(); };
    return { sent, view, sc, html, press, cs, account };
  };
  const words = (h) => [...h.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
  const js = (x) => JSON.stringify(x).slice(0, 300);

  /* SV-1 */
  const w = world([1, 2, 3].map((n) => row(n))); w.sc.piece = id(1);
  must(words(w.html()).includes('Salvage for 900 gp') && !words(w.html()).some((x) => /^Sell|Break/.test(x)), 'SV-1 a Rare\'s presses are ' + words(w.html()).join());
  await w.press('it-sell');
  const asked = w.html(), parts = [1, 2, 3].reduce((n, k) => n + B.breakParts({ id: id(k), traits: row(k).traits })[0].qty, 0);
  must(!w.sent.length && words(asked).join() === 'Cancel,Salvage One,Salvage All (3)' && /2,700/.test(asked) && />Gold<\/span><b[^>]*>\+/.test(asked) && /Very Rare Upgrade<\/span><b>15 \/ 20 Rares Salvaged/.test(asked) && !/Shop Value/.test(asked) && /Buy Back/.test(asked), 'SV-1 the question reads ' + asked.replace(/<[^>]*>/g, ' ').slice(0, 300));
  must([...asked.matchAll(/>\+(\d+)</g)].reduce((n, m) => n + Number(m[1]), 0) === parts, 'SV-1 the question does not name the ' + parts + ' parts');
  await w.press('it-yes', { 'data-all': 3 });
  must(w.sent.length === 1 && w.sent[0][0] === 'hr_piece_salvage' && new Set(w.sent[0][1].p_pieces).size === 3 && w.sent[0][1].p_gold.join() === '900,900,900', 'SV-1 Salvage All sent ' + js(w.sent));
  const one = world([row(1), row(2)]); one.sc.piece = id(1); await one.press('it-sell'); await one.press('it-yes');
  must(one.sent.length === 1 && one.sent[0][1].p_pieces.join() === id(2), 'SV-1 Salvage One sent ' + js(one.sent));

  /* SV-2 */
  const sig = row(4, { rarity: 'signature', signature: 'long_way_round', sell: 8000 }), s = world([sig]); s.sc.piece = id(4);
  must(words(s.html()).includes('Sell for 8,000 gp') && !words(s.html()).some((x) => /Salvage|Make Very Rare/.test(x)), 'SV-2 a Signature\'s presses are ' + words(s.html()).join());
  const off = world([row(1)], { salvage: false }); off.sc.piece = id(1); await off.press('it-sell'); await off.press('it-yes');
  must(off.sent.length === 1 && off.sent[0][0] === 'hr_piece_sell', 'SV-2 with salvage off a Rare sent ' + js(off.sent));
  const mix = world([row(1), row(2), sig]), r = await V.takeRares(mix.account, mix.cs, Q.freePiecesOf(mix.cs));
  must(r.ok && r.gold === 9800 && r.count === 2 && mix.sent.map(([v, a]) => v + a.p_pieces.length).join() === 'hr_piece_salvage2,hr_piece_sell_many1', 'SV-2 a pick of both sent ' + js(mix.sent) + ' and says ' + js(r));

  /* SV-3 */
  const short = world([row(1)], { have: 19 }); short.sc.piece = id(1);
  must(/disabled[^>]*data-ask="raise"|data-ask="raise"[^>]*disabled/.test(short.html()) && /19 \/ 20 Rares Salvaged/.test(short.html()), 'SV-3 at 19 of 20 Make Very Rare is on, or says nothing');
  const full = world([row(1)], { have: 23 }); full.sc.piece = id(1); await full.press('it-ask', { 'data-ask': 'raise' });
  must(!full.sent.length && words(full.html()).join() === 'Cancel,Upgrade — 50,000 gp' && /45 → 55|58 → 68/.test(full.html()), 'SV-3 Make Very Rare asks ' + full.html().replace(/<[^>]*>/g, ' ').slice(0, 300));
  await full.press('it-yes');
  must(full.sent.length === 1 && full.sent[0][0] === 'hr_salvage_raise' && full.sent[0][1].p_fee === 50000 && full.sc.piece === id(1), 'SV-3 the yes sent ' + js(full.sent) + ' and the window stands on ' + full.sc.piece);
  const held = world([row(1, { escrow: 'forge', forge: { offer: ['first_rank', 'file_breaker'], rank: 1 }, forge_fee: undefined })]); held.sc.piece = id(1);
  must(words(held.html()).join() === 'Take,Take' && !Q.freePiecesOf(held.cs).length, 'SV-3 a Rare with Traits to choose shows ' + words(held.html()).join());
  await held.press('it-take', { 'data-trait': 'file_breaker' });
  must(held.sent.length === 1 && held.sent[0][0] === 'hr_forge_pick' && held.sent[0][1].p_trait === 'file_breaker', 'SV-3 Take sent ' + js(held.sent));
  return out;
}

const W = 'src/shell/windows/inventory/', G = 'src/session/salvage.js';
const MUTANTS = [
  ['SV-1 the question names no parts', 'src/shell/salvage-words.js', "...got.parts.map((x) => [itemName(x.id), '+' + whole(x.qty)]),", ''],
  ['SV-1 the progress leaves out what is salvaged now', 'src/shell/salvage-words.js', 'have: whole(rule.have + got.count), need: whole(rule.need) }), { cls', 'have: whole(rule.have), need: whole(rule.need) }), { cls'],
  ['SV-1 the prices go in another order', G, 'p_gold: list.map((p) => p.sell)', 'p_gold: list.map((p) => p.sell + 1)'],
  ['SV-2 a Signature is salvaged', G, "new Set(['rare', 'very_rare'])", "new Set(['rare', 'very_rare', 'signature'])"],
  ['SV-2 the switch is not read', G, ' && !!salvageOf(cs) && ', ' && '],
  ['SV-2 the rest of a pick is dropped', G, 'if (!r.ok || !rest.length)', 'if (true)'],
  ['SV-3 Make Very Rare is on under the count', 'src/shell/salvage-words.js', 'if (rule.have < rule.need)', 'if (false)'],
  ['SV-3 a held Rare keeps its other presses', W + 'item-presses.js', 'if (sub.piece && sub.piece.forge) return chooseHtml(st, sub);', ''],
  ['SV-3 the window loses a held Rare', W + 'item-facts.js', 'free.concat(waitingPiecesOf(st.cs))', 'free'],
];

process.exitCode = await runPureGuard({ guard: 'tests/salvage-client.mjs', green: 'one press salvages a spare Rare for the gold and parts it named, and a second Trait is paid for once and chosen', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
