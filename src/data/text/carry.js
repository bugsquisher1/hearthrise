// ════════════════════════════════════════════════════════════════════════
// src/data/text/carry.js — MOVE TRAIT'S WORDS (Carry Over until 2026-12-28) (src/shell/windows/inventory/carry.js; 1144-carry-over.sql, 1379-carry-ranks.sql;
// docs/design/redesign/carry-and-traits-ui.md section 1.4).
//
// One row per line, read by t('carry.<key>'): one headline, one sentence for the one thing in the way. Every number is the server's.
// ════════════════════════════════════════════════════════════════════════

export const CARRY_TEXT = Object.freeze({
  /* the page's headline ({count} Traits); {traits} are Trait names */
  lead: Object.freeze({ one: 'Keeps the Trait and destroys the old item', other: 'Keeps both Traits and destroys the old item' }),
  lead_none: 'No Item Can Take {traits}',
  lead_done: '{traits} moved to {base}.',
  none_help: 'Requires an item for the same slot with no Trait and the same tier or higher, in the Inventory or Storage.',
  book: 'View in Book',
  /* the two pieces, and each Trait as it will be */
  old: 'Will Be Destroyed',
  from_bag: 'Inventory',
  from_storage: 'Storage',
  up: 'Was {was}',
  next: 'Rank {rank} requires Item Level {level}+',
  rank_aria: 'Rank {rank} of 3',
  rank_up_aria: 'Rank {rank} of 3, up from rank {from}',
  /* the pieces to choose from */
  onto: 'Target Item',
  pick: 'Select an Item',
  next_item: 'Next Upgrade',
  next_item_v: '{item}, Level {level}',
  other_weapons: 'Other Weapon Types ({n})',
  other_types: 'Other Armor Types ({n})',
  row_parts: 'Not Enough Parts',
  row_gold: 'Not Enough Gold',
  cant: Object.freeze({ one: '1 Incompatible Item', other: '{count} Incompatible Items' }),
  cant_lower: 'Lower Tier than {name}',
  /* the price and the press */
  price: 'Price',
  parts: 'Parts',
  parts_of: '{need} from {ground}',
  parts_have: '({have} owned)',
  work: 'Work',
  work_left: '({left} left today)',
  pay: 'Move Trait — {gold}',
  ask: 'Destroys {name}. Press again to confirm.',
  asking: 'Loading price…',
  short_parts: Object.freeze({ one: '1 more part required.', other: '{count} more parts required.' }),
  short_go: 'Source: {ground}',
  short_gold: '{gold} more required.',
  no_work: 'Daily Work limit reached.',
  /* a Signature's upgrade (inventory/upgrade.js): {name} is the Signature, {kind} its type (item-facts.js typeWords) */
  sig_none: 'No Item to Use',
  sig_none_help: 'Item Type: {kind}. Requires an item above Item Level {level} with no Trait, in the Inventory or Storage.',
  sig_onto: 'Item Consumed',
  sig_effect: 'Signature Effect',
  sig_same: 'Unchanged',
  sig_cost: 'Cost',
  sig_have: '({have} owned)',
  sig_pay: 'Upgrade — {gold}',
  sig_done: '{name} is now Item Level {level}.',
});
