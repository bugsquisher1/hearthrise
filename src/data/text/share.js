// ════════════════════════════════════════════════════════════════════════
// src/data/text/share.js — SHARE PLAN'S WORDS AND THE WHAT'S NEW CARD'S (lane/wn-sh, 2026-11-26).
//
// One row per label, read by t('share.<key>'). The Share plan window (src/shell/windows/plan-share.js) speaks in LABELS, not
// sentences (Tyler 2026-11-14): "Ground: Muster Barrows", "Code damaged". The plan lines' values are the return card's own words
// (src/data/text/away.js line_*), and the stance's the Hunts window's (hunts.stance_*), so one choice reads the same everywhere.
//
// THE WHAT'S NEW CARD (src/app/whats-new.js, rows in src/data/whats-new.js): its fresh line and its lead are the one place here written
// as sentences, in Tyler's plain voice (no semicolons, em dashes or colon-joined clauses; American spelling). Its feature lines are
// labels: the glossary word the game uses, then what it means to the player (designer, lane/designer-text-1126, 2026-11-26).
// ════════════════════════════════════════════════════════════════════════

export const SHARE_TEXT = Object.freeze({
  /* the window's two halves */
  head_yours: 'Share Code',
  head_paste: 'Import Code',
  none: 'Nothing to share yet',
  copy: 'Copy',
  copied: 'Copied',
  copy_failed: 'Select the code to copy it',
  read: 'Load Code',
  use: 'Apply Plan',
  using: 'Saving…',
  used: Object.freeze({ one: '1 change saved', other: '{count} changes saved' }),
  nothing: 'No changes',
  /* the editor's rows: a part, what the code holds, and the hero's own beside it */
  part_ground: 'Ground',
  part_limit: 'Depth Limit',
  part_wear_upgrades: 'Equip Upgrades',
  part_if_one_falls: 'When Stamina or Supplies Run Out',
  part_build: 'Talents',
  build_points: Object.freeze({ one: '1 point', other: '{count} points' }),
  build_past: 'Above Hero Level',
  now: 'Current: {value}',
  now_none: 'Current: None',
  /* why a row is not sent */
  state_same: 'Same',
  state_kept: 'Saved',
  state_closed: 'Locked',
  state_no_ground: 'Requires a Hunting Ground',
  state_unread: 'Loading…',
  /* a pasted code that is refused (src/core/plan-code.js CODE_ERRORS) */
  err_code_empty: 'Paste a code first',
  err_code_long: 'Code too long',
  err_code_bad: 'Not a plan code',
  err_code_version: 'Code from another version',
  err_code_damaged: 'Code damaged',
  err_unknown_ground: 'Unknown ground',
  err_unknown_limit: 'Unknown Depth Limit',
  err_unknown_talent: 'Unknown talent',
  err_bad_build: 'Invalid build',

  /* THE WHAT'S NEW CARD: the fresh line (a returning account only), the lead, then one label a feature */
  news_head: 'New in {version}',
  news_got_it: 'Got it',
  news_030_fresh: 'Your heroes came with you into this version. Hunts, gear and prices work differently now, so look over each hero before you hunt.',
  news_030_lead: 'Hunts now run on Risk. Three recruits join your company, and your heroes work trades between hunts.',
  news_030_risk: 'Risk: Careful, Steady or Bold, and only Bold is deadly',
  news_030_recruits: 'Recruits: 3 more heroes join at Level 5',
  news_030_day: 'Hunting day: 12 hours, plus hunting blocks from the Shop',
  news_031_lead: 'Talent Trees are open. Your heroes earn talent points, Rares drop with Traits, and your gear can be tempered and imbued.',
  news_031_talents: 'Talents: 1 point every Level from Level 2',
  news_031_traits: 'Traits: Rares drop with a Trait',
  news_031_carry: 'Trait Transfer: move a Trait to better gear',
  news_031_temper: 'Temper: in the Shop under Services, from Level 40',
  news_031_imbue: 'Imbue: your worn weapon, body armor and helmet',
  news_031_loot: 'Loot: each hero rolls its own drops',
  /* the open beta's card, after the wipe of 2026-12-18 */
  news_beta_fresh: 'All heroes were reset for the open beta. Accounts were kept.',
  news_beta_lead: 'Everyone starts at Level 1 with a cellar full of rats. Nobody wiped the rats.',
  news_beta_languages: 'Languages: English, Português and Polski',
  news_beta_bugs: 'Bugs: report one in Settings, under Help',
  /* the Christmas gift's card (Tyler 2026-12-25: three free skins; 2026-12-26: accounts made by then own all three) */
  news_xmas_lead: 'Merry Christmas! Santa, Krampus and Snowman are free skins, yours for good.',
  news_xmas_all: 'All three: accounts created by December 26',
  news_xmas_one: 'Choose one: accounts created December 27 to January 6',
  news_xmas_weapons: 'Weapons: each skin works with every weapon type',
  news_xmas_where: 'Equip: in Character under Outfit, on each hero separately',
  months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
});
