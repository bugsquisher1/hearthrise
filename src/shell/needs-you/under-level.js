// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/under-level.js — NEEDS YOU, kind `under_level` (band: costs progress; D-2 rule 4: a new kind goes last in its band).
// The twin of ./outgrown.js for the other end of a band (Tyler 2026-12-18, watching an under-leveled four at Hask's Ford: "boring because they
// can't die"). Careful and Steady never die (CLAUDE.md §6): under a ground's entry the Danger scale sinks to where the party is safe and every
// blow of a hero whose gear and skill are far behind lands weaker (danger.js POWER.underKitSteps), so the hunt is quiet and pays little. Measured 2026-12-18 on the real engine (v1-climb,
// Hask's Ford, Steady mixed four, MID kits): Level 30 held under depth 1 at 0.46x the hours table, Level 36 0.63x, Level 45 1.22x.
// "{Name}: {n} Levels under {ground}" for the hero FAR_UNDER_LEVELS or more under the floor of the ground it hunts (the Hunts list's own
// "far under" line, hunt-list.js), the furthest under first, with "Go to {ground}" on the Hunts list's advice when that is a lower ground.
// Staying is allowed: the row is a nudge, and the button opens the advised ground's card.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { nameOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { huntName } from '../../session/party-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { dangerOf } from '../../session/danger-sections.js';
import { huntRows, adviceOf, pickOf, FAR_UNDER_LEVELS } from '../hunt-list.js';

export default Object.freeze({
  kind: 'under_level',
  rowOf(ctx) {
    const rows = huntRows(), under = [];
    for (const cs of ctx.peers()) {
      const lv = levelOf(cs), d = dangerOf(cs), h = huntOf(cs);
      const ground = (d && d.playing && d.playing.hunt) || (h && h.huntId) || null;
      const r = ground ? rows.find((x) => x.hunt === ground) : null;
      if (!lv || !r) continue;
      const gap = r.band[0] - lv.level;
      if (gap >= FAR_UNDER_LEVELS) under.push({ cs, r, gap });
    }
    if (!under.length) return null;
    under.sort((a, b) => b.gap - a.gap || a.cs.slot - b.cs.slot);
    const { cs, r, gap } = under[0];
    const a = adviceOf(cs, rows), to = pickOf(a), go = a && a.said && to && to.band[0] < r.band[0] ? to : null;
    return { text: t('away.needs_under', { count: gap, name: nameOf(cs) || t('away.your_hero'), ground: huntName(r.hunt) }),
      label: go ? t('summary.go_ground', { ground: go.name }) : '', go: 'ground', slot: cs.slot, hunt: go ? go.hunt : null };
  },
});
