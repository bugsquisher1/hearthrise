// ════════════════════════════════════════════════════════════════════════
// src/net/retry.js — ASK AGAIN, LATER AND LATER, AND AT ONCE WHEN THE NETWORK COMES BACK (audit 2026-12-17 client #1).
//
//   keepTrying(win, attempt, o)   attempt() → Promise<boolean>: true ends it. Asked now, then after each delay of `o.steps`
//                                 (the last one repeats), and at once on the browser's 'online' event. One ask at a time;
//                                 stop() ends it. Used by the boot while the auth server is out of reach (src/app/boot.js).
// Display and network only: nothing here decides anything about an account.
// ════════════════════════════════════════════════════════════════════════

/** The waits between asks, in ms: the last one repeats. */
export const RETRY_STEPS_MS = Object.freeze([3000, 6000, 12000, 30000, 60000]);

/**
 * @param {Window} win
 * @param {() => Promise<boolean>} attempt
 * @param {{steps?: readonly number[], wait?: boolean}} [o]   wait: the first ask after the first step, not at once
 * @returns {{stop(): void, now(): void}}
 */
export function keepTrying(win, attempt, o) {
  const steps = (o && o.steps) || RETRY_STEPS_MS;
  let n = 0, timer = 0, busy = false, done = false;
  const later = () => { win.clearTimeout(timer); timer = win.setTimeout(go, steps[Math.min(n++, steps.length - 1)]); };
  async function go() {
    if (done || busy) return;
    busy = true;
    win.clearTimeout(timer);
    let ok = false;
    try { ok = !!(await attempt()); } catch (e) { ok = false; }
    busy = false;
    if (done) return;
    if (ok) { stop(); return; }
    later();
  }
  const back = () => { n = 0; go(); };
  function stop() { done = true; win.clearTimeout(timer); win.removeEventListener('online', back); }
  win.addEventListener('online', back);
  if (o && o.wait) later(); else go();
  return { stop, now: back };
}
