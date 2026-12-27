// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/folk.js — HAVORA'S TOWNSFOLK, AS DATA (display only).
//
// Tyler 2026-11-16: "it doesn't feel 'alive' what so ever." People going about their work, each in a body of their own
// (art/world/townsfolk, tools/world-art/import-townsfolk-2026-11-16.mjs): a carter hauling between the arrival yard's crates
// and the trough, a water carrier between the well and Hearth Square, a dock porter on the quay, a market woman looking about
// at her stall, a sweeper working the lane in front of the stalls and a fishwife at the harbour; nine more since 2026-12-26. src/world/town-folk.js walks
// them; nothing here is read by the server, spends, gates or blocks a step, no one can be fought or hurt, and no one is a player: no player menu.
//
//   FOLK_TICK_HZ   everything a townsperson shows (where it stands, its walk and idle frames) changes on
//                  this tick, twice the life beat (src/data/world/ambient-life.js), so a walker in view
//                  costs at most this many paints a second, never the frame rate (tests/perf-budget.mjs
//                  town paints, budget 25)
//                  (a resting one breathes at every body's pace: src/render/motion.js)
//   FOLK_WALK_FPS  its walk clip turns at this rate (every 2nd tick)
//   FOLK           map id -> its people: { id, body (the person's own sprite in art/world/townsfolk, idle and walk in eight
//                  facings, drawn as it is: never a hero's outfit, never dyed, never another townsperson's), speed (tiles a second: a
//                  stroll, under the hero's), offsetMs (where in its loop it is at time 0), route: [[x, y, restMs,
//                  face], ...] map tiles it rests on in turn, facing `face` }. A stop is never a station stand
//                  (a hero is set down there) and a walk is short: they work in bursts (tests/town-life.mjs TL-FOLK).
//                  Three have a `name` and `says` (text rows): the name stands over them, and a press shows it with their next line. An id never
//                  spells a name: names live in src/data/text/people.js only
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { LIFE_BEAT_FPS } from '../ambient-life.js';
import { at, TOWN_MAP } from './plan.js';

export const FOLK_TICK_HZ = LIFE_BEAT_FPS * 2;
export const FOLK_WALK_FPS = LIFE_BEAT_FPS;

/* one stop of a route, in plan coordinates (town/plan.js) */
const stop = (x, y, restMs, face) => Object.freeze([...at(x, y), restMs, face]);
const person = (o) => Object.freeze(Object.assign({}, o, { route: Object.freeze(o.route) }));

