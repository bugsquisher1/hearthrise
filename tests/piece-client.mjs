#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/piece-client.mjs — THE BROWSER'S HALF OF A TRAIT PIECE: IT READS THE SERVER'S ROWS, SAYS THE DROP ONCE, LISTS IT ON THE RETURN CARD,
// AND SENDS ONLY IDS AND THE SERVER'S PRICE (lane/t1b-piece-verbs, backend-architect, 2026-11-26; 12-targets 8.6, 1072-piece-verbs.sql).
//
//   node tests/piece-client.mjs            the rules
//   node tests/piece-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Trait pieces in the browser - the readers, the drop moment, the return card line, the two intents
// ci-run: node tests/piece-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/piece-client.mjs --mutate
//
// mutant-anchors: src/session/piece-sections.js src/session/piece-intents.js src/shell/piece-words.js src/shell/windows/away.js src/shell/share-card.js src/core/upgrade-pick.js supabase/functions/hr-accrue/company-wear.js src/shell/widgets/upgrade-line.js src/session/item-sections.js src/shell/windows/item-tip.js src/shell/windows/inventory/doll.js src/session/tower-sections.js src/session/tower-intents.js src/shell/windows/tower-chest.js src/shell/widgets/bits.js src/shell/upgrade-plan.js src/shell/gear-gate.js src/shell/windows/inventory/state.js src/shell/windows/storage-rares.js src/shell/windows/inventory/piece-acts.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   PC-1  THE READERS (src/session/piece-sections.js): dark (no section) reads null and nothing; lit, a row reads as the server sent it, a
//         malformed one is dropped; the piece worn in a slot is this hero's AND only while the slot holds its base (the server's own join);
//         the free pieces leave out the worn and the escrowed; a return card's pieces are its session's and this hero's; the drop
//         moment's are the ids the answer's hunt_settle.found names
//   PC-2  THE DROP MOMENT (src/shell/piece-words.js pieceNewsOf): one `rare` alert a piece this hero just found (the answer's found, or a
//         fresh find of its open hunt a frame carried), each once, none for an old find, another hero's or a closed hunt's; its words name
//         the piece and its Traits; the share card stands it as a Rare (share-card.js cardFacts reads the row)
//   PC-3  THE RETURN CARD (src/shell/windows/away.js awayBlockOf): the hero's block lists the pieces its hunt found, none for a town job
//   PC-4  THE INTENTS (src/session/piece-intents.js): the wear sends the slot, the piece's id, the equip slot and a fresh key, nothing else;
//         the sale sends the price the section showed, never another; an ok answer IS the character (taken, no second read: rule 11); a
//         refusal re-reads once; a piece with no price is never sent to the store
//   PC-5  EQUIP UPGRADES WEIGHS A WORN PIECE IN STEPS, BOTH PATHS (src/core/upgrade-pick.js; lane/piece-gear-fixes): the window's plan (the
//         browser, upgrade-line.js upgradeOf) and the Start's wear lines (the server's pick over the envelope, hr-accrue/company-wear.js, the
//         browser closed) agree: a plain body one tier up takes a plain steel body (CONTROL) and never a Rare one; a plain piece of MORE
//         steps than the Rare's base and Traits takes it, one of exactly as many does not (a tie keeps it), a higher rank holds its slot
//         longer, a Signature is never taken off, a piece another hero wears is no reason; the Start never hands a freed Rare's base on
//   PC-6  ANOTHER OPEN HERO READS THE NEWEST LIST (item-sections.js storageOf / accountSection): a piece sold on one hero is gone from the
//         other's list at once, its sales left with it; a hero read alone keeps its own
//   PC-7  A SETUP SAYS ITS PIECE WAS SOLD (item-sections.js presetsOf, 1074-setup-pieces.sql): a setup's pieces read as the server sent them
//         (a malformed id dropped) and its `gone` slots only among them; a setup with none reads neither; piece_gone and the Setups line's
//         label have words
//   PC-8  ONE PRICE FOR A PIECE (QA pass 18 P2-6: a Rare's card said "The shop pays 27 gp each", its Sell 15,109): the doll's card
//         (doll.js dollTip through item-tip.js) for a free piece and for a worn one says the section's `sell`, the price the Sell press
//         sends and hr_piece_sell pays, never the shop's bid on a plain stack of its base; a piece the store buys none of names no
//         price; CONTROL: a plain stack still reads the shop's bid each
//   PC-9  THE CHEST'S SIGNATURE IN THE BROWSER (1163-chest-signatures.sql): a key row reads the Signatures its lock finds as the server sent
//         them (a malformed row dropped, none while dark); the open's answer names each key's Signature and its piece (a malformed name
//         or a piece with no Signature reads none); a Signature's card names its own home (a chest piece the chest); the reveal rises the found piece's base (an outfit still leads), the loot leads with
//         its name and "Signature", the key's tip lists each at the server's chance; a piece found at the chest says the chest, no depth
//   PC-10 NO CARRY OVER ON A SIGNATURE (doll.js pieceFitHtml, carriesOver): its slot-line row offers Equip and Sell, never the Carry over
//         the server refuses it; a Rare's row keeps all three
//   PC-11 A WORN TOWER WEAPON SAYS ITS STEP (doll.js patchDoll; lane/tower-trait-reads): its slot reads "Weapon: <name>, Rare", the step its
//         row's fixed Trait gives it (item-standing.js), as a worn Rare piece's does; a plain body's says none
//   PC-11c ...AND SHOWS ITS GEM: the kit's rarity class on the slot of a Tower weapon, a worn Rare and a worn Very Rare, none on plain gear, gone with the piece
//   PC-11b A SLOT WITH A GEAR CHOICE WAITING IS MARKED (doll.js patchDoll over the real upgradePlan): its class, its words, one mark in windows.css; a
//         slot with none is bare, and the mark goes with the choice
//   PC-12 A TOWER WEAPON IS WEIGHED WITH ITS TRAIT, BOTH PATHS (src/core/upgrade-pick.js; lane/tower-weapon-keep): PC-5's two paths agree
//         that a worn one stays for a plain weapon of fewer steps and goes for one of more (CONTROL), one in the bag goes on over its
//         plain twin and over a Rare of fewer steps, never over better numbers nor over a Rare of exactly its steps (a tie keeps the
//         Rare), a plain weapon of better numbers and fewer steps is the player's call, and a piece on such a base counts both Traits
//         (hr_worn_traits_of); the line names the Trait it goes on for at its twin's numbers ("Upgrade: Palisade Sword (adds Pruning Cut
//         II)", src/shell/upgrade-plan.js; the Bronze key's weapons roll rank II, lane/v0312-grounds-design)
//   PC-13 A FREE RARE ITS SEAT SUITS GOES ON (blind playthrough 2026-12-13, C2-F7; upgrade-line.js freeFor, core pickUpgrades `free`): Equip
//         upgrades offers the account's free Rare whose Trait suits the hero's seat at its base's numbers, its Trait the gain, over its plain
//         twin, by its own hr_piece_wear and never in the `equip` delta; another seat is offered nothing and a plain piece of more steps still
//         wins (CONTROLS); a hunt's plan holds none; the press sends the delta then the wear; the slot line lists the Rares first
//   PC-16 A BETTER RARE GOES ON THOUGH ONE NUMBER FALLS (upgrade-pick.js keepsRest, counted): more steps than the worn piece's is enough, the line says
//         what falls; a Trait another slot already wears counts for nothing
//   PC-14 A FIT ROW SAYS ITS CHANGE AGAINST THE WORN PIECE (doll.js fitDeltaHtml fitOffWhy, state.js sameAsWorn; C1-F18, C1-F19): a Rare's row
//         its stats then its Traits, "Same stats" at the worn base; a copy of the worn piece "Same as worn" and Sell, never Equip, its slot line
//         row's Equip off with those words; a second ring is Equip
//   PC-15 A RARE IN STORAGE (1512-rare-storage.sql, 1627-rare-storage-town.sql): a stored one is out of the free pieces, so nothing sells, gives or
//         breaks it; the slot line's Deposit and the Storage window's press each send ONE hr_piece_store for that piece and its direction in
//         town, and nothing during a hunt, with Storage's own words; the kind and the search narrow the window's Rares; the refusal reads the same
// ════════════════════════════════════════════════════════════════════════
import { getHeapStatistics } from 'node:v8';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { runPureGuard } from './_pure-guard.mjs';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', C = '33333333-3333-4333-8333-333333333333';
const D = '44444444-4444-4444-8444-444444444444', E = '55555555-5555-4555-8555-555555555555', F = '66666666-6666-4666-8666-666666666666';
const NOW = 1_800_000_000_000;
const row = (id, o) => Object.assign({ id, base: 'steel_platebody', slot: 'body', rarity: 'rare', traits: [{ id: 'first_rank', rank: 1 }], signature: null, il: 60,
  ground: 'muster_barrows', depth: 3, found_by: 0, session: 's1', at_ms: NOW - 60000, worn: null, escrow: null, sell: 26184 }, o);
const SECTION = {
  pieces: [
    row(A, { worn: { slot: 0, equip_slot: 'body' } }),                         // worn by this hero
    row(B, { traits: [{ id: 'first_rank', rank: 3 }], sell: 39276 }),          // free, found this hunt, fresh
    row(C, { escrow: 'market' }),                                              // escrowed
    row(D, { found_by: 1, at_ms: NOW - 30000 }),                               // another hero's find
    row(E, { session: 's0', at_ms: NOW - 86400000 }),                          // an old hunt's
    { id: 'not-a-uuid', base: 'x', rarity: 'rare' },                           // malformed
  ],
  sell_left: 19,
};
const csOf = (data) => ({ slot: 0, status: 'ready', read: (k) => data[k], record: { residue: {} } });

