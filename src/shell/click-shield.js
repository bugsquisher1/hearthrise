// ════════════════════════════════════════════════════════════════════════
// src/shell/click-shield.js — A DOUBLE-CLICK NEVER FALLS THROUGH A CLOSING WINDOW.
//
// Live audit 2026-12-07: a double-click on Hunts' Enter closed the window on
// the first click, and the second landed on the town behind it and opened The
// Burning Tower. Rule: a click OUTSIDE every window that comes within a
// double-click's time and slop of a click that landed INSIDE a window is the
// tail of that press, and is swallowed before the world hears it.
// ════════════════════════════════════════════════════════════════════════

export const SHIELD_MS = 500;
export const SHIELD_PX = 12;

/**
 * Does this click outside the windows belong to the press before it? Pure.
 * @param {{at:number, x:number, y:number}|null} last  the last click inside a window
 * @param {{at:number, x:number, y:number}} now
 */
export function swallows(last, now) {
  return !!last && now.at - last.at >= 0 && now.at - last.at < SHIELD_MS
    && Math.hypot(now.x - last.x, now.y - last.y) <= SHIELD_PX;
}

/**
 * Listen on the document's capture phase. `inWindow(target)` says whether a target sits inside a shell window.
 * Returns the unsubscribe.
 */
export function mountClickShield(doc, inWindow, clock = () => Date.now()) {
  let last = null;
  const on = (e) => {
    if (!e.detail) return;   // a key's click (Enter, Space) has no pointer: never a double-click's tail
    const at = { at: clock(), x: e.clientX, y: e.clientY };
    if (inWindow(e.target)) { last = at; return; }
    if (swallows(last, at)) { last = null; e.stopPropagation(); e.preventDefault(); }
  };
  doc.addEventListener('click', on, true);
  return () => doc.removeEventListener('click', on, true);
}
