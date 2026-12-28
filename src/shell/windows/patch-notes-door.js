// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/patch-notes-door.js — THE PATCH NOTES WINDOW'S DOOR (the town's boot path, SITE-10): the window (./patch-notes.js) and the small
// windows' stylesheet load the first time it opens (../window-door.js).
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';
import { lazySheet } from '../lazy-sheet.js';

const stamp = new URL(import.meta.url).search;
export const renderPatchNotes = windowDoor('patch-notes', new URL('./patch-notes.js', import.meta.url).href + stamp, (m) => m.renderPatchNotes,
  lazySheet(new URL('../../styles/iron-small.css', import.meta.url).href + stamp, 'iron-small'));
