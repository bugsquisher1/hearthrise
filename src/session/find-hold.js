// ════════════════════════════════════════════════════════════════════════
// src/session/find-hold.js — A FIND IS TOLD AS IT FALLS, NEVER BEFORE (Tyler 2026-12-24: "I saw a drop in the chat and then it fell out of the
// body like 10 seconds later"). The new interface's hunt only; the death's own hold is fall-hold.js.
//
// A save says what the hunt found, and the World drops it from the next creature to die (src/hunt-view/loot-fall.js). The alert, its chime, the
// chat's lines, the combat log and the loot feed said it at the save. Each now asks here first, and speaks as the find leaves the body.
//   H1 HELD only while the World is drawing the hunt it was found in (a frame in the last WATCH_MS) and it is still to fall there. Another hero's
//      hunt, another player's find, a hidden page, the town, the look phones have and a drop the World does not show (ground-loot.js) are told at once.
//   H2 UNTIL IT FALLS. A find the World does not owe is held GRACE_MS (the answer that names it may be a moment behind the news), and none is held
//      past MAX_MS: a long fight tells it with no body to fall from.
//   H3 LEAVING ENDS IT: a hunt left, ended, switched away from or hidden is no longer drawn, so what it held is told then. Nothing is lost: a page
//      closed on a held find reads it on the next load, a piece from its section and an item from the chat's history.
// A KEY names a find: a Trait piece's id, or 'item:<id>' for an item. Display only: nothing here is read by an intent, a price or a gate.
//
//   noteFinds(finds, at)            the World drew a frame at wall time `at` (world-boot.js): finds { by, owes, fell, shows } (scene.js frame)
//   findHeld(cs, key, since, at)    is the find of hero `cs` still to fall? `since`: when its teller first asked. Pure on what was noted
//   createFindQueue()               hold(id, cs, key, tell): false (say it now), or true and `tell` runs once it has fallen
//   holdFinds(cs, body)             a server answer without the rare drops still to fall; each joins the timeline as it does
//   findKeyOf(cs, find, atMs)       the key of the find a chat line tells ({ item } or { rarity }, told at `atMs`), null while no piece fits it
// ════════════════════════════════════════════════════════════════════════
import { huntOf } from './hunt-sections.js';
import { piecesOf } from './piece-sections.js';

export const FIND_HOLD = Object.freeze({ WATCH_MS: 1000, GRACE_MS: 5000, MAX_MS: 45000, LOOK_MS: 150 });
const KEPT = 64;             // the falls remembered a hero
const EARLY_MS = 1000;       // an item that fell this long before it was asked about is that find, not the one before it
const TOLD_MS = 5 * 60000;   // a save, and so its news, comes at most this long after the kill

const STATE = new WeakMap();   // cs -> { seen, session, owes, shows, fell: Map(key -> wall ms) }
const openSession = (cs) => { const h = huntOf(cs); return h && !h.ended ? h.sessionId : null; };
export const itemKey = (id) => 'item:' + id;

export function noteFinds(finds, at) {
  for (const cs of finds ? finds.by : []) {
    const session = openSession(cs), was = STATE.get(cs);
    const s = was && was.session === session ? was : { session, fell: new Map() };
    Object.assign(s, { seen: at, owes: finds.owes, shows: finds.shows });
    for (const [key, ago] of finds.fell) { s.fell.delete(key); s.fell.set(key, at - ago); }
    while (s.fell.size > KEPT) s.fell.delete(s.fell.keys().next().value);
    STATE.set(cs, s);
  }
}

export function findHeld(cs, key, since, at) {
  const s = cs ? STATE.get(cs) : null;
  if (!s || !s.session || at - s.seen > FIND_HOLD.WATCH_MS || s.session !== openSession(cs) || at - since >= FIND_HOLD.MAX_MS) return false;
  if (key !== null) {
    if (!s.shows(key)) return false;
    const fell = s.fell.get(key);
    if (fell !== undefined && (!key.startsWith('item:') || fell >= since - EARLY_MS)) return at < fell;
    if (s.owes.has(key)) return true;
  }
  return at - since < FIND_HOLD.GRACE_MS;
}

/** @param {{ now?: () => number, later?: (fn: () => void, ms: number) => any }} [o]  the tests' clock */
export function createFindQueue(o = {}) {
  const now = o.now || (() => Date.now()), later = o.later || ((fn, ms) => setTimeout(fn, ms));
  const waiting = new Map();
  let due = false;
  const held = (w, at) => findHeld(w.cs, typeof w.key === 'function' ? w.key() : w.key, w.since, at);
  function look() {
    due = false;
    const at = now();
    for (const [id, w] of Array.from(waiting)) if (!held(w, at) && waiting.delete(id)) w.tell();
    arm();
  }
  function arm() { if (!due && waiting.size) { due = true; const x = later(look, FIND_HOLD.LOOK_MS); if (x && typeof x.unref === 'function') x.unref(); } }
  return {
    hold(id, cs, key, tell) {
      if (waiting.has(id)) return true;
      const at = now(), w = { cs, key, tell, since: at };
      if (!held(w, at)) return false;
      waiting.set(id, w);
      arm();
      return true;
    },
    clear() { waiting.clear(); },
  };
}

const EVENTS = createFindQueue();
export function holdFinds(cs, body, queue = EVENTS) {
  const events = body && body.hunt_events;
  if (!Array.isArray(events) || !events.some((e) => e && e.type === 'rare_drop')) return body;
  const session = openSession(cs), tl = cs.timeline;
  /* played as it falls: an event with the server's own id is stamped with the instant on screen, so its words and its chime are of that moment */
  const play = (ev) => {
    if ((huntOf(cs) || {}).sessionId !== session) return;
    const at = tl.serverNowAt(cs.now());
    tl.ingest({ events: [ev.id !== undefined && at !== null ? { ...ev, atMs: Math.floor(at - tl.delayMs()) } : ev] }, cs.now());
  };
  return { ...body, hunt_events: events.filter((ev) => !(ev && ev.type === 'rare_drop'
    && queue.hold([cs.slot, session, ev.id ?? ev.atMs, ev.u, ev.item].join('|'), cs, itemKey(ev.item), () => play(ev)))) };
}

export function findKeyOf(cs, find, atMs) {
  if (find.item) return itemKey(find.item);
  const sec = piecesOf(cs), s = STATE.get(cs), session = openSession(cs);
  const fits = sec ? sec.pieces.concat(sec.sealed).filter((p) => p.foundBy === cs.slot && p.session === session && p.rarity === find.rarity
    && Math.abs(atMs - p.atMs) <= TOLD_MS).sort((a, b) => b.atMs - a.atMs) : [];
  const p = fits.find((x) => s && s.owes.has(x.id)) || fits[0];   // two at once: a line waits for the last of them, never runs ahead of one
  return p ? p.id : null;
}
