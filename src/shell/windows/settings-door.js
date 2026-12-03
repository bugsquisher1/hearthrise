// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-door.js — THE SETTINGS' DOOR (lane/boot-doors2, the town's boot path, SITE-10).
//
// The window (./settings.js) loads the first time it opens (../window-door.js), on the category its press asked for. What a setting reads
// and does is ../settings-model.js and the stores it names: the town has those, never the window. The World's two name lists a setting
// offers are named here, so they stay in the data both halves of the page share and the site adds no chunk for them.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';
import '../../data/world/motion.js';
import '../../data/world/monster-names.js';

export const renderSettings = windowDoor('settings', new URL('./settings.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderSettings);
