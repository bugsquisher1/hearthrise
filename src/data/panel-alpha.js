// ════════════════════════════════════════════════════════════════════════
// src/data/panel-alpha.js — THE WINDOW OPACITY SETTING'S RANGE (Tyler 2026-10-24:
// "I also like the idea of it being 'opaque' ... maybe we can do a slider bar in
// the settings for that").
//
// A whole percent: 100 is solid, 60 the floor. Below 60 the theme text over the
// town's grass and roofs starts to break up (measured on the 2026-10-24 skin
// mock, art/review/ui-skins-2026-10-24/). Read by the Settings row
// (src/data/settings.js), the residue sanitizer (src/session/residue.js) and the
// writer (src/shell/panel-alpha.js). The player's, one pick for every hero (src/session/player-switch.js; played 2026-12-24:
// set on one hero, the next stood solid).
// ════════════════════════════════════════════════════════════════════════
export const PANEL_ALPHA = Object.freeze({ field: 'windowAlpha', min: 60, max: 100, step: 5, initial: 100 });

/* THE NEW INTERFACE'S CHAT (?ui=iron, src/shell/windows/chat-iron.js): how dark the shade behind its words is, a whole percent, and whether
   each line shows its time. The player's, one pick for every hero (src/session/player-switch.js). */
export const CHAT_ALPHA = Object.freeze({ field: 'chatAlpha', min: 20, max: 95, step: 5, initial: 65 });
export const CHAT_TIMES = Object.freeze({ field: 'chatTimes', defaultOn: true });
