#!/usr/bin/env node
// mutant-rule-functions: checks pure
// mutant-runner-functions: main
// ════════════════════════════════════════════════════════════════════════
// tests/market-wanted-window.mjs — WANTED ON THE WEIGHHOUSE, PLAYED IN THE PAGE: A NEED MEETS A SELLER (market release 1, 2026-12-20).
//
//   node tests/market-wanted-window.mjs                 the rules
//   node tests/market-wanted-window.mjs --pure          the pure rules alone (no browser)
//   node tests/market-wanted-window.mjs --mutate        every planted defect must turn a NAMED rule red
//   node tests/market-wanted-window.mjs --shots <dir>   also write the visual-gate screenshots (1440x900 and 922x423)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-63 | Wanted on the Weighhouse - post, fill at once, rest, cancel, sell into a bid, the demand tags and Dispatch's line
// ci-run: node tests/market-wanted-window.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-wanted-window.mjs --mutate
//
// mutant-anchors: src/shell/windows/market/wanted.js src/shell/windows/market/browse.js src/shell/windows/market/sell.js src/shell/market-demand.js src/shell/market-wanted.js
// mutant-writes-tree: no — page mutants are served overrides (tests/_alpha-windows.mjs pageRun)
//
// The real play.html on the alpha windows' harness (tests/_alpha-windows.mjs), the hero in town at Level 7, one stub book of Wanted
// orders answered the way the contract of market release 1 says hr-accrue answers (a write: the envelope with `wanted`, `canceled` or
// `sold_now`; a read: the server's rows, other accounts' orders only). The server half is the server lane's own tests.
//   MW-PURE    the words: the bids line, the nobody page, a Wanted's line in My listings, the place and cancel answers, sold_now, the tip's line,
//              Dispatch's to_players line (the shop's would-have only when its bid makes it exact); the edge body carries the five verbs
//   MW-EMPTY   an item nobody sells leads "Nobody is selling Shortbows yet." with the Wanted form as its next step (no Buy); the form shows
//              the gold held and the fee before the press; ONE market_want_place {item, qty, max_each} with a key; a Wanted that rests says
//              the gold held
//   MW-FILL    an item for sale shows its bids line; Post a Wanted swaps Buy for the form; a Wanted that fills at once says what it bought
//              and what still waits
//   MW-MINE    My listings holds each Wanted on one line ("Buying 1 of 3 Shortbows, up to 400 each. 7 days left.") with Cancel; ONE
//              market_want_cancel; the refunded gold is said
//   MW-PIECE   Rares' Post a Wanted for a piece: a slot, up to three Traits, the lowest rank, a price; ONE market_want_piece_place
//   MW-SELL    Sell on a stack with bids leads "A player wants this for 90 each. The shop pays 7.", its price starts at the bid, and a list
//              answered with sold_now says "Sold 3 to players for 270."
//   MW-TAGS    the bag's and Storage's tips say "Wanted 90 gp each" beside the shop's "Sell Price 7 gp each"; ONE market_wants an opening, none on a repaint
//   MW-SHUT    a market the server said is closed (market_mine's rules, enabled false) is never asked what players want: the bag opens
//              with no market_wants (local-world smoke, set v0.3.36: every bag opening on a closed market was a 409 in the console)
//              and none on a reopening inside the minute
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { pageRun, plain, mutate, shardPlan, wait, openWin, sent, clone, reloadAndPlay } from './_alpha-windows.mjs';
import { ROOT } from './_client-harness.mjs';
import { planted } from './_pure-guard.mjs';
import { DROP_HOURS } from '../src/data/drop-hours.js';

const RULES = { enabled: true, fee_bp: 100, fee_min: 1, cut_bp: 400, ttl_h: 168, max_listings: 50, max_lists_per_day: 200, max_spend_per_day: 2000000,
  max_proceeds_per_day: 2000000, ceiling_mult: 100, ceiling_min: 1000, min_level: 5, min_skill_level: 30 };
const OTHER = 'bbbbbbbb-0000-4000-8000-000000000001';
const W = '[data-hs-win="market"] ';
const summary = (id) => ({ item_id: id, listable: true, floor: 1, ceiling: 100000, lowest: id === 'wolf_pelt' ? 50 : null, for_sale: id === 'wolf_pelt' ? 2 : 0,
  last_each: null, last_at: null, typical_7d: null, volume_7d: 0 });
const inTown = (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 50000 });
  e.bank = { slime_gel: 4 };
};

