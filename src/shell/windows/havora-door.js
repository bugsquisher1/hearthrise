// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/havora-door.js — THE HAVORA WINDOW'S DOOR (lane/qa11-small, tools/build-site.mjs SITE-10).
//
// The window (./havora/index.js, its Works tab ./havora/works.js) loads the first time it opens (../window-door.js), on the tab its press
// asked for. The square's own show of a powder, a round and the works is the world's (src/world/), never the window's.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderHavora = windowDoor('havora', new URL('./havora/index.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderHavora);
