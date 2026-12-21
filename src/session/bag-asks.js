// ════════════════════════════════════════════════════════════════════════
// src/session/bag-asks.js — A HERO'S ITEM MARKS AND SAVED SETUPS, AS ONE ASK EACH (moved out of character-session.js, v0.3.36).
//
//   askLock(cs, item, locked)        hr_item_lock: lock (or unlock) an item so no bulk sale can take it; the server keeps the lock
//   askLootRule(cs, item, rule)      hr_loot_rule_set: the item's loot plan (keep, deposit, sell: run by loot-intents.js; open_*: a
//                                    ground's cache, 1438-ground-caches.sql) or its pickup filter (ignore)
//   askPresetSave(cs, preset, name)  hr_hunt_preset_save: the current action set and gear as a hunt preset (the server snapshots its own state)
//   askPresetApply(cs, preset)       hr_hunt_preset_apply: a saved preset back on, its gear from the bag and its action set
//
// Each names the hero's slot and its own words only, through the hero's one tracked ask (CharacterSession._ask): the screen
// changes only from the server's answer. A malformed word is refused here as `bad_intent` and never sent.
// ════════════════════════════════════════════════════════════════════════
import { newIdem } from './catch-up.js';

/** An item or ground id as the server spells it. */
export const ITEM = /^[a-z0-9_]{1,64}$/;
const LOOT_RULES = Object.freeze(['keep', 'deposit', 'sell', 'ignore', 'open_gear', 'open_parts', 'open_coin']);
const BAD = Object.freeze({ ok: false, error: 'bad_intent' });
const presetOk = (preset) => Number.isInteger(preset) && preset >= 0 && preset <= 7;

export async function askLock(cs, item, locked) {
  const server = cs._server;   // the hero's own link (src/session/server.js, through catch-up.js)
  if (cs._closed || !ITEM.test(String(item))) return { ...BAD };
  return cs._ask('item_lock', () => server.rpc('hr_item_lock', { p_slot: cs.slot, p_item: item, p_locked: locked === true, p_idem: newIdem() }));
}

export async function askLootRule(cs, item, rule) {
  const server = cs._server;   // the hero's own link (src/session/server.js, through catch-up.js)
  if (cs._closed || !ITEM.test(String(item)) || !LOOT_RULES.includes(rule)) return { ...BAD };
  return cs._ask('loot_rule_set', () => server.rpc('hr_loot_rule_set', { p_slot: cs.slot, p_item: item, p_rule: rule, p_idem: newIdem() }));
}

export async function askPresetSave(cs, preset, name) {
  const server = cs._server;   // the hero's own link (src/session/server.js, through catch-up.js)
  const n = String(name || '').trim().slice(0, 24);
  if (cs._closed || !presetOk(preset) || !n) return { ...BAD };
  return cs._ask('hunt_preset_save', () => server.rpc('hr_hunt_preset_save', { p_slot: cs.slot, p_preset: preset, p_name: n, p_idem: newIdem() }));
}

export async function askPresetApply(cs, preset) {
  const server = cs._server;   // the hero's own link (src/session/server.js, through catch-up.js)
  if (cs._closed || !presetOk(preset)) return { ...BAD };
  return cs._ask('hunt_preset_apply', () => server.rpc('hr_hunt_preset_apply', { p_slot: cs.slot, p_preset: preset, p_idem: newIdem() }));
}
