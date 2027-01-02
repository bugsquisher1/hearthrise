// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/ground-loot.js — WHICH DROPS A FALLEN CREATURE SHOWS: the finds and the gold, and nothing else (Tyler 2027-01-01, "Finds only";
// it takes the place of Show Loot's four picks). A party finds some twenty items a minute, and a floor of hides and hilts hid the one that
// mattered. What a find is: src/session/find-worth.js. The drops are the server's, and every list still counts all of them.
// ════════════════════════════════════════════════════════════════════════
import { LOOT_FALL } from '../data/hunt-vfx.js';
import { toldDrop, worthOf } from '../session/find-worth.js';
import { sealOf } from './loot-fall.js';

export { toldDrop };

/** Does drop `id` show on the ground: the gold, a Seal, or a find. Pure but for the shell's rule. */
export const showsOnGround = (id) => id === LOOT_FALL.coins || !!sealOf(id) || !!worthOf(id);
