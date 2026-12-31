// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/state.js — THE MARKET WINDOW'S SCRATCH AND ITS READS.
//
// One scratch per character session. Nothing here is the market: every row is the
// server's last answer (market_browse / market_item / market_mine, each rate-gated by
// the server), read when the window opens, after a press, and on Refresh. A press that
// loses its answer keeps its gesture (sc.gesture) and its keys, so the next press sends
// the same ones and the server replays its decision (market-intents.js).
// ════════════════════════════════════════════════════════════════════════
import { forgeOpen } from '../../../session/piece-sections.js';
import { marketBrowse, marketItem, marketMine, marketPieces, marketPieceWants, marketWanted, mineNow } from '../../../session/market-intents.js';
import { marketKey } from '../../../session/market-gesture.js';
import { rulesOf, summaryOf, asksOf, listingOf, goldWords, MARKET_TABS } from '../../market-model.js';
import { piecesPageOf, minePieceOf } from '../../market-pieces.js';
import { historyRowOf, offersOf } from '../../market-news.js';
import { bidsOf, wantedOf, critOf, wantedListOf } from '../../market-wanted.js';
import { pieceWantsOf, demandOpened } from '../../market-demand.js';
import { takeStack, noteTrading } from '../market-door.js';
import { readOffers } from '../../../session/offer-intents.js';
import { offersNow } from '../../../session/offer-view.js';
import { refusalText } from '../../intent-words.js';
import { sharedView, setSharedView } from '../../../session/shared-view.js';
import { t } from '../../../render/player-text.js';
import { holdAsks, asksFirst, askStands } from '../../armed-ask.js';
import { mw } from './iron-words.js';

const SCRATCH = new WeakMap();
/* Items for sale are a page of at most 50 a read, keyset by id: the whole catalogue is about a dozen pages. */
const MAX_PAGES = 16;
const NAMED_CHUNK = 50;
const NAMED_CHUNKS = 4;
const SEARCH_WAIT_MS = 250;
const FRESH_MS = 60000;

/** The window's scratch for one character. */
export function marketScratch(cs) {
  let s = SCRATCH.get(cs);
  if (!s) {
    s = holdAsks('market', { fresh: true, tab: 'browse', query: '', pick: null, paged: false, known: new Map(), knownAt: new Map(), forSale: null, rules: null, closed: false,
      buyAsk: null, mine: null, locked: false, page: null, want: 1, pending: false, msg: '', readMsg: '', gesture: null, cancels: new Map(), busy: new Set(), wait: new Map(), timer: 0,
      /* Browse's Rares (rares.js): the two filters, the rows read so far cheapest first and the next page's cursor; `rareAsk` the Buy asked */
      rares: { slot: '', rarity: '', trait: '', rank: 1, rows: null, next: null, byTrait: false }, rareAsk: null,
      /* Browse's Wanted (iron-wanted.js): everything other players want, the row picked and the item whose page was read for it */
      wanted: { rows: null, pick: null, readFor: null },
      /* the new interface's own (iron.js); `bought`: the item last pressed to buy, whose sheet stays on Buy when none is left: the list open under a press, the chart or the sales, the offer and the Rare picked, the item an offer's page is on */
      iron: { drop: null, sub: 'price', offer: null, rare: null, look: null, list: null, moved: false, kick: 0, bought: null },
      /* `rest`: something was just listed, so nothing is picked until the player picks (the new interface: iron-sell.js).
         Sell's Rares (sell-pieces.js): the piece picked, its price typed, each piece's ceiling once the server said it, the open asks beside it, what other players' Wanted pay (readWants) */
      sell: { source: null, pick: null, rest: false, qty: '', ask: '', filled: null, msg: '', piece: null, pask: '', ceil: new Map(), low: null, wants: null, calm: 0 },
      /* the Trade tab (offers.js): the form, the held gesture and a key per row press; its rows are the account's view (offersView) */
      offers: { item: null, qty: '', ask: '', to: '', filled: null, msg: '', gesture: null, keys: new Map() },
      /* WANTED (wanted.js): the item page's form (`open` the item it stands on instead of Buy), the piece form under Rares, a key per Cancel */
      wform: { open: null, item: null, qty: '1', each: '', filled: null, piece: null, keys: new Map() } }, { buyAsk: null, rareAsk: null });
    SCRATCH.set(cs, s);
  }
  return s;
}

