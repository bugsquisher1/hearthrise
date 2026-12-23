// ════════════════════════════════════════════════════════════════════════
// src/data/tower-shaft-art.js — WHERE A FLOOR STANDS ON THE DRAWN SHAFTS (assets/ui/iron/tower/, the new interface's Burning Tower window).
//
// The pictures and these numbers are art/ui-concepts/2026-12-21/first-steps/make-shaft.py's. All in art px, shown at two screen px each:
//   PPF       art px a floor (a room) climbs
//   LEDGE     a landing's ledge, from its floor down
//   tower     the chimney: floor `n` is drawn `top` px from the picture's top, floor 0 at its foot
//   flooded, bone   a wing: room 0 is `top` px down, room `n` near the foot
//   WATER     how deep the water stands over each vault door of the Flooded Wing, a door each, the last one from there on
//   KEEPERS   the rows of keepers.webp (four 64 px frames each), by monster id
// A climb past the picture's last floor repeats its last ten (src/shell/windows/tower-iron/shaft.js). Pure data; no rule of the game is here.
// ════════════════════════════════════════════════════════════════════════
export const SHAFT_ART = Object.freeze({
  W: 177, PPF: 6, LEDGE: 11, SCALE: 2,
  tower: Object.freeze({ top: 12, n: 150, h: 985 }),
  flooded: Object.freeze({ top: 52, n: 60, h: 437 }),
  bone: Object.freeze({ top: 52, n: 60, h: 437 }),
  WATER: Object.freeze([0, 2, 4, 8, 12, 17, 22]),
  KEEPERS: Object.freeze(['granary_rat', 'brook_bear', 'sergeant_brill', 'goblin_scavenger', 'banded_pikeman', 'barrow_pikeman', 'stoker', 'charred_pikeman', 'ash_carrier',
    'gatekeeper', 'chalk_golem', 'old_sallow', 'bog_soldier', 'dead_collier', 'gaffer_nibb', 'keeper_dunn', 'vault_leech', 'night_carter', 'shrouded_pauper', 'bone_wall']),
});
