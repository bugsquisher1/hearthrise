// ════════════════════════════════════════════════════════════════════════
// src/world/core/riding.js — A HERO ON A MOUNT (owner, 2026-12-14: cheap, town only, only while moving, never on the battlefield).
//
// A scene says a unit rides ({ ride: { id, walked } }, rideOf) and compose.js draws it as three sprites in one place: the animal walking,
// the hero in its OWN outfit's standing frame with its hips on the saddle, then the animal's neck and head where they are nearer the
// camera. So every outfit, its dyes and its weapon glow ride with no art of their own. Where it sits comes with the animal's own art
// (its atlas manifest's seats, tools/world-art/import-mounts-2026-12-22.mjs). Display only: a mount never changes a walk's speed, its path or anything sent.
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { mountSprite } from '../../data/mounts.js';

/* One turn of the walk clip a ride covers, in tiles: an animal's stride is longer than a hero's (steer-local.js WALK_CYCLE_TILES). */
const RIDE_CYCLE_TILES = 1.75;
/* The rider's hips over its feet, art px of a hero's frame (art-budget.js CLASSES.character: the anchor is the feet). */
const HIP_UP = 14;
/* The shin rows a seated hero's drawing leaves out, up from its feet: the boot stays, so a standing leg reads as one bent at the saddle. */
export const RIDER_CUT = Object.freeze({ up: 8, rows: 4 });

/**
 * What a walker rides this frame, or null: standing still, on its first tile of a one-tile step, or owning no mount.
 * @param {string|null|undefined} mount  the mount the server says it rides
 * @param {{moving: boolean, far?: boolean, walked: number}} at  createSteer().step()
 */
export function rideOf(mount, at) {
  const id = mount ? mountSprite(mount) : null;
  return id && at.moving && at.far ? { id, walked: at.walked } : null;
}

/** The frame and seat of a ride over `seats` (its sprite's, one [x, y] a walk frame of its facing): { i, x, y }, art px from the mount's anchor to the rider's feet. */
export function seatOf(ride, seats) {
  const frames = seats.length;
  const i = Math.floor((Math.max(0, ride.walked) / RIDE_CYCLE_TILES) * frames) % frames;
  const [x, y] = seats[i];
  return { i, x, y: y + HIP_UP };
}