/** The remembered view (residue `marketView`, one for every hero): the category, the sort, where a purchase goes, which stack it sells from. */
export function viewOf(cs) { return Object.assign({ cat: 'all', sort: 'price', deliver: 'storage', source: 'bag' }, sharedView(cs, 'marketView') || {}); }

/** One remembered choice. Display only: the server decides each press. */
export function setView(cs, key, value) {
  const v = viewOf(cs);
  v[key] = value;
  setSharedView(cs, 'marketView', v);
}

/* ...and the bag's List on market reads the same answer (../market-door.js tradingShut) */
const takeRules = (sc, raw, cs) => { const r = rulesOf(raw); if (r) { sc.rules = r; sc.closed = !r.enabled; noteTrading(cs, r.enabled); } };

/* A refused or lost read waits before its kind asks again: a paint that asks on every repaint (the Trade and Sell forms'
   named reads) must not turn a refusal's own repaint into a flood (play gate F1: ~490 reads in 2 min). Trading off waits
   for Refresh (or CLOSED_WAIT_MS); anything else backs off, doubling from RETRY_MS to RETRY_MAX_MS. */
const RETRY_MS = 2000;
const RETRY_MAX_MS = 60000;
const CLOSED_WAIT_MS = 300000;

/* One read at a time per kind: a second ask while one is out is the same answer. `work` resolves to the failed reply, else nothing. */
async function once(sc, kind, work) {
  if (sc.busy.has(kind)) return;
  const w = sc.wait.get(kind);
  if (w && Date.now() < w.until) return;
  sc.busy.add(kind);
  try {
    const bad = await work();
    if (!bad) { sc.wait.delete(kind); return; }
    const step = bad.error === 'market_closed' ? CLOSED_WAIT_MS : Math.min(RETRY_MAX_MS, w ? w.step * 2 : RETRY_MS);
    sc.wait.set(kind, { until: Date.now() + step, step });
  } finally { sc.busy.delete(kind); }
}

/** The window's presses and fields are off: a press out, no rules or own listings read yet, trading off, or locked. Pure. */
export const formOff = (sc) => !!(sc.pending || !sc.rules || !sc.mine || sc.closed || sc.locked);

/** A press asked for everything again (Refresh): the waits end. */
export function endWaits(sc) { sc.wait.clear(); }

function stale(sc, r, cs) {
  if (r && r.error === 'market_closed') { sc.closed = true; sc.readMsg = ''; noteTrading(cs, false); return; }
  sc.readMsg = refusalText(r);
}

/** Everything for sale now, every page. */
export function readForSale(ctx, cs, sc) {
  return once(sc, 'browse', async () => {
    const rows = [];
    let after;
    for (let i = 0; i < MAX_PAGES; i++) {
      const r = await marketBrowse(cs, after ? { after, limit: NAMED_CHUNK } : { limit: NAMED_CHUNK });
      if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
      takeRules(sc, r.body.rules, cs);
      for (const raw of Array.isArray(r.body.items) ? r.body.items : []) { const s = summaryOf(raw); if (s) rows.push(s); }
      after = typeof r.body.next === 'string' ? r.body.next : null;
      if (!after) break;
    }
    const at = Date.now();
    for (const s of rows) { sc.known.set(s.id, s); sc.knownAt.set(s.id, at); }
    sc.forSale = rows.map((s) => s.id);
    sc.readMsg = '';
    ctx.refresh('market');
  });
}

