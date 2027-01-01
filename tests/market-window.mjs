#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/market-window.mjs — WHAT THE WEIGHHOUSE SHOWS BEFORE A PRESS, IN NODE.
//
//   node tests/market-window.mjs             the tests, on the real modules
//   node tests/market-window.mjs --selftest  every planted defect must turn a test red
//
// The pure half of the market window: src/shell/market-model.js, market-news.js, market-words.js, the
// refusal numbers (src/session/refusal.js), the gesture's key (market-intents.js, catch-up.js)
// and the two residue fields. The window itself is played against the real server by
// tools/qa/market-play.mjs, and the server half is tests/market-v2.mjs and market-edge.mjs.
//   W1  the buy plan fills cheapest first, never from your own listings, and never above the price shown
//   W2  the fee and the cut match the server's rounding (rounded up, the fee at least its minimum)
//   W3  Most I can afford stops where the purse stops, cheapest first
//   W4  a search covers tradeable items, listed or not, and never the premium bond
//   W5  the refusal table says the server's own numbers, in the design's words
//   W6  a lost answer is told apart from a refusal; the catch-up retry keeps a market gesture's key
//   W7  the notices: only sold and returned rows newer than the last told; one line for the batch
//   W8  a price from history carries its sample (market review change 5); the Sell sheet's chips cannot read it
//   W9  no name crosses: a read's stray name field never reaches a row
//   W10 the residue fields are on the allowlist, and bounded
//   W11 a graded jewelry piece's Suggested is what it cost in fixed gold (Fine 3,000, Hallmarked 28,200), never the book every grade shares
//   W12 the Sell sheet keeps the picked name on screen: its head holds the top of the scroller, and a long name wraps
//   W13 trading off while Havora's Works still raises the Weighhouse: the window tells the Works' story with its numbers (audit F19), else the plain closed line
//   W14 the empty Browse page says what goes here: open and empty, how to list; being built, the Works' fund and the way there (UI audit 2026-11-18),
//       and what it takes, plainly: the goal from all players together and the daily cap per player, the Works read's numbers (audit 2026-11-29 R-08)
//   W16 a closed Market's Sell rows say trading is paused, never "Reading the market…" (audit 2026-11-30 P4-a)
//   W17 no two labels run on: an item nobody sells, and an account under the Level (QA 2026-12-17)
//   W18 both Sell sheets say their warning in the List row a phone pins, never under it (QA 2026-12-17)
//   W19 CANCEL ASKS FIRST (QoL audit 2026-12-18): one press only asks, naming where the goods go and the fee lost; the second goes; a lost answer's retry is not asked again
//   W20 a sale is told whatever was listed at sign-in, and an account with nothing up reads nothing more
//   W21 A SALE IS TOLD AS IT HAPPENS (1803-market-sale-push.sql): two devices of one account, the real sessions on one fake server and socket.
//       Each says it once and shows the new gold with nothing read, the one that never saw the listing too; lots of one moment are one notice;
//       a repeat or an older purse changes nothing; a socket that comes back is caught up with; and the asking falls from one a minute to one in ten
//   W22 BROWSE KEEPS UP (Tyler, 2026-12-27: a Signature bought on one account stood for sale on the other): the list on screen is read again once a
//       minute, at once when the player comes back to the page or its own goods sell, ten minutes at most after a press, never under a question
//   W15 a Market buy asks first at the server's asks; only the same plan pressed again buys; a moved price asks again (audit 2026-11-29b B-10)
//
// The selftest copies src/ to a temp tree, plants one defect per arm and requires the
// named test to fail. No ?v= on imports here (tests/**).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "Market window - mutation proof"):
//  The Weighhouse before a press: the buy plan, the fee and cut, the refusal words, the
//  gesture's key, the notices, the price sample; --selftest plants 14 defects into a temp copy.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bootAnswer } from './_boot-answer.mjs';
import { withServerLevel } from './_server-level.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MODEL = 'src/shell/market-model.js';
const NEWS = 'src/shell/market-news.js';
const WORDS = 'src/shell/market-words.js';
const INTENTS = 'src/session/market-intents.js';
const GESTURE = 'src/session/market-gesture.js';
const CATCH = 'src/session/catch-up.js';
const REFUSAL = 'src/session/refusal.js';
const SELL = 'src/shell/windows/market/sell.js';

async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  /* W4's probe: the bond item was cut (lane/c-approved-cuts), so no catalogue row is premium today. One premium row is planted in this
     run's catalogue, before anything reads it, so the rule that keeps a premium item out of a search still has something to keep out. */
  (await import(u('src/data/items.js'))).ITEMS.w4_premium_probe = { n: 'Hearth Token', v: 100, premium: true };
  await import(u(WORDS));   // parsed even when intent-words.js is the only caller
  return { M: await import(u(MODEL)), N: await import(u(NEWS)), I: await import(u(INTENTS)), G: await import(u(GESTURE)), C: await import(u(CATCH)),
    F: await import(u(REFUSAL)), R: await import(u('src/session/residue.js')), T: await import(u('src/shell/intent-words.js')), S: await import(u(SELL)), SP: await import(u('src/shell/windows/market/sell-pieces.js')),
    W: await import(u('src/shell/windows/market/index.js')), base };
}

const ASKS = [
  { each: 10, qty: 5, listings: [{ id: 'mine', qty: 3, mine: true }, { id: 'a', qty: 2, mine: false }] },
  { each: 12, qty: 4, listings: [{ id: 'b', qty: 4, mine: false }] },
  { each: 20, qty: 10, listings: [{ id: 'c', qty: 10, mine: false }] },
];
const RULES = { feeBp: 100, feeMin: 1, cutBp: 400, ttlH: 168 };

