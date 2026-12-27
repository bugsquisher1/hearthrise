// src/data/world/maps/grids.js — THE ENGINE'S MAP INDEX: the walkable terrain of every map a hunt is fought on, and
// nothing a renderer draws (architecture audit 2026-11-18, item 4).
//
// The engine reads a map through src/core/hunt-ground.js (the hr-accrue edge's settle and the browser's live view) and
// takes its `rows` through its `legend`, and what its props block (`blocks`), nothing else. The renderer's index (./index.js) holds every map whole, and
// through it the edge payload shipped Havora's buildings, stations, trees, wear, palisade, scree and piers
// (../town/*.js, ../stations.js) and the 64 px sandbox: about 68 KB the server never reads. This index holds only
// { id, rows, legend, blocks }, for exactly the maps a ground names (src/data/hunt-grounds.js groundOfHunt): the hunt maps below,
// every ground pack's map (open or staged) and, for training, the town and the home.
//
// A MAP IS TWO FILES (lane/props-off-edge 2026-12-05): its GRID, { id, legend, rows, blocks } alone (./<id>.grid.js; a pack's
// grounds/<id>/grid.js), which this index imports, and its map row (./<id>.js; grounds/<id>/map.js), which takes those
// from the grid and adds what is drawn: props, faces, buildings, path, exits, the mask hash. Only the renderer reads a map
// row, so a prop's art ships no byte to the edge; the tiles it blocks do, as the grid's `blocks` (lane/solid-props
// 2026-12-09: tools/grid-blocks.mjs writes them from the map row, lintMap's L-BLOCKS holds them to its mask). The town and
// the home carry none: their one fight is the training dummy, who stands on his own prop. A NEW HUNT MAP is its two files, a row in ./index.js and a
// row here. tests/edge-bundle.mjs fails until the two indexes agree on every ground's map (EB-5..EB-7), and if the edge
// reaches ./index.js or any map row again (EB-8).
//
// PURE ESM, Node + Deno + browser.
import millCellar from './mill_cellar.grid.js';
import arena from './arena.grid.js';
import arenaGreat from './arena_great.grid.js';
import arenaFlags from './arena_flags.grid.js';
import homeCottage from './home_cottage.grid.js';
import millraceSewer from './millrace_sewer.grid.js';
import meadowbrookThicket from './meadowbrook_thicket.grid.js';
import coppercapWarrens from './coppercap_warrens.grid.js';
import mosslightGlade from './mosslight_glade.grid.js';
import wickstead from './wickstead.grid.js';
import burningTower from './burning_tower.grid.js';
import { TOWN_MAP, GROUND_ROWS, GROUND_LEGEND } from '../town/ground.js';
import { GROUND_PACKS } from '../../grounds/index.js';

const GRIDS = new Map();
for (const g of [millCellar, arena, arenaGreat, arenaFlags, homeCottage, millraceSewer, meadowbrookThicket, coppercapWarrens, mosslightGlade, wickstead, burningTower,
  ...GROUND_PACKS.map((p) => p.map)]) GRIDS.set(g.id, g);
/* Havora is built from ../town/*.js; its terrain is the ground's rows and legend alone. */
GRIDS.set(TOWN_MAP, Object.freeze({ id: TOWN_MAP, rows: GROUND_ROWS, legend: GROUND_LEGEND }));

/** The grid { id, rows, legend, blocks } of map `id` when a hunt can be fought on it, or null: the engine's grid reader. */
export function gridMapOf(id) {
  return GRIDS.get(id) || null;
}
