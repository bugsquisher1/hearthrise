// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-door.js — THE TRAINING YARD'S DOOR (lane/qa11-small, tools/build-site.mjs SITE-10).
//
// The window (./training.js with its intents) loads the first time it opens (../window-door.js). What the town says of a training session
// (the hunt bar, the alerts, the away card) reads ../training-words.js and src/session/training-sections.js, never the window.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderTraining = windowDoor('training', new URL('./training.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderTraining);
