// ════════════════════════════════════════════════════════════════════════
// src/shell/basic-setup.js — A WEAPON TYPE'S BASIC BAR, RESOLVED AGAINST WHAT THE SERVER SAYS THE HERO HAS.
//
// PURE. The Hunt prep builder's Basic setup (windows/hunt-prep/builder.js) and the new spell prompt's Add to bar
// (bar-assign.js addMovesOrOpen) write moves the same way, from the one row of src/data/basic-setups.js:
//   basicBar(o)            twenty slots in the wire shape for the setup's discipline (the server's), or null
//   basicStance(d)        the fight style its role starts with (rule-subjects.js ROLE_DEFAULTS), or null
//   basicMoves(d, skills)  the setup's moves the hero can cast now, in its rule set's order, then the heal
//   moveSlot(id, d)        one move's slot: its role rule set's own trigger and rune supply (rule-subjects.js
//                          ROLE_RULES), else its suggested trigger (conditions.js suggestedConditions)
//   moveReady(id, d, sk)   can a hero of discipline `d` at skills `sk` cast it now (its list, its unlock level)
// Every input is the server's projection: `discipline` from hunt_settings (or the setup's read), `skills` from
// skillsOf, `carried` from carriedOf, `stored` from bankOf (a start draws food and drink from Storage, 1127/1197).
// A skill the server has not stated reads as level 1, so a move waiting for a level stays off (fail safe, CLAUDE.md §6). Nothing here sends: the builder's Save is the one intent.
// ════════════════════════════════════════════════════════════════════════
import { BASIC_SETUPS } from '../data/basic-setups.js';
import { ROLE_DEFAULTS, ROLE_RULES } from '../data/rule-subjects.js';
import { ABILITIES, abilitySkill, learnedMove, withUltimates } from '../data/abilities.js';
import { CONSUMABLES } from '../data/consumables.js';
import { BAR_SLOTS } from '../data/hunt-hud.js';
import { suggestedConditions } from '../core/hunt/conditions.js';
import { storeFoodAt } from '../core/store-food.js';

const SLOTS = BAR_SLOTS.rows * BAR_SLOTS.cols;
const copy = (v) => JSON.parse(JSON.stringify(v));

/** The basic setup row of discipline `d`, or null. */
export const basicSetupOf = (d) => (typeof d === 'string' && Object.prototype.hasOwnProperty.call(BASIC_SETUPS, d) ? BASIC_SETUPS[d] : null);

/** The fight style discipline `d`'s role starts with: one press brings back the whole default, the bar and the style. */
export function basicStance(d) {
  const row = basicSetupOf(d);
  return row && ROLE_DEFAULTS[row.role] ? ROLE_DEFAULTS[row.role].stance : null;
}

const levelIn = (skills, skill) => {
  const r = skills && skills[skill];
  return r && Number.isInteger(r.level) ? r.level : 1;
};

/** Can a hero of discipline `d` cast move `id` now: its own list or every list's (Mend), and its skill at its unlock level. */
export function moveReady(id, d, skills, trees = null) {
  const r = ABILITIES[id];
  if (!r || r.active === false || !(r.universal || r.disciplines.includes(d))) return false;
  if (learnedMove(id, trees) !== id) return false;
  return !r.unlock || levelIn(skills, abilitySkill(r)) >= r.unlock;
}

/** Move `id` as a slot in the wire shape: as discipline `d`'s role rule set writes it (its measured trigger, its Plain store
    rune), else with its suggested trigger and no rune named (the server buys the family's Plain rune then: runeSupplyOf). */
export function moveSlot(id, d) {
  const row = basicSetupOf(d);
  const ruled = row ? (ROLE_RULES[row.role] || []).find((s) => s.action.id === id) : null;
  const action = ruled ? copy(ruled.action) : { type: 'ability', id };
  return { action, conditions: ruled ? copy(ruled.conditions) : suggestedConditions(action), join: 'and' };
}

/** The moves of discipline `d`'s basic setup that a hero at `skills` can cast now: its rule set's order, then the heal. [] with no row. */
export function basicMoves(d, skills, trees = null) {
  const row = basicSetupOf(d);
  const now = !row ? [] : (ROLE_RULES[row.role] || []).map((s) => s.action.id).concat(row.heal ? [row.heal] : [])
    .filter((id, i, all) => all.indexOf(id) === i && moveReady(id, d, skills));
  return trees ? withUltimates(now, d, trees) : now;
}

/* A supply slot: the item, with the condition a new slot of it starts with (food under half HP, drink under 30% mana). */
const supplySlot = (id) => { const action = { type: 'consume', id }; return { action, conditions: suggestedConditions(action), join: 'and' }; };

/* The own food or drink `rows` hold the most of (a tie to the lower id), or null: the store's comes behind it. */
function ownMost(rows, kind) {
  let best = null;
  for (const l of rows) {
    const c = CONSUMABLES[l.id];
    if (!c || c.kind !== kind || c.source !== 'own' || !(l.qty > 0)) continue;
    if (!best || l.qty > best.qty || (l.qty === best.qty && l.id < best.id)) best = l;
  }
  return best ? best.id : null;
}

const rowsOf = (v) => (Array.isArray(v) ? v : []);
function together(a, b) {
  const m = new Map();
  for (const l of rowsOf(a).concat(rowsOf(b))) m.set(l.id, (m.get(l.id) || 0) + l.qty);
  return [...m].map(([id, qty]) => ({ id, qty }));
}

/* THE HERO'S OWN FOOD OR DRINK, wherever it is kept: a finished Work job's goods land in Storage, and the bag alone took them off the bar
   (2026-12-23). In a hunt the hunt bag's comes first, since that hunt eats from it; Storage's still names the slot for the next start. */
const ownSupply = (o, kind) => (o.hunting ? ownMost(rowsOf(o.carried), kind) : null) || ownMost(together(o.carried, o.stored), kind);

/**
 * THE BASIC BAR of the setup's weapon type, or null when its discipline has no row (none sent yet).
 *   o.discipline  the setup's ability discipline, the server's
 *   o.skills      { skill: { level } } (skillsOf), or null
 *   o.trees       { tree: steps learned } of the weapon in hand (treesOf), or null: its Ultimate Ability takes its place on the bar
 *   o.carried     [{ id, qty }] (carriedOf), or null
 *   o.stored      [{ id, qty }] the account's Storage (bankOf), or null
 *   o.hunting     true while `carried` is an open hunt's bag
 *   o.level       the hero's Level: the store food it buys (core/store-food.js); none, the row's
 * Moves first (its rule set's order, then the heal), then food (own, store), then drink (own, store); the rest empty.
 */
export function basicBar(o) {
  const d = o && o.discipline;
  const row = basicSetupOf(d);
  if (!row) return null;
  const supplies = [ownSupply(o, 'food'), Number.isInteger(o.level) ? storeFoodAt(o.level) : row.food, ownSupply(o, 'drink'), row.drink].filter(Boolean);
  const moves = basicMoves(d, o.skills, o.trees);
  const bar = moves.map((id) => moveSlot(id, d)).concat(supplies.map(supplySlot)).slice(0, SLOTS);
  while (bar.length < SLOTS) bar.push(null);
  return bar;
}