/** The server's summaries for named items (a search, the Sell tab's stacks), only those not read a moment ago. */
export function readNamed(ctx, cs, sc, ids) {
  const at = Date.now();
  const need = ids.filter((id) => !sc.knownAt.has(id) || at - sc.knownAt.get(id) > FRESH_MS).slice(0, NAMED_CHUNK * NAMED_CHUNKS);
  if (!need.length) return Promise.resolve();
  return once(sc, 'named', async () => {
    for (let i = 0; i < need.length; i += NAMED_CHUNK) {
      const part = need.slice(i, i + NAMED_CHUNK);
      const r = await marketBrowse(cs, { items: part });
      if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
      takeRules(sc, r.body.rules, cs);
      const when = Date.now();
      /* an item the server says nothing of was answered too: unmarked, every repaint asked for it again, four times a second (played 2026-12-23) */
      for (const id of part) sc.knownAt.set(id, when);
      for (const raw of Array.isArray(r.body.items) ? r.body.items : []) { const s = summaryOf(raw); if (s) sc.known.set(s.id, s); }
    }
    ctx.refresh('market');
  });
}

/** A typed search reads after a short pause, not on every key. */
export function searchSoon(ctx, cs, sc, ids) {
  clearTimeout(sc.timer);
  sc.timer = setTimeout(() => { readNamed(ctx, cs, sc, ids); }, SEARCH_WAIT_MS);
}

/** One item's page: the asks by price, the 30-day line, the last sales. */
export function readItem(ctx, cs, sc, id) {
  return once(sc, 'item:' + id, async () => {
    const r = await marketItem(cs, id);
    if (sc.pick !== id && sc.sell.pick !== id && sc.iron.look !== id && sc.wanted.readFor !== id) return r.ok ? null : r;
    if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
    takeRules(sc, r.body.rules, cs);
    const s = summaryOf(r.body.item);
    if (s) { sc.known.set(id, s); sc.knownAt.set(id, Date.now()); }
    sc.page = { id, item: s, asks: asksOf(r.body.asks), history: Array.isArray(r.body.history) ? r.body.history : [],
      recent: Array.isArray(r.body.recent) ? r.body.recent : [], bids: bidsOf(r.body.bids), at: Date.now() };
    ctx.refresh('market');
  });
}

/* the 30-day sums, the server's own over every row (its history stops at 200): both, or null */
const totalsOf = (raw) => (raw && Number.isSafeInteger(raw.spent) && Number.isSafeInteger(raw.received) && raw.spent >= 0 && raw.received >= 0 ? { spent: raw.spent, received: raw.received } : null);

/* One History row; a Wanted for any Rare of a kind holds no item, so its terms name it (iron-books.js; the old window leaves it out). */
const historyOf = (raw) => { const h = historyRowOf(raw), crit = h && !h.item ? critOf(raw.crit) : null; return h && (h.item || crit) ? { ...h, crit } : null; };

/* the window's copy of one market_mine answer */
function takeMine(cs, sc, body) {
  takeRules(sc, body.rules, cs);
  sc.locked = body.locked === true;
  sc.mine = { listings: (Array.isArray(body.listings) ? body.listings : []).map(listingOf).filter(Boolean),
    /* the account's own piece listings (1271-market-pieces.sql), beside the stacks */
    pieces: (Array.isArray(body.pieces) ? body.pieces : []).map(minePieceOf).filter(Boolean),
    history: (Array.isArray(body.history) ? body.history : []).map(historyOf).filter(Boolean),
    /* the account's own Wanted (market release 1), and how many it may hold */
    wanted: (Array.isArray(body.wanted) ? body.wanted : []).map(wantedOf).filter(Boolean),
    maxWanted: Number.isSafeInteger(body.max_wanted) && body.max_wanted > 0 ? body.max_wanted : null,
    today: body.today && typeof body.today === 'object' ? body.today : {}, totals: totalsOf(body.totals) };
  sc.mineFrom = body;
}
/** An answer another reader was given (the sale watch: ../../market-watch.js) is the window's too: a listing it says sold is off My Listings. */
export function hearMine(cs, sc) {
  const last = mineNow(cs);
  if (last && sc.mine && last.body !== sc.mineFrom) takeMine(cs, sc, last.body);
}

