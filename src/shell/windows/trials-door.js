// src/shell/windows/trials-door.js — BOSS TRIALS' DOOR: the window's row (src/data/shell-windows.js `trials`) and these lines ship to everyone; the
// window (./trials.js), its words and its two sheets come the first time it opens (../window-door.js).
import { windowDoor } from '../window-door.js';
import { lazySheet } from '../lazy-sheet.js';

const STAMP = new URL(import.meta.url).search;
const SOCIAL = lazySheet(new URL('../../styles/iron-social.css', import.meta.url).href + STAMP, 'iron-social');
const OWN = lazySheet(new URL('../../styles/iron-trials.css', import.meta.url).href + STAMP, 'iron-trials');

export const renderTrials = windowDoor('trials', new URL('./trials.js', import.meta.url).href + STAMP, (m) => m.renderTrials, () => Promise.all([SOCIAL(), OWN()]));
