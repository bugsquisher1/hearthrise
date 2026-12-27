// src/data/world/maps/index.js — every world map, and which one each scene opens on.
// A new map is a file in this folder plus one row below. A HUNT map is two files: its grid (<id>.grid.js, { id, legend, rows, blocks },
// the engine's, with a row in ./grids.js) and its map row (<id>.js, which takes the three from the grid): the edge ships the grid alone.
import millCellar from './mill_cellar.js';
import arena from './arena.js';
import arenaGreat from './arena_great.js';
import arenaFlags from './arena_flags.js';
import townCommon from './town_common.js';
import homeCottage from './home_cottage.js';
import homeHomestead from './home_homestead.js';
import homeFarmstead from './home_farmstead.js';
import homeManor from './home_manor.js';
import homeKeep from './home_keep.js';
import millraceSewer from './millrace_sewer.js';
import meadowbrookThicket from './meadowbrook_thicket.js';
import coppercapWarrens from './coppercap_warrens.js';
import mosslightGlade from './mosslight_glade.js';
import sandboxHd64 from './sandbox_hd64.js';
import wickstead from './wickstead.js';
import burningTower from './burning_tower.js';
import { GROUND_PACKS } from '../../grounds/index.js';
import { PACK_MAPS } from '../../grounds/maps.js';
import { dressed } from '../dressing/index.js';

/* a ground pack's map follows its status (src/data/grounds): an open pack's is drawn, a staged one's is staged below. The pack
   carries its grid alone (it ships on the edge); the row that draws it comes through the client's own index, grounds/maps.js */
const packMaps = (status) => GROUND_PACKS.filter((p) => p.status === status).map((p) => PACK_MAPS[p.id]);
/* a hunt map is shown with its dressing laid among its props (../dressing: the floors repeat, Tyler 2026-12-06) */
const AUTHORED_MAPS = Object.freeze([millCellar, townCommon, homeCottage, homeHomestead, homeFarmstead, homeManor, homeKeep, millraceSewer, meadowbrookThicket, coppercapWarrens, mosslightGlade, wickstead, burningTower, arena, arenaGreat, arenaFlags, sandboxHd64, ...packMaps('open')]);
export const WORLD_MAPS = Object.freeze(AUTHORED_MAPS.map(dressed));

/* STAGED MAPS: a staged hunt's map (src/data/hunts.js `staged`): its grid is authored and walked by the
   engine, its painted ground art is not done yet. No client draws it (src/world reads WORLD_MAPS only);
   tests/world-core.mjs lints it like any map except for the ground art. It moves to WORLD_MAPS, and its
   hunt loses `staged`, when the art lands (tests/hunt-core/forest-cave.mjs staged-until-art). */
/* Empty since Wickstead opened on its painted ground (lane b-wickstead-art, 2026-10-28). */
export const STAGED_MAPS = Object.freeze([...packMaps('staged')]);

/** The row of map `id`, shipped or staged, or null: the renderer's reader (the engine reads its grid through ./grids.js). */
export function mapRowOf(id) {
  return WORLD_MAPS.find((m) => m.id === id) || STAGED_MAPS.find((m) => m.id === id) || null;
}

/* which map the town, a home and the sandbox open on: ./town.js, the town's own load */
export { SCENE_MAPS } from './town.js';
