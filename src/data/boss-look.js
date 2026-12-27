// ════════════════════════════════════════════════════════════════════════
// src/data/boss-look.js — WHAT A BOSS LOOKS LIKE AT ITS TWO BIG MOMENTS (Tyler 2026-12-27, on Captain Hask: "I want to recognize that he's enraged
// without reading his health bar", and "Let the moment breathe for a second"). Looks only: no rule, drop or clock of the fight reads a row here.
//
//   RAGE_LOOK    the enrage of EVERY boss that has one (its row's phases.enragePm, src/data/monsters.js): a dark red aura that burns off its outline and
//                eyes alight (src/data/world/boss-eyes.js), from the instant its bar crosses the line until it is over the line again or down.
//                burstMs: how long the first flare lasts. flames: how high a tongue reaches, art px, and `burst` times that as it starts
//   RAGE_BLADE   the sprites whose blade burns as well, in a ghost's pale fire
//   BOSS_VEIL    every boss's death: the fight round it goes dim while the boss and the party stay lit, so nobody walking over it hides it. most: how dark, holdMs:
//                how long from its last breath (a death of its own: until its ashes are half gone), inMs and outMs
//   BOSS_FALL    a boss's own death, by its sprite; a boss with no row falls as its art has it.
//                clip, frames: [frame, ms it shows], the last one held through the pause; ashMs: how long it takes to break up after that; blade: the part of the
//                frame that goes last; lootMs: from its last breath to its loot, so what it dropped rises out of the ashes
//                sounds: [ms, row of src/data/sounds.js]
// ════════════════════════════════════════════════════════════════════════
const freeze = Object.freeze;

export const RAGE_LOOK = freeze({ stepMs: 90, steps: 16, flames: 14, burst: 2, burstMs: 800, tones: freeze(['rage-dark', 'rage', 'rage-lit']), eye: freeze(['rage-lit', 'rage-eye']) });

export const RAGE_BLADE = freeze({ captain_hask: freeze({ flames: 11, tones: freeze(['ghost-dark', 'ghost', 'ghost-lit']) }) });

export const BOSS_VEIL = freeze({ most: 0.55, inMs: 300, holdMs: 1500, outMs: 700 });

const fall = (r) => { const held = r.frames.reduce((n, [, ms]) => n + ms, 0); return freeze({ ...r, heldMs: held, allMs: held + r.ashMs, frames: freeze(r.frames.map(freeze)), sounds: freeze(r.sounds.map(freeze)) }); };

export const BOSS_FALL = freeze({
  captain_hask: fall({
    clip: 'kneel', dir: 's',
    frames: [[0, 130], [1, 150], [2, 420], [3, 130], [4, 130], [5, 440], [6, 1000]],
    ashMs: 1900, lootMs: 3000,
    blade: freeze([0, 109, 46, 118]),   // x0, y0, x1, y1 in the frame
    tones: freeze(['ghost-lit', 'ghost', 'ghost-mid', 'ghost-dark']),
    sounds: [[280, 'boss_kneel'], [960, 'boss_blade'], [2400, 'boss_ashes']],
  }),
});

/** The frame a falling boss shows `age` ms after its last breath, and how far its ashes have gone (null: whole yet). Pure. */
export function fallFrame(row, age) {
  let left = age, frame = row.frames[0][0];
  for (const [f, ms] of row.frames) { frame = f; if (left < ms) break; left -= ms; }
  return { frame, ash: age > row.heldMs ? Math.min(1, (age - row.heldMs) / row.ashMs) : null };
}

/** How dim the fight is `age` ms after a boss's last breath, 0..1 of BOSS_VEIL.most; `row`: its own death, or null. Pure. */
export function veilAt(row, age) {
  const till = row ? row.heldMs + row.ashMs / 2 : BOSS_VEIL.holdMs;
  return Math.max(0, Math.min(1, age / BOSS_VEIL.inMs, (till + BOSS_VEIL.outMs - age) / BOSS_VEIL.outMs));
}
