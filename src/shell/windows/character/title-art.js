// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/title-art.js — THE TITLES' BADGES (2026-12-06, art generation 2026-12-05 batch 47).
//
// One 32x32 pixel badge per title (src/data/titles.js TITLES), a thing of the creature it is earned from: a rat's tail, a wolf's fang, the
// Warden's horn, a broken crown, a goblin's pot lid, the grate key, the slag hammer, Krell's crown. Under assets/icons-bundle/pixel/titles/<title id>.png,
// PixelLab picks finished by tools/world-art/import-title-badges-2026-12-06.mjs; the Titles tab draws one beside each row.
// It lives with the tab, not in the art manifests every page loads (src/data/item-art.js), so the boot path does not grow for a window opened on
// need (tools/build-site.mjs SITE-10). The ids are listed here, not read from titles.js; tests/pixel-icons.mjs holds this list to exactly the
// titles, a file for each.
//
// PURE ESM. No DOM beyond the markup string it returns.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../../utils/dom.js';
import { glyphSvg } from '../../widgets/bits.js';

export const TITLE_DIR = 'assets/icons-bundle/pixel/titles/';
export const TITLE_ART = Object.freeze(['ratcatcher', 'wolfer', 'gamekeeper', 'knotcutter', 'potbreaker', 'grate_thief', 'cauldron_thief', 'krellsbane']);

/** A title's 32 px pixel badge at x2, or a crown glyph for a title this client has no art for (one the server added since). */
export function titleBadgeHtml(glyphs, id) {
  if (TITLE_ART.includes(id)) return '<img class="hh-icon" src="' + esc(TITLE_DIR + id + '.png') + '" alt="" width="32" height="32" decoding="async">';
  return '<span class="hh-icon is-glyph">' + glyphSvg(glyphs, 'uiCrown') + '</span>';
}
