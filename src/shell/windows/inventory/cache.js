// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/cache.js — OPEN A GROUND'S CACHE AND KEEP ONE THING, UNDER THE PICKED STACK'S LINE (lane/hunt-drops-3, 2026-12-20;
//   supabase/migrations/1438-ground-caches.sql). ./slot-doors.js loads it on the first Open pressed; off the town's boot path.
//
// A cache's Open (the picked line's press, or the item menu's) opens this panel under the line:
//     Mosslight Cache
//     Open it in town to see 3 things inside. You keep one.                         [Open for 2,060 gp]
//     Iron Gauntlets (Fine)    Fine gear your hero can wear                           [Keep]     only while the server holds an offer
//     6 Moss Tufts             Parts for this ground's Traits                         [Keep]
//     Rare Iron Helm           Quick Draw I: what it does. For a hero who shoots...   [Keep]
// One sentence at a time (docs/DESIGN_STANDARDS.md section 3, one headline). EVERY FEE AND OFFER IS THE SERVER'S
// (src/session/ground-caches.js): nothing here prices, draws or checks a rule. Gold is burned, so the paid press asks first, then pays.
//   cacheLineHtml()                        the panel's skeleton
//   patchCache(box, st, ctx)               draws it from the held quote
//   cacheOffWhy(st, c, item)               why Open is off, or '' · Pure
//   offerRows(offer, st, heroes)           the server's offer as rows, each with what it is worth and a gear piece who it is for · Pure on its reads
//   actCache(st, action, el, repaint, send)   'cache-pay', 'cache-keep' and 'cache-quick'; false for any other action
// QUICK OPEN (Tyler 2026-12-26; the Cache window's, ../cache.js, for this stack alone): the first press asks with the total, the second opens the stack, the server
// keeping the reward worth the most at the Shop from each. A Rare or an upgrade stops it; the choice goes on with the rest.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/sinks.js';
import '../../../data/text/late/early.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { outHunting } from '../../training-words.js';
import { refusalWords, purseShort, needGoldWords } from '../../intent-words.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { itemName, itemNameFor } from '../../widgets/bits.js';
import { traitRules } from '../../piece-words.js';
import { traitSeat } from '../../../render/source-names.js';
import { CACHE } from '../../../data/ground-caches.js';
import { imbueJobLine } from '../../imbue-words.js';
import { levelOf } from '../../../session/character-sections.js';
import { askCaches, cachesOf, openBest, openCache, pickOffer } from '../../../session/ground-caches.js';
import { lootFor, lootForWords } from '../../loot-for.js';
import { storedWords } from '../../loot-dispatch.js';
import { openAllOf, unlockedOf } from '../../cache-queue.js';
import { bagOf, goldOf } from '../../../session/item-sections.js';

const VERB = 'cache_open';
const SEATS = new Set(['tank', 'healer', 'mage', 'melee_dps', 'ranger', 'skirmisher']);

/** The panel's skeleton (under the picked line). */
export function cacheLineHtml() {
  return '<div class="hw-reroll hw-cache"><h4 class="hw-carry-head"></h4>'
    + '<p class="hw-carry-sub hw-cache-why" role="status" aria-live="polite"></p><ul class="hw-fits hw-cache-offer"></ul>'
    + '<div class="hw-reroll-pay"><button type="button" class="hh-tool" data-hs-act="cache-quick"></button><button type="button" class="hh-tool" data-hs-act="cache-pay"></button></div></div>';
}

/** WHY OPEN IS OFF, in words, or '' when it may go: `c` the held answer (cachesOf). Pure. */
export function cacheOffWhy(st, c, item) {
  /* the server refuses an open while the hero's hunt is open (1438 hunt_open): the press is off from the first look, on the server's hunt section */
  if (outHunting(st.cs)) return refusalWords('hunt_open', VERB);
  if (c.loading) return t('sinks.asking');
  if (c.off || !c.q) return refusalWords(c.why, VERB);
  if (!c.q.caches[item]) return refusalWords('no_cache', VERB);
  if (c.q.offer) return t('sinks.cache_other', { cache: itemName(c.q.offer.item) });
  if (c.q.day.max !== null && c.q.day.done >= c.q.day.max) return refusalWords('cache_day_cap', VERB);
  if (purseShort(st.cs, c.q.caches[item].fee)) return needGoldWords(c.q.caches[item].fee);
  return '';
}

