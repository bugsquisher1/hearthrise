// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/small-iron/credits.js — CREDITS (?ui=iron; the owner's leftover screens, 2026-12-22): who made the icons, fonts and libraries, as rows.
//
// src/data/credits.js only, as src/render/credits.js draws the page elsewhere. The icons' license asks for the author, the source, the license and
// that they were changed: each has its row. A font's license opens its own published file. Drawn once.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import { iconCredits } from '../../../render/credits.js';
import { FONTS, FONT_LICENSE, ICON_LICENSE, ICON_SITE, LIBRARIES, MUSIC, NOTICES_FILE } from '../../../data/credits.js';
import { say } from '../../../data/lang.js';
import { IK } from '../../../render/iron-kit.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';

const link = (href, words) => '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(words) + '</a>';
const row = (label, html) => IK.row(label, html, { html: true });
/* one font or library: its name, its license at the end of the line, who made it under them */
const madeHtml = (href, name, version, license, by, more = '') => '<div class="sm-cr-made"' + more + '><p>' + link(href, name) + '<small>' + esc(version) + '</small><b>' + license + '</b></p><p>' + esc(by) + '</p></div>';

export const creditsBody = () => '<div class="sm sm-cr"><div class="sm-cr-page" tabindex="0"><p class="sm-cr-crest"><b>' + esc(t('annex.cr_game')) + '</b><span>' + esc(t('annex.cr_own')) + '</span></p>'
  + IK.sec(say('Icons')) + '<div class="sm-cr-two">' + iconCredits().map((a) => IK.row(a.name, a.count === 1 ? say('1 icon') : say('{n} icons', { n: a.count }))).join('') + '</div>'
  + row(t('annex.cr_source'), link(ICON_SITE, ICON_SITE.replace('https://', ''))) + row(t('annex.cr_license'), link(ICON_LICENSE.url, ICON_LICENSE.name)) + IK.row(t('annex.cr_changes'), t('annex.cr_recolored'))
  + IK.sec(say('Fonts')) + FONTS.map((f, i) => madeHtml(f.url, f.name, '', link(f.license, FONT_LICENSE), f.by, ' data-font="' + i + '"')).join('')
  + IK.sec(say('Music')) + MUSIC.map((m) => madeHtml(m.url, m.name, '', 'CC0', m.by)).join('')
  + IK.sec(say('Libraries')) + LIBRARIES.map((l) => madeHtml(l.url, l.name, l.version, esc(l.license), l.copyright)).join('')
  + '</div><div class="sm-foot"><p class="sm-said"></p><a class="hh-tool is-link" href="' + esc(NOTICES_FILE) + '" target="_blank" rel="noopener noreferrer">' + esc(t('annex.cr_full')) + '</a></div></div>';
