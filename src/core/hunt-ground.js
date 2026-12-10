// ============================================================================
// src/core/hunt-ground.js — WHERE A HUNT IS FOUGHT (the edge settle and the browser's live view).
//
// A hunt runs only on a ground (src/data/hunt-grounds.js, HUNT_SCREEN_SPEC
// §1.2): the pockets, packs, route and respawn of the world the engine steps.
// `huntGroundOf(huntId)` answers that row and its walkable grid, or null when
// the hunt has no ground — and then the hunt cannot be entered at all
// (hr_hunt_enter refuses `no_ground` from the generated hr_hunt_grounds) and a
// settle of it prices nothing. There is no single-foe fallback (spec §1.1).
//
// THE GRID is the ground's world map as the engine walks it (src/data/world/maps/grids.js: rows, legend and blocks, none
// of the scenery the renderer's index carries, so the edge payload ships none of it). The rows are read through the
// material table (src/data/world/terrain.js MATERIALS): a `solid` material blocks walking and sight. The BLOCKS are
// what the placed props block (a shed, a fence, a cart), as runs [x, y, length] along a row: they block walking, not
// sight (an arrow flies over a barrel). They are the client's compiled collision mask written down as data
// (src/world/core/map-compile.js blockRuns, by `node tools/grid-blocks.mjs --write`; L-BLOCKS holds them to it), so
// the server never walks a hero or a monster through a prop the client draws (Tyler 2026-12-09, Wickstead's shed).
//
// Moved from supabase/functions/hr-accrue/hunt-ground.js (option B, 2026-10-19): the browser runs
// the same instance for the viewed character, on the same grid.
//
// PURE ESM, Node + Deno + browser.
// ============================================================================

import { groundOfHunt } from '../data/hunt-grounds.js';
import { gridMapOf } from '../data/world/maps/grids.js';
import { MATERIALS } from '../data/world/terrain.js';
import { makeGrid } from './hunt/grid.js';

/** The walkable grid of world map `mapId` (its materials and its props' blocks) when a ground names it (maps/grids.js), or null. */
export function gridOfMap(mapId) {
  const map = gridMapOf(mapId);
  if (!map || !Array.isArray(map.rows) || !map.rows.length) return null;
  const w = map.rows[0].length;
  const solid = (x, y) => {
    const mat = MATERIALS[map.legend[map.rows[y][x]]];
    return !mat || mat.solid === true;
  };
  const prop = new Uint8Array(w * map.rows.length);
  for (const [x, y, n] of map.blocks || []) prop.fill(1, y * w + x, y * w + x + n);
  return makeGrid(w, map.rows.length, (x, y) => !solid(x, y) && prop[y * w + x] === 0, (x, y) => solid(x, y));
}

/** The ground a hunt is fought on, with its grid: { ground, grid }, or null. */
export function huntGroundOf(huntId) {
  const ground = groundOfHunt(huntId);
  if (!ground) return null;
  const grid = gridOfMap(ground.map);
  return grid ? { ground, grid } : null;
}
