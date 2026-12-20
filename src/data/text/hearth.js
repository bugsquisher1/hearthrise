// ════════════════════════════════════════════════════════════════════════
// src/data/text/hearth.js — THE GREAT HEARTH PANEL'S WORDS: LUCK FROM BURNED REMAINS (src/shell/windows/hearth.js, src/shell/hearth-model.js;
//   21-flame-temper-imbue-loot.md section 1.5).
//
// One row per label, read by t('hearth.<key>'). One plain how-it-plays line leads (Tyler 2026-12-07: the hearth luck "isn't explained
// very well"); the rest are labels, a value beside its name (CLAUDE.md §10). Genre words: Luck, Remains, Auto-burn (the designer,
// lane/hearth-clarity: "Inner Flame" and "Stoke" were invented words defined by each other).
// Every number in a row is the server's (the `flame` section, src/session/flame-sections.js) or an answer's own counts.
// ════════════════════════════════════════════════════════════════════════

export const HEARTH_TEXT = Object.freeze({
  /* the one line that says what the window is for */
  lead: 'Burn monster Remains here to raise your luck. More luck means more rare drops.',
  /* the head: the server's luck as the rare-drop bonus it gives; the fire against the room, what hunting uses, the Hearth Level */
  luck: 'Luck +{pct}% rare drops',
  fire: 'The fire holds {now} of {room}.',
  fire_meter: 'Fire',
  burns: 'Each hunting hero uses {n} an hour.',
  title_level: 'This Hearth is Level {level}. It holds more fire as it rises.',
  full: 'Fire is full',

  /* the Remains in this hero's bag the fire takes (the section's fuel list), one row each with its Burn */
  remains_head: 'Remains your heroes hold',
  remains_none: 'Your heroes hold no Remains yet. Hunt monsters to collect some.',
  burn_all: 'Burn all',
  burn_label: 'Burn all {item}',
  burning: 'Burning…',
  burned: 'Burned {n}',
  burned_kept: 'Burned {n}. Kept {kept} because the fire is full.',

  /* the auto-burn rule (the plan's stoke rule): how full a hunt's spare Remains keep the fire */
  stoke_label: 'Auto-burn',
  keep_full: 'Keep full',
  keep_two_thirds: 'Keep 2/3',
  keep_off: 'Off',
  stoke_note: 'Burns spare Remains while you hunt. Bones are saved for runes, so if you want to burn them, do it here.',
  stoke_setting: 'Setting…',
  stoke_set: 'Auto-burn: {rule}',
  /* the stoke rule's "Sell the rest" (1250-flame-sell-rest.sql): the Remains the fire does not take are sold while you hunt */
  sell_rest: 'Sell the rest',
  sell_rest_on: 'Sell the rest: On',
  sell_rest_off: 'Sell the rest: Off',
});
