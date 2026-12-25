#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/hearth-forge-client.mjs — THE HEARTH MOLD AND THE FORGING IN THE BROWSER (2672-hearth-molds.sql, docs/design/hearthforged.md, CLAUDE.md §6): every
// count, fee and Trait is the server's, a paid press asks first, and with the switch off nothing of it shows.
//
//   node tests/hearth-forge-client.mjs            the rules
//   node tests/hearth-forge-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Hearth Molds and the forging in the browser - the read, the parts, the four presses, off until the server confirms
// ci-run: node tests/hearth-forge-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hearth-forge-client.mjs --mutate
//
// mutant-anchors: src/session/piece-sections.js src/session/hearth-forge.js src/core/hearth-mold.js src/shell/windows/hearth-forge.js src/shell/windows/inventory/mold.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   FC-1  THE READ: a mold is never among the pieces (nothing wears, sells or breaks it down as gear); its recipe is the server's; a sealed one gives only its
//         id; one with parts can't be listed; the Great Hearth forges by the server's switch, or while it holds an item; no switch, no tab
//   FC-2  THE PARTS: the press takes what the player has most of, the named part first; a part imbuements use is left out, named, and offered on its own
//   FC-3  THE FOUR PRESSES: each sends ids, whole counts and the server's fee; a lost answer asks again with its key, an answered one with a new one; an ok
//         answer IS the character; a Trait that was not offered is never sent
//   FC-4  THE FORGE: the paid press is off with its reason (a mold not full, no item, a short purse, a hunt), asks once, then sends; an item over the mold's Item
//         Level is not on the list; two Traits stand to choose from and the pick sends the one pressed
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const id = (n) => String(n).repeat(8) + '-1111-4111-8111-111111111111';
const [MOLD, HALF, SHUT, SWORD, HIGH, HELD] = [1, 2, 3, 4, 5, 6].map(id);
const pile = (main, second, named) => [['main', 'raider', main, 550], ['second', 'beast', second, 350], ['named', 'crow_quill', named, 100]].map(([kind, what, have, need]) => ({ kind, what, have, need }));
const row = (i, o) => ({ id: i, base: 'steel_sword', slot: 'weapon', il: 20, rarity: 'very_rare', traits: [{ id: 'file_breaker', rank: 1 }, { id: 'worrier', rank: 1 }], ...o });
const mold = (i, piles, parts = {}) => row(i, { base: 'hearth_mold', slot: 'mold', rarity: 'mold', traits: [], sell: 100, mold: { band: 0, top: 39, parts, piles } });
const SECTION = { molds: true, sell_left: 5, pieces: [mold(MOLD, pile(550, 350, 100), { a_part: 900 }), mold(HALF, pile(0, 0, 0)), { id: SHUT, rarity: 'mold', unopened: true }, row(SWORD, { forge_fee: 80000 }), row(HIGH, { il: 60, forge_fee: 90000 })] };
const HOLDING = { molds: false, pieces: [row(HELD, { escrow: 'forge', forge: { offer: ['pruning_cut', 'snuffed'], rank: 1 } })] };

