// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inspect-door.js — INSPECT'S DOOR (lane/boot-doors2, the town's boot path, SITE-10).
//
// The window (./inspect.js) loads the first time it opens (../window-door.js). The player menu's ask and its answer are src/social/inspect.js,
// so a look asked for while the window loads is there when it has come.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderInspect = windowDoor('inspect', new URL('./inspect.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderInspect);
