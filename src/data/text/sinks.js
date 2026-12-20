// ════════════════════════════════════════════════════════════════════════
// src/data/text/sinks.js — THE TRAIT REROLL'S AND THE PARTY GUIDE'S WORDS (src/shell/windows/inventory/reroll.js, 1368-trait-reroll.sql;
// src/shell/windows/party-guide.js, 1369-party-guide.sql).
//
// One row per line, read by t('sinks.<key>'). Labels in Tyler's voice (2026-11-14). Every number is the server's.
// ════════════════════════════════════════════════════════════════════════

export const SINKS_TEXT = Object.freeze({
  asking: 'Reading the price…',
  /* THE REROLL: the panel's head and line, its paid press, the offer's rows */
  reroll: 'Reroll',
  reroll_head: 'Reroll {trait}',
  reroll_shows: { one: 'See 1 other Trait of the same rank, then take it or keep yours.', other: 'See {count} other Traits of the same rank, then take one or keep yours.' },
  reroll_for: 'Reroll for {gold}',
  reroll_again: 'Reroll again for {gold}',
  reroll_ask: 'Pay {gold}? {trait} stays unless you take another.',
  reroll_ask_again: 'Pay {gold}? The Traits shown now are replaced.',
  rerolling: 'Rerolling…',
  reroll_pick: 'Take a new Trait or keep yours.',
  reroll_take: 'Take',
  reroll_keep: 'Keep',
  reroll_current: 'Yours now: {rule}',
  reroll_taking: 'Saving…',
  reroll_taken: '{trait} is on the piece now.',
  reroll_kept: 'You kept {trait}.',
  /* THE PARTY GUIDE: one guide a party for its next hunt, bought in shares by anyone in it */
  guide_head: 'Party guide',
  guide_rule: 'Hire one guide for the party\'s next hunt that drops Rares. Anyone here can add shares, up to {max}.',
  guide_tracker: 'Tracker',
  guide_drillmaster: 'Drillmaster',
  guide_luck: '+{pct}% Rare chance',
  guide_xp: '+{pct}% Level XP',
  guide_each: '{gain} a share',
  guide_now: '{gain} with {n} of {max} shares',
  guide_hire: 'Hire for {gold}',
  guide_share: 'Add a share for {gold}',
  guide_ask: 'Pay {gold}? You don\'t get it back if the party breaks up first.',
  guide_hiring: 'Paying…',
  guide_hired: 'The {guide} is hired.',
  guide_waiting: 'The {guide} joins your next hunt that drops Rares.',
  guide_out: 'The {guide} is out with your party.',
  guide_full: 'All shares bought',
  guide_paid: 'Paid by {list}',
  guide_paid_one: '{name} {n}',
});
