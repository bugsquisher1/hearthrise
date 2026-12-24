#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/market-pieces-client.mjs — A SINGLE PIECE ON THE WEIGHHOUSE, THE BROWSER'S WORDS AND SUMS: THE THREE VERBS SEND ONLY IDS AND THE
// SELLER'S OWN PRICE, THE SELL SHEET READS THE SERVER'S FLOOR AND CEILING, A ROW SAYS WHAT IT IS AND ASKS ONCE, EVERY REFUSAL NAMES ITS
// NUMBER (lane/market-pieces-client, 2026-12-15; 13-market.md 2.3, 1271-market-pieces.sql).
//
//   node tests/market-pieces-client.mjs            the rules
//   node tests/market-pieces-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Rares on the Weighhouse in the browser - ids and the seller's price only, the server's band on the sheet, rows ask once, refusals name their number
// ci-run: node tests/market-pieces-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-pieces-client.mjs --mutate
//
// mutant-anchors: src/session/edge-intents.js src/session/market-intents.js src/session/refusal.js src/shell/market-pieces.js src/shell/market-words.js src/shell/market-news.js src/shell/market-model.js src/shell/windows/market/rares.js src/shell/windows/market/sell-pieces.js src/shell/windows/market/ledger.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// The page half (the bag's press, Sell, Browse's Rares, Buy's ask, the books, two accounts) is tests/market-pieces-window.mjs; the server's
// band, escrow and locked price are tests/market-pieces-db.mjs and market-pieces-edge.mjs.
//   MPC-1 THE VERBS (src/session/edge-intents.js edgeBody, market-intents.js): market_piece_list sends the piece's id and the seller's whole
//         ask, nothing else; market_piece_buy the listing's id and the ask the row showed as its most; market_pieces only a known slot, one
//         of the server's three rarities, the server's cursor and a page size, each optional; a malformed id, a price out of the engine's
//         bounds, an unknown rarity or an extra field never leaves the browser; each write carries a key and, answered ok, re-reads the
//         account's other heroes (Storage and the purse are theirs too), a refusal re-reads nobody; the read is a read
//   MPC-2 THE READERS (src/shell/market-pieces.js, market-news.js): a page keeps the server's order and drops a malformed row (a bad listing
//         id, no price, a rarity the market never lists, no base); `mine` is true only when the server said true; the cursor is the server's
//         shape or none; one's own listing reads its id, ask, fee, hero and piece with its id; a buyer's row carries no piece id
//   MPC-3 THE SELL SHEET (market-pieces.js pieceSheet, pieceChips, lowestOther; windows/market/sell-pieces.js keptPieces): no price stops the
//         press; under the store's price says the floor; over the server's ceiling, once it said one, says the ceiling (never before);
//         a price in the band reads its fee, the 4% cut, the net and the days, the press says the price; a fee the purse cannot pay stops
//         it; a sale netting less than the store warns with the ask that matches it; the chips are only the store-matching ask (the
//         server's price and cut: it nets the store's price, one less does not) and this piece's own last price, never another
//         account's number; the cheapest other listing reads like-for-like and never one's own; the line over the list counts the worn
//         and the listed
//   MPC-4 THE ROW (rares.js askWords, buyWords; market-pieces.js pieceTitle, pieceLines, pieceAskStep, pieceLeftWords; ledger.js
//         pieceListingWords): a piece is named with its rarity, its Traits with rank and item Level, where it was found and who it
//         suits; Buy reads Buy, a short purse turns it off saying what is missing, asked it reads "Confirm: <price>" and the row asks
//         with the price and what it leaves, a lost answer reads Try again; the ask stands only for the same listing at the same price;
//         a listing past its time reads as on its way back; My listings names the hero that listed it
//   MPC-5 THE REFUSALS (market-words.js, refusal.js, refusal-words.js): a piece's floor and ceiling are one price (no "each"), a stack's
//         stay "each"; a moved price names the listing's price; a fee the purse lacks names the fee; the piece codes read in plain words
//   MPC-6 THE BOOKS (market-model.js historyWords, market-news.js noticeLines): History names the piece and its Trait on each of sold
//         (the price and what the seller received), bought, listed (price and fee), canceled and returned; the sale notice and the
//         return notice name the piece
//   MPC-7 THE FILTERS (market-pieces.js slotPicks, rarityPicks): every gear slot of the catalogue once in the paper doll's order, a ring
//         once without its number, "All slots" first; the server's three rarities after "All rarities"
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const HELM = '11111111-1111-4111-8111-111111111111', BODY = '22222222-2222-4222-8222-222222222222', LIST = 'aaaaaaaa-0000-4000-8000-000000000001';
const KEY = 'bbbbbbbb-0000-4000-8000-000000000002';
const CURSOR = '30000_' + 'ab'.repeat(16);
const NOW = 1_800_000_000_000;
const RAW_RULES = { enabled: true, fee_bp: 100, fee_min: 1, cut_bp: 400, ttl_h: 168, max_listings: 50, max_lists_per_day: 200, min_level: 1, min_skill_level: 30 };
const HELM_FACTS = { base: 'steel_helm', slot: 'helmet', rarity: 'rare', il: 40, traits: [{ id: 'last_file', rank: 2 }], signature: null, ground: 'muster_barrows', depth: 3 };
const BODY_FACTS = { base: 'steel_platebody', slot: 'body', rarity: 'very_rare', il: 40, traits: [{ id: 'barred_door', rank: 1 }, { id: 'first_rank', rank: 1 }], signature: null, ground: 'coppercap_warrens', depth: 2 };

