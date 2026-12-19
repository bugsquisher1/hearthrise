// ════════════════════════════════════════════════════════════════════════
// src/shell/setup-words.js — WHEN EVERY SETUP SLOT IS USED, IN WORDS. PURE.
//
// Saving a setup is free (redesign direction 9, 1049-setups-free.sql): every hero holds the whole limit and nothing sells another.
// The count comes from `setup_slots` or hr_setup_locked's answer; nothing here knows the limit.
// ════════════════════════════════════════════════════════════════════════

/** "This hero's 5 setup slots are full. Delete one to save a new setup." */
import { t } from '../render/player-text.js';
export function setupFullWords(count) {
  const held = count === 1 ? t('shell.this_heros_1_setup_slot_is_full') : t('shell.this_heros_setup_slots_are_full', { vcount: count });
  return t('shell.delete_one_to_save_a_new_setup', { held });
}
