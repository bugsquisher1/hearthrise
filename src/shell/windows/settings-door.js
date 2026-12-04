// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-door.js — THE SETTINGS' DOOR (lane/boot-doors2, the town's boot path, SITE-10).
//
// The window (./settings.js) loads the first time it opens (../window-door.js), on the category its press asked for. What a setting reads
// and does is ../settings-model.js and the stores it names: the town has those, never the window.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderSettings = windowDoor('settings', new URL('./settings.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderSettings);
