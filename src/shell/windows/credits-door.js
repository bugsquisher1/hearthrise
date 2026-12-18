// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/credits-door.js — THE CREDITS WINDOW'S DOOR (the town's boot path, SITE-10).
//
// The window (./credits.js, with src/render/credits.js and src/data/credits.js) loads the first time it opens (../window-door.js).
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderCredits = windowDoor('credits', new URL('./credits.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderCredits);