async function pure(base) {
  const fails = [];
  const u = async (p) => import(pathToFileURL(join(base, p)).href);
  const E = await u('src/session/edge-intents.js');
  const MI = await u('src/session/market-intents.js');
  const RF = await u('src/session/refusal.js');
  const P = await u('src/shell/market-pieces.js');
  const N = await u('src/shell/market-news.js');
  const M = await u('src/shell/market-model.js');
  const IW = await u('src/shell/intent-words.js');
  const R = await u('src/shell/windows/market/rares.js');
  const S = await u('src/shell/windows/market/sell-pieces.js');
  const L = await u('src/shell/windows/market/ledger.js');
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + ' ' + msg); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const rules = M.rulesOf(RAW_RULES);

  /* ── MPC-1 THE VERBS ── */
  {
    const body = (verb, market) => E.edgeBody(0, verb, { market }, KEY);
    const lb = body('market_piece_list', { piece: HELM, ask: 30000 });
    ok('MPC-1', lb && same(lb.market, { piece: HELM, ask: 30000 }), 'market_piece_list does not send the piece and the ask: ' + JSON.stringify(lb));
    const bb = body('market_piece_buy', { listing: LIST, max: 30000 });
    ok('MPC-1', bb && same(bb.market, { listing: LIST, max: 30000 }), 'market_piece_buy does not send the listing and its most: ' + JSON.stringify(bb));
    ok('MPC-1', !!body('market_pieces', {}), 'market_pieces refuses an unfiltered first page');
    const pb = body('market_pieces', { slot: 'helmet', rarity: 'very_rare', after: CURSOR, limit: 25 });
    ok('MPC-1', pb && same(pb.market, { slot: 'helmet', rarity: 'very_rare', after: CURSOR, limit: 25 }), 'market_pieces drops a filter or the cursor: ' + JSON.stringify(pb));
    const pt = body('market_pieces', { slot: 'helmet', trait: 'last_file', min_rank: 2 });
    ok('MPC-1', pt && same(pt.market, { slot: 'helmet', trait: 'last_file', min_rank: 2 }), 'market_pieces drops the Trait or its rank: ' + JSON.stringify(pt));
    for (const [why, verb, m] of [
      ['a Trait that is no id', 'market_pieces', { trait: 'Last File' }],
      ['a rank of nothing', 'market_pieces', { trait: 'last_file', min_rank: 0 }],
      ['a piece that is no id', 'market_piece_list', { piece: 'steel_helm', ask: 30000 }],
      ['no ask', 'market_piece_list', { piece: HELM }],
      ['a zero ask', 'market_piece_list', { piece: HELM, ask: 0 }],
      ['a part of a gold', 'market_piece_list', { piece: HELM, ask: 300.5 }],
      ['a price past the engine\'s bound', 'market_piece_list', { piece: HELM, ask: 1_000_000_001 }],
      ['a stack\'s field on a piece', 'market_piece_list', { piece: HELM, ask: 30000, qty: 1 }],
      ['a buy with no most', 'market_piece_buy', { listing: LIST }],
      ['a listing that is no id', 'market_piece_buy', { listing: 'x', max: 30000 }],
      ['a buy naming its own price field', 'market_piece_buy', { listing: LIST, max: 30000, ask: 1 }],
      ['a rarity the market never lists', 'market_pieces', { rarity: 'common' }],
      ['a rarity it has no word for', 'market_pieces', { rarity: 'legendary' }],
      ['a slot that is no slot', 'market_pieces', { slot: 'Head Gear' }],
      ['a page past the engine\'s size', 'market_pieces', { limit: 500 }],
    ]) ok('MPC-1', body(verb, m) === null, verb + ' lets ' + why + ' leave the browser');

    const calls = [];
    let loads = 0;
    const csOf = (answer) => ({ slot: 0, status: 'ready', edgeIntent: async (verb, fields, read, key) => { calls.push({ verb, fields, read, key }); return answer; } });
    const other = { slot: 1, status: 'ready', load: async () => { loads++; } };
    const account = (cs) => ({ characters: () => [cs, other] });
    const a = csOf({ ok: true });
    await MI.marketPieceList(account(a), a, { piece: HELM, ask: 30000, key: KEY });
    const c = calls.pop();
    ok('MPC-1', c && c.verb === 'market_piece_list' && same(c.fields, { market: { piece: HELM, ask: 30000 } }) && c.read === false && c.key === KEY,
      'the list does not send the piece and the ask with its key: ' + JSON.stringify(c));
    ok('MPC-1', loads === 1, 'an ok list does not re-read the account\'s other hero (re-read ' + loads + ')');
    await MI.marketPieceBuy(account(a), a, { listing: LIST, max: 30000 });
    const d = calls.pop();
    ok('MPC-1', d && d.verb === 'market_piece_buy' && same(d.fields, { market: { listing: LIST, max: 30000 } }) && typeof d.key === 'string' && d.key.length > 8,
      'the buy does not send the listing and the shown ask as its most, with a key: ' + JSON.stringify(d));
    ok('MPC-1', loads === 2, 'an ok buy does not re-read the account\'s other hero');
    const no = csOf({ ok: false, error: 'gone' });
    await MI.marketPieceBuy(account(no), no, { listing: LIST, max: 30000, key: KEY });
    ok('MPC-1', loads === 2, 'a refused buy re-reads the other hero');
    await MI.marketPieces(a, { slot: 'helmet', rarity: null, after: undefined, limit: 25 });
    const e = calls.pop();
    ok('MPC-1', e && e.verb === 'market_pieces' && same(e.fields, { market: { slot: 'helmet', limit: 25 } }) && e.read === true,
      'the browse read does not send only the filters it has, as a read: ' + JSON.stringify(e));
  }

  /* ── MPC-2 THE READERS ── */
  {
    const row = (o) => Object.assign({ listing_id: LIST, ask: 30000, expires_at: new Date(NOW + 86400000).toISOString(), mine: false, piece: HELM_FACTS }, o);
    const page = P.piecesPageOf({ ok: true, next: CURSOR, pieces: [
      row({}),
      row({ listing_id: 'aaaaaaaa-0000-4000-8000-000000000003', ask: 160000, mine: true, piece: BODY_FACTS }),
      row({ listing_id: 'nope' }),
      row({ listing_id: 'aaaaaaaa-0000-4000-8000-000000000004', ask: 0 }),
      row({ listing_id: 'aaaaaaaa-0000-4000-8000-000000000005', piece: Object.assign({}, HELM_FACTS, { rarity: 'common' }) }),
      row({ listing_id: 'aaaaaaaa-0000-4000-8000-000000000006', piece: Object.assign({}, HELM_FACTS, { base: undefined }) }),
      row({ listing_id: 'aaaaaaaa-0000-4000-8000-000000000007', ask: 31000, mine: 'true' }),
    ] });
    ok('MPC-2', same(page.rows.map((r) => r.ask), [30000, 160000, 31000]), 'the page does not keep the server\'s rows in order and drop the malformed: ' + JSON.stringify(page.rows.map((r) => r.ask)));
    ok('MPC-2', same(page.rows.map((r) => r.mine), [false, true, false]), '`mine` reads true from something other than true: ' + JSON.stringify(page.rows.map((r) => r.mine)));
    ok('MPC-2', page.next === CURSOR, 'the server\'s cursor is not read: ' + page.next);
    ok('MPC-2', P.piecesPageOf({ pieces: [], next: 'helmet' }).next === null && P.piecesPageOf({ pieces: [], next: 7 }).next === null, 'a cursor not of the server\'s shape is read');
    ok('MPC-2', page.rows[0] && page.rows[0].piece.id === undefined && N.pieceTitle(page.rows[0].piece) === 'Rare Steel Helm', 'a buyer\'s row reads a piece id or misnames it: ' + JSON.stringify(page.rows[0]));
    const mine = P.minePieceOf({ id: LIST, ask: 30000, fee: 300, listed_by: 1, posted_at: new Date(NOW).toISOString(), expires_at: new Date(NOW + 86400000).toISOString(), piece: Object.assign({ id: HELM }, HELM_FACTS) });
    ok('MPC-2', mine && mine.id === LIST && mine.ask === 30000 && mine.fee === 300 && mine.hero === 1 && mine.piece.id === HELM && mine.expiresAt === NOW + 86400000,
      'one\'s own listing does not read whole: ' + JSON.stringify(mine));
    ok('MPC-2', P.minePieceOf({ id: LIST, ask: 30000, piece: { base: 'steel_helm', rarity: 'uncommon' } }) === null, 'one\'s own listing of a piece the market never lists reads');
  }

  /* ── MPC-3 THE SELL SHEET ── */
  {
    const piece = { id: HELM, base: 'steel_helm', slot: 'helmet', rarity: 'rare', sell: 18886 };
    const sheet = (ask, o = {}) => P.pieceSheet(Object.assign({ rules, piece, ask, ceiling: null, purse: 200000 }, o));
    const none = sheet(0);
    ok('MPC-3', none.why === 'Set Price' && none.press === 'List', 'no price does not stop the press: ' + JSON.stringify(none));
    const low = sheet(18000);
    ok('MPC-3', low.why === 'Minimum Price: 18,886' && low.terms === '', 'under the store\'s price does not say the floor: ' + JSON.stringify(low));
    const high = sheet(8_000_000, { ceiling: 7_554_500 });
    ok('MPC-3', high.why === 'Maximum Price: 7,554,500', 'over the server\'s ceiling does not say it: ' + JSON.stringify(high));
    ok('MPC-3', sheet(8_000_000).why === '', 'the sheet guesses a ceiling the server has not said: ' + JSON.stringify(sheet(8_000_000)));
    const good = sheet(30000);
    ok('MPC-3', good.why === '' && good.fee === 300 && good.press === 'List for 30,000'
      && good.terms === 'Listing Fee: 300 gp, not refunded if unsold\nMarket Cut: 4% per sale\nNet Proceeds: 28,800\nListed: 7 days, unsold back to Rares',
    'a price in the band does not read its fee, cut, net and days: ' + JSON.stringify(good));
    const poor = sheet(30000, { purse: 299 });
    ok('MPC-3', poor.why === 'Listing fee: 300 gp', 'a fee the purse cannot pay does not stop the press: ' + JSON.stringify(poor));
    ok('MPC-3', sheet(30000, { purse: null }).why === '', 'an unread purse stops the press');
    const under = sheet(18886);
    const even = M.evenListAsk(rules, 1, 18886);
    ok('MPC-3', under.why === '' && under.under === 'Below the Shop price of ' + even.toLocaleString('en-US') + '.', 'a sale netting less than the store does not warn with the matching ask: ' + JSON.stringify(under));
    ok('MPC-3', good.under === '', 'a sale netting more than the store warns');
    ok('MPC-3', P.pieceSheet({ rules, piece: Object.assign({}, piece, { sell: null }), ask: 30000, ceiling: null, purse: 200000 }).why !== '', 'a piece the store prices at nothing may be listed');
    const chips = P.pieceChips(rules, piece, 31000);
    ok('MPC-3', same(chips.map((c) => [c.chip, c.ask]), [['match', even], ['last', 31000]]), 'the chips are not the store-matching ask and the own last price: ' + JSON.stringify(chips));
    ok('MPC-3', [even, even - 1].map((a) => M.netEachOf(rules, a) - M.feeOf(rules, 1, a) >= 18886).join() === 'true,false', 'the matching chip is not the least ask that nets the store\'s price after the cut and the fee: ' + even);
    ok('MPC-3', same(P.pieceChips(rules, piece, null).map((c) => c.chip), ['match']), 'a chip shows with no own last price');
    const others = [{ mine: false, ask: 25000, piece: { slot: 'helmet', rarity: 'rare' } }, { mine: true, ask: 20000, piece: { slot: 'helmet', rarity: 'rare' } },
      { mine: false, ask: 19000, piece: { slot: 'helmet', rarity: 'very_rare' } }, { mine: false, ask: 18000, piece: { slot: 'boots', rarity: 'rare' } }];
    ok('MPC-3', P.lowestOther(others, piece) === 25000 && P.lowestOther([], piece) === null, 'the cheapest other listing is not like-for-like and another account\'s: ' + P.lowestOther(others, piece));
    const sec = { pieces: [{ worn: { slot: 0 }, escrow: null }, { worn: null, escrow: 'market' }, { worn: null, escrow: null }] };
    ok('MPC-3', S.keptPieces(sec) === 'Worn: 1 · Listed: 1' && S.keptPieces({ pieces: [{ worn: null, escrow: null }] }) === '', 'the line over the list does not count the worn and the listed: ' + JSON.stringify(S.keptPieces(sec)));
  }

  /* ── MPC-4 THE ROW ── */
  {
    const helm = N.pieceFactsOf(HELM_FACTS), body = N.pieceFactsOf(BODY_FACTS);
    ok('MPC-4', N.pieceTitle(helm) === 'Rare Steel Helm' && N.pieceTitle(body) === 'Very Rare Steel Platebody', 'a piece is not named with its rarity: ' + N.pieceTitle(helm) + ' / ' + N.pieceTitle(body));
    const lines = P.pieceLines(helm, 'Wenna');
    ok('MPC-4', lines.traits === 'Last File II · Item Level 50' && lines.found === 'Found at The Muster Barrows, Depth 3 · Suits Wenna', 'the row\'s lines do not say its Traits, Level, where and who: ' + JSON.stringify(lines));
    ok('MPC-4', P.pieceLines(body, '').traits === 'Barred Door I · First Rank I · Item Level 60', 'a Very Rare\'s two Traits are not both said: ' + P.pieceLines(body, '').traits);
    const l = { id: LIST, ask: 30000, expiresAt: NOW + 7 * 86400000, mine: false, piece: helm };
    ok('MPC-4', R.askWords(l, 100000) === 'Buy Rare Steel Helm for 30,000 gp? Gold After Purchase: 70,000 gp' && R.askWords(l, null) === 'Buy Rare Steel Helm for 30,000 gp?',
      'the row\'s question does not say the price and what it leaves: ' + R.askWords(l, 100000));
    const plain = R.buyWords(l, { held: false, asking: false, purse: 100000 });
    ok('MPC-4', plain.label === 'Buy' && plain.off === false, 'a row a purse covers does not read Buy: ' + JSON.stringify(plain));
    const short = R.buyWords(l, { held: false, asking: false, purse: 5200 });
    ok('MPC-4', short.off === true && short.label === 'Need 24,800 gp More' && short.why === short.label, 'a short purse does not turn Buy off saying what is missing: ' + JSON.stringify(short));
    const asked = R.buyWords(l, { held: false, asking: true, purse: 100000 });
    ok('MPC-4', asked.label === 'Confirm: 30,000 gp' && asked.off === false, 'an asked Buy does not say its price: ' + JSON.stringify(asked));
    const held = R.buyWords(l, { held: true, asking: false, purse: 5200 });
    ok('MPC-4', held.label === 'Try Again' && held.off === false, 'a lost answer does not read Try Again: ' + JSON.stringify(held));
    ok('MPC-4', P.pieceAskStep(null, l) === 'ask' && P.pieceAskStep({ listing: LIST, ask: 30000 }, l) === 'go'
      && P.pieceAskStep({ listing: LIST, ask: 29000 }, l) === 'ask' && P.pieceAskStep({ listing: BODY, ask: 30000 }, l) === 'ask',
    'the ask does not stand only for the same listing at the same price');
    ok('MPC-4', P.pieceLeftWords(l, NOW) === '7 days left' && P.pieceLeftWords(Object.assign({}, l, { expiresAt: NOW - 1 }), NOW) === 'returning to Rares',
      'the time left does not read: ' + P.pieceLeftWords(l, NOW) + ' / ' + P.pieceLeftWords(Object.assign({}, l, { expiresAt: NOW - 1 }), NOW));
    ok('MPC-4', L.pieceListingWords(l, NOW, 'Bramwell') === '30,000 gp (7 days left), listed by Bramwell' && L.pieceListingWords(l, NOW, null) === '30,000 gp (7 days left)',
      'My listings does not name the price, time and hero: ' + L.pieceListingWords(l, NOW, 'Bramwell'));
  }

  /* ── MPC-5 THE REFUSALS ── */
  {
    const say = (body) => IW.refusalText(RF.refusalOf({ body: Object.assign({ ok: false }, body) }), null);
    ok('MPC-5', say({ verb: 'market_piece_list', error: 'price_below_shop', detail: { floor: 18886 } }) === 'Below the shop price: 18,886', 'a piece\'s floor is not one price: ' + say({ verb: 'market_piece_list', error: 'price_below_shop', detail: { floor: 18886 } }));
    ok('MPC-5', say({ verb: 'market_list', error: 'price_below_shop', detail: { floor: 12 } }) === 'Below the shop price: 12 each', 'a stack\'s floor lost its "each"');
    ok('MPC-5', say({ verb: 'market_piece_list', error: 'price_above_cap', detail: { ceiling: 7554500 } }) === 'Above the highest price: 7,554,500', 'a piece\'s ceiling is not one price: ' + say({ verb: 'market_piece_list', error: 'price_above_cap', detail: { ceiling: 7554500 } }));
    ok('MPC-5', say({ verb: 'market_list', error: 'price_above_cap', detail: { ceiling: 900 } }) === 'Above the highest price: 900 each', 'a stack\'s ceiling lost its "each"');
    for (const b of [{ detail: { ask: 31000 } }, { ask: 31000 }]) {
      const s = say(Object.assign({ verb: 'market_piece_buy', error: 'price_above_max' }, b));
      ok('MPC-5', s === 'The price is now 31,000 gp. Nothing was bought.', 'a moved price does not name the listing\'s price: ' + s);
    }
    ok('MPC-5', say({ verb: 'market_piece_list', error: 'insufficient_gold', detail: { need: 300, have: 12 } }) === 'Listing fee: 300 gp', 'a fee the purse lacks does not name the fee');
    ok('MPC-5', say({ verb: 'market_piece_buy', error: 'insufficient_gold', detail: { need: 30000, have: 5200 } }) === 'Need 30,000 gp, have 5,200', 'a short buy does not name the gold');
    for (const [code, verb, words] of [['piece_worn', 'market_piece_list', 'You\'re wearing it. Take it off first.'], ['piece_escrowed', 'market_piece_list', 'Already listed'],
      ['unknown_piece', 'market_piece_list', 'Piece gone'], ['pieces_dark', 'market_pieces', 'Not open yet'],
      ['piece_twin', 'market_piece_buy', 'This hero already has a piece from that kill. Buy it with another hero.']]) {
      ok('MPC-5', say({ verb, error: code }) === words, code + ' does not read in plain words: ' + say({ verb, error: code }));
    }
  }

  /* ── MPC-6 THE BOOKS ── */
  {
    const at = new Date(NOW - 60000).toISOString();
    const h = (o) => N.historyRowOf(Object.assign({ at, hero: 0, item_id: 'steel_helm', qty: 1, piece: Object.assign({ id: HELM }, HELM_FACTS) }, o));
    const line = (o) => M.historyWords(h(o), NOW).line;
    for (const [o, want] of [
      [{ what: 'sold', gold: 28800, each: 30000, cut: 1200 }, 'Sold Rare Steel Helm · Last File II for 30,000 gp. Received: 28,800 gp'],
      [{ what: 'bought', gold: -30000, each: 30000 }, 'Bought Rare Steel Helm · Last File II for 30,000 gp'],
      [{ what: 'listed', gold: -300, each: 30000, fee: 300 }, 'Listed Rare Steel Helm · Last File II at 30,000, fee 300 gp'],
      [{ what: 'cancelled', gold: 0 }, 'Canceled, Rare Steel Helm · Last File II back to Rares'],
      [{ what: 'returned', gold: 0 }, 'Rare Steel Helm · Last File II unsold. Returned to Rares'],
    ]) ok('MPC-6', line(o) === want, 'History\'s ' + o.what + ' row does not name the piece: ' + JSON.stringify(line(o)));
    const stack = M.historyWords(N.historyRowOf({ at, what: 'sold', item_id: 'coal', qty: 2, gold: 24, each: 13 }), NOW).line;
    ok('MPC-6', /^Sold 2 /.test(stack), 'a stack\'s History row reads as a piece: ' + stack);
    const sold = N.noticeLines([h({ what: 'sold', gold: 28800, each: 30000 })], false);
    ok('MPC-6', sold.length === 1 && sold[0].text === 'The Weighhouse sold Rare Steel Helm for 30,000 gp. Received: 28,800 gp', 'the sale notice does not name the piece: ' + JSON.stringify(sold));
    const back = N.noticeLines([h({ what: 'returned', gold: 0 })], false);
    ok('MPC-6', back.length === 1 && back[0].text === 'Rare Steel Helm unsold. Returned to Rares', 'the return notice does not name the piece: ' + JSON.stringify(back));
  }

  /* ── MPC-7 THE FILTERS ── */
  {
    const slots = P.slotPicks();
    const values = slots.map(([v]) => v);
    ok('MPC-7', same(slots[0], ['', 'All Slots']), '"All slots" is not first: ' + JSON.stringify(slots[0]));
    ok('MPC-7', new Set(values).size === values.length && ['helmet', 'body', 'weapon', 'boots', 'ring'].every((s) => values.includes(s)), 'a gear slot is missing or twice: ' + JSON.stringify(values));
    ok('MPC-7', values.indexOf('helmet') < values.indexOf('weapon') && values.indexOf('weapon') < values.indexOf('body') && values.indexOf('body') < values.indexOf('boots'), 'the slots are not in the doll\'s order: ' + JSON.stringify(values));
    ok('MPC-7', slots.every(([, label]) => !/\d/.test(label)), 'a slot reads with its number: ' + JSON.stringify(slots));
    ok('MPC-7', same(P.rarityPicks().map(([v]) => v), ['', 'rare', 'very_rare', 'signature']) && same(P.rarityPicks().map(([, w]) => w), ['All Rarities', 'Rare', 'Very Rare', 'Signature']),
      'the rarities are not the server\'s three: ' + JSON.stringify(P.rarityPicks()));
  }
  return fails;
}

