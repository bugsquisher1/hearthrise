// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/clan-door.js — THE CLAN'S DOOR (lane/boot-doors, the town's boot path, SITE-10).
//
// The window (./clan.js with its intents) loads the first time it opens (../window-door.js). The clan chat tab and the clan tag are the
// chat's own and need none of it.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderClan = windowDoor('clan', new URL('./clan.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderClan);
