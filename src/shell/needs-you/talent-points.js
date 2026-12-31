// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/talent-points.js — NEEDS YOU, kind `talent_points` (band: gains). A player who chose to place Talent Points by hand is never
// placed for (3603-first-return.sql), and seven of them waited unsaid at Level 9 (new player review, 2026-12-30). One row for the account: the hero
// with the most points waiting, by the rule its own icon has (../hero-todo.js), and a press that opens Talents. It spends nothing.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { nameOf } from '../../session/item-sections.js';
import { toPlace } from '../../session/talent-sections.js';

export default Object.freeze({
  kind: 'talent_points',
  rowOf(ctx) {
    const cs = [...ctx.peers()].sort((a, b) => toPlace(b) - toPlace(a))[0], count = cs && toPlace(cs);
    return count ? { text: t('away.needs_talents', { count, name: nameOf(cs) || t('away.your_hero') }), label: t('away.card_talent_open'), go: 'talents', slot: cs.slot } : null;
  },
});
