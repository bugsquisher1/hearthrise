// ════════════════════════════════════════════════════════════════════════
// src/session/ground-caches.js — A GROUND'S CACHE IN THE BROWSER: THE SERVER'S QUOTE, THE PAID OPEN, THE PICK, THE PLANNED STACK
//   (lane/hunt-drops-3, 2026-12-20; supabase/migrations/1438-ground-caches.sql).
//
//   askCaches(account, cs, opened, done)   reads hr_cache_quote when one is owed (./held-quote.js); `moved` is the bag's caches, so a cache
//                                          that lands or goes asks again
//   cachesOf(cs)   { loading, off, why, q }, q { caches: { item: { fee, coin } }, offer: { id, item, offers } or null, day: { done, max }, press }
//   openCache(account, cs, item, after)       ONE hr_cache_open at the fee the held quote shows. `behind`: sent on the heels of a pick (Open All).
//                                      There before it, the server refuses it (one offer a hero) and it answers `early`: nothing moved
//   pickOffer(account, cs, n)          ONE hr_cache_pick: offer `n` of the one the server holds
//   openBest(account, cs, item, most)  ONE hr_cache_open_best (3190-caches-keep-best.sql): up to a press of one stack, the reward worth the most at the
//                                      Shop kept from each; `opened.stop` says why the last one waits for the player: rare, upgrade or room
//   openPlanned(account, cs)           ONE hr_cache_open_many for each cache the bag holds under an open plan, at the held quote's fee
// An ok answer IS the character (rule 11) and its `cache` the fresh quote; a refusal's quote takes the held one's place before its words are
// said, and the hero is re-read once (A20). Every fee, coin and offer is the server's: nothing here prices, draws or checks a rule.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { heldQuote } from './held-quote.js';
import { plannedCaches } from './cache-plans.js';
import { bagOf } from './item-sections.js';
import { cacheGroundOf } from '../data/ground-caches.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NAME = /^[a-z0-9_]{1,64}$/;
const KEY = 'caches';
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const id = (v) => (typeof v === 'string' && NAME.test(v) ? v : null);

/* one offer as the server drew it, or null */
function offerOf(o) {
  if (!isObj(o)) return null;
  if (o.kind === 'coin') return count(o.qty) !== null ? Object.freeze({ kind: 'coin', qty: o.qty }) : null;
  if (o.kind === 'trait') return id(o.trait) && id(o.base) && id(o.slot) ? Object.freeze({ kind: 'trait', trait: o.trait, base: o.base, slot: o.slot, rank: count(o.rank) ?? 1 }) : null;
  if (o.kind === 'gear' || o.kind === 'parts' || o.kind === 'bench') return id(o.item) && count(o.qty) ? Object.freeze({ kind: o.kind, item: o.item, qty: o.qty }) : null;
  return null;
}

/* the item ids an answer says went to Storage (2345-caches-to-storage.sql), [] with none: a pick's stand beside `took`, a planned stack's inside `opened` */
const storedOf = (b) => { const s = isObj(b.opened) ? b.opened.stored : b.stored; return isObj(s) ? Object.keys(s).filter(id) : []; };

/* The quote as the server sent it, or null for a body that is not one. */
function parse(b) {
  if (b.ok !== true || !isObj(b.caches)) return null;
  const caches = {};
  for (const [item, c] of Object.entries(b.caches)) if (id(item) && isObj(c) && count(c.fee) !== null) caches[item] = Object.freeze({ fee: c.fee, coin: count(c.coin) ?? 0 });
  const o = isObj(b.offer) && UUID.test(String(b.offer.id)) && id(b.offer.item) && Array.isArray(b.offer.offers) ? b.offer : null;
  const offers = o ? o.offers.map(offerOf) : [];
  const d = isObj(b.day) ? b.day : {};
  return Object.freeze({ caches: Object.freeze(caches),
    offer: o && offers.length && offers.every(Boolean) ? Object.freeze({ id: o.id, item: o.item, offers: Object.freeze(offers) }) : null,
    day: Object.freeze({ done: count(d.done) ?? 0, max: count(d.max) }), press: count(b.press) });
}
const HOLD = heldQuote((server, args) => server.rpc('hr_cache_quote', args), parse, { every: 5000, wait: 30000 });

/* the bag's caches, as a string the held quote was read at (one landing or going asks again) */
const heldWords = (cs) => (bagOf(cs) || []).filter((r) => cacheGroundOf(r.id)).map((r) => r.id + ':' + r.qty).sort().join();

export const askCaches = (account, cs, opened, done) => HOLD.ask(account, cs, KEY, { p_slot: cs && cs.slot }, opened, heldWords(cs), done);
export const cachesOf = (cs) => HOLD.of(cs, KEY);