/* one offer's words: { head, rule }. What each is worth stands before the pick (blind player 2026-12-20: "only after keeping it did I learn"):
   an imbuement's effect, hours and fee for this hero, and the shop's bid for the lot. `st` may be absent (a test's pure read). */
function offerWords(o, st, heroes) {
  if (o.kind === 'coin') return { head: gold(o.qty), rule: t('sinks.cache_kind_coin') };
  if (o.kind === 'trait') {
    const r = traitRules({ traits: [{ id: o.trait, rank: o.rank }] })[0], seat = traitSeat(o.trait);
    return { head: t('sinks.cache_piece', { item: itemName(o.base) }),
      rule: [r.head + (r.text ? ': ' + r.text : ''), SEATS.has(seat) ? t('sinks.cache_seat_' + seat) : ''].filter(Boolean).join('. ') };
  }
  const lv = st ? levelOf(st.cs) : null, does = o.kind === 'bench' && lv ? imbueJobLine(o.item, lv.level) : '';
  const bid = st && st.shop && st.shop.bids.has(o.item) ? st.shop.bids.get(o.item) : null;
  /* a gear piece says who it is for, in the end card's words (loot-for.js: "Upgrade for Wren"); the server offers one that is an upgrade for
     a hero of the company where any is (1438 hr_cache_upgrade_for, lane/cache-picks) */
  const forWho = o.kind === 'gear' && heroes && heroes.length ? lootForWords(lootFor(heroes, o.item)) : '';
  return { head: o.qty > 1 ? whole(o.qty) + ' ' + itemNameFor(o.item, o.qty) : itemName(o.item),
    rule: [forWho, does || t('sinks.cache_kind_' + o.kind), bid ? t('sinks.cache_sells', { gold: gold(bid * o.qty) }) : ''].filter(Boolean).join(' · ') };
}

/** The cache item of the offer the server holds for this hero, or null; the quote read once a character session when none is held yet (the
    bag's door, slot-doors.js patchCacheLine: a paid opening's pick stays in view after a reload). */
export function standingOffer(st, ctx) {
  const c = cachesOf(st.cs);
  /* never asked yet also reads loading and off, so neither may stop the ask, or an opened cache's pick is lost to a reload (blind player
     2026-12-22: 1,314 gp paid, no box and no pick after); held-quote.js spaces the asks and sends one at a time */
  if (!c.q && st.account) askCaches(st.account, st.cs, false, () => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); });
  return c.q && c.q.offer ? c.q.offer.item : null;
}

/** The server's open offer as rows: [{ n, head, rule, trait }]; [] with none. Pure. */
export function offerRows(offer, st, heroes) {
  if (!offer) return [];
  return offer.offers.map((o, n) => ({ n, ...offerWords(o, st, heroes), trait: o.kind === 'trait' }));
}

/** Draw the panel for the cache a press opened it on, asking the server when an answer is owed. */
/* the company the offers are read for: this hero first, then the account's other open heroes (ctx.peers) */
const heroesOf = (st, ctx) => [st.cs, ...(ctx && typeof ctx.peers === 'function' ? ctx.peers() : []).filter((h) => h && h !== st.cs)];

