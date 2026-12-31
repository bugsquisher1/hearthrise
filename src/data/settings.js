// ════════════════════════════════════════════════════════════════════════
// src/data/settings.js — THE SETTINGS REGISTRY: ONE ROW PER SETTING.
//
// Tyler 10-18: "organize the settings so it doesn't get to be a long annoying
// list." The Settings window (src/shell/windows/settings.js) is built once from
// these rows and holds no setting of its own. A feature adds its settings by
// ADDING ROWS to a section below (or a new section array spread into SETTINGS);
// it never edits the window. tests/settings-registry.mjs holds the contract.
//
// A row:
//   id           stable, unique ('float.dealt.regular')
//   category     an id from SETTING_CATEGORIES
//   label        the line the player reads
//   help         one plain sentence, shown under the label and searched
//   type         toggle | choice | slider | hotkey | action | note
//                (a note is read-only: its label is a heading, its help the text)
//   default      the value when nothing is saved (toggle: boolean; choice: an
//                option value; slider: a number; hotkey/action: null)
//   scope        'residue'  display only, kept in this character's residue
//                           (RESIDUE_FIELDS, src/session/residue.js)
//                'server'   saved by the server through the row's existing
//                           `intent` (a CharacterSession method); never residue
//                'device'   this device's own store, on no other one
//   bind         where the value lives: { store: 'float', type, target }
//                | { store: 'hud', id } | { store: 'residue', field }
//                | { store: 'switch', field, sw } (a player switch, sw its data row { field,
//                  defaultOn, reducedOn? }: one pick for every open hero, the newest wins;
//                  src/session/player-switch.js. The row's default is sw.defaultOn. A slider
//                  row's switch holds a value, sw { field, min, max, step, initial }: its
//                  default is sw.initial and its options are sw's range and step)
//                | { store: 'set', sets, other } (a choice that writes several switches at
//                  once and is read off them; `other` is its word when they match none:
//                  src/data/fx-sets.js)
//                | { store: 'none' } (hotkeys, actions, notes)
//   options      choice: [{ value, label, off? }] (off: shown, never picked);  slider: { min, max, step, unit? } (the unit follows the value shown)
//   key          hotkey rows: the key;  action rows: `run` names a
//                CharacterSession method, or `open` names the window it opens
//                (a panel that owns its own reads and intents, e.g. Blocked players)
//   visibleWhen  optional (ctx) => boolean; a row that is not visible, and a
//                category with no visible row, is not drawn
//
// Categories are data too, in the order the window lists them. Gameplay,
// Chat & Social and Account stay hidden until a feature registers a row there.
// ════════════════════════════════════════════════════════════════════════
import { FLOAT_TYPES, FLOAT_TARGETS } from './combat-text.js';
import { HUD_WIDGETS } from './hud-widgets.js';
import { SHELL_WINDOWS } from './shell-windows.js';
import { HOTKEYS, USE_LINES } from './hunt-hud.js';
import { SOCIAL_SETTINGS } from './social-settings.js';
import { HELP_NOTES } from './how-to-play.js';
import { PANEL_ALPHA } from './panel-alpha.js';
import { REPLAY } from './privacy.js';
import { ACCOUNT_GRACE_DAYS } from './account-rules.js';
import { IDLE_MOTION } from './world/motion.js';
import { MONSTER_NAMES } from './world/monster-names.js';
import { FX_ALPHA } from './fx-alpha.js';
import { FX_CUSTOM, FX_SETS } from './fx-sets.js';
import { FLASH, FX_BASIC, FX_BITS, FX_PARTY, HERO_EDGE, MOTION } from './play-switches.js';
import { AMBIENT_ON, MUSIC_VOLUME } from './sounds.js';
import { SOUND_ON, SOUND_VOLUME } from './sound-switches.js';
import { TIPS } from './tips.js';
import { LANGUAGES, LANGUAGE_PICK } from './lang.js';
import { SHOW_EVERY_WINDOW, STACK_WINDOWS } from './the-path.js';

export const SETTING_TYPES = Object.freeze(['toggle', 'choice', 'slider', 'hotkey', 'action', 'note']);
export const SETTING_SCOPES = Object.freeze(['residue', 'server', 'device']);

