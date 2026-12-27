#!/usr/bin/env node
// mutant-rule-functions: checks
// mutant-runner-functions: main
// ════════════════════════════════════════════════════════════════════════
// tests/market-pieces-window.mjs — A RARE ON THE WEIGHHOUSE, PLAYED IN THE PAGE: LISTED FROM THE BAG, FOUND FROM ANOTHER ACCOUNT, BOUGHT AFTER ONE
// ASK, NAMED IN MY LISTINGS AND HISTORY (lane/market-pieces-client, 2026-12-15; 13-market.md 2.3, 1271-market-pieces.sql).
//
//   node tests/market-pieces-window.mjs                 the rules
//   node tests/market-pieces-window.mjs --mutate        every planted defect must turn a NAMED rule red
//   node tests/market-pieces-window.mjs --shots <dir>   also write the visual-gate screenshots (1440x900)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-63 | Rares on the Weighhouse - listed from the bag, found from another account, bought after one ask, named in the books
// ci-run: node tests/market-pieces-window.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-pieces-window.mjs --mutate
//
// mutant-anchors: src/shell/windows/market/rares.js src/shell/windows/market/sell-pieces.js src/shell/windows/market/sell.js src/shell/windows/market/offers.js src/shell/windows/market/ledger.js src/shell/windows/market/browse.js src/shell/windows/inventory/actions.js src/shell/windows/market/index.js
// mutant-writes-tree: no — page mutants are served overrides (tests/_alpha-windows.mjs pageRun)
//
// The real play.html on the alpha windows' harness (tests/_alpha-windows.mjs: supabase-js and the REST paths stubbed), two accounts in two
// browser contexts over ONE stub book of piece listings, answered the way hr-accrue market.js answers (a write: the account's envelope and
// its receipt; a read: the server's rows). The server's half (the band, the escrow, the locked price, the caps, the journal) is
// tests/market-pieces-db.mjs and market-pieces-edge.mjs; the words and the sheet are tests/market-pieces-client.mjs.
//   MPW-SELL    the seller's bag: a free Rare's row says List on market, and its press opens the Weighhouse's Sell on that Rare; Sell's Rares
//               offers the account's free pieces and never the worn one (the line over the list says Worn: 1); a price typed reads its
//               fee, cut and net, and the press sends ONE market_piece_list naming the piece and that price, with a key; the piece then
//               leaves the list (the envelope holds it), and My listings names it with its Trait and Cancel
//   MPW-BROWSE  the buyer, another account: Browse's Rares shows the row whole (its name, Trait and rank, item Level, where it was found, the
//               price and the time left); Buy's first press sends nothing and asks on the row with the price; the second sends ONE
//               market_piece_buy with the row's price as its ceiling; the row leaves, and the buyer's History names the piece bought
//   MPW-OTHERS  the seller's own open Browse, on another screen while the buyer buys: back on the page, the piece sold is no longer for sale
//   MPW-BOOKS   the seller's History names the piece sold and what it paid; Cancel on the other listing sends ONE market_cancel, says the
//               piece is back, and Sell's Rares offers it again
//   MPW-TWINS   a Wanted filled from two equal lots in one press writes two trades alike at one instant: History and an item's recent sales show both
//   MPW-BLANK   a quantity cleared on Sell or in an offer is no quantity: the press is off and says nothing of the whole stack; picked again, the stack is full
//   MPW-RETRY   a listing the server made whose answer was lost: with the stack, or the Rare, gone and the purse short of a second fee, Try Again is
//               still there and sends the same listing with the same key
//   MPW-MATCH   the price Sell names to match the Shop pays the Shop's price once the cut and the listing fee are off, and is not warned about
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { pageRun, plain, mutate, shardPlan, wait, openWin, sent, pushEnvelope } from './_alpha-windows.mjs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './_client-harness.mjs';
/* Cancel's question is the Shop text table's, its fee any amount (§11 labels; lane 6 money reads '{n} gp') */
const { t } = await import(pathToFileURL(join(ROOT, 'src/render/player-text.js')).href);
const CANCEL_ASK = '^' + t('shop.cancel_ask_fee', { where: t('shop.to_rares'), fee: '\u0000' }).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\u0000', '[\\d,]+ gp') + '$';

const HELM = '11111111-1111-4111-8111-111111111111', BODY = '22222222-2222-4222-8222-222222222222', WORN = '33333333-3333-4333-8333-333333333333';
const RULES = { enabled: true, fee_bp: 100, fee_min: 1, cut_bp: 400, ttl_h: 168, max_listings: 50, max_lists_per_day: 200, max_spend_per_day: 2000000,
  max_proceeds_per_day: 2000000, ceiling_mult: 100, ceiling_min: 1000, min_level: 1, min_skill_level: 30 };
