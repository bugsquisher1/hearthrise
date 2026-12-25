// ════════════════════════════════════════════════════════════════════════
// src/shell/hero-title.js — WHOSE SETTINGS A WINDOW HOLDS (played 2026-12-24).
//
// Training, Loadouts, Configure Action, Talents, Character and the Shop's Spare Gear act on ONE hero, the one on screen, and none said which: with a party of four
// the player trained, or sold for, the wrong one. Their heading names the hero while the account has more than one; alone, the name says nothing.
// ════════════════════════════════════════════════════════════════════════
import { nameOf } from '../session/item-sections.js';

/** `words` with the hero on screen after it ("Training · Aldric"), or `words` alone for an account of one hero. */
export function heroTitle(ctx, words) {
  const name = ctx && ctx.character && ctx.peers && ctx.peers().length > 1 ? nameOf(ctx.character) : '';
  return name ? words + ' · ' + name : words;
}
