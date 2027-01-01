#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/rare-open-client.mjs — UNOPENED RARES IN THE BROWSER: SEEN ONLY WHERE A SEAL IS DRAWN, COUNTED IN ONE SQUARE, NAMED BY NO LINE UNTIL
// OPENED, AND OPENED BY ONE ASK (owner 2026-12-22; 1510-rare-open.sql).
//
//   node tests/rare-open-client.mjs            the rules
//   node tests/rare-open-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | unopened Rares in the browser - a sealed one is a rarity and a count, never among what can be worn or sold, one ask a press
// ci-run: node tests/rare-open-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/rare-open-client.mjs --mutate
//
// mutant-anchors: src/session/piece-sections.js src/session/rare-open.js src/shell/piece-words.js src/shell/windows/report-stage.js src/shell/windows/report-side.js src/shell/windows/report-wear.js src/shell/windows/report-sell.js src/session/piece-intents.js src/shell/windows/storage-rares.js src/shell/rare-square.js src/shell/windows/report-cards.js src/shell/windows/report-cache.js src/session/hunt-summaries.js src/shell/loot-for.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   RC-1 THE SECTION (piece-sections.js): an unopened Rare is what 1511-rare-sealed.sql says of it, its id, rarity, finder and time. It is never
//        among `pieces`, so nothing wears, sells or weighs it; a row that says more (a database at 1510) is read no further; oldest first
//   RC-2 THE WORDS (piece-words.js): the find's alert says its rarity, "Seal" and its hero, with no item and no card to share, whether it came in
//        the section or the settle's own answer; an opened find's reads whole. A sealed find's press opens the report on its Seal, and a Very Rare or
//        a Signature is a big find: drawn largest; every find has its chime, a rarer one longer, and its hero and ground over its name
//   RC-3 THE ASKS (rare-open.js): one press names one piece, the default is written once and only for an account that never chose, a refusal
//        reads in game words, and nothing is sent for a piece with no id; a page with no seal opens what waits, once a find
//   RC-4 THE HEROES (report-stage.js verdictsOf, heroFor, swapFacts, foldStyles): each hero's verdict is Item Details' own (item-verdicts.js), one hero of
//        four is Recommended and Equip stands on that one, a hero is told only the numbers and Traits its role uses, a piece worn or on its way is
//        Recommended to nobody else, and a second ring goes on the empty finger; a bonus all three styles share is one row; the sheet's few rows
//        keep what an item gives before what it costs
//   RC-5 IN STORAGE (1512-rare-storage.sql): a stored Rare is out of the free ones, so nothing sells, gives or breaks it, and still the hero's to
//        put on; one press sends that one piece and its direction, during a hunt too; the kind and the search narrow both sides; a refusal in game words
//   RC-6 THE REPORT'S LEFT SIDE (report-side.js): Loot Kept adds the party's cards up an item; a mate counts only with a card; a death is the report's
//   RC-7 THE REPORT'S NUMBERS (1532-hunt-report-numbers.sql): the tally's damage, healing and first kills reach the kept card and a forged one does not;
//        the role picks what leads; a Personal Best is told only by the hunt that set it, and a creature once a party
//   RC-8 THE SQUARES (rare-square.js): each rarity that waits, the best first, by its own count; a press asks the report for a Seal, once
//   RC-14 A FIND IS SAID ONCE AND GOES (alerts.js, alert-prefs.js findGroup): Seals of one rarity stand as one card with their heroes, fade together, and a Signature stays
//   RC-9 THE SHEET'S WORDS (report-stage.js fitWords): a name and two Traits end above the buttons, whatever their length and language
//   RC-10 THE FOUND COUNT (report-stage.js foundIn): the Rares this hunt found stay counted as their Seals open; another hunt's Seal never is;
//         a hunt still on counts every own hero's
//   RC-11 a cache in Loot Kept (review 2026-12-23 H84): its count is what is left to open, and Open is for the hero who holds one, whoever is on screen
//   RC-15 SELL (report-sell.js, Tyler 2026-12-30 "here we need sell option too"): the open Rare's press says the server's price, asks once, and sends one sale at that
//         price; another price asks again; locked, stored, worn or over the day's sales, nothing is sent
//   RC-12 a Seal found after the report's first look leads it (review 2026-12-23 H89), and never over what the player pressed
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const ID = (n) => '1111111' + n + '-1111-4111-8111-111111111111';
const NOW = 1_800_000_000_000, SID = 'cccccccc-0000-4000-8000-000000000001', ME = 'dddddddd-0000-4000-8000-000000000001';
const raw = (n, base, slot, o = {}) => ({ id: ID(n), base, slot, rarity: 'rare', traits: [{ id: 'ash_walker', rank: 1 }], signature: null, il: 5, ground: 'mill_cellar', depth: 1,
  found_by: 0, session: SID, at_ms: NOW - n * 1000, worn: null, escrow: null, sell: 10, give: null, given: null, ...o });
const shut = (n, rarity = 'rare') => ({ id: ID(n), rarity, found_by: 0, session: SID, at_ms: NOW - n * 1000, unopened: true });

