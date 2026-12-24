// src/session/hunt-clock.js — THE HUNT'S CLOCK between two answers, on the server's time (hunt-sections.js hands it on). Pure.

/**
 * THE HUNT'S SESSION CLOCK (ms) at the server instant `serverNowMs` (CharacterSession.serverNow): the
 * server's `hunt_ms` is the time hunted up to its last settle (`settled_to`), so the clock runs on from
 * THAT instant on the server's clock. Every answer restates the same instant, so the clock never steps
 * back (live v0.2.23, Andy: it ran from the answer's arrival and fell back by the settle lag, up to 10 s,
 * on every answer between settles). An ended hunt, or no server clock yet, reads `hunt_ms` as sent. Pure.
 * @param {ReturnType<typeof import('./hunt-sections.js').analyzerOf>} a
 * @param {number|null} serverNowMs
 */
export function sessionClockMs(a, serverNowMs) {
  if (!a || a.sessionMs === null) return null;
  if (a.ended || a.settledMs === null || !Number.isFinite(serverNowMs)) return a.sessionMs;
  return a.sessionMs + Math.max(0, serverNowMs - a.settledMs);
}
