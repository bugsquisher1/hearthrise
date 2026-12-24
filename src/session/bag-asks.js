// ════════════════════════════════════════════════════════════════════════
// src/session/bag-asks.js — A HERO'S ITEM MARKS AND SAVED SETUPS: THE SHAPE OF EACH ASK (moved out of character-session.js, v0.3.36).
//
//   lockAsk(slot, item, locked)      hr_item_lock: lock (or unlock) an item so no bulk sale can take it; the server keeps the lock
//   lootRuleAsk(slot, item, rule)    hr_loot_rule_set: the item's loot plan (keep, deposit, sell: run by loot-intents.js; open_*: a
//                                    ground's cache, 1438-ground-caches.sql) or its pickup filter (ignore)
//   presetSaveAsk(slot, preset, name)  hr_hunt_preset_save: the current action set and gear as a hunt preset (the server snapshots its own state)
//   presetApplyAsk(slot, preset)     hr_hunt_preset_apply: a saved preset back on, its gear from the bag and its action set
//
//   shownRisk(risk)                  hr_hunt_enter's and hr_hunt_restart's p_risk (1912-party-told-before-bold.sql): the Risk the page showed for a friend's running hunt
//                                    (src/shell/go-ask.js friendRisk), refused by the server when it plays another now; nothing for any other hunt
//
// Each of the first four answers { verb, send(server) } for CharacterSession's one tracked ask (lockItem, setLootRule, savePreset, applyPreset: this._ask),
// or null for a malformed word, which is refused there as `bad_intent` and never sent. Each names the hero's slot and its own words only.
// Pure but for the idempotency key.
// ════════════════════════════════════════════════════════════════════════
import { newIdem } from './catch-up.js';

/** An item or ground id as the server spells it. */
export const ITEM = /^[a-z0-9_]{1,64}$/;
const LOOT_RULES = Object.freeze(['keep', 'deposit', 'sell', 'ignore', 'open_gear', 'open_parts', 'open_coin']);
const presetOk = (preset) => Number.isInteger(preset) && preset >= 0 && preset <= 7;

export const shownRisk = (risk) => (typeof risk === 'string' && risk ? { p_risk: risk } : null);

export function lockAsk(slot, item, locked) {
  if (!ITEM.test(String(item))) return null;
  return { verb: 'item_lock', send: (server) => server.rpc('hr_item_lock', { p_slot: slot, p_item: item, p_locked: locked === true, p_idem: newIdem() }) };
}

export function lootRuleAsk(slot, item, rule) {
  if (!ITEM.test(String(item)) || !LOOT_RULES.includes(rule)) return null;
  return { verb: 'loot_rule_set', send: (server) => server.rpc('hr_loot_rule_set', { p_slot: slot, p_item: item, p_rule: rule, p_idem: newIdem() }) };
}

export function presetSaveAsk(slot, preset, name) {
  const n = String(name || '').trim().slice(0, 24);
  if (!presetOk(preset) || !n) return null;
  return { verb: 'hunt_preset_save', send: (server) => server.rpc('hr_hunt_preset_save', { p_slot: slot, p_preset: preset, p_name: n, p_idem: newIdem() }) };
}

export function presetApplyAsk(slot, preset) {
  if (!presetOk(preset)) return null;
  return { verb: 'hunt_preset_apply', send: (server) => server.rpc('hr_hunt_preset_apply', { p_slot: slot, p_preset: preset, p_idem: newIdem() }) };
}

/** A line of the owner's own, put away for good: a returned item's, or that of new scrolls. Null for any other. Pure until sent. */
export function noticeSeenAsk(slot, n) {
  if (n.kind === 'returned') return { verb: 'return_seen', send: (server) => server.rpc('hr_return_seen', { p_slot: slot, p_id: n.id }) };
  return n.kind === 'scroll' ? { verb: 'scroll_seen', send: (server) => server.rpc('hr_scroll_seen', { p_slot: slot }) } : null;
}