async function runTests({ M, N, I, G, C, F, R, T, S, SP, W, base }) {
  const fails = [];
  const ok = (test, cond, msg) => { if (!cond) fails.push(test + ' ' + msg); };

  /* W1 the plan */
  const p = M.planBuy(ASKS, 3);
  ok('W1', JSON.stringify(p.lines) === JSON.stringify([{ listing: 'a', qty: 2, each: 10 }, { listing: 'b', qty: 1, each: 12 }]), 'cheapest first, skipping your own: ' + JSON.stringify(p.lines));
  ok('W1', p.qty === 3 && p.total === 32, 'the total is what the lines add to: ' + p.total);
  ok('W1', M.planBuy(ASKS, 999).available === 16 && M.planBuy(ASKS, 999).qty === 16, 'all of it never counts your own listing');
  ok('W1', M.planBuy(ASKS, 0).lines.length === 0, 'nothing wanted plans nothing');

  /* W2 fee and cut */
  ok('W2', M.feeOf(RULES, 3, 240) === 8, '1% of 720 rounds up to 8, the design\'s own example: ' + M.feeOf(RULES, 3, 240));
  ok('W2', M.feeOf(RULES, 1, 5) === 1, 'the fee is never under its minimum');
  ok('W2', M.netEachOf(RULES, 240) === 230, 'a 240 sale pays 230 after a 4% cut rounded up: ' + M.netEachOf(RULES, 240));
  ok('W2', M.netEachOf(RULES, 13) === 12, 'the cut rounds UP, as the server rounds it: ' + M.netEachOf(RULES, 13));
  /* THE WORDS AND THE NUMBERS AGREE (the panel 2026-11-01): 10 pelts at 35 paid 336 and 1 paid 33; a shop bid of 7 still warned at
     7, so the ask to name is 8; "Listed for 7 days" read "6 days left" a moment later. */
  ok('W2', M.netLotOf(RULES, 10, 35) === 336 && M.netLotOf(RULES, 1, 35) === 33, 'a lot pays its own cut, once: ' + M.netLotOf(RULES, 10, 35) + ', ' + M.netLotOf(RULES, 1, 35));
  /* THE SHOP'S PRICE IS MATCHED AFTER THE CUT AND THE FEE, in both looks (audit 2026-12-24): 10 at 8 pay 76 less a fee of 1, and the Shop pays 70 */
  const nets = (qty, ask) => M.netLotOf(RULES, qty, ask) - M.feeOf(RULES, qty, ask);
  for (const [qty, each] of [[1, 7], [10, 7], [1, 1000], [30, 142]]) {
    const a = M.evenListAsk(RULES, qty, each);
    ok('W2', nets(qty, a) >= qty * each && nets(qty, a - 1) < qty * each, 'the least ask that matches the Shop for ' + qty + ' at ' + each + ': ' + a);
    ok('W2', M.shopMatch(RULES, qty, a, each, null) === null && M.shopMatch(RULES, qty, a - 1, each, null) === a, 'the sheet warns at the hinted price, or not one under it: ' + qty + ' at ' + each);
  }
  ok('W2', M.evenListAsk(RULES, 1, 0) === 2, 'a bid of nothing asks what covers the fee: ' + M.evenListAsk(RULES, 1, 0));
  const wanted = { orders: 1, qty: 10, bestEach: 1042 };
  ok('W2', M.shopMatch(RULES, 1, 1042, 1000, wanted) === null && M.shopMatch(RULES, 1, 1042, 1000, null) !== null && M.shopMatch(RULES, 11, 1042, 1000, wanted) !== null,
    'a Wanted that takes them all charges no fee, one that can\'t does');
  const FRESH = Date.parse('2026-10-31T10:00:00Z');
  ok('W2', /, 7 days left$/.test(M.listingWords({ qty: 1, listed: 1, each: 35, expiresAt: FRESH + 7 * 86400000 - 60000, received: 0 }, FRESH)), 'a listing made a minute ago: ' + M.listingWords({ qty: 1, listed: 1, each: 35, expiresAt: FRESH + 7 * 86400000 - 60000, received: 0 }, FRESH));

  /* W3 what the purse covers */
  ok('W3', M.mostAffordable(ASKS, 44) === 4, 'two at 10 and two at 12 for 44 gold: ' + M.mostAffordable(ASKS, 44));
  ok('W3', M.mostAffordable(ASKS, 9) === 0, 'too poor for the cheapest buys none');
  ok('W3', M.mostAffordable(ASKS, 1e9) === 16, 'a deep purse buys everything but your own');

  /* W4 search */
  ok('W4', M.searchIds('coal', 50).includes('coal'), 'a search finds an item that may not be listed');
  ok('W4', M.searchIds('hearth token', 50).length === 0, 'a premium item (the planted probe) is not searchable');
  ok('W4', M.searchIds('mossback', 50).length === 0 && M.searchIds('mossback', 50, true).length > 0, 'an event\'s rewards are searched only by an account that has the event');
  ok('W4', M.searchIds('c', 50).length === 0, 'one letter is not a search');
  ok('W4', M.searchIds('a', 50).length === 0 && M.searchIds('ore', 5).length <= 5, 'a search is bounded');

  /* W5 the refusal table */
  const say = (error, figures, verb = 'market_list') => T.refusalText({ ok: false, error, verb, figures });
  ok('W5', /^Below the shop price: 142 each$/.test(say('price_below_shop', { floor: 142 })), 'floor: ' + say('price_below_shop', { floor: 142 }));
  ok('W5', /^Above the highest price: 28,500 each$/.test(say('price_above_cap', { ceiling: 28500 })), 'ceiling: ' + say('price_above_cap', { ceiling: 28500 }));
  ok('W5', /^Max Listings: 50$/.test(say('too_many_listings', { limit: 50 })), 'listings cap');
  ok('W5', /^Listing fee: 8 gp$/.test(say('insufficient_gold', { need: 8, have: 2 })), 'a list short of its fee');
  ok('W5', /Need 1,560 gp, have 1,200/.test(say('insufficient_gold', { need: 1560, have: 1200 }, 'market_buy')), 'a buy short of gold');
  ok('W5', /Only 2 are left at that price/.test(say('not_enough', { available: 2 }, 'market_buy')), 'not enough left');
  ok('W5', say('market_locked', { min_level: 10, min_skill_level: 30 }) === 'Requires Level 10 or a bench skill at 30', 'the rule says both numbers: ' + say('market_locked', { min_level: 10, min_skill_level: 30 }));
  const lockedAnswer = F.refusalOf({ body: { ok: false, verb: 'market_buy', error: 'market_locked', min_level: 7, min_skill_level: 25 } });
  ok('W5', /^Requires Level 7 or a bench skill at 25$/.test(T.refusalText(lockedAnswer)), 'the numbers are the answer\'s own, off the wire: ' + T.refusalText(lockedAnswer));
  ok('W5', /bench skill/.test(say('market_locked', null)) && !/Keep hunting|—/.test(say('market_locked', null)), 'an answer with no numbers invents none and doesn\'t send a crafter hunting: ' + say('market_locked', null));
  const benchRules = M.rulesOf({ fee_bp: 100, cut_bp: 400, min_level: 7, min_skill_level: 25 });
  ok('W5', benchRules.minLevel === 7 && benchRules.minSkillLevel === 25,'the window reads both numbers from the rules row: ' + JSON.stringify(benchRules));
  ok('W5', /^Can't be sold to players/.test(say('not_tradeable', null)), 'the listable rule');
  ok('W5', /^Own listing/.test(say('own_listing', null, 'market_buy')), 'own listing');
  const r = F.refusalOf({ body: { ok: false, verb: 'market_list', error: 'price_below_shop', detail: { floor: 142 } } });
  ok('W5', r.figures && r.figures.floor === 142, 'the floor sits in `detail` on the wire and must reach the words: ' + JSON.stringify(r.figures));
  const top = F.refusalOf({ body: { ok: false, verb: 'market_list', error: 'too_many_listings', limit: 50 } });
  ok('W5', top.figures && top.figures.limit === 50, 'a cap sits on the answer itself: ' + JSON.stringify(top.figures));

  /* W6 lost answers and keys */
  ok('W6', G.answerLost({ ok: false, error: 'network' }) && G.answerLost({ ok: false, error: 'http_502' }), 'no answer is a lost answer');
  ok('W6', !G.answerLost({ ok: false, error: 'gone' }) && !G.answerLost({ ok: false, error: 'http_404' }) && !G.answerLost({ ok: true }), 'an answer is not lost');
  const sent = [];
  const answers = [{ ok: true, body: { ok: false, error: 'settle_first' } }, { ok: true, body: { ok: true } }];
  const link = C.catchUpLink({ rpc: async () => ({}), accrue: async (b) => { sent.push(b.intentId); return answers.shift(); } }, { hunting: () => true, catchUp: async () => {} });
  await link.accrue({ verb: 'market_buy', intentId: 'k1', market: {} });
  ok('W6', sent.length === 2 && sent[0] === 'k1' && sent[1] === 'k1', 'the catch-up retry changed a market gesture\'s key: ' + JSON.stringify(sent));
  const sent2 = [];
  const a2 = [{ ok: true, body: { ok: false, error: 'settle_first' } }, { ok: true, body: { ok: true } }];
  const link2 = C.catchUpLink({ rpc: async () => ({}), accrue: async (b) => { sent2.push(b.intentId); return a2.shift(); } }, { hunting: () => true, catchUp: async () => {} });
  await link2.accrue({ verb: 'shop_buy', intentId: 'k1' });
  ok('W6', sent2.length === 2 && sent2[1] !== 'k1', 'other verbs keep their rule: a new key on the retry');
  let calls = 0;
  const q = await I.marketCancel({ characters: () => [] }, { status: 'ready', edgeIntent: async (v, f, rd, k) => { calls++; ok('W6', k === 'kk', 'the caller\'s key is the one sent'); return calls < 2 ? { ok: false, error: 'version_conflict' } : { ok: true }; } }, 'id', 'kk');
  ok('W6', q.ok === true && calls === 2, 'version_conflict is retried quietly under the same key');

  /* W7 notices */
  const T0 = Date.parse('2026-10-31T10:00:00Z');
  const at = (m) => new Date(T0 + m * 60000).toISOString();
  const hist = [
    { what: 'sold', item_id: 'coal', qty: 2, gold: 24, each: 13, at: at(3) },
    { what: 'listed', item_id: 'coal', qty: -5, gold: -1, each: 13, at: at(2) },
    { what: 'sold', item_id: 'coal', qty: 1, gold: 12, each: 13, at: at(1) },
    { what: 'returned', item_id: 'coal', qty: 2, gold: 0, at: at(4) },
    { what: 'sold', item_id: 'coal', qty: 1, gold: 12, each: 13, at: at(-5) },
  ];
  const n = N.noticesSince(hist, T0);
  ok('W7', n.rows.length === 3 && n.newest === T0 + 4 * 60000, 'only sold and returned, newer than the last told: ' + n.rows.length);
  ok('W7', N.noticesSince(hist, T0 + 4 * 60000).rows.length === 0, 'nothing is told twice');
  const away = N.noticeLines(n.rows, true);
  ok('W7', /^The Weighhouse sold 2 lots for 39 gp while you were away\. Received: 36 gp$/.test(away[0].text), 'the away line says what the seller received: ' + away[0].text);
  ok('W7', /^2 Coal unsold\. Returned to Storage$/.test(away[1].text), 'the return: ' + away[1].text);
  const one = N.noticeLines(n.rows.filter((x) => x.qty === 2 && x.what === 'sold'), false);
  ok('W7', /^The Weighhouse sold 2 Coal for 26 gp\. Received: 24 gp$/.test(one[0].text), 'one sale online: ' + one[0].text);
  /* what else happens without a press (1804-market-word-push.sql): a Wanted met, goods home, a Wanted that ran out; one line a kind, and a
     purchase the player pressed is none */
  const news = (...list) => N.noticeLines(N.noticesSince(list.map((r, i) => ({ item_id: 'coal', qty: 1, gold: 0, at: at(5 + i), ...r })), T0).rows, false).map((l) => l.text);
  const met = { what: 'bought', via: 'list', wanted: 'w1', qty: 2, each: 13, gold: -26 }, back = { what: 'returned', reason: 'expired' }, ran = { ...back, wanted: 'w1', qty: 4, gold: 52 };
  const rare = { base: 'steel_helm', slot: 'head', rarity: 'rare', traits: [{ id: 'first_rank', rank: 1 }] }, helm = { item_id: 'steel_helm', piece: rare };
  const sale = { what: 'sold', qty: 2, each: 13, gold: 24 }, no = { what: 'declined', reason: 'declined', qty: 3 };
  for (const [say, want, ...list] of [
    ['a purchase the player pressed', '', { ...met, via: undefined }, { ...met, via: 'want' }],
    ['a sale into a Wanted the seller pressed, by List and by Dispatch', '', { ...sale, via: 'list' }, { ...sale, via: 'dispatch' }],
    ['a sale to a Wanted that found the listing', 'The Weighhouse sold 2 Coal for 26 gp. Received: 24 gp', { ...sale, via: 'want' }],
    ['one buyer taking two listings of one item', 'The Weighhouse sold 5 Coal for 68 gp. Received: 63 gp', sale, { ...sale, qty: 3, each: 14, gold: 39 }],
    ['two items sold at once', 'The Weighhouse sold 2 lots for 926 gp. Received: 888 gp', sale, { ...sale, ...helm, qty: 1, each: 900, gold: 864 }],
    ['a declined offer', 'Offer declined: 3 Coal. Returned to Storage', no],
    ['two declined offers of one item', 'Offer declined: 4 Coal. Returned to Storage', no, { ...no, qty: 1 }],
    ['two declined offers', '2 offers declined, goods returned', no, { ...no, item_id: 'iron_ore' }],
    ['a Wanted met', 'Wanted listing: 2 Coal bought for 26 gp. Sent to Storage', met],
    ['one Wanted met twice in a moment, once by Dispatch', 'Wanted listing: 5 Coal bought for 65 gp. Sent to Storage', met, { ...met, via: 'dispatch', qty: 3, gold: -39 }],
    ['a Rare Wanted met', 'Wanted listing: Rare Steel Helm bought for 900 gp. Sent to Rares', { ...met, ...helm, qty: 1, each: 900, gold: -900 }],
    ['two Wanted met', 'Wanted listings: 2 lots bought for 926 gp', met, { ...met, ...helm, qty: 1, each: 900, gold: -900 }],
    ['two listings home at once', '2 listings unsold, goods returned', back, { ...back, ...helm }],
    ['two listings of one item home at once', '3 Coal unsold. Returned to Storage', back, { ...back, qty: 2 }],
    ['a Wanted that ran out', 'Wanted listing expired: 4 Coal. Returned: 52 gp', ran],
    ['a Wanted for any Rare helmet that ran out', '1 Wanted listing expired. Returned: 900 gp', { ...ran, item_id: null, crit: { rarity: 'rare', slot: 'head' }, gold: 900 }],
    ['goods home and two Wanted that ran out', '1 Coal unsold. Returned to Storage|2 Wanted listings expired. Returned: 104 gp', back, ran, ran],
  ]) ok('W7', news(...list).join('|') === want, say + ' reads ' + JSON.stringify(news(...list)));
  const ended = M.historyWords(N.historyRowOf({ ...ran, item_id: 'coal', at: at(5) }), T0).line;
  ok('W7', ended === 'Wanted listing expired: 4 Coal. Returned: 52 gp', 'History says of a Wanted that ran out: ' + ended);
  const put = M.historyWords(N.historyRowOf({ what: 'wanted', wanted: 'w1', item_id: 'coal', qty: 12, gold: -133, fee: 1, at: at(5) }), T0).line;
  ok('W7', put === 'Posted a Wanted for 12 Coal, 132 gp reserved, fee 1 gp', 'History says of a Wanted just posted: ' + put);
  const asked = N.historyRowOf({ what: 'wanted', wanted: 'w2', item_id: null, qty: 1, gold: -12120, fee: 120, at: at(5) }), any = asked && M.historyWords(asked, T0, 'Rare Helmet').line;
  ok('W7', any === 'Posted a Wanted for Rare Helmet, 12,000 gp reserved, fee 120 gp', 'History says of a Wanted for any Rare helmet: ' + any);
  const sales = [M.soldWords([{ low: 9, high: 9, qty: 14 }], 9), M.soldWords([{ low: 9, qty: 1400 }, { low: 8, qty: 2 }], 12)].join('|');
  ok('W7', sales === '14 sold on 1 day at 9 gp each.|1,402 sold on 2 days, from 8 to 12 gp each.', 'thirty days of sales read: ' + sales);

  /* W8 the sample, and no one-press chip from market history */
  const s = M.priceSample({ at: T0, history: [{ day: '2026-10-30', trades: 2 }, { day: '2026-10-01', trades: 9 }] });
  ok('W8', s.sales7d === 2 && s.line === '2 sales this week', 'the week\'s sales only: ' + JSON.stringify(s));
  ok('W8', M.priceSample({ at: T0, history: [{ day: '2026-10-30', trades: 1 }] }).line === '1 sale this week', 'one sale reads as one');
  const sell = readFileSync(join(base, SELL), 'utf8');
  const chips = sell.match(/data-hs-act="ms-chip" data-chip="[a-z]+"/g) || [];
  ok('W8', chips.length === 2 && chips.every((c) => /suggested|last/.test(c)), 'the sheet\'s one-press chips are Suggested and Your last price only: ' + chips.join(' '));
  ok('W8', /lastAsk\(sc, f\.pick\) : sellSuggested\(sc, f\.pick, s, bidOf\(cs, f\.pick\), whole0\(f\.qty\)\)/.test(sell), 'a chip reads the player\'s own price or the catalogue, never the market');

  /* W9 no name crosses */
  const row = M.summaryOf({ item_id: 'coal', seller_name: 'Marlow', seller_user_id: 'u', listable: true, lowest: 3, for_sale: 1 });
  ok('W9', !JSON.stringify(row).includes('Marlow') && !('seller_user_id' in row), 'a stray name would reach the row');
  const ml = M.listingOf({ id: 'x', item_id: 'coal', buyer_name: 'Tessaly', qty: 1, qty_listed: 1, ask_each: 3, fee: 1 });
  ok('W9', !JSON.stringify(ml).includes('Tessaly'), 'a stray name would reach My listings');

  /* W11 a graded ring's Suggested (designer 2026-11-05: "Suggested 260" invited a crafter to sell a 25,000 g piece for 260), clamped as ever */
  /* the parts read from the catalogue (the Shop price moved to K-3's one store ceiling, lane/prices-wage-hours 2026-11-23: a
     typed 3,000 went stale), each part summed here by hand, so a Suggested that falls back to the shared book is still red */
  const { ITEMS: JI } = await import(pathToFileURL(join(base, 'src/data/items.js')).href);
  const { JEWEL_SHOP_PRICE, JEWEL_TIERS } = await import(pathToFileURL(join(base, 'src/data/jewelry.js')).href);
  const plainId = Object.keys(JEWEL_SHOP_PRICE).find((k) => JI[k]), tier = Object.keys(JEWEL_TIERS).find((k) => JI[JEWEL_TIERS[k].gem]);
  const book = Number(JI[plainId].v), shop = JEWEL_SHOP_PRICE[plainId];
  const FINE = 'w11_fine', HALL = 'w11_hallmarked';
  JI[FINE] = { n: 'Planted Fine', v: book, tier: Number(tier), jewelGrade: 'fine', jewelBase: plainId };
  JI[HALL] = { n: 'Planted Hallmarked', v: book, tier: Number(tier), jewelGrade: 'hallmarked', jewelBase: plainId };
  const tierRow = JEWEL_TIERS[tier];
  const hallmarked = shop + tierRow.hallmark.gold + Math.floor(Number(JI[tierRow.gem].v));
  const wide = { floor: 1, ceiling: 10 * hallmarked };
  ok('W11', shop !== book && S.suggested(FINE, wide) === shop, 'a Fine ring suggests ' + S.suggested(FINE, wide) + ", not its plain piece's Shop price " + shop + ' (book ' + book + ')');
  ok('W11', S.suggested(HALL, wide) === hallmarked, 'a Hallmarked ring suggests ' + S.suggested(HALL, wide) + ', not ' + shop + ' + ' + tierRow.hallmark.gold + " + the gem's book = " + hallmarked);
  const low = hallmarked - 100;
  ok('W11', S.suggested(plainId, wide) === book && S.suggested(HALL, { floor: 1, ceiling: low }) === low, 'the plain ring keeps its book, and a ceiling still clamps');

  /* ...and on the Sell sheet never under what the Shop pays, the cut and the fee taken (the 50-party audit, 2026-12-26: 570 for a crate the Shop buys at 570) */
  const keeps = (qty, ask) => M.netLotOf(RULES, qty, ask) - M.feeOf(RULES, qty, ask), sheet = { rules: RULES, sell: { ask: '', qty: '' } };
  for (const qty of [1, 3]) { const a = S.sellSuggested(sheet, plainId, wide, book, qty); ok('W11', keeps(qty, a) >= qty * book && keeps(qty, a - 1) < qty * book, qty + ' the Shop buys at ' + book + ' are suggested at ' + a); }
  ok('W11', S.sellSuggested(sheet, plainId, wide, 1, 1) === book && S.sellSuggested(sheet, plainId, wide, null, 1) === book, 'a Shop that pays little moves the Suggested price');
  ok('W11', S.sellSuggested({ rules: null }, plainId, wide, book, 1) === null && S.sellSuggested(sheet, plainId, { floor: 1, ceiling: book }, book, 1) === book, 'before the fee is read, or at the ceiling, Suggested is ' + S.sellSuggested({ rules: null }, plainId, wide, book, 1));
  S.fillPrice(sheet, plainId, wide, null, book, 3);
  ok('W11', sheet.sell.ask === String(S.sellSuggested(sheet, plainId, wide, book, 3)), 'the sheet opens at ' + sheet.sell.ask);

  /* W12 the Sell sheet's head stays on screen (screen 09 of the jewelry sample: a graded name cut at the top) */
  const css = readFileSync(join(base, 'src/styles/market.css'), 'utf8');
  const head = /\.hw-mk-sell \.hw-mk-head \{([^}]*)\}/.exec(css), name = /\.hw-mk-sell \.hw-mk-name \{([^}]*)\}/.exec(css);
  ok('W12', !!head && /position:\s*sticky/.test(head[1]) && /top:\s*0/.test(head[1]) && /background:\s*var\(--/.test(head[1]), "the Sell sheet's head does not hold the top of its scroller with a token fill: " + (head ? head[1] : 'no rule'));
  ok('W12', !!name && /overflow-wrap:\s*anywhere/.test(name[1]) && /font-size:\s*var\(--t-/.test(name[1]), 'a long picked name does not wrap at a token size: ' + (name ? name[1] : 'no rule'));

  /* W13 ONE CLOSED LINE (the designer 2026-11-30, CONFLICTS.md F2): trade, named offers included, opens on day one; Havora's Weighhouse Works
     never gates it, so a closed Market never tells a Works story ("Opens at 250,000 gp"). Off is the server's switch alone. */
  const built = { project: 'weighhouse', total: 125000, goal: 250000, perDay: 78000, finished: false };
  const closedLine = 'Trading paused. Listings are kept.';
  ok('W13', W.blockWords({ closed: true, works: built }) === closedLine && W.blockWords({ closed: true }) === closedLine && W.blockWords({ closed: false }) === '',
    'a closed Market reads ' + JSON.stringify(W.blockWords({ closed: true, works: built })) + ', not the one closed line');

  /* W14 (UI audit 2026-11-18) THE EMPTY BROWSE PAGE SAYS WHAT GOES HERE: open with nothing for sale, how to list; closed, the listings are
     safe and why, never a fund to give to (F2). Never over a search or before the read. */
  const B = await import(pathToFileURL(join(base, 'src/shell/windows/market/browse.js')).href);
  const e = (o) => B.emptyOf({ query: '', closed: false, forSale: null, ...o });
  const shut = e({ closed: true, works: built }) || {};
  ok('W14', shut.kind === 'closed' && !/Works|Opens at/.test(shut.body || ''), 'a closed Market promises a Works opening: ' + JSON.stringify(shut));
  ok('W14', /Listings are kept/.test(shut.body || '') && !/Closed for now/.test(shut.head || ''), 'a switched-off Weighhouse gives no reason: ' + JSON.stringify(shut));
  /* ...in the player's words, never the team's (newcomer audit 2026-12-05: "Security review before launch" on the Market) */
  for (const [k, s] of [['market_closed_body', shut.body || ''], ['market_closed_head', shut.head || ''], ['market_paused_line', W.blockWords({ closed: true })]])
    ok('W14', !/security|review|launch|audit/i.test(s), 'the closed Market tells the player a team note (shop.' + k + '): ' + JSON.stringify(s));
  const open = e({ forSale: [] });
  ok('W14', !!open && open.kind === 'open' && /List items from Inventory or Storage/.test(open.body), 'an open, empty market reads ' + JSON.stringify(open));
  ok('W14', e({ forSale: ['coal'] }) === null && e({ forSale: null }) === null && e({ forSale: [], query: 'coal' }) === null, 'the empty page shows over a list, before the read or over a search');

  /* W15 (audit 2026-11-29b B-10) BUY ASKS FIRST: the first press is a question at the server's asks; only the same plan pressed again buys */
  const plan = { qty: 3, total: 34 };
  ok('W15', B.buyStep({ buyAsk: null, gesture: null }, 'coal', plan) === 'ask', 'one press on Buy spends gold with no confirmation');
  ok('W15', B.buyStep({ buyAsk: { item: 'coal', qty: 3, total: 34 }, gesture: null }, 'coal', plan) === 'go', 'a confirmed plan does not buy');
  ok('W15', B.buyStep({ buyAsk: { item: 'coal', qty: 3, total: 30 }, gesture: null }, 'coal', plan) === 'ask'
    && B.buyStep({ buyAsk: { item: 'iron', qty: 3, total: 34 }, gesture: null }, 'coal', plan) === 'ask', 'a plan whose price or item moved buys on the old confirmation');
  ok('W15', B.buyStep({ buyAsk: null, gesture: { kind: 'buy', item: 'coal' } }, 'coal', plan) === 'go', 'a lost answer retry asks again');

  /* W19 (QoL audit 2026-12-18) CANCEL ASKS FIRST: the fee is never refunded (hr_market_cancel fee_kept) */
  {
    const X = await import(pathToFileURL(join(base, 'src/shell/windows/market/state.js')).href);
    const sc = { msg: '', cancels: new Map() };
    ok('W19', X.cancelWord(sc, 'a') === 'Cancel' && X.cancelAsks(sc, 'a', 'storage', 12) === true, 'one press on Cancel takes the listing down');
    const { t: tt } = await import(pathToFileURL(join(base, 'src/render/player-text.js')).href);
    const { goldWords: gw } = await import(pathToFileURL(join(base, 'src/shell/market-model.js')).href);
    const asked = tt('shop.cancel_ask_fee', { where: tt('shop.to_storage'), fee: gw(12) });
    ok('W19', sc.msg === asked && /Storage/.test(sc.msg) && /\b12\b/.test(sc.msg) && /not refunded/.test(sc.msg), 'the question reads ' + JSON.stringify(sc.msg) + ', not ' + JSON.stringify(asked));
    ok('W19', X.cancelWord(sc, 'a') === 'Cancel Listing' && X.cancelWord(sc, 'b') === 'Cancel', 'the asked row alone reads its answer');
    ok('W19', X.cancelAsks(sc, 'b', 'rares', null) === true && /return to Rares\. The listing fee is not refunded\.$/.test(sc.msg), 'another row asks its own question: ' + sc.msg);
    ok('W19', X.cancelAsks(sc, 'b', 'rares', null) === false, 'the second press does not go');
    X.cancelKey(sc, 'c');
    ok('W19', X.cancelAsks(sc, 'c', 'storage', 5) === false, 'a press whose answer was lost asks again');
  }

  /* W18 (QA 2026-12-17) THE WARNING STANDS IN THE LIST ROW on both Sell sheets: a phone pins that row, and it covered "Below shop price" */
  for (const [what, html] of [['stack', S.sellHtml().split('hw-mk-sellfoot')[1]], ['Rare', SP.sellPiecesHtml().split('hw-mk-pfoot')[1]]]) {
    const row = html.split('hw-mk-do"')[1] || '';
    ok('W18', /hw-mk-warn/.test(row) && /hw-mk-why/.test(row), 'the ' + what + ' sheet says its warning outside the pinned List row');
  }

  /* W16 (audit 2026-11-30 P4-a) A CLOSED MARKET'S SELL ROWS SAY SO: no price read ever comes back, so a row never waits on "Reading the market…" */
  const shutRow = M.sellRowWords(null, 5, 3, true), openRow = M.sellRowWords(null, 5, 3, false);
  /* W17 (QA 2026-12-17, the label sweep dropped the stops) NO TWO LABELS RUN ON: each line holds a dot between what it says */
  const none = M.noneWords({ lastEach: 12, lastAt: 0 }, 2 * 86400000), shutOut = W.blockWords({ locked: true, rules: { minLevel: 10, minSkillLevel: 30 } });
  ok('W17', none === 'No sellers · Last sold 2 days ago for 12 gp each' && M.noneWords({ lastEach: null }, 0) === 'No sellers', 'an item nobody sells reads ' + JSON.stringify(none));
  ok('W17', shutOut === 'Requires Level 10 or a bench skill at 30. You can still browse.', 'an account under the Level reads ' + JSON.stringify(shutOut));
  const { t: t16 } = await import(pathToFileURL(join(base, 'src/render/player-text.js')).href);
  const reading = t16('market.reading_the_market'), shopSays = t16('market.the_shop_pays', { bid: '5' });
  ok('W16', !/paused/i.test(shutRow) && !shutRow.includes(reading) && shutRow.includes(shopSays) && openRow.includes(reading), 'a closed Market Sell row reads ' + JSON.stringify(shutRow));

  /* W10 the residue */
  ok('W10', R.RESIDUE_FIELDS.includes('marketView') && R.RESIDUE_FIELDS.includes('marketSeen'), 'the two fields are not on the allowlist');
  const v = R.sanitizeResidueField('marketView', { cat: 'gear', sort: 'most', deliver: 'bag', source: 'storage', gold: 500, price: 3 });
  ok('W10', JSON.stringify(v) === JSON.stringify({ cat: 'gear', sort: 'most', deliver: 'bag', source: 'storage' }), 'marketView keeps only its own four: ' + JSON.stringify(v));
  ok('W10', Object.keys(R.sanitizeResidueField('marketView', { deliver: 'seller' })).length === 0, 'a junk delivery is dropped');
  ok('W10', R.sanitizeResidueField('marketSeen', 'soon') === 0 && R.sanitizeResidueField('marketSeen', 12) === 12, 'marketSeen is a whole time or nothing');
  const told = R.sanitizeResidueField('marketTold', [9, 'soon', -1, 5, 9, ...Array.from({ length: 80 }, (x, i) => 100 + i)]);
  ok('W10', told.length === R.MARKET_TOLD_MAX && told[told.length - 1] === 179 && R.sanitizeResidueField('marketTold', 'x').length === 0, 'marketTold keeps the newest whole times, bounded: ' + told.length);

  /* W20 (town review 2026-12-23, Market 1) A SALE IS TOLD WHATEVER WAS LISTED AT SIGN-IN: an account with nothing up reads nothing more; a listing
     made later, or only a Rare, is watched once a minute; a sale the open window read first is told too, once. Its own clock, no page. */
  {
    const { mountMarketWatch } = await import(pathToFileURL(join(base, 'src/shell/market-watch.js')).href);
    const RealDate = Date.now; let now = 1000000, reads = 0, answer = { listings: [], pieces: [], history: [] }, tick = null;
    const said = [], residue = {};
    const sold = (at) => ({ what: 'sold', at: new Date(at).toISOString(), item_id: 'coal', qty: 1, gold: 96, each: 100, cut: 4 });
    const cs = { slot: 0, status: 'open', record: { residue }, setResidue: (k, v) => { residue[k] = v; }, load: async () => { loads++; },
      edgeIntent: async () => { reads++; return { ok: true, body: JSON.parse(JSON.stringify(answer)) }; } };
    let loads = 0;
    const account = { viewed: 0, character: () => cs, characters: () => [cs], subscribe: () => () => {} };
    const win = { document: { hidden: false }, setTimeout: (f) => { tick = f; return 1; }, clearTimeout: () => {} };
    const pass = async (ms) => { for (let left = ms; left > 0; left -= 5000) { now += 5000; tick(); await new Promise((r) => setTimeout(r, 0)); } };
    Date.now = () => now;
    try {
      const w = mountMarketWatch(win, account, { say: (c, l) => said.push(l) });
      await pass(180000);
      ok('W20', reads === 1, 'an account with nothing listed read the market ' + reads + ' times in three minutes');
      answer = { listings: [{ id: 'l1' }], pieces: [], history: [] };
      await I.marketMine(cs);                                    // the Market window's own read after List
      reads = 0; await pass(120000);
      ok('W20', reads >= 1 && reads <= 2, 'a listing made after sign-in was read ' + reads + ' times in two minutes (want one a minute)');
      answer = { listings: [], pieces: [{ id: 'p1' }], history: [sold(now)] };
      await pass(60000);
      ok('W20', said.length === 1 && loads === 1 && residue.marketSeen === Date.parse(answer.history[0].at), 'the sale said ' + said.length + ' lines, ' + loads + ' purse reads');
      reads = 0; await pass(120000);
      ok('W20', reads >= 1 && said.length === 1, 'with only a Rare up the market was read ' + reads + ' times and said ' + said.length + ' lines');
      answer = { listings: [], pieces: [], history: [sold(now), answer.history[0]] };
      await I.marketMine(cs); await pass(5000);                  // the window reads the last sale first
      ok('W20', said.length === 2, 'a sale the open window read first was told ' + (said.length - 1) + ' times');
      answer = { listings: [], pieces: [], wanted: [{ id: 'w1' }], history: answer.history };
      await I.marketMine(cs); reads = 0; await pass(120000);
      ok('W20', reads >= 1 && said.length === 2, 'with only a Wanted up the market was read ' + reads + ' times and said ' + said.length + ' lines');
      w.destroy();
    } finally { Date.now = RealDate; }
  }
  await pushedSales(base, ok);
  await keepsUp(base, ok);
  return fails;
}

/* W22: one open Market whose server sells 60 Rares, its clock and the page's focus the test's. */
async function keepsUp(base, ok) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const [ST, CU] = await Promise.all(['src/shell/windows/market/state.js', 'src/shell/windows/market/current.js'].map(imp));
  const RealDate = Date.now; let now = Date.parse('2026-12-27T19:00:00Z'), focus = true;
  const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => setImmediate(done)); };
  const sale = Array.from({ length: 60 }, (_, i) => ({ listing_id: 'aaaaaaaa-0000-4000-8000-' + String(i).padStart(12, '0'), ask: 100 + i, expires_at: '2027-01-02T00:00:00Z', mine: false,
    piece: { base: 'steel_helm', slot: 'helmet', rarity: 'rare', traits: [], il: 40 } }));
  const asks = [], view = { cat: 'pieces' }, cursor = (x) => x.ask + '_' + x.listing_id.replace(/-/g, '');
  const cs = { status: 'open', slot: 0, record: { residue: { marketView: view } }, read: () => null, setResidue() {}, edgeIntent: async (verb, f) => {
    asks.push(verb);
    const from = f.market && f.market.after ? sale.findIndex((x) => cursor(x) === f.market.after) + 1 : 0, rows = sale.slice(from, from + 25), last = rows[rows.length - 1];
    return { ok: true, body: verb === 'market_pieces' ? { ok: true, rules: { enabled: true }, by_trait: { trait: null, min_rank: 1 }, pieces: rows, next: from + 25 < sale.length ? cursor(last) : null }
      : { ok: true, rules: { enabled: true }, items: [], next: null, wants: {}, rares: [] } };
  } };
  const account = { characters: () => [cs], social: { sales: 0 } }, doc = { hidden: false, hasFocus: () => focus }, ctx = { account, doc, refresh: () => {} };
  const sc = ST.marketScratch(cs);
  const paint = async () => { const n = asks.length; CU.keepCurrent(ctx, cs, sc); await settle(); return asks.slice(n).join(); };
  const rows = () => sc.rares.rows.length;
  Date.now = () => now;
  try {
    sc.rules = { enabled: true }; CU.lookedNow(ctx, sc);
    await ST.readRares(ctx, cs, sc); await ST.readRares(ctx, cs, sc, true);
    ok('W22', rows() === 50, 'CONTROL: two pages of Rares are ' + rows() + ' rows');
    now += 30000; ok('W22', (await paint()) === '', 'half a minute after a read the list was asked for again');
    sale.splice(3, 1); now += 31000;
    const first = await paint();
    ok('W22', first === 'market_pieces,market_pieces' && rows() === 50 && !sc.rares.rows.some((x) => x.ask === 103), 'a minute on, a Rare bought by another player: asked ' + first + ', ' + rows() + ' rows, the bought one ' + (sc.rares.rows.some((x) => x.ask === 103) ? 'still for sale' : 'gone'));
    now += 6000; focus = false; await paint(); focus = true;
    ok('W22', (await paint()) !== '', 'back on the page after six seconds, the list was not read again');
    now += 1000; focus = false; await paint(); focus = true;
    ok('W22', (await paint()) === '', 'a glance away of a second read the list again');
    account.social.sales = 1;
    ok('W22', (await paint()) !== '' && (await paint()) === '', 'a sale of the account\'s own goods did not read the list again once');
    /* a question or a press out holds the list still */
    for (const [k, v] of [['rareAsk', { listing: 'x', ask: 1 }], ['pending', true], ['gesture', { kind: 'pbuy' }]]) { const was = sc[k]; now += 70000; sc[k] = v; ok('W22', (await paint()) === '', 'the list moved under ' + k); sc[k] = was; }
    /* only the list on screen */
    view.cat = 'wanted'; const w = await paint(); view.cat = 'all'; now += 70000; const g = await paint(); view.cat = 'pieces';
    ok('W22', w === 'market_wants' && g === 'market_browse', 'Wanted read ' + w + ', the goods ' + g);
    /* left open: ten more minutes, then nothing until a press */
    CU.pressedHere(sc); let n = 0; for (let i = 0; i < 30; i++) { now += 61000; if (await paint()) n += 1; }
    CU.pressedHere(sc); const woke = await paint();
    ok('W22', n === 10 && woke !== '', 'left open for half an hour it was read ' + n + ' times (want 10), and after a press ' + JSON.stringify(woke));
    doc.hidden = true; now += 70000; ok('W22', (await paint()) === '', 'a hidden page read the Market');
  } finally { Date.now = RealDate; }
}

