// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/level-moment.js — THE LEVEL-UP MOMENT, IN THE HUNT (split from scene.js, 2026-12-26).
//
// Designer 2026-10-22: Levels 2 to 5 changed one number in the medallion and nothing else. Owner 2026-12-26: "improve the satisfaction of rare
// drops and level-ups". When the SERVER's Level for a hero rises, the hero stands in a light of the Level XP's gold for two seconds, behind the
// hero and the fight (src/world/render/moment-light.js), and "Level N" rises, bigger and slower than a "+XP".
//   the viewed hero     the light, the words big, and the chime (Tyler 2026-12-20: "no level up ding?"), whatever the text setting says
//   the player's others the light and the words small, and no chime: four heroes of one party gain a Level within a minute of each other
// The first Level seen of a hero is its baseline, so a mount, a reload or a Level gained unwatched never plays one; it is the server's number,
// never predicted. A hero is known by its slot: a unit's number is another hero's in the next hunt.
// Pure: the scene (scene.js) draws what it says.
// ════════════════════════════════════════════════════════════════════════
import { MOMENT_FADE_MS, MOMENT_LIGHT } from '../data/hunt-vfx.js';
import { FX_TIER } from '../data/fx-tier.js';

const L = MOMENT_LIGHT.level;
/** How long the light stands, from its first pixel to its last. */
export const LEVEL_LIGHT_MS = L.riseMs + L.holdMs + MOMENT_FADE_MS;

export function createLevelMoment() {
  const last = new Map();   // slot -> the Level it was last seen at
  /** The heroes whose Level rose since the last read ([{ unit, level, own }], `own` the viewed one), none when the hunt was off screen. */
  return (levels, viewed, watched) => {
    const out = [];
    for (const { slot, unit, level } of levels || []) {
      if (!Number.isInteger(level)) continue;
      const was = last.get(slot);
      last.set(slot, level);
      if (watched && was !== undefined && level > was && Number.isInteger(unit)) out.push({ unit, level, own: unit === viewed });
    }
    return out;
  };
}

/** The light's effect record for the hero of `unit`: no one's effect, so no slider dims it and no setting hides it. */
export const levelLight = (unit, start) => ({ light: 'level', follow: unit, start, life: LEVEL_LIGHT_MS, tier: FX_TIER.keep });
