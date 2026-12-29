// ════════════════════════════════════════════════════════════════════════
// src/data/glossary.js — ONE ROW PER GAME WORD (02-architecture.md 8b.2 part 3, lane/ux-glossary 2026-12-06).
//
// A new player met Depth, Risk, Stamina, Inner Flame and the rest with nothing to say what they were (8b.1 finding 10). Every game
// word now has one row here and one pair of words in src/data/text/glossary.js. The same row is:
//   the tip       src/render/gloss.js draws the word the same way wherever it is a label, and a hover or a tap shows its tip
//   the window ?  src/shell/window-head.js lists the words of every row whose `windows` names that window
//   the Book      src/shell/wiki-model.js wordPages: one page a row in the Book's Words section
// so a word is explained once and reads the same everywhere.
//
//   id       stable, [a-z0-9_]; its words are t('glossary.word_<id>') and t('glossary.tip_<id>')
//   forms    the word as it shows up in a line, lower case ("talent point" is the Talents row). tests/glossary.mjs holds every
//            game word a coach card or a Path line uses to one row's forms
//   windows  window ids of src/data/shell-windows.js whose ? lists this word
//   see      the Book page that says more ({ sec, id } of wiki-model.js), or null
//   vars     the tip's numbers, read from their own system's row (never typed here)
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { STAMINA_MAX_MS } from './hunt-sessions.js';
import { TIME_BLOCKS } from './time-blocks.js';
import { BLESSING } from './blessings.js';
import { PARTY } from './party.js';
import { ROAD_RULES } from './roads.js';

const HOUR_MS = 3600000;
const row = (id, forms, windows, see = null, vars = null) =>
  Object.freeze({ id, forms: Object.freeze(forms), windows: Object.freeze(windows), see: see && Object.freeze(see), vars });

export const GLOSSARY = Object.freeze([
  /* the 12-row sample first (8b.6 lane 6), then every word a coach card or a Path line uses */
  row('depth', ['depth'], ['hunts', 'hunt-party']),
  row('risk', ['risk', 'steady', 'careful', 'bold'], ['hunts', 'hunt-party'], { sec: 'formulas', id: 'death' }),
  row('stamina', ['stamina'], ['hunts', 'characters'], null,
    () => ({ free: STAMINA_MAX_MS.free / HOUR_MS, premium: STAMINA_MAX_MS.premium / HOUR_MS })),
  row('stoke', ['stoke', 'auto-burn'], ['hearth']),
  row('inner_flame', ['luck', 'inner flame', 'flame', 'great hearth', 'hearth'], ['hearth']),
  row('vows', ['vow', 'vows'], ['talents', 'character'], null, () => ({ level: ROAD_RULES.vowLevel })),
  row('ultimate', ['ultimate', 'ultimates', 'ultimate ability', 'ultimate abilities'], ['talents']),
  row('dps', ['dps'], ['hunt-party']),
  row('hps', ['hps'], ['hunt-party']),
  row('distance', ['distance', 'chase'], ['hunt-prep']),
  row('target', ['target', 'target priority'], ['hunt-prep']),
  row('roads', ['talent', 'talents', 'talent point', 'talent points', 'talent tree', 'talent trees', 'road', 'roads'], ['talents', 'character'], null,
    () => ({ level: ROAD_RULES.opensAt, steady: ROAD_RULES.steadyTo })),
  row('temper', ['temper', 'tempering'], ['inventory', 'character']),
  /* the rest the first day meets */
  row('level', ['level', 'levels'], ['character', 'wiki'], { sec: 'formulas', id: 'level_curve' }),
  row('defense', ['defense'], ['character'], { sec: 'skills', id: 'defense' }),
  row('party', ['party'], ['hunt-party', 'characters'], null, () => ({ size: PARTY.maxSize })),
  row('hunting_block', ['hunting block', 'hunting time'], ['shop'], null,
    () => ({ hours: TIME_BLOCKS.hunt.blockMin / 60, perDay: TIME_BLOCKS.hunt.perDay })),
  row('blessing', ['blessing', 'bless'], ['shop'], { sec: 'formulas', id: 'death' },
    () => ({ pct: BLESSING.cutPm / 10, level: BLESSING.freeUntilLevel })),
  row('rare', ['rare', 'rares'], ['hunts']),
  row('seal', ['seal', 'seals', 'rare seal', 'rare seals'], ['hunt-summary']),
  row('trait', ['trait', 'traits'], ['hunts'], { sec: 'traits', id: 'carry_over' }),
  /* an imbuement, a monster's kind and moving a Trait: three words the Hunts and the bag say that had no page (blind player 2026-12-20) */
  row('imbuement', ['imbuement', 'imbuements', 'imbue'], ['inventory']),
  row('monster_kind', ['swarm', 'swarms', 'brute', 'brutes', 'shooter', 'shooters', 'caster', 'casters', 'stalker', 'stalkers', 'warder', 'warders'], ['hunts']),
  row('carry_over', ['move trait', 'carry over'], ['inventory'], { sec: 'traits', id: 'carry_over' }),
  row('remains', ['remains'], ['hearth', 'inventory']),
  row('storage', ['storage'], ['storage', 'inventory']),
  row('town_work', ['town work', 'work', 'job', 'jobs'], ['skills-trade']),
  row('tally', ['tally', 'task'], ['tally']),
  /* a bar slot (the owner's first hour, 2026-12-18: Configure action explained none of its three rules) */
  row('slot_order', ['slot', 'slot order'], ['configure-action', 'hunt-prep']),
  row('condition', ['condition', 'conditions'], ['configure-action', 'hunt-prep']),
  row('runes', ['rune', 'runes'], ['configure-action', 'hunt-prep']),
  /* a player new to these games met the five on the first screens, and no page said what they are (reviewed 2026-12-29) */
  row('xp', ['xp'], ['character']),
  row('ability', ['ability', 'abilities'], ['configure-action']),
  row('mana', ['mana'], ['configure-action', 'character']),
  row('cooldown', ['cooldown', 'cooldowns'], ['configure-action']),
  row('roles', ['tank', 'healer'], ['characters', 'hunt-party']),
]);

/** The row of `id`, or undefined. */
export const glossRow = (id) => GLOSSARY.find((r) => r.id === id);

/** The rows a window's ? lists, in the glossary's order. */
export const wordsOf = (windowId) => GLOSSARY.filter((r) => r.windows.includes(windowId));