const piece = (id, o) => Object.assign({ id, base: 'steel_helm', slot: 'helmet', rarity: 'rare', traits: [{ id: 'last_file', rank: 2 }], signature: null, il: 40,
  ground: 'muster_barrows', depth: 3, found_by: 0, session: null, at_ms: 1_800_000_000_000, worn: null, escrow: null, sell: 18886, give: null, given: null }, o);
const SELLER_PIECES = [
  piece(HELM),
  piece(BODY, { base: 'steel_platebody', slot: 'body', rarity: 'very_rare', traits: [{ id: 'barred_door', rank: 1 }, { id: 'first_rank', rank: 1 }], ground: 'coppercap_warrens', depth: 2, sell: 151090 }),
  piece(WORN, { base: 'iron_sword', slot: 'weapon', traits: [{ id: 'worrier', rank: 1 }], worn: { slot: 0, equip_slot: 'weapon' } }),
];
/* the hero in town, its Rares the account's (the `pieces` section, 1071/1072); the buyer's purse covers the price */
const inTown = (pieces, gold) => (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }, gold ? { gold } : {});
  e.pieces = { pieces, sell_left: 20, give_left: 3 };
};
const clone = (o) => JSON.parse(JSON.stringify(o));
const forPiece = (p) => ({ base: p.base, slot: p.slot, rarity: p.rarity, il: p.il, traits: p.traits, signature: p.signature, ground: p.ground, depth: p.depth });

/**
 * ONE STUB BOOK FOR BOTH ACCOUNTS, answered as hr-accrue market.js answers: a write is the acting account's envelope with the server's
 * receipt; a read is the server's rows (no seller name, `mine` for one's own). `who` is the account a page signed in as.
 */
function marketStub(book, s, who) {
  const now = () => new Date(Date.now()).toISOString();
  const later = () => new Date(Date.now() + 168 * 3600000).toISOString();
  const write = (receipt, verb) => Object.assign({ ok: true, accrued: true, verb }, s.next(), { receipt });
  return (body) => {
    const m = body.market || {};
    if (!body.verb) return Object.assign({ accrued: true }, s.next());
    if (body.verb === 'market_browse') return { ok: true, items: (m.items || []).includes('cooked_shrimp') ? [{ item_id: 'cooked_shrimp', listable: false, why: 'start_kit' }] : [], next: null, rules: RULES };
    if (body.verb === 'market_item') return { ok: true, item: null, asks: [], history: [], recent: [], rules: RULES };
    if (body.verb === 'market_mine') {
      return { ok: true, rules: RULES, locked: false, listings: [], history: book.history[who].slice().reverse(),
        pieces: book.listings.filter((l) => l.owner === who).map((l) => ({ id: l.id, ask: l.ask, fee: l.fee, listed_by: 0, posted_at: l.at, expires_at: l.until, piece: Object.assign({ id: l.piece.id }, forPiece(l.piece)) })),
        today: { open: book.listings.filter((l) => l.owner === who).length, listed: book.history[who].filter((h) => h.what === 'listed').length, spent: 0, received: 0 } };
    }
    if (body.verb === 'market_pieces') {
      const rows = book.listings.filter((l) => (!m.slot || l.piece.slot === m.slot) && (!m.rarity || l.piece.rarity === m.rarity)).sort((a, b) => a.ask - b.ask);
      return { ok: true, rules: RULES, next: null, pieces: rows.map((l) => ({ listing_id: l.id, ask: l.ask, expires_at: l.until, mine: l.owner === who, piece: forPiece(l.piece) })) };
    }
    if (body.verb === 'market_piece_list') {
      const p = s.env.pieces.pieces.find((x) => x.id === m.piece);
      if (!p || p.worn || p.escrow) return { ok: false, verb: body.verb, error: 'unknown_piece' };
      p.escrow = 'market';
      const fee = Math.max(1, Math.ceil(m.ask / 100));
      const l = { id: 'aaaaaaaa-0000-4000-8000-00000000000' + book.listings.length, owner: who, ask: m.ask, fee, piece: clone(p), at: now(), until: later(), seller: s };
      book.listings.push(l);
      book.history[who].push({ at: now(), hero: 0, what: 'listed', item_id: p.base, qty: 1, gold: -fee, each: m.ask, fee, piece: Object.assign({ id: p.id }, forPiece(p)) });
      return write({ listing_id: l.id, piece: p.id, ask: m.ask, fee, expires_at: l.until }, body.verb);
    }
    if (body.verb === 'market_piece_buy') {
      const i = book.listings.findIndex((x) => x.id === m.listing);
      const l = book.listings[i];
      if (!l) return { ok: false, verb: body.verb, error: 'gone' };
      if (l.owner === who) return { ok: false, verb: body.verb, error: 'own_listing' };
      if (m.max < l.ask) return { ok: false, verb: body.verb, error: 'price_above_max', detail: { ask: l.ask } };
      book.listings.splice(i, 1);
      l.seller.env.pieces.pieces = l.seller.env.pieces.pieces.filter((x) => x.id !== l.piece.id);
      s.env.pieces.pieces.push(Object.assign(clone(l.piece), { escrow: null, found_by: 0 }));
      const cut = Math.ceil(l.ask * 4 / 100);
      book.history[who].push({ at: now(), hero: 0, what: 'bought', item_id: l.piece.base, qty: 1, gold: -l.ask, each: l.ask, piece: Object.assign({ id: l.piece.id }, forPiece(l.piece)) });
      book.history[l.owner].push({ at: now(), hero: 0, what: 'sold', item_id: l.piece.base, qty: 1, gold: l.ask - cut, each: l.ask, cut, piece: Object.assign({ id: l.piece.id }, forPiece(l.piece)) });
      book.bought.push({ listing: m.listing, max: m.max });
      return write({ listing_id: l.id, piece: l.piece.id, ask: l.ask, gold_gross: l.ask, cut }, body.verb);
    }
    if (body.verb === 'market_piece_wants') return { ok: true, wants: { [HELM]: { best: 26000, orders: 1 } } };   // another player's Wanted, under the price asked
    if (body.verb === 'market_cancel') {
      const i = book.listings.findIndex((x) => x.id === m.listing && x.owner === who);
      if (i < 0) return { ok: false, verb: body.verb, error: 'gone' };
      const [l] = book.listings.splice(i, 1);
      const p = s.env.pieces.pieces.find((x) => x.id === l.piece.id);
      if (p) p.escrow = null;
      book.history[who].push({ at: now(), hero: 0, what: 'cancelled', item_id: l.piece.base, qty: 1, gold: 0, piece: Object.assign({ id: l.piece.id }, forPiece(l.piece)) });
      return write({ listing_id: l.id, piece: l.piece.id, to: 'pieces' }, body.verb);
    }
    return Object.assign({ ok: true, accrued: true }, s.next());
  };
}