async function pure(base) {
  const out = [], u = async (p) => import(pathToFileURL(join(base, p)).href);
  const P = await u('src/session/piece-sections.js'), F = await u('src/session/hearth-forge.js'), C = await u('src/core/hearth-mold.js');
  const W = await u('src/shell/windows/hearth-forge.js'), M = await u('src/shell/windows/inventory/mold.js');
  let gold = 1_000_000, hunt = null, loaded = null, pieces = SECTION;
  const sent = [], answers = [], ok = { ok: true, body: { ok: true } };
  const account = { server: { rpc: async (name, args) => { sent.push([name, args]); return answers.shift() || ok; } } };
  const make = () => ({ slot: 0, status: 'ready', record: { version: 7 }, now: () => Date.now(), read: (k) => (k === 'state' ? { gold, gold_v: 1 } : k === 'pieces' ? pieces : k === 'hunt' ? hunt : undefined),
    load: async (b) => { loaded = b; return true; }, resync: async () => true });
  const cs = make(), ctx = { account, character: cs, glyphs: {} }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)); };

  /* FC-1 */
  if (!same(P.piecesOf(cs).pieces.map((p) => p.id), [SWORD, HIGH])) out.push('FC-1 the pieces are ' + P.piecesOf(cs).pieces.map((p) => p.base));
  if (P.piecesOf(cs).sealed.length) out.push('FC-1 a sealed mold is counted a sealed Rare');
  const molds = P.moldsOf(cs);
  if (!same(molds.map((m) => m.id), [MOLD, HALF, SHUT]) || !same(molds[0].mold.piles.map((p) => p.have), [550, 350, 100]) || molds[0].mold.top !== 39 || !same(Object.keys(molds[2]).sort(), ['id', 'rarity', 'unopened'])) out.push('FC-1 the molds read ' + JSON.stringify(molds).slice(0, 300));
  if (!same(P.freeMoldsOf(cs).map((m) => m.id), [HALF])) out.push('FC-1 the molds that can be listed are ' + P.freeMoldsOf(cs).map((m) => m.id));
  if (!P.forgeOpen(cs) || !W.tabsHtml(cs, {}).includes('forge-tab') || W.forging(cs, {}) || !W.forging(cs, { forge: true })) out.push('FC-1 switched on, the Forge tab is wrong');
  pieces = { ...SECTION, molds: undefined };
  if (P.forgeOpen(cs) || W.tabsHtml(cs, {}) !== '' || W.forging(cs, { forge: true })) out.push('FC-1 switched off, the Great Hearth shows a Forge');
  pieces = HOLDING;
  if (!P.forgeOpen(cs) || !W.forging(cs, {})) out.push('FC-1 an item held at the Hearth is not shown on opening');
  pieces = SECTION;

  /* FC-2 */
  const parts = [['crow_quill', 'vermin'], ['cord', 'raider'], ['buckle', 'raider'], ['tooth', 'beast'], ['claw', 'beast']].map(([item, type]) => ({ item, type, band: 0 }));
  const add = C.partsToAdd({ piles: pile(0, 0, 40) }, { crow_quill: 90, cord: 100, buckle: 500, tooth: 40, claw: 300, bone: 999 }, { spare: new Set(['claw']), parts });
  if (!same(add, { items: { crow_quill: 60, buckle: 500, cord: 50, tooth: 40 }, asked: ['claw'] })) out.push('FC-2 Add Parts takes ' + JSON.stringify(add));
  if (M.addsOf(P.moldsOf(cs)[0].mold, { rat_tail: 9 }).spare === undefined) out.push('FC-2 the panel has no spare list');
  const spareId = [...(await u('src/data/imbue-rules.js')).imbuePartUses().keys()].find((x) => C.moldParts().some((p) => p.item === x && p.band === 0)), type = C.moldParts().find((p) => p.item === spareId).type;
  const both = M.addsOf({ piles: [{ kind: 'main', what: type, have: 0, need: 550 }, { kind: 'second', what: 'none', have: 0, need: 350 }, { kind: 'named', what: 'none', have: 0, need: 100 }] }, { [spareId]: 70 });
  if (!same(both, { add: {}, spare: { [spareId]: 70 } })) out.push('FC-2 an imbuement part reads ' + JSON.stringify(both));

  /* FC-3 */
  const [full, half] = P.moldsOf(cs), sword = P.pieceById(cs, SWORD);
  const uuid = (k) => /^[0-9a-f-]{36}$/.test(String(k));
  answers.push({ ok: false, error: 'network' });
  await F.forgePiece(account, cs, full, sword); await F.forgePiece(account, cs, full, sword); await F.forgePiece(account, cs, full, sword);
  const keys = sent.map((s) => s[1].p_idem);
  if (sent.some((s) => s[0] !== 'hr_forge' || s[1].p_mold !== MOLD || s[1].p_piece !== SWORD || s[1].p_fee !== 80000 || !uuid(s[1].p_idem))) out.push('FC-3 the forging sent ' + JSON.stringify(sent[0]));
  if (keys[0] !== keys[1]) out.push('FC-3 a lost answer was asked again with another key');
  if (keys[1] === keys[2]) out.push('FC-3 an answered press lent its key to the next');
  if (!same(loaded, { ok: true })) out.push('FC-3 the answer did not become the character');
  sent.length = 0;
  await F.fillMold(account, cs, half, { cord: 3 }); await F.emptyMold(account, cs, half);
  if (!same(sent.map(([name, a]) => [name, a.p_mold, a.p_items]), [['hr_mold_fill', HALF, { cord: 3 }], ['hr_mold_empty', HALF, undefined]])) out.push('FC-3 the parts sent ' + JSON.stringify(sent));
  sent.length = 0;
  for (const bad of [{}, { cord: 0 }, { cord: 1.5 }, { cord: -2 }]) await F.fillMold(account, cs, half, bad);
  await F.forgePiece(account, cs, full, { ...sword, forgeFee: undefined });
  pieces = HOLDING;
  await F.pickForged(account, cs, P.pieceById(cs, HELD), 'worrier');
  if (sent.length) out.push('FC-3 a press with nothing right in it was sent: ' + JSON.stringify(sent));
  pieces = SECTION;

  /* FC-4 */
  const press = (sc) => W.pressHtml(ctx, sc), el = (a) => ({ disabled: false, getAttribute: (k) => (k in a ? a[k] : null) }), sc = { forge: true };
  const act = (action, a = {}) => W.actForge(ctx, sc, action, el(a), () => {});
  const offFor = (o) => { const h = press({ forge: true, ...o }); return /disabled/.test(h) ? h.replace(/<[^>]*>/g, '') : 'on'; };
  if (offFor({ fMold: HALF }) !== 'Mold Not Full' || offFor({ fMold: MOLD }) !== 'Select an Item') out.push('FC-4 the press says ' + offFor({ fMold: HALF }) + ' / ' + offFor({ fMold: MOLD }));
  if (W.panHtml(ctx, { fMold: MOLD }).includes(HIGH) || !W.panHtml(ctx, { fMold: MOLD }).includes(SWORD)) out.push('FC-4 the list is not the items the mold fits');
  gold = 79_999;
  if (offFor({ fMold: MOLD, fItem: SWORD }) === 'on') out.push('FC-4 a short purse can press');
  gold = 1_000_000; hunt = { session_id: id(9), hunt_id: 'mill_cellar', ended: false };
  const { huntOf } = await u('src/session/hunt-sections.js');
  if (!huntOf(cs) || huntOf(cs).ended) out.push('FC-4 CONTROL: the planted hunt does not read as open');
  else if (offFor({ fMold: MOLD, fItem: SWORD }) === 'on') out.push('FC-4 a hero hunting can press');
  hunt = { session_id: id(9), hunt_id: 'training_yard_melee', ended: false };
  if (!huntOf(cs) || huntOf(cs).ended) out.push('FC-4 CONTROL: the planted training does not read as open');
  else if (offFor({ fMold: MOLD, fItem: SWORD }) !== 'on') out.push('FC-4 a hero in training, which is in town, cannot press: ' + offFor({ fMold: MOLD, fItem: SWORD }));
  hunt = null;
  act('forge-item', { 'data-id': SWORD });
  if (!press(sc).includes('80,000')) out.push('FC-4 the press does not name the server\'s fee: ' + press(sc));
  act('forge-pay'); await settle();
  if (sent.length) out.push('FC-4 the first press spent');
  act('forge-pay'); await settle();
  if (sent.length !== 1 || sent[0][0] !== 'hr_forge') out.push('FC-4 the second press sent ' + JSON.stringify(sent));
  sent.length = 0; pieces = HOLDING;
  const cards = W.sceneHtml(ctx, sc);
  if ((cards.match(/data-hs-act="forge-pick"/g) || []).length !== 2 || press(sc).includes('forge-pay')) out.push('FC-4 the offer reads ' + cards.slice(0, 200));
  act('forge-pick', { 'data-trait': 'snuffed' }); await settle();
  if (!same(sent.map((s) => [s[0], s[1].p_piece, s[1].p_trait]), [['hr_forge_pick', HELD, 'snuffed']])) out.push('FC-4 the pick sent ' + JSON.stringify(sent));
  return out;
}

