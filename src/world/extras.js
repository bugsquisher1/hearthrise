// src/world/extras.js — THE WORLD'S LATE HALF: the town's and homes' maps, the painted ground, the hunting grounds' wind, the heroes' walks with their goods and the way they face at work, the town's small funny moments, the edge round a
// hero. Asked for at sign-in with the town's art (prewarm.js) and in before the World opens (extras-door.js), so what a player waits for at the
// sign-in screen stays small (tools/build-site.mjs SITE-10).
import { TOWN_MAPS } from '../data/world/maps/town-maps.js';
import { STATION_BY_ID, stationFor } from '../data/world/stations.js';
import { openTown } from './hunt-door.js';

export { TOWN_MAPS };
/** The tile a hero at `activity` (stations.js stationFor) stands on. */
export const standFor = (activity) => STATION_BY_ID[stationFor(activity)].stands[0];
export { createStreetPaint } from './render/street-paint.js';
export { createHeroRim } from './render/hero-rim.js';
export { windDraws } from './core/wind.js';
export { createTownTrips, createTripFeet } from './town-trips.js';
export { createTownMoments } from './town-moments.js';
export { createAtWork } from './at-work.js';

openTown(TOWN_MAPS);