/** ONE STUB BOOK, answered as the contract says hr-accrue answers market release 1. */
function marketStub(book, s, rules = RULES) {
  const later = () => new Date(Date.now() + 168 * 3600000 - 60000).toISOString();
  const write = (verb, extra) => Object.assign({ ok: true, accrued: true, verb }, s.next(), extra);
  return (body) => {
    const m = body.market || {};
    if (!body.verb) return Object.assign({ accrued: true }, s.next());
    book.verbs.push(body.verb);
    if (body.verb === 'market_browse') return { ok: true, rules: RULES, next: null, items: (m.items || ['wolf_pelt']).map(summary) };
    if (body.verb === 'market_item') {
      const pelt = m.item === 'wolf_pelt';
      return { ok: true, rules: RULES, item: summary(m.item), history: [], recent: [],
        asks: pelt ? [{ each: 50, qty: 2, listings: [{ id: OTHER, qty: 2, mine: false }] }] : [],
        bids: pelt ? { orders: 2, qty: 5, best_each: 90, best_qty: 1 } : { orders: 0, qty: 0, best_each: null } };
    }
    if (body.verb === 'market_mine') return { ok: true, rules, locked: false, listings: [], pieces: [], history: [], today: {}, wanted: book.wanted.slice(), max_wanted: 20 };
    if (!rules.enabled && /^market_(piece_)?wants$/.test(body.verb)) return { ok: false, verb: body.verb, error: 'market_closed' };
    if (body.verb === 'market_wants') return { ok: true, wants: Object.fromEntries((m.items || []).filter((id) => id === 'wolf_pelt' || id === 'slime_gel').map((id) => [id, { best_each: 90, qty: 5, orders: 2 }])) };
    if (body.verb === 'market_piece_wants') return { ok: true, wants: {} };
    if (body.verb === 'market_want_place') {
      /* it fills at once against the listing at 50 when it pays that much; the rest waits with its gold held */
      const fill = m.item === 'wolf_pelt' && m.max_each >= 50 ? Math.min(2, m.qty) : 0;
      const w = { id: 'cccccccc-0000-4000-8000-00000000000' + book.wanted.length, kind: 'item', item_id: m.item, crit: null, qty_wanted: m.qty, qty_left: m.qty - fill,
        max_each: m.max_each, held: (m.qty - fill) * m.max_each, fee: Math.max(1, Math.ceil(m.qty * m.max_each / 100)),
        posted_at: new Date().toISOString(), expires_at: later() };
      if (w.qty_left) book.wanted.push(w);
      /* as 1457-market-wanted.sql answers: a Wanted that filled whole never rested (no id), and what filled is `bought_now` */
      return write(body.verb, Object.assign({ wanted: w.qty_left ? w : Object.assign({}, w, { id: null, expires_at: null }) }, fill ? { bought_now: { qty: fill, gross: fill * 50, fills: 1 } } : {}));
    }
    if (body.verb === 'market_want_piece_place') {
      const w = { id: 'cccccccc-0000-4000-8000-0000000000f' + book.wanted.length, kind: 'piece', item_id: null, crit: { slot: m.slot, traits: m.traits, min_rank: m.min_rank, rarity: m.rarity },
        qty_wanted: 1, qty_left: 1, max_each: m.max, held: m.max, fee: Math.ceil(m.max / 100), posted_at: new Date().toISOString(), expires_at: later() };
      book.wanted.push(w);
      return write(body.verb, { wanted: w });
    }
    if (body.verb === 'market_want_cancel') {
      const i = book.wanted.findIndex((w) => w.id === m.wanted);
      if (i < 0) return { ok: false, verb: body.verb, error: 'gone' };
      const [w] = book.wanted.splice(i, 1);
      return write(body.verb, { cancelled: { wanted_id: w.id, refunded: w.held } });
    }
    if (body.verb === 'market_list') {
      /* the bids take what they want at their price: 3 pelts at 90 */
      const qty = Math.min(3, m.qty);
      return write(body.verb, { receipt: { listing_id: 'dddddddd-0000-4000-8000-000000000001', fee: 3 }, sold_now: { qty, gross: qty * 90, cut: Math.ceil(qty * 90 * 0.04), net: qty * 90 - Math.ceil(qty * 90 * 0.04) } });
    }
    return Object.assign({ ok: true, accrued: true }, s.next());
  };
}

