// tools/real-parties/changes/more-skill.mjs — every hero's combat skills stand SKILL levels higher than they are (SKILL=10 node tools/real-parties/run.mjs …).
const UP = Number(process.env.SKILL || 10);
let XP = null;
export default {
  async setup({ load }) { XP = await load('src/core/xp.js'); },
  member(m) { for (const k of ['melee', 'ranged', 'magic', 'defense']) if (m.skills[k] > 0) m.skills[k] = Math.ceil(XP.skillXpForLevel(k, XP.skillLevelFromXp(k, m.skills[k]) + UP)); },
};
