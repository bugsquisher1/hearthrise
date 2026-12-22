#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/rare-open-client.mjs — UNOPENED RARES IN THE BROWSER: SEEN ONLY WHERE A SEAL IS DRAWN, COUNTED IN ONE SQUARE, NAMED BY NO LINE UNTIL
// OPENED, AND OPENED BY ONE ASK (owner 2026-12-22; 1510-rare-open.sql).
//
//   node tests/rare-open-client.mjs            the rules
//   node tests/rare-open-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | unopened Rares in the browser - sealed only under the new interface, never named or offered until opened, one ask a press
// ci-run: node tests/rare-open-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-open-client.mjs --mutate
//
// mutant-anchors: src/session/piece-sections.js src/session/rare-open.js src/shell/piece-words.js src/shell/windows/report-stage.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   RC-1 THE SWITCH (piece-sections.js sealRares): with no seal drawn (phones, today's interface) an unopened Rare is a Rare like any other:
//        listed, free to wear and sell, named; with it drawn the piece is `unopened`, left out of what can be worn or sold, oldest first
//   RC-2 THE WORDS (piece-words.js): the find's alert says its rarity and hero, never its name, Traits or a card to share; the account's own
//        chat notice keeps "found a Rare." alone, while it waits and before the piece itself has come; another player's line, and an opened
//        find, read whole
//   RC-3 THE ASKS (rare-open.js): one press names one piece, the default is written once and only for an account that never chose, a refusal
//        reads in game words, and nothing is sent for a piece with no id
//   RC-4 THE HEROES (report-stage.js verdictFor, foldStyles): an empty slot reads Upgrade, a worn piece Equipped, another weapon type is no
//        fit; a bonus all three styles share is one row, and three different ones stay three
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const ID = (n) => '1111111' + n + '-1111-4111-8111-111111111111';
const NOW = 1_800_000_000_000, SID = 'cccccccc-0000-4000-8000-000000000001', ME = 'dddddddd-0000-4000-8000-000000000001';
const raw = (n, base, slot, o = {}) => ({ id: ID(n), base, slot, rarity: 'rare', traits: [{ id: 'ash_walker', rank: 1 }], signature: null, il: 5, ground: 'mill_cellar', depth: 1,
  found_by: 0, session: SID, at_ms: NOW - n * 1000, worn: null, escrow: null, sell: 10, give: null, given: null, unopened: false, ...o });

