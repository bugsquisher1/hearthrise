// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-place.js — WHERE THE PLAYER KEEPS A WINDOW (?ui=iron; a row with `keepsPlace`: the Inventory).
//
// Owner 2026-12-21 20:33Z: the Inventory drags freely, docks to the left or the right, and remembers its place. So under the switch:
//   drag    any part of the window that is not a control moves it (window-drag.js asks grabs)
//   right   let go within SNAP_PX of the right edge: the window manager's own dock, as before the switch. The place it starts in. Let go there well
//           below the dock's top, it stays that low against the edge
//   left    let go within SNAP_PX of the left edge: kept as x 0, drawn at the left edge in town and beside the party's cards in a hunt, as low as
//           it was let go by the same rule
//   free    anywhere else stays where it was let go
// One place for every hero, over a reload (residue winPlace, window-sizes.js placeStore): a display preference that gates and spends nothing.
// The HUD's own reset puts it back on the right (window-manager.js goHome).
// ════════════════════════════════════════════════════════════════════════

import { DOCK_EDGE } from './window-box.js';

/** How near a screen edge a window is let go to dock there (the approved prototype's distance). */
export const SNAP_PX = 70;
/* the parts of a window a press belongs to; everything else is its body, which the hand may drag */
const CONTROLS = 'button, a, input, select, textarea, label, summary, canvas[data-hs-act], [draggable="true"], [role="option"], [role="alertdialog"], .iv-over, .hw-loot-row';

/** May this press drag its window by the body? A control keeps its press, and so does a scrollbar. */
export function grabs(e) {
  const t = e.target;
  if (!t || typeof t.closest !== 'function' || t.closest(CONTROLS)) return false;
  return !(t.clientWidth && t.scrollHeight > t.clientHeight && Number.isFinite(e.offsetX) && e.offsetX >= t.clientWidth);
}

/** Where a window let go at `left` (px from the World's left edge), `width` wide, comes to rest: 'left', 'right' or null (free). Pure. */
export function snapOf(left, width, worldWidth) {
  const l = left, r = worldWidth - (left + width);
  if (l >= SNAP_PX && r >= SNAP_PX) return null;
  return l < r ? 'left' : 'right';
}

/** Was a window let go at `y` well below the `top` the dock gives it? Higher up it would lie on the hunt's bar and Leave Hunt. Pure. */
export const offDock = (y, top) => y - top >= SNAP_PX;

/** The window let go (`frame`, its element): docked where it was let go near an edge. */
export function settle(wm, id, frame, stage) {
  const to = snapOf(frame.offsetLeft, frame.offsetWidth, stage.clientWidth);
  if (to === 'right') {
    /* near the right edge but well below the dock's own top, it stays as low as the hand put it, at that edge (review 2026-12-23 H52: every drop on
       the right jumped back to the dock) */
    const y = frame.offsetTop;
    wm.dock(id);
    if (offDock(y, frame.offsetTop)) wm.float(id, { x: stage.clientWidth - frame.offsetWidth - DOCK_EDGE, y });
  }
  if (to === 'left') {
    const y = frame.offsetTop;
    wm.float(id, { x: 0, y: 0 });
    if (offDock(y, frame.offsetTop)) wm.float(id, { x: 0, y });
  }
}

/** The height a window at `top` may take to stay clear of the bar at `barTop`, when its short form (`short` px) can; put lower than that by
 *  the player, it lies over the bar as they left it. Pure. */
export const roomOver = (top, barTop, short) => (barTop - top >= short ? barTop - top : Infinity);

/** Where the left dock stands: the World's edge, or in a hunt beside what the HUD keeps on the left (`panels`: the party's cards) and under
 *  the hunt's bar (`bar`), so Leave Hunt stays in reach. Pure. */
export function leftDock(edge, gap, panels, bar = null) {
  const right = panels.filter((p) => p.width > 0 && p.height > 0 && p.left < 2 * SNAP_PX).map((p) => p.left + p.width + gap);
  return { x: Math.round(Math.max(edge, ...right)), y: Math.round(bar && bar.height > 0 ? Math.max(edge, bar.top + bar.height + gap) : edge) };
}

