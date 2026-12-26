// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-sizes.js — THE NEW INTERFACE'S WINDOW SIZES, read by window-manager.js while ?ui=iron is on (src/render/ui-skin.js).
// PURE: numbers and functions, so node proves them (tests/ui-skin.mjs).
// ════════════════════════════════════════════════════════════════════════

/* The window manager's own edge, smallest width and gap between two windows, repeated here so this module imports nothing (window-manager.js imports it). */
const EDGE = 12, MIN_W = 280;
const GAP = 8;
/* THE NEW INTERFACE'S SIZES (?ui=iron, src/render/ui-skin.js; owner 2026-12-21: windows over the world, never a full-screen
   takeover, 1366×768 the smallest screen drawn for). A row's `size` sets its width while the switch is on:
   s  lists, the bag's neighbours, small tools            560, or 456 on a World under IRON_COMPACT_BELOW
   w  Heroes: a list and the picked hero's page side by side  1120, or 1040 (the owner's approved sizes, 2026-12-22)
   c  Storage: a drawn chest beside the bag, the same width at both, as the bag folds its Equipment away   696
   m  Inventory, Character, Work, the Market, Hunt Prep   880, or 800
   r  the Hunt Report: its 660 px sheet beside a column, centred over the World (window-manager.js isModal)     1060
   l  a map or a board (Hunts, Talents): the World less its edges, at most IRON_L_MAX, lying over the dock like `over`
   Two docked windows may take IRON_DOCK_MAX of the World, so the bag stands beside Storage or the Character sheet at 1920. */
export const IRON_SIZES = Object.freeze({ s: Object.freeze([560, 456]), m: Object.freeze([880, 800]), r: Object.freeze([1060, 1060]), w: Object.freeze([1120, 1040]), c: Object.freeze([696, 696]) });
export const IRON_COMPACT_BELOW = 1600;
export const IRON_L_MAX = 1560;
/* From this World on (a 2560 screen) a row with a `bigWidth` takes it: its page is drawn larger there, not only wider (Hunts). */
export const IRON_BIG_FROM = 2300;
export const IRON_DOCK_MAX = 0.8;
/* How far two docked windows' frames may lap before the older one closes: kept for a World narrower than the 1366 drawn for. */
export const IRON_LAP = 112;
/* From this World on (Tyler's 1920 and 2560 screens, 2026-12-26: "take up more room so you don't have to scroll as much") a row with a `roomWidth` takes
   it: Storage's chests stand beside the open one with the whole bag still next to it, and Hunts lists its grounds two to a line. */
export const IRON_ROOM_FROM = 1896;
/** A size class's width on a World `worldWidth` wide. Pure. */
export function ironWidth(size, worldWidth) {
  if (size === 'l') return Math.max(MIN_W, Math.min(IRON_L_MAX, worldWidth - 2 * EDGE));
  const w = IRON_SIZES[size];
  return w ? w[worldWidth < IRON_COMPACT_BELOW ? 1 : 0] : null;
}
/** The width a row takes on a big World (`bigWidth`) or a wide one (`roomWidth`), or null. Pure. */
export function bigWidth(row, worldWidth) {
  const w = row.bigWidth && worldWidth >= IRON_BIG_FROM ? row.bigWidth : row.roomWidth && worldWidth >= IRON_ROOM_FROM ? row.roomWidth : 0;
  return w ? Math.min(w, worldWidth - 2 * EDGE) : null;
}
/* A World shorter than this gives a docked window too little height for two full columns (Training, 1366×768 and 1600×900). */
export const IRON_SHORT_BELOW = 960;
/** The width of a row that has its own (`ironWidth`): its `shortWidth` on a small or short World, folded to its `besideWidth` while that partner is open and the World is a small one. Pure. */
export function ownWidth(row, worldWidth, isOpen, worldHeight = Infinity) {
  const b = row.besideWidth, w = b && worldWidth < IRON_COMPACT_BELOW && isOpen(b.id) ? b.w : row.ironWidth;
  return Math.min(row.shortWidth && (worldWidth < IRON_COMPACT_BELOW || worldHeight < IRON_SHORT_BELOW) ? row.shortWidth : w, worldWidth - 2 * EDGE);
}

/** ?ui=iron: A CENTRED WINDOW STEPS ASIDE for a docked one opened over it (final play-through 2026-12-22: the Inventory opened from the Hunt
    Report lay over the report's Town Tasks and their presses at 1366): while a docked window stands above it and across its centred span, a
    modal the player has not dragged stands at the World's left edge (`aside`), its own left column in view; it centres again once that
    window closes. The Hunt Report stands aside whichever is on top, so the press that raises it never moves it from under the pointer. The entries of
    layout(), marked in place. Pure. */
