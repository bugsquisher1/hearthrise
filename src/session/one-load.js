// ════════════════════════════════════════════════════════════════════════
// src/session/one-load.js — ONE FULL READ AT A TIME, WHOLE PAGE.
//
// A hero's own reads are single-flight (read-gate.js), but every hero has its own gate: a party change, a hunt's end or a press that
// touches all four asked four full reads in the same instant. The server answers one account's full reads in turn anyway, so asking in turn
// costs the player no time worth seeing.
//
// The account's view of its server link (AccountSession): the full reads and the small ones a page sends as its lines come back leave one by
// one, in the order asked. Everything else passes. `opt.leaving` is told as a read leaves. A read that fails lets the next one
// leave; so does one that hangs, after STUCK_MS.
// ════════════════════════════════════════════════════════════════════════

import { STUCK_MS } from './server.js';

/** The reads that carry a whole hero. */
export const FULL_READS = Object.freeze(['hr_load', 'hr_boot']);
/** What a page asks for when a topic joins (character-session.js, src/social/*, offer-watch.js): nobody pressed for them. */
const JOIN_READS = Object.freeze(['hr_frame_rebase', 'hr_social_state', 'hr_offer_view', 'hr_chat_recent', 'hr_whispers_recent']);

/** @param {any} server  the server link (server.js) @returns {any} the same link, those reads in one line */
export function oneLoadLink(server) {
  if (!server || typeof server !== 'object') return server;
  const over = (p) => new Promise((go) => { const t = setTimeout(go, STUCK_MS); const end = () => { clearTimeout(t); go(); }; p.then(end, end); });
  let free = null;   // when the newest of them asked for leaves the way clear; null: nobody is waiting or out
  return Object.create(server, {
    rpc: { value: (name, args, opt) => {
      if (!FULL_READS.includes(name) && !JOIN_READS.includes(name)) return server.rpc(name, args, opt);
      /* its clock starts as it leaves, so one that hangs lets one go, never the whole line */
      const leave = () => { let p; if (opt && opt.leaving) opt.leaving(); try { p = Promise.resolve(server.rpc(name, args, opt)); } catch (e) { p = Promise.reject(e); } return { p, over: over(p) }; };
      const sent = free ? free.then(leave) : Promise.resolve(leave());
      const mine = free = sent.then((x) => x.over);
      mine.then(() => { if (free === mine) free = null; });
      return sent.then((x) => x.p);
    } },
  });
}
