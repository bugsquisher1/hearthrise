// ════════════════════════════════════════════════════════════════════════
// src/data/world/maps/town.js — WHICH MAP EACH SCENE THAT IS NO HUNT OPENS ON. The maps themselves come late (./town-maps.js), so this small list
// is all the game half carries of them.
// ════════════════════════════════════════════════════════════════════════
/** The map a non-hunt scene shows: the viewer's own choice of town or home (or the 64 px sandbox, src/data/world/sandbox.js). */
export const SCENE_MAPS = Object.freeze({ town: 'town_common', home: 'home_cottage', sandbox: 'sandbox_hd64' });
