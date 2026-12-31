// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/moments.js — SMALL FUNNY THINGS THAT HAPPEN IN TOWN, AS DATA (src/world/town-moments.js plays them; display only).
//
// Tyler 2026-12-26: "what would be funny is if sometimes they tripped over a dog and fell into the river and had to walk out", and
// "interactions like that without actually slowing a player down could be fun. but not like SUPER common just every now and then".
// A moment is one row here and one scene in town-moments.js SCENES. Map tiles (plan x + WEST).
//   oneIn     about one hero in this many that could have it does
//   restMs    the least time between two of them on one screen
//   catchUp   how many times a walk's speed the hero runs at afterwards, back to where its real walk has got to
// dog_trip (a hero crossing the great bridge falls over the town dog and into the river):
//   gate      [x0, y0, x1, y1] the tiles a hero is asked on, once a crossing; `at` the column it falls on; `near` how far the dog may come from
//   rail      the row it stumbles to, `splash` the water it lands in, `banks` where it climbs out: the side it was walking to
//   dog       its body and its day by the bridge: route as in ./folk.js [x, y, restMs, face]
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { at, TOWN_MAP } from './plan.js';

const stop = (x, y, restMs, face) => Object.freeze([...at(x, y), restMs, face]);
const tile = (x, y) => Object.freeze(at(x, y));

export const MOMENTS = Object.freeze({
  [TOWN_MAP]: Object.freeze([
    Object.freeze({
      id: 'dog_trip', oneIn: 12, restMs: 240000, catchUp: 1.9,
      gate: Object.freeze([...at(85, 48), ...at(96, 53)]), at: at(90, 0)[0], near: 7,
      rail: 51.6, splash: Object.freeze([at(90, 0)[0], 54.7]), banks: Object.freeze({ e: tile(93, 55), w: tile(87, 55) }),
      dog: Object.freeze({ id: 'town_dog', body: 'folk_dog', speed: 2.2, offsetMs: 0,
        route: Object.freeze([stop(96, 48, 24000, 'sw'), stop(96, 48, 16000, 's'), stop(85, 48, 21000, 'se'), stop(85, 48, 17000, 's')]) }),
    }),
  ]),
});
