// ════════════════════════════════════════════════════════════════════════
// src/data/whats-new.js — THE "WHAT'S NEW" CARD, ONE ROW A RELEASE THAT HAS ONE (lane/wn-sh WN, 2026-11-26; 20-v030-the-roads.md band 5).
//
// The characters screen shows the newest row at or under the running version, once an ACCOUNT (src/app/whats-new.js): its seen mark is
// the card id in the account's coach reads (1039-account-coach.sql, server-held display state), so a reload or another device does not
// show it again, and a row a later release adds is a new card. Older rows are never shown once a newer one is out.
//   version  the release the card is for (semver)
//   card     its seen mark (^[a-z0-9_]{1,64}$, unique)
//   fresh    a text id shown first and only to a RETURNING account (made before the release: this release starts every hero fresh), or null
//   lead     a text id: the release in a few plain sentences
//   lines    text ids (src/data/text/share.js), one LABEL a feature ("Risk · Careful, Steady or Bold"), in order
//   since    the release's date (YYYY-MM-DD) "returning" is read against; null until the release sets it, and then the running build's own
//            date (src/build-info.js BUILD.date) stands in while the running version is this row's
//   forNew   true: a brand-new account sees the card too (without the fresh line)
//
// EVERY ROW'S forNew IS FALSE (designer, 2026-11-26 for 0.3.0; newcomer audit 2026-12-05 for 0.3.1, which said true): a brand-new account
// has nothing to compare against, and the first hour's coach teaches every line on the card as the player meets it (0.3.1's Talents, Traits,
// Temper and Imbue are Level 2 to 40 news on a Level 1 hero's first screen). So a card is for the accounts its release starts fresh.
// tests/whats-new.mjs WN-CARD holds the newest row to it. Set `since` at the release.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const WHATS_NEW = Object.freeze([
  Object.freeze({
    version: '0.3.0', card: 'whats_new_0_3_0',
    fresh: 'share.news_030_fresh', lead: 'share.news_030_lead',
    lines: Object.freeze(['share.news_030_risk', 'share.news_030_recruits', 'share.news_030_day']),
    since: '2026-12-05', forNew: false,
  }),
  Object.freeze({
    version: '0.3.1', card: 'whats_new_0_3_1',
    fresh: 'share.news_030_fresh', lead: 'share.news_031_lead',
    lines: Object.freeze(['share.news_031_talents', 'share.news_031_traits', 'share.news_031_carry', 'share.news_031_temper',
      'share.news_031_imbue', 'share.news_031_loot']),
    since: '2026-12-06', forNew: false,
  }),
  /* the open beta (Tyler 2026-12-19: after the Friday wipe the 0.3.1 card still said "Your heroes came with you"): for the accounts the wipe kept */
  Object.freeze({
    version: '0.3.25', card: 'whats_new_0_3_25',
    fresh: 'share.news_beta_fresh', lead: 'share.news_beta_lead',
    lines: Object.freeze(['share.news_030_recruits', 'share.news_beta_languages', 'share.news_beta_bugs']),
    since: '2026-12-19', forNew: false,
  }),
  /* the Christmas gift (Tyler 2026-12-25): accounts made by December 26 own all three, later ones through January 6 pick one (windows/gift.js) */
  Object.freeze({
    version: '0.3.50', card: 'whats_new_0_3_50',
    fresh: null, lead: 'share.news_xmas_lead',
    lines: Object.freeze(['share.news_xmas_all', 'share.news_xmas_one', 'share.news_xmas_weapons', 'share.news_xmas_where']),
    since: null, forNew: false,
  }),
]);

/** -1, 0 or 1 as semver `a` is under, at or over `b`. Pure. */
export function semverCmp(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1;
  return 0;
}
