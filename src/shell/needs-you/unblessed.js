// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/unblessed.js — NEEDS YOU, kind `unblessed` (band: costs progress; D-2 rule 4: a new kind goes last in its band).
// Playtest loop 6 (2026-12-20): the recruits hunted two hours with no Blessing, and only the hero on screen was ever asked. While a Blessing is
// FREE (the server's price 0, its `free_until`), every hero without one is counted in one line, and "Bless all" blesses them all from the card
// (../bless-all.js, the Services tab's own routine). A Blessing with a price stays the end card's and the Shop's. A hero whose death row (./death.js)
// already asks is not asked twice.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { nameOf, blessingsOf } from '../../session/item-sections.js';
import { heroesToBless } from '../bless-all.js';
import death from './death.js';

export default Object.freeze({
  kind: 'unblessed',
  rowOf(ctx) {
    const bare = heroesToBless(ctx.peers(), null).filter((h) => h.left.every((x) => x.price === 0));
    if (!bare.length || death.rowOf(ctx)) return null;
    const { cs } = bare[0], b = blessingsOf(cs);
    return { text: t('away.needs_unblessed', { count: bare.length, name: nameOf(cs) || t('away.your_hero'), level: b && b.freeUntil !== null ? b.freeUntil : '' }),
      label: t('away.needs_bless_all', { count: bare.length }), go: 'bless_all', slot: cs.slot };
  },
});
