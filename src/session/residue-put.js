// ════════════════════════════════════════════════════════════════════════
// src/session/residue-put.js — ONE RESIDUE PUT AN ACCOUNT (supabase/migrations/1183-presence-batch.sql hr_put_client_states).
//
// Every open hero's display residue (src/session/residue.js RESIDUE_FIELDS, the allowlist) leaves in ONE request a burst. A hide, a
// return and the away stamp touch every hero at once, and four heroes were four puts, each echoed in its hero's next frame
// (tools/qa/hunt-wire.local.mjs, 2026-12-07: 34% of the API requests of a day). One writer an account (AccountSession makes it; a
// CharacterSession made alone makes its own), every hero joins it:
//   join(cs)       the hero's residue rides this writer's puts; returns leave()
//   soon()         a residue changed: one put residueDebounceMs after the last change of ANY hero (the burst is the account's)
//   flush(o)       put now: every joined hero's pending patch, one request; every caller in one turn rides it (a microtask).
//                  {keepalive}: the put outlives the page and starts in the CALLER's turn (server.js AR-6: a page may be torn down
//                  once its pagehide work returns), carrying whatever every hero holds, so the page stamps every hero first
//                  (src/shell/alerts.js leaving); a body the browser would refuse as keepalive, over KEEPALIVE_BUDGET, is split into
//                  puts it takes. {hidden}: the page only hid and may flicker back: inside residueDebounceMs of the last put it waits
//                  for the timer, unless a hero carries its last-seen stamp (awaySeen keeps its own pace: away-recap.js LEAVE_EVERY_MS).
// A hero's patch is TAKEN from it (takeResidue) as the put leaves and handed BACK when the put fails (keepResidue), under any
// newer change: nothing is lost to a dropped request. A hero the server `refused` alone (its state would pass 256 KiB) keeps its patch
// for the next put, as the per-hero put did; a slot it says holds no hero (`missing`) keeps nothing.
// Display state only: nothing here is spent, gated or read as owned (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { SESSION_CONFIG } from './config.js';
import { newIdem } from './catch-up.js';

/** The longest put body sent as a page-closing keepalive: the browser refuses one over 64 KB (server.js KEEPALIVE_MAX_BYTES). */
export const KEEPALIVE_BUDGET = 56000;

/* A HERO'S SIDE (CharacterSession: `_pending`, its residue to put; `_sent`, put and not yet seen back, residue.js unconfirmedResidue). */
/** Has this hero residue waiting for a put? */
export const hasResidue = (cs) => !cs._closed && Object.keys(cs._pending).length > 0;
/** Every hero open on `cs`'s account, itself among them; [cs] for one with no writer. */
export const writersHeroes = (cs) => (cs && cs._residue ? cs._residue.heroes() : [cs]);
/* the hero's pending patch, taken as a put leaves: from then it is put and not yet seen back */
function takeResidue(cs) {
  if (!hasResidue(cs)) return null;
  const patch = cs._pending;
  cs._pending = {}; cs._sent = Object.assign({}, cs._sent, patch);
  return patch;
}
/* a patch that did not land goes back under any newer change of the same field */
function keepResidue(cs, patch) { if (!cs._closed) cs._pending = Object.assign(patch, cs._pending); }

/**
 * Pack `[slot, patch]` rows into puts of at most `budget` JSON bytes each (a row larger than the budget goes alone). Pure.
 * @param {Array<[number, object]>} rows
 * @param {number} budget
 * @returns {Array<Record<string, object>>}
 */
export function packPuts(rows, budget) {
  const puts = [];
  let cur = null, size = 0;
  for (const [slot, patch] of rows) {
    const n = JSON.stringify(patch).length + String(slot).length + 4;
    if (!cur || size + n > budget) { cur = {}; size = 2; puts.push(cur); }
    cur[slot] = patch; size += n;
  }
  return puts;
}