const cat = (id, label, blurb) => Object.freeze({ id, label, blurb });
export const SETTING_CATEGORIES = Object.freeze([
  cat('gameplay', 'Gameplay', 'Hunt defaults and alerts.'),
  cat('interface', 'Interface', 'Which panels show and how windows behave.'),
  cat('combat_text', 'Combat text', 'What pops up over monsters and heroes.'),
  cat('effects', 'Effects', 'How spells, hits and danger marks show in a hunt.'),
  cat('sound', 'Sound', 'Sound and its volume.'),
  cat('chat_social', 'Chat & Social', 'Privacy and Discord.'),
  cat('controls', 'Controls', 'Keys.'),
  cat('account', 'Account', 'Your data, and deleting your account.'),
  cat('help', 'Help', 'How Hearthrise works, and how to report a problem.'),
]);

const NO_BIND = Object.freeze({ store: 'none' });
const row = (r) => Object.freeze(Object.assign({ scope: 'residue', bind: NO_BIND, default: null }, r));
/* A LABEL INSIDE A SENTENCE (QA pass 15: "Show level xp gained"): a plain first word is lowercased ("Damage dealt" reads "damage dealt"); a game
   word or a name keeps its capitals ("Level XP gained", the glossary's own). A window is named as its title reads ("the Tamsin's tally window"). */
const KEEP_CAPS = /^(Level|XP|HUD)\b|[A-Z].*[A-Z]|['’]/;
const inSentence = (label) => (KEEP_CAPS.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1));

/* ── Combat text: one toggle per floating-number type, over monsters and over bosses ── */
const TARGET_WORDS = Object.freeze({ regular: 'monsters', boss: 'bosses' });
const FLOAT_ROWS = FLOAT_TYPES.flatMap((f) => FLOAT_TARGETS.map((target) => row({
  id: 'float.' + f.id + '.' + target,
  category: 'combat_text',
  label: f.label + ' over ' + TARGET_WORDS[target],
  help: 'Show ' + inSentence(f.label) + ' over ' + TARGET_WORDS[target] + ' during a hunt.',
  type: 'toggle',
  default: f.on[target],
  bind: Object.freeze({ store: 'float', type: f.id, target }),
})));

