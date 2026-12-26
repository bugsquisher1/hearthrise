// tools/real-parties/changes/weapon-only.mjs — every hero keeps its weapon, shield and ammo and takes everything else off: what the rest of the gear is worth.
const HELD = ['weapon', 'shield', 'ammo'];
export default {
  member(m) {
    m.equipment = Object.fromEntries(Object.entries(m.equipment).filter(([slot]) => HELD.includes(slot)));
    m._wornTraits = null; m._wornSignature = null; m._wornImbues = null;
    m.perks = { ...m.perks, wornRarity: {}, temperSteps: {} };
  },
};
