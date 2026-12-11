// ════════════════════════════════════════════════════════════════════════
// src/shell/widget-stack.js — A WIDGET THAT STACKS SITS UNDER THE WIDGETS IT NAMES.
//
// Moved out of shell.js whole (no behaviour change). shell.js's placeWidgets runs it, before and after the
// step-downs. DOM reads and style writes only; it writes a top only when it changed.
//
// DETAILS ON A SHORT PHONE STANDS AS A SHEET (fast-forward QA 2026-12-11, the whole game at 750x342: under the hunt bar the
// analyzer had 123 px, its tabs, its hero line and the Totals head, and a party's list showed no number at all). In a running
// hunt on a phone whose room under the hunt bar is under SHEET_UNDER_PX, the open analyzer does not stack: it stands at the
// World's right edge from the bar's top to the action bar (its room, hud-room.js), and the hunt bar stands left of it on one
// line, its Details, Summary and Leave whole (besideSheet, run after the dock pass; its name waits and its clock rides in the
// sheet, hunt.css). The Party panel waits while it shows, as the coach card does. A docked window, a fold or a drag ends it.
// ════════════════════════════════════════════════════════════════════════
import { stackBelow } from './hud.js';
import { DOCK_EDGE } from './window-manager.js';

/* The room under the hunt bar (its foot, the stack gap, to PHONE_BAR_GAP over the action bar) under which the open analyzer
   stands as a sheet: its tabs (44), its hero line (17), the Totals head (30) and four of its rows (4 x 18) with its frame (16)
   need 179; under the bar 750x342 left 123 and 667x375 156, so both showed a row or none. 844x390 leaves 171 and keeps the stack. */
export const SHEET_UNDER_PX = 160;
const PHONE_BAR_GAP = 2;

/* A widget that stacks (a row's `below`: the tally) sits under the widgets it names on its edge, wherever
   they are now (hud.js stackBelow); a hidden one is in nobody's way, and so is one waiting under the dock (v0.2.130 gate D1:
   the Tally stacked under an analyzer the bag hid, slid left of the bag and was squeezed to 51 px, its row cut, the observer
   looping as each pass moved it). Run again after a step-down. */
export function createWidgetStack({ hud, worldHud, screenHud, isPhone = () => false, hunting = () => false, docked = () => false }) {
  /* the top each widget was stacked FROM and TO by the last run: a run that finds it where it put it starts again from the top it
     had before, so a second run in one pass (after the dock hid the analyzer) lets it rise and the pass is idempotent (lane/layout-loop:
     it stayed under the hidden analyzer, the next pass moved it back up, and the observer looped) */
  const own = new WeakMap();
  const widget = (id) => worldHud.querySelector('[data-hs-widget="' + id + '"]');
  /* The analyzer stands as a sheet: read before each stacking, from what the sheet never moves (the bar's foot, the action bar's top). */
  function sheetNow() {
    const an = widget('analyzer'), bar = widget('hunt-topbar'), foot = widget('action-bar');
    const scene = worldHud.closest('[data-scene]');
    const on = !!(isPhone() && hunting() && scene && scene.getAttribute('data-scene') === 'hunt' && an && bar && foot && an.offsetWidth && bar.offsetWidth
      && foot.offsetWidth && !an.classList.contains('is-folded') && !hud.isMoved('analyzer') && !hud.isMoved('hunt-topbar') && !docked()
      && foot.getBoundingClientRect().top - PHONE_BAR_GAP - (bar.getBoundingClientRect().bottom + DOCK_EDGE) < SHEET_UNDER_PX);
    if (an && an.classList.contains('is-sheet') !== on) an.classList.toggle('is-sheet', on);
    return on ? an : null;
  }
  function stackWidgets() {
    const sheet = sheetNow();
    for (const row of hud.rows()) {
      if (!row.below || hud.isMoved(row.id)) continue;
      const box = row.layer === 'screen' ? screenHud : worldHud;
      const el = box.querySelector('[data-hs-widget="' + row.id + '"]');
      if (!el || !el.offsetWidth || el === sheet) continue;
      const b = box.getBoundingClientRect();
      const rel = (e) => { const q = e.getBoundingClientRect(); return { left: q.left - b.left, top: q.top - b.top, width: q.width, height: q.height }; };
      const above = row.below.map((id) => box.querySelector('[data-hs-widget="' + id + '"]')).filter((a) => a && !a.classList.contains('is-under-dock')).map(rel);
      const now = rel(el), mine = own.get(el);
      const at = mine && Math.round(now.top) === mine.to ? Object.assign(now, { top: mine.from }) : now;
      const top = stackBelow(at, above, DOCK_EDGE);
      if (top !== Math.round(el.getBoundingClientRect().top - b.top)) el.style.top = top + 'px';
      own.set(el, { from: at.top, to: top });
    }
  }
  /* The hunt bar beside the sheet: as wide as the World leaves left of it (the dock pass has just undone any squeeze), its right
     end DOCK_EDGE short of the sheet. Off the sheet, nothing is written: the next pass's unsqueeze has taken the width away. */
  stackWidgets.besideSheet = function besideSheet() {
    const an = widget('analyzer'), bar = widget('hunt-topbar');
    const on = !!(an && bar && an.classList.contains('is-sheet'));
    if (bar && bar.classList.contains('is-beside-sheet') !== on) bar.classList.toggle('is-beside-sheet', on);
    if (!on) return;
    const b = worldHud.getBoundingClientRect(), end = Math.floor(an.getBoundingClientRect().left - b.left - DOCK_EDGE);
    const inset = hud.layoutOf('hunt-topbar').dx;
    if (bar.style.maxWidth !== (end - inset) + 'px') { bar.style.maxWidth = (end - inset) + 'px'; bar.style.minWidth = '0'; }
    const left = Math.max(inset, end - bar.offsetWidth);
    if (bar.style.left !== left + 'px') bar.style.left = left + 'px';
  };
  return stackWidgets;
}