export class ResiduePut {
  /**
   * @param {object} o
   * @param {any} o.server   the account's server link (rpc)
   * @param {(fn: Function, ms: number) => any} [o.setTimer]
   * @param {(t: any) => void} [o.clearTimer]
   * @param {() => number} [o.now]   ms clock
   * @param {(fn: () => void) => void} [o.turn]   runs fn once this turn's callers have asked (default: a microtask)
   */
  constructor(o) {
    this._server = o.server;
    this._setTimer = o.setTimer || ((fn, ms) => setTimeout(fn, ms));
    this._clearTimer = o.clearTimer || ((t) => clearTimeout(t));
    this._now = o.now || (() => Date.now());
    this._turn = o.turn || ((fn) => Promise.resolve().then(fn));
    this._heroes = new Set();
    this._timer = null;
    this._putAt = -Infinity;          // the last put that left
    this._asked = null;               // this turn's flush: { keepalive, hidden, done: Promise<boolean> }
  }

  /** The hero's residue rides this writer. @returns {() => void} leave */
  join(cs) { this._heroes.add(cs); return () => { this._heroes.delete(cs); }; }

  /** Every hero open on this account. */
  heroes() { return Array.from(this._heroes); }

  /** A residue changed: one put after the account's burst settles. */
  soon() {
    if (this._timer) this._clearTimer(this._timer);
    this._timer = this._setTimer(() => { this._timer = null; this.flush(); }, SESSION_CONFIG.residueDebounceMs);
  }

  /**
   * Put every joined hero's pending residue now, in one request; callers in one turn ride one put.
   * @param {{keepalive?: boolean, hidden?: boolean}} [opt]
   * @returns {Promise<boolean>} true when every patch it carried landed (or there was nothing to put)
   */
  flush({ keepalive = false, hidden = false } = {}) {
    /* A GOODBYE LEAVES IN THE CALLER'S OWN TURN (server.js AR-6): the page may be torn down once its pagehide work returns, so a
       keepalive put starts now, carrying whatever every hero holds (alerts.js leaving stamps them all first) */
    if (keepalive) return this._send({ keepalive, hidden }).catch(() => false);
    if (this._asked) {
      this._asked.hidden = this._asked.hidden && hidden;   // any caller that is not only hiding puts now
      return this._asked.done;
    }
    const asked = this._asked = { hidden, done: null };
    asked.done = new Promise((resolve) => this._turn(() => { this._asked = null; resolve(this._send({ keepalive: false, hidden: asked.hidden })); }))
      .catch(() => false);
    return asked.done;
  }

  async _send({ keepalive, hidden }) {
    const heroes = Array.from(this._heroes).filter(hasResidue);
    if (!heroes.length) return false;
    /* A PAGE FLICKERING IN AND OUT OF VIEW writes no oftener than the debounce: the armed timer sends (one hero's stamp excepted) */
    if (hidden && !heroes.some((cs) => 'awaySeen' in cs._pending) && this._now() - this._putAt < SESSION_CONFIG.residueDebounceMs) {
      if (!this._timer) this.soon();
      return false;
    }
    if (this._timer) { this._clearTimer(this._timer); this._timer = null; }
    this._putAt = this._now();
    const taken = new Map();
    for (const cs of heroes.sort((a, b) => a.slot - b.slot)) { const p = takeResidue(cs); if (p) taken.set(cs.slot, p); }
    if (!taken.size) return false;
    const rows = Array.from(taken);
    const puts = keepalive ? packPuts(rows, KEEPALIVE_BUDGET) : [Object.fromEntries(rows)];
    const results = await Promise.all(puts.map((p) => this._put(p, keepalive)));
    return results.every(Boolean);
  }

  /* One request; a hero's patch handed back when the put did not land, or the server refused that hero alone (`refused`). A slot it
     named `missing` holds no hero on the server: its patch is let go, like a landed one. */
  async _put(puts, keepalive) {
    let ans;
    try { ans = await this._server.rpc('hr_put_client_states', { p_puts: puts, p_idem: newIdem() }, { keepalive }); } catch (e) { ans = null; }
    const b = ans && ans.ok ? ans.body : null;
    const ok = !!b && b.ok === true;
    const refused = ok && b.refused && typeof b.refused === 'object' ? b.refused : {};
    let all = ok;
    for (const [slot, patch] of Object.entries(puts)) {
      if (ok && !Object.prototype.hasOwnProperty.call(refused, slot)) continue;
      all = false;
      const cs = Array.from(this._heroes).find((h) => String(h.slot) === slot);
      if (cs) keepResidue(cs, patch);
    }
    return all;
  }

  /** Stop: no timer, no hero. */
  close() {
    if (this._timer) { this._clearTimer(this._timer); this._timer = null; }
    this._heroes.clear();
  }
}
