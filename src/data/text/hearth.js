// ════════════════════════════════════════════════════════════════════════
// src/data/text/hearth.js — THE HEARTH PANEL'S WORDS: THE COMPANY FLAME (src/shell/windows/hearth.js, src/shell/hearth-model.js;
//   21-flame-temper-imbue-loot.md section 1.5, its lines as written there).
//
// One row per label, read by t('hearth.<key>'). LABELS, NOT SENTENCES (CLAUDE.md §10): a value beside its name, never an explanation.
// Every number in a row is the server's (the `flame` section, src/session/flame-sections.js) or an answer's own counts.
// ════════════════════════════════════════════════════════════════════════

export const HEARTH_TEXT = Object.freeze({
  /* the panel's head: Flame Level, then the height against the room, the Rare chance the height gives, the burn while heroes hunt */
  title_level: 'Inner Flame · Level {level}',
  height: 'Height {now} / {room}',
  chance: 'Rare chance +{pct}%',
  burns: 'Burns {n} an hour per hunting hero',
  full: 'Flame is full',

  /* the Remains in this hero's bag the fire takes (the section's fuel list), one row each with its Burn */
  remains_head: 'Remains in bag',
  remains_none: 'No Remains in bag',
  burn: 'Burn',
  burn_label: 'Burn {item}',
  burning: 'Burning…',
  burned: 'Burned {n}',
  burned_kept: 'Burned {n} · {kept} kept, flame full',

  /* the stoke rule (the plan's): what a hunt's dropped Remains burn up to */
  stoke_label: 'Stoke',
  keep_full: 'Keep full',
  keep_two_thirds: 'Keep 2/3',
  keep_off: 'Off',
  stoke_note: 'Remains no trade uses burn up to this',
  stoke_setting: 'Setting…',
  stoke_set: 'Stoke: {rule}',
});
