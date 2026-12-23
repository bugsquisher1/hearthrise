// ════════════════════════════════════════════════════════════════════════
// src/shell/drag-types.js — WHAT A DRAG CARRIES: the types the bag and Storage put on a drag and the action bar reads. Apart from the bag's
// code (windows/inventory/actions.js), so the bar on the first screen doesn't bring the whole Inventory with it.
// ════════════════════════════════════════════════════════════════════════

/** A stack of the bag, by its item id (the action bar and the doll read it). */
export const DRAG_TYPE = 'application/x-hearthrise-item';
/** ...and one of the account's free Rares, by its piece id (?ui=iron: onto a Storage chest). */
export const DRAG_PIECE = 'application/x-hearthrise-piece';

const HELD = new WeakSet();
/** A picture or a link let go over the page, dragged in from another window, never opens in the game's place (Firefox and Safari did that, 2026-12-23).
    A field still takes text, and a part that takes the drag has said so before this hears of it. */
export function holdDrops(doc) {
  if (HELD.has(doc)) return;
  HELD.add(doc);
  for (const type of ['dragover', 'drop']) doc.addEventListener(type, (e) => {
    if (e.defaultPrevented || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
  });
}
