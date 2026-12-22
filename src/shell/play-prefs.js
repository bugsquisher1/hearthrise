// ════════════════════════════════════════════════════════════════════════
// src/shell/play-prefs.js — THE PLAYER'S DISPLAY SETTINGS THE WHOLE PAGE OBEYS, WRITTEN ON <html>.
//
// The window opacity (./panel-alpha.js) and the picks of src/data/play-switches.js that a stylesheet or the World's canvas reads: each an attribute
// the tokens answer (src/styles/tokens.css), gone while the setting is its default, so a player who never picked has the page as it was. The
// World reads its tokens again when one changes (src/world/world-boot.js). The shell calls this on every repaint; it writes only a change.
// ════════════════════════════════════════════════════════════════════════
import { FLASH, MARK_COLOR, TEXT_SIZE } from '../data/play-switches.js';
import { switchOn, switchWord } from '../session/player-switch.js';
import { attr } from '../render/paint.js';
import { applyPanelAlpha, clearPanelAlpha } from './panel-alpha.js';

const WORDS = Object.freeze([['data-text-size', TEXT_SIZE], ['data-marks', MARK_COLOR]]);

/** Write the picks of the heroes this account has open. */
export function applyPlayPrefs(ctx) {
  const root = ctx.doc.documentElement, heroes = ctx.peers();
  applyPanelAlpha(ctx.doc, ctx.character);
  for (const [name, sw] of WORDS) { const p = switchWord(heroes, sw), v = p ? p.v : sw.initial; attr(root, name, v === sw.initial ? null : v); }
  attr(root, 'data-flash', switchOn(heroes, FLASH) ? null : 'off');
}

/** The page as no setting left it (the World pane is going). */
export function clearPlayPrefs(doc) {
  clearPanelAlpha(doc);
  for (const [name] of WORDS) attr(doc.documentElement, name, null);
  attr(doc.documentElement, 'data-flash', null);
}
