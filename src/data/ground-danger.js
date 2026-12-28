// ════════════════════════════════════════════════════════════════════════
// src/data/ground-danger.js — WHAT MAKES A GROUND DANGEROUS DEEP ON BOLD (Tyler 2026-12-28, "Yes, all three").
//
// Each row is one thing a ground's own monsters do, so a party answers it with a tank, a healer, food and Talents, not with Health alone. It takes the
// place of the harder hits past Depth 25 (src/data/danger.js DEEP_BLOWS) on the grounds named here; every other ground keeps those.
//
//   kind    archers    the ones that aim at the back row (shooters and casters) all pick one hero
//           next_pack  a fight still going after `afterS` seconds draws monsters from the next pack: they walk in (about 7 s), and that pack is short of them, so a
//                      lap pays what it paid
//           protector  one monster of the pack cuts what the others take until it falls: its warder, else its first brute
//           hunters    the ground's stalkers, who go for the hero with the lowest max Health, hit much harder
//   hits    how much harder a role hits, permille over its own blow: [at Depth 25, at Depth 35]. `all`: every role
//   joins   next_pack: how many walk in, [at 25, at 35]
//   guards  protector: what the others are spared, permille, [at 25, at 35]
//
// THE CURVE. It starts at Depth `from`, is full at `full`, and eases in a straight line to Depth 35, where the monsters themselves have grown. Bold only: a
// stance that falls back is as it was, and so is a hunt that fell to Steady after a death.
// MEASURED (ten real parties raised to each ground, prepared, ten-hour nights, Tyler's target one night in 20 at Depth 25 and one in 4 at 35).
// Bellstone Cut was tried with weaker archers and lost nobody, so it has none. Muster Barrows eases the most: at 1400 one of the four live parties past Depth
// 25 lost a hero in 5 nights of 8, at 700 in 1 (Tyler: "make sure those people don't die with the update").
//
// PURE ESM. Data only. Read by src/core/hunt/ground-danger.js alone in the fight, and by the Hunts window for the words.
// ════════════════════════════════════════════════════════════════════════
import { DEPTH_LIMIT } from './danger.js';

/** Where the curve starts, is full and ends, in Depths. */
export const DANGER_CURVE = Object.freeze({ from: 17, full: 25, to: DEPTH_LIMIT.max });

const pair = (full, end) => Object.freeze([full, end]);
const row = (r) => Object.freeze({ ...r, hits: Object.freeze(r.hits) });
const bows = (a, others) => ({ shooter: a, caster: a, ...(others ? { brute: others, swarm: others, stalker: others } : {}) });

export const GROUND_DANGER = Object.freeze({
  mosslight_glade: row({ kind: 'archers', hits: bows(pair(900, 600)) }),
  coppercap_warrens: row({ kind: 'protector', guards: pair(180, 150), hits: { all: pair(540, 450) } }),
  the_icehouse: row({ kind: 'archers', hits: bows(pair(1120, 800), pair(210, 150)) }),
  the_slake: row({ kind: 'next_pack', afterS: 45, joins: pair(8, 5), hits: { all: pair(264, 165) } }),
  muster_barrows: row({ kind: 'hunters', hits: { stalker: pair(1960, 700) } }),
  pyre_field: row({ kind: 'next_pack', afterS: 43, joins: pair(8, 5), hits: { all: pair(300, 200) } }),
  krells_hold: row({ kind: 'protector', guards: pair(207, 180), hits: { all: pair(495, 430) } }),
  the_tanyards: row({ kind: 'archers', hits: bows(pair(2106, 1560), pair(527, 390)) }),
});
/** The danger ground `id` has deep on Bold, or null. */
export const groundDangerOf = (id) => (Object.hasOwn(GROUND_DANGER, id) ? GROUND_DANGER[id] : null);