const textOf = (page, sel) => page.evaluate((x) => { const e = document.querySelector(x); return e ? e.innerText : null; }, sel);
const visible = (page, sel) => page.evaluate((x) => { const e = document.querySelector(x); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);
const bodies = (s, verb) => sent(s, 'hr-accrue', verb).map((c) => c.body);
const msg = (page) => textOf(page, W + '.hw-mk-msg');
async function pickItem(page, id, query) {
  await page.fill(W + '.hw-mk-browse .hw-q', query);
  await wait(page, (i) => !!document.querySelector('[data-hs-act="mk-pick"][data-item="' + i + '"]'), id, 6000);
  await page.click(W + '[data-hs-act="mk-pick"][data-item="' + id + '"]');
}

/* ── THE PURE RULES ──────────────────────────────────────────────────────── */
export async function pure(base = ROOT) {
  const fails = [];
  const ok = (rule, cond, m) => { if (!cond) fails.push(rule + ' ' + m); };
  const u = (p) => pathToFileURL(join(base, p)).href;
  const MW = await import(u('src/shell/market-wanted.js'));
  const MD = await import(u('src/shell/market-demand.js'));
  const LD = await import(u('src/shell/loot-dispatch.js'));
  const EI = await import(u('src/session/edge-intents.js'));
  const now = Date.parse('2026-12-20T10:00:00Z');
  ok('MW-PURE', MW.bidsWords(MW.bidsOf({ orders: 2, qty: 5, best_each: 9000 })) === '2 players want this, up to 9,000 each.', 'the bids line: ' + MW.bidsWords(MW.bidsOf({ orders: 2, qty: 5, best_each: 9000 })));
  ok('MW-PURE', MW.bidsWords(MW.bidsOf({ orders: 1, qty: 1, best_each: 9000 })) === 'A player wants this for 9,000 each.' && MW.bidsOf({ orders: 0, best_each: null }) === null, 'one bid, and none');
  ok('MW-PURE', MW.nobodyWords('shortbow').head === 'Nobody is selling Shortbows yet.', 'the nobody headline: ' + MW.nobodyWords('shortbow').head);
  const w = MW.wantedOf({ id: 'cccccccc-0000-4000-8000-000000000001', kind: 'item', item_id: 'shortbow', qty_wanted: 5, qty_left: 3, max_each: 9000, held: 27000,
    posted_at: '2026-12-20T09:00:00Z', expires_at: new Date(now + 6 * 86400000).toISOString() });
  ok('MW-PURE', MW.wantedLine(w, now) === 'Buying 3 of 5 Shortbows, up to 9,000 each. 6 days left.', 'My listings\' line: ' + MW.wantedLine(w, now));
  const pw = MW.wantedOf({ id: 'cccccccc-0000-4000-8000-000000000002', kind: 'piece', crit: { slot: 'shield', traits: ['last_file'], min_rank: 2, rarity: 'rare' }, qty_wanted: 1, qty_left: 1, max_each: 40000, held: 40000, expires_at: new Date(now + 6 * 86400000).toISOString() });
  ok('MW-PURE', /^Buying a Rare Offhand with Last File at rank II or better, up to 40,000\. 6 days left\.$/.test(MW.wantedLine(pw, now)), 'a piece Wanted\'s line: ' + MW.wantedLine(pw, now));
  /* the answers of 1457-market-wanted.sql as edge-intents.js hands them on: filled whole (no id), filled in part, resting */
  const said = (qtyLeft, boughtNow, more) => MW.placedWords({ wanted: Object.assign({ id: qtyLeft ? 'cccccccc-0000-4000-8000-000000000001' : null, kind: 'item', item_id: 'shortbow', qty_wanted: 5, qty_left: qtyLeft, max_each: 9000, held: qtyLeft * 9000 }, more), ...(boughtNow ? { boughtNow } : {}) });
  ok('MW-PURE', said(0, { qty: 5, gross: 45000, fills: 2 }) === 'Bought 5 Shortbows at once for 45,000 gp.', 'filled at once: ' + said(0, { qty: 5, gross: 45000, fills: 2 }));
  ok('MW-PURE', said(3, { qty: 2, gross: 18000, fills: 1 }) === 'Bought 2 at once for 18,000 gp. The other 3 wait with 27,000 gp held.', 'part filled: ' + said(3, { qty: 2, gross: 18000, fills: 1 }));
  ok('MW-PURE', said(5) === 'Your Wanted is up. 45,000 gp is held until it fills.', 'resting: ' + said(5));
  ok('MW-PURE', /16,372 gp/.test(said(0, { qty: 1, gross: 16372, fills: 1, piece: {} }, { kind: 'piece', item_id: null, qty_wanted: 1 })), 'a Rare Wanted that filled at once does not say what it paid: ' + said(0, { qty: 1, gross: 16372, fills: 1, piece: {} }, { kind: 'piece', item_id: null, qty_wanted: 1 }));
  ok('MW-PURE', MW.canceledWords({ id: 'x', refunded: 27000 }) === 'Wanted taken down. 27,000 gp is back in your purse.', 'the cancel');
  ok('MW-PURE', MW.soldNowWords({ qty: 2, gross: 18000 }, 5, 9000) === 'Sold 2 to players for 18,000. The other 3 are listed at 9,000 each.' && MW.soldNowWords({ qty: 2, gross: 18000 }, 2, 9000) === 'Sold 2 to players for 18,000.', 'sold_now: ' + MW.soldNowWords({ qty: 2, gross: 18000 }, 5, 9000));
  ok('MW-PURE', MW.sellBidWords({ bestEach: 9000 }, 310) === 'A player wants this for 9,000 each. The shop pays 310.', 'the Sell headline');
  ok('MW-PURE', MD.demandWords(9000) === '9,000 gp each', 'the tip\'s Wanted row: ' + MD.demandWords(9000));
  const bids = new Map([['gray_dewclaw', 8]]);
  ok('MW-PURE', LD.dispatchWords({ to_players: { gray_dewclaw: { qty: 12, gold: 1400 } } }, bids) === 'Sold 12 Gray Dewclaws to players for 1,400 gp. The shop would have paid 96 gp.', 'Dispatch: ' + LD.dispatchWords({ to_players: { gray_dewclaw: { qty: 12, gold: 1400 } } }, bids));
  ok('MW-PURE', !/shop would/.test(LD.dispatchWords({ to_players: { gray_dewclaw: { qty: 12, gold: 1400 } } }, new Map())), 'Dispatch guesses a shop price it never saw');
  ok('MW-PURE', /^Stored 2 stacks\. Sold 12 Gray Dewclaws to players/.test(LD.dispatchWords({ stored: { stacks: 2 }, to_players: { gray_dewclaw: { qty: 12, gold: 1400 } } }, null)), 'beside a store: ' + LD.dispatchWords({ stored: { stacks: 2 }, to_players: { gray_dewclaw: { qty: 12, gold: 1400 } } }, null));
  const key = '00000000-0000-4000-8000-000000000000';
  ok('MW-PURE', !!EI.edgeBody(0, 'market_want_place', { market: { item: 'shortbow', qty: 3, max_each: 400 } }, key) && !!EI.edgeBody(0, 'market_want_cancel', { market: { wanted: key } }, key)
    && !!EI.edgeBody(0, 'market_wants', { market: { items: ['shortbow'] } }, key) && !!EI.edgeBody(0, 'market_piece_wants', { market: { pieces: [key] } }, key), 'the edge body refuses a Wanted verb');
  ok('MW-PURE', !EI.edgeBody(0, 'market_want_piece_place', { market: { slot: 'shield', traits: ['a', 'b', 'c', 'd'], min_rank: 1, rarity: 'rare', max: 5 } }, key), 'a piece Wanted names four Traits');
  return fails;
}

/* ── THE PAGE ────────────────────────────────────────────────────────────── */
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, () => pure(), async ({ fails, open, shot, runs }) => {
    /* mutant-rules-start */
    const book = { wanted: [], verbs: [] };
    const A = await open({ mutateEnv: inTown });
    A.s.answer = { 'hr-accrue': marketStub(book, A.s) };
    if (!A.up) { fails.push('MW-EMPTY the town did not mount'); return; }
    const a = A.page;
    if (runs('MW-EMPTY', 'MW-FILL', 'MW-MINE', 'MW-PIECE')) {
      await openWin(a, 'm', 'market');
      await wait(a, (w) => !!document.querySelector(w + '[data-hs-act="mk-pick"][data-item="wolf_pelt"]'), W, 8000);
      /* ── MW-EMPTY ── */
      await pickItem(a, 'shortbow', 'shortbow');
      const lead = await wait(a, (w) => /Nobody is selling Shortbows yet\./.test(document.querySelector(w + '.hw-mk-lead').innerText), W, 6000);
      if (!lead) fails.push('MW-EMPTY an item nobody sells does not lead with its headline: ' + JSON.stringify(await textOf(a, W + '.hw-mk-lead')));
      if (!(await visible(a, W + '.hw-mk-wantfoot')) || await visible(a, W + '.hw-mk-buy')) fails.push('MW-EMPTY the next step is not the Wanted form in Buy\'s place');
      await a.fill('#hw-mk-wqty', '3');
      await a.fill('#hw-mk-weach', '400');
      const terms = await wait(a, () => /1,200 gp is held until it fills, and posting costs 12 gp\./.test(document.querySelector('.hw-mk-wterms').textContent), null, 3000);
      if (!terms) fails.push('MW-EMPTY the form does not say the gold held and the fee before the press: ' + JSON.stringify(await textOf(a, '.hw-mk-wterms')));
      await shot(a, 'wanted-empty-1440x900');
      await a.click(W + '[data-hs-act="mw-post"]');
      await wait(a, (w) => /Your Wanted is up/.test(document.querySelector(w + '.hw-mk-msg').textContent), W, 6000);
      const posts = bodies(A.s, 'market_want_place');
      if (posts.length !== 1 || JSON.stringify(posts[0].market) !== JSON.stringify({ item: 'shortbow', qty: 3, max_each: 400 }) || !/^[0-9a-f-]{36}$/.test(String(posts[0].intentId)))
        fails.push('MW-EMPTY the press did not send ONE market_want_place {item, qty, max_each} with a key: ' + JSON.stringify(posts.map((b) => b.market)));
      if (!/^Your Wanted is up\. 1,200 gp is held until it fills\.$/.test(await msg(a))) fails.push('MW-EMPTY a resting Wanted does not say the gold held: ' + JSON.stringify(await msg(a)));
      await a.waitForTimeout(700);
      await a.evaluate((w) => document.querySelector(w + '[data-hs-act="mw-post"]').click(), W);
      await a.waitForTimeout(700);
      if (bodies(A.s, 'market_want_place').length !== 1) fails.push('MW-EMPTY a second press where Post Wanted was posted another: ' + JSON.stringify(bodies(A.s, 'market_want_place').map((b) => b.market)));
      /* ── MW-FILL ── */
      await pickItem(a, 'wolf_pelt', 'wolf pelt');
      const bidLine = await wait(a, (w) => document.querySelector(w + '.hw-mk-bids').textContent === '2 players want this, up to 90 each.', W, 6000);
      if (!bidLine) fails.push('MW-FILL the item page does not say its bids: ' + JSON.stringify(await textOf(a, W + '.hw-mk-bids')));
      if (!(await visible(a, W + '.hw-mk-buy')) || await visible(a, W + '.hw-mk-wantfoot')) fails.push('MW-FILL an item for sale does not keep Buy');
      await a.click(W + '[data-hs-act="mw-open"]');
      if (!(await wait(a, (w) => getComputedStyle(document.querySelector(w + '.hw-mk-wantfoot')).display !== 'none', W, 3000))) fails.push('MW-FILL Post a Wanted does not open the form');
      await a.fill('#hw-mk-wqty', '3');
      await a.fill('#hw-mk-weach', '60');
      await a.waitForTimeout(150);
      await a.click(W + '[data-hs-act="mw-post"]');
      const filled = await wait(a, (w) => /Bought 2 at once for 100 gp\. The last one waits with 60 gp held\./.test(document.querySelector(w + '.hw-mk-msg').textContent), W, 6000);
      if (!filled) fails.push('MW-FILL a Wanted that fills at once does not say what it bought and what waits: ' + JSON.stringify(await msg(a)));
      /* ── MW-PIECE ── */
      await a.fill(W + '.hw-mk-browse .hw-q', '');
      await a.click(W + '.hw-mk-browse .hw-cat[data-cat="pieces"]');
      await wait(a, (w) => !!document.querySelector(w + '.hw-mk-pwant:not([hidden]) .hw-mk-pwopen'), W, 6000);
      await a.click(W + '[data-hs-act="mw-popen"]');
      await a.selectOption('#hw-mk-pwslot', 'shield');
      /* the rarities the grounds drop, no others (systems audit item 22: a Wanted for one no ground dropped held gold for a piece nobody could bring) */
      const rar = await a.evaluate(() => { const el = document.querySelector('#hw-mk-pwrar'); return { shown: el.getClientRects().length > 0, picks: Array.from(el.options).map((o) => o.value) }; });
      if (!rar.shown || rar.picks.slice().sort().join() !== DROP_HOURS.rolls.slice().sort().join()) fails.push('MW-PIECE the form offers other rarities than the grounds drop: ' + JSON.stringify(rar));
      await wait(a, () => !!document.querySelector('[data-hs-act="mw-ptrait"][data-trait="last_file"]'), null, 3000);
      await a.click('[data-hs-act="mw-ptrait"][data-trait="last_file"]');
      await a.click('[data-hs-act="mw-prank"][data-rank="2"]');
      await a.fill('#hw-mk-pwmax', '40000');
      await a.waitForTimeout(150);
      await shot(a, 'wanted-piece-1440x900');
      await a.click(W + '[data-hs-act="mw-ppost"]');
      await wait(a, (w) => /Your Wanted is up/.test(document.querySelector(w + '.hw-mk-msg').textContent), W, 6000);
      const pp = bodies(A.s, 'market_want_piece_place');
      if (pp.length !== 1 || JSON.stringify(pp[0].market) !== JSON.stringify({ slot: 'shield', traits: ['last_file'], min_rank: 2, rarity: 'rare', max: 40000 }))
        fails.push('MW-PIECE the piece form did not send ONE market_want_piece_place {slot, traits, min_rank, rarity, max}: ' + JSON.stringify(pp.map((b) => b.market)));
      /* ── MW-MINE ── */
      await a.click(W + '.hw-tab[data-tab="mine"]');
      const line = await wait(a, () => /Buying 3 of 3 Shortbows, up to 400 each\. 7 days left\./.test(document.querySelector('.hw-mk-wanted').innerText), null, 6000);
      if (!line) fails.push('MW-MINE My listings does not hold the Wanted on one line: ' + JSON.stringify(await textOf(a, W + '.hw-mk-wanted')));
      if (!/Buying 1 of 3 Wolf Pelts, up to 60 each\./.test((await textOf(a, W + '.hw-mk-wanted')) || '')) fails.push('MW-MINE the part-filled Wanted is not said: ' + JSON.stringify(await textOf(a, W + '.hw-mk-wanted')));
      await shot(a, 'wanted-mine-1440x900');
      const c0 = bodies(A.s, 'market_want_cancel').length;
      await a.evaluate(() => { const li = [...document.querySelectorAll('.hw-mk-wanted li')].find((x) => /Shortbows/.test(x.innerText)); li.querySelector('[data-hs-act="mw-cancel"]').click(); });
      const back = await wait(a, (w) => /^Wanted taken down\. 1,200 gp is back in your purse\.$/.test(document.querySelector(w + '.hw-mk-msg').textContent), W, 6000);
      const cancels = bodies(A.s, 'market_want_cancel').slice(c0);
      if (cancels.length !== 1 || !back) fails.push('MW-MINE Cancel did not send ONE market_want_cancel and say the gold refunded: ' + JSON.stringify([cancels.map((b) => b.market), await msg(a)]));
    }
    /* ── MW-SELL ── */
    if (runs('MW-SELL')) {
      await openWin(a, 'm', 'market');
      await a.click(W + '.hw-tab[data-tab="sell"]');
      await wait(a, () => !!document.querySelector('[data-hs-act="ms-pick"][data-item="wolf_pelt"]'), null, 6000);
      await a.click('[data-hs-act="ms-pick"][data-item="wolf_pelt"]');
      const head = await wait(a, () => document.querySelector('.hw-mk-sbid').textContent === 'A player wants this for 90 each. The shop pays 7.', null, 6000);
      if (!head) fails.push('MW-SELL the sheet does not lead with the bid beside the shop: ' + JSON.stringify(await textOf(a, '.hw-mk-sbid')));
      const ask = await wait(a, () => document.querySelector('#hw-mk-ask').value === '90', null, 3000);
      if (!ask) fails.push('MW-SELL the price does not start at the best bid: ' + JSON.stringify(await a.evaluate(() => document.querySelector('#hw-mk-ask').value)));
      await shot(a, 'wanted-sell-1440x900');
      await a.click('[data-hs-act="ms-list"]');
      const sold = await wait(a, (w) => document.querySelector(w + '.hw-mk-msg').textContent === 'Sold 3 to players for 270.', W, 6000);
      if (!sold) fails.push('MW-SELL a list answered with sold_now does not say the sale: ' + JSON.stringify(await msg(a)));
    }
    /* ── MW-TAGS ── */
    if (runs('MW-TAGS')) {
      const n0 = bodies(A.s, 'market_wants').length;
      await openWin(a, 'b', 'inventory');
      const read = await wait(a, () => !!document.querySelector('.hw-pocket[data-item="wolf_pelt"]'), null, 6000);
      await a.waitForTimeout(600);
      const after = bodies(A.s, 'market_wants').slice(n0);
      if (!read || after.length !== 1 || !(after[0].market.items || []).includes('wolf_pelt')) fails.push('MW-TAGS the bag\'s opening did not read ONE market_wants naming its stacks: ' + JSON.stringify(after.map((b) => b.market)));
      await a.hover('.hw-pocket[data-item="wolf_pelt"]');
      /* the tip's rows (CLAUDE.md §11): the Wanted's price beside the shop's own */
      const tip = await wait(a, () => { const x = (document.querySelector('.hw-tip.is-on') || {}).innerText || ''; return /\bWanted\n90 gp each\b/.test(x) && /\bShop Pays\n7 gp each\b/.test(x); }, null, 3000);
      if (!tip) fails.push('MW-TAGS the bag\'s tip does not say the Wanted beside the shop: ' + JSON.stringify(await textOf(a, '.hw-tip')));
      await shot(a, 'wanted-bag-tip-1440x900');
      await a.hover('.hw-pocket[data-item="rat_tail"]');
      await a.waitForTimeout(300);
      await openWin(a, 'b', 'inventory');
      await a.waitForTimeout(400);
      if (bodies(A.s, 'market_wants').length !== n0 + 1) fails.push('MW-TAGS a repaint or a reopening inside the minute read market_wants again: ' + (bodies(A.s, 'market_wants').length - n0));
      await openWin(a, 't', 'storage');
      await wait(a, () => !!document.querySelector('[data-hs-act="withdraw"][data-item="slime_gel"]'), null, 6000);
      await a.waitForTimeout(600);
      await a.hover('[data-hs-act="withdraw"][data-item="slime_gel"]');
      const stip = await wait(a, () => /\bWanted\n90 gp each\b/.test((document.querySelector('.hw-tip.is-on') || {}).innerText || ''), null, 3000);
      if (!stip) fails.push('MW-TAGS the Storage tip does not say the Wanted: ' + JSON.stringify(await textOf(a, '.hw-tip')));
    }
    const bad = A.errors.filter((x) => !/status of 409/.test(x));
    if (bad.length) fails.push('MW-TAGS the console: ' + bad.slice(0, 3).join(' | '));
    await A.ctx.close();
    /* ── MW-SHUT ── the page's market watch read the rules (market_mine, enabled false) before the bag opened */
    if (runs('MW-SHUT')) {
      const C = await open({ mutateEnv: inTown });
      C.s.answer = { 'hr-accrue': marketStub({ wanted: [], verbs: [] }, C.s, Object.assign({}, RULES, { enabled: false })) };
      if (!C.up) fails.push('MW-SHUT the town did not mount');
      else {
        /* the stub answers closed from here on: a reload signs in again, and the page's market watch reads market_mine at sign-in */
        const m0 = bodies(C.s, 'market_mine').length, w0 = bodies(C.s, 'market_wants').length + bodies(C.s, 'market_piece_wants').length;
        await reloadAndPlay(C.page);
        for (let i = 0; i < 60 && bodies(C.s, 'market_mine').length === m0; i++) await C.page.waitForTimeout(100);
        const told = bodies(C.s, 'market_mine').length > m0;
        await C.page.waitForTimeout(300);
        await openWin(C.page, 'b', 'inventory');
        const read = await wait(C.page, () => !!document.querySelector('.hw-pocket[data-item="wolf_pelt"]'), null, 6000);
        await C.page.waitForTimeout(600);
        const asked = bodies(C.s, 'market_wants').length + bodies(C.s, 'market_piece_wants').length - w0;
        if (!told || !read || asked !== 0) fails.push('MW-SHUT a closed market was asked what players want on the bag\'s opening: ' + JSON.stringify({ told, read, asked }));
      }
      await C.ctx.close();
    }
    /* MW-PHONE: where what is bought goes is read beside Buy, "Post a Wanted" one line under (played at 844x390, 2026-12-23: the pick stood 15 px wide) */
    if (runs('MW-PHONE')) {
      const D = await open({ mutateEnv: inTown, viewport: { width: 844, height: 390 } });
      D.s.answer = { 'hr-accrue': marketStub({ wanted: [], verbs: [] }, D.s) };
      if (!D.up) fails.push('MW-PHONE the world did not mount');
      else {
        await openWin(D.page, 'm', 'market');
        await wait(D.page, (w) => !!document.querySelector(w + '[data-hs-act="mk-pick"]'), W, 8000);
        await pickItem(D.page, 'wolf_pelt', 'wolf');
        await wait(D.page, (w) => { const b = document.querySelector(w + '.hw-mk-do .hw-primary'); return !!b && !b.disabled && b.getClientRects().length > 0; }, W, 6000);
        const at = () => D.page.evaluate((w) => { const r = (q) => { const e = document.querySelector(w + '.hw-mk-do ' + q); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), b: Math.round(b.bottom) }; };
          return { goes: r('.hw-mk-goes select'), buy: r('.hw-primary'), want: r('.hw-mk-wopen'), forget: r('.hw-mk-forget') }; }, W);
        const p = await at();
        if (!p.goes || !p.buy || !p.want || p.goes.w < 90 || Math.abs(p.goes.t - p.buy.t) > 4 || p.want.t < p.buy.b) fails.push('MW-PHONE the page\'s foot stands ' + JSON.stringify(p));
        /* what it is and where it drops are two sentences ("... early smithing Dropped by Sergeant Brill") */
        const lore = await D.page.evaluate((w) => (document.querySelector(w + '.hw-mk-lore') || {}).textContent || '', W);
        if (!/[.!?] Dropped by /.test(lore)) fails.push('MW-PHONE the item\'s words read ' + JSON.stringify(lore));
        await D.page.click(W + '.hw-mk-do .hw-primary');
        await wait(D.page, (w) => { const b = document.querySelector(w + '.hw-mk-do .hw-mk-forget'); return !!b && b.getClientRects().length > 0; }, W, 4000);
        const c = await at();
        if (!c.forget || c.want || Math.abs(c.forget.t - c.buy.t) > 4) fails.push('MW-PHONE the question\'s foot stands ' + JSON.stringify(c));
      }
      await D.ctx.close();
    }
    /* THE PHONE (922x423): the nobody page and its form, read whole on the sheet */
    if (shots && !opts) {
      const P = await open({ mutateEnv: inTown, viewport: { width: 922, height: 423 } });
      P.s.answer = { 'hr-accrue': marketStub({ wanted: clone(book.wanted), verbs: [] }, P.s) };
      if (P.up) {
        await openWin(P.page, 'm', 'market');
        await wait(P.page, (w) => !!document.querySelector(w + '[data-hs-act="mk-pick"]'), W, 8000);
        await pickItem(P.page, 'shortbow', 'shortbow');
        await wait(P.page, (w) => /Nobody is selling/.test(document.querySelector(w + '.hw-mk-lead').innerText), W, 6000);
        await P.page.waitForTimeout(200);
        await shot(P.page, 'wanted-empty-922x423');
        await P.page.evaluate(() => { const b = document.querySelector('[data-hs-win="market"] .hs-win-back, [data-hs-win="market"] [data-hs-act="back"]'); if (b) b.click(); });
        await P.page.waitForTimeout(300);
        await P.page.click(W + '.hw-tab[data-tab="mine"]').catch(() => {});
        await P.page.waitForTimeout(800);
        await shot(P.page, 'wanted-mine-922x423');
      }
      await P.ctx.close();
    }
  });
}

