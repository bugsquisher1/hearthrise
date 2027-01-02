// ════════════════════════════════════════════════════════════════════════
// src/data/text/phone.js — THE PHONE SCREENS' OWN WORDS (the new phone look, src/render/phone-look.js; src/shell/widgets/phone-*.js),
// read by t('phone.<key>') and brought by ./late/phone.js with those files, so no other page carries them. What another
// screen already says is read from that screen's words. Labels, not sentences (HEARTHRISE-LANGUAGE-GUIDE.md).
// ════════════════════════════════════════════════════════════════════════
export const PHONE_TEXT = Object.freeze({
  /* the box over the bottom: what the hero does, and the report that waits */
  train: 'Train',
  open_report: 'Open Report',
  seals: { one: '1 Unopened Rare', other: '{count} Unopened Rares' },
  low_health: 'Low Health',
  xp_to: '{xp} XP to {level}',
  keep_training: 'Keep Training',
});
