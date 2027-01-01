// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-words.js — THE INVENTORY'S WORDS UNDER ?ui=iron (owner's language brief, 2026-12-22 02:35Z).
//
// The parts both drawings share (the grid, the doll, an item's menu) say today's words with the switch off and the brief's with it on:
// Loot Rules for the loot plan, Apply Loot Rules for Dispatch Loot, title case on every press. `tw(key, vars)` is `t` with that one swap.
// When the switch becomes the game, these words move into the plain keys and this file goes.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../../render/player-text.js';
import { uiIron } from '../../../render/ui-skin.js';
import { roleOfSet, styleWords } from '../../bag-model.js';
import { roleName } from '../../role-name.js';
import { itemName } from '../../widgets/bits.js';

/** today's key → the word the new interface says */
export const IRON_WORDS = Object.freeze({
  'controls.dispatch_loot': 'bag.iv_rules_apply',
  'satchel.dispatching_loot': 'bag.iv_rules_applying',
  'satchel.dispatch_loot_stores_and_sells_by_plan': 'bag.iv_rules_note',
  'satchel.deposits_every_stack_planned_deposit': 'bag.iv_rules_tip',
  'shop.dispatch_none_set': 'bag.iv_rules_none',
  'satchel.loot_plan': 'bag.iv_rule',
  'bag.loot_plan': 'bag.iv_rule',
  'panes.loot_plan': 'bag.iv_rule',
  'satchel.saving_the_loot_plan': 'bag.iv_rule_saving',
  'satchel.loading_loot_plans': 'bag.iv_rules_loading',
  'bag.plans_loading': 'bag.iv_rules_loading',
  'controls.sell_now': 'bag.iv_sell',
  'controls.sell_selected': 'bag.iv_sell_selected',
  'controls.list_on_market': 'bag.iv_market',
  'satchel.advanced_view': 'bag.iv_advanced',
  'satchel.active_effects': 'bag.iv_effects',
  'satchel.worn_set': 'bag.iv_worn_set',
  'satchel.no_food_or_drink_effects_right_now': 'bag.iv_effects_none',
  'satchel.saving_dont_pick_it_up': 'bag.iv_rule_saving',
  /* what a press did, said one way: Deposited…, Sold for…, Given to… */
  'bag.piece_given_to': 'bag.iv_given_to',
});

/** Is the new interface drawn? */
export const ironOn = () => typeof document !== 'undefined' && uiIron(document);
export const tw = (key, vars) => t((ironOn() && IRON_WORDS[key]) || key, vars);

/** What a press of Equip changed about how the hero fights, or null with the same role (bag-model.js styleWords). No loadout is named: an equip in
    town saves none (1794-setup-keeps-gear.sql), and Loadouts marks Unsaved Gear. Nor the Action Bar: a saved one keeps its abilities whatever is worn
    (1179-saved-bar-untouched.sql). `eq`: the worn set, `ops`: the delta. */
export function equipWords(eq, ops) {
  const said = styleWords(eq, ops);
  if (!said || !ironOn()) return said;
  return t('bag.iv_role_now', { role: roleName(roleOfSet({ ...eq, ...ops })), loaded: ops.ammo ? t('shell.loaded', { item: itemName(ops.ammo) }) : '' });
}

/** Where a lock's or a Loot Rule's answer is said (actions.js send `at`): in Item Details while it stands (shut, on the bag's line: item-facts.js). On the
    bag's line it covered two rows, the one just pressed among them. Phones keep the window's line. */
export const atItem = () => (ironOn() ? 'item' : null);