export function patchCache(box, st, ctx) {
  const sc = st.sc, item = sc.cache ? sc.cache.id : null;
  const opened = box.getAttribute('data-item') !== item;
  attr(box, 'data-item', item);
  if (!item) return;
  askCaches(st.account, st.cs, opened, () => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); });
  const c = cachesOf(st.cs), offer = c.q ? c.q.offer : null, list = offerRows(offer, st, heroesOf(st, ctx)), off = offer ? '' : cacheOffWhy(st, c, item);
  text(box.querySelector('.hw-carry-head'), itemName(offer ? offer.item : item));
  const says = offer ? (offer.item === item ? t('sinks.cache_pick') : t('sinks.cache_other', { cache: itemName(offer.item) }))
    : t('sinks.cache_line', { count: CACHE.offers });
  const full = !!offer && !!sc.cache.full;
  text(box.querySelector('.hw-cache-why'), sc.msgAt === 'cache' && sc.msg ? sc.msg : full ? refusalWords('bag_and_storage_full', 'cache_pick') : off || says);
  rows(box.querySelector('.hw-cache-offer'), list, {
    key: (x) => String(x.n),
    build: (x) => element(ctx.doc, '<li class="hw-fit" data-n="' + x.n + '"><span class="hw-fit-name"><b></b><small class="hw-fit-delta"></small></span>'
      + '<span class="hw-fit-acts"><button type="button" class="hh-tool" data-hs-act="cache-keep" data-n="' + esc(String(x.n)) + '"></button></span></li>'),
    patch: (li, x) => {
      text(li.querySelector('b'), x.head);
      text(li.querySelector('.hw-fit-delta'), x.rule);
      cls(li, 'is-rare', x.trait);
      const b = li.querySelector('button');
      text(b, t('sinks.cache_keep'));
      prop(b, 'disabled', sc.pending);
    },
  });
  const pay = box.querySelector('[data-hs-act="cache-pay"]'), asking = !off && !offer && askStands(sc, 'cache:' + item);
  const fee = c.q && c.q.caches[item] ? c.q.caches[item].fee : null;
  const quick = box.querySelector('[data-hs-act="cache-quick"]'), pile = pileOf(st, item), sure = askStands(sc, 'quick:' + item);
  prop(quick, 'hidden', pile.count < 2 || asking);
  text(quick, sure ? t('controls.sure') : t('early.cb_quick', { count: whole(pile.count) }));
  attr(quick, 'title', t('early.cb_quick_tip'));
  cls(quick, 'is-primary', sure);
  prop(quick, 'disabled', sc.pending || !!off);
  prop(pay, 'hidden', sure);
  /* a pick that took the last of this cache leaves its words in view (slot-doors.js patchCacheLine) and no Open under them */
  prop(pay.parentElement, 'hidden', !!offer || !(st.qty && st.qty.has(item)));
  text(pay, asking ? t('controls.sure') : fee === null ? t('sinks.cache_open') : t('sinks.cache_open_for', { gold: gold(fee) }));
  cls(pay, 'is-primary', asking);
  prop(pay, 'disabled', sc.pending || !!off || !!offer);
  attr(pay, 'data-off-why', off || null);
  /* into view when it opens, when an offer fills it and when Quick Open's question pushes its Confirm down, once each (reroll.js's rule) */
  const shown = item + ':' + (offer ? offer.id : sure ? 'sure' : '-');
  if (box.getAttribute('data-shown') === shown) return;
  attr(box, 'data-shown', shown);
  const view = box.ownerDocument && box.ownerDocument.defaultView;
  if (view && typeof view.requestAnimationFrame === 'function') view.requestAnimationFrame(() => { if (box.isConnected && !box.hidden) box.scrollIntoView({ block: 'nearest' }); });
}

/* what Quick Open may open of this stack: the purse's, the day's; none of a locked one */
const pileOf = (st, item) => openAllOf(unlockedOf(st.qty && st.qty.has(item) ? [{ cs: st.cs, item, qty: st.qty.get(item) }] : []), null, goldOf(st.cs));