/* One press: the answer's envelope is the character, its quote the held one. */
function press(cs, name, send, behind = false) {
  return askVia(cs, name, async () => {
    const ans = await send(globalThis.crypto.randomUUID());
    const b = ans && isObj(ans.body) ? ans.body : {};
    /* its quote is from before the pick: never taken */
    if (behind && b.error === 'offer_open') return { ok: false, error: b.error, early: true };
    /* a pick's answer that comes after the next cache's is older than what is held */
    const old = !!cs.record && Number.isSafeInteger(b.version) && b.version < cs.record.version;
    if (ans && ans.ok && b.ok === true && old) return { ok: true, took: offerOf(b.took), opened: isObj(b.opened) ? b.opened : null, stored: storedOf(b) };
    if (ans && ans.ok && b.ok === true) {
      /* the quote first: the load repaints a bag the opened cache has left, and the panel stays only for an offer it already holds (blind player
         2026-12-20: the last barrel paid and vanished with no pick). The bag the load brings then asks once more, a moved count. */
      HOLD.take(cs, KEY, b.cache, heldWords(cs));
      if (cs.status !== 'closed') await cs.load(b);
      return { ok: true, took: offerOf(b.took), opened: isObj(b.opened) ? b.opened : null, stored: storedOf(b) };
    }
    HOLD.take(cs, KEY, b.quote, heldWords(cs));
    const r = { ...refusalOf(ans || {}), verb: name };
    await afterRefusal(cs, ans);
    return r;
  });
}
const usable = (account, cs) => !!account && !!account.server && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot);
const BAD = Object.freeze({ ok: false, error: 'bad_intent' });

/** Open one `item` at the fee the held quote shows. */
export function openCache(account, cs, item, behind = false) {
  const q = cachesOf(cs).q, c = q && id(item) ? q.caches[item] : null;
  if (!usable(account, cs) || !c) return Promise.resolve(BAD);
  return press(cs, 'cache_open', (key) => account.server.rpc('hr_cache_open', { p_slot: cs.slot, p_item: item, p_fee: c.fee, p_idem: key }), behind);
}

/** Open as many of one stack as a press holds and never more than `most` (what the player confirmed), the server keeping the best of each: { ok, opened: { n, fee, items, coin, left, stop }, stored }. */
export function openBest(account, cs, item, most) {
  const q = cachesOf(cs).q, c = q && id(item) ? q.caches[item] : null;
  if (!usable(account, cs) || !c) return Promise.resolve(BAD);
  return press(cs, 'cache_open_best', (key) => account.server.rpc('hr_cache_open_best', { p_slot: cs.slot, p_item: item, p_fee: c.fee, p_most: most, p_idem: key }));
}

/** Keep offer `n` of the one the server holds. */
export function pickOffer(account, cs, n) {
  const q = cachesOf(cs).q;
  if (!usable(account, cs) || !q || !q.offer || !Number.isInteger(n) || n < 0 || n >= q.offer.offers.length) return Promise.resolve(BAD);
  return press(cs, 'cache_pick', (key) => account.server.rpc('hr_cache_pick', { p_slot: cs.slot, p_offer: q.offer.id, p_n: n, p_idem: key }));
}

/* the caches the bag holds under an open plan (./cache-plans.js, apart so the boot path stays light) */
export { plannedCaches };

/** ONE hr_cache_open_many for each planned cache, one after the other, at the fee a fresh hr_cache_quote says; the answers' `opened`,
    the item ids that went to Storage, and the first refusal, if any. */
export async function openPlanned(account, cs) {
  const out = { ok: true, opened: [], stored: [], refused: null }, items = plannedCaches(cs);
  if (!items.length || !usable(account, cs)) return out;
  /* the fee is the server's, read fresh: the panel may never have asked */
  const ans = await account.server.rpc('hr_cache_quote', { p_slot: cs.slot }).catch(() => null);
  if (ans && ans.ok && isObj(ans.body)) HOLD.take(cs, KEY, ans.body, heldWords(cs));
  for (const item of items) {
    const c = (cachesOf(cs).q || { caches: {} }).caches[item];
    if (!c || !usable(account, cs)) break;
    const r = await press(cs, 'cache_open_many', (key) => account.server.rpc('hr_cache_open_many', { p_slot: cs.slot, p_item: item, p_fee: c.fee, p_idem: key }));
    if (!r.ok) { out.refused = r; break; }
    if (r.opened) out.opened.push(r.opened);
    out.stored.push(...r.stored);
  }
  return out;
}