/* ── Interface: the window opacity (Tyler 2026-10-24), a display preference kept in the character's residue ── */
const LOOK_ROWS = [row({
  /* THE LANGUAGE (Tyler 2026-12-17, src/data/lang.js): the player's, kept for every hero; a pick reloads the page in it (src/session/language-pick.js).
     Its help says it in the other languages too, so a player who landed in the wrong one finds the row. */
  id: 'ui.language',
  category: 'interface',
  label: 'Language',
  help: 'Idioma: Português (Brasil). Język: Polski. Or English',
  type: 'choice',
  default: 'en',
  options: LANGUAGES,
  bind: Object.freeze({ store: 'switch', field: LANGUAGE_PICK.field, sw: LANGUAGE_PICK }),
}), row({
  /* THE NEW INTERFACE OR TODAY'S (src/render/ui-skin.js), on a touch screen alone, a computer has the new one: this device's pick; the page loads again in it */
  id: 'ui.style',
  category: 'interface',
  label: 'Interface Style',
  help: 'Applies to this device only. The game reloads when you change it.',
  type: 'choice',
  scope: 'device',
  default: 'off',
  options: Object.freeze([Object.freeze({ value: 'iron', label: 'New' }), Object.freeze({ value: 'off', label: 'Classic' })]),
  bind: Object.freeze({ store: 'style' }),
  visibleWhen: (ctx) => !!ctx?.styleOffered && ctx.styleOffered(),
}), row({
  /* HOW OFTEN THE WORLD IS DRAWN (src/render/device-prefs.js): this device's own. Half the frames is about half the work of a hunt left open for hours */
  id: 'screen.fps',
  category: 'interface',
  label: 'Frame Rate Limit',
  help: 'A lower limit uses less power.',
  type: 'choice',
  scope: 'device',
  default: '60',
  options: Object.freeze([Object.freeze({ value: '30', label: '30 FPS' }), Object.freeze({ value: '60', label: '60 FPS' }), Object.freeze({ value: 'none', label: 'No Limit' })]),
  bind: Object.freeze({ store: 'device', id: 'fps' }),
}), row({
  /* SHOW TIPS (Tyler 2026-11-11, src/data/tips.js): the player's switch, kept for every hero; off hides the coach's cards and quiets the town criers */
  id: 'ui.tips',
  category: 'interface',
  label: TIPS.label,
  help: 'Shows guide cards under the menu icons, and tips from townsfolk in Global chat.',
  type: 'toggle',
  default: TIPS.defaultOn,
  bind: Object.freeze({ store: 'switch', field: TIPS.field, sw: TIPS }),
}), row({
  id: 'ui.windowOpacity',
  category: 'interface',
  label: 'Window opacity',
  help: 'How solid every window and panel looks.',
  type: 'slider',
  default: PANEL_ALPHA.initial,
  options: Object.freeze({ min: PANEL_ALPHA.min, max: PANEL_ALPHA.max, step: PANEL_ALPHA.step, unit: '%' }),
  bind: Object.freeze({ store: 'switch', field: PANEL_ALPHA.field, sw: PANEL_ALPHA }),
}), row({
  /* IDLE ANIMATIONS (Tyler 2026-11-07, src/data/world/motion.js): the player's switch, kept for every hero; off holds every idle clip still */
  id: 'ui.idleMotion',
  category: 'interface',
  label: IDLE_MOTION.label,
  help: 'Heroes, townsfolk and monsters breathe while they stand still.',
  type: 'toggle',
  default: IDLE_MOTION.defaultOn,
  bind: Object.freeze({ store: 'switch', field: IDLE_MOTION.field, sw: IDLE_MOTION }),
}), row({
  /* MONSTER NAMES (Tyler 2026-11-14, src/data/world/monster-names.js): the player's switch, kept for every hero; on names every living monster in a hunt */
  id: 'ui.monsterNames',
  category: 'interface',
  label: MONSTER_NAMES.label,
  help: 'Shows monster names in hunts. Boss names always show.',
  type: 'toggle',
  default: MONSTER_NAMES.defaultOn,
  bind: Object.freeze({ store: 'switch', field: MONSTER_NAMES.field, sw: MONSTER_NAMES }),
}), row({
  /* SHOW EVERY WINDOW (02-architecture.md 8b.2 item 2, src/data/the-path.js): the player's switch, kept for every hero; on, the top bar hides nothing */
  id: 'ui.showEveryWindow',
  category: 'interface',
  label: SHOW_EVERY_WINDOW.label,
  help: 'Lists every window in the top bar, even ones you haven\'t reached yet.',
  type: 'toggle',
  default: SHOW_EVERY_WINDOW.defaultOn,
  bind: Object.freeze({ store: 'switch', field: SHOW_EVERY_WINDOW.field, sw: SHOW_EVERY_WINDOW }),
}), row({
  /* SEVERAL WINDOWS (Tyler 2026-12-20, src/data/the-path.js): the player's switch, kept for every hero; off, one window at a time */
  id: 'ui.stackWindows',
  category: 'interface',
  label: STACK_WINDOWS.label,
  help: 'Opening a window leaves the others open. When this is off, a new window replaces the last one.',
  type: 'toggle',
  default: STACK_WINDOWS.defaultOn,
  bind: Object.freeze({ store: 'switch', field: STACK_WINDOWS.field, sw: STACK_WINDOWS }),
  /* a phone shows one sheet at a time whatever the switch says, so it is not offered there (critic audit 2026-12-21) */
  visibleWhen: (ctx) => !(ctx && typeof ctx.isPhone === 'function' && ctx.isPhone()),
}), row({
  /* USE LINES (owner 2026-12-22, src/data/hunt-hud.js): the marks on the new action bar's rings; offered only where that bar is drawn (?ui=iron) */
  id: 'ui.useLines',
  category: 'interface',
  label: USE_LINES.label,
  help: 'Marks on the Health and Mana rings. Gold: food or drink is used. White: the party retreats.',
  type: 'toggle',
  default: USE_LINES.defaultOn,
  bind: Object.freeze({ store: 'switch', field: USE_LINES.field, sw: USE_LINES }),
  visibleWhen: (ctx) => !!ctx?.iron && ctx.iron(),
})];