const SELLER = '00000000-0000-4000-8000-0000000000a1';
/* W21's world: one account's server (its purse, listings and history), and as many open devices of it as asked, each the real AccountSession,
   SocialSession, realtime contract and sale watch over one socket the test speaks into. Its own clock: `run(ms)` steps it and every timer due. */
async function pushedSales(base, ok) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const [A, S, RT, W, IS, ST] = await Promise.all(['src/session/account-session.js', 'src/social/social-session.js', 'src/social/realtime.js',
    'src/shell/market-watch.js', 'src/session/item-sections.js', 'src/shell/windows/market/state.js'].map(imp));
  const RealDate = Date.now; let now = Date.parse('2026-12-23T12:00:00Z'), timers = [];
  const setTimer = (fn, ms) => { const t = { fn, at: now + ms }; timers.push(t); return t; }, clearTimer = (t) => { timers = timers.filter((x) => x !== t); };
  const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => setImmediate(done)); };
  const run = async (ms) => {
    for (const end = now + ms; ;) {
      const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) { now = end; break; }
      clearTimer(due); now = Math.max(now, due.at); due.fn(); await settle();
    }
  };
  const db = { gold: 1000, v: 7, listings: [], history: [], mine: 0, loads: 0 };
  const answer = (body) => ({ ok: true, status: 200, closed: false, body });
  const heroOf = (slot) => (slot > 1 ? { ok: false, error: 'no_character' } : withServerLevel({ ok: true, version: 1, now: new Date(now).toISOString(), name: 'Hero ' + slot, skills: {},
    inventory: {}, hero_slots: [0, 1], account: { max_concurrent: 4, hero_slots_max: 4, hero_slot_offer: null }, state: { active_kind: 'idle', gold: db.gold, gold_v: db.v, level_xp: 0 } }));
  const server = {
    rpc: async (name, args) => {
      if (name === 'hr_load') { db.loads++; return answer(heroOf(args.p_slot)); }
      return answer({ ok: false, error: 'unknown' });
    },
    accrue: async (b) => { if (b.verb !== 'market_mine') return answer({ ok: false }); db.mine++; return answer(JSON.parse(JSON.stringify({ ok: true, listings: db.listings, pieces: [], history: db.history, rules: {} }))); },
  };
  /* `saved`: what the first hero's client_state holds as the page loads */
  async function device(saved = {}) {
    const topics = [], said = [], mine = [];   // `mine`: this device's own market reads
    const client = { realtime: { setAuth: () => {}, isConnected: () => false }, removeChannel: () => {},
      channel: (topic) => { const c = { topic, on: (kind, f, fn) => { c[f.event] = fn; return c; }, subscribe: (fn) => { c.status = fn; return c; } }; topics.push(c); return c; } };
    const own = { ...server, rpc: async (name, args) => (name === 'hr_boot' ? answer(bootAnswer(args, (slot) => ({ ...heroOf(slot), client_state: slot ? {} : saved }))) : server.rpc(name, args)), accrue: async (b) => { mine.push(b.verb); return server.accrue(b); } };
    const account = new A.AccountSession({ auth: { userId: () => SELLER, token: () => 'jwt', signOut: async () => {} }, server: own, tab: null, channel: null, timers: { setTimer, clearTimer, setInterval: () => 0, clearInterval: () => {}, now: () => now },
      social: (acc) => new S.SocialSession({ account: acc, realtime: RT.createSocialRealtime(client, () => 'jwt', { fresh: async () => 'jwt', delay: () => 1000, setTimer, clearTimer, now: () => now }),
        timers: { setTimer: () => 0, clearTimer: () => {}, now: () => now, later: setTimer } }) });
    const watch = W.mountMarketWatch({ document: { hidden: false }, setTimeout: setTimer, clearTimeout: clearTimer }, account, { say: (cs, l) => said.push(l.text) });
    account.social.prejoin();
    await account.roster(); await account.open(0); await account.open(1); await settle();
    const inbox = () => topics.filter((c) => c.topic === 'chat:inbox:' + SELLER).pop();
    return { account, said, reads: () => mine.filter((v) => v === 'market_mine').length, gold: () => account.characters().map((cs) => IS.goldOf(cs)).join(),
      join: () => { for (const c of topics) if (c.status) c.status('SUBSCRIBED'); }, tell: (m) => inbox() && inbox().market && inbox().market({ payload: m }), end: () => { watch.destroy(); account.social.destroy(); } };
  }
  /* what a sale does on the server: the purse, the history row, and the message the trigger sends */
  const sell = (net, at = now) => {
    db.gold += net; db.v += 1;
    const row = { what: 'sold', at: new Date(at).toISOString(), hero: 0, item_id: 'coal', qty: 1, gold: net, each: net + 4, cut: 4 };
    db.history.unshift(row);
    return { t: 'market', row, gold: db.gold, gold_v: db.v };
  };
  Date.now = () => now;
  const devices = [];
  const held = () => (devices[1].account.character(0).record.residue.marketTold || []).length;   // the told sales the PC still keeps
  try {
    /* the phone was signed in before the PC listed anything: it never saw a listing */
    const phone = await device(); devices.push(phone);
    db.listings = [{ id: 'l1' }];
    const pc = await device(); devices.push(pc);
    phone.join(); pc.join(); await run(65000);
    const quiet = [phone.reads(), pc.reads()], loads = db.loads;
    await run(20000);
    const m = sell(96); phone.tell(m); pc.tell(m);
    ok('W21', phone.gold() === '1096,1096' && pc.gold() === '1096,1096', 'the gold on the phone reads ' + phone.gold() + ', on the PC ' + pc.gold() + ' at the moment of the sale');
    await run(1000);
    ok('W21', phone.said.length === 1 && pc.said.length === 1 && /100 g.*96/.test(phone.said[0]), 'one sale was told ' + phone.said.length + ' times on the device that never saw the listing, ' + pc.said.length + ' on the other: ' + phone.said[0]);
    ok('W21', db.loads === loads && phone.reads() === quiet[0] && pc.reads() === quiet[1], 'telling it read the server: ' + (db.loads - loads) + ' heroes, ' + (phone.reads() - quiet[0]) + ' and ' + (pc.reads() - quiet[1]) + ' market reads');
    /* the message again, and one with an older purse than the page holds */
    pc.tell(m); pc.tell({ ...m, gold: 5, gold_v: 3 }); await run(1000);
    ok('W21', pc.said.length === 1 && pc.gold() === '1096,1096', 'a repeated message was told again (' + pc.said.length + ' lines, gold ' + pc.gold() + ')');
    /* one order takes three lots: the server writes them at one instant */
    for (const x of [sell(10), sell(20), sell(30)]) { phone.tell(x); pc.tell(x); }
    await run(1000);
    ok('W21', pc.said.length === 2 && /sold 3 Coal for 72 .* 60 /.test(pc.said[1]) && pc.gold() === '1156,1156', 'three lots of one moment were told as ' + JSON.stringify(pc.said.slice(1)) + ', gold ' + pc.gold());
    const from = [phone.reads(), pc.reads()]; await run(30 * 60000);
    const asked = [phone.reads() - from[0], pc.reads() - from[1]];
    ok('W21', asked.every((n) => n >= 2 && n <= 4), 'two pages the server tells asked for their market ' + asked + ' times in half an hour (want one in ten minutes each)');
    /* goods came back from an expiry between two reads, and a sale is told after them: the next read says what came back, and not the sale again */
    const calm = pc.said.length; db.history.unshift({ what: 'returned', at: new Date(now).toISOString(), hero: 0, item_id: 'coal', qty: 2, reason: 'expired' });
    await run(60000);
    const after = sell(30); phone.tell(after); pc.tell(after); await run(1000);
    ok('W21', pc.said.length === calm + 1 && / 30/.test(pc.said[calm]), 'a sale after a return was told as ' + JSON.stringify(pc.said.slice(calm)));
    /* the page is loaded again before that read: the sale is not told a third time, what came back is */
    const again = await device(pc.account.character(0).record.residue); again.join(); await run(1000); again.end();
    ok('W21', again.said.length === 1 && !/ 30/.test(again.said[0]), 'loaded again after a sale it was told of, a page said ' + JSON.stringify(again.said));
    await run(10 * 60000);
    ok('W21', pc.said.length === calm + 2 && !/ 30/.test(pc.said[calm + 1]) && phone.said.length === pc.said.length, 'the read after a return and a sale said ' + JSON.stringify(pc.said.slice(calm + 1)) + ' on the PC');
    ok('W21', held() === 0, 'the sales the read covered are still kept: ' + held());
    /* a busy stall: forty sales a few seconds apart are each told once, and one read clears the list */
    const busy = [pc.said.length, pc.reads()];
    for (let i = 0; i < 40; i++) { pc.tell(sell(1)); await run(3000); }
    ok('W21', pc.said.length === busy[0] + 40 && pc.reads() === busy[1] + 1 && held() < 20,
      'forty sales in two minutes: ' + (pc.said.length - busy[0]) + ' notices, ' + (pc.reads() - busy[1]) + ' reads, ' + held() + ' kept');
    /* the socket was down for a sale: it is caught up with soon after it is joined again, the gold too */
    sell(44); await run(1000);
    const before = [phone.said.length, pc.said.length]; phone.join(); pc.join(); await run(65000);
    ok('W21', phone.said.length === before[0] + 1 && pc.said.length === before[1] + 1 && phone.gold() === '1270,1270' && pc.gold() === '1270,1270',
      'a sale missed while the socket was down: ' + (phone.said.length - before[0]) + ' and ' + (pc.said.length - before[1]) + ' notices, gold ' + phone.gold() + ' and ' + pc.gold());
    /* what else happens without a press is told the same way, once on each device: a Wanted met, then two listings home in one sweep */
    const word = (row, gold = 0) => { db.gold += gold; db.v += 1; const x = { at: new Date(now).toISOString(), hero: 0, item_id: 'coal', qty: 1, gold: 0, ...row }; db.history.unshift(x); return { t: 'market', row: x, gold: db.gold, gold_v: db.v }; };
    const was = [phone.said.length, pc.said.length, pc.reads(), db.loads];
    const bought = word({ what: 'bought', via: 'list', wanted: 'w1', qty: 2, each: 5, gold: -10 }); phone.tell(bought); pc.tell(bought); await run(2000);
    ok('W21', phone.said.length === was[0] + 1 && pc.said.length === was[1] + 1 && /2 Coal bought for 10 /.test(pc.said[was[1]]) && pc.reads() === was[2] && db.loads > was[3],
      'a Wanted met was told as ' + JSON.stringify(pc.said.slice(was[1])) + ', ' + (pc.reads() - was[2]) + ' market reads, ' + (db.loads - was[3]) + ' hero reads for the goods');
    for (const x of [word({ what: 'returned', reason: 'expired' }), word({ what: 'returned', reason: 'expired', qty: 3 })]) { phone.tell(x); pc.tell(x); }
    await run(11 * 60000);
    ok('W21', pc.said.length === was[1] + 2 && phone.said.length === was[0] + 2 && /^4 Coal unsold/.test(pc.said[was[1] + 1]), 'two listings home in one sweep were told as ' + JSON.stringify(pc.said.slice(was[1] + 1)));
    /* the open Market reads its listings again for a sale, once for a run of them */
    const cs = pc.account.character(0), sc = ST.marketScratch(cs), ctx = { account: pc.account, refresh: () => {}, wm: null };
    sc.fresh = false; ST.patchReads(ctx, cs, sc, null); await settle();
    const open = pc.reads(); ST.patchReads(ctx, cs, sc, null); await settle();
    const still = pc.reads() - open; pc.tell(sell(1)); pc.tell(sell(1, now + 1));
    ST.patchReads(ctx, cs, sc, null); ST.patchReads(ctx, cs, sc, null); await settle();
    ok('W21', still === 0 && pc.reads() - open === 1, 'the open Market read its listings ' + still + ' times with nothing sold and ' + (pc.reads() - open - still) + ' for two sales at once (want 0 and 1)');
  } finally { for (const d of devices) d.end(); Date.now = RealDate; }
}