/** What no window covers of the top widget `e`: under ?ui=iron the hunt's bar alone, never the target's frame hung under it, which has no press. */
export const clearPart = (e) => e.querySelector('.ht-bar.is-iron') || e;

/** What stands in a hunt's top right corner under ?ui=iron: Tasks, Heroes and the gold (iron-top.js). No window's X lies under it. */
export const cornersOf = (doc) => Array.from(doc.querySelectorAll('.hs-widget.is-launchers')).filter((e) => e.querySelector('.it-go') && e.offsetHeight);

/** How far left the hunt's bar slides while it stands in the top row (iron-hud.css: a low screen, a window open), so none of Leave Hunt lies under
 *  the `corner`: 0 when it is clear of it, null when the party's cards leave no room, and the bar keeps its own row. Boxes or null. Pure. */
export function barSlide(bar, corner, party, gap) {
  const by = corner ? Math.min(0, Math.floor(corner.left - gap - bar.left - bar.width)) : 0;
  return by && party && bar.left + by < party.left + party.width + gap ? null : by;
}

/** The same, put on the bar on screen (`--ht-dx`, `is-tight`). Its widget stands still, so the slide is measured from there. */
export function slideBar(doc, hud, gap) {
  const bar = hud.querySelector('.ht-bar.is-iron'), slat = bar && bar.querySelector('.hi-slat');
  if (!slat) return;
  const box = (e) => (e ? e.getBoundingClientRect() : null), at = box(bar.closest('[data-hs-widget]')), fell = slat.querySelector('.is-fell');
  const width = slat.offsetWidth - (fell ? fell.offsetWidth : 0);   // folded, it leaves out its Retreats (iron-hud.css)
  const by = barSlide({ left: at.left + (at.width - width) / 2, width }, box(cornersOf(doc)[0]), box(hud.querySelector('[data-hs-widget="party"]')), gap);
  const v = (by || 0) + 'px';
  if (bar.style.getPropertyValue('--ht-dx') !== v) bar.style.setProperty('--ht-dx', v);
  bar.classList.toggle('is-tight', by === null);
  /* ...and the ground's name plate over it, in every hunt: at 1440x900 beside the Hunt Analyzer, Tasks lay over its right end (playtest 2026-12-24); measured where it
     stands, since a long name starts at the slat's left (iron-hud.css is-long; slid twice, it lay on Party Settings, play session 2026-12-25) */
  const plate = /** @type {HTMLElement|null} */ (bar.querySelector('.ht-ground'));
  if (!plate || !plate.offsetWidth) return;
  const off = (barSlide({ left: at.left + plate.offsetLeft, width: plate.offsetWidth }, box(cornersOf(doc)[0]), box(hud.querySelector('[data-hs-widget="party"]')), gap) || 0) + 'px';
  if (bar.style.getPropertyValue('--ht-px') !== off) bar.style.setProperty('--ht-px', off);
}

/** The target's frame hung under the hunt's bar (iron-target.js), while it shows: the part a window clears when it has the room. */
export const softPart = (e) => e.querySelector('.hi-target:not([hidden])');

/** Where a docked window at `top` (its column `left`..`right`, `h` tall) stands so it also clears the target's frame `soft` (a box, or null):
 *  one gap under it while its foot still ends one gap above `floor` (the action bar's top), else where it was, over the frame (final
 *  play-through 2026-12-22 s16: at 1920 the bag covered the target with room to spare under it; at 1366 it has none). Pure. */
export function underTarget(top, left, right, h, soft, floor, gap) {
  if (!soft || !(soft.width > 0 && soft.height > 0) || soft.left >= right + gap || left >= soft.left + soft.width + gap || soft.top + soft.height + gap <= top) return top;
  const y = Math.round(soft.top + soft.height + gap);
  return y + h + gap <= floor ? y : top;
}

/** how far a window's title plate stands over its frame (iron.css .hs-win-title: five art pixels), and a little air */
export const PLATE_RISE = 12;

