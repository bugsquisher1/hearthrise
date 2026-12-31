// ════════════════════════════════════════════════════════════════════════
// src/shell/release-notes.js — THE NEWEST RELEASE'S NOTES, as CHANGELOG.md holds them and notes/<language>.md translates them. Asked for when a player
// opens them, never before. Drawn by the notice board and hero select (src/app/iron/notices.js) and by the Patch Notes window (./windows/patch-notes.js).
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { readServed } from '../session/server.js';
import { t } from '../render/player-text.js';
import { LANG, whenLocale } from '../data/lang.js';
import '../data/text/late/entry.js';

const FILE = 'CHANGELOG.md', THEIRS = 'notes/';
const HEAD = /^## v(\d+\.\d+\.\d+)\s+—\s+(\d{4}-\d{2}-\d{2})\s*(?:\((.+)\))?\s*$/m;

/** The newest release in `text`: { version, date, title, lines: [[bold, rest]] }, or null; a list's items are lines of their own. Pure. */
export function notesOf(text) {
  const m = HEAD.exec(String(text || ''));
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length), end = rest.search(/^## /m);
  const lines = (end < 0 ? rest : rest.slice(0, end)).split(/\n\s*\n|\n(?=- )/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).map((p) => {
    const b = /^\*\*(.+?)\*\*\s*(.*)$/.exec(p);
    return b ? [b[1], b[2]] : ['', p.replace(/^- /, '• ')];
  });
  return lines.length ? { version: m[1], date: m[2], title: m[3] || '', lines } : null;
}

/** The notes this player reads: the same release in their language, else the English. Pure. */
export function notesIn(english, theirs) {
  const n = notesOf(english), own = notesOf(theirs);
  return own && (!n || own.version === n.version) ? own : n;
}

/* a day as this player writes one; the file's date has no hour, so it is read as noon */
const dayOf = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(whenLocale(), { year: 'numeric', month: 'long', day: 'numeric' });
const plain = (s) => esc(s.replace(/\*\*/g, ''));
/** Those notes as markup: a change's bold line is its heading, its details a list under it; a line with neither stands alone. */
export function notesHtml(n) {
  if (!n) return '<p>' + esc(t('entry.notes_lost')) + '</p>';
  const item = ([b, r]) => !b && r.startsWith('• ');
  let h = '', listed = false;
  for (const line of n.lines) {
    const [b, r] = line, li = item(line);
    if (li !== listed) h += li ? '<ul>' : '</ul>';
    listed = li;
    h += li ? '<li>' + plain(r.slice(2)) + '</li>' : (b ? '<h3>' + esc(b) + '</h3>' : '') + (r ? '<p' + (b ? '' : ' class="is-alone"') + '>' + plain(r) + '</p>' : '');
  }
  return '<p class="id-release"><b>' + esc(n.title || 'v' + n.version) + '</b><span>v' + esc(n.version) + ', ' + esc(dayOf(n.date)) + '</span></p>' + h + (listed ? '</ul>' : '');
}
/** Read them, by the page's own address (`base`). */
export function readNotes(base) {
  const read = (file) => readServed(new URL(file, base).href);
  return Promise.all([read(FILE), LANG() === 'en' ? null : read(THEIRS + LANG() + '.md')]).then(([en, own]) => notesIn(en, own));
}
