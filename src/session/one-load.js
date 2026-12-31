// ════════════════════════════════════════════════════════════════════════
// src/session/one-load.js — ONE FULL READ AT A TIME, WHOLE PAGE.
//
// Every hero has its own gate (read-gate.js), so a change to all four asked four full reads in the same instant. The server answers one
// account's full reads in turn anyway. On the account's link the full reads and the small ones a page sends as its lines come back leave one
// by one, in the order asked, full ones first; the rest pass. `opt.leaving` is told as a read leaves. One that hangs lets the next go after STUCK_MS.
// NOT IN THE LINE: hr_frame_rebase. It reads nothing, and behind slow reads it left every pushed change unusable until they had answered.
// ════════════════════════════════════════════════════════════════════════

import { STUCK_MS } from './server.js';

/** The reads that carry a whole hero. */
export const FULL_READS = Object.freeze(['hr_load', 'hr_boot']);
/** What a page asks for when a topic joins (character-session.js, src/social/*, offer-watch.js): nobody pressed for them. */
const JOIN_READS = Object.freeze(['hr_social_state', 'hr_offer_view', 'hr_chat_recent', 'hr_whispers_recent']);

/** @param {any} server  the server link (server.js) @returns {any} the same link, those reads in one line */
export function oneLoadLink(server) {
  if (!server || typeof server !== 'object') return server;
  const over = (p) => new Promise((go) => { const t = setTimeout(go, STUCK_MS); const end = () => { clearTimeout(t); go(); }; p.then(end, end); });
  const line = []; let out = false;   // out: one has left and the way is not clear yet
  const next = () => {
    if (out || !line.length) return;
    out = true;
    line.splice(Math.max(0, line.findIndex((x) => x.full)), 1)[0].leave().then(() => { out = false; next(); });
  };
  return Object.create(server, {
    rpc: { value: (name, args, opt) => {
      if (!FULL_READS.includes(name) && !JOIN_READS.includes(name)) return server.rpc(name, args, opt);
      return new Promise((yes, no) => {
        /* its clock starts as it leaves, so one that hangs lets one go, never the whole line */
        line.push({ full: FULL_READS.includes(name), leave: () => {
          let p; if (opt && opt.leaving) opt.leaving();
          try { p = Promise.resolve(server.rpc(name, args, opt)); } catch (e) { p = Promise.reject(e); }
          p.then(yes, no);
          return over(p);
        } });
        next();
      });
    } },
  });
}
