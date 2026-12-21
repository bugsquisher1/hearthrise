// ════════════════════════════════════════════════════════════════════════
// src/data/text/carry.js — CARRY OVER'S WORDS (src/shell/windows/inventory/carry.js; 1144-carry-over.sql, 1379-carry-ranks.sql;
// docs/design/redesign/carry-and-traits-ui.md section 1.4).
//
// One row per line, read by t('carry.<key>'): one headline, one sentence for the one thing in the way. Every number is the server's.
// ════════════════════════════════════════════════════════════════════════

export const CARRY_TEXT = Object.freeze({
  /* the page's headline: {traits} are Trait names */
  lead: 'Move {traits} onto another piece.',
  lead_none: 'No eligible item for {traits}.',
  lead_done: '{base} now has {traits}.',
  none_help: 'Requires an item for the same slot, of the same tier or higher, with no Trait, in Inventory or Storage.',
  book: 'Help',
  /* the two pieces, and each Trait as it will be */
  old: 'Destroyed',
  from_bag: 'From Inventory',
  from_storage: 'From Storage',
  up: 'It was {was}.',
  next: 'Rank {rank} needs Item Level {level} or higher.',
  rank_aria: 'Rank {rank} of 3',
  rank_up_aria: 'Rank {rank} of 3, up from rank {from}',
  /* the pieces to choose from */
  onto: 'Target Item',
  row_parts: 'Not enough parts',
  row_gold: 'Not enough gold',
  cant: { one: '1 piece can\'t take it', other: '{count} pieces can\'t take it' },
  cant_lower: 'Lower tier than {name}',
  /* the price and the press */
  parts: 'Parts',
  parts_of: '{need} from {ground}',
  parts_have: '(Owned: {have})',
  work: 'Work',
  work_left: '({left} left today)',
  pay: 'Carry Over for {gold}',
  ask: '{name} will be destroyed. Press again to confirm.',
  asking: 'Loading price…',
  short_parts: { one: 'Requires 1 more part.', other: 'Requires {count} more parts.' },
  short_go: 'Source: {ground}',
  short_gold: 'Requires {gold} more.',
  no_work: 'Daily Work Limit Reached',
});
