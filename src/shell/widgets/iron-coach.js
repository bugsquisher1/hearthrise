// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-coach.js — HOW A TIP CARD NAMES THE NEW ACTION BAR (?ui=iron; owner 2026-12-22).
//
// Today's bar numbers its slots and a tip says "slot 3". The new one numbers none: food, drink and ammunition stand in Supplies, an ability is
// named by itself and a free slot is any empty one. A tip's facts carry these words while that bar is drawn (launcher-coach.js coachFactsOf
// `grouped`), and src/data/hunt-tutorial.js asks them; the ring's selectors are the same bar's. PURE: words out, nothing read or kept.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { t } from '../../render/player-text.js';
import { ABILITIES } from '../../data/abilities.js';

const BAR = '[data-hs-widget="action-bar"] ';

export const barSays = Object.freeze({
  /** Where slot `s` (null: a free one) stands. */
  spot: (s) => (!s ? t('ironhud.coach_spot_empty') : s.type === 'ability' && ABILITIES[s.id] ? ABILITIES[s.id].n : t('ironhud.supplies')),
  /** The food's own rule. */
  rule: (pct) => t('ironhud.coach_cellar_rule', { pct }),
  /** Lower the percent `item` (and `other`) is used at. */
  foodWhen: (v) => t(v.other ? 'ironhud.coach_food_when_both' : 'ironhud.coach_food_when', v),
  /** Own food before the shop's: the shop's percent is `higher`, or stands `first`. */
  foodOrder: (v, higher, first) => t(higher && first ? 'ironhud.coach_food_order_both' : higher ? 'ironhud.coach_food_when' : 'ironhud.coach_food_order', v),
  /** Configure Action's list of abilities. */
  tab: () => t('ironhud.abilities'),
  juice: (item) => t('ironhud.coach_juice', { item }),
  /** What the ring stands on for `card`: the slot's socket in Supplies (it opens every rule of it), or for a free slot its group's Add Ability cell. */
  ring: (card) => [BAR + '.hi-sup[data-slots~="' + card.barSlot + '"]', BAR + '.hi-gp.is-' + (card.id === 'add_skill' ? 'r' : 'l') + ' .hb-slot.is-plus'],
});
