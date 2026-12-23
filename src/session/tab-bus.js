// ════════════════════════════════════════════════════════════════════════
// src/session/tab-bus.js — ANOTHER TAB OF THIS LOGIN SAW THE SERVER MOVE (audit 2026-11-29 R-22).
//
// Two tabs on one hero: a buy or a sell in tab A answered A with the new envelope, and tab B kept the old gold and bag until its own next
// press (the server refused that press correctly: no dupe, but the browser said one thing while the server said another, CLAUDE.md §6).
// Each tab now tells the login's other tabs the SERVER VERSIONS it was just told: { slot, v } (the hero's envelope version) and { p } (the
// account purse's wallet version), { party } when a hero's party changed (no version moves for one: party-peers.js heard), and { read } when a
// whisper was read or sent (src/social/whispers.js heard: a read mark, display state, kept as one read here would be; a sent line's id, read once). A tab that
// holds an older one asks the server once (AccountSession._nudged, coalesced); it never applies anything those carry. A forged
// message can cost one coalesced read, never a number.
//
//   createTabBus(win, uid)   a BroadcastChannel for this login's tabs on this device, or null where there is none
//   heardNews(msg, held)     what a heard message asks of this tab: { slot } to re-read, or null. Pure.
// ════════════════════════════════════════════════════════════════════════

const isSlot = (v) => Number.isInteger(v) && v >= 0 && v < 64;
const isVersion = (v) => Number.isSafeInteger(v) && v >= 0;

/** This login's channel between its tabs on this device: { post(msg), listen(fn), close() }, or null (no BroadcastChannel). */
export function createTabBus(win, uid) {
  const BC = win && win.BroadcastChannel;
  if (typeof BC !== 'function' || typeof uid !== 'string' || !uid) return null;
  let ch;
  try { ch = new BC('hr-tabs:' + uid); } catch (e) { return null; }
  return {
    post(msg) { try { ch.postMessage(msg); } catch (e) { /* a closed channel says nothing */ } },
    listen(fn) { ch.onmessage = (e) => fn(e && e.data); },
    close() { try { ch.close(); } catch (e) { /* already closed */ } },
  };
}

/**
 * What a heard message asks of this tab. `held(slot)`: this tab's envelope version of an open hero, or null when it holds none; `purseV`: the
 * newest wallet version this tab has seen, or null; `anySlot`: an open hero to re-read for the purse. A newer hero version re-reads that hero,
 * else a newer wallet re-reads one open hero. Null when nothing here is behind. Pure.
 * @param {*} msg  { slot, v, p }
 * @param {{ held: (slot: number) => (number|null), purseV: (number|null), anySlot: (number|null) }} here
 */
export function heardNews(msg, here) {
  if (!msg || typeof msg !== 'object') return null;
  if (isSlot(msg.slot) && isVersion(msg.v)) {
    const mine = here.held(msg.slot);
    if (mine !== null && mine < msg.v) return { slot: msg.slot };
  }
  if (isVersion(msg.p) && here.purseV !== null && here.purseV < msg.p && here.anySlot !== null) return { slot: here.anySlot };
  return null;
}
