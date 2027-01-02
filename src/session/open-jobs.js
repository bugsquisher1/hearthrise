// ============================================================
// src/session/open-jobs.js — THE JOBS AND ITEMS A PLAYER MAY READ ABOUT.
//
// The Masterwork jobs are closed on the server (src/data/trades.js FINISH_KINDS, ships 'later') while Tyler decides on them (2026-12-27: "Let's hold off on switching it
// on"), so no quote ever offers one. Their rows and items stay in the catalogue the engine packs; every list the page draws from that
// catalogue reads it through here, so nothing names a job no one can start or an item no one can get. tests/perk-rows.mjs PR-7 and
// tests/work-iron.mjs WK-26 hold it.
// ============================================================

import { ITEMS } from '../data/items.js';
import { KINDS, finishKind } from '../data/trades.js';
import { jobRecipes } from '../core/trades.js';

/** Is this job kind one no one can start yet? */
export const isShutKind = (kind) => !!(KINDS[kind] && KINDS[kind].ships === 'later');

/** Is this item one no one can get yet: a Masterwork whose job is closed? */
export const isShutItem = (id) => !!(ITEMS[id] && ITEMS[id].masterwork === true && isShutKind(finishKind(ITEMS[id].cutOf)));

/** Are trade tools and their fittings in the game? Off for now (Tyler, 2027-01-01), the server's hr_flags `work_tools` (4113-tools-off.sql): no job needs one, makes
    one or wears one. tests/work-benches.mjs WB-TOOLS-OFF holds the two together. What a player owns stays, and no bulk sale takes it. */
export const TOOLS_OPEN = /** @type {boolean} */ (false);
/** Is this job kind a tool's, a Haft's or a fitting's? */
export const isToolKind = (kind) => !!(KINDS[kind] && KINDS[kind].ships === 'tools');

let open = null;
/** Every job a player can start, as jobRecipes() gives them. */
export const openJobs = () => open || (open = jobRecipes().filter((j) => !isShutKind(j.kind)));

let things = null;
/** Is this item a tool, a fitting or one of their materials, and are they out of the game? It says no use it does not have (src/shell/item-lore.js). */
export const isIdleTool = (id) => !TOOLS_OPEN && (things || (things = new Set(openJobs().filter((j) => isToolKind(j.kind)).flatMap((j) => [j.face, ...Object.keys(j.inputs)])))).has(id);
