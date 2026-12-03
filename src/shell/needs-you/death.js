// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/death.js — NEEDS YOU, kind `death` (band: costs progress). D-2 section 2.3 rank 3.
// A hero whose last hunt ended in its death and who stands with a Blessing missing (death-popup.js blessingsMissing, the server's
// Blessings section): "{Name} died · Death cost {xp} Level XP · No Blessing active" and "Bless" (the Shop's Services). The Level XP and the
// Blessing are the server's death row (character-sections.js deathLogOf; a death that used one says what it saved, QA pass 11 B); with none
// priced the line says only that it died.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { deathXp, anySkill } from '../../hunt-view/death-explain.js';
import { nameOf } from '../../session/item-sections.js';
import { huntOf, sessionModeOfHunt } from '../../session/hunt-sections.js';
import { deathLogOf } from '../../session/character-sections.js';
import { blessingsMissing, deathSeen, deathBlessingWords } from '../death-popup.js';

export default Object.freeze({
  kind: 'death',
  rowOf(ctx) {
    /* the larger loss first (D-2 rule 3) */
    const dead = [];
    for (const cs of ctx.peers()) {
      const h = huntOf(cs);
      if (!h || !h.ended || h.endReason !== 'died' || blessingsMissing(cs) !== true) continue;
      /* a run ground's end is no death (the Tower spits you out: session-modes.js deathLossPm 0; QA pass 7 "Wren died · Death cost 0") */
      if (sessionModeOfHunt(h.huntId).deathLossPm === 0) continue;
      /* read once (the popup's OK or the away card closed), it stops asking (QA pass 6: "Needs you" 27 h later) */
      if (deathSeen(cs, h.sessionId)) continue;
      const row = (deathLogOf(cs) || []).find((d) => d.session === h.sessionId) || null;
      /* the Level XP (the row's xpLost.level, the death card's): the row's `xp` sums the skills in too (QA pass 4) */
      dead.push({ cs, row, xp: row && row.xp !== null ? (/** @type {Record<string, number>} */ (row.xpLost)).level || 0 : null });
    }
    if (!dead.length) return null;
    dead.sort((a, b) => (b.xp || 0) - (a.xp || 0));
    const { cs, row, xp } = dead[0];
    const name = nameOf(cs) || t('away.your_hero');
    return { text: [xp !== null ? t('away.needs_death', { name, xp: deathXp(xp, anySkill(row.xpLost)) }) : t('away.needs_death_some', { name }), deathBlessingWords(row)].filter(Boolean).join(' · '),
      label: t('away.needs_bless'), go: 'bless', slot: cs.slot };
  },
});
