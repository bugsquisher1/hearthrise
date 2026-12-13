// ════════════════════════════════════════════════════════════════════════
// src/data/carry-parts.js — THE PARTS A TRAIT'S CARRY-OVER SPENDS FROM ITS HOME GROUND (lane loot-choices, 2026-12-12; the rule
// tools/gen-carry-over.mjs writes as hr_carry_parts and src/shell/bag-model.js keeps out of Sell all junk; 21-flame-temper-imbue-loot.md
// section 2.3: partsBase + rank rare parts of the Trait's home ground).
//
// A ground's parts are, in order:
//   1. its own pack's `part` items (src/data/grounds/<id>), as the deep grounds carry them
//   2. else the `part` items of the packs whose monsters it spawns (a Catacomb wing, src/data/catacomb-wings.js)
//   3. else the UNCOMMON-band drops of the monsters it spawns (src/data/monsters.js `band: 'uncommon'`): the grounds under Level 45 keep
//      their monsters in the catalogue, not in packs, and since every ground rolls a Rare from Level 1 (gear-steps.js rankFrom) each of them
//      is a Trait's home. Their uncommon drops (a crow's quill, a sluice crust) are the find the rule names
// One rule for the generator and the bag, so a part the server spends is never one the bag sells as junk.
//
// PURE ESM. Data only. Pass the tables to test it on a copy; the defaults are the shipped ones.
// ════════════════════════════════════════════════════════════════════════

import { GROUND_PACKS } from './grounds/index.js';
import { HUNT_INDEX } from './hunts.js';
import { CATACOMB_WING_HUNTS } from './catacomb-wings.js';
import { MONSTERS } from './monsters.js';

/** The part items of ground `id`, sorted and distinct ([] for a ground with none). */
export function carryPartsOfGround(id, { packs = GROUND_PACKS, huntIndex = HUNT_INDEX, wings = CATACOMB_WING_HUNTS, monsters = MONSTERS } = {}) {
  const partsOf = (p) => Object.entries(p.items || {}).filter(([, row]) => row && row.part === true).map(([k]) => k);
  const own = packs.find((p) => p.id === id);
  if (own) return [...new Set(partsOf(own))].sort();
  const hunt = huntIndex[id] || wings.find((h) => h.id === id) || null;
  const mobs = new Set(((hunt && hunt.spawns) || []).map((s) => s.monster));
  const out = new Set();
  for (const p of packs) if (Object.keys(p.monsters || {}).some((m) => mobs.has(m))) for (const k of partsOf(p)) out.add(k);
  if (!out.size) for (const m of mobs) for (const d of (monsters[m] && monsters[m].drops) || []) if (d && d.band === 'uncommon' && typeof d.id === 'string') out.add(d.id);
  return [...out].sort();
}
