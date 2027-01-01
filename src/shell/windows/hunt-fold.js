// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-fold.js — THE HUNTS LIST'S FOLD, split from hunts.js: on today's look the grounds far above the hero wait behind one
// line at the list's foot. The new interface (./hunts-iron.js) folds nothing. Display only: a press opens the fold, and any hero may enter any ground.
// ════════════════════════════════════════════════════════════════════════
import { revealInWindow } from '../widgets/bits.js';
import { fitFirst } from '../window-fit.js';
import { t } from '../../render/player-text.js';

/* A ground whose first Level is more than this above the hero waits behind one line of the list (2026-12-18: a Level 1 hero read 18 grounds to
   Level 150, 14 of them "Far above level"). */
export const FOLD_OVER_LEVELS = 10;
/**
 * THE LIST'S ORDER: { near, far }, each in band order. `near` the grounds from the easiest up, the outgrown among them (a player, 2026-12-24: a party
 * that keeps dying has to see the easier ones), the `advised` and every far ground in `keep` (the plan, where it hunts or has hunted); `far` the ones
 * behind the line at the list's foot. With no Level known nothing folds. Pure.
 */
export function foldRows(list, level, keep = new Set(), advised = new Set()) {
  const folds = (r) => Number.isInteger(level) && r.band[0] - level > FOLD_OVER_LEVELS && !advised.has(r.hunt) && !keep.has(r.hunt);
  return { near: list.filter((r) => !folds(r)), far: list.filter(folds) };
}
/** The line over the folded grounds: how many, from which Level; pressed again it hides them. Pure. */
export const foldWords = (far, open) => t(open ? 'hunts.far_hide' : 'hunts.far_more', { count: far.length, level: Math.min(...far.map((r) => r.band[0])) });
export const FOLD = Object.freeze({ hunt: '~far' });
/** The picked line in view as the window opens on it; `beside`: with the grounds on both sides of it, the easier and the harder. A line pressed in the list never moves (hunts.js marks it shown). */
export function showLine(root, hunt, beside) {
  const view = root.ownerDocument && root.ownerDocument.defaultView, list = root.querySelector('.hw-hunt-list');
  if (view && list && !list.scrollTop) fitFirst(list);
  reveal(root, hunt, beside);
  /* the window is still finding its size as it opens (its map, its fonts, its place): a list scrolled for the old one stood far past the pick (UI audit
     2026-12-27). It is put right as the window settles, until the player touches it */
  if (!view || !list || HELD.has(list)) return;
  const mine = {}, off = () => { if (HELD.get(list) === mine) HELD.delete(list); for (const k of TOUCH) root.removeEventListener(k, off, true); };
  keepLine(view, root, list, hunt, beside);
  HELD.set(list, mine);   // a later line (a region's tab, pressed at once) takes over from this one
  for (const k of TOUCH) root.addEventListener(k, off, true);
  for (const ms of SETTLES) view.setTimeout(() => { if (HELD.get(list) === mine && list.isConnected) reveal(root, hunt, beside); if (ms === SETTLES[SETTLES.length - 1]) off(); }, ms);
}
/* The world boss's panel comes with a file of its own, over the list: on a slow line it took the list's room after it had settled and the ground the window
   opened on stood outside it (2026-12-31). A list that changes size while the player has touched nothing shows its line again. */
function keepLine(view, root, list, hunt, beside) {
  if (KEPT.has(list)) KEPT.get(list)();
  if (typeof view.ResizeObserver !== 'function') return;
  const seen = new view.ResizeObserver(() => { if (list.isConnected) reveal(root, hunt, beside); else stop(); });
  const stop = () => { seen.disconnect(); KEPT.delete(list); view.clearTimeout(end); for (const k of TOUCH) root.removeEventListener(k, stop, true); }, end = view.setTimeout(stop, KEEP_MS);
  KEPT.set(list, stop);
  for (const k of TOUCH) root.addEventListener(k, stop, true);
  seen.observe(list);
}
const KEPT = new WeakMap(), KEEP_MS = 20000;
const HELD = new WeakMap(), TOUCH = Object.freeze(['wheel', 'pointerdown', 'keydown', 'touchstart']), SETTLES = Object.freeze([50, 200, 500, 1000]);
function reveal(root, hunt, beside) {
  const lines = [...root.querySelectorAll('.hw-hunt[data-hunt]:not([hidden])')].filter((e) => e.closest('.hw-hunt-list')), i = lines.findIndex((e) => e.getAttribute('data-hunt') === hunt);
  if (i < 0) return;
  for (const li of beside ? [lines[i + 1], lines[i - 1], lines[i]] : [lines[i]]) if (li) revealInWindow(li, 0);
}
