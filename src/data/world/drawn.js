// ════════════════════════════════════════════════════════════════════════
// src/data/world/drawn.js — THE MATERIALS, CLASSES AND LIGHTS AS THE PAGE DRAWS THEM: terrain.js, and what the redrawn town adds to it.
//
// terrain.js goes into the engine too (src/core/hunt-ground.js reads MATERIALS). What only a page can see stands here, so a new lamp or
// tree never makes a new engine. A map drawn or compiled by the page takes its tables from this file.
//   OPEN_CLASSES  `green`: what grows and lies about town, which never blocks a step
//   TREE_CLASSES  `crown`: the town's trees
//   LIGHTS        `flame`: where the fire is drawn, art px from the middle of the footprint: the glow in the air sits there, the pool
//                 stays on the ground
// PURE ESM, no DOM. Display data only.
// ════════════════════════════════════════════════════════════════════════
import { MATERIALS, OPEN_CLASSES as OPEN, TREE_CLASSES as TREES, LIGHTS as LIT } from './terrain.js';

export { MATERIALS };
export const OPEN_CLASSES = Object.freeze([...OPEN, 'green']);
export const TREE_CLASSES = Object.freeze([...TREES, 'crown']);

const light = (radius, tint, flame) => Object.freeze({ radius, tint, flame: Object.freeze(flame) });
export const LIGHTS = Object.freeze(Object.assign({}, LIT, {
  wall_torch: light(5, 'torch', [0, -13]),
  brazier: light(4, 'brazier', [0, -4]),
  hearth_brazier: light(3, 'brazier', [0, -14]),
  hearth_brazier_tall: light(4.5, 'brazier', [0, -46]),
  lamppost: light(6, 'lamp', [0, -2]),
  town_lamp: light(8.5, 'lamp', [10, -46]),
  great_hearth: light(10, 'hearth', [2, -35]),
}));