const MUTANTS = [
  { test: 'W22', file: 'src/shell/windows/market/current.js', from: 'age >= EVERY_MS * pages && l.n < LOOKS_MAX', to: 'false', why: 'a Rare bought by another player stays for sale until Refresh' },
  { test: 'W22', file: 'src/shell/windows/market/current.js', from: ' && l.n < LOOKS_MAX', to: '', why: 'a Market left open asks all day' },
  { test: 'W22', file: 'src/shell/windows/market/current.js', from: 'back && age >= BACK_MS * pages', to: 'false', why: 'coming back to the page shows the old list' },
  { test: 'W22', file: 'src/shell/windows/market/current.js', from: 'sales === l.sales && ', to: '', why: 'the seller\'s own list keeps what it sold' },
  { test: 'W22', file: 'src/shell/windows/market/current.js', from: ' || asked(sc)', to: '', why: 'the list moves under a purchase' },
  { test: 'W22', file: 'src/shell/windows/market/state.js', from: 'while (next && had.length < keep)', to: 'while (false)', why: 'the rows More brought leave at each read' },
  { test: 'W2', file: MODEL, from: 'netLotOf(rules, qty, ask) - feeOf(rules, qty, ask);\n  return left', to: 'netLotOf(rules, qty, ask);\n  return left', why: 'the shop warning leaves the listing fee out' },
  { test: 'W21', file: 'src/social/social-session.js', from: "    if (sale.purse && typeof this._account.tellPurse === 'function') this._account.tellPurse(sale.purse);\n", to: '', why: 'the gold of a sale waits for the next read' },
  { test: 'W21', file: 'src/social/social-session.js', from: 'this._account.tellPurse(sale.purse);', to: '{ this._account._purse = null; this._account.tellPurse(sale.purse); }', why: 'an older purse takes the gold back' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: 'waiting.push(sale.row);', to: '', why: 'a sale is told a minute later, and never on the device that did not list it' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: 'setTimeout(sayGathered, GATHER_MS)', to: 'setTimeout(sayGathered, 0)', why: 'lots of one moment: only the first is told', extra: ['tell(cs, waiting.splice(0));', 'tell(cs, waiting.splice(0, 1));'] },
  { test: 'W21', file: 'src/shell/market-watch.js', from: 'social && social.hearsSales && !missed ? TOLD_EVERY_MS : EVERY_MS', to: 'EVERY_MS', why: 'every seller still asks once a minute' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: '    open = Math.max(open, 1);', to: '', why: 'the device that never saw the listing never learns of a sale its socket missed' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: 'if (!sale) { missed = true; return; }', to: 'if (!sale) return;', why: 'a sale the socket missed waits ten minutes' },
  { test: 'W21', file: 'src/shell/windows/market/state.js', from: '  if (sold) readMine(ctx, cs, sc);\n', to: '', why: 'the open Market keeps the sold listing' },
  { test: 'W21', file: 'src/shell/windows/market/state.js', from: '  if (sold) sc.sales = sales;\n', to: '', why: 'the open Market reads on every paint after a sale' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: "    const { rows } = tell(cs, waiting.splice(0));", to: "    const { rows, newest } = tell(cs, waiting.splice(0)); cs.setResidue('marketSeen', newest);", why: 'goods back from an expiry are never said when a sale is told after them' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: "    cs.setResidue('marketTold', kept);\n", to: '', why: 'the next read says a sale again that was told as it happened' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: "      if (later.length < toldOf(c).length) c.setResidue('marketTold', later);\n", to: '', why: 'the told sales pile up until the oldest are said again' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: '    if (new Set(kept).size > MARKET_TOLD_MAX / 2) check();', to: '', why: 'a busy seller fills the list and is told of old sales again' },
  { test: 'W20', file: 'src/shell/market-watch.js', from: ' + lengthOf(body.wanted)', to: '', why: 'an account with only a Wanted up is never told that it was met while the socket was down' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: "    if (rows.some((r) => r.what !== 'sold' || r.piece)) cs.load();", to: '', why: 'the goods a Wanted bought are not in Storage until the next read' },
  { test: 'W21', file: 'src/shell/market-watch.js', from: 'since.filter((r) => !before.includes(r.at))', to: "since.filter((r) => r.what !== 'sold' || !before.includes(r.at))", why: 'the next read says again what an expiry sent home' },
  { test: 'W7', file: 'src/shell/market-news.js', from: "h.what === 'sold' ? !MET.includes(h.via) : ", to: "h.what === 'sold' || ", why: 'a sale the seller just pressed is told again' },
  { test: 'W7', file: 'src/shell/market-news.js', from: " || h.what === 'declined'", to: '', why: 'a declined offer is never said' },
  { test: 'W7', file: 'src/shell/market-news.js', from: 'list.length === 1 || list.every((r) => !r.piece && r.item === list[0].item)', to: 'list.length === 1', why: 'one buyer taking two listings reads as 2 lots' },
  { test: 'W7', file: 'src/shell/market-news.js', from: " || (h.what === 'bought' && MET.includes(h.via))", to: '', why: 'a Wanted met is never said' },
  { test: 'W7', file: 'src/shell/market-news.js', from: "h.what === 'bought' && MET.includes(h.via)", to: "h.what === 'bought'", why: 'a player is told of a purchase they just pressed' },
  { test: 'W7', file: 'src/shell/market-news.js', from: 'goods = back.filter((r) => !r.isWanted), held = back.filter((r) => r.isWanted)', to: 'goods = back, held = []', why: 'a Wanted that ran out is told as goods unsold' },
  { test: 'W7', file: 'src/shell/market-news.js', from: 'if (item === null && !isWanted) return null;', to: 'if (item === null) return null;', why: 'a Rare Wanted that ran out is never said' },
  { test: 'W7', file: 'src/shell/market-model.js', from: "    wanted: t('market.want_posted'", to: "    posted: t('market.want_posted'", why: 'History lists a Wanted as bare goods, as if bought' },
  { test: 'W7', file: 'src/shell/market-model.js', from: 'return low === top ?', to: 'return low === 0 ?', why: 'one price reads as a range from itself to itself' },
  { test: 'W7', file: 'src/shell/market-model.js', from: "  if (h.isWanted && h.what === 'returned')", to: "  if (false)", why: 'History says a Wanted that ran out was goods unsold' },
  { test: 'W20', file: 'src/shell/market-watch.js', from: 'lengthOf(body.listings) + lengthOf(body.pieces)', to: 'lengthOf(body.listings)', why: 'an account with only Rares up is never told of a sale' },
  { test: 'W20', file: 'src/shell/market-watch.js', from: '    hearNewest();\n    const every', to: '    const every', why: 'a listing made after sign-in is not watched' },
  { test: 'W20', file: 'src/shell/market-watch.js', from: 'if ((open > 0 || !told) && ', to: 'if (', why: 'an account with nothing listed reads the market every minute' },
  { test: 'W20', file: INTENTS, from: 'if (r && r.ok && r.body) MINE.set', to: 'if (false) MINE.set', why: 'the window\'s answer never reaches the watch' },
  { test: 'W19', file: 'src/shell/windows/market/state.js', from: 'return !sc.cancels.has(listing) && asksFirst(', to: 'return false && asksFirst(', why: 'Cancel takes the listing down on one press' },
  { test: 'W1', file: MODEL, from: '      if (l.mine) continue;\n      available += l.qty;', to: '      available += l.qty;', why: 'the plan buys your own listing' },
  { test: 'W1', file: MODEL, from: 'total += take * a.each;', to: 'total += take * ASK_LAST;', why: 'the shown total is not the plan\'s' , extra: ['  let left = Math.max(0, Math.floor(want) || 0), qty = 0, total = 0, available = 0;', '  const ASK_LAST = asks.length ? asks[asks.length - 1].each : 0;\n  let left = Math.max(0, Math.floor(want) || 0), qty = 0, total = 0, available = 0;'] },
  { test: 'W2', file: MODEL, from: 'return ask - Math.ceil(ask * rules.cutBp / 10000);', to: 'return ask - Math.floor(ask * rules.cutBp / 10000);', why: 'the cut rounds down, so the sheet promises more than the server pays' },
  { test: 'W2', file: MODEL, from: 'return Math.max(rules.feeMin, Math.ceil(qty * ask * rules.feeBp / 10000));', to: 'return Math.floor(qty * ask * rules.feeBp / 10000);', why: 'the sheet shows a smaller fee than the server takes' },
  { test: 'W3', file: MODEL, from: '    left -= take * a.each;\n', to: '', why: 'Most I can afford never spends the purse it counts' },
  { test: 'W4', file: MODEL, from: ' && !ITEMS[id].premium && !isShutItem(id));', to: ' && !isShutItem(id));', why: 'the bond is offered in a search' },
  { test: 'W5', file: WORDS, from: "floor: whole(f.floor)", to: "floor: whole(f.ceiling)", why: 'the refusal names the wrong number' },
  { test: 'W5', file: REFUSAL, from: 'const v = n(b[k]) !== null ? b[k] : d[k];', to: 'const v = b[k];', why: 'a number one level down never reaches the words' },
  { test: 'W6', file: GESTURE, from: "r.error === 'network' || ", to: '', why: 'a dropped connection reads as a refusal, so the next press is a NEW gesture and buys twice' },
  { test: 'W6', file: CATCH, from: "if (/^market_/.test(String(body.verb))) return server.accrue(body); ", to: '', why: 'the catch-up retry takes a key the window never saw' },
  { test: 'W7', file: NEWS, from: 'h.at > seenAt && ', to: '', why: 'every old sale is told again' },
  { test: 'W11', file: SELL, from: 'const even = Math.max(book, evenListAsk(sc.rules, Math.max(1, qty || 0), pays));', to: 'const even = book;', why: 'Suggested pays less than the Shop' },
  { test: 'W8', file: SELL, from: "el.getAttribute('data-chip') === 'last' ? lastAsk(sc, f.pick) : sellSuggested(", to: "el.getAttribute('data-chip') === 'last' ? s.lastEach : sellSuggested(", why: 'one press prices a good from a number a wash pair can print' },
  { test: 'W9', file: MODEL, from: "return { id: raw.item_id, listable: raw.listable === true,", to: "return { ...raw, id: raw.item_id, listable: raw.listable === true,", why: 'the row keeps whatever the read carried' },
  { test: 'W11', file: SELL, from: 'const book = jewelSuggestedAsk(id, ITEMS) ?? (ITEMS[id] && Number(ITEMS[id].v));', to: 'const book = ITEMS[id] && Number(ITEMS[id].v);', why: 'a Hallmarked ring suggests its 260 book' },
  { test: 'W12', file: 'src/styles/market.css', from: '.hw-mk-sell .hw-mk-head { position: sticky; top: 0; z-index: 1; background: var(--fill-1); }', to: '', why: 'the price field scrolls the picked name out of sight' },
  { test: 'W13', file: 'src/shell/windows/market/index.js', from: "  if (sc.closed) return t('shop.market_paused_line');", to: '  if (false) return null;', why: 'a closed Market says nothing, or a story the server does not hold' },
  { test: 'W17', file: MODEL, from: "' · ' + t('market.last_sold_for_each'", to: "' ' + t('market.last_sold_for_each'", why: 'two labels run on with nothing between them' },
  { test: 'W17', file: 'src/data/text/market.js', from: "'{minLevel}. You can still browse.'", to: "'{minLevel} You can still browse.'", why: 'the locked line runs on' },
  { test: 'W18', file: SELL, from: '<div class="hw-mk-do"><p class="hs-note hw-mk-warn"></p><p class="hw-why hw-mk-why"></p>', to: '<p class="hs-note hw-mk-warn"></p><p class="hw-why hw-mk-why"></p><div class="hw-mk-do">', why: 'the stack warning sits under a phone\'s List row' },
  { test: 'W18', file: 'src/shell/windows/market/sell-pieces.js', from: '<div class="hw-mk-do"><p class="hs-note hw-mk-warn"></p><p class="hw-why hw-mk-why"></p>', to: '<p class="hs-note hw-mk-warn"></p><p class="hw-why hw-mk-why"></p><div class="hw-mk-do">', why: 'the Rare warning sits under a phone\'s List row' },
  { test: 'W16', file: MODEL, from: "  if (closed === true && !s) return '×' + whole(qty) + (shop ? '.' + shop : '');\n", to: '', why: 'a closed Market Sell rows wait on a read that never comes' },
  { test: 'W15', file: 'src/shell/windows/market/browse.js', from: "plan.qty > 0 ? 'go' : 'ask'", to: "'go'", why: 'a Market buy goes through on one press (audit B-10)' },
  { test: 'W15', file: 'src/shell/windows/market/browse.js', from: 'a.total === plan.total && ', to: '', why: 'a moved price buys on the old confirmation' },
  { test: 'W14', file: 'src/shell/windows/market/browse.js', from: "  return sc.forSale !== null && !sc.forSale.length ? {", to: '  return false ? {', why: 'an open market with nothing for sale shows an empty list' },
  { test: 'W14', file: 'src/shell/windows/market/browse.js', from: "body: t('shop.market_closed_body') }", to: "body: 'Opens at 250,000 gp · Give at Havora > Works' }", why: 'a closed Market promises the Works opens it (F2)' },
  { test: 'W10', file: 'src/session/residue.js', from: "  if (v.deliver === 'storage' || v.deliver === 'bag') out.deliver = v.deliver;", to: '  if (v.deliver) out.deliver = v.deliver;', why: 'a junk delivery survives' },
];

