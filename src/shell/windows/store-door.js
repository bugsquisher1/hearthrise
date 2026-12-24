// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/store-door.js — THE STORE'S DOOR (src/data/shell-windows.js `store`): what real money buys, offered only while the server's
// switch `paid_shop` is on for the account, and drawn by the new interface alone. The window and its sheet load on its first open.
// ════════════════════════════════════════════════════════════════════════
import { lazySheet } from '../lazy-sheet.js';
import { windowDoor } from '../window-door.js';

const stamp = new URL(import.meta.url).search;
export const renderStore = windowDoor('store', new URL('./store/index.js', import.meta.url).href + stamp, (m) => m.renderStore, lazySheet(new URL('../../styles/iron-store.css', import.meta.url).href + stamp, 'iron-store'));