export const FOLK = Object.freeze({
  [TOWN_MAP]: Object.freeze([
    /* the carter: from the arrival yard's crates by the gate down to the trough and the hay, and back */
    person({ id: 'carter', body: 'folk_carter', speed: 1.5, offsetMs: 0,
      route: [stop(77, 17, 18000, 'n'), stop(88, 22, 12000, 'ne')] }),
    /* the water carrier: from the well on the square's west lane to the Great Hearth's side, and back */
    person({ id: 'water_carrier', body: 'folk_water_carrier', speed: 1.3, offsetMs: 7000,
      route: [stop(100, 41, 20000, 'w'), stop(108, 51, 14000, 'e')] }),
    /* the dock porter: from the cargo by the harbour square down the quay to the pier head, and back */
    person({ id: 'dock_porter', body: 'folk_dock_porter', speed: 1.4, offsetMs: 21000,
      route: [stop(131, 83, 19000, 'e'), stop(141, 88, 13000, 's')] }),
    /* the market woman beside her stall on Hearth Square, looking out over the square */
    person({ id: 'market_woman', body: 'folk_market_woman', speed: 1, offsetMs: 0,
      route: [stop(131, 45, 9000, 'w'), stop(131, 45, 5000, 's'), stop(131, 45, 7000, 'w'), stop(131, 45, 4000, 'n')] }),
    /* the sweeper: the lane in front of the stalls, a stretch at a time up to the Hearth Square brazier (his idle is the broom at work) */
    person({ id: 'sweeper', body: 'folk_sweeper', speed: 0.9, offsetMs: 6000,
      route: [stop(130, 54, 16000, 'w'), stop(126, 51, 14000, 's')] }),
    /* the fishwife at the harbour's stalls */
    person({ id: 'fishmonger', body: 'folk_fishmonger', speed: 1, offsetMs: 3000,
      route: [stop(122, 85, 10000, 'e'), stop(122, 85, 6000, 's'), stop(122, 85, 8000, 'e')] }),
    /* NINE MORE (Tyler 2026-12-26: "we obviously need more npcs than we have lmfao"; tools/world-art/town-people-2026-12-26.mjs), each by the
       work they do. The lamplighter: the two braziers at the ring's south corners, one and then the other */
    person({ id: 'lamplighter', body: 'folk_lamplighter', speed: 1, offsetMs: 9000,
      route: [stop(110, 57, 22000, 'ne'), stop(123, 57, 20000, 'nw')] }),
    /* the flower girl: from the lane west of the ring to the paving in front of it, quick on her feet */
    person({ id: 'flower_girl', body: 'folk_girl', speed: 1.7, offsetMs: 15000,
      route: [stop(106, 54, 16000, 'e'), stop(117, 60, 9000, 'n'), stop(117, 60, 9000, 'w')] }),
    /* the scholar: reading behind the benches, a few steps and then the next page */
    person({ id: 'scholar', body: 'folk_scholar', speed: 0.8, offsetMs: 2000,
      route: [stop(124, 60, 26000, 'sw'), stop(130, 60, 22000, 's')] }),
    /* the merchant: up and down in front of the bank */
    person({ id: 'merchant', body: 'folk_merchant', speed: 1.1, offsetMs: 5000,
      route: [stop(111, 23, 19000, 's'), stop(121, 23, 16000, 'nw')] }),
    /* the miner: on the mine road, between the quarry floor and the square */
    person({ id: 'miner', body: 'folk_miner', speed: 1.3, offsetMs: 12000,
      route: [stop(134, 41, 12000, 'w'), stop(141, 41, 18000, 'ne')] }),
    /* the old traveler: in the arrival yard, watching who comes back through the gate */
    person({ id: 'old_traveler', body: 'folk_old_traveler', speed: 0.9, offsetMs: 0,
      route: [stop(80, 25, 24000, 'n'), stop(78, 30, 15000, 's')] }),
    /* the woodcutter: on the high street, in from the Westwood */
    person({ id: 'woodcutter', body: 'folk_woodcutter', speed: 1.4, offsetMs: 18000,
      route: [stop(68, 51, 15000, 's'), stop(78, 51, 13000, 'e')] }),
    /* the fisherman: on the boardwalk, looking out over the river mouth */
    person({ id: 'fisherman', body: 'folk_fisherman', speed: 1, offsetMs: 8000,
      route: [stop(111, 88, 21000, 's'), stop(117, 88, 17000, 'se')] }),
    /* the farmhand: between the plots with the hay rake */
    person({ id: 'farmhand', body: 'folk_farmhand', speed: 1.1, offsetMs: 11000,
      route: [stop(41, 85, 19000, 'n'), stop(48, 86, 16000, 's')] }),
    /* Harry (docs/design/redesign/25-factions.md): firewood from his cart on the square's west side to the Great Hearth's wood bay, and back */
    person({ id: 'wood_hauler', body: 'folk_wood_hauler', name: 'people.harry', says: Object.freeze(['people.say_harry_1', 'people.say_harry_2', 'people.say_harry_3']), speed: 1.3, offsetMs: 4000,
      route: [stop(106, 44, 15000, 'n'), stop(110, 50, 17000, 'n')] }),
    /* the hearth-hand: beside the fire's kitchen bay, and over past its steps to the wood pile to see how it is stacked */
    person({ id: 'hearth_hand', body: 'folk_hearth_hand', name: 'people.hearth_hand', says: Object.freeze(['people.say_hearth_hand_1', 'people.say_hearth_hand_2', 'people.say_hearth_hand_3']), speed: 1.2, offsetMs: 0,
      route: [stop(123, 49, 26000, 'w'), stop(107, 51, 18000, 'ne')] }),
    /* the Copper Tankard's owner, out on her doorstep between customers: she looks over the yard and doesn't walk */
    person({ id: 'tavern_keeper', body: 'folk_tavern_keeper', name: 'people.tavern_keeper', says: Object.freeze(['people.say_tavern_keeper_1', 'people.say_tavern_keeper_2', 'people.say_tavern_keeper_3', 'people.say_tavern_keeper_4']), speed: 1, offsetMs: 0,
      route: [stop(66, 28, 14000, 's'), stop(66, 28, 9000, 'se'), stop(66, 28, 12000, 's'), stop(66, 28, 8000, 'sw')] }),
  ]),
});
