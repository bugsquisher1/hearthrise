// ════════════════════════════════════════════════════════════════════════
// src/data/spare-bones.js — THE BONES AUTO-BURN MAY TAKE (Tyler 2026-12-26: "Burn above an amount I keep").
//
// Bones are a trade's material, so a hunt never burns them as they drop. The Bones an account holds over the amount it keeps (Storage and
// every bag together) go on the Great Hearth's fire when a hunt begins, up to the Auto-Burn mark: Luck is set at that moment, so no Bone
// burns that no hunt's Luck reads. The rule is two more parts of the stoke rule (src/core/inner-flame.js clampStoke): burn_bones, keep_bones.
//
//   item        the one good this rule takes; Big Bones and Grave Dust stay by hand
//   keepStart   what an account that never set it keeps. An account from before the rule keeps every Bone it held that day
//               (supabase/migrations/3186-hearth-spare-bones.sql), never less than this
//   keepMax     the most the setting holds
//
// Its own file, not FLAME's: the edge engine carries src/data/inner-flame.js and reads none of this. PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
export const SPARE_BONES = Object.freeze({ item: 'bones', keepStart: 1000, keepMax: 1000000 });
