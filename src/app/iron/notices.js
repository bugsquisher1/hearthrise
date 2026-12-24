// ════════════════════════════════════════════════════════════════════════
// src/app/iron/notices.js — THE NOTICE BOARD ON THE HEARTH SQUARE (?ui=iron): the servers' state and the newest release's notes, as CHANGELOG.md
// holds them. The file is asked for on a press, never before. Display only.
//
//   openBoard(stage, servers)   the board
//   openNotes(stage)            the notes alone (hero select's View Patch Notes)
//   notesOf(text)               the newest release: { version, date, title, lines: [[bold, rest]] }, or null. Pure
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { readServed } from '../../session/server.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { whenLocale } from '../../data/lang.js';
import { node, WAIT } from './parts.js';
import '../../data/text/late/entry.js';

const FILE = 'CHANGELOG.md';
const HEAD = /^## v(\d+\.\d+\.\d+)\s+—\s+(\d{4}-\d{2}-\d{2})\s*(?:\((.+)\))?\s*$/m;

export function notesOf(text) {
  const m = HEAD.exec(String(text || ''));
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length), end = rest.search(/^## /m);
  const lines = (end < 0 ? rest : rest.slice(0, end)).split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).map((p) => {
    const b = /^\*\*(.+?)\*\*\s*(.*)$/.exec(p);
    return b ? [b[1], b[2]] : ['', p];
  });
  return lines.length ? { version: m[1], date: m[2], title: m[3] || '', lines } : null;
}

/* a day as this player writes one; the file's date has no hour, so it is read as noon */
const dayOf = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(whenLocale(), { year: 'numeric', month: 'long', day: 'numeric' });
function notesHtml(n) {
  if (!n) return '<p>' + esc(t('entry.notes_lost')) + '</p>';
  return '<p class="id-release"><b>' + esc(n.title || 'v' + n.version) + '</b><span>v' + esc(n.version) + ', ' + esc(dayOf(n.date)) + '</span></p>'
    + n.lines.map(([b, r]) => '<p>' + (b ? '<strong>' + esc(b) + '</strong> ' : '') + esc(r.replace(/\*\*/g, '')) + '</p>').join('');
}
function fill(stage, box) {
  readServed(new URL(FILE, stage.el.ownerDocument.baseURI).href).then((text) => { if (box.isConnected) box.innerHTML = notesHtml(notesOf(text)); });
}

export function openBoard(stage, servers) {
  const up = { on: t('entry.status_online'), soon: t('entry.status_online'), off: t('entry.status_offline') }[servers.kind] || t('entry.status_unknown');
  const work = servers.kind === 'soon' ? t('entry.in_time', { time: servers.left }) : servers.kind === 'off' && servers.notice ? t('entry.underway') : t('entry.none_scheduled');
  const body = node(stage.el.ownerDocument, '<div>' + IK.sec(t('entry.servers')) + IK.row(t('entry.status'), up) + IK.row(t('entry.maintenance'), work)
    + '<div class="id-gap"></div>' + IK.sec(t('entry.patch_notes')) + '<div data-id-notes>' + WAIT + '</div></div>');
  stage.over({ title: t('entry.board'), width: 560, height: 520, body });
  fill(stage, body.querySelector('[data-id-notes]'));
}

export function openNotes(stage) {
  const body = node(stage.el.ownerDocument, '<div>' + WAIT + '</div>');
  stage.over({ title: t('entry.patch_notes'), width: 820, height: 760, wide: true, body });
  fill(stage, body);
}
