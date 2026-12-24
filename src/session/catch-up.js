// ════════════════════════════════════════════════════════════════════════
// src/session/catch-up.js — A VERB THE SERVER REFUSED BECAUSE THE HUNT IS STILL BEING SETTLED.
//
// After a world-tick outage a hunt can be minutes behind the server's clock, and
// every verb that must price the hunt first (a purchase, a meal, a settings or
// bag edit) is refused `settle_first` until it is not (the server's rule:
// hr_settle_first_of, the hunt settings' 20 s slack). The hunter's own settle
// catches the hunt up, several 2-min slices a call (hunt-settle.js
// HUNT_PLAYER_SLICES_MAX within its own engine budget). So a CharacterSession
// asks its link through catchUpLink: an INTENT (one that carries an idempotency
// key) refused `settle_first` while a hunt is open runs the hunter's settle ONCE
// and is asked ONCE more under a NEW key — the first ask wrote nothing, so the
// second is a fresh decision the server makes on the caught-up hunt, never on
// the state the first was refused at. A second refusal is answered as it
// stands (its words: refusal-words.js settle_first). Reads and the settle itself
// (no key) pass through untouched.
// ════════════════════════════════════════════════════════════════════════

/** A fresh idempotency key (the server's intent ledger keys a decision on it). */
export function newIdem() {
  const c = globalThis.crypto;
  return c && typeof c.randomUUID === 'function' ? c.randomUUID() : Date.now() + '-' + Math.floor(Math.random() * 1e9);
}

/** Did the server refuse this answer because the hunt still has to be settled first? Pure. */
export function catchingUp(ans) {
  return !!(ans && ans.body && typeof ans.body === 'object' && ans.body.ok === false && ans.body.error === 'settle_first');
}

/**
 * The session's view of `server` (src/session/server.js link): rpc / accrue as the link's, with the one catch-up retry.
 * @param {object} server
 * @param {{ hunting: () => boolean, catchUp: () => Promise<any>, before?: (verb: string) => (Promise<any> | null) }} o   is a hunt open; the hunter's own
 *   settle; what a keyed ask waits for before it goes out (spend-save.js), null for nothing
 */
export function catchUpLink(server, o) {
  if (!server || typeof server !== 'object') return server;
  const once = async (verb, ask, again) => {
    const wait = o.before ? o.before(verb) : null;
    if (wait) await wait;
    const ans = await ask();
    if (!catchingUp(ans) || !o.hunting()) return ans;
    try { await o.catchUp(); } catch (e) { /* the retry's own answer says what the server holds */ }
    return again();
  };
  /* the link's own members are read-only (server.js freezes it): the view defines its two, inherits the rest */
  return Object.create(server, {
    rpc: { value: (name, args, opt) => (args && typeof args.p_idem === 'string'
      ? once(name, () => server.rpc(name, args, opt), () => server.rpc(name, { ...args, p_idem: newIdem() }, opt))
      : server.rpc(name, args, opt)) },
    accrue: { value: (body) => (body && typeof body.intentId === 'string'
      /* A market gesture keeps its one key (market-intents.js): settle_first took no claim on it, and an answer lost after
         this retry must replay when the player presses again, not buy twice under a key the window never saw. */
      ? once(String(body.verb), () => server.accrue(body), () => { if (/^market_/.test(String(body.verb))) return server.accrue(body); const next = { ...body, intentId: newIdem() }; return server.accrue(next); })
      : server.accrue(body)) },
  });
}