async function pure(base) {
  const load = (p) => import(pathToFileURL(join(base, p)).href);
  const [S, R, W, G, I, P, T, Q, V, L] = await Promise.all(['src/session/piece-sections.js', 'src/session/rare-open.js', 'src/shell/piece-words.js', 'src/shell/windows/report-stage.js', 'src/shell/intent-words.js', 'src/session/piece-intents.js', 'src/shell/windows/storage-rares.js', 'src/shell/rare-square.js', 'src/shell/item-verdicts.js', 'src/data/text/details.js'].map(load));
  const out = [], is = (rule, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) out.push(rule + ': got ' + a + ', want ' + b); };
  /* newest first, as the server sends them: a sword and a necklace wait, a helm was opened */
  const hero = (over = {}, more = {}) => {
    const sections = { pieces: { sell_left: 5, give_left: 1, auto_open: false, pieces: [shut(1, 'very_rare'), raw(2, 'bronze_helm', 'helmet'),
      shut(3)], ...over }, equipment: {}, level: { level: 5, xp: 0, into: 0, need: 9 }, skills: {},
      hunt: { session_id: SID, hunt_id: 'mill_cellar', ended: false }, ...more };
    const cs = { slot: 0, status: 'open', loads: 0, read: (k) => sections[k], serverNow: () => NOW, load: async () => { cs.loads++; } };
    return cs;
  };
  const cs = hero(), ids = (l) => l.map((p) => p.base);

  is('RC-1 only the opened one is a piece', [ids(S.piecesOf(cs).pieces), ids(S.freePiecesOf(cs))], [['bronze_helm'], ['bronze_helm']]);
  is('RC-1 the oldest is first', S.unopenedOf(cs).map((p) => [p.id, p.rarity]), [[ID(3), 'rare'], [ID(1), 'very_rare']]);
  is('RC-1 a row that says more is read no further', Object.keys(S.unopenedOf(hero({ pieces: [raw(1, 'bronze_sword', 'weapon', { unopened: true })] }))[0]), ['id', 'rarity', 'unopened', 'foundBy', 'session', 'atMs']);
  is('RC-1 ...and is no piece', S.piecesOf(hero({ pieces: [raw(1, 'bronze_sword', 'weapon', { unopened: true })] })).pieces.length, 0);
  is('RC-1 a server that never heard of it seals nothing', S.unopenedOf(hero({ pieces: [raw(1, 'bronze_sword', 'weapon')] })).length, 0);

  const news = W.pieceNewsOf(cs, () => false, 'Sella', NOW), at = (n, l = news) => l.find((a) => a.id === 'piece:' + ID(n)), helm = at(2);
  is('RC-2 the find\'s alert has no name', at(1) && [at(1).text, at(1).item, at(1).share, at(1).place], ['Very Rare Seal for Sella', null, null, 'Mill Cellar']);
  /* a sealed find's press opens the report on its Seal; every find has its chime and its words in lines, and a Very Rare is a big one */
  is('RC-2 a sealed Very Rare is a big find', at(1) && [at(1).action, at(1).button, at(1).cue, at(1).find], ['seal', 'Hunt Summary', 'find', { lead: 'Sella', name: 'Very Rare Seal', traits: '' }]);
  is('RC-2 a sealed Rare has the same door, its own chime and its words in lines', at(3) && [at(3).action, at(3).cue, at(3).find, W.isBigFind(at(3).piece), W.isBigFind(at(1).piece)], ['seal', 'rare', { lead: 'Sella', name: 'Rare Seal', traits: '' }, false, true]);
  const gold = W.pieceNewsOf(hero({ pieces: [shut(4, 'signature')] }), () => false, 'Sella', NOW)[0];
  is('RC-2 a sealed Signature is one too', gold && [gold.cue, gold.find && gold.find.name], ['signature', 'Signature Seal']);
  is('RC-2 an opened find\'s alert has', !!helm && /Bronze Helm/.test(helm.text) && helm.item === 'bronze_helm', true);
  is('RC-2 ...and its press opens the report too, never another hero\'s Inventory', helm && [helm.action, helm.button], ['seal', 'Hunt Summary']);
  is('RC-2 ...and an opened Rare is named by its Trait, its item beside its rarity', helm && [helm.cue, helm.find], ['rare', { lead: 'Rare Bronze Helm · Sella', name: 'Ash Walker I', traits: '' }]);
  const late = W.pieceNewsOf(hero({}, { hunt: { session_id: SID, hunt_id: 'mill_cellar', ended: true }, hunt_settle: { found: [{ id: ID(3), rarity: 'rare', at_ms: NOW, unopened: true }] } }), () => false, 'Sella', NOW);
  is('RC-2 the settle\'s own find is told', late.map((a) => a.text), ['Rare Seal for Sella']);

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

  sent.length = 0;
  await R.openWaiting(a, cs); R.openWaiting(a, cs);
  is('RC-3 a page with no seal opens what waits, once', sent.splice(0), [['hr_piece_open', { p_slot: 0, p_piece: null }]]);
  await R.openWaiting(a, hero({ pieces: [shut(0), shut(1)] }));
  is('RC-3 ...and again for a new find', sent.splice(0).length, 1);
  is('RC-3 ...and nothing when none waits', [R.openWaiting(a, hero({ pieces: [] })), sent.splice(0)], [null, []]);

  const piece = (r) => S.piecesOf(hero({ pieces: [r] })).pieces[0], v = (r, eq = {}) => G.verdictsOf([hero({}, { equipment: eq })], piece(r)).get(0).key;
  is('RC-4 an empty slot', v(raw(1, 'hunter_necklace', 'necklace'), { weapon: 'bronze_sword' }), 'best');
  is('RC-4 the piece worn', v(raw(1, 'hunter_necklace', 'necklace', { worn: { slot: 0, equip_slot: 'necklace' } })), 'worn');
  is('RC-4 another weapon is another build', v(raw(1, 'bronze_sword', 'weapon'), { weapon: 'oak_staff' }), 'side');
  is('RC-4 the same stats and a Trait more', v(raw(1, 'bronze_helm', 'helmet'), { weapon: 'bronze_sword', helmet: 'bronze_helm' }), 'best');
  is('RC-4 a Level short', [v(raw(1, 'iron_helm', 'helmet'), { weapon: 'bronze_sword' }), G.verdictsOf([hero({}, { equipment: {} })], piece(raw(1, 'iron_helm', 'helmet'))).get(0).words], ['no', 'Requires Level 10']);
  /* H76: a hat with spell damage for a party of four, whose tank wears an iron helm (a bronze one is under the hat's Rare item Levels): Item Details and the report give one answer, and Equip stands on the healer */
  const seat = (slot, equipment) => Object.assign(hero({}, { equipment }), { slot }), hat = (o) => piece(raw(1, 'apprentice_helmet', 'helmet', { traits: [{ id: 'down_the_drain', rank: 1 }], ...o }));
  const party = [seat(0, { weapon: 'bronze_sword', shield: 'bronze_shield', helmet: 'iron_helm' }), seat(1, { weapon: 'bronze_sword' }), seat(2, { weapon: 'shortbow' }), seat(3, { weapon: 'apprentice_staff' })];
  const said = (p, ...more) => G.verdictsOf(party, p, ...more), keys = (m) => [...m.values()].map((x) => x.key), told = said(hat());
  is('RC-4 one Rare, four heroes', keys(told), ['down', 'side', 'side', 'best']);
  is('RC-4 the report says Item Details\' words', [...told.values()].map((x) => x.words), V.rowsFor(hat(), party).map((r) => L.DETAILS_TEXT['verdict_' + r.verdict]));
  is('RC-4 Equip stands on the hero it is Recommended for', G.heroFor(party, told, party[0]), 3);
  is('RC-4 a hero is told what its role uses', G.swapFacts(party[3], hat(), told.get(3).row).map((f) => f.label + ' ' + f.value), ['Item Level +18', 'Magic Attack +2', 'Defense +2', 'Max Mana +8']);
  is('RC-4 worn or on its way, it is Recommended to nobody else', [keys(said(hat({ worn: { slot: 1, equip_slot: 'helmet' } }))), keys(said(hat(), true))], [['down', 'worn', 'side', 'up'], ['down', 'side', 'side', 'up']]);
  is('RC-4 a second ring goes on the empty finger', G.verdictsOf([hero({}, { equipment: { weapon: 'bronze_sword', ring1: 'copper_ring' } })], piece(raw(1, 'copper_ring', 'ring1'))).get(0).row.slot, 'ring2');
  is('RC-4 the sheet keeps what it gives', G.sheetStats([['a', -1], ['b', 1], ['c', -1], ['d', 2]].map(([label, value]) => ({ label, value })), 3).map((s) => s.label), ['a', 'b', 'd']);
  const row = (label, text) => ({ label, text });
  is('RC-4 a shared bonus is one row', G.foldStyles([row('Melee Accuracy', '+1'), row('Ranged Accuracy', '+1'), row('Magic Accuracy', '+1'), row('Defense', '+2')]).map((x) => x.label), ['All Accuracy', 'Defense']);
  is('RC-4 different ones stay', G.foldStyles([row('Melee Accuracy', '+1'), row('Ranged Accuracy', '+2'), row('Magic Accuracy', '+1')]).length, 3);

  const kept = hero({ pieces: [raw(1, 'bronze_helm', 'helmet', { stored: true }), raw(2, 'bronze_sword', 'weapon'), raw(3, 'bronze_helm', 'helmet')] });
  is('RC-5 stored is not free', [S.storedPiecesOf(kept).map((p) => p.id), S.freePiecesOf(kept).map((p) => p.id)], [[ID(1)], [ID(2), ID(3)]]);
  is('RC-5 a stored one still suits a hero', v(raw(1, 'hunter_necklace', 'necklace', { stored: true }), { weapon: 'bronze_sword' }), 'best');
  const ctx = { account: a, character: kept }, sc = { pending: false, msg: '' };
  sent.length = 0;
  T.moveRare(ctx, sc, () => {}, ID(3), 'bag'); await new Promise((ok) => setTimeout(ok, 5));
  is('RC-5 Deposit is one ask, in a hunt', sent.splice(0), [['hr_piece_store', { p_slot: 0, p_pieces: [ID(3)], p_stored: true }]]);
  T.moveRare(ctx, sc, () => {}, ID(1), 'bank'); await new Promise((ok) => setTimeout(ok, 5));
  is('RC-5 Withdraw is one ask', sent.splice(0), [['hr_piece_store', { p_slot: 0, p_pieces: [ID(1)], p_stored: false }]]);
  is('RC-5 the wrong side sends nothing', [T.moveRare(ctx, sc, () => {}, ID(1), 'bag'), sent.splice(0)], [false, []]);
  const seen = (o) => T.raresShown(kept, 'bag', Object.assign({ cat: 'all', query: '' }, o)).map((p) => p.id);
  is('RC-5 the kind and the search', [seen({}), seen({ cat: 'food' }), seen({ cat: 'gear' }), seen({ query: 'sword' })], [[ID(2), ID(3)], [], [ID(2), ID(3)], [ID(2)]]);
  const shutUp = await P.storePieces(account({ ok: true, body: { ok: false, error: 'piece_sealed' } }), cs, [{ id: ID(1) }], true);
  is('RC-5 a refusal in game words', [I.refusalWords(shutUp.error, shutUp.verb), I.refusalWords('piece_stored', 'piece_sell')], ['Break Its Seal First', 'In Storage. Withdraw it first.']);
  /* RC-6: the bones are both cards', so one row and both heroes; a hero whose card is not here is no zero */
  const D = await load('src/shell/windows/report-side.js'), C = await load('src/shell/windows/report-cards.js'), bone = { it: 'bones', n: 3, use: '' };
  is('RC-6 Loot Kept is the party\'s', D.lootKept(new Map([[0, { loot: [['bones', 3]] }], [1, { loot: [['bones', 2], ['tooth', 1]] }]]), [bone]).map((r) => [r.it, r.n, r.slots]), [['bones', 5, [0, 1]], ['tooth', 1, [1]]]);
  const crowned = new Map([[0, { loot: [['bones', 3], ['rat_kings_crown', 1]] }]]);
  is('RC-6 a trophy leads Loot Kept and stands in Hunt Highlights', [D.lootKept(crowned, [bone]).map((r) => r.it), D.highlightsOf({ standing: [] }, crowned, []).map((r) => r.slice(0, 2))], [['rat_kings_crown', 'bones'], [['Trophy', 'Rat King\'s Crown']]]);
  is('RC-6 a mate\'s card joins', [...C.cardsOf({ character: cs, peers: () => [cs] }, { hunt: 'x', since: 1 }, [{ hero: { slot: 2 }, card: { id: 'm' } }, { hero: { slot: 3 }, card: null }]).keys()], [0, 2]);
  /* the header tells the whole hunt, whoever is on screen and whoever fell and came back late (review 2026-12-23 H16) */
  const three = { ms: 5880000, xp: 37248, kills: 222, lvFrom: 5, lvTo: 7, balance: 1002 }, back = { ms: 5400000, xp: 30000, kills: 200, lvFrom: 5, lvTo: 7, balance: 900 }, heads = (l) => D.figures(l, 0).figs.map((f) => [f[0], f[2]]);
  is('RC-6 the header is every hero\'s', [heads([three, back]), D.figures([three, back], 0).figs[0][3]], [[['levels', '+4'], ['ms', '1h 38m'], ['xp', '67,248'], ['net', '1,902 gp'], ['kills', '222']], '']);
  /* one order whoever is on screen (town review 2026-12-23: First Kill and Loot Kept came in another order each time the report opened) */
  const LF = await load('src/shell/loot-for.js'), found = [[['rat_tail', 3]], [['bat_wing', 2]]], from = (at) => LF.topLoot([], found[at], [{ hero: { slot: 1 - at }, name: 'b', loot: found[1 - at] }], 'a', at).map((r) => r.it);
  /* H160: "Net XP Gained −730,069" stood over "406,673 XP/h", the rate before the death */
  const netOf = (xp, lost) => D.figures([{ ms: 3600000 * 3, xp, xpH: xp / 3, kills: 9, balance: 0, balanceH: 0 }], lost).figs.find((f) => f[0] === 'xp').slice(2);
  /* played 2026-12-24: half the hunt's XP and gold for 20 s, until the last hero was in town */
  is('RC-6 the sums wait for the hero still on its way', (({ figs, net, loot }) => [figs.map((f) => [f[0], f[2], f[3]]), net, loot])(D.uncounted(D.figures([three], 0))), [[['levels', '\u2014', ''], ['ms', '1h 38m', ''], ['xp', '\u2014', ''], ['net', '\u2014', ''], ['kills', '\u2014', '']], null, null]);
  /* play reviews 2026-12-29: Leave Hunt turned figures already on screen to dashes: they stand for that hunt until the party is home, and for no other */
  const card9 = {}, was = D.figures([three, back], 0), held = [D.heldSums(card9, { id: 'h1', live: true }, was, false), D.heldSums(card9, { id: 'h1' }, null, true), D.heldSums(card9, { id: 'h1' }, null, false), D.heldSums(card9, { id: 'h2' }, null, true), D.heldSums({}, { id: 'h1' }, null, true)];
  is('RC-6 the figures shown stand while the party comes home', held.map((x) => x === was), [false, true, false, false, false]);
  is('RC-6 a death\'s loss is off the rate too', [netOf(1200, 0), netOf(1200, 300), netOf(1200, 2100)], [['1,200', '400 XP/h'], ['900', '300 XP/h'], ['−900', '−300 XP/h']]);
  /* H176: the leader fell, rejoined a few seconds before the end, and its short part took every hourly figure off a 30 minute hunt */
  const half = { ms: 1800000, xp: 1000, xpH: 2000, kills: 60, balance: 500, balanceH: 1000 }, brief = { ms: 20000, xp: 50, xpH: null, kills: 1, balance: 5, balanceH: null }, rates = (l) => D.figures(l, 0).figs.slice(1).map((f) => f[3]);
  /* the figure over the party's XP is the party's, one hero's is not called that (Fable review 2026-12-23 A3) */
  is('RC-6 the hourly XP says whose it is', [rates([half])[0], rates([half, half])[0]], ['2,000 XP/h', '4,000 Party XP/h']);
  is('RC-6 a hero back for the last seconds takes no rate away (H176)', [rates([half, half, brief]), rates([brief, brief])], [['4,100 Party XP/h', '2,010 gp/h', '120 kills/h'], ['', '', '']]);
  const kills = (order) => D.highlightsOf({}, new Map(order.map((slot) => [slot, { first: [['drain_rat'], ['sump_slime']][slot] }])), []).map((r) => r[1]);
  is('RC-6 Loot Kept is in one order from any hero', from(1), from(0));
  /* the ended hunt's card keeps every kind the hero found (12-23: a card held the best six, so Bones ×42 left Loot Kept as the hunt ended); the Top loot list of today's report still leads with six */
  const HS = await load('src/session/hunt-summaries.js'), ten = Array.from({ length: 10 }, (_, i) => ['kind_' + i, i + 1]), kept10 = HS.sanitizeSummary({ id: 's', loot: ten }).loot, all = LF.topLoot([], kept10, [], 'a', 0);
  is('RC-6 Loot Kept is every kind found', D.lootKept(new Map([[0, { loot: kept10 }]]), all).map((r) => [r.it, r.n]), ten);
  is('RC-6 every kind kept is judged for the heroes', all.map((r) => r.it), ten.map((r) => r[0]));
  /* H171: the boss's own shield stood 22nd of 26 kinds, after 130 Bones, and its line was empty where Item Details said "Trade-off" for the tank */
  const boss = [['bones', 130], ['copper_ore', 3], ['kingsgrate', 1]], RW = await load('src/shell/windows/report-wear.js'), geared = (slot, name, equipment) => Object.assign(hero({}, { name, equipment, inventory: { kingsgrate: 1 } }), { slot });
  is('RC-6 a boss\'s drop stands before the materials', [LF.topLoot([], boss, [], 'a', 0).map((r) => r.it), LF.topLoot([], boss).map((r) => r.it)], [['kingsgrate', 'bones', 'copper_ore'], ['bones', 'copper_ore', 'kingsgrate']]);
  is('RC-6 ...and before an everyday upgrade', LF.topLoot([geared(1, 'Nell', { weapon: 'practice_sword' })], [['bronze_helm', 1], ...boss], [], 'Nell', 1).map((r) => r.it), ['kingsgrate', 'bronze_helm', 'bones', 'copper_ore']);
  /* ONE HERO FOR A FIND, everywhere on the report (Tyler 2026-12-26: a hood read "Upgrade for Alder" and was recommended for Yeva) */
  { const two = [geared(0, 'Alder', { weapon: 'practice_club' }), geared(1, 'Yeva', { weapon: 'practice_bow' })], home = { ended: true };
    for (const h of two) { const was = h.read; h.read = (k) => (k === 'inventory' ? { leather_helmet: 1 } : k === 'hunt' ? home : was(k)); }
    const p = RW.wearPress([two[0]], two, 'leather_helmet', 'Alder');
    is('RC-6 ...and the press, the line and the columns name one hero, and why', [p && p.hero.read('name') || p && p.hero.slot, p && RW.whyOn(p, two)], ['Yeva', "Medium Armor suits Yeva's role"]); }
  is('RC-6 ...and says what Item Details says of it', [RW.itemSays([geared(0, 'Brannoc', { weapon: 'practice_club' }), geared(1, 'Nell', { weapon: 'practice_sword', shield: 'practice_shield' })], 'kingsgrate'), RW.itemSays([cs], 'bones')], ['Trade-off for Nell', '']);
  is('RC-6 Top Loot is a hero\'s best six', LF.topLoot([], kept10).map((r) => r.it), ten.slice(0, 6).map((r) => r[0]));
  /* six kinds killed for the first time and room for four: the Rat King was the one left out (2026-12-23) */
  is('RC-6 a boss leads the first kills', D.highlightsOf({}, new Map([[0, { first: ['drain_rat', 'sump_slime', 'culvert_bat', 'cistern_spider', 'rat_king'] }]]), []).map((x) => x[1])[0], D.highlightsOf({}, new Map([[0, { first: ['rat_king'] }]]), [])[0][1]);
  is('RC-6 the first kills are in one order from any hero', [kills([1, 0]), kills([0, 1]).length], [kills([0, 1]), 2]);
  is('RC-6 the header is the same from any hero', heads([back, three]), heads([three, back]));
  is('RC-6 a running hunt says the Depth it stands at and its deepest, a finished one its deepest', [C.depthSaid({ deep: 5, held: 2 }, true), C.depthSaid({ deep: 5, held: 2 }, false), C.depthSaid({ deep: null, held: 2 }, false), C.depthSaid(null, true)].map((x) => [x.now, x.deep]), [[2, 5], [0, 5], [0, 2], [0, 0]]);
  is('RC-6 no death is told without the report\'s', [C.deathsOf(cs, { id: SID }), C.deathsOf(cs, { id: SID, report: { deaths: [[310, 0, null]] } })], [[], [{ xp: 310, saved: 0, blessings: null, monster: null, back: null }]]);
  /* RC-7: the report's own numbers, from the hunt's tally through the kept card to the hero's column */
  const { sanitizeSummary: keep } = await load('src/session/hunt-summaries.js'), { buildSummary } = await load('src/hunt-view/summary-model.js');
  const tally = { dealt: 72000, healed: 9000, taken: 3600, first_kills: ['rat', 'Bad Id'] };
  const mine = keep(buildSummary({ id: SID, hunt: 'mill_cellar', ended: true, since: NOW - 3600000, until: NOW, tally }, null, [], null));
  is('RC-7 the card keeps them', [mine.dealt, mine.healed, mine.taken, mine.first], [72000, 9000, 3600, ['rat']]);
  is('RC-7 a forged one is dropped', Object.keys(keep({ id: SID, dealt: '9', healed: -1, taken: 1.5, first: 'rat' })).filter((k) => ['dealt', 'healed', 'taken', 'first'].includes(k)), []);
  const as = (id) => hero({}, { role: { id } }), full = { ...mine, ms: 3600000, ups: [['sword', 4, 5]] }, facts = (id, c = full) => G.huntFacts(as(id), c).map((f) => f.label + ' ' + f.value);
  is('RC-7 the role leads', ['tank', 'healer', 'damage'].map((id) => G.leadOf(as(id), full)), ['taken', 'healed', 'dealt']);
  is('RC-7 a card from before them leads with its XP', G.leadOf(as('tank'), { id: SID }), null);
  /* a hero that went home before the rest says why and when; one that went with them, or alone, says nothing */
  const H = 3600000, went = (o) => ({ ...mine, ms: H, at: 9 * H, reason: 'left', ...o }), first = (c, ...rest) => G.huntFacts(as('tank'), c, [c, ...rest]).map((f) => f.label + ' ' + f.value)[0];
  const bag = went({ at: 7 * H, reason: 'bag_full' }), downed = went({ reason: 'died' });
  is('RC-7 a hero home before the rest', [first(bag, went({})), first(bag, went({ live: true })), first(downed, went({ reason: 'party_member_died' }))], ['Bag Full 1h', 'Bag Full 1h', 'Died 1h']);
  is('RC-7 the rest say nothing of it', [first(went({}), bag), first(went({ reason: 'party_member_died' }), downed), first(bag), first(went({}), went({}))], ['DPS 20', 'DPS 20', 'DPS 20', 'DPS 20']);
  is('RC-7 damage or healing a second', ['tank', 'healer', 'damage'].map((id) => facts(id).slice(1)), [['DPS 20', 'Damage Dealt 72,000'], ['HPS 3', 'Damage Dealt 72,000'], ['DPS 20', 'Damage Taken 3,600']]);
  const best = (session) => hero({}, { name: 'Oren', hunt_bests: { min_ms: 1, grounds: {}, latest: { session, hunt: 'mill_cellar', mode: 'solo', xp_h: 2418000, prev: 9 } } });
  const high = (o, cards, cur = {}) => D.highlightsOf(cur, new Map(cards), [o]).map((r) => r[0] + ' ' + r[1]);
  is('RC-7 the best and the first kill', high(best(SID), [[0, mine]]), ['Personal Best 2,418,000 XP/h', 'First Kill Giant Rat']);
  is('RC-7 another hunt\'s best is not this one\'s', high(best('other'), [[0, mine]]), ['First Kill Giant Rat']);
  is('RC-7 one creature is one line', high(best('other'), [[0, mine], [1, mine]]), ['First Kill Giant Rat']);
  const pair = (a, b) => D.highlightsOf({}, new Map([[0, { id: SID }], [1, { id: 'm' }]]), [a, b].map(([xp, id], slot) => Object.assign(hero({}, { name: ['Oren', 'Maela'][slot], hunt_bests: { min_ms: 1, grounds: {},
    latest: { session: id, hunt: 'mill_cellar', mode: 'party', xp_h: xp, prev: 9 } } }), { slot }))).map((r) => r[0] + ' ' + r[1]);
  is('RC-7 one best for the party, else a name each', [pair([500, SID], [500, 'm']), pair([500, SID], [400, 'm']), pair([500, SID], [500, 'old'])],
    [['Personal Best 500 XP/h'], ['Personal Best (Oren) 500 XP/h', 'Personal Best (Maela) 400 XP/h'], ['Personal Best (Oren) 500 XP/h']]);
  is('RC-7 nothing to tell', high(best('other'), [[0, { id: SID }]]), []);
  sent.length = 0;
  is('RC-5 one twice sends nothing', [(await P.storePieces(a, cs, [{ id: ID(1) }, { id: ID(1) }], true)).ok, sent.splice(0)], [false, []]);
  /* RC-FIN3 (final walkthrough 2026-12-22) #4 a new report leads with what waits, never a Rare opened on an earlier hunt; #5 Equip stands on the hero
     the piece is an Upgrade for; #17 a Rare's line goes once its seal is broken or it is worn; the report says the retreats */
  const old = { id: ID(9) }, here = { id: ID(8) }, st = { pick: ID(9), card: 'earlier' };
  is('RC-FIN3-4 a new report leads with its Seal', [G.stagePick(st, SID, [shut(3)], [old, here], [ID(8)]), G.stagePick(st, SID, [shut(3)], [old, here], [ID(8)])], ['seal', 'seal']);
  is('RC-FIN3-4 ...else its own Rare, and a pick stands on its own report', [G.stagePick({ pick: ID(9), card: 'earlier' }, SID, [], [old, here], [ID(8)]), G.stagePick({ pick: ID(9), card: SID }, SID, [], [old, here], [ID(8)])], [ID(8), ID(9)]);
  /* RC-12 (H89) a Seal that comes after the first look leads: at once where the report stood on the hunt's figures, and on the next opening where it stood
     on a Rare nobody pressed. What the player pressed stands */
  const looked = { card: SID }, look = (wait, finds, again) => G.stagePick(looked, SID, wait, finds, [ID(8)], again);
  is('RC-12 a Seal found after the first look leads', [look([], []), look([shut(3)], [])], [null, 'seal']);
  is('RC-12 ...on the next opening where a Rare stood', [look([], [here]), look([shut(3)], [here]), look([shut(3)], [here], true)], [ID(8), ID(8), 'seal']);
  looked.pick = ID(8);
  is('RC-12 ...but never over the player\'s own press', look([shut(3)], [here], true), ID(8));
  /* RC-13 a running hunt on a 1366x641 screen (`fold`): nothing is picked for the player, what they pressed stands, and a larger window leads with the Seal again */
  const small = { card: SID }, fold = (on) => G.stagePick(small, SID, [shut(3)], [here], [ID(8)], false, on);
  const turns = [fold(true), fold(false), fold(true)]; small.pick = 'seal'; small.led = null;
  is('RC-13 the Seals start folded', [turns, fold(true)], [[null, 'seal', null], 'seal']);
  /* RC-10 (review 2026-12-23 H41) what this hunt found keeps its count as its Seals open, an older hunt's Seal is never in it, and a new hunt's report
     lets go of the Rares opened on the last one's */
  const mineNow = new Set([SID.toLowerCase()]), rareOf = (n) => ({ p: { id: ID(n) }, by: '' });
  is('RC-10 the count stands as they open', [G.foundIn([shut(3), shut(4)], mineNow, []), G.foundIn([shut(4)], mineNow, [rareOf(3)]), G.foundIn([], mineNow, [rareOf(3), rareOf(4)])], [2, 2, 2]);
  is('RC-10 an older hunt\'s Seal is not this one\'s', G.foundIn([{ ...shut(3), session: 'eeeeeeee-0000-4000-8000-000000000001' }], mineNow, []), 0);
  /* H161 (hunting review 2026-12-23): the leader fell and the rest hunted on, and their four Seals read "From Earlier Hunts" on an account's first hunt */
  const T0 = Date.parse('2026-12-23T07:00:00.000Z'), onAt = (slot, id, hunt, from) => Object.assign(hero({}, { hunt: { hunt_id: hunt, session: { id, hunt, entered_at: new Date(from).toISOString() } } }), { slot });
  const led = { id: SID, hunt: 'mill_cellar', at: T0 + 3600000, ms: 3600000 }, others = [onAt(1, 'EEEEEEEE-0000-4000-8000-00000000000a', 'mill_cellar', T0), onAt(2, 'eeeeeeee-0000-4000-8000-00000000000b', 'wickstead', T0), onAt(3, 'eeeeeeee-0000-4000-8000-00000000000c', 'mill_cellar', T0 + 3700000)];
  is('RC-10 what the others find after a fall is the same hunt\'s', [...C.sessionsOf({ peers: () => others }, led, new Map([[0, led]]))], [SID.toLowerCase(), 'eeeeeeee-0000-4000-8000-00000000000a']);
  /* ...a hunt still on counts the Rares every own hero found, opened or not: Open All turned 4 into 1 */
  const mateSid = 'eeeeeeee-0000-4000-8000-000000000002', mate = hero({}, { name: 'Maela', pieces: { pieces: [{ ...raw(5, 'iron_helm', 'helmet'), found_by: 1, session: mateSid }], sell_left: 60, give_left: 5 } });
  mate.slot = 1;
  const running = (live) => C.findsOf({ character: cs, peers: () => [cs, mate] }, new Map([[0, { id: SID, live }], [1, { id: mateSid, live }]]), { loot: ['kept'], rares: [], newest: true });
  is('RC-10 a running hunt tells every own hero\'s Rares', [running(true).rares.filter((x) => x.by === 'Maela').map((x) => x.p.id), running(true).loot, running(false).rares], [[ID(5)], ['kept'], []]);
  /* RC-11 (H84) a found cache: its count is what is left to open, never more than the hunt found, and Open is for the hero who holds one */
  const O = await load('src/shell/windows/report-cache.js'), SACK = 'cache_mosslight_glade', bagged = (slot, qty) => Object.assign(hero({}, { name: ['Oren', 'Maela'][slot], inventory: qty ? { [SACK]: qty } : {} }), { slot });
  is('RC-11 the count falls as they open', [[2, 1], [0, 1], [0, 0], [9, 0]].map(([m, n]) => O.cachesLeft({ it: SACK, n: 3 }, [bagged(0, m), bagged(1, n)])).concat(O.cachesLeft({ it: 'rat_tail', n: 3 }, [])), [3, 1, 0, 3, 3]);
  const opens = (m, n, live = false) => { const box = {}, btn = {}, hs = [bagged(0, m), bagged(1, n)], went = []; const line = O.patchReportCache({ querySelector: () => btn }, { character: hs[0] }, { st: box, pick: { it: SACK, n: 3 }, own: hs.filter((o) => o.read('inventory')[SACK]), heroes: hs, live, newest: true });
    O.actReportCache({ wm: { openTab: (id, tab) => went.push(id + ' ' + tab) } }, Object.assign(box, { loot: SACK }), 'rare-cache', btn); return [line, !!btn.hidden, went.join()]; };
  is('RC-11 the hero on screen first, then the one who holds it', [opens(1, 2), opens(0, 1), opens(0, 0)], [['Choose 1 of 3 Rewards · Oren', false, 'cache ' + SACK + '@0'], ['Choose 1 of 3 Rewards · Maela', false, 'cache ' + SACK + '@1'], ['', true, '']]);
  is('RC-11 none opens in a hunt', opens(1, 1, true).slice(1), [false, '']);
  const last = { pick: ID(9), card: 'earlier', opened: [ID(9)] };
  is('RC-10 a new report starts over', [G.stagePick(last, SID, [], [], []), last.opened], [null, []]);
  /* played 2026-12-24: the report opened from one hero's screen with another hero lit, the one lit in an earlier report */
  const lit = (card, again) => { const s = { card: SID, hero: 2, suited: ID(8) }; G.stagePick(s, card, [], [], [], again); return s.hero; };
  is('RC-10 the hero lit in an earlier report is not lit in this one', [lit(ID(1), false), lit(SID, true), lit(SID, false)], [null, null, 2]);
  const four = [0, 1, 2, 3].map((slot) => ({ slot })), says = (m) => new Map(Object.entries(m).map(([k, key]) => [Number(k), { key }]));
  is('RC-FIN3-5 Equip stands on the hero it is an Upgrade for', [G.heroFor(four, says({ 0: 'side', 3: 'best' }), four[0]), G.heroFor(four, says({ 0: 'side', 3: 'side' }), four[0]),
    G.heroFor(four, says({ 0: 'down', 1: 'side', 3: 'side' }), four[0]), G.heroFor(four, says({ 0: 'down' }), four[0])], [3, 0, 1, 0]);
  /* H139: a piece that would change a hero's role leads nobody to it; one it only costs something still does */
  const build = { key: 'side', row: { verdict: 'build' } }, cost = { key: 'side', row: { verdict: 'tradeoff' } };
  is('RC-FIN3-5 no hero is led to give up its role', [G.heroFor(four, new Map([[0, { key: 'no' }], [2, build]]), four[0]), G.heroFor(four, new Map([[0, build], [2, build], [3, cost]]), four[0])], [0, 3]);
  /* owner 2026-12-25: the Seals row is what is still to decide. Worn or stored, a Rare is off it for good; on its way or held for a sale, only while it is; the count keeps all */
  { const done = new Set(), left = (l, way = []) => G.stillToDecide(l, new Set(way), done).map((x) => x.id), it = (n, o) => Object.assign({ id: ID(n) }, o), known = new Set(), told = (l) => G.foundIn([], new Set(), l.map((p) => ({ p })), known);
    is('RC-ROW the row holds what is still to decide', [left([it(1), it(2, { worn: { slot: 0 } }), it(3, { stored: true }), it(4, { escrow: 'market' }), it(5)], [ID(5)]), left([it(1), it(2), it(3), it(4), it(5)])], [[ID(1)], [ID(1), ID(4), ID(5)]]);
    is('RC-ROW what was sold is still found', [told([it(1), it(2)]), told([it(1)])], [2, 2]);
    /* boots Una had just put on, while the hero on screen still listed them free (a fresh player, 2026-12-31: "Equip Una" and "Sell 6,465 gp" over them) */
    const { placedOf } = await load('src/shell/windows/report-wear.js'), una = hero({ pieces: [raw(2, 'bronze_helm', 'helmet', { worn: { slot: 0, equip_slot: 'helmet' } })] }, { equipment: { helmet: 'bronze_helm' } });
    is('RC-ROW a Rare a hero of the account wears is off the row', [[...placedOf([hero({ pieces: [raw(2, 'bronze_helm', 'helmet')] }), una])], [...placedOf([hero({ pieces: [raw(2, 'bronze_helm', 'helmet')] })])]], [[ID(2)], []]); }
  /* playtest 2026-12-24: a Trade-off that costs a hero more than it gives (Item Level −10, Magic Attack −4 for one Trait) leads nobody to it */
  const loss = { key: 'side', row: { verdict: 'tradeoff', score: -6 } }, fair = { key: 'side', row: { verdict: 'tradeoff', score: 3 } };
  is('RC-FIN3-5 no hero is led to a losing Trade-off', [G.heroFor(four, new Map([[0, { key: 'down' }], [1, loss], [3, fair]]), four[0]), G.heroFor(four, new Map([[0, { key: 'down' }], [1, loss]]), four[0])], [3, 0]);
  /* review 2026-12-31: a tank's Signature shield said Equip on the mage whose report it was */
  const plays = { key: 'side', row: { verdict: 'tradeoff', score: 0, gain: [{ signature: true, used: true }] } }, idle = { key: 'side', row: { verdict: 'tradeoff', score: 2, gain: [{ signature: true, used: false }] } };
  is('RC-FIN3-5 a Trade-off stands on the hero who plays its Signature, then on who gains most', [G.heroFor(four, new Map([[0, idle], [2, plays]]), four[0]), G.heroFor(four, new Map([[0, idle], [1, fair]]), four[0]), G.heroFor(four, new Map([[0, fair], [3, fair]]), four[0])], [2, 1, 0]);
  const listed = (o = {}) => S.piecesOf(hero(o));
  is('RC-FIN3-17 a Rare\'s line goes once it is opened or worn', [W.pieceNewsOver(listed(), { id: ID(3), unopened: true }), W.pieceNewsOver(listed({ pieces: [raw(3, 'bronze_helm', 'helmet')] }), { id: ID(3), unopened: true }),
    W.pieceNewsOver(listed(), { id: ID(2) }), W.pieceNewsOver(listed({ pieces: [raw(2, 'bronze_helm', 'helmet', { worn: { slot: 1, equip_slot: 'helmet' } })] }), { id: ID(2) }), W.pieceNewsOver(null, { id: ID(2) })],
    [false, true, false, true, false]);
  const fell = { depth: { held: 4, deep: 6, of: 20, risk: 'steady', n: 3, last: ['Bran', 230, 'rat'] } };
  is('RC-FIN3 the report says the retreats', [high(best('other'), [[0, { id: SID }]], { report: fell }), high(best('other'), [[0, { id: SID }]], { report: { depth: { ...fell.depth, n: 0, last: null } } })], [['Retreats 3'], []]);
  /* ...the ones from before a hero went back in too, from the hero who was there throughout (H56) */
  is('RC-FIN3 a hero back in tells the hunt\'s Retreats', high(best('other'), [[0, { id: SID, ms: 50 }], [1, { id: 'm', ms: 90, report: fell }]], { ms: 50, report: { depth: { ...fell.depth, n: 0, last: null } } }), ['Retreats 3']);
  /* RC-8: what waits, by its rarity, the best first */
  const mix = [shut(3), shut(1, 'very_rare'), shut(2)];
  is('RC-8 each rarity that waits is counted by itself', [Q.sealWords(mix), Q.sealsBy(mix), Q.sealsBy([])], [['Very Rare Seal', 'Rare Seal ×2'], [{ r: 'very_rare', n: 1 }, { r: 'rare', n: 2 }], []]);
  const wisher = {};
  Q.rareSquareWish(wisher, 'very_rare');
  is('RC-8 a find\'s press asks for its own Seal, once', [Q.takeSquareWish(wisher), Q.takeSquareWish(wisher), Q.takeSquareWish(null)], ['very_rare', null, null]);
  Q.rareSquareWish(wisher);
  is('RC-8 the square\'s press asks for the best', Q.takeSquareWish(wisher), '');
  /* RC-15: the press, its question and the one sale, against a server that keeps what it was asked */
  {
    const SL = await load('src/shell/windows/report-sell.js'), sent = [];
    const account = { server: { rpc: async (name, args) => { sent.push([name, args.p_piece, args.p_gold]); return { ok: false, error: 'network' }; } } };
    const node = () => ({ hidden: true, disabled: false, textContent: '', attrs: {}, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, hasAttribute(k) { return k in this.attrs; } });
    const btn = () => { const b = node(), kids = { b: node(), small: node() }; return Object.assign(b, { querySelector: (q) => kids[q], says: () => [kids.b.textContent, kids.small.textContent, b.attrs['aria-label']] }); };
    const see = (over, st, loose = true, sec = {}) => { const h = hero({ pieces: [raw(2, 'bronze_helm', 'helmet', { sell: 6465, ...over })], ...sec }), b = btn(); SL.patchSell(b, st, h, S.pieceById(h, ID(2)), loose); return [h, b]; };
    const st = { pick: ID(2) }, foot = {}, act = (h, on = st) => SL.actSell(on, foot, () => {}, { account }, h);
    const [h1, b1] = see({}, st);
    is('RC-15 the press says the price', [b1.hidden, b1.disabled, b1.says()], [false, false, ['Sell', '6,465 gp', 'Sell for 6,465 gp']]);
    act(h1); await 0;
    is('RC-15 the first press only asks', [sent.length, /^Sell .*Bronze Helm.*\?$/.test(st.msg), see({}, st)[1].says()[0]], [0, true, 'Confirm']);
    const [h2, b2] = see({ sell: 7000 }, st);
    is('RC-15 another price asks again', b2.says(), ['Sell', '7,000 gp', 'Sell for 7,000 gp']);
    act(h2); await 0;
    is('RC-15 ...and sends nothing', sent.length, 0);
    act(h2); await new Promise((d) => setTimeout(d, 5));
    is('RC-15 the second press sends one sale at the price shown', sent, [['hr_piece_sell', ID(2), 7000]]);
    sent.length = 0;
    const none = (over, sec) => { const z = { pick: ID(2) }, [h, b] = see(over, z, true, sec); act(h, z); act(h, z); return [b.hidden, b.disabled, b.hidden ? null : b.says()[1]]; };
    is('RC-15 a locked Rare, the day\'s sales spent, one in Storage, one the Shop does not buy', [none({ locked: true }), none({}, { sell_left: 0 }), none({ stored: true }), none({ sell: null })],
      [[false, true, 'Item Locked'], [false, true, 'Shop Limit Reached'], [true, false, null], [true, false, null]]);
    is('RC-15 ...and none of them is sent', sent.length, 0);
    is('RC-15 one on its way to a hero has no press', see({}, { pick: ID(2) }, false)[1].hidden, true);
  }
  /* RC-14: four finds over a fight are one card a rarity, on a phone and a computer alike, gone together; a Signature waits for its press (first-hour reviews 2026-12-29) */
  const AW = await load('src/shell/widgets/alerts.js'), AP = await load('src/shell/alert-prefs.js'), AD = await load('src/data/alerts.js');
  const find = (n, slot, who, rarity) => ({ key: 'a' + n, slot, kind: 'rare', hero: who, text: who, piece: { id: ID(n), unopened: true, rarity }, find: { lead: who, name: '', traits: '' } });
  const four14 = [find(1, 0, 'Ada', 'rare'), find(2, 1, 'Bo', 'rare'), find(3, 0, 'Ada', 'rare'), find(4, 2, 'Cy', 'signature')];
  is('RC-14 Seals of one rarity are one card', AW.shownAlerts({ alerts: { list: () => four14 }, peers: () => [] }).map((a) => a.text), ['Rare Seal ×3 · Ada, Bo', 'Cy']);
  is('RC-14 they leave together, and by themselves', [AP.partsOf(four14, four14[0]).length, AP.partsOf(four14, four14[3]).length, AD.ALERT_INDEX.rare.fadeMs], [3, 1, 45000]);
  const seen14 = [find(1, 0, 'Ada', 'rare'), find(2, 1, 'Bo', 'rare'), find(3, 1, 'Bo', 'very_rare')].map((a) => ({ ...a, piece: { ...a.piece, unopened: false }, share: 'Share' }));
  is('RC-14 opened finds too, with no card to share for several', AW.shownAlerts({ alerts: { list: () => seen14 }, peers: () => [] }).map((a) => a.text + '|' + a.share), ['Rare Drops ×2 · Ada, Bo|null', 'Bo|Share']);
  const news14 = (rarity) => W.pieceNewsOf(hero({ pieces: [shut(3, rarity)] }), () => false, 'Ada', NOW).map((a) => a.stays);
  is('RC-14 only a Signature waits for its press', [news14('rare'), news14('very_rare'), news14('signature')], [[false], [false], [true]]);
  /* RC-9: the sheet's words against the buttons at 148 of its 196 (PRESS_TOP): `tall` is how high they stand at each step, the later steps smaller */
  const fitted = (tall, p, width = 660) => {
    const on = new Set(), at = {}, name = { offsetTop: 20, get offsetHeight() { return tall[on.has('is-wide') ? 3 : on.has('is-tight') ? 2 : on.has('is-long') ? 1 : 0]; },
      classList: { add: (c) => on.add(c), remove: (c) => on.delete(c), contains: (c) => on.has(c), toggle: (c, v) => (v ? on.add(c) : on.delete(c)) } };
    const ink = { offsetWidth: width, offsetHeight: 196, querySelector: () => name, getAttribute: (k) => (k in at ? at[k] : null), setAttribute: (k, v) => { at[k] = String(v); } };
    G.fitWords(ink, p);
    return { on: [...on], again: (q) => { G.fitWords(ink, q); return [...on]; } };
  };
  const one = raw(1, 'bronze_helm', 'helmet'), two = raw(2, 'bronze_helm', 'helmet'), heights = [190, 170, 150, 128];
  is('RC-9 what fits stays as it is', fitted([128, 112, 100, 90], one).on, []);
  is('RC-9 a tall name gets smaller, then its Traits run on, then they take the sheet', [fitted([150, 128, 100, 90], one).on, fitted([190, 160, 128, 90], one).on, fitted(heights, one).on],
    [['is-long'], ['is-long', 'is-tight'], ['is-long', 'is-tight', 'is-wide']]);
  const sheet = fitted(heights, one);
  heights[0] = 128;
  is('RC-9 a piece is measured once, and the next one afresh', [sheet.again(one).length, sheet.again(two).length], [3, 0]);
  return out;
}

