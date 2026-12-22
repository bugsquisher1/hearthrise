// ════════════════════════════════════════════════════════════════════════
// src/data/play-switches.js — THE NEW SETTINGS WINDOW'S OWN SWITCHES, AS DATA (?ui=iron; owner-approved Settings, 2026-12-22).
//
// Small on purpose: the residue (src/session/residue.js) and the screens that obey a switch read these on the town's load. The rows a player
// sees are src/data/settings-iron.js, which loads with the window. Each is one pick for every hero (src/session/player-switch.js) unless it
// says otherwise, and what a player who never picked gets is what the game did before it had the setting. Display only: nothing reads one
// to gate or spend (CLAUDE.md §6). PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
const word = (field, values, initial = values[0]) => Object.freeze({ field, values: Object.freeze(values), initial });

/** Whose combat text shows: every hero in the party's, or the viewed hero's alone. ONE HERO'S OWN, beside its `combatText` rows. */
export const TEXT_FROM = word('textFrom', ['all', 'me']);
/** The size of combat text. */
export const TEXT_SIZE = word('textSize', ['normal', 'large']);
/** The danger marks' colors (src/styles/tokens.css, [data-marks]). */
export const MARK_COLOR = word('markColor', ['red', 'blue', 'yellow', 'white']);
/** Bright flashes; off, they fade in. */
export const FLASH = Object.freeze({ field: 'flashFx', defaultOn: true });
