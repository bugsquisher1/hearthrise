// ════════════════════════════════════════════════════════════════════════
// src/shell/settled-observer.js — A RESIZE OBSERVER THAT IGNORES THE SIZES ITS OWN PASS SET.
//
// shell.js places the HUD widgets inside a ResizeObserver callback, and placing them resizes some of them (a squeeze, a room cap,
// a stacked list). Each such resize re-fired the observer, so a pass whose result flips one input of the next looped until the
// browser gave up ("ResizeObserver loop completed with undelivered notifications"; the analyzer waiting under a docked window with
// its sections open). After a pass the caller calls settle(), which records every watched box's size; a later notification runs
// the pass only when some box differs from that record, so a pass never re-runs on its own writes. DOM reads only, no timers.
// ════════════════════════════════════════════════════════════════════════

/** @param {any} host the window (its ResizeObserver) @param {() => void} pass the layout pass to run when a watched size changed */
export function createSettledObserver(host, pass) {
  const els = new Set();
  /** @type {WeakMap<Element, string>} */
  const seen = new WeakMap();
  const sizeOf = (/** @type {any} */ e) => e.offsetWidth + 'x' + e.offsetHeight;
  const ro = new host.ResizeObserver((/** @type {any[]} */ entries) => {
    if (entries.some((en) => seen.get(en.target) !== sizeOf(en.target))) pass();
  });
  return {
    observe(/** @type {Element} */ el, /** @type {any} */ opts) { els.add(el); ro.observe(el, opts); },
    /** Records every watched box at its size now: the sizes the pass just set. */
    settle() { for (const e of els) { if (e.isConnected) seen.set(e, sizeOf(e)); else { els.delete(e); ro.unobserve(e); } } },
    disconnect() { els.clear(); ro.disconnect(); },
  };
}