const RD = 'src/shell/windows/report-side.js', PI = 'src/session/piece-intents.js', SR = 'src/shell/windows/storage-rares.js', SQ = 'src/shell/rare-square.js';
const PS = 'src/session/piece-sections.js', RO = 'src/session/rare-open.js', PW = 'src/shell/piece-words.js', RS = 'src/shell/windows/report-stage.js';
const MUTANTS = [
  ['RC-15 a Rare is sold unasked', 'src/shell/windows/report-sell.js', 'if (asksFirst(st, { key: keyOf(p)', 'if (false && asksFirst(st, { key: keyOf(p)'],
  ['RC-15 a new price is sold on the old answer', 'src/shell/windows/report-sell.js', "'sell:' + p.id + ':' + p.sell", "'sell:' + p.id"],
  ['RC-15 a locked Rare is sold', 'src/shell/windows/report-sell.js', "(p.locked ? t('details.why_locked') : ", '('],
  ['RC-14 every find is a card of its own', 'src/shell/alert-prefs.js', "(a.piece.unopened ? 'seal|' : 'find|') + a.piece.rarity : null", 'null : null'],
  ['RC-14 a find stands until it is closed', 'src/data/alerts.js', "share: 'Share', fadeMs: 45000", "share: 'Share'"],
  ['RC-14 a Signature leaves by itself', PW, "stays: p.rarity === 'signature'", 'stays: false'],
  ['RC-6 a find is offered to the first hero it helps, not the one it is recommended for', 'src/shell/windows/report-wear.js', 'top && top.cs, ', ''],
  ['RC-ROW a worn Rare comes back once it is off', RS, 'if (p.worn || p.stored) decided.add(p.id);', ''],
  ['RC-FIN3-5 a Signature stands on a hero who can\'t play it', 'src/shell/windows/report-wear.js', 'plays(b) - plays(a) || ', ''],
  ['RC-FIN3-5 a losing Trade-off leads', 'src/shell/windows/report-stage.js', ' && ledTo(v.row || {})', ''],
  ['RC-10 Rares opened in a running hunt leave the count', 'src/shell/windows/report-cards.js', 'if (!joined && !all.some((c) => c.live)) return', 'if (!joined) return'],
  ['RC-10 the hero lit in an earlier report stays lit', RS, 'st.card = card; st.hero = null;', 'st.card = card;'],
  ['RC-10 a report opened again lights the last hero', RS, 'if (again) { st.hero = null; st.suited = null; }', ''],
  ['RC-6 half the hunt is told as all of it', RD, "k === 'ms' ? v : '\\u2014'", 'v'],
  ['RC-6 a running hunt says its deepest Depth', 'src/shell/windows/report-cards.js', 'd && live ? d.held || 0 : 0', '0'],
  ['RC-12 the figures stand over a new Seal', 'src/shell/windows/report-stage.js', 'st.pick === undefined || st.pick === null || gone', 'st.pick === undefined || gone'],
  ['RC-13 the Seal a larger window led with stays open', 'src/shell/windows/report-stage.js', '((again || fold) && st.pick === st.led)', '(again && st.pick === st.led)'],
  ['RC-12 a window opened again keeps what nobody pressed', 'src/shell/windows/report-stage.js', '((again || fold) && st.pick === st.led)', 'false'],
  ['RC-12 a window opened again drops the player\'s press', 'src/shell/windows/report-stage.js', '((again || fold) && st.pick === st.led)', 'again'],
  ['RC-11 the count stays as found', 'src/shell/windows/report-cache.js', '? Math.min(row.n, ', '? Math.max(row.n, '],
  ['RC-11 Open is only for the hero on screen', 'src/shell/windows/report-cache.js', " || own[0] || null;", ' || null;'],
  ['RC-1 a sealed Rare is a piece', PS, 'raw.pieces.filter((r) => !isShut(r) && r &&', 'raw.pieces.filter((r) => r &&'],
  ['RC-1 the newest opens first', PS, 'sec.sealed.slice().reverse()', 'sec.sealed.slice()'],
  ['RC-2 the alert forgets the sealed ones', PW, 'sec.pieces.concat(sec.sealed)', 'sec.pieces'],
  ['RC-2 the alert offers its card', PW, 'hero: who }), share: null,', 'hero: who }), share: { id: p.id },'],
  ['RC-2 a purple is a plain line', PW, "std === 'very_rare' || std === 'signature'", "std === 'signature'"],
  ['RC-2 every Rare is a big find', PW, "std === 'very_rare' ? 'find' : 'rare'", "'find'"],
  ['RC-2 a Signature sounds like a Very Rare', PW, "std === 'signature' ? 'signature' : ", ''],
  ['RC-2 an opened find opens the Inventory', PW, "item: p.base, action: 'seal', button: reportWord(),", 'item: p.base,'],
  ['RC-2 a sealed find opens the Inventory', PW, "share: null, action: 'seal'", "share: null, action: 'inventory'"],
  ['RC-8 the square draws the blue over the purple', SQ, "Object.freeze(['signature', 'very_rare', 'rare'])", "Object.freeze(['rare', 'very_rare', 'signature'])"],
  ['RC-9 the words run under the buttons', RS, "name.offsetTop + name.offsetHeight > ink.offsetHeight * PRESS_TOP", 'false'],
  ['RC-9 every piece takes the whole sheet', RS, "name.offsetTop + name.offsetHeight > ink.offsetHeight * PRESS_TOP", 'true'],
  ['RC-8 a wish is never spent', SQ, '  if (wish !== null) WISH.delete(account);\n', ''],
  ['RC-2 the settle\'s sealed find is lost', PS, 'sec.pieces.concat(sec.sealed).filter((p) => ids.has(p.id))', 'sec.pieces.filter((p) => ids.has(p.id))'],
  ['RC-3 what waits is asked again and again', RO, '  WAITED.set(account, newest);\n', ''],
  ['RC-3 one press opens every one', RO, 'p_piece: piece ? piece.id : null', 'p_piece: null'],
  ['RC-3 the default is written over a choice', RO, 'if (!sec || sec.autoOpen !== null) return null;', 'if (!sec) return null;'],
  ['RC-3 the default is asked again and again', RO, '  ASKED.add(account);\n', ''],
  ['RC-3 a refusal reads as any other', RO, 'Object.assign(refusalOf(ans), { verb })', 'refusalOf(ans)'],
  ['RC-4 the report\'s own words for a verdict', RS, "t('details.verdict_' + v)", "t('summary.rr_worn')"],
  ['RC-FIN3-5 a healer is offered a shield that takes its staff (H139)', 'src/shell/item-verdicts.js', " && row.verdict !== 'build'", ''],
  ['RC-4 Equip stands on the hero on screen', RS, "(by('best') || sideFor(order.filter((o) => leads(verdicts.get(o.slot), 'side')), verdicts) || order.find((o) => suits(verdicts.get(o.slot))) || viewed).slot", 'viewed.slot'],
  ['RC-4 every number is told to every hero', RS, 'row.changes.filter((c) => c.main).map((c) => fact(', 'row.changes.map((c) => fact('],
  ['RC-4 a Trait nobody can use is a gain', RS, 'list.filter((tr) => tr.used).map(', 'list.map('],
  ['RC-4 a worn Rare is Recommended to another', RS, "placed && row.verdict === 'best' ? 'upgrade' : row.verdict", 'row.verdict'],
  ['RC-4 the sheet drops what it gives', RS, 'list.filter((s) => s.value > 0).concat(list.filter((s) => !(s.value > 0))).slice(0, room)', 'list.slice(0, room)'],
  ['RC-10 the others\' Seals after a fall are an earlier hunt\'s (H161)', 'src/shell/windows/report-cards.js', '.concat(on.map((c) => c.id))', ''],
  ['RC-6 a net loss stands over the rate before it (H160)', RD, 'gained && lost > 0 ?', 'false ?'],
  ['RC-10 an opened Seal leaves the count', RS, 'rares.map((x) => x.p.id).concat(wait', '[].concat(wait'],
  ['RC-10 every Seal in the bag is this hunt\'s', RS, 'wait.filter((p) => p.session && now.has(p.session.toLowerCase()))', 'wait'],
  ['RC-6 the header tells one hero\'s hunt', RD, 'const sum = (read) => sumOf(list, read)', 'const sum = (read) => sumOf(list.slice(0, 1), read)'],
  ['RC-6 Loot Kept follows the hero on screen', 'src/shell/loot-for.js', 'if (at !== null) finds.sort((a, b) => place(a) - place(b));', ''],
  ['RC-6 the card keeps the best six', 'src/session/hunt-summaries.js', 'const LOOT_KEPT = 96;', 'const LOOT_KEPT = 6;'],
  ['RC-6 Loot Kept is a top list', 'src/shell/loot-for.js', 'at === null ? (list || []).slice(0, TOP_FINDS) : list || []', '(list || []).slice(0, TOP_FINDS)'],
  ['RC-6 Top Loot lists the lot', 'src/shell/loot-for.js', 'at === null ? (list || []).slice(0, TOP_FINDS) : list || []', 'list || []'],
  ['RC-6 the first kills follow the hero on screen', RD, '[...cards].sort(([a], [b]) => a - b).flatMap(', '[...cards].flatMap('],
  ['RC-6 a boss\'s drop stands with the bones (H171)', 'src/shell/loot-for.js', 'at !== null && isRareOnly(it) ? -0.5 : ', ''],
  ['RC-6 a boss\'s drop stands after every trade-off (H171)', 'src/shell/loot-for.js', 'at !== null && isRareOnly(it) ? -0.5 : f && f.verdict in RANK ? RANK[f.verdict] : ', 'f && f.verdict in RANK ? RANK[f.verdict] : at !== null && isRareOnly(it) ? 2.5 : '],
  ['RC-6 today\'s Top Loot moves too', 'src/shell/loot-for.js', 'at !== null && isRareOnly(it) ? -0.5 : ', 'isRareOnly(it) ? -0.5 : '],
  ['RC-6 a trade-off is told as an upgrade (H171)', 'src/shell/windows/report-wear.js', "row.verdict === 'best' ? 'summary.for_upgrade'", "row ? 'summary.for_upgrade'"],
  ['RC-6 a boss killed for the first time is left out', RD, '.sort((a, b) => Number(!!MONSTERS[b].boss) - Number(!!MONSTERS[a].boss))', ''],
  ['RC-6 the figures shown turn to dashes as the hunt is left', RD, 'if (cur && cur.live) HELD.set(', 'if (false) HELD.set('],
  ['RC-6 another hunt keeps the last one\'s figures', RD, ' && had.id === cur.id ? had.sums', ' ? had.sums'],
  ['RC-6 one short part takes the rates away (H176)', 'src/shell/windows/report-side.js', 'rated = list.some(has);', 'rated = list.every(has);'],
  ['RC-6 a trophy is the last tile', RD, 'Number(isTrophy(b.it)) - Number(isTrophy(a.it))', '0'],
  ['RC-6 a trophy is named nowhere', RD, '[...won, ...opened,', '[...opened,'],
  ['RC-6 a mate\'s loot is lost', RD, 'row.n += n;', 'row.n = n;'],
  ['RC-4 different bonuses fold', RS, 'x && x.text === same[0].text', 'x'],
  ['RC-7 the card drops the damage', 'src/session/hunt-summaries.js', "['dealt', 'healed', 'taken'].filter((k) => nat(v[k]) !== null)", '[]'],
  ['RC-7 a Tank leads with its damage dealt', RS, "r === 'tank' ? 'taken'", "r === 'tank' ? 'dealt'"],
  ['RC-7 an older hunt\'s best is told', RD, 'l && c && idsOf(c).includes(l.session)', 'l && c'],
  ['RC-7 one hero\'s best is the party\'s', RD, 'set.length === cards.size && ', ''],
  ['RC-7 a first kill is told a hero at a time', RD, '[...new Set([...cards].sort(([a], [b]) => a - b).flatMap(([, c]) => c.first || []))]', '[...cards].sort(([a], [b]) => a - b).flatMap(([, c]) => c.first || [])'],
  ['RC-FIN3 a hero back in tells only its own Retreats', 'src/shell/windows/report-cards.js', 'return read(long) || read(cur) || null;', 'return read(cur) || null;'],
  ['RC-5 a stored Rare can be sold', PS, '!p.escrow && !p.stored', '!p.escrow'],
  ['RC-5 Withdraw deposits', PI, 'p_stored: stored === true', 'p_stored: true'],
  ['RC-5 a press takes from the wrong side', SR, "side === 'bank' ? storedPiecesOf(cs) : freePiecesOf(cs)", 'storedPiecesOf(cs).concat(freePiecesOf(cs))'],
  ['RC-5 the search is not heard', SR, ' && (!q ||', ' && (true ||'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/rare-open-client.mjs', pure, mutants: MUTANTS,
  green: 'unopened Rares in the browser: a sealed one is a rarity and a count, never among what can be worn or sold, one ask a press' });
