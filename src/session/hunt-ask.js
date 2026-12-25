// ════════════════════════════════════════════════════════════════════════
// src/session/hunt-ask.js — A HUNTER'S ASK, AND THE ANSWERS THAT CARRY NO NEW CHARACTER.
//
// A hunter's ask to the engine names its slot and the version its record holds WHOLE (`have`): a selector, never a value.
// Under the settle floor (hunt-settle.js: the hunt was settled less than 15 s ago) the engine used to rebuild the whole
// character for every ask, 43 ms and 75 KB for a client that already held it (measured 2026-11-10). When the server's row
// is at exactly `have`, it now answers the live start point, the clock and that version, marked hunt_slim. At any other
// version, or with no `have`, it answers the whole character as before: a client is never left on an old version.
//
// THE CONFIRM (lane/c-settle-flush, 30-plan L12). The viewed hunt's poll while its prediction runs says `confirm`: the server
// runs the engine, answers the check of the world it reached (hunt_check) and saves only at the flush or at once on a death,
// a Level, an end, a pending leave, a rare drop or a boss killed (hunt-settle.js flushDue). Every other ask (a start point, the catch-up a
// settle_first refusal runs, a view switch) leaves `confirm` off, so it saves now. A confirm's answer carries the SAVED
// character (whole when its version moved, else slim): nothing of the unsaved window reaches a number on screen.
// A CHECK THE DATABASE ALREADY HOLDS (2571-hunt-check-door.sql, 2026-12-24) is asked of the database itself: after a check, the
// next one is mostly cut from the same stored run (hr-accrue hunt-look.js), so it needs no engine, whose every call is paid for. The answer
// is the engine's own to the key. Anything not stored (a save due, a setting changed, another version) answers `ask: 'engine'`, and
// the engine is asked as before. The first ask after a save goes straight to the engine: nothing is stored yet.
// The browser never says one thing while the server says another (CLAUDE.md §6): a slim answer changes no number on
// screen, it only confirms the record's version and restarts the look-ahead or judges the prediction.
// ════════════════════════════════════════════════════════════════════════

/** The ask's body: the slot, for a hunter the version held whole, and `confirm` for the viewed poll of a running prediction, `'end'` for one
    that played a hunt's end, or a boss's death just after a save (live-link.js _noteEnd, _noteBoss). Nothing else may ride it (tests/client-intent-surface.mjs IS-2). */
export function askBody(slot, huntOpen, wholeAt, confirm) {
  const b = huntOpen && Number.isSafeInteger(wholeAt) && wholeAt >= 0 ? { slot, have: wholeAt } : { slot };
  return huntOpen && (confirm === true || confirm === 'end') ? { ...b, confirm } : b;
}

/** One ask of a hunter's, its answer in the link's shape: the database's stored check when the last answer was a check too, else (or when it
    has none) the engine's.
    @param {object} cs  the CharacterSession @param {() => Promise<any>} engine  the engine's ask (the session's own, its body from askBody) */
export async function askHunt(cs, confirm, engine) {
  const body = askBody(cs.slot, cs._huntOpen(), cs._wholeAt, confirm), server = cs._server;
  if (body.confirm === true && cs._checked && Number.isSafeInteger(body.have)) {
    const ans = await server.rpc('hr_hunt_check', { p_slot: body.slot, p_have: body.have });
    if (cs._closed || ans.closed || ans.status === 0) return ans;
    if (ans.ok && ans.body && ans.body.error === 'rate_limited') return { ...ans, ok: false, status: 429 };   // the engine's own budget: it would refuse too
    if (ans.ok && confirmedAnswer(ans.body, body.have)) return ans;
  }
  const ans = await engine();
  cs._checked = !!(ans.ok && ans.body && ans.body.reason === 'confirmed');
  return ans;
}

/** Is this answer the floor's, without the character, at exactly the version held whole? */
export function slimFloor(body, wholeAt) {
  return !!body && body.hunt_slim === true && body.accrued !== true && !!body.hunt_live && !body.state && body.version === wholeAt;
}

/** Is this an unsaved confirm's answer (hunt-settle.js confirmed): its check, with the saved character whole or at the version held? */
export function confirmedAnswer(body, wholeAt) {
  return !!body && body.reason === 'confirmed' && body.accrued !== true && !!body.hunt_check
    && (!!body.state || (body.hunt_slim === true && body.version === wholeAt));
}

/** Play a slim answer (the floor's, or a confirm's) as a full one is played: its start point or check with the record's own hunt,
    the clock, the re-read armed. A confirm that carries the character whole is applied as any answer.
    @param {object} cs  the CharacterSession */
export function takeSlim(cs, body) {
  if (body.state) return cs._take(body, 'hello');
  cs.receivedAt = cs._now();
  cs._play(Object.assign({}, body, { hunt: cs.read('hunt') }), true);
  cs._emit('hello');
  cs._armHuntPoll();
  return true;
}
