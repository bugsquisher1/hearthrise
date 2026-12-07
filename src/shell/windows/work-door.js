// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-door.js — THE WORK WINDOW'S DOOR (the boot path, SITE-10).
//
// The window (./work.js with its Jobs board, categories and "Why do this?" help) and the board's stylesheet (src/styles/work.css) load
// the first time it opens (../window-door.js, ../lazy-sheet.js), so neither the sign-in screen nor the town carries them.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';
import { lazySheet } from '../lazy-sheet.js';

const stamp = new URL(import.meta.url).search;
export const renderWork = windowDoor('skills-trade', new URL('./work.js', import.meta.url).href + stamp, (m) => m.renderWork,
  lazySheet(new URL('../../styles/work.css', import.meta.url).href + stamp, 'work'));
