// ════════════════════════════════════════════════════════════════════════
// src/data/ground-danger.js — WHAT MAKES A GROUND DANGEROUS PAST DEPTH 25 (Tyler 2026-12-28, "Yes, all three"; one rule on every ground, 2026-12-29).
//
// Each row is one thing a ground's own monsters do, so a party answers it with a tank, a healer, food and Talents, not with Health alone. It takes the
// place of the harder hits past Depth 25 (src/data/danger.js DEEP_BLOWS) on the grounds named here; every other ground keeps those.
//
//   kind    archers    the ones that aim at the back row (shooters and casters) all pick one hero
//           next_pack  a fight still going after `afterS` seconds draws monsters from the next pack: they walk in (about 7 s), and that pack is short of them, so a
//                      lap pays what it paid
//           protector  one monster of the pack cuts what the others take until it falls: its warder, else its first brute
//           hunters    the ground's stalkers, who go for the hero with the lowest max Health, hit much harder
//   hits    how much harder a role hits, permille over its own blow, at Depth 35. `all`: every role
//   joins   next_pack: how many walk in at 35
//   guards  protector: what the others are spared at 35, permille, never past GUARDS_MAX
//
// THE CURVE. Nothing to Depth 25 (src/data/danger.js SAFE_DEPTH), then a straight line through each row's number at Depth `at`, and on with no end.
// MEASURED (19 real parties, ten-hour nights): with the limit at 35 a hero died in 4 nights of 19, and none of the four live parties past Depth 25 lost one
// (Tyler: "make sure those people don't die with the update"). Bellstone Cut was tried with weaker archers and lost nobody, so it has none.
//
// PURE ESM. Data only. Read by src/core/hunt/ground-danger.js alone in the fight, and by the Hunts window for the words.
// ════════════════════════════════════════════════════════════════════════
import { SAFE_DEPTH } from './danger.js';

/** The Depth the dangers start past, and the one the rows' numbers are written for. */
export const DANGER_CURVE = Object.freeze({ from: SAFE_DEPTH, at: 35 });
/** The most a protector spares the others, permille: a pack can always be cut down. */
export const GUARDS_MAX = 800;

const row = (r) => Object.freeze({ ...r, hits: Object.freeze(r.hits) });
const bows = (a, others) => ({ shooter: a, caster: a, ...(others ? { brute: others, swarm: others, stalker: others } : {}) });

export const GROUND_DANGER = Object.freeze({
  mosslight_glade: row({ kind: 'archers', hits: bows(600) }),
  coppercap_warrens: row({ kind: 'protector', guards: 150, hits: { all: 450 } }),
  the_icehouse: row({ kind: 'archers', hits: bows(800, 150) }),
  the_slake: row({ kind: 'next_pack', afterS: 45, joins: 5, hits: { all: 165 } }),
  muster_barrows: row({ kind: 'hunters', hits: { stalker: 700 } }),
  pyre_field: row({ kind: 'next_pack', afterS: 43, joins: 5, hits: { all: 200 } }),
  krells_hold: row({ kind: 'protector', guards: 180, hits: { all: 430 } }),
  the_tanyards: row({ kind: 'archers', hits: bows(1560, 390) }),
});
/** The danger ground `id` has past Depth 25, or null. */
export const groundDangerOf = (id) => (Object.hasOwn(GROUND_DANGER, id) ? GROUND_DANGER[id] : null);
