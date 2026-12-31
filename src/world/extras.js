// src/world/extras.js — THE WORLD'S LATE HALF: the town's and homes' maps, the painted ground, the hunting grounds' wind, the heroes' walks with their goods and the work
// they do, their party behind them, the edge round a hero. Asked for at sign-in with the town's art (prewarm.js) and in before the World opens (extras-door.js), so what a player waits for at the
// sign-in screen stays small (tools/build-site.mjs SITE-10).
import { TOWN_MAPS } from '../data/world/maps/town-maps.js';
import { STATION_BY_ID, stationFor } from '../data/world/stations.js';
import { openTown } from './hunt-door.js';
import { lateImport } from '../utils/late-import.js';
import { windDraws as blow } from './core/wind.js';
import { stirDraws } from './core/stir.js';

export { TOWN_MAPS };
/** The tile a hero at `activity` (stations.js stationFor) stands on. */
export const standFor = (activity) => STATION_BY_ID[stationFor(activity)].stands[0];
export { createStreetPaint } from './render/street-paint.js';
export { createHeroRim } from './render/hero-rim.js';
export { createCorpseShade } from './render/corpse-shade.js';
/** The wind over a hunting ground, and what else moves on it. */
export const windDraws = (map, t, view, T, out, o) => stirDraws(map, t, view, T, blow(map, t, view, T, out, o), o);
export { createTownTrips, createTripFeet } from './town-trips.js';
export { createAtWork, createStance } from './at-work.js';
export { createBareHands } from './render/bare-hands.js';
export { createPartyFollow, followInto, partyFollowKeys } from './party-follow.js';
export { createPups } from './pups.js';

/* The small funny moments come after the town is up: nobody waits for a dog. Lost on the way, none happen until the next scene asks. */
const MOMENTS_URL = new URL('./town-moments.js', import.meta.url).href + new URL(import.meta.url).search;
/** @returns {Promise<typeof import('./town-moments.js')>} */
export const loadMoments = () => lateImport(MOMENTS_URL);

openTown(TOWN_MAPS);