async function pure(base) {
  const load = (p) => import(pathToFileURL(join(base, p)).href);
  const [S, R, W, G, I] = await Promise.all(['src/session/piece-sections.js', 'src/session/rare-open.js', 'src/shell/piece-words.js', 'src/shell/windows/report-stage.js', 'src/shell/intent-words.js'].map(load));
  const out = [], is = (rule, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) out.push(rule + ': got ' + a + ', want ' + b); };
  /* newest first, as the server sends them: a sword and a necklace wait, a helm was opened */
  const hero = (over = {}, more = {}) => {
    const sections = { pieces: { sell_left: 5, give_left: 1, auto_open: false, pieces: [raw(1, 'bronze_sword', 'weapon', { unopened: true }), raw(2, 'bronze_helm', 'helmet'),
      raw(3, 'hunter_necklace', 'necklace', { unopened: true })], ...over }, equipment: {}, level: { level: 5, xp: 0 }, skills: {},
      hunt: { session_id: SID, hunt_id: 'mill_cellar', ended: false }, ...more };
    const cs = { slot: 0, status: 'open', loads: 0, read: (k) => sections[k], serverNow: () => NOW, load: async () => { cs.loads++; } };
    return cs;
  };
  const cs = hero(), ids = (l) => l.map((p) => p.base);
  const line = { system: true, fromId: ME, parts: [{ text: 'Sella ' }, { text: 'found a Rare: ' }, { item: 'bronze_sword', piece: { base: 'bronze_sword', rarity: 'rare', signature: null } }, { text: ' (' }, { text: 'Ash Walker I' }, { text: ').' }] };
  const said = (l, c = cs) => W.partsFor(l, { userId: ME }, c).map((p) => p.text || p.item).join('');

  S.sealRares(false);
  is('RC-1 off, every Rare is free', ids(S.freePiecesOf(cs)), ['bronze_sword', 'bronze_helm', 'hunter_necklace']);
  is('RC-1 off, nothing waits', S.unopenedOf(cs).length, 0);
  is('RC-2 off, the notice reads whole', said(line), 'Sella found a Rare: bronze_sword (Ash Walker I).');
  S.sealRares(true);
  is('RC-1 on, only the opened one is free', ids(S.freePiecesOf(cs)), ['bronze_helm']);
  is('RC-1 on, the oldest is first', ids(S.unopenedOf(cs)), ['hunter_necklace', 'bronze_sword']);
  is('RC-1 a server that never heard of it seals nothing', S.unopenedOf(hero({ pieces: [raw(1, 'bronze_sword', 'weapon', { unopened: undefined })] })).length, 0);

  const news = W.pieceNewsOf(cs, () => false, 'Sella', NOW), sword = news.find((a) => a.item === 'bronze_sword'), helm = news.find((a) => a.item === 'bronze_helm');
  is('RC-2 the find\'s alert has no name', [sword && sword.text, sword && sword.share], ['Unopened Rare for Sella', null]);
  is('RC-2 an opened find\'s alert has', !!helm && /Bronze Helm/.test(helm.text) && helm.share === undefined, true);
  is('RC-2 the notice waits', said(line), 'Sella found a Rare.');
  is('RC-2 the notice before the piece', said(line, hero({ pieces: [] })), 'Sella found a Rare.');
  is('RC-2 the notice before the piece, Auto Open', said(line, hero({ pieces: [], auto_open: true })), 'Sella found a Rare: bronze_sword (Ash Walker I).');
  is('RC-2 the notice once opened', said(line, hero({ pieces: [raw(1, 'bronze_sword', 'weapon')] })), 'Sella found a Rare: bronze_sword (Ash Walker I).');
  is('RC-2 another player\'s notice', said({ ...line, fromId: ID(9) }), 'Sella found a Rare: bronze_sword (Ash Walker I).');

  const sent = [], account = (ans = { ok: true, body: { ok: true } }) => ({ server: { rpc: async (f, a) => { sent.push([f, a]); return ans; } } });
  const a = account();
  is('RC-3 one press opens one', [(await R.openRare(a, cs, S.unopenedOf(cs)[0])).ok, sent.splice(0)], [true, [['hr_piece_open', { p_slot: 0, p_piece: ID(3) }]]]);
  is('RC-3 the answer is taken', cs.loads, 1);
  is('RC-3 a piece with no id sends nothing', [(await R.openRare(a, cs, { id: 'x' })).ok, (await R.openRare(a, cs, undefined)).ok, sent.splice(0)], [false, false, []]);
  await R.setAutoOpen(a, cs, true);
  is('RC-3 Auto Open is one ask', sent.splice(0), [['hr_piece_auto_open', { p_slot: 0, p_on: true }]]);
  is('RC-3 an account that chose is not asked', [R.chooseByHand(a, cs), R.chooseByHand(a, hero({ auto_open: true })), R.chooseByHand(a, hero({ auto_open: undefined }))], [null, null, null]);
  await R.chooseByHand(a, hero({ auto_open: null })); R.chooseByHand(a, hero({ auto_open: null }));
  is('RC-3 the default is written once', sent.splice(0), [['hr_piece_auto_open', { p_slot: 0, p_on: false }]]);
  const no = await R.openRare(account({ ok: true, body: { ok: false, error: 'unknown_piece' } }), cs, S.unopenedOf(cs)[0]);
  is('RC-3 a refusal in game words', [no.ok, I.refusalWords(no.error, no.verb)], [false, 'That Rare Is Gone']);

  const piece = (r) => S.piecesOf(hero({ pieces: [r] })).pieces[0], v = (r, eq = {}) => G.verdictFor(hero({}, { equipment: eq }), piece(r), false).key;
  is('RC-4 an empty slot', v(raw(1, 'hunter_necklace', 'necklace')), 'up');
  is('RC-4 the piece worn', v(raw(1, 'hunter_necklace', 'necklace', { worn: { slot: 0, equip_slot: 'necklace' } })), 'worn');
  is('RC-4 another weapon type', v(raw(1, 'bronze_sword', 'weapon'), { weapon: 'oak_staff' }), 'no');
  const row = (label, text) => ({ label, text });
  is('RC-4 a shared bonus is one row', G.foldStyles([row('Melee accuracy', '+1'), row('Ranged accuracy', '+1'), row('Magic accuracy', '+1'), row('Defense', '+2')]).map((x) => x.label), ['All accuracy', 'Defense']);
  is('RC-4 different ones stay', G.foldStyles([row('Melee accuracy', '+1'), row('Ranged accuracy', '+2'), row('Magic accuracy', '+1')]).length, 3);
  return out;
}

const PS = 'src/session/piece-sections.js', RO = 'src/session/rare-open.js', PW = 'src/shell/piece-words.js', RS = 'src/shell/windows/report-stage.js';
const MUTANTS = [
  ['RC-1 a page with no seal hides Rares', PS, 'unopened: SEALED && r.unopened === true', 'unopened: r.unopened === true'],
  ['RC-1 an unopened Rare is free to wear and sell', PS, '!p.escrow && !p.unopened)', '!p.escrow)'],
  ['RC-1 the newest opens first', PS, 'filter((p) => p.unopened).reverse()', 'filter((p) => p.unopened)'],
  ['RC-2 the alert names it', PW, '...(p.unopened ? {', '...(false ? {'],
  ['RC-2 the notice names what waits', PS, 'return !same.some((p) => p.unopened) && ', 'return '],
  ['RC-2 the notice names it before it comes', PS, '(same.length > 0 || sec.autoOpen !== false)', 'true'],
  ['RC-2 another player\'s notice is cut', PW, 'l.system && account && l.fromId === account.userId ?', 'l.system && account ?'],
  ['RC-3 one press opens every one', RO, 'p_piece: piece ? piece.id : null', 'p_piece: null'],
  ['RC-3 the default is written over a choice', RO, 'if (!sec || sec.autoOpen !== null) return null;', 'if (!sec) return null;'],
  ['RC-3 the default is asked again and again', RO, '  ASKED.add(account);\n', ''],
  ['RC-3 a refusal reads as any other', RO, 'Object.assign(refusalOf(ans), { verb })', 'refusalOf(ans)'],
  ['RC-4 an empty slot is a sidegrade', RS, "if (gains && !worn && d.every((x) => x.delta > 0)) return { key: 'up', words: t('summary.rr_up') };", ''],
  ['RC-4 any weapon fits', RS, 'cur && cur.weaponType !== it.weaponType', 'false'],
  ['RC-4 different bonuses fold', RS, 'x && x.text === same[0].text', 'x'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/rare-open-client.mjs', pure, mutants: MUTANTS,
  green: 'unopened Rares in the browser: sealed only under the new interface, never named or offered until opened, one ask a press' });
