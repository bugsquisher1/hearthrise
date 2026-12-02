// ════════════════════════════════════════════════════════════════════════
// src/session/party-peers.js — ONE PARTY, EVERY OWN HERO IN IT (owned by AccountSession).
//
// QA pass 10: a second own hero pressed Join and the viewed one's party list lacked it for over a minute. The server tells the OTHER
// accounts' heroes of a party change (hr_party_nudge); this account's own open heroes are told here. A hero's answer that says other than
// an OLDER read of another open hero's, of a party either sits in or just left, re-reads that hero once, whichever verb moved it (join,
// leave, kick, rule, leader, a Start, an end). A verb that re-read it already (party-intents.js) leaves nothing behind to ask, and one
// disagreement is asked once, so two heroes never go round. Nothing here writes a party: the re-read envelope is the only answer.
//   note(cs)      after every applied change of an open hero
//   heard(m)      another tab of this login was told something else of one hero's party ({ slot, at, key }, tab-bus.js), later than this
//                 tab's read of it: that hero is re-read once; nothing a message carries is applied
//   forget(slot)  it closed
// ════════════════════════════════════════════════════════════════════════
import { partyMarkOf } from './party-sections.js';

export class PartyPeers {
  /** @param {{ heroes: () => Iterable<object>, later: (fn: () => void) => void, tell: (m: object) => void }} o
   *    the open CharacterSessions; a short wait; what this login's other tabs are told of a party that changed */
  constructor(o) {
    this._heroes = o.heroes;
    this._later = o.later;
    this._tell = o.tell;
    this._held = new Map();    // slot -> { cs, section, was, at, id, key, sits, me }: its newest read of its party, and the one it left
    this._asked = new Map();   // slot -> the last disagreement it was re-read for
  }

  forget(slot) { this._held.delete(slot); }

  note(cs) {
    const had = this._held.get(cs.slot), section = cs.read('party');
    if (had && had.cs === cs && had.section === section) return;
    const mine = partyMarkOf(cs);
    if (!mine) return;
    const was = !had || had.id === mine.id ? had && had.was : had.id ? { id: had.id, me: had.me } : null;   // the party it left, and its seat there
    this._held.set(cs.slot, Object.assign({ cs, section, was }, mine));
    for (const o of this._heroes()) { this._ask(o, cs); this._ask(cs, o); }
    if (had && had.key !== mine.key) this._tell({ slot: cs.slot, at: mine.at, key: mine.key });
  }

  heard(m) {
    if (!m || !Number.isSafeInteger(m.at) || typeof m.key !== 'string') return;
    const stale = () => { const a = this._held.get(m.slot); return a && a.at < m.at && a.key !== m.key ? a : null; };
    const a = stale();
    if (!a || this._asked.get(m.slot) === a.key + m.key) return;
    this._asked.set(m.slot, a.key + m.key);
    this._later(() => { const b = stale(); if (b && b.cs.status !== 'closed') b.cs.load(); });
  }

  /* Is `cs`'s read of a party older than `by`'s and other than it (the same party told otherwise, or `by` still seated in one it left)? What
     each says, else null. */
  _behind(cs, by) {
    const a = this._held.get(cs.slot), b = this._held.get(by.slot);
    if (!a || !b || cs === by || a.at >= b.at || !a.id) return null;
    const left = b.was && b.was.id === a.id && a.sits.includes(b.was.me);
    return left || (a.id === b.id && a.key !== b.key) ? a.key + b.key : null;
  }

  _ask(cs, by) {
    const what = this._behind(cs, by);
    if (!what || this._asked.get(cs.slot) === what) return;
    this._asked.set(cs.slot, what);
    this._later(() => { if (cs.status !== 'closed' && this._behind(cs, by)) cs.load(); });
  }
}
