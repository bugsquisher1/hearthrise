#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-market.mjs — THE WEIGHHOUSE UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Market prototype, 2026-12-22):
// src/shell/windows/market/iron*.js and its sheet src/styles/iron-market.css. The live drawing's own rules stay in market-window.mjs,
// market-pieces-window.mjs and market-wanted-window.mjs.
//
//   node tests/iron-market.mjs                 every rule, in the real page on a stub server
//   node tests/iron-market.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                            each tab at each size, for the visual gate
//
//   IM-1  every tab stands whole inside its window at 1366×768 and 1920×1080, the deal and its press in view, and no press in the row over
//         the ledger lies under another (a Trait and its rank picked: four lists), nor under the chat lines
//   IM-2  a purchase across two listings: the table names what each gives, the sum is theirs, and ONE market_buy a listing goes out at its price
//   IM-3  the Trait list stands only when the server's page says `by_trait`; a Trait and a rank picked are asked for by id and number;
//         a page that did not apply the Trait asked never passes for filtered (the filter goes, the Rares are read again)
//   IM-4  History: the 30-day sums are the server's and stand only when it sends them; a Wanted's posting shows its fee, never the gold held
//   IM-5  the Market closed: Browse and Sell are the ledger shut, asking for no price, and My Listings still cancels
//   IM-6  the switch off: the live window as it was, and the new stylesheet never asked for
//   IM-7  Sell: the first price is the catalogue's with another player's Wanted beside it as a row, and a price that Wanted meets pays what the
//         server will pay (its price, no fee); after a listing nothing is picked, so a second press where the first one was lists nothing
//   IM-8  Escape with the sort list open shuts the list and leaves the Market open
//   IM-10 a Rare: Match Shop asks what leaves the Shop's price after the cut AND the fee, and the line after a purchase stands whole
//   IM-11 in Polish and Portuguese at 1366: a long name stays in its own row, the last sale is said whole, and the lists of the Rares end before Refresh; on Sell a
//         dear item's Suggested and last price stand whole in their presses, and a name too long for the scales leaves its count under the pan
//   IM-13 a browser on half the screen (955x936) and a small one (1024x768), in Polish with long names: on every tab no word cut or on another, no press outside the
//         window, the deal beside its goods and three rows of the ledger over them; two leaves one over the other stand on a single page (town review T134)
//   IM-15 a Rare another player's Wanted would take: the Wanted stands as a row, a price it meets says what the server pays (its price, no fee), a dearer
//         one is a listing; List Again fills no more than Storage holds
//   IM-16 what another player wants stands first in Sell with its price under its name, a Rare's in its own column, one read an opening; one the Shop
//         matches is not named; and the item's window from the bag says it beside the Shop's price
//   IM-17 Browse's Wanted lists what other players want, what is held first, then the dearest, the account's own last with its Cancel; one read; Sell opens the
//         goods it names; goods not held have no press; a double press on
//         Sell lists nothing, and a Rare opens on the cheapest that fits
//   IM-12 none left after a purchase, or gone at the press: the sheet stays on Buy with nothing to press, so a second press posts no Wanted
//   IM-18 History at 1366x641 in three languages: a fee's price and the date read whole, each cell clear of the next (the 50-party audit, 2026-12-26)
//   IM-14 a small laptop (1366×641), in town and in a hunt, in three languages: the deal and its press in view on every tab that has one
//   IM-9  a listing made after sign-in is watched: its sale is told once and the hero is read again for the gold; one read a minute; the same with the switch off (1803)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-22 | The Weighhouse under the new interface - every tab whole in view, one buy a listing, Traits asked by id, honest sums
// ci-run: node tests/iron-market.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-market.mjs --mutate
// mutant-anchors: src/data/text/shop.js src/shell/windows/market/iron.js src/shell/windows/market/iron-rares.js src/shell/windows/market/iron-books.js src/shell/windows/market/index.js src/session/market-intents.js src/shell/windows/market/iron-parts.js src/shell/windows/market/iron-sell.js src/shell/windows/market/iron-wanted.js src/shell/market-wanted.js src/shell/windows/market/sell.js src/shell/windows/market/state.js src/shell/market-watch.js src/styles/iron-hud.css src/shell/windows/inventory/iron-item.js
// ════════════════════════════════════════════════════════════════════════
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wait, openWin, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { NARROW, WORDS_AT } from './_narrow.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const W = '[data-hs-win="market"] ';
const RULES = { enabled: true, fee_bp: 100, fee_min: 1, cut_bp: 400, ttl_h: 168, max_listings: 50, max_lists_per_day: 200, max_spend_per_day: 2000000,
  max_proceeds_per_day: 2000000, ceiling_mult: 100, ceiling_min: 1000, min_level: 1, min_skill_level: 30 };
const id = (n) => 'aaaaaaaa-0000-4000-8000-' + String(n).padStart(12, '0');
const at = (days) => new Date(Date.now() + days * 86400000).toISOString();
const TRAITS = [{ id: 'last_file', rank: 2 }];
const HELM = { base: 'steel_helm', slot: 'helmet', rarity: 'rare', il: 40, traits: TRAITS, signature: null, ground: 'muster_barrows', depth: 3 };
const ASKS = [{ each: 50, qty: 2, listings: [{ id: id(1), qty: 2, mine: false }] }, { each: 60, qty: 9, listings: [{ id: id(2), qty: 9, mine: false }] }];
/* a Rare of the longest base name on sale, and one of the account's own the Shop pays 7,031 for (town review T77, T78) */
const LONG = Object.assign({}, HELM, { base: 'studded_gloves', slot: 'gloves', il: 22 });
const OWN = { pieces: [{ id: id(20), base: 'iron_platebody', slot: 'body', rarity: 'rare', traits: TRAITS, signature: null, il: 22, ground: 'muster_barrows', depth: 3, found_by: 0, session: 's1', at_ms: Date.now() - 60000, worn: null, escrow: null, sell: 7031, give: null, given: null }], sell_left: 20, give_left: 0 };
const DEAR = 'duskwood_wand_heavy';   // a price of five digits, beside the one asked for it last time
/* the account's own books: a listing's fee, a Wanted posted (5 gp of its 505 is the fee, 500 is held), a sale into another player's Wanted, a Wanted taken back */
const SOLD_AT = at(-2), HISTORY = [{ at: at(-0.5), hero: 0, what: 'listed', item_id: 'wolf_pelt', qty: 5, gold: -4, each: 70 }, { at: at(-1), hero: 0, what: 'wanted', item_id: 'wolf_pelt', qty: 10, gold: -505, fee: 5, held: 500, max_each: 50, wanted: id(7) },
  ...[144, 173].map((gold) => ({ at: SOLD_AT, hero: 0, what: 'sold', item_id: 'wolf_pelt', qty: 3, gold, each: 50, cut: 6, wanted: true })), { at: at(-3), hero: 0, what: 'cancelled', item_id: 'slime_gel', qty: 4, gold: 40, wanted: id(8) },
  { at: at(-4), hero: 0, what: 'returned', item_id: null, qty: 1, gold: 900, reason: 'expired', wanted: id(9), crit: { slot: 'helmet', traits: [], min_rank: 1, rarity: 'rare' } }];

