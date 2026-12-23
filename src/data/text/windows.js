// ════════════════════════════════════════════════════════════════════════
// src/data/text/windows.js — THE WINDOW HEADER'S WORDS (src/shell/window-head.js): the way back's tooltip,
// the help button and each window's one help line.
//
// One row per sentence or label, read by t('windows.<key>'). A row in src/data/shell-windows.js names its help
// line with `help: 'windows.help_<id>'`; the shell adds key_line ("Shortcut: H") when the row has a key
// and the screen has a keyboard. Back and Close are the glossary's (src/data/text/controls.js).
// ════════════════════════════════════════════════════════════════════════

export const WINDOWS_TEXT = Object.freeze({
  /* The header's Back: its tooltip names where it goes. */
  back_to: 'Back to {window}',
  /* The help button's label and the key sentence added to a help line. */
  help: 'Help',
  key_line: 'Shortcut: {key}',
  /* CHAT, SMALL (src/shell/widgets/chat-peek.js, 8b.4): the plate's press, and its word while no line has come */
  chat_peek_open: 'Open Chat',
  chat_peek_none: 'Chat',

  /* Each window's one help line: what it is for, in a sentence or two. @sentence: the ? button teaches the window, a label can't. */
  help_hunts: 'Pick a hunt, then press Enter.',
  help_talents: 'Drag to move, and use the wheel or a pinch to zoom. Press a square or a diamond to read it.',
  /* the new interface's Hunts (Start Hunt, no Enter) and Talents (a wall of plates, no map to drag) */
  help_hunts_iron: 'Select a hunting ground, then press Start Hunt.',
  help_talents_iron: 'Select a talent to view its effects and cost.',
  help_inventory: 'Press a stack to equip, use or sell it.',
  help_storage: 'Press a stack to move it to your bag or back.',
  help_wiki: 'Search for skills, hunting grounds and formulas.',
  help_shop: 'Buy tools and gear, and sell your loot. Blessings are under Services.',
  help_skills: 'Start a job or look through the trades.',
  help_configure: 'Choose what this slot does and when it is used.',
  help_prep: 'Pick a setup and press Use before a hunt.',
  help_loadouts: 'Select a loadout to edit it. Equip Loadout equips its gear and applies its Action Bar and combat rules. The loadout in use saves gear changes at the start and end of each hunt. Gear for another weapon type is saved only by Overwrite.',
  loadouts: 'Loadouts',
  loadouts_line: 'Save, edit and switch loadouts',
  key_to: 'to',
  profile: 'Character Profile',
});
