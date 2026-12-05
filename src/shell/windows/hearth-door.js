// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hearth-door.js — THE HEARTH PANEL'S DOOR (lane/cloud-company-flame; the town's boot path, SITE-10).
//
// The window's row (src/data/shell-windows.js `hearth`) and this small door ship to everyone; the panel itself (./hearth.js, with its
// session reader and its two presses) loads the first time the window opens (../window-door.js).
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderHearth = windowDoor('hearth', new URL('./hearth.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderHearth);