/* [name, file, find, replace]: each must turn a rule RED */
const MUTANTS = [
  ['MPC-1 a rarity the market never lists leaves the browser', 'src/session/edge-intents.js', 'rarity: (v) => PIECE_RARITIES.includes(v),', "rarity: (v) => typeof v === 'string',"],
  ['MPC-1 a piece that is no id leaves the browser', 'src/session/edge-intents.js', "piece: (v) => typeof v === 'string' && UUID.test(v),", "piece: (v) => typeof v === 'string',"],
  ['MPC-1 the buy\'s most is not the shown ask', 'src/session/market-intents.js', '{ market: { listing: o.listing, max: o.max } }', '{ market: { listing: o.listing, max: 1000000000 } }'],
  ['MPC-1 a list re-reads nobody', 'src/session/market-intents.js',
    "return written(account, cs, () => cs.edgeIntent('market_piece_list', { market: { piece: o.piece, ask: o.ask } }, false, key));",
    "return cs.edgeIntent('market_piece_list', { market: { piece: o.piece, ask: o.ask } }, false, key);"],
  ['MPC-1 the browse read sends an empty filter', 'src/session/market-intents.js', "if (o && o[k] !== undefined && o[k] !== null) m[k] = o[k];", 'if (o && k in o) m[k] = o[k];'],
  ['MPC-2 any cursor is read', 'src/shell/market-pieces.js', "typeof body.next === 'string' && /^[0-9]{1,10}_[0-9a-f]{32}$/.test(body.next) ? body.next : null", "typeof body.next === 'string' ? body.next : null"],
  ['MPC-2 mine reads from a truthy value', 'src/shell/market-pieces.js', 'mine: raw.mine === true,', 'mine: !!raw.mine,'],
  ['MPC-2 a rarity the market never lists reads', 'src/shell/market-news.js', "|| !PIECE_RARITIES.includes(r.rarity)) return null;", ') return null;'],
  ['MPC-3 the sheet forgets the floor', 'src/shell/market-pieces.js', "    : ask < floor ? t('shop.piece_min', { floor: whole(floor) })\n", ''],
  ['MPC-3 the sheet nets the ask', 'src/shell/market-pieces.js', "t('shop.terms_net', { net: whole(netEachOf(rules, ask)) })", "t('shop.terms_net', { net: whole(ask) })"],
  ['MPC-3 a short purse may list', 'src/shell/market-pieces.js', 'purse !== null && purse !== undefined && purse < fee ?', 'false ?'],
  ['MPC-3 the match chip is the store\'s own price', 'src/shell/market-pieces.js', '{ const a = evenListAsk(rules, 1, piece.sell);', '{ const a = piece.sell;'],
  ['MPC-3 the cheapest other reads one\'s own', 'src/shell/market-pieces.js', '(rows || []).filter((r) => !r.mine && r.piece.slot', '(rows || []).filter((r) => r.piece.slot'],
  ['MPC-3 the worn are not counted', 'src/shell/windows/market/sell-pieces.js', 'const worn = sec.pieces.filter((p) => p.worn).length,', 'const worn = 0,'],
  ['MPC-4 a short purse leaves Buy on', 'src/shell/windows/market/rares.js', 'off: !!short, why: short };', 'off: false, why: short };'],
  ['MPC-4 the question forgets the price', 'src/shell/windows/market/rares.js', 'left: goldWords(purse - l.ask) });', 'left: goldWords(purse) });'],
  ['MPC-4 the ask stands at a moved price', 'src/shell/market-pieces.js', 'held.listing === row.id && held.ask === row.ask', 'held.listing === row.id'],
  ['MPC-4 a listing past its time reads days left', 'src/shell/market-pieces.js', 'l.expiresAt <= now ? t(\'shop.piece_returning\')', 'false ? t(\'shop.piece_returning\')'],
  ['MPC-4 the row forgets where it was found', 'src/shell/market-pieces.js', "[where ? t('shop.piece_found', { where }) : '',", "['',"],
  ['MPC-4 My listings forgets the hero', 'src/shell/windows/market/ledger.js', "return by ? t('shop.piece_mine_by'", "return false ? t('shop.piece_mine_by'"],
  ['MPC-5 a piece\'s price reads each', 'src/shell/market-words.js', "const each = (r) => (r && r.verb === 'market_piece_list' ? '' : t('market.each_word'));", "const each = (r) => t('market.each_word');"],
  ['MPC-5 a moved price says no number', 'src/shell/market-words.js', "price_above_max: (f) => (f.ask === undefined ? null : t('shop.piece_price_moved', { price: whole(f.ask) })),", 'price_above_max: (f) => null,'],
  ['MPC-5 the listing\'s price is not read off a refusal', 'src/session/refusal.js', "'ask_each', 'ask', 'have',", "'ask_each', 'have',"],
  ['MPC-5 a piece\'s fee reads as a buy', 'src/shell/market-words.js', "r.verb === 'market_list' || r.verb === 'market_piece_list' ?", "r.verb === 'market_list' ?"],
  ['MPC-6 a sale pays the price', 'src/shell/market-model.js', "price: goldWords(h.each || 0), got: goldWords(h.gold) }),", "price: goldWords(h.each || 0), got: goldWords(h.each || 0) }),"],
  ['MPC-6 History reads a piece as a stack', 'src/shell/market-model.js', '  if (h.piece) return { line: pieceHistory(h), when };\n', ''],
  ['MPC-6 the sale notice forgets the piece', 'src/shell/market-news.js', "r.piece && n === 1 ? t('shop.news_sold_piece'", "false ? t('shop.news_sold_piece'"],
  ['MPC-7 a ring reads with its number', 'src/shell/market-pieces.js', "meta.label.replace(/\\s+\\d+$/, '')", 'meta.label'],
  ['MPC-7 a rarity is left out', 'src/shell/market-pieces.js', '...PIECE_RARITIES.filter((r) => forging', '...PIECE_RARITIES.slice(0, 2).filter((r) => forging'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/market-pieces-client.mjs', pure, mutants: MUTANTS,
  green: 'Rares on the Weighhouse in the browser: ids and the seller\'s price only, the server\'s band on the sheet, rows ask once, refusals name their number' });