/** The account's own listings, its history and today's counts. Works with the switch off. */
export function readMine(ctx, cs, sc) {
  return once(sc, 'mine', async () => {
    const r = await marketMine(cs);
    if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
    takeMine(cs, sc, r.body);
    ctx.refresh('market');
  });
}

/* A page of Rares is this many rows; More reads the next. */
const RARES_PAGE = 25;
const raresKey = (f) => [f.slot, f.rarity, f.trait, f.rank].join('|');

/** Browse's Rares: the first page for the two filters, or (`more`) the next page after the rows read. A read whose filters moved while it
    was out is dropped and asked again for the filters standing. `keep`: that many rows stand on screen, so as many are read before any moves. */
export function readRares(ctx, cs, sc, more, keep = 0) {
  const f = sc.rares;
  if (more && !f.next) return Promise.resolve();
  return once(sc, 'rares', async () => {
    const key = raresKey(f), ask = { slot: f.slot || undefined, rarity: f.rarity || undefined, trait: f.trait || undefined, minRank: f.trait && f.rank > 1 ? f.rank : undefined, limit: RARES_PAGE };
    const r = await marketPieces(cs, { ...ask, after: more ? f.next : undefined });
    if (raresKey(f) !== key) { setTimeout(() => readRares(ctx, cs, sc), 0); return null; }
    if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
    takeRules(sc, r.body.rules, cs);
    const page = piecesPageOf(r.body);
    /* The page names the Trait and the lowest rank it applied. One that names others is not the filter's page: the filter goes, and the Rares
       are read again without it. */
    const by = r.body.by_trait;
    f.forging = forgeOpen(cs);
    f.byTrait = !!by && typeof by === 'object' && (by.trait || '') === f.trait && by.min_rank === (f.trait ? f.rank : 1);
    if (!f.byTrait && f.trait) { f.trait = ''; f.rank = 1; setTimeout(() => readRares(ctx, cs, sc), 0); return null; }
    let had = more && f.rows ? f.rows : [], next = page.next;
    const add = (list) => { const seen = new Set(had.map((x) => x.id)); had = had.concat(list.filter((x) => !seen.has(x.id))); };
    add(page.rows);
    while (next && had.length < keep) {
      const q = await marketPieces(cs, { ...ask, after: next });
      if (raresKey(f) !== key) { setTimeout(() => readRares(ctx, cs, sc), 0); return null; }
      if (!q.ok) { stale(sc, q, cs); ctx.refresh('market'); return q; }
      const p = piecesPageOf(q.body);
      add(p.rows); next = p.next;
    }
    f.rows = had;
    f.next = next;
    sc.readMsg = '';
    ctx.refresh('market');
  });
}

/** Browse's Wanted: everything other players want, one read an opening and one after a press. */
export function readWanted(ctx, cs, sc) {
  return once(sc, 'wanted', async () => {
    const r = await marketWanted(cs);
    if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
    sc.wanted.rows = wantedListOf(r.body);
    sc.readMsg = '';
    ctx.refresh('market');
  });
}

/** The open asks for Rares of one slot and rarity: the Sell sheet's Lowest now (a number another account can steer: printed, never a chip). */
export function readLow(ctx, cs, sc, piece) {
  const key = piece.slot + '|' + piece.rarity;
  if (sc.sell.low && sc.sell.low.key === key) return Promise.resolve();
  return once(sc, 'rares-low', async () => {
    const r = await marketPieces(cs, { slot: piece.slot || undefined, rarity: piece.rarity, limit: RARES_PAGE });
    if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
    takeRules(sc, r.body.rules, cs);
    sc.sell.low = { key, rows: piecesPageOf(r.body).rows };
    ctx.refresh('market');
  });
}

/** What other players' Wanted pay for the free Rares, the picked one `id` among them: one read for them all (50 at most), and again with
    everything else. A listing at that price or under it sells at once, at the Wanted's own price (1457-market-wanted.sql). */