/* two rows of goods in New Offer */
const STORE = Object.fromEntries('oak_log normal_log iron_ore coal copper_ore tin_ore bronze_bar iron_bar steel_bar carrot turnip raw_trout raw_shrimp bones wheat'.split(' ').map((x) => [x, 200]));
const inTown = (e, o = {}) => {
  if (!o.hunt) for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.state = Object.assign({}, e.state, { gold: 50000 }, o.hunt ? {} : { active_kind: 'idle', active_id: null });
  e.bank = Object.assign({ slime_gel: 4, wolf_pelt: 30 }, o.bank);
};
/** hr-accrue's market, by its contract. `o.old` answers as the engine did before 1550-market-trait-filter.sql; `o.closed` is the market shut. */
function stub(s, o = {}) {
  const rules = Object.assign({}, RULES, { enabled: !o.closed });
  const sum = (x) => ({ item_id: x, listable: true, floor: 5, ceiling: 100000, lowest: x === 'wolf_pelt' ? 50 : null, for_sale: x === 'wolf_pelt' ? 11 : 0, last_each: 48, last_at: at(-1), typical_7d: 50, volume_7d: 12 });
  const listings = [{ id: id(3), item_id: 'wolf_pelt', qty: 5, qty_listed: 5, ask_each: 70, fee: 4, source: 'storage', listed_by: 0, posted_at: at(-1), expires_at: at(6), received: 0 }].concat(o.dear ? [{ id: id(5), item_id: DEAR, qty: 1, qty_listed: 1, ask_each: 31500, fee: 315, source: 'storage', listed_by: 0, posted_at: at(-1), expires_at: at(6), received: 0 }] : []);
  return (body) => {
    const m = body.market || {}, verb = body.verb;
    if (!verb) return Object.assign({ accrued: true }, s.next());
    if (verb === 'market_mine') return Object.assign({ ok: true, rules, locked: false, listings: listings.slice(), pieces: [], history: o.back ? [o.back, ...HISTORY] : o.dear ? HISTORY.concat({ at: at(-1), hero: 0, what: 'listed', item_id: DEAR, qty: 1, gold: -315, each: 31500 }) : HISTORY, today: { listed: 1, wanted: 1 }, wanted: o.wantMine ? [{ id: id(30), kind: 'item', item_id: 'slime_gel', crit: null, qty_wanted: 5, qty_left: 3, max_each: 20, held: 60, fee: 1, posted_at: at(-1), expires_at: at(6) }] : [], max_wanted: 20 }, o.old ? {} : { totals: { spent: 98765, received: 4321 } });
    if (o.closed && verb !== 'market_cancel') return { ok: false, verb, error: 'market_closed' };
    if (verb === 'market_browse') return { ok: true, rules, next: null, items: (m.items || o.items || ['wolf_pelt']).map(sum) };
    if (verb === 'market_item') return { ok: true, rules, item: sum(m.item), history: [], recent: [], asks: m.item === 'wolf_pelt' && !s.soldOut ? ASKS : [], bids: o.goods && o.goods[m.item] ? { orders: 1, qty: 9, best_each: o.goods[m.item] } : o.wanted && m.item === 'wolf_pelt' ? { orders: o.wanted === 'two' ? 2 : 1, qty: 40, best_each: 45 } : { orders: 0, qty: 0, best_each: null } };
    if (verb === 'market_pieces') return Object.assign({ ok: true, rules, next: null, pieces: [{ listing_id: id(4), ask: 30000, expires_at: at(6), mine: false, piece: o.long ? LONG : HELM }] }, o.old ? {} : { by_trait: { trait: (!o.drops && m.trait) || null, min_rank: (!o.drops && m.min_rank) || 1 } });
    if (verb === 'market_wants' && !m.items && o.all) return { ok: true, wants: Object.fromEntries(Object.entries(o.all).map(([x, [each, n]]) => [x, { best_each: each, best_qty: n, qty: n, orders: 1 }])),
      rares: [{ crit: { slot: 'body', rarity: 'rare', min_rank: 2, traits: ['last_file'] }, best: 9000, orders: 1 }, { crit: { slot: 'body', rarity: 'rare', min_rank: 3, traits: [] }, best: 9500, orders: 1 }] };
    if (verb === 'market_wants' && o.goods) return { ok: true, wants: Object.fromEntries((m.items || []).filter((x) => o.goods[x]).map((x) => [x, { best_each: o.goods[x], qty: 9, orders: 1 }])) };
    if (verb === 'market_piece_wants' && o.pays) return { ok: true, wants: { [o.pays[0]]: { best: o.pays[1], orders: 1 } } };
    if (verb === 'market_wants' || verb === 'market_piece_wants') return { ok: true, wants: {} };
    if (verb === 'market_buy' && o.last) { s.soldOut = true; if (o.last === 'gone') return { ok: false, verb, error: 'gone' }; }
    if (verb === 'market_buy') return Object.assign({ ok: true, accrued: true, verb }, s.next(), { receipt: { listing_id: m.listing, item_id: 'wolf_pelt', qty: m.qty, ask_each: m.max_each, gold_gross: m.qty * m.max_each, deliver: o.fullBag ? 'storage' : m.deliver } });
    if (verb === 'market_piece_buy') return Object.assign({ ok: true, accrued: true, verb }, s.next(), { receipt: { listing_id: m.listing, ask: 30000 } });
    if (verb === 'market_list') { listings.push({ id: id(9), item_id: m.item, qty: m.qty, qty_listed: m.qty, ask_each: m.ask_each, fee: 4, source: m.source, listed_by: 0, posted_at: at(0), expires_at: at(7), received: 0 });
      s.env.bank[m.item] -= m.qty; if (!s.env.bank[m.item]) delete s.env.bank[m.item];
      return Object.assign({ ok: true, accrued: true, verb }, s.next(), { receipt: { listing_id: id(9), item_id: m.item, qty: m.qty, ask_each: m.ask_each, fee: 4 } }); }
    if (verb === 'market_cancel') { const [l] = listings.splice(0, 1); return Object.assign({ ok: true, accrued: true, verb }, s.next(), { receipt: { listing_id: l.id, item_id: l.item_id, qty: l.qty, to: 'storage' } }); }
    return Object.assign({ ok: true, accrued: true }, s.next());
  };
}
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const tab = async (page, t) => { await page.click(W + '.ik-tab[data-tab="' + t + '"]'); await page.waitForTimeout(500); };
const pick = async (page, drop, v) => { await page.click(W + '[data-hs-act="mi-drop"][data-drop="' + drop + '"]'); await page.click(W + '[data-hs-act="mi-pick"][data-drop="' + drop + '"][data-v="' + v + '"]'); await page.waitForTimeout(400); };
const bodies = (s, verb) => sent(s, 'hr-accrue', verb).map((c) => c.body.market);
const says = (page, sel) => page.evaluate((x) => { const e = document.querySelector(x); return e && e.getClientRects().length ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, W + sel);
const rowsOf = (page, list) => page.evaluate((x) => [...document.querySelectorAll(x + ' > .mk-lr')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), W + '[data-l="' + list + '"]');

/* what lies outside the window or under another press */
const LOOK = (w) => {
  const root = document.querySelector(w + '.hw-mk'), win = root.closest('.hs-win').getBoundingClientRect(), out = [];
  const seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible', box = (e) => e.getBoundingClientRect(), name = (e) => (e.innerText || e.className).slice(0, 30);
  if (getComputedStyle(root).visibility !== 'visible' || !document.querySelector('link[href*="iron-market.css"]')) return ['the window is not dressed'];
  if (win.right > innerWidth + 1 || win.bottom > innerHeight + 1 || win.left < -1 || win.top < -1) out.push('the window leaves the screen');
  for (const e of [...root.querySelectorAll('.mk-book, .mk-foot, .mk-tabx, .ik-tab, .mk-tools button, .mk-deal, .mk-deal button, .mk-deal input')].filter(seen)) {
    const b = box(e);
    if (b.left < win.left || b.right > win.right || b.bottom > win.bottom - (e.matches('.mk-tabx') ? 16 : 0)) out.push('outside the window: ' + name(e));
  }
  for (const e of [...root.querySelectorAll('.mk-terms > .ik-row > b')].filter(seen)) if (e.scrollWidth > e.clientWidth + 1) out.push('cut: ' + e.parentElement.innerText.replace(/\s+/g, ' '));
  /* three headings side by side, each its own words, and the glance on the sheet */
  const ink = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, sheet = root.querySelector('.mk-sheet');
  for (const h of [...root.querySelectorAll('.mk-ah')].filter(seen)) { const c = [...h.children].map(ink).filter((x) => x.width); if (c.some((x, i) => i && x.left < c[i - 1].right + 3)) out.push('run together: ' + h.innerText.replace(/\s+/g, ' ')); }
  for (const e of [...root.querySelectorAll('.mk-glance > div')].filter(seen)) if (box(e).right > box(sheet).right + 1) out.push('past the sheet: ' + name(e));
  const under = document.querySelector('.is-under-dock > .hi-piece');
  if (under && getComputedStyle(under).visibility !== 'hidden') out.push('the chat lines lie over the window');
  const row = [...root.querySelectorAll('.mk-tools button, .mk-tools input, .mk-foot > *')].filter(seen);
  for (const e of row) { const b = box(e), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (e.tagName === 'BUTTON' && hit && hit !== e && !e.contains(hit)) out.push('covered: ' + name(e) + ' by ' + name(hit)); }
  for (let i = 0; i < row.length; i++) for (let j = i + 1; j < row.length; j++) { const a = box(row[i]), b = box(row[j]);
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push('over each other: ' + name(row[i]) + ' / ' + name(row[j])); }
  return out;
};

/* a press or a well past the frame of the deal it stands in */
const PAST_DEAL = (w) => { const d = [...document.querySelectorAll(w + '.mk-deal')].find((e) => e.offsetWidth), edge = d ? d.getBoundingClientRect().right - 4 : 0; return d ? [...d.querySelectorAll('button, input')].filter((e) => e.offsetWidth && e.getBoundingClientRect().right > edge).map((e) => 'past the deal: ' + (e.innerText || e.className)) : []; };

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    const start = async (rule, o = {}, viewport = { width: 1366, height: 768 }) => {
      const A = await open({ viewport, before: o.live ? undefined : async (pg) => { await iron(pg); if (o.lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), o.lang); }, shippedFonts: !!o.lang, mutateEnv: (e) => { inTown(e, o); if (o.gold) { e.gold = o.gold; e.state = Object.assign({}, e.state, { gold: o.gold }); } if (o.dear) e.bank[DEAR] = 2; if (o.own) e.pieces = o.own; } });
      A.s.answer = { 'hr-accrue': stub(A.s, o) };
      const root = o.live ? '.hw-mk .hw-tab' : '.hw-mk.is-iron .ik-tab';
      if (!A.up || !(await openWin(A.page, 'm', 'market')) || !(await wait(A.page, (x) => !!document.querySelector(x), W + root, 6000))) { fails.push(rule + ' the Market did not open'); return null; }
      await A.page.waitForTimeout(500);
      return A;
    };
    const end = async (rule, A) => { if (A.errors.length) fails.push(rule + ' console errors: ' + A.errors.slice(0, 2).join(' | ')); await A.ctx.close(); };
    const rares = (page) => page.click(W + '.mk-tabx[data-cat="pieces"]').then(() => wait(page, (x) => !!document.querySelector(x), W + '[data-l="rares"] > .mk-lr', 5000));

    if (runs('IM-1')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const A = await start('IM-1', {}, viewport);
      if (!A) continue;
      const { page } = A, size = ' at ' + viewport.width;
      const look = async (what) => { const bad = await page.evaluate(LOOK, W); if (bad.length) fails.push('IM-1 ' + what + size + ': ' + bad.slice(0, 3).join(' | ')); await shot(page, 'iron-market-' + what + '-' + viewport.width); };
      await look('browse');
      await rares(page); await look('rares'); await pick(page, 'trait', 'last_file'); await look('rares-trait'); await pick(page, 'rank', '3'); await look('rares-rank');
      for (const t of ['sell', 'offers', 'mine', 'history']) { await tab(page, t); await look(t); }
      await end('IM-1', A);
    }
    /* a small laptop: the browser's own bars leave 641 px, and a hunt's plate and action bar take 180 more. A Storage of two rows. */
    if (runs('IM-14')) for (const [lang, hunt, height = 641] of [['en', false], ['pt-BR', false], ['en', true], ['pl-PL', true], ['en', true, 768], ['en', true, 936], ['en', true, 593], ['pt-BR', true, 593], ['pl-PL', true, 593], ['pt-BR', false, 593], ['pl-PL', false, 593]]) {
      const A = await start('IM-14', { lang: lang === 'en' && height > 600 ? null : lang, hunt, bank: STORE, gold: height < 600 ? 2156640 : 0 }, { width: height > 900 ? 1911 : height < 600 ? 1280 : 1366, height });
      if (!A) continue;
      const { page } = A, where = (hunt ? ' in a hunt' : ' in town') + ' at ' + height + ', ' + lang;
      const look = async (what) => { const bad = await page.evaluate(LOOK, W); if (bad.length) fails.push('IM-14 ' + what + where + ': ' + bad.slice(0, 3).join(' | ')); await shot(page, 'iron-market-' + height + '-' + (hunt ? 'hunt-' : '') + what + '-' + lang); };
      await look('browse');
      /* a long name keeps its words, the kind beside it gives way */
      if (height < 600) { const long = await page.evaluate((w) => { const e = document.querySelector(w + '.mk-t'); e.textContent = 'Manoplas de Ferro Justas'; const r = { wide: e.scrollWidth, room: e.clientWidth }; e.textContent = ''; return r; }, W); if (long.wide > long.room + 1) fails.push('IM-14 a long name is cut' + where + ': ' + JSON.stringify(long)); }
      await rares(page); await look('rares');
      await tab(page, 'sell'); await look('sell');
      await tab(page, 'offers'); await page.click(W + '[data-hs-act="mi-new"]'); await page.waitForTimeout(400); await look('new-offer');
      if (await page.evaluate((w) => document.querySelectorAll(w + '.mk-socks > .ik-sock').length, W) < 15) fails.push('IM-14 CONTROL: Storage is not two rows');
      await end('IM-14', A);
    }
    if (runs('IM-18')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const A = await start('IM-18', { lang, back: { at: new Date(Date.now() - 65e3).toISOString(), hero: 0, what: 'listed', item_id: 'steel_warhammer_heavy', qty: 2, gold: -11, each: 550 } }, { width: 1366, height: 641 });
      if (!A) continue;
      await tab(A.page, 'history');
      await A.page.waitForTimeout(300);
      await shot(A.page, 'iron-market-history-' + lang);
      const r = await A.page.evaluate((w) => {
        const list = [...document.querySelectorAll(w + '.mk-lr.mk-g-hist')], out = [], ink = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        for (const li of list) {
          for (const e of li.querySelectorAll('.mk-nm > *, [data-c]')) if (e.scrollWidth > e.clientWidth + 1) out.push('cut: ' + e.textContent);
          const cells = [...li.children].filter((e) => ink(e).width).map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
          if (cells.some((c, i) => i && c.left < cells[i - 1].right - 1)) out.push('over each other: ' + li.textContent);
          const head = li.closest('.mk-rows').previousElementSibling.children[2].getBoundingClientRect(), at = li.querySelector('[data-c="at"]').getBoundingClientRect();
          if (Math.abs(head.left - at.left) > 24) out.push('the date is not under its head: ' + li.textContent);
        }
        return { n: list.length, out };
      }, W);
      if (r.n < 7 || r.out.length) fails.push('IM-18 History in ' + lang + ' ' + JSON.stringify(r));
      await end('IM-18', A);
    }
    if (runs('IM-11')) for (const lang of ['pl-PL', 'pt-BR']) {
      const A = await start('IM-11', { lang, dear: true, items: ['duskwood_wand_heavy', 'warlock_gloves_fitted', 'drakehide_gloves_reinforced', 'wolf_pelt'] });
      if (!A) continue;
      const bad = await A.page.evaluate((w) => {
        const out = [], ink = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, list = [...document.querySelectorAll(w + '.mk-lr.mk-g-browse')];
        if (list.length !== 4) out.push('CONTROL: ' + list.length + ' rows of 4');
        for (const li of list) for (const c of li.children) { const r = li.getBoundingClientRect(), b = ink(c); if (b.height && (b.top < r.top - 1 || b.bottom > r.bottom + 1)) out.push('out of its row: ' + c.textContent); if (c.scrollWidth > c.clientWidth + 1) out.push('cut: ' + c.textContent); }
        return out;
      }, W);
      await shot(A.page, 'iron-market-browse-' + lang);
      await rares(A.page);
      const tight = await A.page.evaluate((w) => { const d = [...document.querySelectorAll(w + '.mk-drops > .hh-tool')].pop(), r = document.querySelector(w + '.mk-tools > .hh-tool'); return !d || !r ? 'CONTROL: no lists' : d.getBoundingClientRect().right > r.getBoundingClientRect().left || d.scrollWidth > d.clientWidth + 1 ? 'the last list runs under Refresh' : ''; }, W);
      await tab(A.page, 'sell'); await A.page.click(W + '.mk-idx > .mk-tabx:nth-child(2)'); await A.page.waitForTimeout(300);
      for (const [n, what] of [[1, 'a dear one'], [2, 'pelts']]) {
        await A.page.click(W + '[data-l="stacks"] > .mk-lr:has-text("' + (n === 1 ? (lang === 'pl-PL' ? 'Różdżka' : 'Varinha') : lang === 'pl-PL' ? 'Wilcza' : 'Pele de Lobo') + '")'); await A.page.waitForTimeout(400);
        await shot(A.page, 'iron-market-sell-' + n + '-' + lang);
        const cap = await A.page.evaluate((w) => { const b = (s) => document.querySelector(w + s).getBoundingClientRect(), c = b('.mk-cap[data-c="left"]'), p = b('.mk-plate');
          return { out: c.left < b('.mk-scene').left || c.right > (p.left + p.right) / 2 - 114, says: document.querySelector(w + '.mk-cap').innerText }; }, W);
        if (cap.out || !(n === 1 ? /^2( |$)/ : /^30 \S/).test(cap.says)) bad.push('Sell, ' + what + ': under the left pan ' + JSON.stringify(cap));
        bad.push(...(await A.page.evaluate(PAST_DEAL, W)).map((x) => 'Sell, ' + what + ': ' + x));
        bad.push(...(await A.page.evaluate(WORDS_AT, W)).map((x) => 'Sell, ' + what + ': ' + x));
      }
      for (const x of bad.concat(tight || [])) fails.push('IM-11 ' + lang + ': ' + x);
      await end('IM-11', A);
    }
    if (runs('IM-13')) for (const viewport of NARROW) {
      const A = await start('IM-13', { lang: 'pl-PL', long: true, dear: true, own: OWN, items: ['wolf_pelt', 'duskwood_wand_heavy', 'warlock_gloves_fitted', 'drakehide_gloves_reinforced'] }, viewport);
      if (!A) continue;
      const { page } = A, size = ' at ' + viewport.width;
      const look = async (what) => {
        const bad = (await page.evaluate(LOOK, W)).concat(await page.evaluate(WORDS_AT, W), await page.evaluate(PAST_DEAL, W), await page.evaluate((w) => {
          const q = (s) => [...document.querySelectorAll(w + s)].find((e) => e.getClientRects().length), book = q('.mk-book'), list = [...book.querySelectorAll('.mk-lr, .mk-ls')].find((e) => e.offsetWidth), deal = q('.mk-deal'), out = [];
          const b = book.getBoundingClientRect(), c = q('.mk-ctr');
          if (c && c.getBoundingClientRect().top < b.bottom - 1) out.push('the counter stands beside the ledger');
          if (list && b.height < 3 * list.offsetHeight) out.push('the ledger holds under three rows: ' + Math.round(b.height) + ' px');
          if (deal && deal.getBoundingClientRect().left < innerWidth * .4) out.push('the deal is not beside its goods');
          const cv = book.querySelector('canvas'), g = cv.getContext('2d'), most = (x) => {   // the paper's own color down a column: a seam has another
            const px = g.getImageData(x, 20, 1, 60).data, n = {};
            for (let i = 0; i < px.length; i += 4) { const k = px[i] + ',' + px[i + 1] + ',' + px[i + 2]; n[k] = (n[k] || 0) + 1; }
            return Object.keys(n).sort((a, z) => n[z] - n[a])[0];
          };
          if (most(cv.width >> 1) !== most(cv.width >> 2)) out.push('a double page\'s seam runs through the rows');
          return out;
        }, W));
        if (bad.length) fails.push('IM-13 ' + what + size + ': ' + bad.slice(0, 4).join(' | '));
        await shot(page, 'narrow-market-' + what + '-' + viewport.width);
      };
      await look('browse');
      await page.click(W + '.mk-lr.mk-g-browse:nth-child(2)'); await page.waitForTimeout(500); await look('browse-long');
      await rares(page); await pick(page, 'trait', 'last_file'); await pick(page, 'rank', '2'); await look('rares');
      await tab(page, 'sell'); await look('sell');
      await page.click(W + '.mk-idx > .mk-tabx:nth-child(2)'); await page.waitForTimeout(300);
      await page.click(W + '[data-l="stacks"] > .mk-lr:has-text("Różdżka")'); await page.waitForTimeout(500); await look('sell-dear');
      for (const x of ['offers', 'mine', 'history']) { await tab(page, x); await look(x); }
      await end('IM-13', A);
    }
    if (runs('IM-2')) {
      const A = await start('IM-2');
      if (A) {
        const { page, s } = A;
        await page.fill(W + '[data-hs-act="mk-count"]', '5');
        await page.waitForTimeout(250);
        const sheet = await says(page, '.mk-sheet');
        if (!/50 gp 2 2 60 gp 9 3 /.test(sheet) || !/Buy 5 for 280 gp/.test(sheet)) fails.push('IM-2 five from 2 at 50 and 9 at 60 reads: ' + sheet.slice(0, 400));
        await page.click(W + '[data-hs-act="mk-buy"]');
        await page.waitForTimeout(400);
        if (!bodies(s, 'market_buy').length) await page.click(W + '[data-hs-act="mk-buy"]');
        await wait(page, (x) => /Bought 5/.test(document.querySelector(x).textContent), W + '.mk-msg', 5000);
        const b = bodies(s, 'market_buy').map((m) => [m.listing, m.qty, m.max_each].join());
        if (b.join(' ') !== [id(1) + ',2,50', id(2) + ',3,60'].join(' ')) fails.push('IM-2 the purchase asked ' + JSON.stringify(b));
        if (!/Bought 5 Wolf Pelts for 280 gp/.test(await says(page, '.mk-msg'))) fails.push('IM-2 the answer line reads ' + JSON.stringify(await says(page, '.mk-msg')));
        await end('IM-2', A);
      }
      /* asked for the bag and it has no space: the server sends the goods to Storage and its receipt says so (2344-market-to-storage.sql), so the line does too */
      for (const fullBag of [false, true]) {
        const F = await start('IM-2', { fullBag });
        if (!F) continue;
        const { page, s } = F;
        await page.click(W + '[data-hs-act="mi-deliver"][data-v="bag"]');
        await page.click(W + '[data-hs-act="mk-buy"]');
        await page.waitForTimeout(400);
        if (!bodies(s, 'market_buy').length) await page.click(W + '[data-hs-act="mk-buy"]');
        await wait(page, (x) => /Bought 1/.test(document.querySelector(x).textContent), W + '.mk-msg', 5000);
        const line = await says(page, '.mk-msg'), asked = bodies(s, 'market_buy').map((m) => m.deliver).join();
        if (asked !== 'bag' || !line.includes(fullBag ? 'Sent to Storage' : 'Sent to Inventory')) fails.push(`IM-2 a purchase for ${fullBag ? 'a full' : 'the'} bag asked for ${asked} and reads ${JSON.stringify(line)}`);
        await end('IM-2', F);
      }
    }
    if (runs('IM-12')) for (const last of ['bought', 'gone']) {
      /* the last one bought, or gone at the press: the sheet stays on Buy with nothing to press, so a second press in the same place posts no Wanted */
      const A = await start('IM-12', { last });
      if (!A) continue;
      const { page, s } = A, go = W + '[data-hs-act="mk-buy"]';
      await page.click(go);
      await page.waitForTimeout(400);
      if (!bodies(s, 'market_buy').length) await page.click(go);
      const said = last === 'gone' ? /Listing no longer available/ : /Bought 1 Wolf Pelt/;
      await wait(page, (x) => !!document.querySelector(x).textContent.trim(), W + '.mk-msg', 5000);
      await page.waitForTimeout(1200);
      if (!said.test(await says(page, '.mk-msg'))) fails.push('IM-12 ' + last + ': the answer line reads ' + JSON.stringify(await says(page, '.mk-msg')));
      const got = await page.evaluate((w) => { const b = document.querySelector(w + '[data-hs-act="mk-buy"]'); return { want: !!document.querySelector(w + '[data-hs-act="mw-post"]'), buy: !!b, off: !!b && b.disabled }; }, W);
      if (got.want || !got.buy || !got.off) fails.push('IM-12 ' + last + ': none left, and the sheet shows ' + JSON.stringify(got));
      await page.click(W + '[data-face="want"]');
      if (!(await wait(page, (x) => !!document.querySelector(x), W + '[data-hs-act="mw-post"]', 3000))) fails.push('IM-12 ' + last + ': the Wanted face does not open');
      await end('IM-12', A);
    }
    if (runs('IM-3')) for (const old of [true, false]) {
      const A = await start('IM-3', { old });
      if (!A) continue;
      const { page, s } = A;
      await rares(page);
      const has = await page.evaluate((x) => !!document.querySelector(x), W + '[data-drop="trait"]');
      if (has === old) fails.push('IM-3 the Trait list ' + (old ? 'stands before the server reads a Trait' : 'is missing'));
      if (has && !old) {
        await pick(page, 'trait', 'last_file'); await pick(page, 'rank', '2');
        const last = bodies(s, 'market_pieces').pop();
        if (last.trait !== 'last_file' || last.min_rank !== 2) fails.push('IM-3 Last File at rank II asked for ' + JSON.stringify(last));
      }
      await end('IM-3', A);
    }
    if (runs('IM-3')) {
      const A = await start('IM-3', { drops: true });
      if (A) {
        const { page, s } = A;
        await rares(page); await pick(page, 'trait', 'last_file'); await page.waitForTimeout(500);
        const last = bodies(s, 'market_pieces').pop(), says3 = await says(page, '[data-drop="trait"]');
        if ('trait' in last || !/All Traits/.test(says3)) fails.push('IM-3 a page that dropped the Trait passes for filtered: the list says ' + JSON.stringify(says3) + ', the last read asked ' + JSON.stringify(last));
        await end('IM-3', A);
      }
    }
    if (runs('IM-4')) for (const old of [true, false]) {
      const A = await start('IM-4', { old });
      if (!A) continue;
      const { page } = A;
      await tab(page, 'history');
      const sums = [await says(page, '[data-s="spent"]'), await says(page, '[data-s="received"]')];
      if (old ? sums.join('') : !/98,765 gp/.test(sums[0]) || !/4,321 gp/.test(sums[1])) fails.push('IM-4 the 30-day sums ' + (old ? 'stand with none sent: ' : 'are not the server\'s: ') + JSON.stringify(sums));
      const spent = (await rowsOf(page, 'spent')).join(' ; '), got = (await rowsOf(page, 'got')).join(' ; '), back = (await rowsOf(page, 'back')).join(' ; ');
      if (!/5 Wolf Pelts Listing Fee, listed at 70 gp each .* 4 gp ;/.test(spent)) fails.push('IM-4 a listing\'s fee reads as a price for each: ' + spent);
      if (!/Posting Fee.* 5 gp$/.test(spent) || /505/.test(spent)) fails.push('IM-4 a Wanted\'s posting reads: ' + spent);
      if (!/Sold.*144 gp/.test(got) || !/Wanted Listing Canceled.*40 gp/.test(back)) fails.push('IM-4 a sale into a Wanted and a Wanted taken back read: ' + got + ' / ' + back);
      if (!/144 gp/.test(got) || !/173 gp/.test(got)) fails.push('IM-4 two equal lots sold at one instant show ' + got);
      if (!/Rare Helmet Wanted Listing Expired.* 900 gp/.test(back)) fails.push('IM-4 a Wanted for any Rare helmet that ran out reads: ' + back);
      await tab(page, 'mine');
      const mine = await says(page, '.mk-sums');
      if (old ? /Gold Earned/.test(mine) : !/Gold Earned \(30 Days\)\s*4,321 gp/.test(mine)) fails.push('IM-4 My Listings\' Gold Earned is not the server\'s 30 days: ' + mine);
      await end('IM-4', A);
    }
    if (runs('IM-5')) {
      const A = await start('IM-5', { closed: true });
      if (A) {
        const { page, s } = A;
        for (const t of ['browse', 'sell']) { await tab(page, t); if (!/Market Closed/.test(await says(page, '.mk-shut')) || (await says(page, '.mk-sheet'))) fails.push('IM-5 ' + t + ' with the Market closed reads: ' + (await says(page, '.mk-leaves')) + ' / ' + (await says(page, '.mk-sheet'))); }
        await tab(page, 'mine');
        const cancel = W + '[data-hs-act="mk-cancel"]';
        await page.click(cancel); await page.waitForTimeout(250);
        if (!bodies(s, 'market_cancel').length) await page.click(cancel);
        await page.waitForTimeout(500);
        if (bodies(s, 'market_cancel').length !== 1) fails.push('IM-5 My Listings did not cancel once: ' + JSON.stringify(bodies(s, 'market_cancel')));
        await A.ctx.close();   // the closed market's refusals are the console's by design
      }
    }
    if (runs('IM-7')) {
      const A = await start('IM-7', { wanted: true });
      if (A) {
        const { page, s } = A;
        await tab(page, 'sell');
        await page.click(W + '[data-l="stacks"] [data-item="wolf_pelt"]'); await page.waitForTimeout(500);
        const ask = page.locator(W + '[data-hs-act="ms-ask"]'), first = await ask.inputValue(), sheet = await says(page, '.mk-sheet');
        if (/Shop Pays More/i.test(sheet)) fails.push('IM-7 the sheet opens at ' + first + ', under what the Shop pays: ' + sheet.slice(-260));
        if (first === '45' || !/Wanted ?45 gp each/i.test(sheet)) fails.push('IM-7 the first price is ' + first + ' with a Wanted at 45 beside it; the sheet reads: ' + sheet.slice(-260));
        await ask.fill('44'); await page.waitForTimeout(250);
        const n = Number(await page.locator(W + '[data-hs-act="ms-qty"]').inputValue()), pays = await says(page, '.mk-sum'), sale = n * 45, cut = Math.ceil(sale * 0.04);
        if (!pays.includes('Listing Fee 0 gp') || !pays.includes((sale - cut).toLocaleString('en-US') + ' gp')) fails.push('IM-7 ' + n + ' at 44 to a Wanted at 45 pay ' + (sale - cut) + ' and no fee, but the sheet reads: ' + pays);
        /* what a Wanted takes at once is a sale, not a listing; above its price it is a listing again */
        const does = () => says(page, '[data-b="go"]'), sells = await does();
        await ask.fill('46'); await page.waitForTimeout(250); const lists = await does(); await ask.fill('44'); await page.waitForTimeout(250);
        if (!new RegExp('^Sell ' + n + ' for ', 'i').test(sells) || !new RegExp('^List ' + n + ' for ', 'i').test(lists)) fails.push('IM-7 at 44 and at 46 to a Wanted at 45 the button says ' + JSON.stringify([sells, lists]));
        const go = await page.locator(W + '[data-b="go"]').boundingBox(), press = () => page.mouse.click(go.x + go.width / 2, go.y + go.height / 2);
        await press(); await page.waitForTimeout(900); await press(); await page.waitForTimeout(500);
        const asked = bodies(s, 'market_list');
        if (asked.length !== 1 || asked[0].item !== 'wolf_pelt') fails.push('IM-7 two presses in one place listed ' + JSON.stringify(asked));
        if (!/^Select an Item$/i.test(await says(page, '.mk-sheet'))) fails.push('IM-7 after a listing the counter reads: ' + (await says(page, '.mk-sheet')).slice(0, 120));
        await page.click(W + '[data-l="stacks"] [data-item="slime_gel"]'); await page.waitForTimeout(400);
        if (!/^Slime Gel/i.test(await says(page, '.mk-sheet')) || !(await says(page, '[data-b="go"]'))) fails.push('IM-7 a stack picked after a listing reads: ' + (await says(page, '.mk-sheet')).slice(0, 120));
        await end('IM-7', A);
      }
    }
    if (runs('IM-7')) {
      /* two Wanted listings: the quantity is both of theirs and 45 gp only the higher one's, so nothing says 40 at 45 */
      const A = await start('IM-7', { wanted: 'two' });
      if (A) {
        const { page } = A;
        await tab(page, 'sell'); await page.click(W + '[data-l="stacks"] [data-item="wolf_pelt"]'); await page.waitForTimeout(500);
        const row = await says(page, '.mk-ask.is-bids'), deal = await says(page, '.mk-terms');
        if (!/^Up to 45 gp 40 Wanted$/i.test(row) || !/Wanted ?Up to 45 gp each/i.test(deal)) fails.push('IM-7 two Wanted listings read as one at the higher price: ' + JSON.stringify([row, deal]));
        await end('IM-7', A);
      }
    }
    if (runs('IM-8')) {
      const A = await start('IM-8');
      if (A) {
        const { page } = A, open = () => page.evaluate((w) => [!!document.querySelector(w + '.hw-mk'), !document.querySelector(w + '.mk-pop')?.hidden], W);
        await page.click(W + '[data-hs-act="mi-drop"][data-drop="sort"]'); await page.waitForTimeout(250);
        const before = await open();
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        const after = await open();
        if (before.join() !== 'true,true' || after.join() !== 'true,false') fails.push('IM-8 [Market open, list open] was ' + before + ' and after Escape ' + after);
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        if ((await open())[0]) fails.push('IM-8 a second Escape does not close the Market');
        await end('IM-8', A);
      }
    }
    if (runs('IM-10')) {
      const A = await start('IM-10', { long: true, own: OWN });
      if (A) {
        const { page, s } = A, num = (x) => Number(String(x).replace(/[^0-9]/g, ''));
        await tab(page, 'sell'); await page.click(W + '.mk-idx [data-from="pieces"]'); await page.waitForTimeout(400);
        await page.click(W + '[data-l="own"] .mk-lr'); await page.waitForTimeout(500);
        const ask = page.locator(W + '[data-hs-act="mp-ask"]'), nets = async (n) => { await ask.fill(String(n)); await page.waitForTimeout(250); return [num(await says(page, '.mk-tot > b')), /Shop Pays More/.test(await says(page, '.mk-deal'))]; };
        await ask.fill('9999'); await page.click(W + '[data-chip="match"]'); await page.waitForTimeout(250);
        const match = num(await ask.inputValue()), at0 = await nets(match), under = await nets(match - 1), label = num(await says(page, '[data-chip="match"]'));
        if (match !== label || at0[0] < 7031 || at0[1] || under[0] >= 7031 || !under[1]) fails.push('IM-10 Match Shop asks ' + match + ' (its label ' + label + ') and pays [net, the Shop pays more] ' + JSON.stringify([at0, under]) + ', the Shop 7,031');
        await tab(page, 'browse'); await page.click(W + '[data-cat="pieces"]'); await page.waitForTimeout(500);
        await page.click(W + '[data-l="rares"] .mk-lr'); await page.waitForTimeout(400);
        for (let i = 0; i < 2 && !bodies(s, 'market_piece_buy').length; i++) { await page.click(W + '[data-b="go"]'); await page.waitForTimeout(700); }
        const line = await page.evaluate((x) => { const e = document.querySelector(x); return [e.innerText.replace(/\s+/g, ' ').trim(), e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1]; }, W + '.mk-msg');
        await shot(page, 'iron-market-rare-bought-1366');
        if (!/^Bought Rare Studded Leather Bracers for 30,000 gp\.$/.test(line[0]) || !line[1]) fails.push('IM-10 after a Rare is bought the line [text, whole] is ' + JSON.stringify(line));
        await end('IM-10', A);
      }
    }
    if (runs('IM-16')) {
      const A = await start('IM-16', { own: OWN, pays: [OWN.pieces[0].id, 12000], goods: { wolf_pelt: 45, slime_gel: 5 } });
      if (A) {
        const { page, s } = A;
        await tab(page, 'sell'); await page.click(W + '[data-from="storage"]'); await page.waitForTimeout(700);
        const list = await rowsOf(page, 'stacks'), named = list.filter((x) => /Wanted/.test(x));
        if (!/^Wolf Pelt Wanted 45 gp 30 /.test(list[0] || '') || named.length !== 1) fails.push('IM-16 Sell with a Wanted at 45 for a pelt and one at the Shop\'s 5 for a gel lists ' + JSON.stringify(list.slice(0, 4)));
        await page.click(W + '[data-from="pieces"]'); await page.waitForTimeout(500);
        const rare = await rowsOf(page, 'own');
        if (!/12,000 gp$/.test(rare[0] || '')) fails.push('IM-16 a Rare a Wanted would take lists as ' + JSON.stringify(rare));
        const n = [bodies(s, 'market_wants').length, bodies(s, 'market_piece_wants').length];
        if (n.join() !== '1,1') fails.push('IM-16 one opening asked [market_wants, market_piece_wants] ' + n);
        await page.keyboard.press('m'); await openWin(page, 'b', 'inventory');
        await wait(page, () => !!document.querySelector('[data-hs-win="inventory"] li[data-item="slime_gel"]'), null, 5000);
        A.s.answer = { 'hr-accrue': stub(A.s, { own: OWN, pays: [OWN.pieces[0].id, 12000], goods: { slime_gel: 90 } }) };
        await page.keyboard.press('b'); await page.waitForTimeout(400); await openWin(page, 'b', 'inventory');
        const face = async (sel) => { const e = await page.$('[data-hs-win="inventory"] ' + sel); if (!e) return 'no ' + sel; await e.click(); await page.waitForTimeout(700); return page.evaluate(() => (document.querySelector('.iv-item .it-head') || {}).innerText || ''); };
        await page.click('[data-hs-win="inventory"] .iv-tabs > [data-cat="rares"]'); await page.waitForTimeout(300);
        const rareHead = (await face('li[data-piece]')).replace(/\s+/g, ' ');
        if (!/Wanted 12,000 gp/.test(rareHead)) fails.push('IM-16 a wanted Rare\'s window reads: ' + rareHead);
        await end('IM-16', A);
      }
    }
    if (runs('IM-17')) {
      const A = await start('IM-17', { own: { pieces: [Object.assign({}, OWN.pieces[0], { id: id(21), sell: 9031 }), OWN.pieces[0]] }, all: { oak_log: [90, 200], wolf_pelt: [45, 12] }, wantMine: true });
      if (A) {
        const { page, s } = A;
        await page.click(W + '.mk-tabx[data-cat="wanted"]'); await page.waitForTimeout(700);
        const list = await rowsOf(page, 'wanted'), want = [/^Rare Body 2 owned · Last File II 1 9,000 gp$/, /^Wolf Pelt 33 owned 12 45 gp$/, /^Rare Body Any Trait III 1 9,500 gp$/, /^Oak Log 200 90 gp$/];
        if (!want.every((re, i) => re.test(list[i] || '')) || list.slice(4).join() !== 'Slime Gel Yours 3 20 gp') fails.push('IM-17 the Wanted list reads ' + JSON.stringify(list));
        fails.push(...(await page.evaluate(LOOK, W)).map((x) => 'IM-17 ' + x));
        if (bodies(s, 'market_wants').length !== 1 || bodies(s, 'market_wants')[0].items) fails.push('IM-17 opening Wanted asked ' + JSON.stringify(bodies(s, 'market_wants')));
        await page.click(W + '[data-want="oak_log"]'); await page.waitForTimeout(400);
        const none = await says(page, '.mk-deal');
        if (!/Not Enough Items/.test(none) || !(await page.locator(W + '[data-b="go"]').isDisabled())) fails.push('IM-17 goods not held read ' + none);
        await page.click(W + '[data-want^="own:"]'); await page.waitForTimeout(400);
        if ((await says(page, '[data-b="go"]')) !== 'Cancel Listing') fails.push('IM-17 the account\'s own Wanted offers ' + (await says(page, '[data-b="go"]')));
        await page.click(W + '[data-want="wolf_pelt"]'); await page.waitForTimeout(400);
        const at0 = await page.locator(W + '[data-b="go"]').boundingBox(), spot = [at0.x + at0.width / 2, at0.y + at0.height / 2];
        await page.mouse.click(...spot, { clickCount: 2, delay: 20 }); for (const ms of [200, 300]) { await page.waitForTimeout(ms); await page.mouse.click(...spot); }
        await page.waitForTimeout(900);
        if (bodies(s, 'market_list').length) fails.push('IM-17 a double press on Sell listed ' + JSON.stringify(bodies(s, 'market_list')));
        if (await page.evaluate((x) => (document.querySelector(x) || { disabled: true }).disabled, W + '[data-b="go"]')) fails.push('IM-17 List stays off after the wait');
        const sell = [await page.evaluate((w) => (document.querySelector(w + '.hw-mk') || {}).dataset.leaf, W), await says(page, '.mk-sheet .mk-t'), await page.evaluate((x) => (document.querySelector(x) || {}).value, W + '[data-hs-act="ms-qty"]')];
        if (sell.join() !== 'stacks,Wolf Pelt,12') fails.push('IM-17 Sell on a Wanted opens [page, item, quantity] ' + JSON.stringify(sell));
        await tab(page, 'browse'); await page.click(W + '[data-want^="rare:"]'); await page.waitForTimeout(400); await page.click(W + '[data-b="go"]'); await page.waitForTimeout(500);
        const rare = await page.evaluate((x) => (document.querySelector(x) || { getAttribute: () => '' }).getAttribute('data-piece'), W + '[data-l="own"] .mk-lr.is-sel');
        if (rare !== OWN.pieces[0].id) fails.push('IM-17 Sell on a Rare Wanted opens ' + rare + ', not the cheapest that fits');
        await end('IM-17', A);
      }
    }
    if (runs('IM-15')) {
      const A = await start('IM-15', { own: OWN, pays: [OWN.pieces[0].id, 12000], back: { at: at(-0.1), hero: 0, what: 'returned', item_id: 'wolf_pelt', qty: 45, gold: 0, reason: 'expired' } });
      if (A) {
        const { page, s } = A;
        await tab(page, 'sell'); await page.click(W + '.mk-idx [data-from="pieces"]'); await page.waitForTimeout(400);
        await page.click(W + '[data-l="own"] .mk-lr'); await page.waitForTimeout(500);
        const ask = page.locator(W + '[data-hs-act="mp-ask"]'), at0 = async (n) => { await ask.fill(String(n)); await page.waitForTimeout(250); return [await says(page, '.mk-deal'), await says(page, '[data-b="go"]')]; };
        const met = await at0(9000), over = await at0(13000), sheet = await says(page, '.mk-sheet');
        await shot(page, 'iron-market-rare-wanted-1366');
        if (!/Wanted 12,000 gp/.test(sheet)) fails.push('IM-15 a Rare\'s sheet does not show the Wanted that would take it: ' + sheet);
        if (!/11,520 gp/.test(met[0]) || !/Listing Fee 0 gp/.test(met[0]) || met[1] !== 'Sell for 12,000 gp') fails.push('IM-15 a price a Wanted meets reads [deal, press] ' + JSON.stringify(met));
        if (!/130 gp/.test(over[0]) || !/12,350 gp/.test(over[0]) || !/13,000/.test(over[1]) || /Sell for/.test(over[1])) fails.push('IM-15 a price over the Wanted reads [deal, press] ' + JSON.stringify(over));
        if (bodies(s, 'market_piece_wants').length !== 1) fails.push('IM-15 typing a price asked the Wanted ' + bodies(s, 'market_piece_wants').length + ' times');
        await tab(page, 'history'); await page.click(W + '[data-hs-act="mk-list-again"][data-qty="45"]'); await page.waitForTimeout(400);
        const qty = await page.locator(W + '[data-hs-act="ms-qty"]').inputValue();
        if (qty !== '30') fails.push('IM-15 List Again of 45 with 30 in Storage fills ' + qty);
        await end('IM-15', A);
      }
    }
    if (runs('IM-9')) fails.push(...await watchRule(ROOT));
    if (runs('IM-6')) {
      const A = await start('IM-6', { live: true });
      if (A) {
        const r = await A.page.evaluate((w) => ({ live: !!document.querySelector(w + '.hw-mk-browse'), iron: document.querySelectorAll(w + '.is-iron, ' + w + '.mk-book').length, sheet: !!document.querySelector('link[href*="iron-market.css"]') }), W);
        if (!r.live || r.iron || r.sheet) fails.push('IM-6 with the switch off the window is not the live one: ' + JSON.stringify(r));
        await end('IM-6', A);
      }
    }
  });
}

