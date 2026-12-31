// ════════════════════════════════════════════════════════════════════════
// src/session/one-load.js — ONE FULL READ AT A TIME, WHOLE PAGE.
//
// A hero's own reads are single-flight (read-gate.js), but every hero has its own gate: a party change, a hunt's end or a press that
// touches all four asked four full reads in the same instant. The server answers one account's full reads in turn anyway, so asking in turn
// costs the player no time worth seeing.
//
// The account's view of its server link (AccountSession): the full reads and the small ones a page sends as its lines come back leave one by
// one, in the order asked. Everything else passes. A read that fails lets the next one
// leave; so does one that hangs, after STUCK_MS.
// ════════════════════════════════════════════════════════════════════════

/** The reads that carry a whole hero. */
export const FULL_READS = Object.freeze(['hr_load', 'hr_boot']);
/** What a page asks for when a topic joins (character-session.js, src/social/*, offer-watch.js): nobody pressed for them. */
const JOIN_READS = Object.freeze(['hr_frame_rebase', 'hr_social_state', 'hr_offer_view', 'hr_chat_recent', 'hr_whispers_recent']);

/* The database gives a page's call up at eight seconds: one out longer than that is lost on the way, and holds nobody behind it. */
const STUCK_MS = 8000;

/** @param {any} server  the server link (server.js) @returns {any} the same link, those reads in one line */
export function oneLoadLink(server) {
  if (!server || typeof server !== 'object') return server;
  const over = (p) => new Promise((go) => { const t = setTimeout(go, STUCK_MS); const end = () => { clearTimeout(t); go(); }; p.then(end, end); });
  let last = null;   // the newest of them asked for, until it has answered
  return Object.create(server, {
    rpc: { value: (name, args, opt) => {
      if (!FULL_READS.includes(name) && !JOIN_READS.includes(name)) return server.rpc(name, args, opt);
      const ask = () => server.rpc(name, args, opt);
      const mine = last ? over(last).then(ask) : Promise.resolve(ask());
      const done = () => { if (last === mine) last = null; };
      last = mine;
      mine.then(done, done);
      return mine;
    } },
  });
}