/* press after press until the stack is opened, one waits for its choice, or the gold or the day runs out; `run` counts them, and what was kept, across the choices */
async function openPile(st, item, run) {
  const stack = () => { const row = (bagOf(st.cs) || []).find((x) => x.id === item); return openAllOf(unlockedOf(row ? [{ cs: st.cs, item, qty: row.qty }] : []), null, goldOf(st.cs)); };
  while (run.most > 0 && stack().count > 0) {   // (never past the count the player confirmed)
    const a = await openBest(st.account, st.cs, item, run.most), o = a.opened;
    if (!a.ok || !o) return a;
    run.n += o.n; run.most -= o.n; run.fee += o.fee; run.coin += o.coin;
    for (const [id, n] of Object.entries(o.items)) run.items.set(id, (run.items.get(id) || 0) + Number(n));
    for (const id of a.stored) run.stored.add(id);
    if (o.stop) return { ok: true, stop: o.stop };
  }
  return { ok: true };
}
/* what the run came to: how many and for how much, what was kept, what went to Storage */
function pileWords(run) {
  const kept = (run.coin ? [gold(run.coin)] : []).concat([...run.items].map(([id, n]) => (n > 1 ? whole(n) + ' ' + itemNameFor(id, n) : itemName(id))), run.rares);
  return [t('early.cb_quick_done', { count: whole(run.n), gold: gold(run.fee) }), t('early.cb_kept') + ': ' + kept.join(', ') + '.', storedWords([...run.stored])].filter(Boolean).join(' ');
}

/** The panel's presses. `send` is the Inventory's one door for an intent (actions.js send). */
export function actCache(st, action, el, repaint, send) {
  if (action !== 'cache-pay' && action !== 'cache-keep' && action !== 'cache-quick') return false;
  const sc = st.sc, item = sc.cache ? sc.cache.id : null, q = cachesOf(st.cs).q, held = sc.cache;
  /* the run's end, or the words its stop stands under */
  const says = (r) => { held.full = r.stop === 'room'; if (r.stop) return held.full ? refusalWords('bag_and_storage_full', 'cache_pick') : t('sinks.cache_pick'); const run = held.run; held.run = null; return pileWords(run); };
  if (sc.pending || !item || !q || el.disabled) return true;
  if (action === 'cache-keep') {
    const n = Number(el.getAttribute('data-n')), row = offerRows(q.offer).find((x) => x.n === n);
    if (!row) return true;
    dropAsk(sc);
    if (held.run) {   // the choice Quick Open stopped for: kept, then the rest of the stack
      const run = held.run, o = q.offer.offers[n];
      send(async () => {
        const a = await pickOffer(st.account, st.cs, n);
        if (!a.ok) return a;
        if (o.kind === 'coin') run.coin += o.qty; else if (o.kind === 'trait') run.rares.push(row.head); else run.items.set(o.item, (run.items.get(o.item) || 0) + o.qty);
        for (const id of a.stored) run.stored.add(id);
        return openPile(st, item, run);
      }, t('early.cb_quick_busy'), says, 'cache');
      return true;
    }
    send(() => pickOffer(st.account, st.cs, n), t('sinks.cache_keeping'), (r) => [t('sinks.cache_kept', { thing: row.head }), storedWords(r.stored)].filter(Boolean).join(' '), 'cache');
    return true;
  }
  const c = q.caches[item];
  if (!c) return true;
  if (action === 'cache-quick') {
    const pile = pileOf(st, item);
    if (!askStands(sc, 'quick:' + item)) {
      armAsk(sc, 'quick:' + item, t('early.cb_ask_quick', { count: whole(pile.count), gold: gold(pile.gold), rest: CACHE.offers - 1 }), 'cache');
      repaint();
      return true;
    }
    dropAsk(sc);
    held.run = { n: 0, most: pile.count, fee: 0, coin: 0, items: new Map(), rares: [], stored: new Set() };
    send(() => openPile(st, item, held.run), t('early.cb_quick_busy'), says, 'cache');
    return true;
  }
  /* gold is burned: the first press says how much, the second pays */
  if (!askStands(sc, 'cache:' + item)) {
    armAsk(sc, 'cache:' + item, t('sinks.cache_ask', { gold: gold(c.fee) }), 'cache');
    repaint();
    return true;
  }
  dropAsk(sc);
  send(() => openCache(st.account, st.cs, item), t('sinks.cache_opening'), () => t('sinks.cache_pick'), 'cache');
  return true;
}