/** The market of an account that trades stacks: `o.history` and `o.recent` are the server's rows. */
function stackStub(s, o) {
  const item = (id) => ({ item_id: id, listable: true, why: null, floor: 7, ceiling: 7000, lowest: 9, for_sale: 40, last_each: 9, last_at: new Date(Date.now() - 3600000).toISOString(), typical_7d: 9, volume_7d: 40 });
  return (body) => {
    const m = body.market || {};
    if (!body.verb) return Object.assign({ accrued: true }, s.next());
    if (body.verb === 'market_browse') return { ok: true, items: (m.items || []).map(item), next: null, rules: RULES };
    if (body.verb === 'market_item') return { ok: true, item: item(m.item), asks: [], history: [], recent: o.recent || [], rules: RULES };
    if (body.verb === 'market_mine') return { ok: true, rules: RULES, locked: false, listings: [], history: o.history || [], pieces: [], today: { open: 0, listed: 0, spent: 0, received: 0 } };
    return Object.assign({ ok: true, accrued: true }, s.next());
  };
}

const W = '[data-hs-win="market"] ';
const textOf = (page, sel) => page.evaluate((x) => { const e = document.querySelector(x); return e ? e.innerText : null; }, sel);
const rowText = (page, list, name) => page.evaluate(([l, n]) => { const li = [...document.querySelectorAll(l + ' li')].find((x) => x.innerText.includes(n)); return li ? li.innerText : null; }, [list, name]);
const pressIn = (page, list, name, act) => page.evaluate(([l, n, a]) => {
  const li = [...document.querySelectorAll(l + ' li')].find((x) => x.innerText.includes(n));
  const b = li && li.querySelector('[data-hs-act="' + a + '"]');
  if (!b || b.disabled) return false;
  b.click();
  return true;
}, [list, name, act]);
const tab = (page, id) => page.click(W + '.hw-tab[data-tab="' + id + '"]');

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    /* mutant-rules-start */
    if (runs('MPW-TWINS')) {
      const S = await open({ mutateEnv: inTown([], 5000) }), at = new Date(Date.now() - 60000).toISOString();
      S.s.answer = { 'hr-accrue': stackStub(S.s, { history: [500, 600].map((g) => ({ at, hero: 0, what: 'bought', item_id: 'wolf_pelt', qty: 100, gold: -g, each: g / 100 })),
        recent: [5, 6].map((each) => ({ at, qty: 100, each })) }) };
      if (!S.up) fails.push('MPW-TWINS the town did not mount');
      else {
        await openWin(S.page, 'm', 'market');
        await tab(S.page, 'history');
        await wait(S.page, () => document.querySelectorAll('.hw-mk-hist > li').length > 0, null, 6000);
        const hist = await textOf(S.page, W + '.hw-mk-hist');
        if (!/for 500 gp/.test(hist) || !/for 600 gp/.test(hist)) fails.push('MPW-TWINS History leaves out one of two equal lots bought at one instant: ' + JSON.stringify(hist));
        await pressIn(S.page, W + '.hw-mk-hist', 'Wolf Pelt', 'mk-buy-again');
        await wait(S.page, () => document.querySelectorAll('.hw-mk-sale').length > 0, null, 6000);
        const sales = await S.page.evaluate(() => [...document.querySelectorAll('.hw-mk-sale')].map((e) => e.textContent));
        if (sales.length !== 2) fails.push('MPW-TWINS the item\'s recent sales show ' + sales.length + ' of two equal lots: ' + JSON.stringify(sales));
      }
      await S.ctx.close();
    }
    if (runs('MPW-BLANK', 'MPW-MATCH')) {
      const S = await open({ mutateEnv: (e) => { inTown([], 5000)(e); e.bank = { wolf_pelt: 30 }; } }), p = S.page;
      S.s.answer = { 'hr-accrue': stackStub(S.s, {}) };
      const sheet = (qty, go) => p.evaluate(([w, q, g]) => { const b = document.querySelector(w + g); return [document.querySelector(w + q).value, b.disabled, b.textContent]; }, [W, qty, go]);
      if (!S.up) fails.push('MPW-BLANK the town did not mount');
      else {
        await openWin(p, 'm', 'market');
        await tab(p, 'sell');
        await p.click(W + '[data-hs-act="ms-from"][data-from="storage"]');
        const stack = (id) => p.click(W + '.hw-mk-sell .hw-mk-row[data-item="' + id + '"]').then(() => p.waitForTimeout(500)), QTY = '#hw-mk-qty', GO = '[data-hs-act="ms-list"]';
        await stack('wolf_pelt');
        const full = await sheet(QTY, GO);
        if (full[0] !== '30' || full[1] || !/30/.test(full[2])) fails.push('MPW-BLANK CONTROL: a picked stack reads ' + JSON.stringify(full));
        const at = async (n) => { await p.fill('#hw-mk-ask', String(n)); await p.waitForTimeout(250); return textOf(p, W + '.hw-mk-sellfoot .hw-mk-warn'); };
        const low = await at(7), named = Number((/\d+/.exec(low) || [0])[0]), pays = 30 * named - Math.ceil(30 * named * .04) - Math.ceil(30 * named * .01);
        const kept = await at(named);
        if (!named || pays < 30 * 7 || kept) fails.push('MPW-MATCH 30 at the Shop\'s 7 reads ' + JSON.stringify(low) + ', which pays ' + pays + ' against ' + 30 * 7 + ', and there ' + JSON.stringify(kept));
        await p.fill(QTY, '');
        await p.waitForTimeout(250);
        const blank = await sheet(QTY, GO);
        if (blank[0] !== '' || !blank[1] || /30/.test(blank[2])) fails.push('MPW-BLANK Sell with the quantity cleared reads ' + JSON.stringify(blank));
        for (const from of ['bag', 'storage']) await p.click(W + '[data-hs-act="ms-from"][data-from="' + from + '"]');
        await stack('wolf_pelt');
        const again = await sheet(QTY, GO);
        if (again[0] !== '30' || again[1]) fails.push('MPW-BLANK a stack picked again after its quantity was cleared reads ' + JSON.stringify(again));
        await tab(p, 'offers');
        await p.selectOption('#hw-mk-of-item', 'wolf_pelt');
        await p.fill('#hw-mk-of-to', 'Wenna');
        await p.waitForTimeout(500);
        const offer = await sheet('#hw-mk-of-qty', '[data-hs-act="of-send"]');
        await p.fill('#hw-mk-of-qty', '');
        await p.waitForTimeout(250);
        const none = await sheet('#hw-mk-of-qty', '[data-hs-act="of-send"]');
        if (offer[0] !== '30' || offer[1] || none[0] !== '' || !none[1] || /30/.test(none[2])) fails.push('MPW-BLANK an offer, whole and then cleared, reads ' + JSON.stringify([offer, none]));
      }
      await S.ctx.close();
    }
    if (runs('MPW-RETRY')) for (const [what, left] of [['part of a stack', 10], ['a whole stack', 0], ['a Rare', 0]]) {
      const rare = what === 'a Rare', verb = rare ? 'market_piece_list' : 'market_list', go = W + '[data-hs-act="' + (rare ? 'mp-list' : 'ms-list') + '"]';
      const S = await open({ mutateEnv: (e) => { inTown(clone(SELLER_PIECES), 5000)(e); e.bank = { wolf_pelt: 30 }; } }), p = S.page, base = stackStub(S.s, {});
      S.s.answer = { 'hr-accrue': (b) => (b.verb === verb ? { ok: false, verb, error: 'unanswered' } : base(b)) };
      if (!S.up) fails.push('MPW-RETRY the town did not mount');
      else {
        await openWin(p, 'm', 'market');
        await tab(p, 'sell');
        await p.click(W + '[data-hs-act="ms-from"][data-from="' + (rare ? 'pieces' : 'storage') + '"]');
        await p.click(rare ? '.hw-mk-plist [data-piece="' + HELM + '"]' : W + '.hw-mk-sell .hw-mk-row[data-item="wolf_pelt"]');
        await p.waitForTimeout(500);
        if (rare) await p.fill('#hw-mk-pask', '30000'); else await p.fill('#hw-mk-qty', String(30 - left));
        await p.waitForTimeout(200);
        await p.click(go);
        const again = (sel) => { const b = document.querySelector(sel); return !!b && b.offsetWidth > 0 && !b.disabled && /^Try again$/i.test(b.textContent.trim()); };
        if (!(await wait(p, again, go, 5000))) fails.push('MPW-RETRY CONTROL: ' + what + ', a lost answer offers no Try Again');
        /* the server did it: the goods are listed and the fee is paid */
        S.s.env.bank = left ? { wolf_pelt: left } : {};
        if (rare) S.s.env.pieces.pieces.find((x) => x.id === HELM).escrow = 'market';
        S.s.env.state.gold = 0;
        await pushEnvelope(p, S.s);
        if (!(await p.evaluate(again, go))) fails.push('MPW-RETRY ' + what + ' listed and its answer lost: Try Again reads ' + JSON.stringify(await p.evaluate((x) => { const b = document.querySelector(x); return [b.textContent, b.disabled, b.offsetWidth > 0, b.getAttribute('data-off-why')]; }, go)));
        else {
          await p.click(go);
          await p.waitForTimeout(700);
          const asks = sent(S.s, 'hr-accrue', verb).map((c) => JSON.stringify([c.body.intentId, c.body.market]));
          if (asks.length !== 2 || asks[0] !== asks[1]) fails.push('MPW-RETRY ' + what + ': Try Again did not send the same listing once more: ' + asks.join(' then '));
        }
      }
      await S.ctx.close();
    }
    if (!runs('MPW-SELL', 'MPW-BROWSE', 'MPW-OTHERS', 'MPW-BOOKS')) return;
    const book = { listings: [], history: { seller: [], buyer: [] }, bought: [] };
    const A = await open({ mutateEnv: inTown(clone(SELLER_PIECES)) });
    A.s.answer = { 'hr-accrue': marketStub(book, A.s, 'seller') };
    if (!A.up) { fails.push('MPW-SELL the seller\'s town did not mount'); return; }
    const a = A.page;
    /* ── MPW-SELL: from the bag's Rare to the Weighhouse's Sell, one listing ── */
    await openWin(a, 'b', 'inventory');
    await a.click('[data-hs-act="piece-open"][data-piece="' + HELM + '"]');
    const offered = await wait(a, (id) => { const b = document.querySelector('[data-hs-act="market-piece"][data-piece="' + id + '"]'); return !!b && !b.disabled && /List on Market/.test(b.textContent); }, HELM, 5000);
    if (!offered) fails.push('MPW-SELL a free Rare\'s row in the bag offers no List on Market');
    else {
      await a.click('[data-hs-act="market-piece"][data-piece="' + HELM + '"]');
      const onIt = await wait(a, (w) => { const n = document.querySelector(w + '.hw-mk-pcols:not([hidden]) .hw-mk-sheet.is-on .hw-mk-name'); return !!n && /Rare Steel Helm/.test(n.textContent); }, W, 8000);
      if (!onIt) fails.push('MPW-SELL List on Market did not open Sell on that Rare');
    }
    if (!fails.length) {
      const list = await textOf(a, W + '.hw-mk-plist');
      if (!/Rare Steel Helm/.test(list) || !/Very Rare Steel Platebody/.test(list)) fails.push('MPW-SELL Sell\'s Rares does not offer the account\'s free pieces: ' + JSON.stringify(list));
      if (/Iron Sword/.test(list)) fails.push('MPW-SELL Sell\'s Rares offers a worn piece: ' + JSON.stringify(list));
      const kept = await textOf(a, W + '.hw-mk-sell .hw-mk-kept');
      if (!/Worn: 1/.test(kept || '')) fails.push('MPW-SELL the line over the list does not count the worn piece: ' + JSON.stringify(kept));
      /* the new interface's line over the Inventory list hovers to the reason, never to its own words again (2026-12-22) */
      await a.evaluate(() => document.documentElement.setAttribute('data-ui', 'iron'));
      await a.click(W + '[data-hs-act="ms-from"][data-from="bag"]');
      const why = await wait(a, (w) => /^Cooked Shrimp: ./.test((document.querySelector(w + '.hw-mk-sell .hw-mk-kept') || {}).title || ''), W, 5000);
      if (!why) fails.push('MPW-SELL the count of what can\'t be sold gives no reason on its hover: ' + JSON.stringify(await a.evaluate((w) => { const e = document.querySelector(w + '.hw-mk-sell .hw-mk-kept'); return [e.textContent, e.title]; }, W)));
      await a.evaluate(() => document.documentElement.removeAttribute('data-ui'));
      await a.click(W + '[data-hs-act="ms-from"][data-from="pieces"]');
      await a.click('.hw-mk-plist [data-piece="' + HELM + '"]');
      await a.fill('#hw-mk-pask', '30000');
      const terms = await wait(a, () => /Listing Fee: 300 gp/.test(document.querySelector('.hw-mk-pfoot .hw-mk-terms').textContent) && /Net Proceeds: 28,800/.test(document.querySelector('.hw-mk-pfoot .hw-mk-terms').textContent), null, 3000);
      const want = await a.evaluate((w) => [...document.querySelectorAll(w + '.hw-mk-pcols [data-f^="want"]')].map((e) => (e.hidden ? '' : e.textContent)).join(' '), W);
      if (want !== 'Wanted 26,000 gp') fails.push('MPW-SELL the sheet does not show the Wanted that would take the Rare: ' + JSON.stringify(want));
      if (!terms) fails.push('MPW-SELL the sheet does not say the fee and the net before the press: ' + JSON.stringify(await textOf(a, '.hw-mk-pfoot .hw-mk-terms')));
      await shot(a, 'market-pieces-sell-1440x900');
      const before = sent(A.s, 'hr-accrue', 'market_piece_list').length;
      await a.click('[data-hs-act="mp-list"]');
      await wait(a, (id) => !document.querySelector('.hw-mk-plist [data-piece="' + id + '"]'), HELM, 6000);
      const lists = sent(A.s, 'hr-accrue', 'market_piece_list').slice(before);
      const one = lists[0] ? lists[0].body : null;
      if (lists.length !== 1 || !one || JSON.stringify(one.market) !== JSON.stringify({ piece: HELM, ask: 30000 }) || !/^[0-9a-f-]{36}$/.test(String(one.intentId)))
        fails.push('MPW-SELL the press did not send ONE market_piece_list naming the piece and the price with a key: ' + JSON.stringify(lists.map((c) => c.body)));
      if (await a.$('.hw-mk-plist [data-piece="' + HELM + '"]')) fails.push('MPW-SELL the listed piece is still offered to sell');
      /* the second piece too, for MPW-BOOKS' Cancel */
      await a.click('.hw-mk-plist [data-piece="' + BODY + '"]');
      await a.fill('#hw-mk-pask', '160000');
      await a.waitForTimeout(200);
      await a.click('[data-hs-act="mp-list"]');
      await wait(a, (id) => !document.querySelector('.hw-mk-plist [data-piece="' + id + '"]'), BODY, 6000);
      await tab(a, 'mine');
      const mine = await wait(a, () => /Rare Steel Helm · Last File II/.test(document.querySelector('.hw-mk-mine').innerText), null, 6000);
      const row = await rowText(a, W + '.hw-mk-mine', 'Rare Steel Helm');
      if (!mine || !/30,000 gp \(7 days left\)/.test(row || '') || !/Cancel/.test(row || '')) fails.push('MPW-SELL My listings does not name the piece, its Trait, price and time, with Cancel: ' + JSON.stringify(row));
    }
    /* ── MPW-BROWSE: another account finds it under Rares and buys it after one ask ── */
    const B = await open({ mutateEnv: inTown([], 100000) });
    B.s.answer = { 'hr-accrue': marketStub(book, B.s, 'buyer') };
    if (!B.up) { fails.push('MPW-BROWSE the buyer\'s town did not mount'); return; }
    const b = B.page;
    await openWin(b, 'm', 'market');
    await b.click(W + '.hw-mk-browse .hw-cat[data-cat="pieces"]');
    const found = await wait(b, () => [...document.querySelectorAll('.hw-mk-rlist li')].some((li) => /Rare Steel Helm/.test(li.innerText)), null, 8000);
    const r = found ? await rowText(b, W + '.hw-mk-rlist', 'Rare Steel Helm') : null;
    if (!found) fails.push('MPW-BROWSE Browse\'s Rares does not show the listed piece');
    else {
      for (const [what, re] of [['its Trait and rank', /Last File II/], ['its item Level', /Item Level 53/], ['where it was found', /Found at [^\n]*Muster Barrows, Depth 3/], ['its price', /30,000 gp/], ['its time left', /7 days left/]]) {
        if (!re.test(r)) fails.push('MPW-BROWSE the row does not say ' + what + ': ' + JSON.stringify(r));
      }
      const cheap = await b.evaluate(() => [...document.querySelectorAll('.hw-mk-rlist li b')].map((x) => x.textContent));
      if (cheap[0] !== 'Rare Steel Helm') fails.push('MPW-BROWSE the rows are not cheapest first: ' + JSON.stringify(cheap));
      /* MPW-OTHERS: the seller's page stands on Browse's Rares, the player on the buyer's */
      await tab(a, 'browse');
      await a.click(W + '.hw-mk-browse .hw-cat[data-cat="pieces"]');
      if (!(await wait(a, () => /Rare Steel Helm/.test(document.querySelector('.hw-mk-rlist').innerText), null, 6000))) fails.push('MPW-OTHERS CONTROL: the seller\'s Browse does not show the piece');
      await a.evaluate(() => { document.hasFocus = () => false; });
      const n0 = sent(B.s, 'hr-accrue', 'market_piece_buy').length;
      await pressIn(b, W + '.hw-mk-rlist', 'Rare Steel Helm', 'mr-buy');
      await b.waitForTimeout(500);
      const asked = await rowText(b, W + '.hw-mk-rlist', 'Rare Steel Helm');
      if (sent(B.s, 'hr-accrue', 'market_piece_buy').length !== n0) fails.push('MPW-BROWSE Buy\'s first press bought without asking');
      if (!/Buy Rare Steel Helm for 30,000 gp\?/.test(asked || '') || !/Confirm: 30,000 gp/.test(asked || '')) fails.push('MPW-BROWSE the first press does not ask on the row with the price: ' + JSON.stringify(asked));
      await shot(b, 'market-pieces-browse-confirm-1440x900');
      await pressIn(b, W + '.hw-mk-rlist', 'Rare Steel Helm', 'mr-buy');
      await wait(b, () => ![...document.querySelectorAll('.hw-mk-rlist li')].some((li) => /Rare Steel Helm/.test(li.innerText)), null, 6000);
      const buys = sent(B.s, 'hr-accrue', 'market_piece_buy').slice(n0).map((c) => c.body);
      if (buys.length !== 1 || JSON.stringify(buys[0].market) !== JSON.stringify({ listing: book.bought[0] ? book.bought[0].listing : '?', max: 30000 }))
        fails.push('MPW-BROWSE the second press did not send ONE market_piece_buy with the row\'s price as its ceiling: ' + JSON.stringify(buys));
      if (await rowText(b, W + '.hw-mk-rlist', 'Rare Steel Helm')) fails.push('MPW-BROWSE the bought row is still for sale');
      await a.waitForTimeout(5500);
      await a.evaluate(() => { document.hasFocus = () => true; });
      if (!(await wait(a, () => ![...document.querySelectorAll('.hw-mk-rlist li b')].some((x) => x.textContent === 'Rare Steel Helm'), null, 6000))) fails.push('MPW-OTHERS the seller\'s Browse still sells the piece another account bought');
      await tab(b, 'history');
      const hist = await wait(b, () => /Bought Rare Steel Helm · Last File II for 30,000 gp/.test(document.querySelector('.hw-mk-hist').innerText), null, 6000);
      if (!hist) fails.push('MPW-BROWSE the buyer\'s History does not name the piece bought: ' + JSON.stringify(await textOf(b, W + '.hw-mk-hist')));
    }
    /* ── MPW-BOOKS: the seller's History and Cancel ── */
    await tab(a, 'history');
    await a.click(W + '.hw-mk-refresh');
    const sold = await wait(a, () => /Sold Rare Steel Helm · Last File II for 30,000 gp\. Received: 28,800 gp/.test(document.querySelector('.hw-mk-hist').innerText), null, 6000);
    if (!sold) fails.push('MPW-BOOKS the seller\'s History does not name the piece sold and what it paid: ' + JSON.stringify(await textOf(a, W + '.hw-mk-hist')));
    await tab(a, 'mine');
    await wait(a, () => /Very Rare Steel Platebody/.test(document.querySelector('.hw-mk-mine').innerText), null, 6000);
    const c0 = sent(A.s, 'hr-accrue', 'market_cancel').length;
    if (!(await pressIn(a, W + '.hw-mk-mine', 'Very Rare Steel Platebody', 'mk-cancel'))) fails.push('MPW-BOOKS My listings offers no Cancel on a piece listing');
    /* one press only asks, with the fee it loses (QoL audit 2026-12-18); the second sends */
    const asks = await wait(a, (re) => new RegExp(re).test(document.querySelector('.hw-mk-msg').textContent), CANCEL_ASK, 3000);
    if (!asks || sent(A.s, 'hr-accrue', 'market_cancel').length !== c0) fails.push('MPW-BOOKS Cancel\'s first press did not only ask: ' + JSON.stringify(await textOf(a, W + '.hw-mk-msg')));
    await a.waitForTimeout(600);
    if (!(await pressIn(a, W + '.hw-mk-mine', 'Very Rare Steel Platebody', 'mk-cancel'))) fails.push('MPW-BOOKS the asked Cancel went');
    const said = await wait(a, () => /Canceled, Very Rare Steel Platebody back to Rares/.test(document.querySelector('.hw-mk-msg').textContent), null, 6000);
    const cancels = sent(A.s, 'hr-accrue', 'market_cancel').slice(c0);
    if (cancels.length !== 1 || !said) fails.push('MPW-BOOKS Cancel did not send ONE market_cancel and say the piece is back: ' + JSON.stringify([cancels.map((c) => c.body.market), await textOf(a, W + '.hw-mk-msg')]));
    await tab(a, 'sell');
    const back = await wait(a, (id) => !!document.querySelector('.hw-mk-plist [data-piece="' + id + '"]'), BODY, 6000);
    if (!back) fails.push('MPW-BOOKS the canceled piece is not offered to sell again');
    for (const [who, e] of [['seller', A.errors], ['buyer', B.errors]]) {
      const bad = e.filter((x) => !/status of 409/.test(x));
      if (bad.length) fails.push('MPW-BOOKS the ' + who + '\'s console: ' + bad.slice(0, 3).join(' | '));
    }
    await A.ctx.close();
    await B.ctx.close();
  });
}

