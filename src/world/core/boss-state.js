// src/world/core/boss-state.js — A BOSS'S BIG MOMENT AS A DRAW RECORD (rows: src/data/boss-look.js; drawn by ../render/boss-look.js). A record changes only when
// the picture does, so a frame between two steps is held (../render/frame-sig.js). Pure.
import { RAGE_LOOK } from '../../data/boss-look.js';

const BIG = 4, ASH_STEPS = 24;
const bitsOf = (state) => state.bits || 'full';

/** Enraged `age` ms, in clip frame `f`: the fire's step, and `big`, how much of the first flare is left (0..4). Reduced Motion holds the fire still. */
export const rageOf = (age, f, state) => ({ ...f, bits: bitsOf(state), step: state.stillIdle === true ? 0 : Math.floor((state.t || 0) / RAGE_LOOK.stepMs) % RAGE_LOOK.steps,
  big: state.stillIdle === true ? 0 : Math.ceil(BIG * Math.max(0, 1 - age / RAGE_LOOK.burstMs)) });

/** Broken up by `share` (0..1), in whole steps. Reduced Motion: it fades out from its edges and nothing flies. */
export const ashOf = (share, state) => ({ k: Math.max(1, Math.round(share * ASH_STEPS)) / ASH_STEPS, bits: state.stillIdle === true ? 'off' : bitsOf(state) });

/** How dim the fight is round a boss that dies (src/data/boss-look.js veilAt), in eighths. */
export const veilOf = (share) => Math.round(share * 8) / 8;
