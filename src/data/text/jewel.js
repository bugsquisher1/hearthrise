// ════════════════════════════════════════════════════════════════════════
// src/data/text/jewel.js — THE JEWELER'S WORDS: the Hallmark step and the jewel reforge in the Work window
// (src/shell/windows/hallmark-pane.js) and the job a piece or gem is used in (src/shell/item-lore.js).
//
// One row per line, read by t('jewel.<key>'). Labels, not sentences (Tyler 2026-11-14). Every number in them is the server's,
// passed in: the gold, the level, the bars held, the day's counts. What the Hallmark rows said before the reforge still sits in
// the pane's code (tests/text-home.mjs ratchets it down); the reforge's words started here (lane/d-jewelry-sample, 2026-11-18).
// ════════════════════════════════════════════════════════════════════════

export const JEWEL_TEXT = Object.freeze({
  /* What stops a row, the first thing missing, in the server's order. */
  requires: 'Requires {skill} {need}, have {have}',
  limit_hallmark: 'You\'ve made all {limit} Hallmarks for today. More come at midnight UTC.',
  limit_reforge: 'You\'ve used all {limit} reforges for today. More come at midnight UTC.',
  bars_short: 'Needs {need} {bar} (you have {have})',
  gem_short: 'You need a {gem}. {where}The Weighhouse sells them too.',
  gold_short: 'Need {gold} more',
  /* What the hero holds of an input, bag and Storage together. */
  held: 'held {n}',
  held_storage: 'held {n}, {storage} in Storage',
  /* The section's lines. */
  day: 'Today: Hallmarks {hallmarks}/{limit}, reforges {reforges}/{limit}',
  reforge_head: 'Reforge',
  reforge_how: 'Reforge a Hallmarked piece with the next tier\'s bars and gem. It keeps both perks, with no roll and no chance to fail. Unequip the piece first.',
  /* One reforge row: what it becomes, the perks it keeps at the new size, what it takes. */
  reforge_name: '{from} → {to}',
  reforge_kept: 'Perks kept: {perks}',
  reforge_kept_worn: 'Perks kept: {perks}. You can wear it from Level {level}.',
  reforge_uses: 'Uses: the piece, {bar} x{bars} ({barHeld}), 1 {gem} ({gemHeld})',
  reforge_go: 'Reforge for {gold}',
  /* The confirmation. */
  reforge_ask: 'Reforge {from}?\nCost: {gold}, {bar} x{bars}, 1 {gem}\nResult: {to}, permanent',
  reforge_note: 'Perks kept: {perks}\nUses the piece, the bars and the gem\nResult: tradeable',
  hallmark_note: 'Uses the Fine piece and the gem\nResult: tradeable',
});