const TWINS = "twinKeys((h) => [h.at, h.what, h.item || h.crit.slot, h.qty, h.piece && h.piece.id ? h.piece.id : ''].join(':'))";
const MUTANTS = [
  ['MPW-OTHERS Browse is read only when it opens', 'src/shell/windows/market/index.js', 'else keepCurrent(ctx, cs, sc);', ''],
  ['MPW-MATCH Sell never says the Shop pays more', 'src/shell/windows/market/sell.js', 'shopMatch(rules, qty, ask, bid, bids) : null;', 'null : null;'],
  ['MPW-RETRY Try Again is off on a smaller stack', 'src/shell/windows/market/sell.js', "const stops = g ? '' : why || shortFee;", 'const stops = why || shortFee;'],
  ['MPW-RETRY the sheet leaves with the whole stack listed', 'src/shell/windows/market/sell.js', '(held ? { id: f.pick, qty: 0 } : null)', 'null'],
  ['MPW-RETRY the sheet leaves with the Rare listed', 'src/shell/windows/market/sell-pieces.js', '(held && held === f.piece ?', '(false ?'],
  ['MPW-BLANK a cleared quantity lists the whole stack', 'src/shell/windows/market/sell.js', 'f.emptied = f.qty ? null : f.pick;', 'f.emptied = null;'],
  ['MPW-BLANK a cleared stack stays blank when picked again', 'src/shell/windows/market/sell.js', "f.qty = ''; f.emptied = null;", "f.qty = '';"],
  ['MPW-BLANK a cleared offer sends the whole stack', 'src/shell/windows/market/offers.js', ' && f.cleared !== f.item)', ')'],
  ['MPW-TWINS History draws one of two equal lots', 'src/shell/windows/market/ledger.js', TWINS, TWINS.slice(9, -1)],
  ['MPW-TWINS the recent sales draw one of two equal lots', 'src/shell/windows/market/browse.js', "twinKeys((r) => String(r.at) + ':' + r.qty)", "(r) => String(r.at) + ':' + r.qty"],
  ['MPW-SELL the bag\'s List on Market goes nowhere', 'src/shell/windows/inventory/actions.js', "if (!el.disabled) offerForSale(ctx, el.getAttribute('data-piece'), 'pieces');", 'void el;'],
  ['MPW-SELL the reason a stack can\'t be sold is lost', 'src/shell/windows/market/sell.js', "attr(pane.querySelector('.hw-mk-kept'), 'title', shown.length", "attr(pane.querySelector('.hw-mk-kept'), 'title', uiIron(ctx.doc) ? pane.querySelector('.hw-mk-kept').textContent : shown.length"],
  ['MPW-SELL the sheet leaves out another player\'s Wanted', 'src/shell/windows/market/sell-pieces.js', "'hidden', best === null)", "'hidden', true)"],
  ['MPW-SELL a listed piece is still offered', 'src/shell/windows/market/sell-pieces.js', 'const free = sec ? freeToSell(cs) : [];', 'const free = sec ? sec.pieces.filter((p) => !p.worn) : [];'],
  ['MPW-BROWSE the first Buy press buys', 'src/shell/windows/market/rares.js', "if (!held && pieceAskStep(sc.rareAsk, l) === 'ask') {", 'if (false) {'],
  ['MPW-BROWSE the buy names a price above the row\'s', 'src/shell/windows/market/rares.js', 'max: l.ask, key: marketKey()', 'max: l.ask + 1, key: marketKey()'],
  ['MPW-SELL My listings forgets the pieces', 'src/shell/windows/market/ledger.js', 'mine.listings.concat(mine.pieces.map(', 'mine.listings.concat([].map('],
];

const COMPANION = {};
const GUARD = 'tests/market-pieces-window.mjs';
const JUDGES = {};

async function main() {
  const g = { guard: GUARD, green: 'a Rare lists from the bag, another account finds it under Rares and buys it after one ask, both books name it, Cancel brings it back',
    pure: null, checks, mutants: MUTANTS, companion: COMPANION, judges: JUDGES };
  if (process.argv.includes('--shard-plan')) return shardPlan(g);
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