/* ── Effects (Tyler 2026-11-08: "settings/opacity sliders for on screen effects"; src/data/fx-alpha.js): one slider per
   owner of an effect, a player switch kept for every hero, applied to the hunt while it is dragged. Round them (owner 2026-12-25), the
   one pick for all of it, what shows at all, and the two a player may need: fewer flashes, less motion. Nothing here hides a danger mark. ── */
const words = (o) => Object.freeze(Object.entries(o).map(([value, label]) => Object.freeze({ value, label })));
const FX_SLIDERS = FX_ALPHA.map((f) => row({
  id: 'fx.' + f.id,
  category: 'effects',
  label: f.label,
  help: f.help,
  type: 'slider',
  default: f.initial,
  options: Object.freeze({ min: f.min, max: f.max, step: f.step, unit: '%' }),
  bind: Object.freeze({ store: 'switch', field: f.field, sw: f }),
}));
const FX_ROWS = [row({
  id: 'fx.set', category: 'effects', label: 'Combat Effects',
  help: 'Changes all combat effect settings at once. Danger marks never change.',
  type: 'choice', default: 'full',
  options: Object.freeze([...words({ full: 'Full', less: 'Reduced', min: 'Minimal' }), Object.freeze({ value: FX_CUSTOM, label: 'Custom', off: true })]),
  bind: Object.freeze({ store: 'set', sets: FX_SETS, other: FX_CUSTOM }),
}), ...FX_SLIDERS, row({
  id: 'fx.party', category: 'effects', label: 'Party Effects',
  help: 'Effects from other heroes. Strong abilities have a cooldown of 10 seconds or more.',
  type: 'choice', default: FX_PARTY.initial, options: words({ all: 'All', strong: 'Strong Abilities Only' }),
  bind: Object.freeze({ store: 'switch', field: FX_PARTY.field, sw: FX_PARTY }),
}), row({
  id: 'fx.basic', category: 'effects', label: 'Basic Attack Effects',
  help: 'Marks and sparks from basic attacks. Arrows, bolts and numbers always show.',
  type: 'toggle', default: FX_BASIC.defaultOn,
  bind: Object.freeze({ store: 'switch', field: FX_BASIC.field, sw: FX_BASIC }),
}), row({
  id: 'fx.bits', category: 'effects', label: 'Particles',
  help: 'Small pieces that fly off a hit, and dust and pollen in the air.',
  type: 'choice', default: FX_BITS.initial, options: words({ full: 'Full', less: 'Reduced', off: 'Off' }),
  bind: Object.freeze({ store: 'switch', field: FX_BITS.field, sw: FX_BITS }),
}), row({
  id: 'fx.edge', category: 'effects', label: 'Stronger Hero Outlines',
  help: 'Brighter outlines around heroes, in town and on hunts.',
  type: 'toggle', default: HERO_EDGE.defaultOn,
  bind: Object.freeze({ store: 'switch', field: HERO_EDGE.field, sw: HERO_EDGE }),
}), row({
  id: 'fx.flash', category: 'effects', label: 'Flashing Effects',
  help: 'Bright flashes from level-ups, finds and strong hits. When off, they fade in and don\'t light the ground.',
  type: 'toggle', default: FLASH.defaultOn,
  bind: Object.freeze({ store: 'switch', field: FLASH.field, sw: FLASH }),
}), row({
  id: 'motion.reduced', category: 'effects', label: 'Reduced Motion',
  help: 'Holds fires, sparks and idle animations still and skips chest animations. Fights keep moving.',
  type: 'choice', default: MOTION.initial, options: words({ auto: 'Device Setting', on: 'On', off: 'Off' }),
  bind: Object.freeze({ store: 'switch', field: MOTION.field, sw: MOTION }),
})];

