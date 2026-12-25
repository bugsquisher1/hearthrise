// ════════════════════════════════════════════════════════════════════════
// src/render/credits.js — THE CREDITS PAGE'S TEXT (audit 2026-12-17 launch #9, #23: the icons are CC BY 3.0, so the game must credit
// their authors where a player can read it).
//
// One body, drawn from src/data/credits.js only, shown in two places: the Credits window (src/shell/windows/credits.js, Settings > Help)
// and the sign-in screen's reader (src/app/legal-reader.js). Neither carries it on the boot path: each imports this file by URL when
// it is opened (SITE-10).
//   iconCredits(sources)   the authors whose icons the atlas uses, most icons first: [{ id, name, count, url }]
//   creditsHtml()          the page; the files it links (the fonts' licenses, the notices file) are the site's own, relative to play.html
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { say, joinWords } from '../data/lang.js';
import { GLYPH_SOURCES, ICON_AUTHORS, ICON_LICENSE, ICON_SITE, FONTS, FONT_LICENSE, LIBRARIES, MUSIC, NOTICES_FILE } from '../data/credits.js';

/** Every author the atlas draws from, with how many distinct icons of theirs it uses. */
export function iconCredits(sources = GLYPH_SOURCES) {
  const icons = new Map();   // author -> Set of icon names
  for (const src of Object.values(sources)) {
    const [author, name] = String(src).split('/');
    if (!icons.has(author)) icons.set(author, new Set());
    icons.get(author).add(name);
  }
  return [...icons].map(([id, names]) => ({ id, name: ICON_AUTHORS[id] || id, count: names.size, url: ICON_SITE + '/' })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const link = (href, words) => '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(words) + '</a>';

/** The page, as HTML. */
export function creditsHtml() {
  const at = (path) => path;
  const authors = iconCredits();
  const names = authors.map((a) => a.name);
  const who = joinWords(names);
  return '<div class="credits" data-credits>'
    + '<h2>' + say('Icons') + '</h2>'
    + '<p>' + say('Icons made by {who}. Available on {site} under {license}. Recolored for the game.', { who: esc(who), site: link(ICON_SITE, 'game-icons.net'), license: link(ICON_LICENSE.url, ICON_LICENSE.name) }) + '</p>'
    + '<ul class="credits-list">' + authors.map((a) => '<li><span class="credits-name">' + esc(a.name) + '</span><span class="credits-note">'
      + (a.count === 1 ? say('1 icon') : say('{n} icons', { n: a.count })) + '</span></li>').join('') + '</ul>'
    + '<h2>' + say('Fonts') + '</h2>'
    + '<ul class="credits-list">' + FONTS.map((f) => '<li><span class="credits-name">' + link(f.url, f.name) + '</span><span class="credits-note">'
      + esc(f.by) + ', ' + link(at(f.license), FONT_LICENSE) + '</span></li>').join('') + '</ul>'
    + '<h2>' + say('Music') + '</h2>'
    + '<ul class="credits-list">' + MUSIC.map((m) => '<li><span class="credits-name">' + link(m.url, m.name) + '</span><span class="credits-note">' + esc(m.by) + '</span></li>').join('') + '</ul>'
    + '<h2>' + say('Libraries') + '</h2>'
    + '<ul class="credits-list">' + LIBRARIES.map((l) => '<li><span class="credits-name">' + link(l.url, l.name + (l.version ? ' ' + l.version : '')) + '</span><span class="credits-note">'
      + esc(l.license) + '. ' + esc(l.copyright) + '</span></li>').join('') + '</ul>'
    + '<p>' + link(at(NOTICES_FILE), say('Full license texts')) + '</p>'
    + '<h2>Hearthrise</h2>'
    + '<p>' + say('The world art and every other icon are made for Hearthrise. The sounds are cut from public domain recordings.') + '</p>'
    + '</div>';
}
