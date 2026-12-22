// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/rare-slot.js — THE BAG'S FIRST SQUARE: UNOPENED RARES (?ui=iron; owner 2026-12-22).
//
// Every unopened Rare stacks in ONE square at the front of the bag, with its count. The square itself (its seal, count, words and press) is
// src/shell/rare-square.js, the Hunt Report lane's: until that module is here this place holds nothing and takes no room. To seat it,
// return its rareSquareHtml() and patchRareSquare() from these two and send its press from actions.js.
// A Rare takes no bag slot, so the square counts toward no cap and no tab's count.
// ════════════════════════════════════════════════════════════════════════

/** The square's markup, first in the grid ('' while no module supplies it). */
export const rareSlotHtml = () => '';

/** Paint the square in `root`; answers how many Rares wait (0: the grid starts with the first stack). */
export const patchRareSlot = (_root, _ctx) => 0;
