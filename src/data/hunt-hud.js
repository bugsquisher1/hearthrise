// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-hud.js — THE HUNT SCREEN'S OWN DISPLAY ROWS.
//
// Display data only; nothing here is a game number.
//   ROLE_GLYPH   the role icon a party portrait wears (window.HR_GLYPHS key).
//                Role comes from the equipped WEAPON (src/data/hunt-roles.js
//                roleForWeapon), never the outfit (parity PP-02).
//   HOTKEYS      the Settings window's hotkeys list beyond the window keys
//                (parity SH-10). Hunts are idle, so no key casts. A row with
//                `widget` and `act` presses that HUD control, as a click does
//                (src/shell/window-focus.js press): `code` is the KeyboardEvent key;
//                `twice`: it takes a second press, the first saying those words.
//   WEAPON_WORDS each weapon TYPE (hunt-roles.js WEAPON_ROLES keys) in words,
//                for the party board and the Hunt prep lines
//   BAR_SLOTS    the bottom bar's tablets: rows x columns (parity BB-02, the
//                action set's 20 slots, rule-subjects ACTION_SET_LIMITS).
//   BAR_ANSWER_MS how long the bar and its panel wait for the server's answer
//                to one intent (and the re-read) before they say so and turn
//                their controls back on; a late answer still lands through the
//                envelope, and nothing on screen moved before it.
// ════════════════════════════════════════════════════════════════════════

export const ROLE_GLYPH = Object.freeze({
  tank: 'uiShield',
  skirmisher: 'uiShield',
  melee_dps: 'uiAxe',
  ranger: 'uiBow',
  mage: 'uiStaff',
  healer: 'uiHeart',
});

/* Keys that are not a window's own (each window row's `key` is listed from
   src/data/shell-windows.js, so a window's key is never typed twice). */
/** @type {ReadonlyArray<Readonly<{key: string, does: string, code?: string, help?: string, widget?: string, act?: string, twice?: string}>>} */
export const HOTKEYS = Object.freeze([
  Object.freeze({ key: 'Esc', does: 'Close the top window, or open Settings if none is open' }),
  /* keys-2: Leave hunt stood up to 69 Tabs away. Every letter is a window's or a walk key, so the key that goes back. A leave cannot be
     taken back, so it asks for a second press (QA pass 14: one stray Backspace after an Escape started one): `twice`, the words the first says. */
  Object.freeze({ key: 'Backspace', code: 'Backspace', does: 'Leave hunt', help: 'Press twice to leave the current hunt', widget: 'hunt-topbar', act: 'leave', twice: 'hud.leave_twice' }),
]);

export const WEAPON_WORDS = Object.freeze({
  shield: 'Shield',
  dual_axe: 'Dual axes',
  club: 'Club',
  bow: 'Bow',
  crossbow: 'Crossbow',
  javelin: 'Javelin',
  staff: 'Staff',
  wand: 'Wand',
  scythe: 'Scythe',
  grimoire: 'Grimoire',
  spirit_blades: 'Spirit Blades',
  sword: 'Sword',
  hammer: 'Hammer',
  axe: 'Axes',
  neutral: 'Bare hands',
  ranged: 'Bow or crossbow',
});

export const BAR_SLOTS = Object.freeze({ rows: 2, cols: 10 });

export const BAR_ANSWER_MS = 10000;

/* USE LINES (owner 2026-12-22: "make the thresholds optional ... by default have it off"): the marks on the new action bar's Health and Mana rings,
   gold where food or drink is used and white where the party falls back. The player's switch, kept for every hero (src/session/player-switch.js);
   the medallion's tooltip says the same percentages either way. */
export const USE_LINES = Object.freeze({
  field: 'useLines',
  defaultOn: false,
  label: 'Show Food and Drink Thresholds',
});