/* ── Sound (fit bar A4, owner 2026-12-12; src/data/sounds.js): the player's switch and volume, kept for every hero ── */
const SOUND_ROWS = [row({
  id: 'sound.on', category: 'sound', label: 'Sound',
  help: 'Turns all sound on or off.',
  type: 'toggle', default: SOUND_ON.defaultOn,
  bind: Object.freeze({ store: 'switch', field: SOUND_ON.field, sw: SOUND_ON }),
}), row({
  id: 'sound.volume', category: 'sound', label: 'Sound volume',
  help: 'Volume of all sound.',
  type: 'slider', default: SOUND_VOLUME.initial,
  options: Object.freeze({ min: SOUND_VOLUME.min, max: SOUND_VOLUME.max, step: SOUND_VOLUME.step, unit: '%' }),
  bind: Object.freeze({ store: 'switch', field: SOUND_VOLUME.field, sw: SOUND_VOLUME }),
}), row({
  id: 'sound.ambient', category: 'sound', label: 'Background Sound',
  help: 'Wind, fire, water and other sounds of each place.',
  type: 'toggle', default: AMBIENT_ON.defaultOn,
  bind: Object.freeze({ store: 'switch', field: AMBIENT_ON.field, sw: AMBIENT_ON }),
}), row({
  id: 'sound.music', category: 'sound', label: 'Music Volume',
  help: 'Calm music, played now and then. Scales with Sound Volume.',
  type: 'slider', default: MUSIC_VOLUME.initial,
  options: Object.freeze({ min: MUSIC_VOLUME.min, max: MUSIC_VOLUME.max, step: MUSIC_VOLUME.step, unit: '%' }),
  bind: Object.freeze({ store: 'switch', field: MUSIC_VOLUME.field, sw: MUSIC_VOLUME }),
})];

/* ── Interface: show or hide each HUD panel, then the HUD layout window (fade, put back a moved panel, reset) ── */
const LAYOUT_ROW = row({
  id: 'ui.hudWindow', category: 'interface', label: 'HUD Layout',
  help: 'Fade a panel, put back one you moved, or reset them all.',
  type: 'action', open: 'hud',
});
const PANEL_ROWS = HUD_WIDGETS.filter((w) => w.removable).map((w) => row({
  id: 'panel.' + w.id,
  category: 'interface',
  label: w.label,
  help: 'about' in w ? w.about : '',
  type: 'toggle',
  default: w.visible,
  bind: Object.freeze({ store: 'hud', id: w.id }),
  /* A panel behind a server switch (its row's `section`, the live events) is listed only while the server sends that section. */
  ...('section' in w && w.section ? { visibleWhen: (ctx) => !!ctx && !!ctx.character && typeof ctx.character.read === 'function' && ctx.character.read(w.section) != null } : {}),
}));

