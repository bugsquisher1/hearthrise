// ════════════════════════════════════════════════════════════════════════
// src/data/text/sinks.js — THE TRAIT REROLL'S AND THE PARTY GUIDE'S WORDS (src/shell/windows/inventory/reroll.js, 1362-trait-reroll.sql;
// src/shell/windows/party-guide.js, 1363-party-guide.sql).
//
// One row per line, read by t('sinks.<key>'). Labels in Tyler's voice (2026-11-14). Every number is the server's.
// ════════════════════════════════════════════════════════════════════════

export const SINKS_TEXT = Object.freeze({
  asking: 'Reading the price…',
  /* THE REROLL: the panel's head and line, its paid press, the offer's rows */
  reroll: 'Reroll',
  reroll_head: 'Reroll Trait · {trait}',
  reroll_shows: { one: 'Shows 1 other Trait of the same rank', other: 'Shows {count} other Traits of the same rank' },
  reroll_choose: 'Take one or keep yours',
  reroll_dearer: 'Each reroll of this piece costs more',
  reroll_for: 'Reroll · {gold}',
  reroll_again: 'Reroll again · {gold}',
  reroll_ask: 'Pay {gold}? {trait} stays unless you take another.',
  reroll_ask_again: 'Pay {gold}? The Traits shown now are replaced.',
  rerolling: 'Rerolling…',
  reroll_pick: 'Take a new Trait or keep yours',
  reroll_take: 'Take',
  reroll_keep: 'Keep',
  reroll_current: 'Current Trait',
  reroll_taking: 'Saving…',
  reroll_taken: 'New Trait: {trait}',
  reroll_kept: '{trait} kept',
  /* THE PARTY GUIDE: one guide a party for its next hunt, bought in shares by anyone in it */
  guide_head: 'Party guide',
  guide_rule: 'Hire one for the next hunt that drops Rares · The first share picks which',
  guide_tracker: 'Tracker',
  guide_drillmaster: 'Drillmaster',
  guide_luck: '+{pct}% Rare chance for each hero',
  guide_xp: '+{pct}% Level XP for each hero',
  guide_each: '{gain} per share · Up to {max} shares',
  guide_now: '{gain} · {n} of {max} shares',
  guide_hire: 'Hire · {gold}',
  guide_share: 'Add a share · {gold}',
  guide_ask: 'Pay {gold}? Spent even if the party breaks up first.',
  guide_hiring: 'Paying…',
  guide_hired: '{guide} hired for the next hunt',
  guide_waiting: '{guide} hired · Comes on the next hunt that drops Rares',
  guide_out: '{guide} is out with the party',
  guide_full: 'All shares bought',
  guide_other: 'Another guide is hired',
  guide_paid: 'Shares: {list}',
  guide_paid_one: '{name} {n}',
});
