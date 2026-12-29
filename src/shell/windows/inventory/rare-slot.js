// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/rare-slot.js — THE BAG'S FIRST SQUARES: UNOPENED RARES (?ui=iron; owner 2026-12-22).
//
// Every unopened Rare stacks at the front of the bag, a square a rarity with its count: src/shell/rare-square.js draws them, and a press
// (actions.js) opens the Hunt Report on that Seal. A Rare takes no bag slot, so the squares count toward no cap and no tab's count.
// ════════════════════════════════════════════════════════════════════════
import { rareSquaresHtml, patchRareSquares } from '../../rare-square.js';

/** The squares' markup, first in the grid (each hidden until a Rare of its rarity waits). */
export const rareSlotHtml = rareSquaresHtml;

/** Paint the squares in `root`; answers how many stand (0: the grid starts with the first stack). */
export const patchRareSlot = patchRareSquares;
