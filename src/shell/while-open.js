// ════════════════════════════════════════════════════════════════════════
// src/shell/while-open.js — A PAGE-WIDE LISTENER THAT GOES WITH THE WINDOW IT SERVES.
//
// Some windows hear keys on the whole page (Escape shuts an open list before it shuts the window). A window is taken away without being told,
// so each such listener dropped itself on the next event it heard: with the mouse alone that never came, and every opening of the Wiki kept a
// whole closed Book in memory (2026-12-24: 770 elements and 84 listeners each time). Here the closed ones are let go as the next window is
// built too, so at most one waits.
// ════════════════════════════════════════════════════════════════════════

/** @type {Set<{ root: Element, off: () => void }>} */
const held = new Set();

/** `fn(e)` on `target` for `type`, heard first (capture), for as long as `root` is in the page. */
export function whileOpen(root, target, type, fn) {
  for (const h of held) if (!h.root.isConnected) h.off();
  const on = (e) => { if (root.isConnected) fn(e); else mine.off(); };
  const mine = { root, off() { target.removeEventListener(type, on, true); held.delete(mine); } };
  target.addEventListener(type, on, true);
  held.add(mine);
}
