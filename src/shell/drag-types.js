// ════════════════════════════════════════════════════════════════════════
// src/shell/drag-types.js — WHAT A DRAG CARRIES: the types the bag and Storage put on a drag and the action bar reads. Apart from the bag's
// code (windows/inventory/actions.js), so the bar on the first screen doesn't bring the whole Inventory with it.
// ════════════════════════════════════════════════════════════════════════

/** A stack of the bag, by its item id (the action bar and the doll read it). */
export const DRAG_TYPE = 'application/x-hearthrise-item';
/** ...and one of the account's free Rares, by its piece id (?ui=iron: onto a Storage chest). */
export const DRAG_PIECE = 'application/x-hearthrise-piece';
