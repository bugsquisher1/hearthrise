// ════════════════════════════════════════════════════════════════════════
// src/data/text/phone.js — THE PHONE SCREENS' OWN WORDS (the new phone look, src/render/phone-look.js; src/shell/widgets/phone-*.js),
// read by t('phone.<key>') and brought by ./late/phone.js with those files, so no other page carries them. What another
// screen already says is read from that screen's words. Labels, not sentences (HEARTHRISE-LANGUAGE-GUIDE.md).
// ════════════════════════════════════════════════════════════════════════
export const PHONE_TEXT = Object.freeze({
  /* the box over the bottom: what the hero does, and the report that waits */
  train: 'Train',
  open_report: 'Open Report',
  seals: { one: '1 Unopened Seal', other: '{count} Unopened Seals' },
  low_health: 'Low Health',
  xp_to: '{xp} XP to {level}',
  keep_training: 'Keep Training',
  /* a lesson about another hero: the four stand at the bottom here, where a computer has tabs at the top or a Party list */
  talents_hero: '{name} has Talent Points to spend. Select **{name}** at the bottom of the screen.',
  bar_hero: 'This party has a hero with one ability. Select **{name}** at the bottom of the screen to add a second.',
  gear_wear: '**{press}** puts it on your hero.',
});
