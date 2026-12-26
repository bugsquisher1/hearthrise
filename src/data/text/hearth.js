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
  lead: 'Burn monster Remains here to raise Rare Drop Chance.',
  /* the head: the server's luck as the rare-drop bonus it gives; the fire against the room, what hunting uses, the Hearth Level */
  luck: 'Luck: +{pct}% Rare Drop Chance',
  fire: 'Fire: {now} / {room}',
  fire_meter: 'Fire',
  burns: 'Fire Used per Hunting Hero: {n}/h',
  title_level: 'Hearth Level {level}. Fire capacity rises with Level.',
  full: 'Fire is full',

  /* the Remains in this hero's bag the fire takes (the section's fuel list), one row each with its Burn */
  remains_head: 'Remains to burn',
  remains_none: 'No Remains in bags or Storage yet. Hunt monsters to collect some.',
  burn_all: 'Burn All',
  burn_label: 'Burn All {item}',
  burning: 'Burning…',
  burned: 'Burned {n}',
  burned_kept: 'Burned {n}. Kept {kept} because the fire is full.',

  /* the auto-burn rule (the plan's stoke rule): how full a hunt's spare Remains keep the fire */
  stoke_label: 'Auto-Burn',
  keep_full: 'Keep Full',
  keep_two_thirds: 'Keep 2/3',
  keep_off: 'Off',
  stoke_note: 'Burns spare Remains while you hunt. Spare Bones burn when a hunt begins.',
  stoke_setting: 'Setting…',
  stoke_set: 'Auto-Burn: {rule}',
  /* the stoke rule's "Sell the rest" (1250-flame-sell-rest.sql): the Remains the fire does not take are sold while you hunt */
  sell_rest: 'Sell the Rest',
  sell_rest_on: 'Sell the rest: On',
  sell_rest_off: 'Sell the rest: Off',
  /* the Bones over the amount to keep burn when a hunt begins (3186-hearth-spare-bones.sql) */
  bones: 'Burn Spare Bones',
  bones_keep: 'Bones to Keep',
  bones_on: 'Burn Spare Bones: On',
  bones_off: 'Burn Spare Bones: Off',
  bones_kept: 'Bones to Keep: {n}',
});
