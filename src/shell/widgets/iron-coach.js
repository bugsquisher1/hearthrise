// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-coach.js — WHERE A TIP CARD'S SLOT STANDS ON THE NEW ACTION BAR (?ui=iron; owner 2026-12-22).
//
// Today's bar numbers its slots. The new one numbers none: food, drink and ammunition stand in Supplies. PURE: a selector out, nothing read or kept.
// ════════════════════════════════════════════════════════════════════════
const BAR = '[data-hs-widget="action-bar"] ';

export const barSays = Object.freeze({
  /** What the ring stands on for `card`: its slot's socket in Supplies (it opens every rule of it). */
  ring: (card) => [BAR + '.hi-sup[data-slots~="' + card.barSlot + '"]'],
});