/** Does a centred window over `box` (`modals`: boxes with their z; a box with none lies under them all) stand across the column of its title plate, so the plate, which rises above
 *  the frame, would show over that window's edge (final play-through 2026-12-22 r05: "INVENTORY" over the Hunt Report at 1920)? `rise`: how far
 *  the window's own plate stands over its frame, for what it must not cover (review T135: HEROES over "Last hunt"'s Report at 1080). Pure. */
export function plateUnder(box, modals, rise = 0) {
  const mid = box.left + box.width / 2;
  return modals.some((m) => !(m.z <= box.z) && m.left <= mid && mid <= m.left + m.width && m.top - rise < box.top + box.height && box.top < m.top + m.height);
}

/** A creature's or a boss's frame under the hunt's bar waits while a centred window (`modals`: boxes) lies on it: its top half stood out over the window's
 *  title (owner 2026-12-24, Welcome Back). One hidden between fights keeps its answer, so it never flashes as the next creature comes. */
export function framesUnder(frames, modals) {
  for (const e of frames) { const q = e.getBoundingClientRect(); if (!modals.length || q.height) e.classList.toggle('is-plate-under', plateUnder(q, modals, PLATE_RISE)); }
}

/** The hero's name and XP over the medallion wait while a window (`wins`: boxes) lies on them: half of each stood out of the frame's foot
 *  (Fable review 2026-12-23 B3). */
export function nameUnder(medal, wins) {
  if (!medal) return;
  const said = [...medal.querySelectorAll('.hi-name, .hi-xp')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
  medal.classList.toggle('is-name-under', said.some((r) => wins.some((w) => w.left < r.right && r.left < w.left + w.width && w.top < r.bottom && r.top < w.top + w.height)));
}

/** leftDock, read off the HUD on screen. */
export function leftDockOf(shell, hud, edge, gap) {
  const b = shell.getBoundingClientRect();
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left - b.left, top: r.top - b.top, width: r.width, height: r.height }; };
  const bar = hud.querySelector('[data-hs-widget="hunt-topbar"]');
  return leftDock(edge, gap, Array.from(hud.querySelectorAll('[data-hs-widget="party"]'), box), bar && box(clearPart(bar)));
}

/* the least room the live event's line is folded into beside the action bar, and what it leaves between them */
const LINE_MIN = 120, LINE_GAP = 4;

/** THE LIVE EVENT'S LINE NEVER MOVES THE ACTION BAR (the third party audit, 133: at 1366x768 "Next: Harvest Week in 3 days" stood in the row of the bar's
 *  second row, and the bar slid 150 px left, over Loot, Combat and Chat): where `line` stands in the bar's row it takes the room beside it, its words
 *  on two lines, its right end and its foot where they were. True when the bar owes it no room; false for any other widget, and where that room is
 *  too small. */
export function besideBar(line, bar) {
  if (line.getAttribute('data-hs-widget') !== 'events') return false;
  /* in town the Stamina and Work Time rows stand over the bar, outside its own box (play review 2026-12-28: they hid the line's first words in Portuguese) */
  const q = line.getBoundingClientRect(), stam = bar.querySelector('.hi-stam'), rows = [bar, stam && stam.parentElement].filter(Boolean).map((e) => e.getBoundingClientRect()).filter((r) => q.width > 0 && q.top < r.bottom && r.top < q.bottom);
  const level = rows.length > 0, room = Math.floor(q.right - Math.max(...rows.map((r) => r.right)) - LINE_GAP), fits = !level || room >= LINE_MIN, w = level && fits ? room + 'px' : '';
  if (line.style.maxWidth !== w) {
    line.style.maxWidth = w;
    line.classList.toggle('is-narrow', !!w);
    const now = line.getBoundingClientRect();
    line.style.left = Math.round(line.offsetLeft + q.right - now.right) + 'px';
    line.style.top = Math.round(line.offsetTop + q.bottom - now.bottom) + 'px';
  }
  return fits;
}
