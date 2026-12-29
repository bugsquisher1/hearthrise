// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-door.js — THE BURNING TOWER'S DOOR (lane/boot-doors, the town's boot path, SITE-10).
//
// The window (./tower.js with the Hearth Chest and the Catacombs) loads the first time it opens (../window-door.js), on the tab its press
// asked for: the Places menu's Hearth Chest, the Great Hearth, a climb's end card.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';
import { towerSheet } from '../lazy-sheet.js';

export const renderTower = windowDoor('tower', new URL('./tower.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderTower, towerSheet);
