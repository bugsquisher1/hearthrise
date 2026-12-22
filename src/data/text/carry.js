// ════════════════════════════════════════════════════════════════════════
// src/data/text/carry.js — CARRY OVER'S WORDS (src/shell/windows/inventory/carry.js; 1144-carry-over.sql, 1379-carry-ranks.sql;
// docs/design/redesign/carry-and-traits-ui.md section 1.4).
//
// One row per line, read by t('carry.<key>'): one headline, one sentence for the one thing in the way. Every number is the server's.
// ════════════════════════════════════════════════════════════════════════

export const CARRY_TEXT = Object.freeze({
  /* the page's headline: {traits} are Trait names */
  lead: 'Move {traits} onto another piece.',
  lead_none: 'You have no piece to move {traits} onto.',
  lead_done: 'Your {base} now has {traits}.',
  none_help: 'Any piece for the same slot works if it has no Trait and is the same tier or higher. It can be in your bag or Storage.',
  book: 'How it works',
  /* the two pieces, and each Trait as it will be */
  old: 'You lose it',
  from_bag: 'From your bag',
  from_storage: 'From Storage',
  up: 'It was {was}.',
  next: 'Rank {rank} needs Item Level {level} or higher.',
  rank_aria: 'Rank {rank} of 3',
  rank_up_aria: 'Rank {rank} of 3, up from rank {from}',
  /* the pieces to choose from */
  onto: 'Carry onto',
  row_parts: 'Short of parts',
  row_gold: 'Not enough gold',
  cant: { one: '1 piece can\'t take it', other: '{count} pieces can\'t take it' },
  cant_lower: 'Lower tier than {name}',
  /* the price and the press */
  parts: 'Parts',
  parts_of: '{need} from {ground}',
  parts_have: '(you have {have})',
  work: 'Work',
  work_left: '({left} left today)',
  pay: 'Carry over · {gold}',
  ask: 'This destroys your {name}. Press again to carry over.',
  asking: 'Reading the price…',
  short_parts: { one: 'You need 1 more part.', other: 'You need {count} more parts.' },
  short_go: 'Find them in {ground}',
  short_gold: 'You need {gold} more.',
  no_work: 'Your hero has used up today\'s Work.',
});
