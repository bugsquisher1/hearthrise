#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/salvage-client.mjs — SALVAGE ON THE SCREEN (src/session/salvage.js, src/shell/salvage-words.js; 3690-salvage.sql; Tyler, 2026-12-30: "sell or salvage … one or the other").
//
//   node tests/salvage-client.mjs            the guard
//   node tests/salvage-client.mjs --mutate   the proof: each planted defect turns its case red
//
// THE MEASURE: the real Item Details (item-presses.js, item-acts.js), the opened Rare's sheet (report-sell.js) and the verb over a stand-in server.
//   SV-1 A RARE HAS BOTH: Sell at the server's price and Salvage at the server's parts, each named on its press, and no Break Down. Each asks first and sends its own
//        ONE verb: Salvage names the parts of the Rare's kind, how far the next second Trait is and that there is no buying back, and says no gold. All of a cell
//        goes in one press.
//   SV-2 WHAT DOES NOT SALVAGE is sold alone: a Signature, and every Rare while the server says nothing of salvage. A mixed pick's parts come by kind.
//   SV-3 A SECOND TRAIT stands under a Rare's own: its kind's parts so far, whatever the other kind has, or why it can't be added now; at the count a press with the fee, which asks and sends that fee. A Rare that holds two Traits shows them and
//        nothing else, sends the one taken, and is in no list of free Rares.
//   SV-4 THE OPENED RARE after a hunt: Salvage beside Sell with its parts under it, one question and one verb, off while locked and gone with the switch.
//   SV-5 ALL HEROES' right-click menu names the gold and the parts on one Rare and on several; a Signature's says Sell alone.
//
// ci-step: client-guards | Salvage - beside Sell on a spare Rare, its parts said first and no gold; a second Trait paid once and chosen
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
  const S = await u('src/shell/windows/inventory/state.js'), V = await u('src/session/salvage.js'), Q = await u('src/session/piece-sections.js'), R = await u('src/shell/windows/report-sell.js'), Y = await u('src/shell/salvage-words.js'), I = await u('src/shell/windows/inventory/iron-item.js');

  const row = (n, o = {}) => ({ id: id(n), base: 'mithril_helm', slot: 'helmet', rarity: 'rare', il: 45, sell: 900, traits: [{ id: 'goaded', rank: 1 }], signature: null, worn: null, escrow: null, forge_fee: 50000, ...o });
  const world = (pieces, { have = 12, other = 3, salvage = true, gold = 90000, left = 25, gain = 0 } = {}) => {
    const sent = [], view = { equipment: { weapon: 'steel_sword' }, inventory: {}, skills: {}, level: { xp: 1, level: 64, into: 0, need: 100 }, state: { gold, name: 'Hollis' },
      pieces: { pieces, sell_left: left, give_left: 1, ...(salvage ? { salvage: { need: 20, weapon: { have: other, rare: 4, very_rare: 12 }, armor: { have, rare: 1, very_rare: 5 } } } : {}) } };
    const cs = { slot: 0, status: 'ready', record: { residue: {} }, read: (k) => view[k], now: () => 1, load: async () => true, resync: async () => true, setResidue: () => {} };
    const account = { characters: () => [cs], server: { rpc: async (name, args) => { sent.push([name, args]); if (name === 'hr_piece_salvage' && salvage) view.pieces.salvage.armor.have += gain; return { ok: true, body: { ok: true } }; } } };
    const ctx = { character: cs, account, peers: () => [], doc: DOC, wm: null, refresh: () => {} }, sc = S.stateOf(ctx).sc;
    const html = () => { const st = S.stateOf(ctx), sub = F.subjectOf(st); if (!sub) return ''; const rows = F.heroRows(st, sub);
      return P.actsHtml(Object.assign({}, st, { level: 64, away: false }), ctx, sub, { rows, mine: rows[0], price: sub.piece ? sub.piece.sell : null, slim: false }); };
    const press = async (act, attrs = {}) => { const el = { disabled: false, getAttribute: (k) => (k in attrs ? String(attrs[k]) : null), hasAttribute: (k) => k in attrs, matches: () => false, classList: { contains: () => false } };
      A.actItem(ctx, act, { type: 'click' }, el, () => {}); await wait(); };
    const works = () => { const sub = F.subjectOf(S.stateOf(ctx)); if (sub) sc.itMore = sub.key + ':rework'; return html(); };   // with Improve open
    return { sent, view, sc, html, works, press, cs, account, ctx };
  };
  const words = (h) => [...h.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
  const js = (x) => JSON.stringify(x).slice(0, 300);

  /* SV-1 */
  const w = world([1, 2, 3].map((n) => row(n))); w.sc.piece = id(1);
  const both = words(w.html());
  must(both.includes('Sell for 900 gp') && both.includes('Salvage for 1 Armor Part') && !both.some((x) => /Break/.test(x)), 'SV-1 a Rare\'s presses are ' + both.join());
  await w.press('it-ask', { 'data-ask': 'salvage' });
  const asked = w.html(), plain = asked.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  must(!w.sent.length && words(asked).join() === 'Cancel,Salvage One,Salvage All (3)' && /Armor Parts \+3 \(15 \/ 20\)/.test(plain) && /20 Armor Parts Second Trait on a Rare/.test(plain) && /Buy Back Unavailable/.test(plain) && !/ gp|Weapon Parts/.test(plain), 'SV-1 the question reads ' + plain.slice(0, 300));
  await w.press('it-yes', { 'data-all': 3 });
  must(w.sent.length === 1 && w.sent[0][0] === 'hr_piece_salvage' && new Set(w.sent[0][1].p_pieces).size === 3 && !('p_gold' in w.sent[0][1]), 'SV-1 Salvage All sent ' + js(w.sent));
  const one = world([row(1), row(2)]); one.sc.piece = id(1); await one.press('it-ask', { 'data-ask': 'salvage' }); await one.press('it-yes');
  must(one.sent.length === 1 && one.sent[0][0] === 'hr_piece_salvage' && one.sent[0][1].p_pieces.join() === id(2), 'SV-1 Salvage One sent ' + js(one.sent));
  const sell = world([row(1)]); sell.sc.piece = id(1); await sell.press('it-sell'); await sell.press('it-yes');
  must(sell.sent.length === 1 && sell.sent[0][0] === 'hr_piece_sell' && sell.sent[0][1].p_gold === 900, 'SV-1 Sell sent ' + js(sell.sent));

  /* SV-2 */
  const sig = row(4, { rarity: 'signature', signature: 'long_way_round', sell: 8000 }), s = world([sig]); s.sc.piece = id(4);
  must(words(s.html()).includes('Sell for 8,000 gp') && !words(s.html()).some((x) => /Salvage|Second Trait/.test(x)), 'SV-2 a Signature\'s presses are ' + words(s.html()).join());
  const off = world([row(1)], { salvage: false }); off.sc.piece = id(1);
  must(words(off.html()).includes('Sell for 900 gp') && !words(off.html()).some((x) => /Salvage/.test(x)), 'SV-2 with salvage off a Rare\'s presses are ' + words(off.html()).join());
  const mix = world([row(1), row(2, { rarity: 'very_rare' }), row(3, { slot: 'weapon', base: 'steel_sword' }), row(5, { slot: 'weapon', base: 'steel_sword', rarity: 'very_rare' }), sig]), free = Q.freePiecesOf(mix.cs);
  must(js(V.yieldOf(mix.cs, free)) === '{"weapon":16,"armor":6}' && Y.partsText(V.yieldOf(mix.cs, free)) === '16 Weapon Parts, 6 Armor Parts', 'SV-2 a mixed pick gives ' + js(V.yieldOf(mix.cs, free)));
  const no = await V.salvageRares(mix.account, mix.cs, free);
  must(no.ok === false && !mix.sent.length, 'SV-2 a pick with a Signature in it sent ' + js(mix.sent));

  /* SV-4 */
  const node = () => ({ hidden: true, disabled: false, textContent: '', attrs: {}, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, hasAttribute(k) { return k in this.attrs; } });
  const see = (x, st, loose = true) => { const b = node(), kids = { b: node(), small: node() }; b.querySelector = (q) => kids[q]; R.patchSalvage(b, st, x.cs, Q.pieceById(x.cs, id(1)), loose); return [b.hidden, b.disabled, kids.b.textContent, kids.small.textContent].join('|'); };
  const open = world([row(1, { rarity: 'very_rare' })], { gain: 5 }), st = { pick: id(1) }, foot = {}, act = (x, on) => R.actSalvage(on, foot, () => {}, { account: x.account }, x.cs);
  const seen = [see(open, st)]; act(open, st); seen.push(see(open, st), st.msg, open.sent.length); act(open, st); await wait();
  must(js(seen) === js(['false|false|Salvage|5 Armor Parts', 'false|false|Confirm|5 Armor Parts', 'Salvage? Buy Back Unavailable', 0]) && open.sent.length === 1 && open.sent[0][0] === 'hr_piece_salvage' && open.sent[0][1].p_pieces.join() === id(1), 'SV-4 the opened Rare reads ' + js(seen) + ' and sent ' + js(open.sent));
  must(foot.msg === 'Received 5 Armor Parts (17\u00a0/\u00a020 for a second Trait)', 'SV-4 after it the foot says ' + foot.msg);
  const shut = world([row(1, { locked: true })]), z = { pick: id(1) }; act(shut, z); act(shut, z); await wait();
  must(see(shut, z) === 'false|true|Salvage|Item Locked' && !shut.sent.length, 'SV-4 a locked one reads ' + see(shut, z) + ' and sent ' + js(shut.sent));
  must(/^true/.test(see(off, { pick: id(1) })) && /^true/.test(see(open, { pick: id(1) }, false)) && /^true/.test(see(world([row(1, { stored: true })]), { pick: id(1) })), 'SV-4 Salvage shows with the switch off, on a Rare on its way or on a stored one');

  /* SV-5 */
  const M = await u('src/shell/windows/all-heroes/cell-menu.js'), cell = (x, list) => words(M.cellEntries(x.ctx, {}, list.map((p) => ({ key: 'p:' + p.id, kind: 'p', piece: p, id: p.base, cs: x.cs, qty: 1, locked: !!p.locked }))));
  const all = Q.freePiecesOf(mix.cs), said = [cell(mix, all.slice(0, 1)), cell(mix, all.slice(0, 2)), cell(mix, all.slice(-1))].map((l) => l.filter((x) => /Sell|Salvage/.test(x)).join());
  must(js(said) === js(['Sell for 900 gp,Salvage for 1 Armor Part', 'Sell for 1,800 gp,Salvage for 6 Armor Parts', 'Sell']), 'SV-5 the right-click menu reads ' + js(said));

  /* SV-3 */
  const short = world([row(1)], { have: 19, other: 400 }); short.sc.piece = id(1); /* its row of the Improve list: the parts so far, and the press, off with its reason or on */
  const second = (x) => { const r = /<li data-improve="raise">(.*?)<\/li>/.exec(x.works()), b = r && /<button[^>]*>/.exec(r[1])[0]; return !r ? 'no row' : /<span>(.*?)<\/span>/.exec(r[1])[1] + ', ' + (/ disabled/.test(b) ? 'off: ' + (/data-off-why="([^"]*)"/.exec(b) || [])[1] : 'on'); };
  must(second(short) === 'Armor Parts 19 / 20, off: 19 / 20 Armor Parts', 'SV-3 at 19 of 20 the second Trait reads ' + second(short));
  const worn = world([row(1, { worn: { slot: 0, equip_slot: 'helmet' } })], { have: 23 }), poor = world([row(1, { locked: true })], { have: 23 });
  for (const [x, says] of [[worn, 'Unequip First'], [poor, 'Item Locked']]) { if (x === worn) { x.view.equipment.helmet = 'mithril_helm'; x.sc.worn = 'helmet'; } else x.sc.piece = id(1); must(second(x) === 'Armor Parts 23 / 20, off: ' + says, 'SV-3 one that can\'t take it now reads ' + second(x) + ', not ' + says); }
  const full = world([row(1)], { have: 23 }); full.sc.piece = id(1); must(second(full) === 'Armor Parts 23 / 20, on' && /50,000 gp/.test(full.html()), 'SV-3 with the parts in hand the second Trait reads ' + second(full)); await full.press('it-ask', { 'data-ask': 'raise' });
  must(!full.sent.length && words(full.html()).join() === 'Cancel,Add — 50,000 gp' && /45 → 55|58 → 68/.test(full.html()), 'SV-3 the second Trait asks ' + full.html().replace(/<[^>]*>/g, ' ').slice(0, 300));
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
  ['SV-1 the progress leaves out what is salvaged now', 'src/shell/salvage-words.js', 'have: whole(rule[k].have + got[k])', 'have: whole(rule[k].have)'],
  ['SV-1 the question hides that there is no buying back', 'src/shell/salvage-words.js', ".concat([[t('salvage.buyback'), t('salvage.no'), { tone: 'loss' }]])", ''],
  ['SV-2 a Signature is salvaged', G, "new Set(['rare', 'very_rare'])", "new Set(['rare', 'very_rare', 'signature'])"],
  ['SV-2 a weapon gives Armor Parts', G, "(p.slot === 'weapon' ? 'weapon' : 'armor')", "('armor')"],
  ['SV-2 the switch is not read', 'src/session/piece-sections.js', 'salvage: ruleOf(raw.salvage)', "salvage: ruleOf(raw.salvage || { need: 20, weapon: { have: 0, rare: 4, very_rare: 12 }, armor: { have: 0, rare: 1, very_rare: 5 } })"],
  ['SV-3 the second Trait is on under the count', 'src/shell/salvage-words.js', 'if (rule[k].have < rule.need)', 'if (false)'],
  ['SV-3 a Rare hides its empty second Trait', W + 'improve.js', 'if (raises(st.cs, p)) {', 'if (false) {'],
  ['SV-3 a locked Rare takes a second Trait', W + 'improve.js', 'off: busy || !!held || !!r.why || !!r.off', 'off: busy || !!r.off'],
  ['SV-1 the question leaves out what the parts buy', 'src/shell/salvage-words.js', "t('salvage.buys'), { attrs", "'', { attrs"],
  ['SV-4 a Rare is salvaged unasked', 'src/shell/windows/report-sell.js', 'if (asksFirst(st, { key: partsOf(p)', 'if (false && asksFirst(st, { key: partsOf(p)'],
  ['SV-4 the count said is the one before', 'src/shell/windows/report-sell.js', "() => gotWords(got, cs), cs)", "((w) => () => w)(gotWords(got, cs)), cs)"],
  ['SV-5 the menu hides the parts', 'src/shell/windows/all-heroes/cell-menu.js', "if (parts) add(forWords(ctx.character, [one.piece])", "if (parts) add(t('salvage.salvage')"],
  ['SV-4 a locked Rare is salvaged', 'src/shell/windows/report-sell.js', '|| p.escrow || p.locked || st.pending', '|| p.escrow || st.pending'],
  ['SV-3 a held Rare keeps its other presses', W + 'item-presses.js', 'if (sub.piece && sub.piece.forge) return chooseHtml(st, sub);', ''],
  ['SV-3 the window loses a held Rare', W + 'item-facts.js', 'free.concat(waitingPiecesOf(st.cs))', 'free'],
];

process.exitCode = await runPureGuard({ guard: 'tests/salvage-client.mjs', green: 'a spare Rare is sold for gold or salvaged for the parts named, one press each, and a second Trait is paid for once and chosen', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
