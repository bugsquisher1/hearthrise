// ════════════════════════════════════════════════════════════════════════
// src/shell/top-press.js — ONE PRESS AT THE TOP DOES WHAT IT SAYS.
//
// Tyler 2026-12-18, the beta's eve: "Clicking the menus at the top is clunky ... when i'm in the Character screen, i can't
// click into the hunt tab". The ways a press there came to nothing, and the one answer to each:
//   windowCovered  the window an icon names was open UNDER another, so the press closed what the player could not see; the
//                  window manager asks this and raises it instead (window-manager.js toggle)
//   again          the second half of a double-click shut what the first half opened; it is the same press
//   createQuickPress  a window's icon acts as the button goes DOWN, so nothing between down and up (a redraw, a stall, the pointer
//                  sliding off a narrow icon) can lose the press (Tyler 2026-12-19: "I still can't click into my inventory or hunts")
//   createPressHold  the icon row was redrawn between the button going down and up, so the click had no icon to land on; the row
//                  waits for the press to end
//   pressDetails   Hunt analyzer lit while its panel waited hidden beside the docked windows (hud.js clearOfDock); the press puts
//                  those windows away, so the panel it names is on screen
// Display only: gates, spends and stores nothing.
// ════════════════════════════════════════════════════════════════════════

/* Two frames that only touch at their edges cover nothing. */
const OVERLAP_PX = 8;
/* A press that ends with no click (the pointer left the icon) holds the row no longer than this; a touch's click comes a moment after its pointerup. */
export const HOLD_END_MS = 350;

/** Is this click the rest of a double-click? A key's click (detail 0) never is. Pure. */
export const again = (e) => !!e && e.detail > 1;

/**
 * A mouse press on a window's icon (`.hs-launch[data-hs-open]`) runs `act(id)` as the button goes down; the rest of a double-click is the
 * same press. A touch waits for its click (a finger may be scrolling, or holding the icon for its name), and so does a key's.
 * `down(e)` on mousedown; `took(e)` on the click: was that press answered already?
 */
export function createQuickPress(act) {
  let done = false;
  const iconOf = (e) => (e.target && e.target.closest ? e.target.closest('.hs-launch[data-hs-open]') : null);
  return {
    down(e) {
      done = false;
      const b = iconOf(e);
      if (!b || e.button !== 0 || b.ownerDocument.documentElement.classList.contains('is-touch')) return;
      done = true;
      if (!again(e)) act(b.getAttribute('data-hs-open'));
    },
    took(e) { const was = done; done = false; return was && e.detail > 0 && !!iconOf(e); },
  };
}

/** Does the open window `id` show its tab `tab` now? */
export const tabShown = (layer, id, tab) => !!layer.querySelector(':scope > [data-hs-win="' + id + '"] [role="tab"][data-tab="' + tab + '"][aria-selected="true"]');

/** Does a live window higher in the stack lie over window `id` in `layer`? */
export function windowCovered(layer, id) {
  const el = layer.querySelector(':scope > [data-hs-win="' + id + '"]');
  if (!el) return false;
  const z = Number(el.style.zIndex), r = el.getBoundingClientRect();
  return Array.from(layer.children).some((w) => {
    if (w === el || w.classList.contains('is-leaving') || !(Number(w.style.zIndex) > z)) return false;
    const q = w.getBoundingClientRect();
    return Math.min(q.right, r.right) - Math.max(q.left, r.left) > OVERLAP_PX && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > OVERLAP_PX;
  });
}

/**
 * A press on the hunt bar's Hunt analyzer (any other press goes straight to `act`). Panel on but waiting under the dock: the press shows it
 * (and never switches it off unseen). Switched on with no room beside the dock: the docked windows close. Answers what `act` does.
 */
export function pressDetails(e, { wm, layer, worldHud }, act) {
  if (!e.target.closest('[data-hs-widget="hunt-topbar"] [data-hs-act="details"]')) return act();
  const waits = () => !!worldHud.querySelector('[data-hs-widget="analyzer"].is-under-dock');
  const done = waits() || act();
  if (waits()) for (const w of layer.querySelectorAll('.hs-win:not(.is-floating):not(.is-modal):not(.is-leaving)')) wm.close(w.getAttribute('data-hs-win'));
  return done;
}

/**
 * Holds a widget's redraw while a press is down on it. `holds(el)`: is one? (the caller then skips the redraw); `released()` is called once
 * the press has ended, after the click's own handlers, when a redraw was skipped.
 */
export function createPressHold(doc, released) {
  const host = doc.defaultView;
  let at = null, skipped = false, timer = 0;
  const end = () => { host.clearTimeout(timer); at = null; if (skipped) { skipped = false; released(); } };
  const down = (e) => { host.clearTimeout(timer); at = e.target; };
  const up = () => { if (at) { host.clearTimeout(timer); timer = host.setTimeout(end, HOLD_END_MS); } };
  const on = [['pointerdown', down, true], ['pointerup', up, true], ['pointercancel', end, true], ['click', end, false]];
  for (const [type, fn, capture] of on) doc.addEventListener(type, fn, capture);
  return {
    holds(el) { if (!at || !el.contains(at)) return false; skipped = true; return true; },
    destroy() { host.clearTimeout(timer); at = null; for (const [type, fn, capture] of on) doc.removeEventListener(type, fn, capture); },
  };
}