export function readWants(ctx, cs, sc, id, free) {
  if (sc.sell.wants && sc.sell.wants.ids.includes(id)) return Promise.resolve();
  return once(sc, 'rares-wants', async () => {
    const ids = [id, ...free.map((p) => p.id).filter((x) => x !== id)].slice(0, NAMED_CHUNK);
    const r = await marketPieceWants(cs, ids);
    if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
    sc.sell.wants = { ids, rows: pieceWantsOf(r.body) };
    ctx.refresh('market');
  });
}
/** The best another player's Wanted pays for this Rare, or null when there is none or it was not read. */
export const wantEach = (sc, id) => { const w = sc.sell.wants && sc.sell.wants.rows.get(id); return w ? w.each : null; };

/** The Trade tab's offers both ways (hr_offer_view, its own read bucket), into the account's one view. Works with the switch off. */
export function readOfferRows(ctx, cs, sc) {
  return once(sc, 'offers', async () => {
    const r = await readOffers(ctx.account, cs);
    if (!r.ok) { stale(sc, r, cs); ctx.refresh('market'); return r; }
    takeRules(sc, r.body.rules, cs);
    ctx.refresh('market');
  });
}

const PARSED = new WeakMap();   // the account's raw view -> its rows, made once per answer
/** The Trade tab's rows: the account's one view (offer-view.js offersNow), the arrival line's too; null before the first read. */
export function offersView(account) {
  const raw = offersNow(account);
  if (!raw) return null;
  if (!PARSED.has(raw)) PARSED.set(raw, offersOf(raw));
  return PARSED.get(raw);
}

/** A tab just shown reads what only it shows (the others are the window's opening read). */
export function readTab(ctx, cs, sc) {
  if (sc.tab === 'mine' || sc.tab === 'history') readMine(ctx, cs, sc);
  if (sc.tab === 'offers') readOfferRows(ctx, cs, sc);
}

/** A patch's reads: a tab a press asked for (the alert's Open Trade, a menu) is taken BEFORE the opening read, so that read
    covers it; on a window already open the asked tab reads its own. The bag's stack comes with the Sell tab it was asked on. */
export function patchReads(ctx, cs, sc, want) {
  /* A SALE THE SERVER TOLD OF (SocialSession.sales, 1803-market-sale-push.sql): Your Listings are read again; while a read is out, by the paint its
     answer brings, so a run of sales is never a read each. */
  const sales = (ctx.account && ctx.account.social && ctx.account.social.sales) || 0, sold = sales !== sc.sales && !sc.busy.has('mine');
  if (sold) sc.sales = sales;
  const asked = typeof want === 'string' && MARKET_TABS.some(([id]) => id === want), stack = takeStack(cs);
  if (stack && want === 'sell') sellStack(sc, stack.id, stack.source);
  if (asked) sc.tab = want;
  if (sc.fresh) { sc.fresh = false; rereadAll(ctx, cs, sc); } else if (asked) readTab(ctx, cs, sc);
  if (sold) readMine(ctx, cs, sc);
}

/** Everything the open window shows, read again. */
export function rereadAll(ctx, cs, sc) {
  /* the account's own read works with trading off and says so: until a read says the market is open, the rest wait for it, and a closed
     market is not asked (play-through fin2 6: a 409 market_browse on every opening) */
  const mine = readMine(ctx, cs, sc), offers = sc.tab === 'offers' ? readOfferRows(ctx, cs, sc) : null;
  const rest = sc.rules && !sc.closed ? readOpen(ctx, cs, sc) : mine.then(() => (sc.closed ? undefined : readOpen(ctx, cs, sc)));
  return Promise.all([mine, offers, rest]);
}
function readOpen(ctx, cs, sc) {
  const out = [readForSale(ctx, cs, sc)];
  const id = sc.tab === 'sell' ? stackPick(sc) : sc.tab === 'offers' ? sc.iron.look : sc.pick;
  if (id) out.push(readItem(ctx, cs, sc, id));
  /* the Rares read so far, read again from their first page; the Sell sheet's open asks too */
  if (sc.rares.rows) out.push(readRares(ctx, cs, sc));
  if (sc.wanted.rows) out.push(readWanted(ctx, cs, sc));
  sc.wanted.readFor = null;   // its item's page, asked by its next paint
  sc.sell.low = null;
  sc.sell.wants = null;
  demandOpened(cs, 'market', true);   // the Sell list's Wanted (iron-sell.js), asked by its next paint
  return Promise.all(out);
}

