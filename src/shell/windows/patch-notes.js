// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/patch-notes.js — THE PATCH NOTES WINDOW (Menu > Patch Notes; week audit 101: they could be read on hero select only).
//
// The newest release's notes (../release-notes.js), read each time the window opens. Loaded the first time it opens (./patch-notes-door.js).
// ════════════════════════════════════════════════════════════════════════
import { notesHtml, readNotes } from '../release-notes.js';
import { t } from '../../render/player-text.js';

const ASKED = new WeakSet();   // the windows whose notes are on the way or drawn

export const renderPatchNotes = () => '<div class="hw-notes" tabindex="0"><p>' + t('controls.loading') + '</p></div>';
renderPatchNotes.patch = function patchNotes(body) {
  const box = body.querySelector('.hw-notes');
  if (!box || ASKED.has(box)) return;
  ASKED.add(box);
  readNotes(body.ownerDocument.baseURI).then((n) => { if (box.isConnected) box.innerHTML = notesHtml(n); });
};
renderPatchNotes.act = () => false;