export function asideOf(placed, worldWidth) {
  placed.forEach((m, i) => {
    if (!m.modal || Number.isFinite(m.x) || m.leaving) return;
    const right = (worldWidth + m.width) / 2;
    if ((m.size === 'r' ? placed : placed.slice(i + 1)).some((d) => d.docked && !d.leaving && worldWidth - d.right - d.width < right - 1)) m.aside = true;
  });
  return placed;
}

/** ?ui=iron: A WINDOW OPENS IN THE MIDDLE OF THE SCREEN (owner 2026-12-22: "hunts screen doesn't start in the center of the screen which is odd").
    The docked windows of layout(), taken together, stand centred in the World: one alone in the middle, a pair side by side about it. The dock's own
    slots stay as they are, so a dragged or remembered place is unchanged. `anchored(id)`: a window that keeps its own side (the Inventory), and any
    beside it, stand where the dock puts them. A window the player placed (`solid(id)`: any but Chat) keeps the middle clear of itself: what opens beside it
    steps to the side with the room (town review 2026-12-23 T31: with the Inventory dragged left, Storage opened over it), and stays there while either is
    dragged. One left in the middle, with room on neither side of it, steps aside itself while the two are open and is back in its place after (T85: at 1366
    Storage hid its last column and its X); its kept place is unchanged, and a drag takes it from where it stands. `was`: where each last stood, for one sliding out, and for which windows. The entries, marked in place. Pure. */
export function centreDocked(placed, worldWidth, anchored, was, /** @type {(id: string) => boolean} */ solid = () => true) {
  const row = placed.filter((d) => d.docked && !d.leaving), floats = placed.filter((f) => !f.docked && !f.modal && !f.leaving && f.y !== undefined && solid(f.id));
  const key = placed.filter((d) => !d.leaving && !d.modal).map((d) => d.id).sort().join() + '|' + worldWidth, same = was.key === key;
  was.key = key;
  if (!same) was.step = null;
  for (const f of floats) if (was.step && f.id === was.step.id && f.x === was.step.from) f.x = was.step.to;
  /* the px a span `l`..`r` moves to clear the placed windows: to the nearer side with room, else to the World's edge on the roomier one */
  const clear = (l, r) => {
    const met = floats.filter((f) => f.x < r + GAP && l < f.x + f.width + GAP);
    if (!met.length) return 0;
    const west = Math.min(...met.map((f) => f.x)) - GAP - r, east = Math.max(...met.map((f) => f.x + f.width)) + GAP - l;
    const go = [west, east].filter((by) => l + by >= EDGE && r + by <= worldWidth - EDGE).sort((a, b) => Math.abs(a) - Math.abs(b));
    return go.length ? go[0] : l + west - EDGE > worldWidth - EDGE - r - east ? EDGE - l : worldWidth - EDGE - r;
  };
  const boards = row.filter((d) => d.size === 'l'), rest = row.filter((d) => d.size !== 'l');
  const middle = (group) => {
    if (!group.length || group.some((d) => anchored(d.id))) return;
    const right = Math.min(...group.map((d) => d.right)), left = Math.max(...group.map((d) => d.right + d.width));
    if (floats.length && same && group.every((d) => was.has(d.id))) { for (const d of group) Object.assign(d, was.get(d.id)); return; }
    const mid = Math.round((worldWidth - (left - right)) / 2), by = mid - right - clear(worldWidth - mid - (left - right), worldWidth - mid);
    for (const d of group) { d.right = Math.max(EDGE, d.right + by); d.centred = true; }
    /* what still lies under the group goes to its nearer side with room, if it is one the player keeps a place for */
    const l = worldWidth - left - by, r = worldWidth - right - by, met = floats.filter((f) => f.x < r + GAP && l < f.x + f.width + GAP), f = met[0];
    if (met.length !== 1 || !anchored(f.id)) return;
    const to = [l - GAP - f.width, r + GAP].filter((x) => x >= EDGE && x + f.width <= worldWidth - EDGE).sort((a, b) => Math.abs(a - f.x) - Math.abs(b - f.x))[0];
    if (to !== undefined) { was.step = { id: f.id, from: f.x, to }; f.x = to; }
  };
  for (const b of boards) middle([b]);
  /* over a centred report they keep the dock: the report steps aside for them (asideOf) */
  if (!placed.some((m) => m.modal && m.size === 'r' && !m.leaving)) middle(rest);
  for (const d of placed) if (d.docked) { if (d.leaving) Object.assign(d, was.get(d.id)); else was.set(d.id, { right: d.right, centred: !!d.centred }); }
  return placed;
}

/** The highest a window's frame may stand: under ?ui=iron its title plate rises above the frame, so one dragged to the top keeps the plate, its
    handle, out from under the top bar (owner 2026-12-22: "it got stuck under the top banner"). Pure. */
export const topEdge = (iron) => (iron ? EDGE : 0);