const MUTANTS = [
  ['MW-EMPTY an item nobody sells shows Buy, not the Wanted form', 'src/shell/windows/market/wanted.js', 'return available === 0 || sc.wform.open', 'return sc.wform.open'],
  ['MW-EMPTY the form hides the gold it holds', 'src/shell/windows/market/wanted.js', "text(foot.querySelector('.hw-mk-wterms'), hold && !why ?", "text(foot.querySelector('.hw-mk-wterms'), false ?"],
  ['MW-EMPTY a second press posts one more', 'src/shell/windows/market/wanted.js', "f.open = null; f.qty = '';", 'f.open = null; f.filled = null;'],
  ['MW-FILL the page forgets its bids', 'src/shell/windows/market/browse.js', "text(root.querySelector('.hw-mk-bids'), page ? bidsWords(page.bids) : '');", "text(root.querySelector('.hw-mk-bids'), '');"],
  ['MW-FILL the browser drops what filled at once', 'src/session/edge-intents.js', "['bought_now', 'boughtNow'], ", ''],
  ['MW-MINE the browser drops what came back', 'src/session/edge-intents.js', "['cancelled', 'canceled']", "['canceled', 'canceled']"],
  ['MW-MINE My listings drops the Wanted', 'src/shell/windows/market/ledger.js', '    patchWantedMine(root, v);\n', '\n'],
  ['MW-PIECE the piece form drops its Traits', 'src/shell/windows/market/wanted.js', 'traits: p.traits.slice(), rank', 'traits: [], rank'],
  ['MW-PIECE nobody can ask for a Very Rare the grounds drop', 'src/shell/market-wanted.js', "WANT_PICKS = Object.freeze(['rare', 'very_rare'])", "WANT_PICKS = Object.freeze(['rare'])"],
  ['MW-SELL the price ignores the bid', 'src/shell/windows/market/sell.js', 'if (bidEach !== null && f.bidFor !== id && f.typed !== id)', 'if (false)'],
  ['MW-TAGS the bag reads what players want on every paint', 'src/shell/market-demand.js', '  s.delete(kind);\n', '\n'],
  ['MW-SHUT the bag asks a closed market', 'src/shell/market-demand.js', ' || tradingShut(cs)) return Promise.resolve();', ') return Promise.resolve();'],
  ['MW-TAGS the tip never says the Wanted', 'src/shell/windows/item-tip.js', 'const want = opt.want && Number.isSafeInteger(opt.want.each) ? opt.want : null;', 'const want = null;'],
  ['MW-PHONE where it goes is squeezed to its arrow', 'src/styles/market.css', '  .hw-mk-do > .hw-mk-wopen { order: 1; flex: 1 1 100%; }\n', ''],
  ['MW-PHONE what it is runs into where it drops', 'src/shell/windows/market/browse.js', "(/[.!?]$/.test(x) ? x : x + '.')", 'x'],
  ['MW-PHONE the question keeps the pick beside Cancel', 'src/styles/market.css', '> :is(.hw-mk-goes, .hw-mk-wopen) { display: none; }', '> .hw-mk-none { display: none; }'],
  ['MW-PURE Dispatch guesses the shop', 'src/shell/market-demand.js', "if (Number.isSafeInteger(bid) && bid >= 0) out.push(", "out.push("],
];

const COMPANION = {};
const GUARD = 'tests/market-wanted-window.mjs';
/* a pure mutant is judged by the pure rules on a planted copy of src (tests/_pure-guard.mjs planted) */
const JUDGES = { 'MW-PURE': (over) => planted(over, (base) => pure(base)) };

async function main() {
  const g = { guard: GUARD, green: 'a Wanted posts, fills at once or rests, cancels with its gold back, a seller lists into a bid, the bag and Storage say what players want',
    pure, checks, mutants: MUTANTS, companion: COMPANION, judges: JUDGES };
  if (process.argv.includes('--shard-plan')) return shardPlan(g);
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
