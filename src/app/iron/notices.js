// ════════════════════════════════════════════════════════════════════════
// src/app/iron/notices.js — THE NOTICE BOARD ON THE HEARTH SQUARE (?ui=iron): the servers' state and the newest release's notes, as CHANGELOG.md
// holds them. The file is asked for on a press, never before. Display only.
//
//   openBoard(stage, servers)   the board
//   openNotes(stage)            the notes alone (hero select's View Patch Notes)
// The reading and the drawing are ../../shell/release-notes.js, which the game's own Patch Notes window shares.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { notesHtml, notesIn, notesOf, readNotes } from '../../shell/release-notes.js';
import { node, WAIT } from './parts.js';
import '../../data/text/late/entry.js';

export { notesOf, notesIn };

function fill(stage, box) { readNotes(stage.el.ownerDocument.baseURI).then((n) => { if (box.isConnected) box.innerHTML = notesHtml(n); }); }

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
