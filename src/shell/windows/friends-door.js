// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/friends-door.js — THE FRIENDS' DOOR (lane/boot-doors2, the town's boot path, SITE-10).
//
// The window (./friends.js with the block list) loads the first time it opens (../window-door.js). Who is on, the asks and the blocks are the
// account's stores (src/social/), which chat and the menus read without the window.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderFriends = windowDoor('friends', new URL('./friends.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderFriends);
