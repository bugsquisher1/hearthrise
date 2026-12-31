#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/rare-title.mjs — A RARE IS CALLED BY ITS TRAIT AT THE HEAD OF ITS OWN CARD (src/shell/piece-words.js rareTitle; ten reviews, 2026-12-29: a
// Seal opened on "Steel Platelegs", the name of a plain pair).
//
//   node tests/rare-title.mjs            the guard
//   node tests/rare-title.mjs --mutate   the proof: each planted defect turns its case red
//
//   RT-1 one Trait is the title with its rank, two are named together; a Signature, a mold, a plain item and nothing at all have none.
//   RT-2 the find's plate leads with the Trait and says the rarity and item once; a Signature's still says its own name; a sealed one gives nothing away.
//   RT-3 the tooltip, the chat link and the shared card say the same title, with the item beside it.
//   RT-4 every Signature that drops on an open ground has a creature and odds under 2% there, so the opened Seal can say both.
//   RT-5 New Trait and New Signature show only when the server's own count says this piece is the account's first; a server without the count says nothing.
//
// ci-step: client-guards | Rare names - a Rare is called by its Trait on its own card, its item under it
// ci-run: node tests/rare-title.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-title.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const S = 'c0000000-0000-4000-8000-000000000001', NOW = 1000000;
async function pure(base) {
  const out = [], u = async (p) => import(pathToFileURL(join(base, p)).href), must = (ok, say) => { if (!ok) out.push(say); };
  const W = await u('src/shell/piece-words.js'), T = await u('src/shell/windows/item-tip.js'), C = await u('src/shell/share-card.js'), O = await u('src/shell/loot-odds.js'), G = await u('src/data/hunt-grounds.js'), L = await u('src/shell/windows/hunt-log.js');
  const row = (n, o = {}) => ({ id: String(n).repeat(8) + '-1111-4111-8111-' + String(n).repeat(12), base: 'steel_platelegs', rarity: 'rare', il: 40, sell: 900, traits: [{ id: 'goaded', rank: 2 }], signature: null,
    worn: null, escrow: null, ground: 'hasks_ford', found_by: 0, foundBy: 0, session: S, atMs: NOW, at_ms: NOW, ...o });
  const rare = row(1), very = row(2, { rarity: 'very_rare', traits: [{ id: 'goaded', rank: 2 }, { id: 'pike_wall', rank: 1 }] }), sig = row(3, { rarity: 'signature', signature: 'the_fourth_blade' });

  /* RT-1 */
  const said = [rare, very, sig, row(4, { rarity: 'mold', traits: [] }), 'steel_platelegs', null].map(W.rareTitle);
  must(said.join('|') === 'Goaded II|Goaded · Pike Wall||||', 'RT-1 the titles read ' + said.join('|'));

  /* RT-2 */
  const news = (piece) => { const cs = { slot: 0, read: (k) => (k === 'pieces' ? { pieces: [piece], sell_left: 9 } : k === 'hunt' ? { session_id: S, hunt_id: 'hasks_ford', status: 'open' } : null), record: {} };
    return W.pieceNewsOf(cs, () => false, 'Bram', NOW + 1)[0]; };
  for (const [p, name, lead] of [[rare, 'Goaded II', 'Rare Steel Platelegs · Bram'], [sig, 'The Fourth Blade', 'Signature · Bram']]) {
    const a = news(p), f = a && a.find;
    must(!!f && f.name === name && f.lead === lead, 'RT-2 the plate reads ' + JSON.stringify(f || a || null));
  }

  /* RT-3 */
  const tip = T.tipHtml('steel_platelegs', { piece: rare });
  must(/hw-tip-name is-rare">Goaded II<\/b><span class="hw-tip-kind">Rare Steel Platelegs, /.test(tip), 'RT-3 the tooltip opens ' + tip.slice(0, 160));
  const card = C.cardLayout(C.cardFacts({ kind: 'rare', item: 'steel_platelegs', piece: rare, hero: 'Bram', place: 'Hask\'s Ford', at: NOW })).steps.filter((s) => s.op === 'text').map((s) => s.text);
  must(card[0] === 'Rare Steel Platelegs' && card[1] === 'Goaded II', 'RT-3 the card reads ' + card.join(' | '));
  must(W.nameWithTraits(rare) === 'Steel Platelegs · Goaded II', 'RT-3 a chat link reads ' + W.nameWithTraits(rare));

  /* RT-4 */
  let n = 0;
  for (const g of Object.keys(G.HUNT_GROUNDS)) for (const x of O.signaturesOn(g)) { n++; must(!!x.monster && x.chance > 0 && x.chance < 0.02, 'RT-4 ' + x.id + ' at ' + g + ' is ' + x.chance + ' from ' + x.monster); }
  must(n >= 20, 'RT-4 CONTROL: ' + n + ' Signatures drop');

  /* RT-5 */
  const had = (k, id, n5, at) => ({ finds: { trait: new Map(), signature: new Map(), [k]: new Map([[id, { n: n5, at }]]) } });
  for (const [log, p, want] of [[had('trait', 'goaded', 1, NOW), rare, 'trait'], [had('signature', 'the_fourth_blade', 1, new Date(NOW).toISOString()), sig, 'signature'],
    [had('trait', 'goaded', 2, NOW), rare, ''], [had('trait', 'goaded', 1, NOW - 60000), rare, ''], [{ kills: {} }, rare, ''], [{ finds: null }, rare, ''], [null, rare, '']]) {
    must(L.firstFound(log, p) === want, 'RT-5 ' + p.id.slice(0, 1) + ' reads "' + L.firstFound(log, p) + '", want "' + want + '"');
  }
  return out;
}

const P = 'src/shell/piece-words.js';
const MUTANTS = [
  ['RT-1 two Traits are cut to one', P, "all.map((tr) => nameOf(tr.id) || tr.id).join(' · ')", 'traitWords({ traits: all.slice(0, 1) })'],
  ['RT-1 a Signature is named by a Trait it has not', P, '|| p.signature || p.rarity', '|| p.rarity'],
  ['RT-2 the plate says the plain item', P, 'find: rareTitle(p) ? {', 'find: false ? {'],
  ['RT-5 every find is called new', 'src/shell/windows/hunt-log.js', 'had.n === 1 && ', ''],
  ['RT-5 a bought Rare is called found', 'src/shell/windows/hunt-log.js', 'Math.abs(new Date(had.at).getTime() - p.atMs) < 1000', 'true'],
  ['RT-3 the tooltip says the plain item', 'src/shell/windows/item-tip.js', 'rareTitle(opt.piece) || itemName(id)', 'itemName(id)'],
  ['RT-3 the card says the plain item', 'src/shell/share-card.js', 'rareTitle(a.piece) || itemName(a.item)', 'itemName(a.item)'],
];

process.exitCode = await runPureGuard({ guard: 'tests/rare-title.mjs', green: 'a Rare is called by its Trait on its own card, and an opened Signature can say its creature and odds', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
