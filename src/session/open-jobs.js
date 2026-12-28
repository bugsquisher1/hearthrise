// ============================================================
// src/session/open-jobs.js — THE JOBS AND ITEMS A PLAYER MAY READ ABOUT.
//
// The Masterwork jobs are closed on the server (ships 'later') while Tyler decides on them (2026-12-27: "Let's hold off on switching it
// on"), so no quote ever offers one. Their rows and items stay in the catalogue the engine packs; every list the page draws from that
// catalogue reads it through here, so nothing names a job no one can start or an item no one can get. tests/perk-rows.mjs PR-7 and
// tests/work-iron.mjs WK-26 hold it.
// ============================================================

import { ITEMS } from '../data/items.js';
import { KINDS } from '../data/trades.js';
import { jobRecipes } from '../core/trades.js';

/** Is this item one no one can get yet? */
export const isShutItem = (id) => !!(ITEMS[id] && ITEMS[id].masterwork === true);

/** The budget (KINDS[].budget) whose jobs are closed. */
const CLOSED = 'finish';

/** Is this job kind one no one can start yet? */
export const isShutKind = (kind) => !!(KINDS[kind] && KINDS[kind].budget === CLOSED);

let open = null;
/** Every job a player can start, as jobRecipes() gives them. */
export const openJobs = () => open || (open = jobRecipes().filter((j) => !isShutKind(j.kind)));
