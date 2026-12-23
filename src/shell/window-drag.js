// ════════════════════════════════════════════════════════════════════════
// src/shell/window-drag.js — A PRESS ON A WINDOW: RAISE IT, RESIZE IT BY ITS GRIP, DRAG IT BY ITS HEAD (moved out of shell.js, v0.3.36).
//
//   pressWindow(e, { wm, shell, host, phoneMq, sizes, keepPlace })   the shell's pointerdown on its window layer
//
// A press on a window raises it (z only: the dock never moves, window-manager.js slots); a press on
// its head (desktop) drags it off the dock. The X is a button: its press raises nothing and drags
// nothing, so the click lands on the same X and closes.
// ════════════════════════════════════════════════════════════════════════
import { pressGrip } from './window-sizes.js';
import { grabs, settle } from './iron-place.js';

/* How far a press on a window's head must travel before it is a drag (a click never floats a window). */
const DRAG_SLOP_PX = 5;

export function pressWindow(e, { wm, shell, host, phoneMq, sizes, keepPlace }) {
  const win = e.target.closest('.hs-win');
  if (!win) return;
  if (e.target.closest('[data-hs-close],[data-hs-back],[data-hs-help]')) return;
  const id = win.getAttribute('data-hs-win');
  wm.focus(id);
  if (!phoneMq.matches && pressGrip(e, { wm, store: { write(i, s) { sizes.write(i, s); keepPlace(i); } }, host, shell })) return;
  /* ?ui=iron: a window that keeps its place is dragged by its body too, and docks where it is let go near an edge (iron-place.js) */
  const kept = wm.keepsPlace(id), head = e.target.closest('[data-hs-drag]') || (kept && grabs(e));
  if (!head || e.button !== 0 || phoneMq.matches) return;
  const b = shell.getBoundingClientRect(), r = win.getBoundingClientRect();
  /* A modal (Configure action, the Hunt Report under ?ui=iron) is held wholly inside the World, so the manager takes its measured height. */
  const h = win.classList.contains('is-modal') ? r.height : undefined;
  const ox = e.clientX - r.left, oy = e.clientY - r.top;
  /* A press that wanders under DRAG_SLOP_PX is a click, not a drag: it never floats the window. */
  let dragging = false;
  const move = (m) => {
    if (!dragging && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < DRAG_SLOP_PX) return;
    dragging = true;
    wm.float(id, { x: m.clientX - b.left - ox, y: m.clientY - b.top - oy, h });
  };
  const up = () => { if (dragging && kept) settle(wm, id, win, shell); if (dragging) keepPlace(id); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up); };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up);
}
