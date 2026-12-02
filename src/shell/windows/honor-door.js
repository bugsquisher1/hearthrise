// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/honor-door.js — THE LEADERBOARDS' DOOR (lane/qa10-confirm, the town's boot path, SITE-10).
//
// The window's row (src/data/shell-windows.js `honor`) and this small door ship to everyone; the roll itself (./honor.js, with its
// session reader) loads the first time the window opens (../window-door.js): a player who never opens it never fetches it.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderHonor = windowDoor('honor', new URL('./honor.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderHonor);