const S = 'src/session/', MUTANTS = [
  ['a mold among the pieces', S + 'piece-sections.js', "!isShut(r) && r && r.rarity !== 'mold'", '!isShut(r)'],
  ['a mold with parts can be listed', S + 'piece-sections.js', '&& !Object.keys(m.mold.parts).length', ''],
  ['the Forge shows with the switch off', S + 'piece-sections.js', 'return isObj(raw) && (raw.molds === true ||', 'return isObj(raw) && (true ||'],
  ['a waiting item is not shown', S + 'piece-sections.js', "r.escrow === 'forge')", "r.escrow === 'x')"],
  ['imbuement parts go in unasked', 'src/core/hearth-mold.js', 'if (!all && spare.has(id))', 'if (false)'],
  ['the scarcest part goes first', 'src/core/hearth-mold.js', 'left[b] - left[a] ||', 'left[a] - left[b] ||'],
  ['a lost press asks with a new key', S + 'hearth-forge.js', 'if (answerLost(r)) LOST.set(cs, { sig: verb + sig, key }); else', ''],
  ['an answered key is kept', S + 'hearth-forge.js', 'if (ans && ans.ok && b.ok === true) { LOST.delete(cs);', 'if (ans && ans.ok && b.ok === true) { LOST.set(cs, { sig: verb + sig, key });'],
  ['a Trait not offered is sent', S + 'hearth-forge.js', '|| !piece.forge.offer.includes(trait)', ''],
  ['the paid press never asks', 'src/shell/windows/hearth-forge.js', 'if (!askStands(sc, key)) {', 'if (false) {'],
  ['a mold takes any Item Level', 'src/shell/windows/hearth-forge.js', 'm.mold.top === null || (p.il || 0) <= m.mold.top', 'true'],
  ['a short purse can press', 'src/shell/windows/hearth-forge.js', 'purseShort(s.cs, s.item.forgeFee)', 'false'],
  ['a hunting hero can press', 'src/shell/windows/hearth-forge.js', "s.out ? t('forge.forge') : !s.mold", '!s.mold'],
];
process.exit(await runPureGuard({ guard: 'tests/hearth-forge-client.mjs', green: 'green (the read, the parts, the four presses and the forging)', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
