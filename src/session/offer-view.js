// ════════════════════════════════════════════════════════════════════════
// src/session/offer-view.js — THE ACCOUNT'S ONE VIEW OF ITS TRADE OFFERS (no UI, no server call).
//
// Every answer hr_offer_view gives an account (offer-intents.js readOffers: the Trade tab's reads and the arrival watch's,
// src/shell/offer-watch.js) replaces the account's copy whole, so the tab and the alert line say the same thing (CLAUDE.md §6).
// An answer to a read sent before the one shown is dropped, never shown over it. Keyed by the AccountSession: nothing global.
//   offersNow(account)            the last answer as the server gave it, or null before the first
//   onOffers(account, fn)         fn(body) each time it is replaced
//   readSent(account)             a read is leaving: its place in the account's order
//   readAnswered(account, seq, b) a read answered: the view, unless a later read is already shown
// ════════════════════════════════════════════════════════════════════════

const VIEWS = new WeakMap();   // account -> { body, sent, shown, fns }
function viewOf(account) {
  let v = VIEWS.get(account);
  if (!v) { v = { body: null, sent: 0, shown: 0, fns: new Set() }; VIEWS.set(account, v); }
  return v;
}

/** The account's last hr_offer_view answer as the server gave it, or null before the first. */
export function offersNow(account) { const v = account ? VIEWS.get(account) : null; return v ? v.body : null; }

/** fn(body) each time the account's view is replaced. @returns {() => void} */
export function onOffers(account, fn) { const v = viewOf(account); v.fns.add(fn); return () => { v.fns.delete(fn); }; }

/** A read is leaving: its place in the account's order. */
export function readSent(account) { return ++viewOf(account).sent; }

/** A read answered with `body`: it becomes the view unless a read sent after it is already shown. */
export function readAnswered(account, seq, body) {
  const view = viewOf(account);
  if (seq <= view.shown) return;
  view.shown = seq;
  view.body = body;
  for (const fn of Array.from(view.fns)) { try { fn(body); } catch (e) { console.error('[offers] a listener failed', e); } }
}
