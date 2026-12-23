// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/small-iron/door.js — THE DOOR TO THE SMALL WINDOWS' NEW BODIES (?ui=iron; the owner's leftover screens, 2026-12-22): Report Player,
// Share Plan, Credits, HUD Layout and Account. ../social-iron/door.js with the one sheet these five share; each window writes its own body's address.
// ════════════════════════════════════════════════════════════════════════
import { lazySheet } from '../../lazy-sheet.js';
import { ironDoor } from '../social-iron/door.js';

export const HOST = '<div class="sm-host"></div>';
/** The host in a window's body, or null while the switch-off window is drawn. */
export const hostIn = (body) => body.querySelector('.sm-host');

const SHEET = lazySheet(new URL('../../../styles/iron-small.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-small');
export const smallDoor = (url) => ironDoor(url, SHEET);