async function pure(base) {
  const out = [];
  const u = async (p) => import(pathToFileURL(join(base, p)).href);
  const PS = await u('src/session/piece-sections.js'), PW = await u('src/shell/piece-words.js'), PI = await u('src/session/piece-intents.js');
  /* PC-TS A TRAIT'S NAME FINDS ITS PIECES (a hunt-drops blind playtest: "Search misses worn Traits"): worn and free, never the escrowed */
  {
    const { traitHits } = await u('src/shell/windows/inventory/elsewhere.js');
    const hits = traitHits(csOf({ pieces: SECTION }), [], 'first r');
    const want = [A, B, D, E].join();
    if (hits.map((h) => h.id).join() !== want || !/, This hero, Worn$/.test(hits[0].where) || !/^First Rank III, Not Equipped$/.test(hits[1].where)) out.push('PC-TS a Trait search finds ' + JSON.stringify(hits));
    if (traitHits(csOf({ pieces: SECTION }), [], 'first r', true).some((h) => !/Worn$/.test(h.where))) out.push('PC-TS under the new bag a free piece is listed twice');
    if (traitHits(csOf({ pieces: SECTION }), [], 'worrier').length) out.push('PC-TS a Trait no piece has finds a piece');
  }
  const AW = await u('src/shell/windows/away.js'), SC = await u('src/shell/share-card.js');
  const lit = csOf({ pieces: SECTION, equipment: { body: 'steel_platebody' }, hunt: { session_id: 's1', ended: false } });

  /* PC-1 */
  const dark = csOf({ pieces: null, equipment: { body: 'steel_platebody' } });
  if (PS.piecesOf(dark) !== null || PS.freePiecesOf(dark).length || PS.wornPieceOf(dark, 'body') !== null || PS.foundNowOf(dark).length) out.push('PC-1 a dark section reads something');
  const sec = PS.piecesOf(lit);
  if (!sec || sec.pieces.length !== 5 || sec.sellLeft !== 19) out.push('PC-1 the section reads ' + JSON.stringify(sec && { n: sec.pieces.length, left: sec.sellLeft }));
  const b = sec && sec.pieces.find((p) => p.id === B);
  if (!b || b.sell !== 39276 || b.il !== 60 || b.foundBy !== 0 || b.traits[0].rank !== 3 || b.worn !== null) out.push('PC-1 a row reads ' + JSON.stringify(b));
  const worn = PS.wornPieceOf(lit, 'body');
  if (!worn || worn.id !== A) out.push('PC-1 the worn body reads ' + JSON.stringify(worn));
  if (PS.wornPieceOf(csOf({ pieces: SECTION, equipment: { body: 'bronze_platebody' } }), 'body') !== null) out.push('PC-1 a piece whose base left its slot reads worn');
  if (PS.wornPieceOf(Object.assign(csOf({ pieces: SECTION, equipment: { body: 'steel_platebody' } }), { slot: 1 }), 'body') !== null) out.push('PC-1 another hero\'s worn piece reads as this hero\'s');
  const free = PS.freePiecesOf(lit).map((p) => p.id).join(',');
  if (free !== [B, D, E].join(',')) out.push('PC-1 the free pieces read ' + free);
  const found = PS.piecesFoundIn(lit, 's1').map((p) => p.id).join(',');
  if (found !== [A, B, C].join(',')) out.push('PC-1 the hunt s1 found ' + found);
  const now = PS.foundNowOf(csOf({ pieces: SECTION, hunt_settle: { found: [{ id: E }] } })).map((p) => p.id).join(',');
  if (now !== E) out.push('PC-1 the answer\'s found reads ' + now);

  /* PC-2 */
  const told = new Set();
  const news = PW.pieceNewsOf(lit, (id) => told.has(id), 'Rook', NOW);
  const ids = news.map((n) => n.id).sort().join(',');
  if (ids !== ['piece:' + A, 'piece:' + B, 'piece:' + C].sort().join(',')) out.push('PC-2 the fresh finds of the open hunt say ' + ids);
  const nb = news.find((n) => n.id === 'piece:' + B);
  if (!nb || nb.kind !== 'rare' || nb.item !== 'steel_platebody' || !nb.piece || !/Steel Platebody/.test(nb.text) || !/First Rank III/.test(nb.text)) out.push('PC-2 a drop reads ' + JSON.stringify(nb));
  /* A VERY RARE IS A BIG MOMENT (12-targets 8.14): its line says so, wears both Traits and calls the find's chime (sounds.js `find`), a
     Signature's too; a Rare's calls none */
  if (nb && nb.cue !== 'rare') out.push('PC-2 a Rare falls in silence, or calls a big find\'s chime: ' + JSON.stringify(nb.cue));
  const vr = PW.pieceNewsOf(csOf({ pieces: { pieces: [row(B, { rarity: 'very_rare', traits: [{ id: 'first_rank', rank: 2 }, { id: 'pyre_tender', rank: 1 }] })], sell_left: 19 },
    hunt: { session_id: 's1', ended: false } }), () => false, 'Rook', NOW)[0];
  if (!vr || vr.cue !== 'find' || !/^Very Rare for Rook: .*First Rank II · Pyre Tender I$/.test(vr.text)) out.push('PC-2 a Very Rare drop reads ' + JSON.stringify(vr && [vr.cue, vr.text]));
  for (const n of news) told.add(n.id);
  if (PW.pieceNewsOf(lit, (id) => told.has(id), 'Rook', NOW).length) out.push('PC-2 a drop said twice');
  if (PW.pieceNewsOf(lit, () => false, 'Rook', NOW + 3600000).length) out.push('PC-2 an hour-old find is news');
  if (PW.pieceNewsOf(csOf({ pieces: SECTION, hunt: { session_id: 's1', ended: true } }), () => false, 'Rook', NOW).length) out.push('PC-2 a closed hunt\'s find is news');
  const answer = PW.pieceNewsOf(csOf({ pieces: SECTION, hunt_settle: { found: [{ id: E }] } }), () => false, 'Rook', NaN).map((n) => n.id).join(',');
  if (answer !== 'piece:' + E) out.push('PC-2 the answer\'s found says ' + answer);
  const card = nb ? SC.cardFacts(nb) : null;
  if (!card || card.standing !== 'rare') out.push('PC-2 the share card stands the piece as ' + JSON.stringify(card && card.standing));

  /* PC-3 */
  const block = AW.awayBlockOf(lit, { session: 's1', facts: { hunt: 'muster_barrows' } });
  if (!block || (block.pieces || []).map((p) => p.id).join(',') !== [A, B, C].join(',')) out.push('PC-3 the return card lists ' + JSON.stringify(block && (block.pieces || []).map((p) => p.id)));
  if ((AW.awayBlockOf(lit, { session: 's1', work: 'w1', facts: {} }).pieces || []).length) out.push('PC-3 a town job\'s card lists pieces');
  /* THE ABSENCE'S PIECES (QA pass 11's class): the stamp's hunt's, found after it by the server's time; a yard that took over keeps that hunt's */
  const last = Math.max(...block.pieces.map((p) => p.atMs));
  const after = [last - 1, last].map((at) => AW.awayBlockOf(lit, { session: 'yard', at, stamp: { s: 's1', at }, facts: { hunt: 'muster_barrows', tookOver: true } }).pieces.length);
  if (after.join() !== block.pieces.length + ',0') out.push('PC-3 the pieces since the stamp read ' + JSON.stringify(after));

  /* PC-4 */
  const sent = [];
  let loaded = null, resynced = 0;
  const server = (ans) => ({ rpc: async (name, args) => { sent.push([name, args]); return ans; } });
  const cs = { slot: 2, status: 'ready', load: async (held) => { loaded = held === undefined ? 'read' : held; return true; }, resync: async () => { resynced++; return true; } };
  const env = { ok: true, version: 9, pieces: SECTION };
  const pa = sec ? sec.pieces.find((p) => p.id === B) : null;
  const w = await PI.wearPiece({ server: server({ ok: true, body: env }) }, cs, pa, 'body');
  const [wn, wa] = sent[0] || [];
  if (!w.ok || wn !== 'hr_piece_wear' || JSON.stringify(Object.keys(wa || {}).sort()) !== JSON.stringify(['p_equip_slot', 'p_idem', 'p_piece', 'p_slot'])
      || wa.p_slot !== 2 || wa.p_piece !== B || wa.p_equip_slot !== 'body' || !/^[0-9a-f-]{36}$/.test(String(wa.p_idem))) out.push('PC-4 the wear sent ' + JSON.stringify(sent[0]));
  if (loaded !== env) out.push('PC-4 an ok wear did not take its answer as the character (' + JSON.stringify(loaded) + ')');
  sent.length = 0; loaded = null;
  const s = await PI.sellPiece({ server: server({ ok: true, body: env }) }, cs, pa);
  const [sn, sa] = sent[0] || [];
  if (!s.ok || sn !== 'hr_piece_sell' || !sa || sa.p_gold !== 39276 || sa.p_piece !== B || JSON.stringify(Object.keys(sa).sort()) !== JSON.stringify(['p_gold', 'p_idem', 'p_piece', 'p_slot'])) out.push('PC-4 the sale sent ' + JSON.stringify(sent[0]));
  if (loaded !== env) out.push('PC-4 an ok sale did not take its answer as the character');
  sent.length = 0;
  const r = await PI.sellPiece({ server: server({ ok: true, body: { ok: false, error: 'quote_changed', gold: 40000 } }) }, cs, pa);
  if (r.ok || resynced !== 1) out.push('PC-4 a refused sale answered ' + JSON.stringify(r) + ' after ' + resynced + ' re-read(s)');
  sent.length = 0;
  const pb = Object.assign({}, pa, { id: D, sell: 500 }), many = await PI.sellPieces({ server: server({ ok: true, body: env }) }, cs, [pa, pb]);
  const [mn, ma] = sent[0] || [];
  if (!many.ok || sent.length !== 1 || mn !== 'hr_piece_sell_many' || ma.p_slot !== 2 || ma.p_pieces.join() !== [B, D].join() || ma.p_gold.join() !== '39276,500' || !ma.p_idem) out.push('PC-4 a sale of two sent ' + JSON.stringify(sent));
  sent.length = 0;
  for (const bad of [[], [pa, pa], [pa, Object.assign({}, pb, { sell: null })]]) if ((await PI.sellPieces({ server: server({ ok: true, body: env }) }, cs, bad)).ok || sent.length) out.push('PC-4 a sale of ' + bad.length + ' that cannot stand went to the store');
  const none = await PI.sellPiece({ server: server({ ok: true, body: env }) }, cs, Object.assign({}, pa, { sell: null }));
  if (none.ok || sent.length) out.push('PC-4 a piece with no price went to the store');

  /* PC-5 */
  const UL = await u('src/shell/widgets/upgrade-line.js'), CW = await u('supabase/functions/hr-accrue/company-wear.js');
  const KIT = { body: 'steel_platebody', helmet: 'steel_helm', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' };
  /* a Level 140 hero in the steel kit, the bag's pieces and the pieces it wears (each a row of the section, worn by hero 0 in its slot) */
  const { ITEMS } = await u('src/data/items.js');
  const heroEnv = (bag, worn, o = {}) => ({ ok: true, inventory: bag, equipment: Object.assign({}, KIT, o.equipment || {}), skills: {},
    level: { xp: 1, level: 140, into: 0, need: 100 }, tally: null, hunt_settings: null,
    pieces: { pieces: worn.map(([k, p], i) => row([A, B, C, D][i], Object.assign({ base: KIT[k], slot: k, worn: { slot: o.slot || 0, equip_slot: k } }, p))), sell_left: 20 } });
  /* what each path would put on: the window's plan (the browser, upgrade-line.js upgradeOf) and the Start's wear lines (the server's pick over
     the envelope, hr-accrue/company-wear.js: the browser closed) */
  const viewed = (e) => UL.upgradeOf(Object.assign(csOf(e), { slot: 0 })).ops;
  const closed = (e) => Object.fromEntries(CW.wearLinesFor([{ slot: 0, env: e }]).filter((l) => l.slot === 0).map((l) => [l.equip_slot, l.item]));
  const both = (label, e, slot, want, rule = 'PC-5') => {
    for (const [path, ops] of [['viewed', viewed(e)], ['closed', closed(e)]]) {
      if ((ops[slot] || null) !== want) out.push(rule + ' (' + path + ') ' + label + ': ' + slot + ' takes ' + JSON.stringify(ops[slot] || null) + ', want ' + JSON.stringify(want));
    }
  };
  const R1 = [{ id: 'first_rank', rank: 1 }], R3 = [{ id: 'first_rank', rank: 3 }];
  /* CONTROL: the plain steel body takes the Mithril one tier up (the pick sees the bag) */
  both('a plain steel body (CONTROL)', heroEnv({ mithril_platebody: 1 }, []), 'body', 'mithril_platebody');
  both('a Rare steel body (First Rank I) against a plain body one tier up', heroEnv({ mithril_platebody: 1 }, [['body', { traits: R1 }]]), 'body', null);
  /* (a piece's rarity is item Levels, owner 2026-12-23: a Rare's 10 and a rank I Trait hold one tier, a rank III Trait two) */
  both('a Rare steel body (First Rank I) against a plain body two tiers up (more steps: a hunt counts gear twice)', heroEnv({ rune_platebody: 1 }, [['body', { traits: R1 }]]), 'body', 'rune_platebody');
  both('a Rare iron body (First Rank I) against a plain body three tiers up (more steps)', heroEnv({ rune_platebody: 1 }, [['body', { base: 'iron_platebody', traits: R1 }]], { equipment: { body: 'iron_platebody' } }), 'body', 'rune_platebody');
  both('a Rare steel body (First Rank III) against a plain body two tiers up', heroEnv({ rune_platebody: 1 }, [['body', { traits: R3 }]]), 'body', null);
  both('a Rare steel sword (File Breaker III) against a plain sword one tier up (fewer steps)',
    heroEnv({ mithril_sword: 1 }, [['weapon', { traits: [{ id: 'file_breaker', rank: 3 }] }]]), 'weapon', null);
  both('a Signature steel body against a plain body two tiers up', heroEnv({ rune_platebody: 1 }, [['body', { rarity: 'signature', traits: [], signature: 'cairn_belt' }]]), 'body', null);
  both('a piece another hero wears (not this one\'s)', heroEnv({ mithril_platebody: 1 }, [['body', { traits: R1 }]], { slot: 1 }), 'body', 'mithril_platebody');
  /* A START TAKES NO RARE OFF BECAUSE ITS TRAITS ARE IDLE (security 2026-12-25): the tank in Rare robe legs is offered the platelegs, marked as a press's own, and
     hunts in what it wears until it is pressed; no hero, slot or Rare below loses one at a Start, from its own bag or another hero's */
  const idle = [{ id: 'empty_wagon', rank: 1 }], legs = { equipment: { pants: 'apprentice_pants' } }, robed = heroEnv({ iron_platelegs_fitted: 1 }, [['pants', { base: 'apprentice_pants', traits: idle }]], legs);
  const offered = UL.upgradeOf(Object.assign(csOf(robed), { slot: 0 })).picks.find((p) => p.slot === 'pants') || {};
  if (offered.id !== 'iron_platelegs_fitted' || offered.byHand !== true) out.push('PC-5 a tank in Rare robe legs is offered ' + JSON.stringify(offered.id || null) + ', marked for a press: ' + offered.byHand);
  if (closed(robed).pants) out.push('PC-5 a Start took a tank\'s Rare robe legs off for ' + closed(robed).pants);
  const lent = CW.wearLinesFor([{ slot: 0, env: heroEnv({}, [['pants', { base: 'apprentice_pants', traits: idle }]], legs) }, { slot: 1, env: heroEnv({ iron_platelegs_fitted: 1 }, [], { slot: 1 }) }]).filter((l) => l.slot === 0 && l.equip_slot === 'pants');
  if (lent.length) out.push('PC-5 a Start took a tank\'s Rare robe legs off for another hero\'s piece: ' + JSON.stringify(lent));
  /* ...a helm of its own weight, and a sword a tier under the plain one: its idle Trait still counts. Only a plain piece of more steps than all of it takes its place */
  const kept = [['helmet', 'iron_helm', 'steel_helm'], ['weapon', 'banded_sword', 'steel_sword']].map(([k, base, plain]) => closed(heroEnv({ [plain]: 1 }, [[k, { base, traits: idle }]], { equipment: { [k]: base } }))[k]).filter(Boolean);
  const grown = closed(heroEnv({ mithril_sword: 1 }, [['weapon', { base: 'steel_sword', traits: idle }]], { equipment: { weapon: 'steel_sword' } })).weapon;
  if (grown !== 'mithril_sword') out.push('PC-5 a Start kept a Rare steel sword over a mithril sword of more steps than all of it: ' + JSON.stringify(grown || null));
  if (kept.length) out.push('PC-5 a Start took a worn Rare off for ' + kept.join(' and '));
  /* a Rare taken off for a better plain piece is freed by the server, never a bag copy: the Start never hands its base to another hero */
  const two = CW.wearLinesFor([{ slot: 0, env: heroEnv({ rune_platebody: 1 }, [['body', { traits: R1 }]]) },
    { slot: 1, env: Object.assign(heroEnv({}, [], { slot: 1 }), { equipment: Object.assign({}, KIT, { body: 'bronze_platebody' }) }) }]);
  if (two.some((l) => l.item === 'steel_platebody')) out.push('PC-5 the Start passed a freed Rare\'s base to a hero: ' + JSON.stringify(two));

  /* PC-12 A TOWER WEAPON IS WEIGHED WITH ITS TRAIT, BOTH PATHS (lane/tower-weapon-keep): the Palisade Sword is the Iron Sword's numbers and
     Pruning Cut II (a hunt counts gear twice, 2026-12-25, so a weapon's item Level is 720: iron 20 and the Tower's 23 make 30960, its Trait's 7 steps 37960, between the Steel Sword's 28800 and the Mithril one's 43200; the Bronze key's
     weapons roll rank II since lane/v0312-grounds-design, Security S-116), the Toll-Keeper's Sword the Mithril one's and Pruning Cut II. Rank II's
     7 steps sit off the plain ladder's 4-step rungs, so no plain sword ties a Tower weapon now: the tie is a Very Rare Iron Sword (the same 23 item Levels) with Pruning Cut II */
  const tw = (label, bag, weapon, want, pieces = []) => both(label, heroEnv(bag, pieces, { equipment: { weapon } }), 'weapon', want, 'PC-12');
  tw('a worn Palisade Sword against a Steel Sword of fewer steps (its Trait outweighs better numbers)', { steel_sword: 1 }, 'palisade_sword', null);
  tw('a worn Palisade Sword against a Fine Steel Sword (30960: as many as its plain steps, fewer than those and its Trait)', { steel_sword_fine: 1 }, 'palisade_sword', null);
  /* no sword the game has stands between the Palisade's plain steps and those with its Trait, so one is planted there: the Fine Steel Sword at Item Level 50 (36000) */
  const fine = ITEMS.steel_sword_fine, fineLevel = fine.iL;
  fine.iL = 50;
  tw('a worn Palisade Sword against a Steel Sword at Item Level 50 (36000: more than its plain steps, fewer than those and its Trait)', { steel_sword_fine: 1 }, 'palisade_sword', null);
  fine.iL = fineLevel;
  tw('a worn Palisade Sword against a Rune Sword of more steps (CONTROL)', { rune_sword: 1 }, 'palisade_sword', 'rune_sword');
  tw('a worn Palisade Sword against a Mithril Sword of more steps (its weapon counted once kept the Palisade Sword on)', { mithril_sword: 1 }, 'palisade_sword', 'mithril_sword');
  tw('a worn Toll-Keeper\'s Sword against a Rune Sword of fewer steps', { rune_sword: 1 }, 'tollkeepers_sword', null);
  tw('a worn Iron Sword against the Palisade Sword (its numbers and a Trait)', { palisade_sword: 1 }, 'iron_sword', 'palisade_sword');
  tw('a Very Rare Iron Sword (Pruning Cut II) against the Palisade Sword (its numbers, its item Levels and the same Trait: a tie keeps the piece)', { palisade_sword: 1 }, 'iron_sword', null,
    [['weapon', { base: 'iron_sword', rarity: 'very_rare', traits: [{ id: 'pruning_cut', rank: 2 }] }]]);
  tw('a Very Rare Iron Sword (Pruning Cut I) against the Palisade Sword (the same steps plain, more with its Trait)', { palisade_sword: 1 }, 'iron_sword', 'palisade_sword',
    [['weapon', { base: 'iron_sword', rarity: 'very_rare', traits: [{ id: 'pruning_cut', rank: 1 }] }]]);
  tw('a worn Bronze Sword with an Iron Sword and the Palisade Sword in the bag', { iron_sword: 1, palisade_sword: 1 }, 'bronze_sword', 'palisade_sword');
  tw('a Rare steel sword (File Breaker I) against the Toll-Keeper\'s Sword (more steps with its Trait)', { tollkeepers_sword: 1 }, 'steel_sword', 'tollkeepers_sword',
    [['weapon', { traits: [{ id: 'file_breaker', rank: 1 }] }]]);
  tw('a worn Steel Sword against the Palisade Sword (fewer numbers)', { palisade_sword: 1 }, 'steel_sword', null);
  tw('a worn Steel Sword with a Rune Sword and the Toll-Keeper\'s Sword in the bag (each better at something: the player\'s call)',
    { rune_sword: 1, tollkeepers_sword: 1 }, 'steel_sword', null);
  /* a piece on a base that always carries a Trait plays both (hr_worn_traits_of, 1071-trait-pieces.sql): its two Traits' 17 steps put it over the
     Mithril Sword's 43200, where the Palisade Sword alone goes for it (above) */
  tw('a Rare Palisade Sword (File Breaker III) against a Mithril Sword (both Traits outweigh its steps)', { mithril_sword: 1 }, 'palisade_sword', null,
    [['weapon', { base: 'palisade_sword', traits: [{ id: 'file_breaker', rank: 3 }] }]]);
  /* the line names the Trait a Tower weapon goes on for at its twin's numbers (upgrade-plan.js traitGains) */
  const UP = await u('src/shell/upgrade-plan.js');
  const twin = UP.upgradeWords(UL.upgradeOf(Object.assign(csOf(heroEnv({ palisade_sword: 1 }, [], { equipment: { weapon: 'iron_sword' } })), { slot: 0 })));
  if (twin !== 'Upgrade: Palisade Sword (adds Pruning Cut II)') out.push('PC-12 a Tower weapon over its plain twin reads ' + JSON.stringify(twin));

  /* PC-6 */
  const older = csOf({ pieces: SECTION, now: '2026-11-27T10:00:00Z', bank: {} });
  const newer = csOf({ pieces: { pieces: SECTION.pieces.filter((p) => p.id !== B), sell_left: 18 }, now: '2026-11-27T10:00:05Z', bank: {} });
  const IS = await u('src/session/item-sections.js');
  const acct = IS.storageOf(newer);
  const shown = PS.piecesOf(Object.assign(older, { accountStorage: () => acct }));
  if (!shown || shown.pieces.some((p) => p.id === B) || shown.sellLeft !== 18) out.push('PC-6 another open hero still lists a piece sold on this one: ' + JSON.stringify(shown && { ids: shown.pieces.map((p) => p.id), left: shown.sellLeft }));
  const alone = PS.piecesOf(csOf({ pieces: SECTION, now: '2026-11-27T10:00:00Z', bank: {} }));
  if (!alone || !alone.pieces.some((p) => p.id === B)) out.push('PC-6 a hero read alone lost its own list');

  /* PC-7 */
  const RW = await u('src/data/refusal-words.js'), TX = await u('src/render/player-text.js');
  const sets = IS.presetsOf(csOf({ hunt_presets: [
    { preset: 1, name: 'Rare', action_set: 1, gear: { body: 'steel_platebody' }, pieces: { body: A, ring1: 'nope' }, gone: ['body', 'ring1'] },
    { preset: 2, name: 'Plain', action_set: 2, gear: { body: 'bronze_platebody' } }] }));
  const rare = sets && sets.find((x) => x.preset === 1), plain = sets && sets.find((x) => x.preset === 2);
  if (!rare || JSON.stringify(rare.pieces) !== JSON.stringify({ body: A }) || JSON.stringify(rare.gone) !== '["body"]') out.push('PC-7 a setup with a sold piece reads ' + JSON.stringify(rare && { pieces: rare.pieces, gone: rare.gone }));
  if (!plain || Object.keys(plain.pieces).length || plain.gone.length) out.push('PC-7 a setup with no piece reads ' + JSON.stringify(plain && { pieces: plain.pieces, gone: plain.gone }));
  if (!RW.REFUSAL_WORDS.piece_gone || !TX.hasText('prep.piece_sold')) out.push('PC-7 piece_gone or the line\'s label has no words');

  /* PC-8 */
  const DL = await u('src/shell/windows/inventory/doll.js');
  const shopCs = csOf({ pieces: { pieces: SECTION.pieces.concat([row(F, { sell: null })]), sell_left: 19 }, equipment: { body: 'steel_platebody' },
    shop: { offers: [], bids: { steel_platebody: 27 } } });
  const tipOf = (attrs, action) => {
    const tip = { innerHTML: '', at: {}, className: '', style: {}, offsetWidth: 200, offsetHeight: 100, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      getAttribute(k) { return this.at[k] ?? null; }, setAttribute(k, v) { this.at[k] = String(v); } };
    const doc = { documentElement: { classList: { contains: () => false } }, querySelector: (s) => (s === '.hw-tip' ? tip : null), createElement: () => tip,
      body: { appendChild() {} }, defaultView: { innerWidth: 1440, innerHeight: 900 } };
    const el = { getAttribute: (k) => attrs[k] ?? null, getBoundingClientRect: () => ({ left: 600, right: 640, top: 100 }), contains: () => false, closest: () => null, classList: { contains: () => false } };
    DL.dollTip({ doc }, { cs: shopCs, eq: { body: 'steel_platebody' }, sc: { slot: 'body' } }, el, action);
    return (tip.innerHTML.match(/<small>Shop Pays<\/small>([^<]*)/) || [])[1] || null;
  };
  /* the slot line's row for a free piece (what a hover on it shows), the worn piece's slot, and a piece the store buys none of */
  const freeTip = tipOf({ 'data-item': 'steel_platebody', 'data-piece': B }, 'fit-row');
  if (freeTip !== '39,276 gp') out.push('PC-8 a free piece\'s card says ' + JSON.stringify(freeTip) + ', its Sell sends 39,276 (the base\'s stack bid is 27)');
  const wornTip = tipOf({ 'data-item': 'steel_platebody', 'data-piece': A, 'data-slot': 'body' }, 'slot');
  if (wornTip !== '26,184 gp') out.push('PC-8 a worn piece\'s card says ' + JSON.stringify(wornTip) + ', the server prices it 26,184');
  const noneTip = tipOf({ 'data-item': 'steel_platebody', 'data-piece': F }, 'fit-row');
  if (noneTip !== null) out.push('PC-8 a piece the store buys none of has a card saying ' + JSON.stringify(noneTip));
  /* CONTROL: a plain stack of the base still reads the shop's bid on it */
  const plainTip = tipOf({ 'data-item': 'steel_platebody' }, 'fit-row');
  if (plainTip !== '27 gp each') out.push('PC-8 (CONTROL) a plain stack\'s card says ' + JSON.stringify(plainTip));

  /* PC-9 */
  const TS = await u('src/session/tower-sections.js'), TI = await u('src/session/tower-intents.js'), TC = await u('src/shell/windows/tower-chest.js');
  const keyRow = (o) => Object.assign({ key: 'gold', family: 'tower', item: 'tower_key_gold', name: 'Gold Key', from: 70, held: { bag: 1, storage: 0, ring: 0 },
    base_pm: 45, chance_ppm: 45000, stokes_default: 0, stokes: [], inside: {}, ready: true, skill_plus: 3, outfits: [], gear: 'weapon' }, o);
  const chest = TS.chestOf({ keys: [
    keyRow({ signatures: [{ signature: 'lock_keepers_chain', slot: 'necklace', base: 'ember_necklace', ppm: 259259 },
      { signature: 'lychgate_leggings', slot: 'pants', base: 'archmage_pants', ppm: 259259 }, { signature: 'Not A Name', slot: 'x', base: 'y', ppm: 1 },
      { signature: 'lamplighters_robe', slot: 'body', base: 'adept_body', ppm: 2000000 }] }),
    keyRow({ key: 'platinum', item: 'tower_key_platinum', name: 'Platinum Key', from: 100 })] });
  const gk = chest && chest.keys.find((k) => k.key === 'gold'), pk = chest && chest.keys.find((k) => k.key === 'platinum');
  if (!gk || gk.signatures.map((x) => x.signature + ':' + x.base + ':' + x.ppm).join() !== 'lock_keepers_chain:ember_necklace:259259,lychgate_leggings:archmage_pants:259259'
      || !pk || pk.signatures.length !== 0) out.push('PC-9 the key rows read their Signatures as ' + JSON.stringify([gk && gk.signatures, pk && pk.signatures]));
  const opened = [];
  const keyAcct = (opens) => ({ server: { rpc: async (name, args) => { opened.push([name, args]); return { ok: true, body: { ok: true, opens, haul: { tower_cinders: 300 } } }; } } });
  const hero = { slot: 0, status: 'ready', load: async () => true };
  const r1 = await TI.openChest(keyAcct([{ n: 7, stokes: 0, chance_ppm: 45000, signature: 'lock_keepers_chain', piece: A },
    { n: 8, stokes: 0, chance_ppm: 45000, signature: 'Not A Name', piece: B }, { n: 9, stokes: 0, chance_ppm: 45000, signature: null, piece: C }]), hero, 'great_hearth', 'gold', 3);
  const o1 = r1 && r1.opens ? r1.opens.map((o) => [o.signature, o.piece]) : null;
  if (!r1 || !r1.ok || JSON.stringify(o1) !== JSON.stringify([['lock_keepers_chain', A], [null, null], [null, null]])) out.push('PC-9 the open\'s answer reads ' + JSON.stringify(o1));
  if (!opened[0] || Object.keys(opened[0][1]).sort().join() !== 'p_chest,p_count,p_idem,p_key,p_slot,p_stokes') out.push('PC-9 the open sent ' + JSON.stringify(opened[0]));
  const rise = r1 && r1.opens ? TC.revealHtml(Object.assign({}, r1, { key: 'gold', metal: 'gold' })) : '';
  if (!/ember_necklace\.png/.test(rise) || !/has-weapon/.test(rise)) out.push('PC-9 the reveal of a Signature rises ' + rise.slice(0, 200));
  /* the loot leads with the Signature (after an outfit), its name and standing, in the Signature's frame (item-standing.js, as the bag) */
  const loot = r1 && r1.opens ? TC.lootHtml(r1, gk, hero, undefined) : '';
  const first = /<div class="tc-loot-item tt-found-row">(.*?)<\/div>/.exec(loot);
  if (!first || !/>Lock-Keeper's Chain</.test(first[1]) && !/>Lock-Keeper&#39;s Chain</.test(first[1]) || !/>Signature</.test(first[1])
      || !/data-std="signature"/.test(first[1]) || !/Hearth Cinders/.test(loot)) {
    out.push('PC-9 the loot of a Signature reads ' + loot.slice(0, 300));
  }
  /* (lane/d-tower-chests 2026-12-10) a Tower weapon in the loot names its Trait after its type and bonus, and a weapon key's tip names
     the Trait its weapon of the hero's own type always carries (traits.js fixedOn, the line the item's card shows); an armor key none */
  const won = TC.lootHtml({ key: 'gold', haul: {}, opens: [{ weapon: 'bierguard_sword', family: 'sword' }] }, gk, hero, undefined);
  if (!/>Sword \+3 · Pruning Cut III/.test(won)) out.push('PC-9 a Tower weapon in the loot reads ' + won.slice(0, 300));
  const tipTrait = [TC.ownTrait(gk, 'sword'), TC.ownTrait(gk, 'staff'), TC.ownTrait(gk, null), TC.ownTrait(Object.assign({}, gk, { gear: 'armor' }), 'sword')];
  if (tipTrait.join('|') !== 'Sword Trait: Pruning Cut III|Staff Trait: Snuffed III||') out.push('PC-9 a key\'s tip names its Trait as ' + JSON.stringify(tipTrait));
  const coat = TC.revealHtml({ key: 'gold', metal: 'gold', haul: {}, opens: [{ signature: 'lock_keepers_chain', piece: A, bundle: null }, { bundle: 'sweeps_coat_bundle' }] });
  if (!/sweeps_coat_bundle\.png/.test(coat)) out.push('PC-9 an outfit found beside a Signature no longer leads the reveal: ' + coat.slice(0, 200));
  const named = TC.signatureShown('lychgate_leggings');
  if (!named || named.name !== 'Lychgate Leggings' || named.base !== 'archmage_pants' || TC.signatureShown('hearth_masons_cloak') !== null) {
    out.push('PC-9 a Signature the server names reads ' + JSON.stringify([named, TC.signatureShown('hearth_masons_cloak')]));
  }
  const where = PW.foundWords({ ground: 'great_hearth', depth: 1, il: 100 });
  if (where !== 'Item Level 100 · The Hearth Chest') out.push('PC-9 a chest piece says it was found at ' + JSON.stringify(where));
  if (!TX.hasText('tower.signature_chance')) out.push('PC-9 the key\'s tip has no words for a Signature\'s chance');
  /* a Signature piece's card says where IT comes from, its home, not its base's drops (lane/sig-flame visual gate: the Barrow Knight's Blade
     read "Dropped by Barrow Pikeman", the mithril sword's); a chest piece names the chest; a Rare keeps its base's line (CONTROL) */
  const IT = await u('src/shell/windows/item-tip.js');
  const fromOf = (html) => (html.match(/<small>Source<\/small>([^<]*)/) || [])[1] || null;
  const blade = fromOf(IT.tipHtml('mithril_sword', { piece: { id: A, base: 'mithril_sword', rarity: 'signature', signature: 'barrow_knights_blade', traits: [], il: 60, ground: 'muster_barrows', depth: 7 } }));
  if (blade !== 'Dropped by Barrow Knight at The Muster Barrows') out.push('PC-9 a Signature\'s card says it comes from ' + JSON.stringify(blade));
  const chain = fromOf(IT.tipHtml('ember_necklace', { piece: { id: B, base: 'ember_necklace', rarity: 'signature', signature: 'lock_keepers_chain', traits: [], il: 100, ground: 'great_hearth', depth: 1 } }));
  if (chain !== 'The Hearth Chest') out.push('PC-9 a chest Signature\'s card says it comes from ' + JSON.stringify(chain));
  const rareFrom = fromOf(IT.tipHtml('mithril_sword', { piece: { id: C, base: 'mithril_sword', rarity: 'rare', signature: null, traits: [{ id: 'first_rank', rank: 2 }], il: 60, ground: 'muster_barrows', depth: 3 } }));
  if (!rareFrom || /Barrow Knight /.test(rareFrom)) out.push('PC-9 (CONTROL) a Rare\'s card no longer reads its base\'s source: ' + JSON.stringify(rareFrom));
  /* a Signature piece draws its own icon in its frame, never the chest glyph (lane/sig-flame visual gate: the Rares strip); a Rare its base's */
  const BT = await u('src/shell/widgets/bits.js');
  const sigIcon = BT.itemIconHtml({}, { id: A, base: 'mithril_sword', rarity: 'signature', signature: 'barrow_knights_blade', traits: [] });
  if (!/pixel\/items\/barrow_knights_blade\.png/.test(sigIcon) || !/is-signature/.test(sigIcon)) out.push('PC-9 a Signature piece draws ' + sigIcon.slice(0, 200));
  const rareIcon = BT.itemIconHtml({}, { id: C, base: 'mithril_sword', rarity: 'rare', signature: null, traits: [{ id: 'first_rank', rank: 2 }] });
  if (!/pixel\/items\/mithril_sword\.png/.test(rareIcon)) out.push('PC-9 (CONTROL) a Rare piece draws ' + rareIcon.slice(0, 200));

  /* PC-10 NO CARRY OVER ON A SIGNATURE (the Coordinator's fast-forward playtest, 2026-12-06: the slot line offered Carry over on a
     Signature, which 1144-carry-over.sql refuses 'signature'): its fit row has Equip and Sell and no Carry over; a Rare's keeps all three */
  const sigRow = DL.pieceFitHtml({}, { id: A, base: 'mithril_sword', rarity: 'signature', signature: 'barrow_knights_blade', traits: [] });
  const rareRow = DL.pieceFitHtml({}, { id: C, base: 'mithril_sword', rarity: 'rare', signature: null, traits: [{ id: 'first_rank', rank: 2 }] });
  if (/data-hs-act="carry-piece"/.test(sigRow) || !/data-hs-act="wear-piece"/.test(sigRow) || !/data-hs-act="sell-piece"/.test(sigRow)) {
    out.push('PC-10 a Signature\'s fit row reads ' + sigRow.slice(0, 300));
  }
  if (!/data-hs-act="carry-piece"/.test(rareRow)) out.push('PC-10 (CONTROL) a Rare\'s fit row offers no Carry over: ' + rareRow.slice(0, 300));
  if (DL.carriesOver({ id: B, rarity: 'rare', signature: 'barrow_knights_blade' })) out.push('PC-10 a piece naming a Signature offers Carry over');
  /* ...and where a free Rare was found is a plain line, never the need's red why-line (blind newcomer audit v0.3.10: "Item Level 20" read as
     a requirement); a Level short stays the red need (CONTROL) */
  const freeRare = { id: C, base: 'mithril_sword', rarity: 'rare', signature: null, traits: [], il: 20, ground: 'muster_barrows' };  // a Rare adds 10 to its base's 20
  const plainFit = DL.pieceFitLines(freeRare, null, {}), shortFit = DL.pieceFitLines(freeRare, { short: true, text: 'Requires Level 40' }, {});
  if (plainFit.need !== '' || !/Item Level 33/.test(plainFit.from) || !/class="hw-fit-from"/.test(rareRow)) out.push('PC-10 a free Rare\'s fit lines read ' + JSON.stringify(plainFit));
  if (shortFit.need !== 'Requires Level 40' || shortFit.from !== '') out.push('PC-10 (CONTROL) a Level short reads ' + JSON.stringify(shortFit));

  /* PC-10b A RARE SAYS WHO OF THE ACCOUNT IT SUITS (blind playthrough 2026-12-13: a healer's Rare sat on the archer's screen with Equip and Sell, was
     sold, and the healer could have worn it: a Trait piece is the account's). First Rank is sized on the tank, so on the archer's screen the row
     reads "Suits Orla", offers Equip on Orla (off, with the reason, while she hunts) and Sell asks with her name; on Orla's own screen it
     points nowhere else; an account with no tank says nothing (CONTROL) */
  const SU = await u('src/shell/piece-suits.js');
  const heroCs = (slot, name, role) => ({ slot, read: (k) => (k === 'name' ? name : k === 'role' ? { id: role, weapon: 'x' } : undefined) });
  const tobin = heroCs(0, 'Tobin', 'ranger'), orla = heroCs(1, 'Orla', 'tank'), wenna = heroCs(2, 'Wenna', 'healer');
  const tankRare = { id: C, base: 'bronze_platebody', rarity: 'rare', signature: null, traits: [{ id: 'first_rank', rank: 1 }] };
  const away = SU.pieceSuits([tobin, orla, wenna], tankRare, tobin), home = SU.pieceSuits([tobin, orla, wenna], tankRare, orla);
  const noTank = SU.pieceSuits([tobin, wenna], tankRare, tobin);
  if (!away || away.cs !== orla || away.mine || !home || !home.mine || noTank) out.push('PC-10b a tank\'s Rare suits ' + JSON.stringify([away && away.name, away && away.mine, home && home.mine, noTank && noTank.name]));
  /* ...IN THE ARMOR WEIGHT THE HERO WEARS (blind replay 2026-12-15: medium bracers with a healer's Trait read "Suits Ida", who wears light): Behind the
     Bar is the healer's, so cloth gloves suit Wenna and leather gloves suit nobody (the ranger wears medium but is not its seat) */
  const healOn = (base) => SU.pieceSuits([tobin, orla, wenna], { id: C, base, rarity: 'rare', signature: null, traits: [{ id: 'behind_the_bar', rank: 1 }] }, tobin);
  if ((healOn('adept_gloves') || {}).cs !== wenna || healOn('studded_gloves')) out.push('PC-10b a healer\'s Trait on cloth and on leather suits ' + JSON.stringify([(healOn('adept_gloves') || {}).name, (healOn('studded_gloves') || {}).name]));
  /* ...AND A WEAPON SUITS WHO WIELDS ITS KIND, not the seat of its Trait (Ram's Head is the mage's: a Rare longbow read "Suits" the mage) */
  const armed = (slot, name, role, weapon) => ({ slot, read: (k) => ({ name, role: { id: role, weapon: 'x' }, equipment: { weapon } }[k]) });
  const bow = armed(0, 'Corin', 'ranger', 'banded_longbow'), wand = armed(1, 'Ysolde', 'mage', 'willow_wand');
  const armsOn = ['willow_longbow', 'willow_wand', 'iron_hatchets'].map((base) => (SU.pieceSuits([bow, wand], { id: C, base, rarity: 'rare', signature: null, traits: [{ id: 'rams_head', rank: 1 }] }, wand) || {}).name || null);
  if (JSON.stringify(armsOn) !== JSON.stringify(['Corin', 'Ysolde', null])) out.push('PC-10b a Rare longbow, wand and hatchets suit ' + JSON.stringify(armsOn));
  /* ...and where nobody plays its seat, or it is a Signature, the hero whose armor weight it is and who gains by it (playtest loop 9) */
  const clad = (slot, name, role, body, level = 17) => ({ slot, read: (k) => ({ name, role: { id: role, weapon: 'x' }, equipment: body ? { body } : {}, skills: {}, level: { xp: 1, level, into: 0, need: 9 } }[k]) });
  const hew = clad(0, 'Hew', 'tank', 'iron_platebody'), mab = clad(1, 'Mab', 'healer', 'novice_body');
  const robe = { id: C, base: 'adept_body', rarity: 'signature', signature: 'lamplighters_robe', traits: [], il: 20 };
  const on = (heroes, p, who) => { const r = SU.pieceGoesOn(heroes, p, who); return r ? r.name + (r.mine ? '*' : '') : null; };
  const seen = [on([hew, mab], robe, hew), on([hew, mab], robe, mab), on([hew, clad(1, 'Mab', 'healer', 'adept_body')], { ...robe, il: undefined }, hew), on([hew, clad(1, 'Mab', 'healer', 'novice_body', 4)], robe, hew), on([tobin, orla, wenna], tankRare, tobin)];
  if (JSON.stringify(seen) !== JSON.stringify(['Mab', 'Mab*', 'Mab', null, 'Orla'])) out.push('PC-10b a robe no one plays goes on ' + JSON.stringify(seen));
  const wAway = DL.pieceSuitWords(away, '12,931 gp', false), wHunt = DL.pieceSuitWords(away, '12,931 gp', true), wHome = DL.pieceSuitWords(home, '12,931 gp', false), wNone = DL.pieceSuitWords(null, '12,931 gp', false);
  if (wAway.line !== 'Suits Orla' || wAway.press !== 'Equip on Orla' || wAway.off !== null || wAway.ask !== 'This suits Orla. Sell it for 12,931 gp?') out.push('PC-10b the archer\'s row reads ' + JSON.stringify(wAway));
  if (wHunt.off !== 'Orla is hunting') out.push('PC-10b while she hunts the press reads ' + JSON.stringify(wHunt));
  if (wHome.press !== '' || wHome.line !== 'Suits Orla') out.push('PC-10b on her own screen it reads ' + JSON.stringify(wHome));
  if (wNone.line !== '' || wNone.press !== '' || wNone.ask !== 'Sell for 12,931 gp?') out.push('PC-10b (CONTROL) a piece that suits nobody reads ' + JSON.stringify(wNone));
  if (!/data-hs-act="wear-piece-on"[^>]* hidden/.test(rareRow)) out.push('PC-10b the fit row has no Equip-on press: ' + rareRow.slice(0, 400));

  /* PC-10c IDENTICAL RARES STAND AS ONE (blind replay 2026-12-15: three copies of one Rare, three rows): alike in base, Traits, rank, item Level and
     price they are one row counted 3, acting on the newest; another rank or item Level stands apart (CONTROL) */
  const cp = (id, rank, il) => ({ id, base: 'adept_gloves', rarity: 'rare', signature: null, traits: [{ id: 'behind_the_bar', rank }], il, sell: 13950 });
  const st3 = DL.stackPieces([cp(A, 1, 20), cp(B, 1, 20), cp(C, 1, 20), cp('99999999-0000-4000-8000-000000000001', 2, 20), cp('99999999-0000-4000-8000-000000000002', 1, 22)]);
  if (st3.list.map((p) => p.id).join() !== [A, '99999999-0000-4000-8000-000000000001', '99999999-0000-4000-8000-000000000002'].join() || st3.n.get(A) !== 3 || st3.n.get('99999999-0000-4000-8000-000000000001') !== 1) {
    out.push('PC-10c three copies and two others stack as ' + JSON.stringify([st3.list.map((p) => p.id), [...st3.n]]));
  }

  /* PC-16 A SECOND SIGNATURE OF A GROUP OF SLOTS (3633-signature-groups.sql, Tyler 2026-12-30): Equip is off and names the one in the way, in town, in a
     hunt and in Item Details; one of a free group, one over its own slot and a Rare are not held; the server's refusal reads the same */
  {
    const GG = await u('src/shell/gear-gate.js'), IF = await u('src/shell/windows/inventory/item-facts.js'), IW = await u('src/shell/intent-words.js'), RF = await u('src/session/refusal.js');
    const sg = (id, base, slot, signature, worn = null) => ({ id, base, slot, rarity: signature ? 'signature' : 'rare', signature, traits: [], il: 5, sell: 10, worn: worn && { slot: 0, equip_slot: worn, active: true } });
    const list = [sg(A, 'bronze_helm', 'helmet', 'pyre_priests_hood', 'helmet'), sg(B, 'bronze_boots', 'boots', 'slake_waders'), sg(C, 'bronze_helm', 'helmet', 'gatekeepers_plate'), sg(D, 'copper_ring', 'ring', 'drowned_signet'), sg(E, 'bronze_boots', 'boots', null)];
    const cs = (o = {}) => csOf({ equipment: { helmet: 'bronze_helm' }, skills: {}, level: { xp: 1e8, level: 60, into: 0, need: 1 }, pieces: { pieces: list, sell_left: 1 }, ...o });
    const at = (c) => [[B, 'bronze_boots', 'boots'], [C, 'bronze_helm', 'helmet'], [D, 'copper_ring', 'ring1'], [E, 'bronze_boots', 'boots']].map(([id, base, slot]) => GG.wearBlock(c, base, slot, id));
    const want = "Unequip Pyre Priest's Hood first. These slots share one Signature.", town = at(cs());
    if (town.join('|') !== want + '|||') out.push('PC-16 in town the four presses read ' + JSON.stringify(town));
    const row = { hero: { cs: cs() }, slot: 'boots' }, p = PS.pieceById(cs(), B), hold = IF.huntHold(row, 'bronze_boots', p);
    if (!hold || hold.town || hold.why !== "Signature Limit (Pyre Priest's Hood)") out.push('PC-16 Item Details says ' + JSON.stringify(hold));
    const free = list.map((x) => (x.id === A ? { ...x, worn: null, escrow: 'hunt_equip' } : x));
    const way = cs({ equipment: {}, pieces: { pieces: free, sell_left: 1 }, hunt_equip: { pending: [{ equip_slot: 'helmet', item: 'bronze_helm', piece: A, lands_at_ms: NOW + 9000 }] } });
    if (GG.wearBlock(way, 'bronze_boots', 'boots', B) !== want) out.push('PC-16 beside one on its way: ' + JSON.stringify(GG.wearBlock(way, 'bronze_boots', 'boots', B)) + JSON.stringify(way.read('hunt_equip')));
    const said = IW.refusalText(RF.refusalOf({ ok: true, body: { ok: false, error: 'signature_group', equip_slot: 'boots', group: 'armor', by: { piece: A, signature: 'pyre_priests_hood', equip_slot: 'helmet' } } }));
    if (said !== want) out.push('PC-16 the server\'s refusal reads ' + JSON.stringify(said));
  }

  /* PC-11 A WORN TOWER WEAPON SAYS ITS STEP (lane/tower-trait-reads): the doll's slot (patchDoll) reads "Weapon: <name>, Rare" for a plain
     item whose row always carries a Trait (traits.js fixedOn, the server's hr_piece_fixed), as a worn Rare piece's does; a plain body
     says none (CONTROL). PC-11c its gem stands in the slot too, a worn Rare's and Very Rare's as well, and goes with the piece (2026-12-23: the new
     Inventory hides the old frame, and a worn purple looked plain) */
  {
    const fake = (at) => {
      const on = new Set();
      return { at, ico: { innerHTML: '' }, getAttribute(k) { return Object.hasOwn(this.at, k) ? this.at[k] : null; }, setAttribute(k, v) { this.at[k] = String(v); },
        hasAttribute(k) { return Object.hasOwn(this.at, k); }, removeAttribute(k) { delete this.at[k]; }, querySelector(s) { return s === '.hw-ico' ? this.ico : null; },
        classList: { contains: (n) => on.has(n), toggle: (n, v) => (v ? on.add(n) : on.delete(n)) } };
    };
    const eq = { weapon: 'bierguard_sword', body: 'steel_platebody' };
    const slots = Object.keys(eq).map((s) => fake({ 'data-slot': s }));
    DL.patchDoll({ querySelectorAll: () => slots }, { cs: csOf({ pieces: { pieces: [] }, equipment: eq }), eq, sc: {} }, { glyphs: {} });
    const [tw, body] = slots.map((b) => b.at['aria-label']);
    if (tw !== 'Weapon: ' + BT.itemName('bierguard_sword') + ', Rare') out.push('PC-11 a worn Tower weapon\'s slot reads ' + JSON.stringify(tw));
    if (body !== 'Body: ' + BT.itemName('steel_platebody')) out.push('PC-11 (CONTROL) a worn plain body\'s slot reads ' + JSON.stringify(body));
    const held = [[A, 'body', 'steel_platebody', 'very_rare'], [B, 'boots', 'steel_boots', 'rare']].map(([id, slot, base, rarity]) => row(id, { base, slot, rarity, worn: { slot: 0, equip_slot: slot } }));
    const kit = { ...eq, boots: 'steel_boots', helmet: 'steel_helm' }, gs = Object.keys(kit).map((s) => fake({ 'data-slot': s }));
    const gems = (pieces) => { DL.patchDoll({ querySelectorAll: () => gs }, { cs: csOf({ pieces: { pieces }, equipment: kit }), eq: kit, sc: {} }, { glyphs: {} });
      return gs.map((b) => ['r-rare', 'r-epic', 'r-unique'].filter((c) => b.classList.contains(c)).join('+') || '-').join(); };
    const lit = gems(held), out2 = gems([]);
    if (lit !== 'r-rare,r-epic,r-rare,-') out.push('PC-11c the gems on a Tower weapon, a Very Rare body, Rare boots and a plain helmet read ' + lit);
    if (out2 !== 'r-rare,-,-,-') out.push('PC-11c a Rare taken off leaves its gem: ' + out2);
    /* PC-11b (2026-12-18: the line said "pick one on the doll" and no slot said which) */
    const UP = await u('src/shell/upgrade-plan.js'), XP = await u('src/core/xp.js'), sk = (level) => ({ level, xp: XP.skillXpForLevel('melee', level) });
    const worn = { weapon: 'bramble_blade', body: 'steel_platebody' };
    /* (a bane lands 7% on an open ground, so a plain Steel Sword beats this one outright; the True cut trades damage for accuracy and is a choice) */
    const tie = UP.upgradePlan({ bag: [{ id: 'steel_sword_true', qty: 2 }], equipment: worn, skills: { defense: sk(50), melee: sk(44), ranged: sk(1), magic: sk(1) }, level: 30 });
    if (tie.choices.map((c) => c.slot).join() !== 'weapon') out.push('PC-11b (CONTROL) the fixture leaves no weapon choice: ' + JSON.stringify(tie.choices));
    const marked = Object.keys(worn).map((s) => fake({ 'data-slot': s }));
    const paint = (upgrade) => { DL.patchDoll({ querySelectorAll: () => marked }, { cs: csOf({ pieces: { pieces: [] }, equipment: worn }), eq: worn, sc: {}, upgrade }, { glyphs: {} });
      return marked.map((b) => [b.classList.contains('is-choice'), /Gear Choice Available/.test(b.at['aria-label']), /Gear Choice Available/.test(b.at.title)].join()).join('|'); };
    const on = paint(tie), off = paint({ choices: [] });
    if (on !== 'true,true,true|false,false,false') out.push('PC-11b a waiting weapon choice marks the doll ' + on);
    if (off !== 'false,false,false|false,false,false') out.push('PC-11b the mark stays after the choice: ' + off);
    if (!/\.hw-slot\.is-choice::after \{[^}]*background: var\(--/.test(readFileSync(join(base, 'src/styles/windows.css'), 'utf8'))) out.push('PC-11b the marked slot draws no mark');
  }

  /* PC-13 A FREE RARE ITS SEAT SUITS GOES ON (blind playthrough 2026-12-13, C2-F7: a Rare Oak Staff, the worn staff's numbers and a Trait, was
     never offered by Equip better pieces, and sat under seven Practice weapons): Worrier is sized on the melee seat, so a melee hero in a
     plain Steel Sword is offered the account's free Rare Steel Sword, its Trait the gain, put on by its own hr_piece_wear and never in the
     `equip` delta; it beats its plain twin in the bag; a tank is offered it for its item Levels; a plain sword of more steps still wins (CONTROL);
     in a hunt it is an op of the one hr_hunt_equip by the hunt's rules (Tyler 2026-12-21); in town the press sends the delta, then the wear; the slot line lists the Rares over the bag's stacks */
  {
    const RH = [{ id: 'worrier', rank: 1 }];
    const freeEnv = (role, bag) => Object.assign(heroEnv(bag, []), { role: { id: role, weapon: 'sword' },
      pieces: { pieces: [row(F, { base: 'steel_sword', slot: 'weapon', traits: RH })], sell_left: 20 } });
    const planOf = (e) => UL.upgradeOf(Object.assign(csOf(e), { slot: 0 }));
    const wantWear = JSON.stringify([{ slot: 'weapon', piece: F }]);
    const fits = planOf(freeEnv('melee_dps', {}));
    if ('weapon' in fits.ops || JSON.stringify(fits.wear) !== wantWear || !fits.picks.some((k) => k.piece === F)) out.push('PC-13 a melee hero\'s plan for its seat\'s free Rare reads ' + JSON.stringify({ ops: fits.ops, wear: fits.wear }));
    if (UP.upgradeWords(fits) !== 'Upgrade: Rare Steel Sword (adds Worrier I)') out.push('PC-13 the line reads ' + JSON.stringify(UP.upgradeWords(fits)));
    const twinBag = planOf(freeEnv('melee_dps', { steel_sword: 1 }));
    if (JSON.stringify(twinBag.wear) !== wantWear || 'weapon' in twinBag.ops) out.push('PC-13 its plain twin in the bag reads ' + JSON.stringify({ ops: twinBag.ops, wear: twinBag.wear }));
    const tank = planOf(freeEnv('tank', {}));
    /* (a Rare is more stats whoever's its Trait is, owner 2026-12-23: a tank takes it for those, its Trait unsaid) */
    if (JSON.stringify(tank.wear) !== wantWear || UP.upgradeWords(tank) !== 'Upgrade: Rare Steel Sword (+13 Item Levels)') out.push('PC-13 a tank is offered the melee seat\'s Rare as ' + JSON.stringify([tank.wear, UP.upgradeWords(tank)]));
    /* ...a better weapon of the kind it wields is offered whoever's its Trait is, as its base alone (play-test 2026-12-23: an archer kept a Banded
       Longbow over two Rare Willow Longbows with the mage's Trait); another kind of weapon is not (CONTROL) */
    const inHand = (weapon) => { const e = freeEnv('tank', {}); return planOf(Object.assign(e, { equipment: Object.assign({}, e.equipment, { weapon }) })); };
    const step = inHand('iron_sword'), axes = inHand('iron_hatchets');
    if (JSON.stringify(step.wear) !== wantWear || /Worrier/.test(UP.upgradeWords(step)) || !/^Upgrade: Rare Steel Sword/.test(UP.upgradeWords(step))) out.push('PC-13 a tank in an Iron Sword is offered ' + JSON.stringify([step.wear, UP.upgradeWords(step)]));
    if ((axes.wear || []).length) out.push('PC-13 (CONTROL) a hero with hatchets is offered the Rare sword');
    /* ...and armor of the hero's own weight the same way (third party audit 65: "Recommended" on the report, left off by Equip Upgrades); never another weight
       (CONTROL); in a press for the party it waits for the hero its Trait is sized on */
    const HU = await u('src/shell/hunt-upgrades.js'), hatOn = (role, slot = 0) => Object.assign(csOf({ ...heroEnv({}, []), equipment: { weapon: { healer: 'apprentice_staff', mage: 'apprentice_wand' }[role] || 'practice_sword' }, inventory: {}, skills: Object.fromEntries(['defense', 'melee', 'ranged', 'magic'].map((k) => [k, { level: 30, xp: 0 }])), level: { xp: 0, level: 30, into: 0, need: 1 },
      role: { id: role }, hunt: { session_id: 's9', hunt_id: 'muster_barrows', ended: false, session: {}, hero: {}, pose: { units: [] } }, state: { active_kind: 'combat' },
      pieces: { pieces: [row(F, { base: 'apprentice_helmet', slot: 'helmet', traits: [{ id: 'scatter_the_pack', rank: 1 }] })], sell_left: 20 } }), { slot });
    const wears = (cs) => UL.upgradeOf(cs).picks.filter((k) => k.piece).map((k) => k.slot + ':' + k.piece).join(), hats = ['healer', 'mage', 'tank'].map((r) => wears(hatOn(r)));
    if (JSON.stringify(hats) !== JSON.stringify(['helmet:' + F, 'helmet:' + F, ''])) out.push('PC-13 a Rare hat with the mage\'s Trait is offered to a healer, a mage and a tank as ' + JSON.stringify(hats));
    /* ...and a jewel or a cape every hero may wear, for its item Levels (played 2026-12-28: four in Hunter Necklaces of Item Level 1 left a Rare of 53 with the mage's
       Trait in the Rares); worn by nobody whose own is better (CONTROL) */
    const neck = (role, necklace) => { const e = heroEnv({}, []); return wears(Object.assign(csOf(Object.assign(e, { equipment: { ...e.equipment, necklace }, level: { xp: 0, level: 48, into: 0, need: 1 }, role: { id: role },
      pieces: { pieces: [row(F, { base: 'spidersilk_choker', slot: 'necklace', traits: [{ id: 'pike_wall', rank: 1 }] })], sell_left: 20 } })), { slot: 0 })); };
    const necks = [neck('tank', 'hunter_necklace'), neck('healer', 'hunter_necklace'), neck('tank', 'warlords_torc')];
    if (JSON.stringify(necks) !== JSON.stringify(['necklace:' + F, 'necklace:' + F, ''])) out.push('PC-13 a Rare necklace with the mage\'s Trait is offered to a tank, a healer and one in a Warlord\'s Torc as ' + JSON.stringify(necks));
    const gets = (a, b) => HU.huntUpgradesOf([hatOn(a, 0), hatOn(b, 1)]).filter((x) => x.now.concat(x.held).some((k) => k.piece === F)).map((x) => x.cs.slot).join();
    if (gets('healer', 'mage') !== '1' || gets('healer', 'tank') !== '0') out.push('PC-13 the party\'s press gives the mage\'s Rare hat to ' + JSON.stringify([gets('healer', 'mage'), gets('healer', 'tank')]));
    /* PC-16 A BETTER RARE GOES ON THOUGH ONE NUMBER FALLS (Tyler 2026-12-27; 44 loose Rares of live heroes were refused for one): its item Levels and its Trait are
       more steps than the worn sword's, and the line says what falls beside what it adds; one of fewer steps stays off (CONTROL). A Trait the other finger already
       wears at that rank counts for nothing, so the same Rare ring twice is one ring and never two */
    const over1 = (weapon, rank) => { const e = freeEnv('melee_dps', {}); e.equipment = Object.assign({}, e.equipment, { weapon }); e.pieces.pieces[0].traits = [{ id: 'worrier', rank }]; return planOf(e); };
    const fell = over1('mithril_sword', 3), less = over1('mithril_sword', 1);
    if (JSON.stringify(fell.wear) !== wantWear || !/adds Worrier III|Item Levels/.test(UP.upgradeWords(fell, 9, 9)) || !/\u2212\d+ /.test(UP.upgradeWords(fell))) out.push('PC-16 a Rare of more steps over a sword of bigger numbers reads ' + JSON.stringify([fell.wear, UP.upgradeWords(fell, 9, 9)]));
    if (less.wear.length) out.push('PC-16 (CONTROL) a Rare of fewer steps goes on: ' + UP.upgradeWords(less));
    const PICK = await u('src/core/upgrade-pick.js');
    const rings = (worn) => PICK.pickUpgrades({ bag: [], equipment: { weapon: 'steel_sword', ring1: 'dawnforged_signet', ring2: 'spellstone_ring' }, skills: {}, level: 140,
      pieces: { ring1: { base: 'dawnforged_signet', rarity: 'rare', traits: [{ id: worn, rank: 1 }] } }, free: [{ id: F, base: 'seam_jasper_band', rarity: 'rare', traits: [{ id: 'first_bloom', rank: 1 }] }] }).picks.map((k) => k.slot).join();
    if (rings('banded_oath') !== 'ring2' || rings('first_bloom') !== '') out.push('PC-16 a Rare ring beside another Trait, then beside its own, goes on ' + JSON.stringify([rings('banded_oath'), rings('first_bloom')]));
    const more = planOf(freeEnv('melee_dps', { rune_sword: 1 }));
    if (more.ops.weapon !== 'rune_sword' || (more.wear || []).length) out.push('PC-13 (CONTROL) a plain sword of more steps reads ' + JSON.stringify({ ops: more.ops, wear: more.wear }));
    const GG = await u('src/shell/gear-gate.js');
    const inHunt = GG.huntPlan(Object.assign(csOf(Object.assign(freeEnv('melee_dps', {}), { hunt: { session_id: 's9', hunt_id: 'muster_barrows', ended: false, session: {}, hero: {}, pose: { units: [] } }, state: { active_kind: 'combat' } })), { slot: 0 }), fits);
    if ((inHunt.wear || []).length || JSON.stringify(inHunt.ops) !== JSON.stringify({ weapon: { piece: F, base: 'steel_sword' } }) || !inHunt.picks.some((k) => k.piece === F)) {
      out.push('PC-13 a hunt\'s plan leaves the Rare for town: ' + JSON.stringify({ ops: inHunt.ops, wear: inHunt.wear })); }
    const sent = [], HE = await u('src/session/hunt-equip-intents.js');
    const hr = await HE.huntEquip({ server: { rpc: async (n, a) => { sent.push(n + ':' + JSON.stringify(a.p_ops)); return { ok: true, body: { ok: true } }; } } }, { slot: 0, status: 'ready', load: async () => true, resync: async () => true }, inHunt.ops);
    if (!hr.ok || sent.join() !== 'hr_hunt_equip:' + JSON.stringify({ weapon: { piece: F } })) out.push('PC-13 a hunt\'s press sent ' + JSON.stringify([hr, sent]));
    /* the hunt's rules read the Rare's base: over its own plain base it is a change, another weapon type and a slot on its way are refused */
    const at = (base, slot, id, pend) => (GG.huntSwapRefusal(base, GG.huntOps(slot, id, base, F), pend || []) || { error: null }).error;
    const rules = [at({ weapon: 'steel_sword' }, 'weapon', 'steel_sword'), at({ weapon: 'steel_sword' }, 'weapon', 'shortbow'), at({}, 'helmet', 'iron_helm', ['helmet']), at({ body: 'steel_platebody' }, 'body', 'adept_body')];
    if (JSON.stringify(rules) !== JSON.stringify([null, 'hunt_weapon_type', 'equip_pending', 'hunt_vitals'])) out.push('PC-13 the hunt\'s rules read a Rare as ' + JSON.stringify(rules));
    /* ...and the plain one over the worn Rare goes on too (1716-plain-over-rare.sql); over a plain one it is no change (CONTROL) */
    const hunting = (worn) => Object.assign(csOf(Object.assign(freeEnv('melee_dps', { steel_sword: 1 }), { hunt: { session_id: 's9', hunt_id: 'muster_barrows', ended: false, session: {}, hero: {}, pose: { units: [] } }, state: { active_kind: 'combat' },
      pieces: { pieces: [row(F, { base: 'steel_sword', slot: 'weapon', traits: RH, worn: worn ? { slot: 0, equip_slot: 'weapon' } : null })], sell_left: 20 } })), { slot: 0 });
    const over = [GG.huntWearWhy(hunting(true), 'weapon', 'steel_sword'), GG.huntWearWhy(hunting(false), 'weapon', 'steel_sword')];
    if (JSON.stringify(over) !== JSON.stringify(['', GG.huntSwapWords({ error: 'no_change' })]) || !over[1]) out.push('PC-13 a plain sword over the worn Rare, then over a plain one, reads ' + JSON.stringify(over));
    const calls = [];
    const pcs = { slot: 0, status: 'ready', edgeIntent: async (v, body) => { calls.push(v + ':' + JSON.stringify(body)); return { ok: true }; }, load: async () => true, resync: async () => true };
    const pr = typeof UL.wearPlan !== 'function' ? { ok: false } : await UL.wearPlan({ server: { rpc: async (n, a) => { calls.push(n + ':' + a.p_piece + ':' + a.p_equip_slot); return { ok: true, body: { ok: true } }; } } }, pcs, { helmet: 'rune_helm' }, fits.wear);
    if (!pr.ok || calls.join() !== 'equip:{"equip":{"helmet":"rune_helm"}},hr_piece_wear:' + F + ':weapon') out.push('PC-13 the press sent ' + JSON.stringify(calls));
    const line = DL.slotLineHtml();
    if (!(line.indexOf('hw-piece-fits') >= 0 && line.indexOf('hw-piece-fits') < line.indexOf('hw-bag-fits'))) out.push('PC-13 the slot line lists the bag\'s stacks over the Rares');
  }

  /* PC-14 A FIT ROW SAYS ITS CHANGE AGAINST THE WORN PIECE (blind playthrough 2026-12-13): a Rare's row says the stats it moves, as a plain row
     does, then its Traits (C1-F19: it named only the Trait), "Same stats" at its worn base's numbers; a copy of the worn piece reads "Same as
     worn" (C1-F18) and the bag's press for it is Sell, never an Equip that changes nothing; a second ring beside the first is still Equip
     (CONTROL) */
  {
    const BM = await u('src/shell/bag-model.js'), ST = await u('src/shell/windows/inventory/state.js');
    const fd = typeof DL.fitDeltaHtml === 'function' ? DL.fitDeltaHtml : () => '';
    const up = fd(BM.compare('mithril_sword', 'steel_sword', null), false, 'Ram\'s Head I');
    if (!/class="is-gain"/.test(up) || !/ · Ram&#39;s Head I$/.test(up)) out.push('PC-14 a Rare a tier up reads ' + JSON.stringify(up));
    const twinRow = fd(BM.compare('steel_sword', 'steel_sword', null), true, 'Ram\'s Head I');
    if (twinRow !== 'Same stats · Ram&#39;s Head I') out.push('PC-14 a Rare of the worn base reads ' + JSON.stringify(twinRow));
    if (fd([], true, '') !== 'Same as worn' || fd([], false, '') !== 'No change') out.push('PC-14 a copy of the worn piece reads ' + JSON.stringify(fd([], true, '')));
    /* what a rarity or a Tower weapon adds stands in no stat (gear check 2026-12-23 G19): the list and the tip said "No change" for a plain sword over
       the Very Rare one, and for the Tower's sword only its Melee Skill; between two of one rarity the stats say it all (CONTROL) */
    const lv = (id, worn, p) => BM.compare(id, worn, null, p).filter((d) => d.key === 'level').map((d) => d.text + ' ' + d.label).join(), VR = { id: A, base: 'mithril_sword', rarity: 'very_rare', il: 60, traits: [] };
    const steps = [lv('tollkeepers_sword', 'mithril_sword'), lv('mithril_sword', 'mithril_sword', { worn: VR }), lv('mithril_sword', 'steel_sword', { piece: VR }), lv('steel_sword', 'mithril_sword', { piece: { ...VR, base: 'steel_sword', il: 40 }, worn: VR }), lv('mithril_sword', 'steel_sword')];
    if (steps.join('|') !== '+23 Item Level|\u221223 Item Level|+43 Item Level||') out.push('PC-14 a swap\'s item Levels read ' + steps.join('|'));
    const best = BM.sortFits('weapon', ['mithril_sword_fine', 'tollkeepers_sword'].map((id) => ({ id, delta: BM.compare(id, 'mithril_sword', null) })), 'mithril_sword')[0].id;
    if (best !== 'tollkeepers_sword') out.push('PC-14 the weapon list puts ' + best + ' over the Tower\'s sword');
    const TIP = await u('src/shell/windows/item-tip.js'), tipOf = (o) => TIP.tipHtml('mithril_sword', { worn: 'mithril_sword', ...o });
    if (!/Very Rare Mithril Sword[^]*23 Item Level/.test(tipOf({ wornPiece: VR })) || /hw-tip-vs/.test(tipOf({ piece: VR })) || /hw-tip-vs/.test(tipOf({}))) out.push('PC-14 the plain twin\'s tip does not name the Rare worn and its item Levels, or the worn piece\'s compares it with itself');
    /* ...and its slot line row's Equip is off with those words; a plain other piece's is on, an unmet need still says itself (CONTROLS) */
    const off = typeof DL.fitOffWhy === 'function' ? DL.fitOffWhy : () => '';
    if (off({ copy: true, need: '', lockWhy: '', rule: '' }) !== 'Same as worn') out.push('PC-14 a copy of the worn piece\'s Equip is on: ' + JSON.stringify(off({ copy: true })));
    if (off({ copy: false, need: '', lockWhy: '', rule: '' }) !== '' || off({ copy: false, need: 'Needs Level 30', lockWhy: '', rule: '' }) !== 'Needs Level 30') out.push('PC-14 (CONTROL) another piece\'s Equip reads ' + JSON.stringify(off({ copy: false, need: 'Needs Level 30' })));
    const stOf = (eq) => { const c = csOf({}); return { cs: c, sc: ST.scratchOf(c), qty: new Map([['steel_sword', 1], ['banded_signet', 1]]), eq, bar: null, shop: { bids: new Map([['steel_sword', 40], ['banded_signet', 9]]) }, rules: null }; };
    const copy = ST.primaryOf(stOf({ weapon: 'steel_sword' }), 'steel_sword'), ring = ST.primaryOf(stOf({ ring1: 'banded_signet' }), 'banded_signet');
    if (String(copy) !== 'sell,Sell' || typeof ST.sameAsWorn !== 'function' || !ST.sameAsWorn(stOf({ weapon: 'steel_sword' }), 'steel_sword')) out.push('PC-14 a copy of the worn sword offers ' + JSON.stringify(copy));
    if (String(ring && ring[0]) !== 'equip') out.push('PC-14 (CONTROL) a second ring beside the first offers ' + JSON.stringify(ring));
  }

  /* PC-15 */
  {
    const SR = await u('src/shell/windows/storage-rares.js'), PA = await u('src/shell/windows/inventory/piece-acts.js'), IW = await u('src/shell/intent-words.js'), DL = await u('src/shell/windows/inventory/doll.js');
    const heroIn = (hunt) => Object.assign(csOf({ pieces: { ...SECTION, pieces: [row(B), row(D, { stored: true }), row(E, { base: 'bronze_helm', slot: 'helmet' })] }, equipment: {}, hunt }), { load: async () => {} });
    const town = heroIn(null), away = heroIn({ session_id: 's1', hunt_id: 'mill_cellar', ended: false });
    const at = (cs) => [PS.freePiecesOf(cs), PS.storedPiecesOf(cs)].map((l) => l.map((p) => p.id).join()).join(' / ');
    if (at(town) !== B + ',' + E + ' / ' + D) out.push('PC-15 free / stored read ' + at(town));
    const asks = [], account = { server: { rpc: async (f, a) => { asks.push(f + ' ' + a.p_pieces + ' ' + a.p_stored); return { ok: true, body: { ok: true } }; } } };
    const settle = () => new Promise((ok) => setTimeout(ok, 5));
    const move = async (id, side) => { SR.moveRare({ account, character: town }, { pending: false, msg: '' }, () => {}, id, side); await settle(); return asks.splice(0).join('; '); };
    const got = [await move(B, 'bag'), await move(D, 'bank'), await move(D, 'bag')];
    if (got.join(' | ') !== ['hr_piece_store ' + B + ' true', 'hr_piece_store ' + D + ' false', ''].join(' | ')) out.push('PC-15 the window sends ' + got.join(' | '));
    const press = async (cs) => {
      const said = [];
      PA.actPiece({ account, cs, sc: { slot: 'body', pending: false } }, 'store-piece', { getAttribute: () => B }, () => {}, (fn) => fn(), (m) => said.push(m));
      await settle();
      return asks.splice(0).concat(said).join('; ');
    };
    const line = [await press(town), await press(away)];
    if (line[0] !== 'hr_piece_store ' + B + ' true') out.push('PC-15 Deposit in town: ' + line[0]);
    if (line[1] !== 'Storage can only be used in town.') out.push('PC-15 Deposit during a hunt: ' + line[1]);
    if (!/data-hs-act="store-piece"[^>]*>Deposit</.test(DL.pieceFitHtml({}, PS.freePiecesOf(town)[0]))) out.push('PC-15 a free Rare\'s row has no Deposit');
    const seen = (o) => SR.raresShown(town, 'bag', { cat: 'all', query: '', ...o }).map((p) => p.id).join();
    if ([seen({}), seen({ cat: 'food' }), seen({ query: 'helm' })].join(' | ') !== [B + ',' + E, '', E].join(' | ')) out.push('PC-15 the kind and the search show ' + [seen({}), seen({ cat: 'food' }), seen({ query: 'helm' })].join(' | '));
    const no = await PI.storePieces({ server: { rpc: async () => ({ ok: true, body: { ok: false, error: 'hunt_open' } }) } }, town, [{ id: B }], true);
    if (IW.refusalWords(no.error, no.verb) !== 'Storage can only be used in town.') out.push('PC-15 the refusal reads ' + IW.refusalWords(no.error, no.verb));
  }
  return out;
}

const MUTANTS = [
  ['a second Signature of a group is offered', 'src/shell/gear-gate.js', "return by ? t('item.sig_full', { item: pieceName(by) }) : '';", "return '';"],
  ['a Signature over its own slot is held', 'src/shell/gear-gate.js', 's !== k && on[s]', 'on[s]'],
  ['the one on its way is forgotten', 'src/shell/gear-gate.js', 'for (const w of huntEquipOf(cs)) on[w.slot]', 'for (const w of []) on[w.slot]'],
  ['every slot is one group', 'src/shell/gear-gate.js', 'signatureGroup(on[s].signature) === group)', 'on[s].signature)'],
  ['Item Details offers it', 'src/shell/windows/inventory/item-facts.js', "  if (by) return { why: t('details.why_signature'", "  if (false) return { why: t('details.why_signature'"],
  ['the refusal names nothing', 'src/session/refusal.js', "b.error === 'signature_group' && b.by", 'false && b.by'],
  ['a Trait search misses worn pieces', 'src/shell/windows/inventory/elsewhere.js', '(!worn || p.worn) &&', '!p.worn &&'],
  ['a worn Rare\'s slot carries no gem (PC-11c)', 'src/shell/windows/inventory/doll.js', "    for (const [is, gem] of GEMS) cls(b, gem, std === is);\n", ''],
  ['a worn Very Rare\'s gem is a Rare\'s (PC-11c)', 'src/shell/windows/inventory/doll.js', "['very_rare', 'r-epic']", "['very_rare', 'r-rare']"],
  ['a slot with a gear choice waiting is not marked (PC-11b)', 'src/shell/windows/inventory/doll.js', "    cls(b, 'is-choice', choose.has(s));\n", ''],
  ['a piece reads worn with its base gone', 'src/session/piece-sections.js', ' && eq[k] === p.base) || null;', ') || null;'],
  ['the free pieces keep the worn', 'src/session/piece-sections.js', "return sec ? sec.pieces.filter((p) => !p.worn && !p.escrow && !p.stored) : [];", "return sec ? sec.pieces.filter((p) => !p.escrow && !p.stored) : [];"],
  ['a return card lists another hero\'s finds', 'src/session/piece-sections.js', 'p.session === sid && p.foundBy === cs.slot', 'p.session === sid'],
  ['the answer\'s found is never read', 'src/session/piece-sections.js', 'const sec = ids && ids.size ? piecesOf(cs) : null;', 'const sec = null;'],
  ['every old find is news', 'src/shell/piece-words.js', 'nowMs - p.atMs <= PIECE_NEWS_MS', 'true'],
  ['a drop is said every time', 'src/shell/piece-words.js', ".filter((p) => !told('piece:' + p.id))", '.filter(() => true)'],
  ['the sale sends its own price', 'src/session/piece-intents.js', 'p_gold: piece.sell,', 'p_gold: piece.sell + 1,'],
  ['an ok answer is read again', 'src/session/piece-intents.js', 'await cs.load(b);', 'await cs.load();'],
  ['the return card drops the pieces', 'src/shell/windows/away.js', 'pieces: told && cs && a.session ? piecesFoundIn(cs, a.stamp ? a.stamp.s : a.session, a.at) : [],', 'pieces: [],'],
  ['the whole hunt\'s pieces are the absence\'s', 'src/session/piece-sections.js', ' && (since === undefined || p.atMs > since)', ''],
  ['the share card stands the base', 'src/shell/share-card.js', "standing: standingOf(a.piece && typeof a.piece === 'object' ? a.piece : a.item)", 'standing: standingOf(a.item)'],
  ['Equip upgrades weighs a worn piece as its base', 'src/core/upgrade-pick.js', 'if (its === null || ((traited || (!idle && carries(id, o.role))) && !enough(its))) continue;', 'if (its === null) continue;'],
  ['a Trait is worth no steps', 'src/core/upgrade-pick.js', 'steps += (row.trade === true ? GEAR_STEPS.tradeSteps : GEAR_STEPS.traitSteps)[x.rank - 1];', 'steps += 0;'],
  ['a tie strips the Rare', 'src/core/upgrade-pick.js', 'n > wornAt || (dull && n === wornAt)', 'n >= wornAt'],
  /* (lane/tower-weapon-keep) an item that always carries a Trait, worn or in the bag (PC-12) */
  ['a worn Tower weapon is weighed as plain', 'src/core/upgrade-pick.js', 'const traited = !idle && (!!piece || carries(cur, on))', 'const traited = !idle && !!piece'],
  ['a worn Tower weapon is priced without its Trait', 'src/core/upgrade-pick.js', ': itemStepsPm(slot, cur, on);', ': plainStepsPm(slot, cur);'],
  ['a Tower weapon in the bag is priced without its Trait', 'src/core/upgrade-pick.js', 'const its = itemStepsPm(slot, id, o.role);', 'const its = plainStepsPm(slot, id);'],
  ['a Trait at the worn numbers is no gain', 'src/core/upgrade-pick.js', ' || (carries(id, o.role) && same(after, now))', ''],
  ['two bag pieces at the same numbers go by id', 'src/core/upgrade-pick.js', ' || (x.at > c.at && (same(x.after, c.after) || (!!x.piece && keepsRest(x.after, c.after))))', ''],
  ['better numbers drop a Trait of more steps', 'src/core/upgrade-pick.js', '(dominates(x.after, c.after) && x.at >= c.at)', 'dominates(x.after, c.after)'],
  ['a piece forgets its base\'s Trait', 'src/core/upgrade-pick.js', ', ...fixedTraitsOf(piece.base)]', ']'],
  ['the line says nothing of a Tower weapon\'s Trait', 'src/shell/upgrade-plan.js', '.concat(pc ? pieceGains(pc) : traitGains(k.id, k.replaces),', '.concat(pc ? pieceGains(pc) : [],'],
  ['a Signature is priced as its base', 'src/core/upgrade-pick.js', "if (!piece || piece.rarity === 'signature' || piece.signature || !ITEMS[piece.base]) return null;", 'if (!piece || !ITEMS[piece.base]) return null;'],
  ['a piece reads as worn by every hero', 'src/core/upgrade-pick.js', 'if (!w || w.slot !== slot ||', 'if (!w ||'],
  ['a Start reads a worn Rare\'s Traits by the role, as a press does', 'src/core/upgrade-pick.js', 'const on = o.start ? null : o.role;', 'const on = o.role;'],
  ['a Start gives a Rare with idle Traits away on a tie', 'src/core/upgrade-pick.js', '(o.start || piece.traits.some(', '(piece.traits.some('],
  ['the Start\'s own bag pass is a press', 'src/core/upgrade-pick.js', 'pickUpgrades({ ...input, start: true })', 'pickUpgrades(input)'],
  ['the Start\'s pass over the other heroes is a press', 'src/core/upgrade-pick.js', '{ start: true, bag: [...pool]', '{ bag: [...pool]'],
  ['a pick only a press makes is not marked', 'src/core/upgrade-pick.js', '...(byHand ? { byHand } : {}),', ''],
  ['the Start reads no pieces', 'supabase/functions/hr-accrue/company-wear.js', 'wearInputOf((k) => h.env[k], h.slot)', 'wearInputOf((k) => h.env[k])'],
  ['the window reads no pieces', 'src/shell/widgets/upgrade-line.js', 'pieces: wornPiecesOf(cs),', 'pieces: null,'],
  ['another hero reads its own old list', 'src/session/piece-sections.js', "accountSection(cs, 'pieces')", "cs.read('pieces')"],
  ['the account copy carries no pieces', 'src/session/item-sections.js', "pieces: isObj(read(cs, 'pieces')) ? read(cs, 'pieces') : null, store:", 'pieces: null, store:'],
  ['a setup never says its piece was sold', 'src/session/item-sections.js', "const gone = Array.isArray(r.gone) ? r.gone.filter((s) => typeof s === 'string' && s in pieces) : [];", 'const gone = [];'],
  ['a piece\'s card prices its base\'s stack', 'src/shell/windows/item-tip.js', 'const bid = piece ? piece.sell : opt.bid;', 'const bid = opt.bid;'],
  ['a Signature piece draws the chest glyph', 'src/shell/widgets/bits.js', 'const src = ITEMS[id] || Object.hasOwn(SIGNATURES, id) ||', 'const src = ITEMS[id] ||'],
  ['a Signature\'s row offers Carry over', 'src/shell/windows/inventory/doll.js', "  return (carriesOver(p) ? '<button type=\"button\" class=\"hh-tool\" data-hs-act=\"carry-piece\"", "  return (true ? '<button type=\"button\" class=\"hh-tool\" data-hs-act=\"carry-piece\""],
  ['a piece naming a Signature carries over', 'src/shell/windows/inventory/doll.js', "p.rarity !== 'signature' && !(typeof p.signature === 'string' && p.signature);", "p.rarity !== 'signature';"],
  ['a Signature\'s card says its base\'s source', 'src/shell/windows/item-tip.js', 'const src = sigFrom ? [sigFrom] : sourcesOf(id, opt.offers);', 'const src = sourcesOf(id, opt.offers);'],
  ['the doll\'s card is handed no piece', 'src/shell/windows/inventory/doll.js', 'ground: heroGroundOf(st.cs), piece,', 'ground: heroGroundOf(st.cs), piece: null,'],
  ['a setup\'s pieces are any text', 'src/session/item-sections.js', "typeof id === 'string' && UUID.test(id)) pieces[slot] = id;", "typeof id === 'string') pieces[slot] = id;"],
  ['a key row drops its Signatures', 'src/session/tower-sections.js', 'outfits: Object.freeze(outfits), signatures: Object.freeze(signatures),', 'outfits: Object.freeze(outfits), signatures: Object.freeze([]),'],
  ['a key row takes any chance', 'src/session/tower-sections.js', '&& pos(s.ppm) !== null && s.ppm <= 1000000)', '&& pos(s.ppm) !== null)'],
  ['the open forgets its Signature', 'src/session/tower-intents.js', '    signature: id(o.signature), piece:', '    signature: null, piece:'],
  ['a piece with no Signature reads as one', 'src/session/tower-intents.js', "piece: id(o.signature) && typeof o.piece === 'string'", "piece: typeof o.piece === 'string'"],
  ['the loot never lists a Signature', 'src/shell/windows/tower-chest.js', '  const sigs = r.opens.map((o) => signatureShown(o.signature)).filter(Boolean);', '  const sigs = [];'],
  ['a Signature in the loot wears its base\'s plain frame', 'src/shell/windows/tower-chest.js', "true, { base: x.base, rarity: 'signature', signature: x.id, traits: [] })", 'true)'],
  ['the reveal never rises a Signature', 'src/shell/windows/tower-chest.js', '  const up = bundle || (sig && sig.base) ||', '  const up = bundle ||'],
  ['a found Tower weapon hides its Trait', 'src/shell/windows/tower-chest.js', '        traitWords(o.weapon)].filter(Boolean)', '        \'\'].filter(Boolean)'],
  ['an armor key names a weapon Trait', 'src/shell/windows/tower-chest.js', "  const row = k && k.gear !== 'armor' && typeof family === 'string' ?", "  const row = k && typeof family === 'string' ?"],
  ['a chest piece says a ground and a depth', 'src/shell/piece-words.js', "return !p || !p.ground ? '' : chestOf(p.ground) ? placeName(p.ground)", "return !p || !p.ground ? ''"],
  /* (lane/tower-trait-reads) a worn Tower weapon's slot says no step */
  ['a worn named piece\'s slot says no step', 'src/shell/windows/inventory/doll.js', "const step = piece ? standingWord(piece) : id ? standingWord(id) : '';", "const step = piece ? standingWord(piece) : '';"],
  ['a Rare robe with another seat\'s Trait is left off', 'src/shell/widgets/upgrade-line.js', ' || wearsWeight(cs, p.base) ||', ' ||'],
  ['a Rare jewel with an absent seat\'s Trait is left off', 'src/shell/widgets/upgrade-line.js', ' || anyoneWears(p.base) ?', ' ?'],
  ['the first hero takes the Rare the mage\'s Trait is on', 'src/shell/widgets/upgrade-line.js', '!(p.suits && party.some(', '!(p.suits && [].some('],
  /* (lane/nc-loot, blind playthrough 2026-12-13) a free Rare its seat suits (PC-13), a fit row's change (PC-14) */
  ['a free Rare waits for every number', 'src/core/upgrade-pick.js', ': keepsRest(after, held) &&', ': (dominates(after, held) || same(after, held)) &&'],
  ['one Trait counts on both fingers', 'src/core/upgrade-pick.js', 'const weigh = (p) => pieceStepsPm(slot, counted(p, slot, worn, o), o.role);', 'const weigh = (p) => pieceStepsPm(slot, p, o.role);'],
  ['a Rare\'s line hides what falls', 'src/shell/upgrade-plan.js', 'k.moved || k.piece ?', 'k.moved ?'],
  ['a free Rare is never weighed', 'src/core/upgrade-pick.js', 'free: freeInput(o && o.free), used: new Set(),', 'free: [], used: new Set(),'],
  ['a free Rare rides the equip delta', 'src/core/upgrade-pick.js', 'ctx.pieces[slot] = b.piece; continue; }', 'ctx.pieces[slot] = b.piece; }'],
  ['the window offers another seat\'s Rare', 'src/shell/widgets/upgrade-line.js', 'wields(cs, p.base) || wearsWeight(cs, p.base) || anyoneWears(p.base) ? [{ ...p, traits: [], suits: pieceSeats(p) }] : []', '[p]'],
  ['another seat\'s Trait counts as a gain on its weapon', 'src/shell/widgets/upgrade-line.js', '[{ ...p, traits: [], suits: pieceSeats(p) }]', '[p]'],
  ['a better weapon with another seat\'s Trait is not offered', 'src/shell/widgets/upgrade-line.js', 'wields(cs, p.base) || wearsWeight(cs, p.base) || anyoneWears(p.base) ? [{ ...p, traits: [], suits: pieceSeats(p) }] : []', '[]'],
  ['a weapon suits the seat of its Trait', 'src/shell/piece-suits.js', 'holds === null ? seats.includes(role)', 'true ? seats.includes(role)'],
  ['a hunt\'s plan leaves the Rare for town', 'src/shell/gear-gate.js', 'Object.entries(plan.ops || {}).concat(rares)', 'Object.entries(plan.ops || {})'],
  ['a Rare over its own plain base is no change', 'src/shell/gear-gate.js', 'b[k] !== id || id !== o[k]', 'b[k] !== id'],
  ['a plain item over a Rare of its base is no change', 'src/shell/gear-gate.js', 'huntPendingSlots(cs), huntPieceSlots(cs))', 'huntPendingSlots(cs))'],
  ['the press never wears the Rare', 'src/shell/widgets/upgrade-line.js', 'const b = await withBagRoom(account, cs, () => wearPiece(account, cs, { id: w.piece }, w.slot));', 'const b = { ok: true };'],
  ['a rarity\'s item Levels are not said', 'src/shell/bag-model.js', 'const out = /** @type {any[]} */ (levelSwap(id, worn, p));', 'const out = /** @type {any[]} */ ([]);'],
  ['the weapon list ranks by stats alone', 'src/shell/bag-model.js', "n + (d.key === 'level' ? d.delta : 0), 0) }]", 'n, 0) }]'],
  ['the tip reads the plain twin of a worn Rare as the worn one', 'src/shell/windows/item-tip.js', '(!opt.wornPiece || (!!opt.piece && opt.piece.id === opt.wornPiece.id))', 'true'],
  ['a Rare row names no stat', 'src/shell/windows/inventory/doll.js', "if (traits) return (moves || esc(t(same ? 'bag.same_stats' : 'bag.no_change'))) + ' · ' + esc(traits);", 'if (traits) return esc(traits);'],
  ['a copy of the worn piece offers Equip', 'src/shell/windows/inventory/state.js', "if (k === 'gear' && !sameAsWorn(st, id)) {", "if (k === 'gear') {"],
  ['a copy of the worn piece\'s slot line Equip is on', 'src/shell/windows/inventory/doll.js', "return o.copy ? t('bag.same_as_worn') : o.need", 'return o.need'],
  /* a Rare in Storage (PC-15) */
  ['a stored Rare can be sold', 'src/session/piece-sections.js', '!p.escrow && !p.stored', '!p.escrow'],
  ['Withdraw deposits', 'src/session/piece-intents.js', 'p_stored: stored === true', 'p_stored: true'],
  ['a press takes from the wrong side', 'src/shell/windows/storage-rares.js', "side === 'bank' ? storedPiecesOf(cs) : freePiecesOf(cs)", 'storedPiecesOf(cs).concat(freePiecesOf(cs))'],
  ['the search is not heard', 'src/shell/windows/storage-rares.js', ' && (!q ||', ' && (true ||'],
  ['Deposit is sent during a hunt', 'src/shell/windows/inventory/piece-acts.js', "  if (why) { say(why, 'slot'); return; }\n  sc.sellPiece = null; sc.givePiece = null; sc.breakPiece = null;\n  const chest", "  sc.sellPiece = null; sc.givePiece = null; sc.breakPiece = null;\n  const chest"],
];

/* every mutant loads the windows again and a process never lets a module go, so the whole list needs more than Node's 2 GB (it ran out on GitHub, 2026-12-26) */
const roomy = getHeapStatistics().heap_size_limit > 3e9;
if (process.argv.includes('--mutate') && !roomy) process.exit(spawnSync(process.execPath, ['--max-old-space-size=6144', ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 2);
process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/piece-client.mjs', pure, mutants: MUTANTS,
  /* the Start's wear lines are the edge's own file (PC-5 closed), its imports of src the planted copy's */
  copy: ['supabase/functions/hr-accrue'],
  green: 'Trait pieces in the browser: the readers, the drop said once, the return card line, ids and the server\'s price only, one price on the card and the Sell' });
