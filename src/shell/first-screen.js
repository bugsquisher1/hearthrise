// ════════════════════════════════════════════════════════════════════════
// src/shell/first-screen.js — A NEW ACCOUNT'S SCREEN SHOWS WHAT ITS STEP NEEDS, AND GROWS (reviewed 2026-12-28: 47 buttons on the first town screen).
//
//   firstScreen(ctx, hunting)   writes <html data-later="chat tools ..."> (the parts not reached yet, src/session/quest-sections.js laterParts), which
//                               iron-hud.css and shell.css hide; true once, back in town after the last step, when Chat may open at its home
//
// Display only: every key, window and press works as before, and a control a card rings is never hidden. An account with no quests has no attribute.
// ════════════════════════════════════════════════════════════════════════
import { laterParts } from '../session/quest-sections.js';
import { growingParts } from '../session/hud-growth.js';
import { peersOf } from './settings-model.js';

let chatWaits = false;

export function firstScreen(ctx, hunting) {
  const parts = laterParts(peersOf(ctx)).concat(growingParts(peersOf(ctx))), root = ctx.doc.documentElement, now = parts.join(' ');
  if ((root.getAttribute('data-later') || '') !== now) { if (now) root.setAttribute('data-later', now); else root.removeAttribute('data-later'); }
  if (parts.includes('chat')) chatWaits = true;
  else if (chatWaits && !hunting) { chatWaits = false; return true; }
  return false;
}
