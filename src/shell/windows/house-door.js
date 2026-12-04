// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/house-door.js — THE HOUSE'S DOOR (lane/boot-doors2, the town's boot path, SITE-10).
//
// The window (./house.js with its training dummy and their intents) loads the first time it opens (../window-door.js). The hall's works have
// a door of their own (./house-works.js: the return card asks it too), and what the town says of a home reads src/session/home-sections.js.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderHouse = windowDoor('house', new URL('./house.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderHouse);
