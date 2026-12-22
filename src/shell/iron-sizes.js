// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-sizes.js — THE NEW INTERFACE'S WINDOW SIZES, read by window-manager.js while ?ui=iron is on (src/render/ui-skin.js).
// PURE: numbers and functions, so node proves them (tests/ui-skin.mjs).
// ════════════════════════════════════════════════════════════════════════

/* The window manager's own edge and smallest width, repeated here so this module imports nothing (window-manager.js imports it). */
const EDGE = 12, MIN_W = 280;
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
/** A size class's width on a World `worldWidth` wide. Pure. */
export function ironWidth(size, worldWidth) {
  if (size === 'l') return Math.max(MIN_W, Math.min(IRON_L_MAX, worldWidth - 2 * EDGE));
  const w = IRON_SIZES[size];
  return w ? w[worldWidth < IRON_COMPACT_BELOW ? 1 : 0] : null;
}
/** The width a row takes on a big World (`bigWidth`), or null. Pure. */
export const bigWidth = (row, worldWidth) => (row.bigWidth && worldWidth >= IRON_BIG_FROM ? Math.min(row.bigWidth, worldWidth - 2 * EDGE) : null);
/** The width of a row that has its own (`ironWidth`): folded to its `besideWidth` while that partner is open and the World is a small one. Pure. */
export function ownWidth(row, worldWidth, isOpen) {
  const b = row.besideWidth, w = b && worldWidth < IRON_COMPACT_BELOW && isOpen(b.id) ? b.w : row.ironWidth;
  return Math.min(w, worldWidth - 2 * EDGE);
}

/** ?ui=iron: A CENTRED WINDOW STEPS ASIDE for a docked one opened over it (final play-through 2026-12-22: the Inventory opened from the Hunt
    Report lay over the report's Town Tasks and their presses at 1366): while a docked window stands above it and across its centred span, a
    modal the player has not dragged stands at the World's left edge (`aside`), its own left column in view; it centres again once that
    window closes. The entries of layout(), marked in place. Pure. */
export function asideOf(placed, worldWidth) {
  placed.forEach((m, i) => {
    if (!m.modal || Number.isFinite(m.x) || m.leaving) return;
    const right = (worldWidth + m.width) / 2;
    if (placed.slice(i + 1).some((d) => d.docked && !d.leaving && worldWidth - d.right - d.width < right - 1)) m.aside = true;
  });
  return placed;
}