/* ── Controls: every window's key, then the shell's own (display only: hunts play themselves) ── */
const HOTKEY_ROWS = SHELL_WINDOWS.filter((w) => !('escape' in w && w.escape) && w.key).map((w) => row({
  id: 'key.' + w.id, category: 'controls', label: /^Configure /.test(w.label) ? w.label + ' Window' : 'Open ' + w.label,   // never two verbs in a row
  help: 'Opens or closes ' + (/'s /.test(w.label) ? '' : 'the ') + w.label + ' window.',
  type: 'hotkey', key: w.key,
})).concat(HOTKEYS.map((k, i) => row(Object.assign({
  id: 'key.shell' + i, category: 'controls', label: k.does,
  help: 'Keys open windows. Hunts play themselves.', type: 'hotkey', key: k.key,
}, k.help ? { help: k.help } : {}))));

/* ── Help: how the game works (src/data/how-to-play.js HELP_NOTES, read-only notes the search finds),
   then the problem report, which opens its own window (src/shell/windows/report.js) ── */
const HELP_ROWS = [...HELP_NOTES.map((n) => row({ id: 'help.' + n.id, category: 'help', label: n.label, help: n.text, type: 'note' })), row({
  /* The Book (src/shell/windows/wiki.js: the Chronicle and the wiki): its icon is on the top bar since the bar's groups (2026-11-16); Help is a door too, and the slash. */
  id: 'help.wiki', category: 'help', label: 'Book',
  help: 'Read your hero\'s story so far, then every skill, hunting ground and formula.',
  type: 'action', open: 'wiki',
}), row({
  id: 'help.report', category: 'help', label: 'Report a Problem',
  help: 'Tell the team what went wrong.',
  type: 'action', open: 'report',
}), row({
  /* the icons' CC BY 3.0 credit, the fonts and the bundled libraries (src/data/credits.js) */
  id: 'help.credits', category: 'help', label: 'Credits',
  help: 'See who made the icons, fonts and libraries.',
  type: 'action', open: 'credits',
}), row({
  /* THE SESSION-RECORDING SWITCH (src/data/privacy.js, src/session/replay-pref.js): the player's choice, kept for every hero. */
  id: 'help.replay', category: 'help', label: REPLAY.label,
  help: 'Records your screen for the team. Typed text and chat are hidden.',
  type: 'toggle', default: REPLAY.defaultOn,
  bind: Object.freeze({ store: 'switch', field: REPLAY.field, sw: REPLAY }),
})];

/* ── Account: a copy of the account's data, and deleting it (src/shell/windows/account.js, 1322-account-privacy.sql). Both open the one window. ── */
const ACCOUNT_ROWS = [row({
  /* STREAMER MODE (owner 2026-12-24, src/render/streamer.js): this device's, so it holds at the sign-in too */
  id: 'account.streamer', category: 'account', label: 'Streamer Mode',
  help: 'Hides the account email, whispers and friend notes on this device.',
  type: 'toggle', scope: 'device', default: false,
  bind: Object.freeze({ store: 'device', id: 'streamer' }),
}), row({
  id: 'account.data', category: 'account', label: 'Download Data',
  help: 'Download all account data as one file.',
  type: 'action', open: 'account',
}), row({
  id: 'account.delete', category: 'account', label: 'Delete Account',
  help: 'Deletes your account and every hero. You have ' + ACCOUNT_GRACE_DAYS + ' days to change your mind.',
  type: 'action', open: 'account',
})];

export const SETTINGS = Object.freeze([...LOOK_ROWS, ...PANEL_ROWS, LAYOUT_ROW, ...FLOAT_ROWS, ...FX_ROWS, ...SOUND_ROWS, ...HOTKEY_ROWS, ...SOCIAL_SETTINGS.map(row), ...ACCOUNT_ROWS, ...HELP_ROWS]);

/** Throws on the first broken row; the guard and the window both rely on it. */
export function validateSettings(rows = SETTINGS, cats = SETTING_CATEGORIES) {
  const ids = new Set(), catIds = new Set(cats.map((c) => c.id));
  for (const r of rows) {
    const where = 'setting `' + r.id + '`';
    if (!r.id || ids.has(r.id)) throw new Error(where + ': id missing or duplicated');
    ids.add(r.id);
    if (!catIds.has(r.category)) throw new Error(where + ': unknown category ' + r.category);
    if (!r.label || !r.help) throw new Error(where + ': needs a label and a help line');
    if (!SETTING_TYPES.includes(r.type)) throw new Error(where + ': unknown type ' + r.type);
    if (!SETTING_SCOPES.includes(r.scope)) throw new Error(where + ': unknown scope ' + r.scope);
    if (r.scope === 'server' && !r.intent) throw new Error(where + ': a server setting names its existing intent');
    if (r.scope === 'server' && r.bind && r.bind.store === 'residue') throw new Error(where + ': a server setting is never kept in residue');
    if (r.type === 'toggle' && typeof r.default !== 'boolean') throw new Error(where + ': a toggle defaults to a boolean');
    if (r.bind && r.bind.store === 'switch' && !(r.bind.sw && r.bind.sw.field === r.bind.field && (r.type === 'toggle' ? r.bind.sw.defaultOn === r.default
      : r.type === 'choice' ? r.options.every((o) => r.bind.sw.values.includes(o.value))
      : r.type === 'slider' && r.bind.sw.initial === r.default && ['min', 'max', 'step'].every((k) => r.options && r.options[k] === r.bind.sw[k])))) {
      throw new Error(where + ': a switch is a toggle, a slider or a choice with its data row\'s field, default and range');
    }
    if (r.bind && r.bind.store === 'set' && !(r.type === 'choice' && [...r.bind.sets.map((s) => s.id), r.bind.other].join() === r.options.map((o) => o.value).join())) throw new Error(where + ': a set\'s options are its sets, then its other word');
    if (r.type === 'choice' && !(Array.isArray(r.options) && r.options.some((o) => o.value === r.default))) throw new Error(where + ': a choice default must be one of its options');
    if (r.type === 'slider' && !(r.options && r.options.min < r.options.max && typeof r.default === 'number')) throw new Error(where + ': a slider needs min < max and a numeric default');
    if (r.type === 'hotkey' && !r.key) throw new Error(where + ': a hotkey row names its key');
    if (r.type === 'action' && !r.run && !r.open) throw new Error(where + ': an action row names what it runs or opens');
  }
  return true;
}
