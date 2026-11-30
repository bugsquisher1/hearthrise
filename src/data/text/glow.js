// ════════════════════════════════════════════════════════════════════════
// src/data/text/glow.js — A HERO'S WEAPON GLOW, IN WORDS (the Character window's Glow row, src/shell/windows/character/glow-body.js;
//   12-targets 9.5a). One row per label, read by t('glow.<key>'). Every number is the server's (the `weapon_glow` section).
// ════════════════════════════════════════════════════════════════════════

export const GLOW_TEXT = Object.freeze({
  head: 'Weapon Glow',
  lead: 'Cosmetic only · Shows on any weapon',
  none: 'None',
  owned: 'Owned',
  worn: 'Equipped',
  next: 'Next · {name} · {price}',
  all: 'Every gold glow owned',
  short: 'Need {price} · You have {purse}',
  confirm: 'Buy {name}?',
  pay: 'Pay {price}',
  buying: 'Buying…',
  bought: '{name} bought',
  showing: 'Saving…',
  shown: 'Glow saved',
});
