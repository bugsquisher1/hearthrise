// ════════════════════════════════════════════════════════════════════════
// src/session/paid-shop.js — THE STORE'S STATE, AND EVERY ASK IT SENDS (2141-paid-shop.sql). One record an account.
//
// The server's answer is the whole truth (CLAUDE.md §6): what the account owns, what is on sale and at what price, the purchases. Nothing here
// grants, and nothing is shown as bought before hr_shop_state says so.
//   storeOf(account)            the account's store: { shop, error, waiting }, its asks and a listener
//     .read()                   hr_shop_state, one at a time
//     .buy(product, cents, agree, idem)   the shop-checkout function: the server's order, then its payment page's address
//     .startPremium(cs, idem)   hr_shop_premium_start      .show(cs, what, on, idem)   hr_shop_show: both answer the hero's envelope and the store
//     .stone()                  hr_shop_stone: the names on the Founders' Stone
//   WAITING FOR A PAYMENT: the payment page is another tab, so the store asks the server until the purchase lands or its order ends, less often as
//   time goes on. When the store's version moves, every hero in this tab is read again: a look, a title or Premium changes them too.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

const STORES = new WeakMap();
const PRODUCT = /^[a-z0-9_]{1,40}$/;
/** How long after the last ask the next one goes, by how long the player has been paying. */
export const waitMs = (sinceMs) => (sinceMs < 120000 ? 4000 : sinceMs < 600000 ? 10000 : 30000);

const isShop = (s) => !!s && typeof s === 'object' && Array.isArray(s.products) && Array.isArray(s.log) && Array.isArray(s.looks) && Number.isInteger(s.tier) && Number.isInteger(s.version) && !!s.premium;

/** A payment page this page may link to: the payment company's own host over https, or this very origin on a local copy (tools/qa/local-world.mjs). Pure. */
export function payPageOf(url, here) {
  let u = null;
  try { u = new URL(String(url)); } catch (e) { return null; }
  if (u.protocol === 'https:' && u.hostname === 'checkout.stripe.com' && !u.username && !u.password) return u.href;
  return here && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(here) && u.origin === here ? u.href : null;
}

function createStore(account) {
  const listeners = new Set();
  const told = () => { for (const f of [...listeners]) f(); };
  const store = { shop: null, error: null, waiting: null, reading: null };

  function take(shop) {
    if (!isShop(shop)) return false;
    const was = store.shop;
    /* two answers can cross: the newer account wins, and its own prices are the freshest it was told */
    if (was && shop.version < was.version) return true;
    store.shop = shop;
    store.error = null;
    if (store.waiting && shop.version > store.waiting.version) store.waiting = null;
    if (was && shop.version > was.version) for (const cs of account.characters ? account.characters() : []) if (typeof cs.load === 'function') cs.load();
    return true;
  }
  function read() {
    if (store.reading) return store.reading;
    store.reading = account.server.rpc('hr_shop_state', {}).then((ans) => {
      if (!(ans && ans.ok && ans.body && ans.body.ok === true && take(ans.body.shop))) store.error = refusalOf(ans || {}).error;
      store.reading = null;
      told();
      return store.shop;
    });
    return store.reading;
  }
  /* the next look at an order being paid; it stops by itself when nobody shows the store */
  function follow() {
    const w = store.waiting;
    if (!w) return;
    setTimeout(async () => {
      if (store.waiting !== w) return;
      if (Date.now() > w.endsAt) { store.waiting = null; told(); return; }
      if (listeners.size) await read();
      if (store.waiting === w) follow();
    }, waitMs(Date.now() - w.since));
  }
  async function buy(product, cents, agree, idem) {
    if (!PRODUCT.test(String(product)) || !Number.isSafeInteger(cents)) return { ok: false, error: 'bad_item', verb: 'shop_checkout' };
    const version = store.shop ? store.shop.version : 0;
    const ans = await account.server.checkout({ product, cents, agree: agree === true, idem }), b = ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (b.shop) take(b.shop);
    const url = ans.ok && b.ok === true ? payPageOf(b.url, globalThis.location ? globalThis.location.origin : '') : null;
    if (!url) { told(); return Object.assign(refusalOf(ans.ok && b.ok === true ? { ok: false, error: 'payment_page' } : ans), { verb: 'shop_checkout' }); }
    store.waiting = { url, product, version, since: Date.now(), endsAt: Date.now() + 3600000 };
    follow();
    told();
    return { ok: true };
  }
  const onHero = (cs, verb, send) => askVia(cs, verb, async () => {
    const ans = await send(), b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (ans && ans.ok && b.ok === true) {
      if (cs.status !== 'closed') await cs.load(b);
      take(b.shop);
      told();
      return { ok: true };
    }
    const r = Object.assign(refusalOf(ans), { verb });
    await afterRefusal(cs, ans);
    read();
    return r;
  });
  return Object.assign(store, {
    read, buy,
    /** Stop looking for the payment: the player went back. An order left unpaid grants nothing. */
    stopWaiting() { store.waiting = null; told(); },
    startPremium: (cs, idem) => onHero(cs, 'shop_premium_start', () => account.server.rpc('hr_shop_premium_start', { p_slot: cs.slot, p_idem: idem })),
    show: (cs, what, on, idem) => onHero(cs, 'shop_show', () => account.server.rpc('hr_shop_show', { p_slot: cs.slot, p_what: what, p_on: on === true, p_idem: idem })),
    async stone() {
      const ans = await account.server.rpc('hr_shop_stone', {});
      const names = ans.ok && ans.body && ans.body.ok === true && Array.isArray(ans.body.names) ? ans.body.names : null;
      return names ? names.filter((n) => n && typeof n.name === 'string' && Number.isInteger(n.tier)) : null;
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  });
}

/** The account's store, made on first ask; it lasts as long as the account does. */
export function storeOf(account) {
  let s = STORES.get(account);
  if (!s) { s = createStore(account); STORES.set(account, s); }
  return s;
}
