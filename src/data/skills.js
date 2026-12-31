// ════════════════════════════════════════════════════════════════════════
// src/data/skills.js — THE SKILL LIST (docs/design/CORE_MODEL.md §1; Tyler
// 2026-10-14 / 2026-10-19).
//
// combat   Melee, Ranged, Magic, Defense: trained by use, NO cap
//          (src/core/xp.js skill curve). There is no Hitpoints, Attack or
//          Strength skill.
//
// INNER FLAME IS NOT A SKILL (lane/cloud-retire-flame-skill, 2026-12-05; docs/design/redesign/02-architecture.md 2b,
// 09-crafting.md 4.13 row 3 and 4.17 "the bridge", 21-flame-temper-imbue-loot.md 1.8 step 5). It is the company's flame
// (src/data/inner-flame.js): one a company, fed with Remains, its Level a long chase with no combat power in it. The old
// hero skill, its XP and the Great Hearth's fuel runs that trained it left together; nothing converts.
//
// THE TRADES ARE NOT SKILLS (the bench cut, lane/bench-cut-data 2026-11-28; docs/design/redesign/09-crafting.md 4.17).
// Mining, Woodcutting, Fishing, Farming, Cooking, Smithing, Crafting and Runecrafting left this list:
// a trade's Level is its company's (src/data/trades.js TRADES, the server's company_trade_xp), capped at
// 99, and every trade starts at Level 1 the day the cut lights. A hero's skills are the four above.
//
// LEVEL IS NOT A SKILL: it comes from kills only and lives in
// player_state.level_xp (src/core/xp.js charLevelFromXp), so no skill list,
// board or tooltip can draw it as one.
//
// Adding a row here gives a skill its Skills-window line, its hr_skills
// catalogue row (tools/gen-catalogues.mjs) and its 0-XP start on every new
// character (src/data/start-kit.js).
// tests/retired-flame-skill.mjs holds that `inner_flame` never comes back as a skill row.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { FIST_LINE } from './fists.js';
import { SPIRIT_BLADES } from './spirit-blades.js';

export const SKILLS_DEF = {
  melee: { name: 'Melee', icon: '⚔️', cat: 'combat' },
  ranged: { name: 'Ranged', icon: '🏹', cat: 'combat' },
  magic: { name: 'Magic', icon: '🔮', cat: 'combat' },
  defense: { name: 'Defense', icon: '🛡️', cat: 'combat' },
};

/* The uncapped skills: every `combat` row. A death costs each of them the same
   fraction of its progress toward its next level as the Level loses
   (src/data/hunt-sessions.js DEATH_XP_LOSS; never a level). */
export const COMBAT_SKILLS = Object.freeze(Object.keys(SKILLS_DEF).filter((id) => SKILLS_DEF[id].cat === 'combat'));

/* The skill a weapon family's damage trains and its accuracy and max hit read
   (CORE_MODEL.md §4). Magic is trained by mana spent, never by damage. */
export const FAMILY_SKILL = Object.freeze({ sword: 'melee', hammer: 'melee', axe: 'melee', ranged: 'ranged', magic: 'magic', neutral: 'melee',
  /* the wraps (src/data/fists.js): Melee, only while the fist sample is live */
  ...(FIST_LINE.live ? { [FIST_LINE.family]: 'melee' } : {}),
  /* Spirit Blades (src/data/spirit-blades.js): Magic, trained by what they cut as a front-row weapon is, only while they are live */
  ...(SPIRIT_BLADES.live ? { [SPIRIT_BLADES.key]: 'magic' } : {}) });
/* The families whose landed blows pay damage XP (magic pays per mana spent). A striking row that names its own skill trains that
   one instead (src/data/abilities.js ownHitSkill). */
export const DAMAGE_XP_FAMILIES = Object.freeze(['sword', 'hammer', 'axe', 'ranged', 'neutral', ...(FIST_LINE.live ? [FIST_LINE.family] : []), ...(SPIRIT_BLADES.live ? [SPIRIT_BLADES.key] : [])]);
