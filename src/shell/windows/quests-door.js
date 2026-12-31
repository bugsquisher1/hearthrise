// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/quests-door.js — THE QUESTS WINDOW'S DOOR (the town's boot path, SITE-10): the window (./quests.js) and the small windows' stylesheet load
// the first time it opens (../window-door.js).
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';
import { lazySheet } from '../lazy-sheet.js';

const stamp = new URL(import.meta.url).search;
export const renderQuests = windowDoor('quests', new URL('./quests.js', import.meta.url).href + stamp, (m) => m.renderQuests,
  lazySheet(new URL('../../styles/iron-small.css', import.meta.url).href + stamp, 'iron-small'));
