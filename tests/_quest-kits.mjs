// ════════════════════════════════════════════════════════════════════════
// tests/_quest-kits.mjs — WHAT A QUEST'S REWARD IS FOR EACH STARTING SET (src/data/quests.js `pays`).
//
//   SERVER_ORDER   hr_quests.ord, by quest id: the list's own order, with the Work quests after every quest of the hunt and before the two that need other players.
//     The server gives a hero recruited late what it missed with the FIRST open quest by ord (3592 hr_quests_view, hr_quest_claim), and a player who leaves Work
//     alone, or is hours into A Steady Hand, must not keep that gear waiting (Security read, 2026-12-30). The page lists by src/data/quests.js.
//   KITS   what a KITS key is for each starting set (src/data/start-kit.js STARTER_SETS)
// The page never reads it: the server's hr_quest_pays holds the pieces, and its answer names them (a player loads none of this, 2026-12-30).
// tests/quests.mjs holds the two equal. THE REWARDS ARE BALANCE: a change waits for the owner's yes.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { QUESTS } from '../src/data/quests.js';
import { START_BODY } from '../src/data/start-kit.js';

/* gloves and a belt in the weight of the set's own first body piece */
const TRIM = Object.freeze({
  bronze_platebody: Object.freeze(['bronze_gauntlets', 'bronze_belt']),
  leather_body: Object.freeze(['leather_gloves', 'leather_belt']),
  apprentice_body: Object.freeze(['apprentice_gloves', 'apprentice_belt']),
});
/* the Level 10 pieces of that weight, and its first boots */
const TEN = Object.freeze({
  bronze_platebody: Object.freeze({ boots: 'iron_boots', gloves: 'iron_gauntlets', belt: 'iron_belt', helm: 'iron_helm', pants: 'iron_platelegs', first: 'bronze_boots' }),
  leather_body: Object.freeze({ boots: 'studded_boots', gloves: 'studded_gloves', belt: 'studded_belt', helm: 'studded_helmet', pants: 'studded_pants', first: 'leather_boots' }),
  apprentice_body: Object.freeze({ boots: 'adept_boots', gloves: 'adept_gloves', belt: 'adept_belt', helm: 'adept_helmet', pants: 'adept_pants', first: 'apprentice_boots' }),
});
const bySet = (f) => Object.freeze(Object.fromEntries(Object.keys(START_BODY).map((s) => [s, f(s)])));

const trueOf = (metal, wood, bow) => Object.freeze({ tank: metal + '_sword_true', dual_axes: metal + '_hatchets_true', club: metal + '_warhammer_true', mage: wood + '_wand_true', ranger: bow + '_true',
  healer: wood + '_staff_true', javelin: metal + '_javelin_true', scythe: metal + '_scythe_true', grimoire: wood + '_grimoire_true', spirit_blades: metal + '_spirit_blades_true' });

export const KITS = Object.freeze({
  gloves: bySet((s) => TRIM[START_BODY[s]][0]),
  belt: bySet((s) => TRIM[START_BODY[s]][1]),
  /* the first weapon that beats the practice one: at Level 1 the plain weapons have the practice weapons' own damage */
  weapon: Object.freeze({ tank: 'iron_sword', dual_axes: 'iron_hatchets', club: 'iron_warhammer', mage: 'oak_wand', ranger: 'longbow', healer: 'oak_staff',
    javelin: 'iron_javelin', scythe: 'iron_scythe', grimoire: 'oak_grimoire', spirit_blades: 'iron_spirit_blades' }),
  fine_body: bySet((s) => START_BODY[s] + '_fine'),
  first_boots: bySet((s) => TEN[START_BODY[s]].first),
  boots: bySet((s) => TEN[START_BODY[s]].boots),
  iron_gloves: bySet((s) => TEN[START_BODY[s]].gloves),
  iron_belt: bySet((s) => TEN[START_BODY[s]].belt),
  helm: bySet((s) => TEN[START_BODY[s]].helm),
  pants: bySet((s) => TEN[START_BODY[s]].pants),
  /* past the first days: the True weapon of a Level (a step over the plain one), and Fine gloves and belts in the set's weight */
  steel_weapon: trueOf('steel', 'willow', 'willow_longbow'),
  mithril_weapon: trueOf('mithril', 'maple', 'maple_bow'),
  rune_weapon: trueOf('rune', 'yew', 'yew_bow'),
  steel_gloves: bySet((s) => ({ bronze_platebody: 'steel_gauntlets_fine', leather_body: 'boarhide_gloves_fine', apprentice_body: 'scholar_gloves_fine' })[START_BODY[s]]),
  mithril_belt: bySet((s) => ({ bronze_platebody: 'mithril_belt_fine', leather_body: 'snakeskin_belt_fine', apprentice_body: 'warlock_belt_fine' })[START_BODY[s]]),
  dummy: Object.freeze({ tank: 'training_sword_12h_bound', dual_axes: 'training_sword_12h_bound', club: 'training_sword_12h_bound', scythe: 'training_sword_12h_bound',
    ranger: 'training_bow_12h_bound', javelin: 'training_bow_12h_bound', mage: 'training_wand_12h_bound', healer: 'training_wand_12h_bound', grimoire: 'training_wand_12h_bound', spirit_blades: 'training_wand_12h_bound' }),
});

const WORK = ['fish', 'cook', 'eat', 'mine', 'craft', 'skill'], LAST = ['friend', 'clan'], ids = QUESTS.map((q) => q.id);
export const SERVER_ORDER = Object.freeze([...ids.filter((id) => !WORK.includes(id) && !LAST.includes(id)), ...WORK, ...LAST]);
