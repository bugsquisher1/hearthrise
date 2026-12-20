// ════════════════════════════════════════════════════════════════════════
// src/shell/more.js — DETAILS: WHAT A WINDOW TUCKS AWAY (docs/DESIGN_STANDARDS.md §3 "One headline, one next step", Tyler 2026-12-19).
//
// A window shows its headline and its next step. What a player only sometimes wants sits in here, closed each time the window opens,
// behind one gold link that says Details everywhere. A warning that costs XP or gold never goes in. The fold is the browser's own
// <details>, so a repaint leaves it as the player left it; its words are patched in place as any others.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { prop } from '../render/paint.js';

/** The fold around `inner`. `cls` names it for its window's patch; `label` is said only where the fold answers one question ("How Depth works"). */
export const moreHtml = (inner, cls = '', label = t('controls.details')) => '<details class="hs-more' + (cls ? ' ' + cls : '') + '"><summary class="hh-tool is-link">'
  + esc(label) + '</summary><div class="hs-more-in">' + inner + '</div></details>';

/** No link over nothing: the fold goes while it has nothing to show. */
export const showMore = (el, any) => prop(el, 'hidden', !any);
