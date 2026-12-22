// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/rare-slot.js — THE BAG'S FIRST SQUARE: UNOPENED RARES (?ui=iron; owner 2026-12-22).
//
// Every unopened Rare stacks in ONE square at the front of the bag, with its count: src/shell/rare-square.js draws it, and its press
// (actions.js) opens the Hunt Report on the seal. A Rare takes no bag slot, so the square counts toward no cap and no tab's count.
// ════════════════════════════════════════════════════════════════════════
import { rareSquareHtml, patchRareSquare } from '../../rare-square.js';

/** The square's markup, first in the grid (hidden until a Rare waits). */
export const rareSlotHtml = rareSquareHtml;

/** Paint the square in `root`; answers how many Rares wait (0: the grid starts with the first stack). */
export const patchRareSlot = (root, ctx) => patchRareSquare(root.querySelector('.rr-square'), ctx);
