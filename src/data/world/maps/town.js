// ════════════════════════════════════════════════════════════════════════
// src/data/world/maps/town.js — THE MAPS THE TOWN LOADS WITH (lane/town-perf-1217): every scene that is no hunt, and which one each opens on.
//
// The hunting grounds' maps (./index.js WORLD_MAPS) come behind the town, with the atlas manifests their sprites are in
// (src/world/hunt-door.js). A new map of a hunt is a row of ./index.js alone; a new town, home or sandbox map is a row here and there
// (tests/world-core.mjs A4 holds the two lists to each other).
// ════════════════════════════════════════════════════════════════════════
import townCommon from './town_common.js';
import homeCottage from './home_cottage.js';
import homeHomestead from './home_homestead.js';
import homeFarmstead from './home_farmstead.js';
import homeManor from './home_manor.js';
import homeKeep from './home_keep.js';
import sandboxHd64 from './sandbox_hd64.js';

export const TOWN_MAPS = Object.freeze([townCommon, homeCottage, homeHomestead, homeFarmstead, homeManor, homeKeep, sandboxHd64]);

/** The map a non-hunt scene shows: the viewer's own choice of town or home (or the 64 px sandbox, src/data/world/sandbox.js). */
export const SCENE_MAPS = Object.freeze({ town: 'town_common', home: 'home_cottage', sandbox: 'sandbox_hd64' });