/* THE SALE WATCH (src/shell/market-watch.js) on a clock of its own: an account that signs in with nothing listed, lists one stack in the window,
   and sells it while it looks on. `base` the tree to judge. */
async function watchRule(base) {
  const fails = [], imp = (p) => import(pathToFileURL(join(base, p)).href);
  const [{ mountMarketWatch }, { marketMine }] = await Promise.all([imp('src/shell/market-watch.js'), imp('src/session/market-intents.js')]);
  /* a page loaded with a sale the player was not told of: a reload mid-play reads the same, so the new interface never says "while you were away" */
  for (const skin of ['iron', null]) {
    const said = [], cs = { status: 'open', record: { residue: {} }, edgeIntent: async () => ({ ok: true, body: { ok: true, rules: RULES, listings: [], pieces: [], history: [{ at: '2026-12-23T00:00:00Z', hero: 0, what: 'sold', item_id: 'wolf_pelt', qty: 5, gold: 216, each: 45, cut: 9 }] } }), setResidue() {}, load() {} };
    const win = { document: { hidden: false, documentElement: { getAttribute: (k) => (k === 'data-ui' ? skin : null) } }, setTimeout: () => 0, clearTimeout() {} };
    mountMarketWatch(win, { viewed: 0, character: () => cs, characters: () => [cs], subscribe: () => () => {} }, { say: (c, n) => said.push(n.text) });
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    if (said.length !== 1 || /while you were away/.test(said[0]) === !!skin || (skin && !/sold 5 Wolf Pelts? for 225 gp/.test(said[0]))) fails.push('IM-9 a sale found on ' + (skin ? 'loading' : 'signing in with the switch off') + ' said ' + JSON.stringify(said));
  }
  for (const skin of ['iron', null]) {
    let now = Date.UTC(2026, 11, 23), reads = 0, loads = 0, sold = false, listed = false;
    const real = Date.now, timers = [], said = [];
    Date.now = () => now;
    try {
      const body = () => ({ ok: true, rules: RULES, listings: listed && !sold ? [{ id: id(1) }] : [], pieces: [],
        history: sold ? [{ at: new Date(now).toISOString(), hero: 0, what: 'sold', item_id: 'wolf_pelt', qty: 5, gold: 216, each: 45, cut: 9 }] : [] });
      const cs = { status: 'open', record: { residue: {} }, edgeIntent: async () => { reads++; return { ok: true, body: body() }; }, setResidue(k, v) { this.record.residue[k] = v; }, load() { loads++; } };
      const win = { document: { hidden: false, documentElement: { getAttribute: (k) => (k === 'data-ui' ? skin : null) } }, setTimeout: (fn, ms) => timers.push({ fn, at: now + ms }), clearTimeout() {} };
      const watch = mountMarketWatch(win, { viewed: 0, character: () => cs, characters: () => [cs], subscribe: () => () => {} }, { say: (c, n) => said.push(n.text) });
      const run = async (ms) => { for (const end = now + ms; now < end;) { now += 1000; for (const x of timers.splice(0)) if (x.at <= now) x.fn(); else timers.push(x); await new Promise((r) => setImmediate(r)); } };
      await run(120000);
      const quiet = reads;
      listed = true; await marketMine(cs);          // the window reads its listings after the press that made one
      await run(10000); const at = reads; sold = true;
      await run(65000);
      if (quiet !== 1) fails.push('IM-9 with nothing listed the watch read ' + quiet + ' times in two minutes');
      if (said.length !== 1 || !/5 Wolf Pelts? for 225 gp\. Received: 216 gp$/.test(said[0]) || loads !== 1) fails.push('IM-9 a sale of a stack listed after sign-in, switch ' + (skin ? 'on' : 'off') + ': said ' + JSON.stringify(said) + ', the hero read again ' + loads + ' time(s)');
      if (reads - at > 2) fails.push('IM-9 the watch read ' + (reads - at) + ' times in 65 seconds');
      watch.destroy();
    } finally { Date.now = real; }
  }
  return fails;
}
/* a planted src judged by the watch's rule alone, in a copy of its own */
async function plantedWatch(over) {
  const dir = await mkdtemp(join(tmpdir(), 'iron-market-'));
  try {
    await cp(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
    await writeFile(join(dir, 'package.json'), await readFile(join(ROOT, 'package.json')));
    for (const [f, text] of Object.entries(over)) await writeFile(join(dir, f), text);
    return await watchRule(dir);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

const WLIST = 'src/shell/windows/market/iron-wanted.js', RARES = 'src/shell/windows/market/iron-rares.js', SELL = 'src/shell/windows/market/iron-sell.js', WATCH = 'src/shell/market-watch.js', BOOKS = 'src/shell/windows/market/iron-books.js', IRON = 'src/shell/windows/market/iron.js';
const MUTANTS = [
  ['IM-18 a fee\'s line keeps to the name\'s column', 'src/styles/iron-market.css', '.mk-g-hist:not(:has(button)) > .mk-nm', '.mk-g-hist:has(.none) > .mk-nm'],
  ['IM-13 a price is wider than its press', 'src/styles/iron-market.css', 'letter-spacing: 0; line-height: .9; white-space: normal; }', '}'],
  ['IM-11 a long name under the pan runs over the plate', 'src/shell/windows/market/iron-scales.js', 'if (c.offsetWidth > room) text(c, S.few);', ''],
  ['IM-13 the scales stay beside the ledger on half a screen', 'src/styles/iron-market.css', '@container market-tall (max-width: 1120px)', '@container market-tall (max-width: 300px)'],
  ['IM-13 one leaf over the other on a double page', IRON, "getComputedStyle(root.querySelector('.mk-leaves')).flexDirection === 'row'", 'true'],
  ['IM-13 the index runs down past the shorter page', 'src/styles/iron-market.css', 'width: auto; flex-direction: row; }', 'width: auto; }'],
  ['IM-11 the names keep the English columns', 'src/styles/iron-market.css', ':not(:lang(en)) .mk-g-browse { grid-template-columns: 44px minmax(0, 1fr) 72px 78px 100px; }', ':not(:lang(en)) .mk-g-browse { --x: 0; }'],
  ['IM-11 three lists keep their air', 'src/styles/iron-market.css', 'padding-inline: calc(3 * var(--m-ap)); letter-spacing: 0; }', 'padding-inline: calc(24 * var(--m-ap)); letter-spacing: 0; }'],
  ['IM-1 the chat lines lie over the window and take its presses', 'src/styles/iron-hud.css', '.is-under-dock :is(.hi-bar, .hi-piece) { visibility: hidden; }', '.is-under-dock :is(.hi-bar, .hi-piece) { visibility: visible; }'],
  ['IM-1 Post Wanted goes back into the row of lists', IRON, "rares: () => '<span class=\"mk-drops\"></span><i class=\"mk-sp\"></i>',", "rares: () => '<span class=\"mk-drops\"></span><i class=\"mk-sp\"></i>' + IK.btn(t('market.mi_post_wanted'), { act: 'mw-popen' }),"],
  ['IM-12 the last one bought, and Post Wanted takes the place of Buy', 'src/shell/windows/market/iron-browse.js', "if (sc.iron.bought === sc.pick) return 'buy';", ''],
  ['IM-3 the Trait list stands for a server that cannot read it', RARES, 'if (!sc.rares.byTrait) return out;', ''],
  ['IM-3 a page that dropped the Trait passes for filtered', 'src/shell/windows/market/state.js', "if (!f.byTrait && f.trait) { f.trait = ''; f.rank = 1; setTimeout(() => readRares(ctx, cs, sc), 0); return null; }", ''],
  ['IM-3 the rank picked is not asked for', 'src/session/market-intents.js', '  if (o && o.minRank) m.min_rank = o.minRank;\n', ''],
  ['IM-4 a Wanted\'s held gold reads as spent', BOOKS, "(h.what === 'wanted' ? h.fee || 0 : Math.abs(h.gold))", 'Math.abs(h.gold)'],
  ['IM-4 a Rare Wanted that ran out is left out of History', 'src/shell/windows/market/state.js', 'h && !h.item ? critOf(raw.crit) : null', 'null'],
  ['IM-4 a sale into a Wanted reads as the Wanted\'s end', BOOKS, "(h.isWanted && WANTED_BACK[h.what])", "(h.isWanted && WANTED_BACK.cancelled)"],
  ['IM-4 Gold Earned counts the listings still up', BOOKS, "gp(sum.received), 'gold']]", "gp(goods.reduce((n, l) => n + l.received, 0)), 'gold']]"],
  ['IM-7 the next stack takes the listed one\'s place', 'src/shell/windows/market/sell.js', 'f.pick = null; f.rest = true;', 'f.pick = null;'],
  ['IM-7 the first price is another player\'s', SELL, 'fillPrice(sc, id, s, null, bid, have.qty);', 'fillPrice(sc, id, s, page ? page.bids : null, bid, have.qty);'],
  ['IM-7 a sale to a Wanted reads as a listing', SELL, 'sold: now > 0 && !rest', 'sold: false'],
  ['IM-7 a sale to a Wanted is charged the listing fee', SELL, 'bids && bids.orders === 1 ? bids.bestEach : 0', '0'],
  ['IM-4 two equal trades of one instant show as one', BOOKS, "key: twinKeys((h) => [h.at, h.what, h.item || h.crit.slot, h.qty, h.piece && h.piece.id ? h.piece.id : ''].join(':'))", "key: (h) => [h.at, h.what, h.item || h.crit.slot, h.qty].join(':')"],
  ['IM-4 a listing\'s fee reads as a price for each', BOOKS, "const FEES = Object.freeze(['listed', 'wanted']);", 'const FEES = Object.freeze([]);'],
  ['IM-10 the match forgets the listing fee', 'src/shell/market-model.js', '- feeOf(rules, qty, ask) < qty * each) ask++;', '< qty * each) ask++;'],
  ['IM-10 the press asks another price than its label', 'src/shell/windows/market/sell-pieces.js', 'f.pask = String(c.ask);', 'f.pask = String(c.ask + 1);'],
  ['IM-10 the line after a purchase is cut', 'src/styles/iron-market.css', 'white-space: normal; text-wrap: balance; color: var(--k-value); }', 'white-space: nowrap; color: var(--k-value); }'],
  ['IM-7 two Wanted listings read as one', 'src/shell/windows/market/iron-parts.js', "(bids.orders > 1 ? t('market.mi_up_to', { gold }) : gold)", 'gold'],
  ['IM-17 Wanted lists by price alone', WLIST, 'Number(b.n > 0) - Number(a.n > 0) || ', ''],
  ['IM-17 a Rare under the rank asked for counts as held', 'src/shell/market-wanted.js', 'x.rank >= c.minRank) : Math.max(1, ...p.traits.map((x) => x.rank)) >= c.minRank', 'true) : true'],
  ['IM-17 the account\'s own Wanted is left out', WLIST, '.map((x) => x.w).concat(own)', '.map((x) => x.w)'],
  ['IM-17 Sell on a Wanted takes the bag\'s few over Storage\'s many', WLIST, "have.bag >= Math.min(w.top, have.storage) ? 'bag'", "have.bag ? 'bag'"],
  ['IM-17 a double press on Sell sells', 'src/shell/windows/market/state.js', 'Date.now() < sc.sell.calm', 'false'],
  ['IM-17 Sell on a Rare Wanted opens the first that fits', WLIST, '.sort((a, b) => (a.sell || 0) - (b.sell || 0))', ''],
  ['IM-17 Sell on a Wanted opens nothing', WLIST, "sellStack(sc, w.crit", "void (sc, w.crit"],
  ['IM-16 a wanted stack stays in its alphabetical place', SELL, 'return w.length ? w.concat(', 'return 0 ? w.concat('],
  ['IM-16 a wanted stack does not say its price', SELL, "want === null ? '' : t('market.want_tip_k') + ' ' + gp(want)", "''"],
  ['IM-16 a Wanted the Shop matches is named', SELL, '(bid === null || each > bid) ? each : null', 'true ? each : null'],
  ['IM-16 the item\'s window keeps quiet about a Wanted', 'src/shell/windows/inventory/iron-item.js', 'if (want && (price', 'if (0 && (price'],
  ['IM-15 a Rare\'s sheet leaves out another player\'s Wanted', SELL, "best !== null ? [t('market.want_head'), gp(best), 'gold'] : null, ", ''],
  ['IM-15 a Rare a Wanted takes at once is charged the listing fee', SELL, 'sold = best !== null && ask > 0 && ask <= best', 'sold = false'],
  ['IM-15 List Again fills more than Storage holds', 'src/shell/windows/market/ledger.js', 'back && held ? Math.min(back, held.qty) : back', 'back'],
  ['IM-8 Escape closes the Market over its open list', IRON, "if (e.key === 'Escape' && !root.querySelector('.mk-pop').hidden", "if (false && !root.querySelector('.mk-pop').hidden"],
  ['IM-9 a listing made after sign-in is never watched', WATCH, '    hearNewest();\n    const every', '    const every'],
  ['IM-9 the sale notice says gold where the Market says gp', 'src/data/text/shop.js', 'for {price} gp. Received: {got} gp\',\n  news_sold_lots', 'for {price} gold. Received: {got} gold\',\n  news_sold_lots'],
  ['IM-14 three headings run together', 'src/styles/iron-market.css', 'minmax(0, .75fr) minmax(0, 1fr) minmax(0, 1.15fr); padding-inline: calc(2 * var(--m-ap));', 'minmax(0, 1.8fr) minmax(0, .4fr) minmax(0, .7fr); padding-inline: calc(3 * var(--m-ap));'],
  ['IM-14 a small laptop keeps the scales over the order', 'src/styles/iron-market.css', '.is-low:not([data-leaf="closed"]) .mk-scene { display: none; }', '.is-low .mk-scene { opacity: .9; }'],
  ['IM-14 New Offer opens its whole store on a short screen', 'src/styles/iron-market.css', '.is-short .mk-socks { max-height: calc(24 * var(--m-ap));', '.is-short .mk-socks { max-height: none;'],
  ['IM-9 a reload is called an absence', WATCH, '!told && !iron()', '!told'],
  ['IM-9 a sale leaves the gold as it was', WATCH, '    if (rows.length) cs.load();\n', ''],
  ['IM-5 Sell asks a closed Market', IRON, "if (sc.closed && (sc.tab === 'browse' || sc.tab === 'sell')) return 'closed';", "if (sc.closed && sc.tab === 'browse') return 'closed';"],
];

async function main() {
  const g = { guard: 'tests/iron-market.mjs', green: 'every tab whole in view at both sizes, one buy a listing at its price, Traits asked by id where the server reads them, honest sums, a closed Market shut, and the live window untouched with the switch off',
    pure: () => watchRule(ROOT), checks, mutants: MUTANTS, companion: {}, judges: { 'IM-9': plantedWatch } };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
