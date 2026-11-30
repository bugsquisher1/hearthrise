// ════════════════════════════════════════════════════════════════════════
// src/session/offer-intents.js — TRADE BETWEEN PLAYERS, SESSION SIDE (no UI).
//
// A trade is a Weighhouse listing reserved for one player (1092-market-reserved.sql; docs/design/redesign/13-market.md 2.10
// "list for a friend": one book, no second trade window). Each ask is ONE client RPC naming this character's slot:
//   sendOffer(account, cs, { item, qty, askEach, to, key })   hr_offer_send: from the account's Storage, for the player `to` names
//   declineOffer(account, cs, listing, key)                    hr_offer_decline: an offer made to this account goes back to its seller
//   readOffers(account, cs)                                    hr_offer_view: the offers both ways (a read: nothing moves)
//   offersNow(account) · onOffers(account, fn)                 the account's ONE copy of that view, and who hears it replaced
// THE ONE VIEW: every answer hr_offer_view gives an account (the Trade tab's reads, the arrival watch's, src/shell/offer-watch.js)
// replaces the account's copy whole, so the tab and the alert line say the same thing (CLAUDE.md §6); an answer to a read sent
// before the one shown is dropped, never shown over it. Keyed by the AccountSession, so nothing here is global.
// The TAKE is the market's own buy (market-intents.js marketBuy, into Storage, at the offer's own price) and the seller's
// cancel is the market's own cancel: the same verbs as the open book.
//
// The server resolves the name, prices, caps, escrows and journals everything. `askEach` is the seller's own price for their
// own goods (the server bounds it between the shop's bid and the ceiling); `to` is the text the player typed, which the server
// resolves to a player (and answers with its own name for them). On ok the answer IS the acting hero's envelope (rule 11) and
// is taken as the character; Storage and the purse are the account's, so the account's other open heroes are re-read. A
// refusal carries the server's code and figures, with `verb` set to the ask's name (market-words.js reads it).
//
// ONE KEY PER GESTURE (market-gesture.js): a write takes its idempotency key from the caller, so a press after a lost answer
// resends the same key and the server replays its decision instead of listing twice.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { marketKey } from './market-gesture.js';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ITEM = /^[a-z0-9_]{1,64}$/;
/** The longest name the server reads (hr_offer_send refuses anything longer, bad_request). */
export const OFFER_NAME_MAX = 40;

const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function' && !!cs && cs.status !== 'closed';
const refuse = () => Promise.resolve({ ok: false, error: 'bad_intent' });
const count = (v) => Number.isSafeInteger(v) && v > 0;

/* The account's other open heroes re-read: Storage and the purse are theirs too. */
function rereadOthers(account, cs) {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  return Promise.all(all.filter((o) => o !== cs && o && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
}

/* The server's answer: on ok its envelope is the character (taken like a load), then the account's other heroes; a refusal
   re-reads this hero once when the server answered it (the screen was behind), and names its verb. */
async function settled(account, cs, verb, ans) {
  const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
  if (ans && ans.ok && b.ok === true) {
    if (cs.status !== 'closed') await cs.load(b);
    await rereadOthers(account, cs);
    return { ok: true, body: b };
  }
  const r = refusalOf(ans || {});
  await afterRefusal(cs, ans || {});
  return { ...r, verb: r.verb || verb };
}

/** Offer `qty` of `item` from the account's Storage to the player `to` names, at `askEach` gold each. */
export function sendOffer(account, cs, o) {
  const to = o && typeof o.to === 'string' ? o.to.trim() : '';
  if (!usable(account, cs) || !o || !ITEM.test(String(o.item)) || !count(o.qty) || !count(o.askEach)
      || !to || to.length > OFFER_NAME_MAX) return refuse();
  const key = o.key || marketKey();
  return askVia(cs, 'offer_send', async () => settled(account, cs, 'offer_send', await account.server.rpc('hr_offer_send', {
    p_slot: cs.slot, p_idem: key, p_item_id: o.item, p_qty: o.qty, p_ask_each: o.askEach, p_to: to,
  })));
}

/** Send an offer made to this account back to the player who made it. */
export function declineOffer(account, cs, listing, key) {
  if (!usable(account, cs) || !ID.test(String(listing))) return refuse();
  const k = key || marketKey();
  return askVia(cs, 'offer_decline', async () => settled(account, cs, 'offer_decline',
    await account.server.rpc('hr_offer_decline', { p_slot: cs.slot, p_idem: k, p_listing: listing })));
}

const VIEWS = new WeakMap();   // account -> { body, sent, shown, fns }
function viewOf(account) {
  let v = VIEWS.get(account);
  if (!v) { v = { body: null, sent: 0, shown: 0, fns: new Set() }; VIEWS.set(account, v); }
  return v;
}

/** The account's last hr_offer_view answer as the server gave it, or null before the first. */
export function offersNow(account) { const v = account ? VIEWS.get(account) : null; return v ? v.body : null; }

/** fn(body) each time the account's view is replaced. @returns {() => void} */
export function onOffers(account, fn) { const v = viewOf(account); v.fns.add(fn); return () => v.fns.delete(fn); }

/** The offers made to this account and the ones it made, as the server holds them. A read: nothing moves; the account's one
    view is replaced by the answer unless a read sent after this one is already shown. */
export async function readOffers(account, cs) {
  if (!usable(account, cs)) return { ok: false, error: 'bad_intent' };
  const view = viewOf(account);
  const seq = ++view.sent;
  const ans = await account.server.rpc('hr_offer_view', { p_slot: cs.slot });
  const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
  if (!(ans && ans.ok && b.ok === true)) return { ...refusalOf(ans || {}), verb: 'offer_view' };
  if (seq > view.shown) {
    view.shown = seq;
    view.body = b;
    for (const fn of Array.from(view.fns)) { try { fn(b); } catch (e) { console.error('[offers] a listener failed', e); } }
  }
  return { ok: true, body: b };
}
