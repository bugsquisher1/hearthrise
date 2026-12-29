// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/daily-door.js — THE DAILY REWARD'S DOOR (the town's boot path, SITE-10): the window (./daily.js) and its stylesheet load the first time it opens
// (../window-door.js).
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';
import { lazySheet } from '../lazy-sheet.js';

const stamp = new URL(import.meta.url).search;
export const renderDaily = windowDoor('daily', new URL('./daily.js', import.meta.url).href + stamp, (m) => m.renderDaily,
  lazySheet(new URL('../../styles/daily.css', import.meta.url).href + stamp, 'daily'));