/** The stack Sell has picked, or null while it sells a Rare (a piece is no catalogue item: it has no item page). */
export const stackPick = (sc) => (sc.sell.source === 'pieces' ? null : sc.sell.pick);

/** The press's outcome read off a list of plain steps: `go` runs with the gesture held until a definite answer. */
export function holdGesture(sc, g) { sc.gesture = g; return g; }

/** Done with a gesture: the next press mints new keys. */
export function dropGesture(sc) { sc.gesture = null; }

/* CANCEL ASKS FIRST (QoL audit 2026-12-18: one press took a listing down and its fee was gone): the first press says where the goods go and
   the fee the server keeps (hr_market_cancel `fee_kept`), the second sends. A press whose answer was lost is sent again unasked. */
const askKey = (listing) => 'cancel:' + listing;
/** One press of Cancel: true when it only asked. `to` where the goods go ('storage' | 'rares'), `fee` the listing's, or null when unread. */
export function cancelAsks(sc, listing, to, fee) {
  const where = t(to === 'rares' ? 'shop.to_rares' : 'shop.to_storage');
  return !sc.cancels.has(listing) && asksFirst(sc, { key: askKey(listing),
    words: fee > 0 ? mw('shop.cancel_ask_fee', { where, fee: goldWords(fee) }) : mw('shop.cancel_ask', { where }) });
}
/** Is this listing's Cancel asked now? */
export const cancelAsked = (sc, listing) => askStands(sc, askKey(listing));
/** A listing's Cancel as it reads now: "Cancel it" while its question stands. */
export const cancelWord = (sc, listing) => t(cancelAsked(sc, listing) ? 'shop.cancel_yes' : 'controls.cancel');

/** A key for this listing's Cancel, kept until the server answers definitely (one key per gesture). */
export function cancelKey(sc, listing) {
  if (!sc.cancels.has(listing)) sc.cancels.set(listing, marketKey());
  return sc.cancels.get(listing);
}

/* A press that opened Sell where its own List stands (Browse's Wanted) is often a double one: List waits this long, so the second half of a
   double press sells nothing (Security, S-401). */
const CALM_MS = 1000;
export const calmDown = (ctx, sc) => { sc.sell.calm = Date.now() + CALM_MS; setTimeout(() => ctx.refresh('market'), CALM_MS + 20); };
/** Is List still waiting for the press that opened Sell to be over? */
export const calming = (sc) => Date.now() < sc.sell.calm;

/** The Sell tab on one stack: the bag's "List on the market" (market-door.js), and History's "List again". A Rare's (`source` 'pieces',
    `id` the piece's) opens on that piece, its price box empty. */
export function sellStack(sc, id, source, o) {
  sc.tab = 'sell';
  sc.sell.source = source;
  if (source === 'pieces') {
    sc.sell.piece = id;
    sc.sell.pask = o && Number.isSafeInteger(o.each) ? String(o.each) : '';
    sc.sell.msg = '';
    sc.paged = true;
    return;
  }
  sc.sell.pick = id;
  sc.sell.emptied = null;
  sc.sell.qty = o && Number.isSafeInteger(o.qty) ? String(o.qty) : '';
  sc.sell.ask = o && Number.isSafeInteger(o.each) ? String(o.each) : '';
  sc.sell.filled = o && Number.isSafeInteger(o.each) ? id : null;
  sc.sell.msg = '';
  sc.paged = true;
}