async function selftest() {
  const tmp = mkdtempSync(join(tmpdir(), 'market-window-'));
  let caught = 0;
  try {
    for (const m of MUTANTS) {
      const base = join(tmp, String(caught) + '-' + m.test);
      const skip = new Set(['vendor'].map((d) => join(ROOT, 'src', d)));
      mkdirSync(join(base, 'src'), { recursive: true });
      cpSync(join(ROOT, 'src'), join(base, 'src'), { recursive: true, filter: (s) => !skip.has(s) });
      const p = join(base, m.file);
      let src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
      if (!src.includes(m.from)) throw new Error('selftest: anchor for ' + m.test + ' not found in ' + m.file);
      src = src.replace(m.from, () => m.to);
      if (m.extra && !src.includes(m.extra[0])) throw new Error('selftest: the second anchor for ' + m.test + ' not found in ' + m.file);
      if (m.extra) src = src.replace(m.extra[0], () => m.extra[1]);
      writeFileSync(p, src);
      const fails = await runTests(await load(base));
      if (!fails.some((f) => f.startsWith(m.test + ' '))) { console.error('  MISSED: ' + m.test + ' stayed green: ' + m.why); process.exit(1); }
      caught++;
      console.log('  caught  ' + m.test + '  ' + m.why);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log('market-window selftest: ' + caught + '/' + MUTANTS.length + ' planted defects caught');
}

if (process.argv.includes('--selftest')) {
  const clean = await runTests(await load(ROOT));
  if (clean.length) { console.error('market-window selftest: the CLEAN arm is red\n  ' + clean.join('\n  ')); process.exit(1); }
  await selftest();
} else {
  const fails = await runTests(await load(ROOT));
  if (fails.length) { console.error('market-window: ' + fails.length + ' failing\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log('market-window: the plan, the fee and cut, the refusal words, the gesture\'s key, the notices and the price sample hold');
}
