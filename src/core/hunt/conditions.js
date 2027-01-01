// ============================================================
// src/core/hunt/conditions.js — THE CONDITIONAL ACTION ENGINE (Tyler 2026-10-18)
//
// ONE deterministic condition system for every combat action a hero takes:
// an ability (abilities.js), a food or a drink (consumables.js), and the ammo
// a basic attack looses (damage.js). Not a scripting language: a slot is
//   { action: { type, id }, conditions: [≤ MAX_CONDITIONS { metric, op, value, subject? }], join,
//     enabled?: false (switched Off), ignore?: [≤ MAX_IGNORED monster ids] }
// and the hero's BAR is a list of slots. Slot order IS priority: when an
// action lane is free, its slots are walked in order and the first one whose
// conditions pass AND whose action can happen fires; the next is the fallback
// (a choice with no stock, no target, no mana or a closed lane falls through).
// Ties never arise: slot order is total, and inside a slot every candidate
// (an aim, an ally) is ordered by unit id. The RULE ID is the slot's index in
// the stored bar; every decision event carries it (`rule`) and which
// conditions passed (`pass`, a bit per condition, so it is bounded).
//
// A SLOT DOES EXACTLY WHAT THE SCREEN SAYS (Tyler 2026-10-23, audit c21/c23/c24).
// A slot with no conditions fires whenever it is ready ("whenever it is ready", the
// Configure action's words): nothing hidden stands behind it. The conditions a NEW
// slot starts with (suggestedConditions: an ability's own trigger, food under
// CONSUMABLE_RULES.foodBelowPct, drink under drinkBelowPct) are written ON the slot,
// where the player sees and edits them; the old per-hero eat-at / drink-at settings
// are retired. A slot switched Off (`enabled: false`) never fires; a slot that
// aims at monsters (an attack, or an ability at a monster) with ignored monsters
// never fires AT one of them, nor while the hero's own target is one; a food,
// drink, heal or shield slot is never held back by them. Each lane with no slot of its own takes its defaults: the role's rule set
// (src/data/rule-subjects.js ROLE_RULES, its triggers written as real conditions)
// for abilities and the loaded ammo for the basic attack. Food and drink have NONE
// (Tyler 2026-10-21: the game never picks a supply): a new hero, whose stored bar
// holds nothing, runs the start kit's bar (src/data/start-kit.js START_BAR).
//
// TARGETS IN RANGE (enemies_in_range) counts what the slot could be aimed at; a
// slot saved with enemies_in_aoe on an action that hits one reads as it.
//
// THE AREA FOOTPRINT (enemies_in_aoe; the area a shot or a cast hits). A
// footprint is an n x n square of tiles placed on a candidate AIM: every
// engaged monster the hero can reach (range + line of sight). An odd n is
// centred on the aim; an EVEN n has no centre, so it is placed with the aim
// on the cell at index n/2 - 1 from its north-west corner (a 4x4 covers aim
// -1 .. aim +2 on both axes, reaching south-east). Fixed, so the same world
// always counts the same. The metric is the most monsters any aim covers; the
// action fires at that aim (ties: the hero's own target, then the lowest id).
//
// STOP RULES ({ conditions, join, forMs }; the hero's options.stop_rules): a
// hero whose stop rule has held forMs without a break ends its hunt `rule`
// at its next swing boundary (action-rules.js END_ORDER). The hold is
// persisted on its unit (`ruleHold`), so a settle cut never resets it.
//
// INJECTED (inst.heroes[unitId]): `slots` (the bar, normalised) or the
// shorthand `bar` (ability ids, each a slot with no conditions), `stopRules`,
// `hs` (its supplies), `range`, `ammo`, `items` (the server's item catalogue;
// the static one when absent).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ============================================================

import { cursedBy, strongFell } from './pack-state.js';
import { METRICS, OPERATORS, MAX_CONDITIONS, MAX_STOP_RULES, MAX_IGNORED, STOP_HOLD_MS, ACTION_TYPES, ATTACK_KINDS, VALUE_IDS } from '../../data/condition-metrics.js';
import { ABILITIES, ABILITY_RULES, suggestedTrigger, areaSpec, isMove, pairOf, pairedWith, actionAs, isUltimate, rivalsOf, withUltimates } from '../../data/abilities.js';
import { CONSUMABLES, CONSUMABLE_RULES, ownVersionOf } from '../../data/consumables.js';
import { SUPPLIES } from '../../data/supplies.js';
import { ITEMS } from '../../data/items.js';
import { MONSTERS } from '../../data/monsters.js';
import { isBossRow } from '../../data/bosses.js';
import { ROLE_RULES } from '../../data/rule-subjects.js';
import { cheb, dist2, los } from './grid.js';
import { makeEvent } from './events.js';
import { BASIC_INDEX, FREE_RUNGS } from '../../data/supply-basics.js';
import { startBarAt } from '../store-food.js';
import { HUNT_ROLES, shootsItem } from '../../data/hunt-roles.js';
import { footprint, inFootprint, place, covers, tilesMax } from './shapes.js';
import { castsCovering, hiding } from './marks.js';
import { elementPermille } from '../elements.js';
import { typePmOf } from '../combat.js';
import { bared, heldThere } from './targeting.js';
import { STATUSES } from '../../data/statuses.js';
import { isBare } from './status-effects.js';
import { SPIRIT_BLADES } from '../../data/spirit-blades.js';
import { bladesHome, bladesAway } from './spirit-blades.js';
import { FOE_ATTACK_SPELLS } from '../../data/foe-attacks.js';
import { RUNE_ON_EMPTY, isRune, runeTierOf } from '../../data/runes.js';
import { engagedFoesOf, alliesByIdOf, livingHeroesOf } from './unit-index.js';
import { sideOf, isHero, isMonster } from './sides.js';
import { roleIdOf } from './monster-roles.js';
import { rangeOf } from './shooters.js';
import { rowFor, shapeNow } from './talent-rows.js';

/* ruleHold: ms each stop rule has held, by its stable rule id (null = none held).
   ruleWait: the last `rule_wait` reported, per lane ('ruleId:why'), so it is reported once; '#' + a rule id: its last `rule_passed`.
   Both are keyed by STABLE rule id, never by position. */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([['ruleHold', 'json'], ['ruleWait', 'json']]),
  world: Object.freeze([]),
  pack: Object.freeze([]),
});

const int = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : 0; };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const METRIC = new Map(METRICS.map((m) => [m.id, m]));
const JOINS = Object.freeze(['and', 'or']);
/* Which lane a slot's action takes. */
export const LANE_OF = Object.freeze({ ability: 'ability', consume: 'consume', attack_with_item: 'attack' });

/* ── THE SLOT, NORMALISED ─────────────────────────────────────────────── */

/* A stable rule id: [a-z0-9_], at most 24. */
const RULE_ID = /^[a-z0-9_]{1,24}$/;

/** A stored slot in the engine's shape: an ability id is a slot with no conditions; null / junk is null.
    `enabled` false = switched Off; `ignore` = the monster ids it never fires at (slotProblem validates both). */
export function normalizeSlot(s) {
  if (typeof s === 'string') return { id: null, action: { type: 'ability', id: s }, conditions: [], join: 'and' };
  if (!isObj(s) || !isObj(s.action)) return null;
  return {
    id: typeof s.id === 'string' && RULE_ID.test(s.id) ? s.id : null,
    action: { type: String(s.action.type), id: String(s.action.id),
      ...(typeof s.action.store === 'string' ? { store: s.action.store } : {}),
      /* a spell's rune supply (runeSupplyOf), as stored: slotProblem refuses a bad one */
      ...(s.action.own !== undefined ? { own: Array.isArray(s.action.own) ? s.action.own.slice() : s.action.own } : {}),
      ...(s.action.onEmpty !== undefined ? { onEmpty: s.action.onEmpty } : {}) },
    conditions: Array.isArray(s.conditions) ? s.conditions.map((c) => (isObj(c) ? { metric: c.metric, op: c.op, value: c.value,
      ...(c.subject !== undefined && c.subject !== null ? { subject: c.subject } : {}) } : null)) : [],
    join: s.join === 'or' ? 'or' : 'and',
    ...(s.enabled === false ? { enabled: false } : {}),
    ...(Array.isArray(s.ignore) && s.ignore.length ? { ignore: s.ignore.slice() } : {}),
  };
}

/** Does slot `slot` ignore monster unit `m` (its kind is on the slot's ignore list)? */
export const ignores = (slot, m) => !!(slot && Array.isArray(slot.ignore) && slot.ignore.length && isMonster(m) && slot.ignore.includes(m.kind));

/* The ability targets that are MONSTERS (abilities.js TARGETS): the only ones an ignore list can mean. */
const MONSTER_TARGETS = Object.freeze(['taunt', 'mark', 'enemy', 'area', 'line', 'ring']);
/** Does `slot` aim at monsters (an attack item, or an ability whose target is a monster)? An IGNORE LIST
    binds only these (Coordinator 2026-10-23): a food, a drink, a heal or a shield aims at a hero, so a hero
    fighting an ignored monster still eats, drinks and heals. */
export function aimsAtMonsters(slot) {
  const a = slot && slot.action;
  if (!a) return false;
  if (a.type === 'attack_with_item') return true;
  return a.type === 'ability' && !!ABILITIES[a.id] && MONSTER_TARGETS.includes(ABILITIES[a.id].target);
}

/* ── VALIDATION (the server's hr_hunt_bar_check / hr_hunt_stop_rules_check, mirrored) ── */

/** The item kind an action id names, or null: abilities by row, food/drink by kind or item, ammo by supply row. */
function actionKnown(type, id) {
  if (type === 'ability') return !!ABILITIES[id];
  /* ONE item, crafted or a store row (Tyler 2026-10-21: the game never picks; no "Any food"). */
  if (type === 'consume') return Object.prototype.hasOwnProperty.call(CONSUMABLES, id);
  /* An attack item is a carried ammo line some weapon can shoot (attackItem): no rune, no whetstone. */
  if (type === 'attack_with_item') return Object.prototype.hasOwnProperty.call(ATTACK_KINDS, id) || attackItem(id);
  return false;
}
/* The roles that shoot (hunt-roles.js shootsItem decides what each can loose). */
const SHOOTERS = Object.freeze(Object.keys(HUNT_ROLES));
/** May an attack slot name item `id`? A carried ammo line some weapon can loose as a shot (hunt-roles.js shootsItem:
    an arrow or a bolt). A rune fuels spells only (Tyler 2026-10-23) and a whetstone sharpens a Melee weapon worn in
    the ammo slot, no one's shot (Andy a41): neither is an attack item. The server's hr_hunt_action_ids, pinned. */
export function attackItem(id) {
  return !!(SUPPLIES[id] && SUPPLIES[id].kind === 'ammo' && SHOOTERS.some((r) => shootsItem(r, ITEMS[id])));
}

/** THE STORE RUNE A SPELL SLOT MAY NAME (`action.store`): a rune spell's slot opts into
    buying a store row of its family, of any tier, once the carried runes are gone (designer
    2026-10-21: a default bar never buys one unseen; the rune ladder, Tyler 2026-11-05). A tier
    above the hero's level is a place kept on the bar and waits (abilities.js runeFor). Nothing
    else carries one: a food or drink slot names its ONE item. True when `store` fits the action. */
function storeFits(type, id, store) {
  const b = typeof store === 'string' && Object.prototype.hasOwnProperty.call(BASIC_INDEX, store) ? BASIC_INDEX[store] : null;
  if (!b || type !== 'ability' || !ABILITIES[id] || !ABILITIES[id].rune) return false;
  const family = ITEMS[ABILITIES[id].rune] && ITEMS[ABILITIES[id].rune].family;
  return !!family && !!ITEMS[b.partner] && ITEMS[b.partner].family === family;
}

/* Every rune of `family` in the catalogue, lowest tier first (a tie to the lower id): the order a slot's ticked list is
   stored in, the same rows as the server's hr_hunt_rune_spells() `runes` (tools/gen-catalogues.mjs). */
const FAMILY_RUNES = new Map();
function familyRunes(family) {
  if (!FAMILY_RUNES.has(family)) {
    FAMILY_RUNES.set(family, Object.freeze(Object.keys(ITEMS).filter((id) => isRune(ITEMS[id]) && ITEMS[id].family === family && runeTierOf(ITEMS[id]))
      .sort((a, b) => (runeTierOf(ITEMS[a]) - runeTierOf(ITEMS[b])) || (a < b ? -1 : 1))));
  }
  return FAMILY_RUNES.get(family);
}

/**
 * THE RUNE SUPPLY OF A SPELL'S SLOT (Tyler 2026-11-08, RUNE SUPPLY PER SLOT; src/data/runes.js RUNE_ON_EMPTY):
 * { family, runes (every rune of the family, lowest tier first), own (the carried runes the player ticked, in that
 * order: none = "Use carried runes" is off), store (the store rune it buys, or null), onEmpty ('store' | 'leave') },
 * or null for an action that spends no rune. A slot that says nothing ticks every rune of the family and buys from the
 * rune shop (Tyler 2026-11-08: "Yes make the default to buy from the shop"), the store rune it names, else the family's
 * tier-1 one: the server's hr_hunt_slot_check stores the same, so one rule reads a slot everywhere (the engine's runeFor,
 * the bar's cost line and Configure action).
 */
export function runeSupplyOf(action) {
  const row = action && action.type === 'ability' ? ABILITIES[action.id] : null;
  const family = row && row.rune && ITEMS[row.rune] ? ITEMS[row.rune].family : null;
  if (!family) return null;
  const runes = familyRunes(family);
  const own = Array.isArray(action.own) ? runes.filter((id) => action.own.includes(id)) : runes.slice();
  const onEmpty = RUNE_ON_EMPTY.includes(action.onEmpty) ? action.onEmpty : 'store';
  const named = typeof action.store === 'string' ? action.store : null;
  const store = named || (onEmpty === 'store' ? plainRuneOf(runes) : null);
  return { family, runes, own, store, onEmpty };
}

/* The rune shop's tier-1 rune of a family: the store row partnering its lowest-tier rune (supply-basics.js; every family has one,
   tools/gen-catalogues.mjs refuses a family without). */
function plainRuneOf(runes) {
  const b = Object.values(BASIC_INDEX).find((x) => x && x.partner === runes[0]);
  return b ? b.id : null;
}

/** Why a slot's rune supply is refused, or null (the server's hr_hunt_slot_check, the same rule): what runeSupplyOf reads
    off the slot must be what the slot says, so `own` lists runes of the spell's family, each once, and `onEmpty` is a
    RUNE_ON_EMPTY word; "buy" names a store rune and "leave" names none; and "leave" needs a ticked rune to run out of.
    A slot that spends no rune carries neither. */
function runeSupplyProblem(a) {
  const sup = runeSupplyOf(a);
  if (!sup) return a.own !== undefined ? { error: 'bad_own' } : a.onEmpty !== undefined ? { error: 'bad_on_empty' } : null;
  if (a.own !== undefined && (!Array.isArray(a.own) || a.own.length !== sup.own.length)) return { error: 'bad_own' };
  if (a.onEmpty !== undefined && a.onEmpty !== sup.onEmpty) return { error: 'bad_on_empty' };
  if ((sup.onEmpty === 'store') !== !!sup.store) return { error: 'bad_store' };
  return sup.onEmpty === 'leave' && !sup.own.length ? { error: 'bad_on_empty' } : null;
}

/** Why a condition is refused, or null. `stop` = in a stop rule (no slot to read). */
function conditionProblem(c, stop) {
  if (!isObj(c)) return 'bad_condition';
  const extra = Object.keys(c).filter((k) => !['metric', 'op', 'value', 'subject'].includes(k));
  if (extra.length) return 'bad_condition';
  const m = METRIC.get(c.metric);
  if (!m || (stop && m.slotOnly)) return 'bad_metric';
  if (!m.ops.includes(c.op) || !OPERATORS[c.op]) return 'bad_op';
  if (m.range) { if (!Number.isInteger(c.value) || c.value < m.range[0] || c.value > m.range[1]) return 'bad_value'; }
  else if (m.value === 'bool') { if (typeof c.value !== 'boolean') return 'bad_value'; }
  /* a named value (an effect, a move): one of its kind's ids, the server's `vals` */
  else if (VALUE_IDS[m.value]) { if (!VALUE_IDS[m.value].includes(c.value)) return 'bad_value'; }
  if (m.subject) {
    if (c.subject !== undefined && !Object.prototype.hasOwnProperty.call(m.subject, c.subject)) return 'bad_subject';
    if (stop && c.subject === 'item') return 'bad_subject';
  } else if (c.subject !== undefined) return 'bad_subject';
  return null;
}

function conditionsProblem(conds, join, stop) {
  if (conds !== undefined && !Array.isArray(conds)) return { error: 'bad_condition' };
  const list = conds || [];
  if (list.length > MAX_CONDITIONS) return { error: 'too_many_conditions' };
  if (join !== undefined && (!JOINS.includes(join) || (!stop && join !== 'and'))) return { error: 'bad_join' };
  for (let i = 0; i < list.length; i++) {
    const why = conditionProblem(list[i], stop);
    if (why) return { error: why, condition: i };
  }
  return null;
}

/** Why a slot's On/Off and ignored monsters are refused, or null (the server's hr_hunt_slot_check, mirrored). */
function switchProblem(s) {
  if (s.enabled !== undefined && typeof s.enabled !== 'boolean') return { error: 'bad_enabled' };
  if (s.ignore === undefined) return null;
  if (!Array.isArray(s.ignore)) return { error: 'bad_ignore' };
  if (s.ignore.length > MAX_IGNORED) return { error: 'too_many_ignored' };
  if (!s.ignore.every((id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(MONSTERS, id)) || new Set(s.ignore).size !== s.ignore.length) return { error: 'bad_ignore' };
  return null;
}

/** Why one stored slot is refused, or null (null itself is an empty slot). */
export function slotProblem(s) {
  if (s === null || typeof s === 'string') return s === null || ABILITIES[s] ? null : { error: 'bad_action' };
  if (!isObj(s) || !isObj(s.action)) return { error: 'bad_action' };
  if (Object.keys(s).some((k) => !['id', 'action', 'conditions', 'join', 'enabled', 'ignore'].includes(k))) return { error: 'bad_slot' };
  const sw = switchProblem(s);
  if (sw) return sw;
  if (s.id !== undefined && !(typeof s.id === 'string' && RULE_ID.test(s.id))) return { error: 'bad_slot' };
  /* The retired "Any food" / "Any drink": the player names the item (refused in plain words). */
  if (s.action.type === 'consume' && (s.action.id === 'food' || s.action.id === 'drink')) return { error: 'choose_item' };
  if (!ACTION_TYPES[s.action.type] || typeof s.action.id !== 'string' || !actionKnown(s.action.type, s.action.id)) return { error: 'bad_action' };
  if (Object.keys(s.action).some((k) => !['type', 'id', 'store', 'own', 'onEmpty'].includes(k))) return { error: 'bad_action' };
  if (s.action.store !== undefined && !storeFits(s.action.type, s.action.id, s.action.store)) return { error: 'bad_store' };
  return runeSupplyProblem(s.action) || conditionsProblem(s.conditions, s.join, false);
}

/** Why a whole bar is refused, or null. `max` = the slot cap (ACTION_SET_LIMITS.slots). */
export function barProblem(slots, max) {
  if (!Array.isArray(slots)) return { error: 'bad_slots' };
  if (slots.length > max) return { error: 'too_many_slots' };
  for (let i = 0; i < slots.length; i++) {
    const p = slotProblem(slots[i]);
    if (p) return Object.assign({ slot: i }, p);
  }
  return null;
}

/** Why a stop-rule list is refused, or null. */
export function stopRulesProblem(rules) {
  if (!Array.isArray(rules)) return { error: 'bad_stop_rules' };
  if (rules.length > MAX_STOP_RULES) return { error: 'too_many_stop_rules' };
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    if (!isObj(r) || Object.keys(r).some((k) => !['id', 'conditions', 'join', 'forMs'].includes(k))) return { error: 'bad_stop_rule', rule: i };
    if (!Array.isArray(r.conditions) || !r.conditions.length) return { error: 'bad_stop_rule', rule: i };
    const f = r.forMs === undefined ? 0 : r.forMs;
    if (!Number.isInteger(f) || f < STOP_HOLD_MS.min || f > STOP_HOLD_MS.max || f % STOP_HOLD_MS.step) return { error: 'bad_hold', rule: i };
    const p = conditionsProblem(r.conditions, r.join, true);
    if (p) return Object.assign({ rule: i }, p);
  }
  return null;
}

/* ── THE SLOTS A HERO FIGHTS WITH ─────────────────────────────────────── */

/* THE STABLE RULE ID (Coordinator architecture check, 2026-10-18). A rule is known
   by an id stored WITH its slot, never by its position: the server stamps it on
   save from the slot's content (hr_hunt_slot_check: 'r' + md5, a repeat of the same
   content suffixed _2, _3 …), so a reorder or a copy keeps every id and an edit
   changes only the edited slot's. Priority is still slot order. A slot that
   reaches the engine unstamped (a test fixture) takes ruleIdOf, the same rule over
   an FNV-1a content hash. Defaults carry fixed ids (d_…). */
export function ruleIdOf(slot, prefix) {
  /* (Its ignored monsters are its content; switching it Off is not: the id survives an Off and On.) */
  const ign = Array.isArray(slot.ignore) && slot.ignore.length ? [slot.ignore.slice().sort()] : [];
  const text = JSON.stringify([slot.action ? [slot.action.type, slot.action.id] : null, slot.conditions || [], slot.join || 'and', slot.forMs ?? null, ...ign]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return (prefix || 'e') + h.toString(16).padStart(8, '0');
}
/* Ids made unique in order: the second copy of the same content is _2, and so on. */
function uniqueIds(list, prefix) {
  const seen = Object.create(null);
  return list.map((s) => {
    if (!s) return s;
    const base = s.id || ruleIdOf(s, prefix);
    seen[base] = (seen[base] || 0) + 1;
    return Object.assign({}, s, { id: seen[base] > 1 ? base + '_' + seen[base] : base });
  });
}

/* The basic attack with the loaded ammo, the attack lane's LAST resort after every
   attack slot (never a tablet). Food and drink have NO default (Tyler 2026-10-21: the
   game never picks a supply); a NEW hero's bar is the start kit's (start-kit.js
   START_BAR), placed only while the stored bar holds nothing at all. */
const DEFAULT_ATTACK = Object.freeze({ id: 'd_attack', action: Object.freeze({ type: 'attack_with_item', id: 'loaded' }), conditions: Object.freeze([]), join: 'and' });
/* The attack lane's default as a row (a bare fixture unit's only one). */
export const DEFAULT_ATTACK_ROW = Object.freeze({ rule: DEFAULT_ATTACK.id, slot: DEFAULT_ATTACK });

/**
 * WHICH AMMO A SHOT LOOSES (Tyler 2026-12-20: "Shouldn't I just click into the ammo slot to configure what ammo I'm using and when?"; it
 * replaces Andy #63's carried-first order, under which a Steel slot behind a worn Bronze never fired). THE AMMO YOU PICK IS THE AMMO YOU
 * SHOOT. The attack lane's rows (slotsFor) in the order a swing and a shot spell (abilities.js castShotOf) try them: a bar ammo slot WITH
 * conditions where it stands (a rule the player wrote: Steel on a boss), then the bar's other ammo in bar order (the pick), then the WORN
 * ammo (the lane's default, d_attack), the backup when nothing the bar names can fire. Each row pays its own way before the next is
 * tried: what the hero carries of it, then its store partner (shotPasses), so a pick the purse cannot buy falls to the next row.
 */
export function attackOrder(rows) {
  const kept = ORDERED.get(rows);
  if (kept) return kept;
  const ruled = [], plain = [];
  let worn = null;
  for (const r of rows) {
    if (r.rule === DEFAULT_ATTACK.id && !worn) worn = r;
    else ((r.slot.conditions || []).length ? ruled : plain).push(r);
  }
  const order = ruled.concat(plain, worn ? [worn] : []);
  /* (a lane's own frozen rows, slotsFor: the same order at every swing and shot of the bar, so it is worked out once) */
  if (Object.isFrozen(rows)) ORDERED.set(rows, Object.freeze(order));
  return order;
}
const ORDERED = new WeakMap();
/* A shot's one pass: `act` answers a slot's pick on carried stock, then its store partner (abilities.js shotLine), row by row. */
export function shotPasses(inst, u, h, rows, act, sc) {
  return pickSlot(inst, u, h, rows, act, sc, 'attack');
}

/**
 * WHERE A LANE'S DEFAULTS STAND on the bar: each fills the first EMPTY (null)
 * position, else goes on the end — the rule the server's settings view places
 * them by (hr_hunt_settings_view), so a rule id is the tablet the player sees.
 */
export function placeDefaults(list, defaults) {
  const out = list.slice();
  for (const d of defaults) {
    const i = out.indexOf(null);
    if (i >= 0) out[i] = d; else out.push(d);
  }
  return out;
}

/**
 * The hero's bar as the engine runs it: every stored slot (normalised; null = an
 * empty tablet), then the role's moves on a bar with no move (placeDefaults). `allowed(abilityId)` answers the move the hero's discipline
 * casts for it (hunt-spawn.js: true or its own id as it stands, another id the move that took over from it), nothing for none; `role` names its ROLE_RULES row, `level` its start food. Answers
 * [{ rule, slot }] in priority order, `rule` the slot's STABLE id (above).
 */
export function heroSlots(stored, role, allowed, level = 1) {
  return placeBar(stored, role, allowed, level).rows;
}

/** The slot `s` as the move `to` plays it: its action (actionAs), and a "this many monsters or more" the smaller area could hardly ever meet (the most
    it can hit, or more: a bow's Raking Shot at 3, read as a crossbow's Skewer) reads as that move's suggested count. hr_hunt_place_bar does the same. */
export function slotAs(s, to) {
  const out = Object.assign({}, s, { action: actionAs(s.action, to) }), top = areaTopOf(out, null);
  if (top > 1 && Array.isArray(s.conditions)) out.conditions = s.conditions.map((c) => (c.metric === 'enemies_in_aoe' && c.op === 'gte' && c.value >= top ? Object.assign({}, c, { value: ABILITY_RULES.areaMin }) : c));
  return out;
}

/* The role's rows with the Ultimate Abilities the hero has learned (`big`: its { d, steps }; abilities.js withUltimates) on them: one in another's place keeps
   that place's id, so a report still names the slot. hr_hunt_place_bar does the same. */
function bigDefaults(rows, big) {
  if (!big) return rows;
  const ids = rows.map((s) => s.action.id);
  return withUltimates(ids, big.d, big.steps).map((id) => {
    const same = rows[ids.indexOf(id)], was = same || rows.find((s) => rivalsOf(id).includes(s.action.id)), action = { type: 'ability', id };
    return same || normalizeSlot({ id: was ? was.id : 'd_' + id, action, conditions: suggestedConditions(action), join: 'and' });
  });
}

/** heroSlots' rows and `fresh`: it placed the start bar, whose store food its Level decides (hunt-spawn.js heroAtLevel). */
export function placeBar(stored, role, allowed, level = 1, learned = null) {
  /* A SAVED BAR IS READ, NEVER REWRITTEN: a slot naming a move this weapon no longer holds plays the move that took over from it (abilities.js moveOf, slotAs) */
  const named = (s) => {
    const to = s && s.action.type === 'ability' && allowed ? allowed(s.action.id) : null;
    return typeof to === 'string' && to !== s.action.id ? slotAs(s, to) : s;
  };
  const keep = (s) => !!s && !slotProblem(s) && (s.action.type !== 'ability' || !allowed || !!allowed(s.action.id));
  let list = uniqueIds((Array.isArray(stored) ? stored : []).map((raw) => normalizeSlot(raw)), 'e').map(named);
  const has = (lane) => list.some((s) => s && !slotProblem(s) && LANE_OF[s.action.type] === lane);
  const fresh = !list.some((s) => s && !slotProblem(s));   // (a saved slot of another weapon keeps the start food off, as hr_hunt_place_bar shows the bar: it was bought unseen)
  /* ...a default keeps its own move only: the job's list holds every weapon type's rows, and one another weapon plays is no slot here */
  const own = (s) => keep(s) && (!allowed || s.action.type !== 'ability' || [true, s.action.id].includes(allowed(s.action.id)));
  if (!has('ability')) list = placeDefaults(list, bigDefaults((ROLE_RULES[role] || []).map(normalizeSlot).filter(own), learned));
  if (fresh) list = placeDefaults(list, startBarAt(level).map(normalizeSlot));
  const out = [];
  /* `at`: the slot's place on the bar (0-based), so an event can name "slot 2". A slot switched OFF still holds its lane (no
     defaults stand in for it) but never fires; a store food whose own version it names only `buys` (consumables.js ownVersionOf). */
  const buys = (s) => s.action.type === 'consume' && ownVersionOf(s.action.id) !== ownVersionOf(s.action.id, list);
  /* ONE OF A PAIR (abilities.js `pair`, owner 2026-12-23: "so they can only choose one at a time"): the first of the two on the bar plays and a slot
     naming the other holds its place and never fires. Read here, so a bar no screen would write plays one of them as well */
  const paired = Object.create(null);
  const taken = (key, id) => (paired[key] || (paired[key] = id)) !== id;
  /* (ONE ULTIMATE A HERO: the first of them on the bar, and what it blocks holds its place and never fires) */
  const big = list.find((s) => keep(s) && s.enabled !== false && s.action.type === 'ability' && isUltimate(s.action.id));
  const second = (s) => {
    const p = s.action.type === 'ability' ? pairOf(s.action.id) : null;
    return p !== null && ((!!big && s !== big && (s.action.id === big.action.id || rivalsOf(big.action.id).includes(s.action.id))) || taken(p, s.action.id));
  };
  list.forEach((s, at) => { if (keep(s) && s.enabled !== false && !second(s)) out.push({ rule: s.id, slot: buys(s) ? { ...s, buys: true } : s, at }); });
  /* (THE ULTIMATE GOES FIRST, wherever its slot stands: the gold button is the first on the bar) */
  if (big) out.sort((a, b) => Number(b.slot.action === big.action) - Number(a.slot.action === big.action));
  out.push(DEFAULT_ATTACK_ROW);
  return { rows: out, fresh };
}

/** A hero's stop rules with their stable ids (the server's, else the content hash). */
export function heroStopRules(rules) {
  return uniqueIds((Array.isArray(rules) ? rules : []).map((r) => ({ id: typeof r.id === 'string' && RULE_ID.test(r.id) ? r.id : null,
    conditions: r.conditions, join: r.join === 'or' ? 'or' : 'and', forMs: Number.isInteger(r.forMs) ? r.forMs : 0 })), 's');
}

/** The rows `h` carries for one lane (heroSlots' rows, what the settle injects). */
export function slotsFor(h, lane) {
  if (!h || !Array.isArray(h.slots)) return NO_ROWS;
  let by = LANE_ROWS.get(h.slots);
  if (!by || by.n !== h.slots.length) { by = { n: h.slots.length, lanes: {} }; LANE_ROWS.set(h.slots, by); }
  return by.lanes[lane] || (by.lanes[lane] = Object.freeze(h.slots.filter((r) => r && r.slot && LANE_OF[r.slot.action.type] === lane)));
}
/* A bar's rows by lane, kept by the bar itself (lane/engine-cold-cost: three hooks asked it of every hero, every sub-step). A bar is
   replaced, never changed in place (hunt-spawn.js heroAtLevel), and a list grown under the key is read again. */
const LANE_ROWS = new WeakMap();
const NO_ROWS = Object.freeze([]);

/* ── THE FOOTPRINT ────────────────────────────────────────────────────── */

/* The n x n footprint is the one geometry's square (src/core/hunt/shapes.js), named here as it always was. */
export { footprint, inFootprint };

/** The item row an id names: the injected catalogue (the server's), else the static one. */
export const itemRow = (h, id) => (h && h.items && h.items[id]) || ITEMS[id] || null;
/** THE FREE ARROWS OR BOLTS of hero `h`'s weapon (2027-01-01: a bow put on after its free arrows went to Storage dealt nothing for the whole hunt).
 *  A bow or crossbow always has them, in the bag or not: the LAST resort of a swing (damage.js pickShot) and a cast (abilities.js castShotOf), once nothing
 *  worn or on the bar can shoot, so a carried or bought shot always goes first. Null for a weapon that shoots nothing. */
export const freeAmmoOf = (role, h) => (h && FREE_RUNGS.find((id) => shootsItem(role, itemRow(h, id), h.arm))) || null;

/* A slot action's footprint side: an area ability is 3 (the aim and its ring), an
   attack item its row's `area` (1 = one target), everything else 1. */
export function footprintOf(slot, h) {
  const a = slot.action;
  if (a.type === 'ability') return ABILITIES[a.id] && ABILITIES[a.id].target === 'area' ? areaSpec(ABILITIES[a.id]).n : 1;
  if (a.type === 'attack_with_item') { const r = itemRow(h, a.id); return Math.max(1, int(r && r.area) || 1); }
  return 1;
}

/* (unit-index.js: frozen lists, read once a sub-step in a swing) */
/* The foes of `u` in the fight (sides.js): what its slot can aim at. In a hunt, the engaged monsters. */
const engagedFoes = (inst, u) => engagedFoesOf(inst, sideOf(u));
/* Can `hero` reach `t` with `range` tiles: adjacent for 1, else range + line of sight. */
export function reaches(inst, hero, range, t) {
  const r = Math.max(1, int(range) || 1);
  if (r <= 1) return cheb(hero, t) <= 1;
  return dist2(hero, t) <= r * r && los(inst.grid, hero, t);
}

/* An ability slot whose row strikes a line or a ring round its hero (abilities.js areaSpec): its row, else null. The
   3x3 'area' keeps its footprint (footprintOf); both are shapes.js shapes. */
const shapedRow = (slot) => {
  const row = slot && slot.action.type === 'ability' ? ABILITIES[slot.action.id] : null;
  return row && (row.target === 'line' || row.target === 'ring') ? row : null;
};

/** The most monsters `slot`'s action can hit at once: a line's length, a ring's tiles (up to its maxHits), else every tile of
    its footprint (src/shell/slot-waits.js). */
export function areaTopOf(slot, h) {
  const sh = shapedRow(slot);
  if (sh) return Math.min(tilesMax(areaSpec(sh)), Number.isInteger(sh.maxHits) ? sh.maxHits : Infinity);
  const own = slot.action.type === 'ability' ? ABILITIES[slot.action.id] : null;
  if (own && own.spreads) return (2 * own.spreads + 1) ** 2;
  const n = footprintOf(slot, h);
  return n * n;
}

/**
 * THE BEST AIM FOR A SHAPE ROUND ITS HERO (abilities.js areaSpec: a line through an aim, a ring round the hero):
 * { aim, count } or null. A RING needs no aim: it counts every engaged monster it covers (up to the row's maxHits), and
 * its aim is the hero's own target when the ring holds it, else the lowest id. A LINE is tried through every engaged
 * monster the hero can reach (its own target first, then by id) that the line reaches, and the one covering the most
 * wins. A monster `slot` ignores is never the aim; it is still counted when the shape covers it (bestAim's rule).
 */
export function shapedAim(inst, hero, range, row, slot) {
  const spec = areaSpec(row);
  const mons = engagedFoes(inst, hero);
  if (spec.shape === 'ring') {
    const s = place(spec, hero, hero);
    let hits = 0; let aim = null;
    for (const m of mons) {
      if (!covers(s, m.x, m.y)) continue;
      hits++;
      if (!ignores(slot, m) && (!aim || aimsFirst(hero, m, aim))) aim = m;
    }
    return aim ? { aim, count: Math.min(hits, Number.isInteger(row.maxHits) ? row.maxHits : hits) } : null;
  }
  let best = null; let bc = -1;
  for (const c of mons) {
    if (!reaches(inst, hero, range, c) || ignores(slot, c)) continue;
    const s = place(spec, hero, c);
    if (!covers(s, c.x, c.y)) continue;
    let count = 0;
    for (const m of mons) if (covers(s, m.x, m.y)) count++;
    if (count > bc || (count === bc && aimsFirst(hero, c, best))) { bc = count; best = c; }
  }
  return best ? { aim: best, count: bc } : null;
}

/* THE AIM ORDER (bestAim, shapedAim; one pass, no sort): the hero's own target first, then the lowest id. Is `a` before `b`? */
const aimsFirst = (hero, a, b) => ((a.id === hero.target) !== (b.id === hero.target) ? a.id === hero.target : a.id < b.id);

/** The best aim for an n-footprint: { aim, count } over every reachable engaged monster, or null. A
    monster `slot` ignores is never the aim (it is still counted when the footprint covers it). */
export function bestAim(inst, hero, range, n, slot) {
  const mons = engagedFoes(inst, hero);
  const [lo, hi] = footprint(n);
  let best = null; let bc = -1;
  for (const c of mons) {
    if (!reaches(inst, hero, range, c) || ignores(slot, c)) continue;
    let count = 0;
    for (const m of mons) {
      const dx = m.x - c.x; const dy = m.y - c.y;
      if (dx >= lo && dx <= hi && dy >= lo && dy <= hi) count++;
    }
    if (count > bc || (count === bc && aimsFirst(hero, c, best))) { bc = count; best = c; }
  }
  return best ? { aim: best, count: bc } : null;
}

/** TURN THE PAGE'S AIM (abilities.js `spreads`): of the monsters in `hero`'s reach that hold an Affliction of its own, the one with the most
    monsters within that many tiles (itself with them), the bar's preference on a tie: { aim, count }, or null when none holds one. */
export function spreadAim(inst, hero, range, row, slot) {
  const mons = engagedFoes(inst, hero);
  let best = null, bc = 0;
  for (const c of mons) {
    if (!(row.copies ? cursedBy(c, alliesByIdOf(inst, sideOf(hero))) : (c.statuses || []).some((s) => s.left > 0 && s.src === hero.id && STATUSES[s.s] && STATUSES[s.s].affliction === true)) || !reaches(inst, hero, range, c) || ignores(slot, c)) continue;
    const count = mons.filter((m) => cheb(m, c) <= row.spreads).length;
    if (count > bc || (count === bc && aimsFirst(hero, c, best))) { bc = count; best = c; }
  }
  return best ? { aim: best, count: bc } : null;
}

/* ── THE METRICS (one evaluator per registry row) ─────────────────────── */

/* A share as a ratio { n, d } (pct of a pool), so a test cross-multiplies: no floats. */
const share = (v, max) => (int(max) > 0 ? { n: int(v), d: int(max) } : { n: 1, d: 1 });
/* The living units on `u`'s side by id (sides.js): the party a condition about allies reads. In a hunt, the living heroes. */
const alliesOf = (inst, u) => alliesByIdOf(inst, sideOf(u));

/* "Whose": `lowest` = the lowest share among living heroes the hero can reach (it
   included); `self` = the hero itself (a heal aimed at yourself, roadmap p23); a role
   id = the first living hero of that role. Null = nobody. */
function allyOf(cx, subject, stat) {
  const max = stat === 'hp' ? 'maxHp' : 'maxMana';
  const all = alliesOf(cx.inst, cx.u);
  if (subject === 'self') return cx.u.alive ? cx.u : null;
  if (subject && subject !== 'lowest') return all.find((a) => a.role === subject) || null;
  /* (the first by share, then by id, picked in one pass: the list is in id order, so only a strictly lower share displaces it) */
  let best = null;
  for (const a of all) {
    if (stat !== 'hp' && !(int(a.maxMana) > 0)) continue;
    if (best && int(a[stat]) * int(best[max]) >= int(best[stat]) * int(a[max])) continue;
    if (a === cx.u || reaches(cx.inst, cx.u, cx.h && cx.h.range, a)) best = a;
  }
  return best;
}

const leftOf = (hs, id) => { const l = hs && hs.bag && hs.bag[id]; return l ? Math.max(0, int(l.left)) : 0; };
/* Every own unit of one kind ('food' | 'drink') in the bag: the item_qty metric's "of food" / "of drink". */
function kindLeft(hs, kind) {
  let n = 0;
  for (const id of Object.keys((hs && hs.bag) || {})) {
    const c = CONSUMABLES[id];
    if (c && c.source === 'own' && c.kind === kind) n += leftOf(hs, id);
  }
  return n;
}
/* The stock a slot's own action draws on: a store food's or drink's is the hero's own version of it, spent first (action-rules.js resolveLine). */
function slotStock(cx) {
  const a = cx.slot && cx.slot.action;
  const hs = cx.h && cx.h.hs;
  if (!a) return 0;
  if (a.type === 'consume') return leftOf(hs, cx.slot.buys ? a.id : ownVersionOf(a.id));
  if (a.type === 'attack_with_item') return leftOf(hs, a.id);
  const row = ABILITIES[a.id];
  return row && row.rune ? leftOf(hs, row.rune) : 0;
}

/* What monster `t` takes of a blow of `element` from a weapon of `type`, permille: both answers, as damage.js lands them (a resistance gone while bare). */
const answerPm = (t, element, type) => (bared(t, element ? elementPermille(MONSTERS[t.kind], element) : 1000) * (type ? bared(t, typePmOf(MONSTERS[t.kind], type)) : 1000)) / 1000;

/* THE SLOT'S ATTACK AGAINST ITS AIM, permille (answerPm), or null when the slot strikes nothing or has no monster to judge. An
   ability strikes with its row's element; an attack slot's shot with the hero's own (damage.js: every shot lands as the unit's
   element); both with the worn weapon's type. Its aim: the one an earlier condition of the slot found (enemies_in_aoe), else
   the hero's own target. */
function attackVs(cx) {
  const a = cx.slot && cx.slot.action;
  if (!strikes(a)) return null;
  const el = a.type === 'ability' ? ABILITIES[a.id].element : cx.u.element;
  const t = cx.aim && cx.aim.alive ? cx.aim : Number.isInteger(cx.u.target) ? cx.inst.world.units.find((x) => x.id === cx.u.target) : null;
  return isMonster(t) && MONSTERS[t.kind] ? answerPm(t, el, cx.u.weaponType) : null;
}
/** Does action `a` land a blow, so a target can be weak to it or resist it? */
export function strikes(a) {
  const row = a && a.type === 'ability' ? ABILITIES[a.id] : null;
  return !!a && (a.type === 'attack_with_item' || !!row && (Number.isInteger(row.hitPm) || !!row.element));
}

/* The elements the attacks among one bar's ability rows strike with, each once, kept by the rows themselves (slotsFor: a bar is replaced, never changed). */
const STRUCK = new WeakMap();
function struckWith(rows) {
  let els = STRUCK.get(rows);
  if (!els) STRUCK.set(rows, (els = [...new Set(rows.filter((r) => strikes(r.slot.action)).map((r) => ABILITIES[r.slot.action.id].element))]));
  return els;
}
/* Does a monster of row `m` take less from a blow of `element` from a weapon of `type` (answerPm on one that is not bare)? Both answers are the
   row's own, so each pair is worked out once and kept by the row. */
const LESS = new WeakMap();
function takesLess(m, element, type) {
  let by = LESS.get(m);
  if (!by) LESS.set(m, (by = new Map()));
  let of = by.get(type);
  if (!of) by.set(type, (of = new Map()));
  let v = of.get(element);
  if (v === undefined) of.set(element, (v = (element ? elementPermille(m, element) : 1000) * (type ? typePmOf(m, type) : 1000) < 1000000));
  return v;
}

/* Does the hero's target resist what any living hero of the party strikes with: its basic attack, or an ability on its bar? A bare one resists nothing. */
function resistsParty(cx) {
  const t = foeTarget(cx);
  if (!isMonster(t) || !MONSTERS[t.kind] || isBare(t)) return false;
  return alliesOf(cx.inst, cx.u).some((a) => {
    const h = (cx.inst.heroes && cx.inst.heroes[a.id]) || (a === cx.u ? cx.h : null), under = (el) => takesLess(MONSTERS[t.kind], el, a.weaponType);
    return under(a.element) || struckWith(slotsFor(h, 'ability')).some(under);
  });
}

/* THE ENEMIES THE HERO COULD AIM THIS SLOT AT: in the ability's own reach, else the weapon's; never one the slot ignores. */
function inRangeOf(cx) {
  const a = cx.slot && cx.slot.action, row = a && a.type === 'ability' ? ABILITIES[a.id] : null, range = (row && row.reach) || (cx.h && cx.h.range), aims = aimsAtMonsters(cx.slot);
  return engagedFoes(cx.inst, cx.u).filter((m) => reaches(cx.inst, cx.u, range, m) && !(aims && ignores(cx.slot, m))).length;
}

/* The hero's own target, while it stands and is a foe (sides.js), else null. */
function foeTarget(cx) {
  const t = Number.isInteger(cx.u.target) ? cx.inst.world.units.find((x) => x.id === cx.u.target) : null;
  return t && t.alive && sideOf(t) !== sideOf(cx.u) ? t : null;
}

/* A FOE OF THE FIGHT IN REACH THAT `test` HOLDS FOR (the attacks with a Counter, src/data/foe-attacks.js), the hero's own target first, then
   the nearest, then the lowest id, or null. The slot's action takes it (`cx.foe`: abilities.js targetFor), so a Counter lands on the
   monster that needs it and never on the one the hero happens to fight. A hiding monster is one of them. Never one the slot ignores. */
function foeWhere(cx, test) {
  const { inst, u, h } = cx, a = cx.slot && cx.slot.action, row = a && ABILITIES[a.id] ? rowFor(u, a.id) : null, long = row && (row.leap ? row.leap.reach : row.reach), range = Math.max(h && h.range || 0, long || 0);
  let best = null;
  for (const m of inst.world.units) {
    if (!m.alive || !Number.isInteger(m.target) || sideOf(m) === sideOf(u) || !test(m) || ignores(cx.slot, m) || !reaches(inst, u, range, m)) continue;
    if (!best || (Number(m.id === u.target) - Number(best.id === u.target) || dist2(best, u) - dist2(m, u) || best.id - m.id) > 0) best = m;
  }
  if (best) cx.foe = best;
  return best;
}
/* Does unit `u` hold a live status whose row `is`? */
const holdsRow = (u, is) => Array.isArray(u.statuses) && u.statuses.some((st) => st.left > 0 && STATUSES[st.s] && is(STATUSES[st.s]));

/* Is a unit winding up an attack with a Counter whose row `is` (src/data/foe-attacks.js)? */
const winds = (is) => (m) => isObj(m.cast) && !!m.cast.counter && !!FOE_ATTACK_SPELLS[m.cast.s] && is(FOE_ATTACK_SPELLS[m.cast.s]);

/* who is worth an Ultimate Ability that takes one enemy, and who is worth calling back from the page */
const HEAVY = Object.freeze(['brute', 'warder']);
const isBossOf = (inst, m) => isBossRow((inst.monsters || MONSTERS)[m.kind]);

const EVAL = Object.freeze({
  self_hp_pct: (cx) => share(cx.u.hp, cx.u.maxHp),
  self_mana_pct: (cx) => share(cx.u.mana, cx.u.maxMana),
  ally_hp_pct: (cx, c) => { const a = allyOf(cx, c.subject, 'hp'); if (a) cx.ally = cx.ally || a; return a ? share(a.hp, a.maxHp) : null; },
  ally_mana_pct: (cx, c) => { const a = allyOf(cx, c.subject, 'mana'); return a ? share(a.mana, a.maxMana) : null; },
  enemies_in_range: inRangeOf,
  enemies_in_aoe: (cx) => {
    if (areaTopOf(cx.slot, cx.h) === 1) return inRangeOf(cx);
    const own = cx.slot && cx.slot.action.type === 'ability' ? ABILITIES[cx.slot.action.id] : null;
    if (own && own.spreads) { const s = spreadAim(cx.inst, cx.u, cx.h && cx.h.range, own, cx.slot); if (s) cx.aim = s.aim; return s ? s.count : 0; }
    const base = shapedRow(cx.slot), sh = base && shapeNow(cx.u, rowFor(cx.u, base.id), cx.atMs);   // (as this hero casts it: thrown axes reach farther, talent-rows.js)
    if (sh) {
      const s = shapedAim(cx.inst, cx.u, cx.h && cx.h.range, sh, cx.slot);
      if (s) cx.aim = s.aim;
      return s ? s.count : 0;
    }
    const b = bestAim(cx.inst, cx.u, cx.h && cx.h.range, footprintOf(cx.slot, cx.h), cx.slot);
    if (b) cx.aim = b.aim;
    return b ? b.count : 0;
  },
  target_is_boss: (cx) => {
    const t = Number.isInteger(cx.u.target) ? cx.inst.world.units.find((x) => x.id === cx.u.target) : null;
    return !!(isMonster(t) && MONSTERS[t.kind] && MONSTERS[t.kind].boss === true);
  },
  /* THE AREA SPELLS' CONDITIONS (Tyler 2026-11-08: "make sure the conditions are available that make sense"). */
  /* The party's health, pooled: every living hero's HP over every living hero's max HP. */
  party_hp_pct: (cx) => { const hs = alliesOf(cx.inst, cx.u); return share(hs.reduce((a, h) => a + int(h.hp), 0), hs.reduce((a, h) => a + int(h.maxHp), 0)); },
  /* How many monsters are winding up a spell whose mark covers this hero (`self`) or any living hero (`any`): the marks
     the screen shows (marks.js), so "eat when a monster is casting at me" reads exactly what the player sees. */
  enemy_casting: (cx, c) => castsCovering(cx.inst, c.subject === 'any' ? alliesOf(cx.inst, cx.u) : [cx.u]).length,
  /* An enemy is after the hero the rule names (`ranged`: any other who fights from range). An attack goes to that enemy, so it must be in its reach; anything
     else only asks. One a tank or an off-tank holds never counts (targeting.js heldThere). */
  enemy_attacking: (cx, c) => {
    const allies = alliesOf(cx.inst, cx.u), who = c.subject || 'ranged';
    const named = (t) => (who === 'self' ? t === cx.u : t !== cx.u && (who === 'ranged' ? !!HUNT_ROLES[t.role] && !HUNT_ROLES[t.role].melee : t.role === who));
    const after = (m) => { const t = allies.find((a) => a.id === m.target); return !!t && named(t) && !heldThere(m, t); };
    return strikes(cx.slot && cx.slot.action) ? !!foeWhere(cx, after) : engagedFoes(cx.inst, cx.u).some(after);
  },
  /* THE ULTIMATE ABILITIES' MOMENTS (condition-metrics.js) */
  enemy_strong: (cx) => !!foeWhere(cx, (m) => isBossOf(cx.inst, m) || HEAVY.includes(roleIdOf(cx.inst, m))),
  /* The fight is on: the hunt is in its fight phase and a monster holds one of the party. */
  in_fight: (cx) => cx.inst.world.phase === 'fight' && engagedFoes(cx.inst, cx.u).length > 0,
  /* What the slot's own attack does to its aim (an earlier condition's, else the hero's target): weak = it takes more
     from it, resists = it takes less (never 0). A slot that strikes nothing is neither. */
  target_weak: (cx) => { const pm = attackVs(cx); return pm !== null && pm > 1000; },
  target_resists: (cx) => { const pm = attackVs(cx); return pm !== null && pm < 1000; },
  target_resists_party: resistsParty,
  item_qty: (cx, c) => {
    const s = c.subject || 'item';
    const hs = cx.h && cx.h.hs;
    if (s === 'item') return slotStock(cx);
    if (s === 'ammo') return cx.h && cx.h.ammo ? leftOf(hs, cx.h.ammo) : 0;
    return kindLeft(hs, s);
  },
  allies_below: (cx, c) => {
    const pct = Number(String(c.subject || 'under_50').slice(6)) || 50;
    return alliesOf(cx.inst, cx.u).filter((a) => int(a.maxHp) > 0 && int(a.hp) * 100 < pct * int(a.maxHp)).length;
  },
  /* THE ROADS' FOUR (condition-metrics.js): what the hero's own target is, and what the hero cast last. Every one reads persisted state
     (hp, markPm / markUntil, statuses, lastMove) at the sub-step's instant, so a viewed hunt and a closed one test the same thing. */
  target_hp_pct: (cx) => { const t = foeTarget(cx); return t ? share(t.hp, t.maxHp) : null; },
  /* a Mark still running at this instant (damage.js landHit reads the same: markUntil after now); no instant known, no Mark */
  target_cursed: (cx) => { const t = foeTarget(cx); return !!t && cursedBy(t, alliesOf(cx.inst, cx.u)); },
  strong_fallen: (cx) => strongFell(cx.u),
  enemies_shooting: (cx) => { const on = alliesOf(cx.inst, cx.u); return engagedFoes(cx.inst, cx.u).filter((m) => { const t = on.find((a) => a.id === m.target); return !!t && cheb(m, t) > 1 && rangeOf(cx.inst, m) > 0; }).length; },
  target_marked: (cx) => { const t = foeTarget(cx); return !!t && Number.isInteger(cx.atMs) && int(t.markPm) > 0 && int(t.markUntil) > cx.atMs; },
  /* a wind-up still to land (monster-spells.js `cast`: its time left), a spell or a heavy blow, the moment Stagger and Parry answer */
  target_winding_up: (cx) => { const t = foeTarget(cx); return !!t && isObj(t.cast) && int(t.cast.left) > 0; },
  /* THE ATTACKS WITH A COUNTER (src/data/foe-attacks.js): what each leaves to be seen, read off the statuses and casts the world persists */
  enemy_hiding: (cx) => !!foeWhere(cx, hiding),
  enemy_in_shell: (cx) => !!foeWhere(cx, (m) => holdsRow(m, (r) => r.keepPm > 0)),
  enemy_healing: (cx) => !!foeWhere(cx, (m) => holdsRow(m, (r) => r.heals === true)),
  enemy_charging: (cx) => !!foeWhere(cx, winds((r) => r.windupMs >= 3000 && !r.hides && !r.calls)),
  enemy_aiming: (cx) => !!foeWhere(cx, winds((r) => r.aim === 'weak')),
  enemy_calling: (cx) => !!foeWhere(cx, winds((r) => !!r.calls)),
  enemy_mirror: (cx) => !!foeWhere(cx, (m) => holdsRow(m, (r) => !!r.mirrors)),
  enemy_raised: (cx) => !!foeWhere(cx, (m) => holdsRow(m, (r) => r.dealtPm > 0)),
  party_cursed: (cx) => alliesOf(cx.inst, cx.u).some((a) => holdsRow(a, (r) => !!r.counter && !!r.healCutPm)),
  party_poisoned: (cx) => alliesOf(cx.inst, cx.u).some((a) => holdsRow(a, (r) => r.damageType === 'poison')),
  /* SPIRIT BLADES, home and away (spirit-blades.js); null, no answer, for a hero that holds none */
  ...(SPIRIT_BLADES.live ? {
    blades_home: (cx) => (cx.u.blades > 0 && Number.isInteger(cx.atMs) ? bladesHome(cx.u, cx.atMs) : null),
    blades_away: (cx) => (cx.u.blades > 0 && Number.isInteger(cx.atMs) ? bladesAway(cx.u, cx.atMs) : null),
  } : {}),
  target_stacks: (cx, c) => {
    const t = foeTarget(cx);
    const id = c.subject || Object.keys(METRIC.get('target_stacks').subject)[0];
    return t && Array.isArray(t.statuses) ? t.statuses.filter((st) => st.s === id).length : 0;
  },
  /* THE LAST MOVE ON THE SLOT'S OWN LANE (an ability slot: a rotation reads its lane, so a Mark or a Challenge between two strikes
     never breaks "after Stagger"), else on any lane (a supply slot, a stop rule). '' before the first such cast: "my last move is
     not Rend" holds, "is Rend" does not. */
  last_move: (cx) => {
    const a = cx.slot && cx.slot.action;
    const row = a && a.type === 'ability' ? ABILITIES[a.id] : null;
    const m = isObj(cx.u.lastMove) ? cx.u.lastMove[row ? row.lane : 'any'] : null;
    return typeof m === 'string' ? m : '';
  },
  effect_missing: (cx, c) => {
    const s = c.subject || 'target';
    const who = s === 'self' ? cx.u
      : s === 'ally' ? (cx.ally || allyOf(cx, 'lowest', 'hp'))
        : (Number.isInteger(cx.u.target) ? cx.inst.world.units.find((x) => x.id === cx.u.target) : null);
    return who && Array.isArray(who.statuses) ? who.statuses.map((st) => st.s) : [];
  },
});

/** The registry rows the engine has no evaluator for, and evaluators with no row (both must be empty). */
export function evaluatorGaps() {
  return { missing: METRICS.map((m) => m.id).filter((id) => !EVAL[id]), extra: Object.keys(EVAL).filter((id) => !METRIC.has(id)) };
}

/** One comparison of the bar (an operator of OPERATORS on two numbers or two booleans): a worn Trait's too (trait-rules.js). */
export function compare(op, a, b) {
  switch (op) {
    case 'lt': return a < b;
    case 'lte': return a <= b;
    case 'gt': return a > b;
    case 'gte': return a >= b;
    case 'eq': return a === b;
    case 'ne': return a !== b;
    default: return false;
  }
}

/** Does one condition hold in context `cx` ({ inst, u, h, slot }); false when its subject is nobody. */
export function holds(cx, c) {
  const m = METRIC.get(c.metric);
  const f = m && EVAL[c.metric];
  if (!f) return false;
  const v = f(cx, c);
  if (v === null || v === undefined) return false;
  if (m.value === 'pct') return compare(c.op, v.n * 100, c.value * v.d);
  if (m.value === 'count') return compare(c.op, int(v), c.value);
  /* (a test that AIMS never holds its slot back: condition-metrics.js `aims`) */
  if (m.value === 'bool') return (m.aims === true && c.value === true) || compare(c.op, v === true, c.value === true);
  if (m.value === 'effect') return c.op === 'has_effect' ? v.includes(c.value) : !v.includes(c.value);
  /* (a move the hero's own row took over from is that row, abilities.js isMove; and either of a pair answers for the other, so a rule written
     before a swap holds after it) */
  if (m.value === 'move') return (isMove(v, c.value) || (typeof v === 'string' && pairedWith(v) === c.value)) === (c.op === 'eq');
  return false;
}

/* ── THE CONDITIONS A NEW SLOT STARTS WITH ────────────────────────────── */

/**
 * The conditions a NEW slot of `action` starts with, written on the slot where the
 * player sees and edits them (the Configure action, bar-draft.js startConditions):
 * an ability's own trigger (abilities.js suggestedTrigger), a food under
 * CONSUMABLE_RULES.foodBelowPct HP, a drink under drinkBelowPct mana. Never applied
 * behind a slot: a slot with no conditions fires whenever it is ready.
 */
export function suggestedConditions(action) {
  const a = action || {};
  if (a.type === 'ability') return ABILITIES[a.id] ? suggestedTrigger(ABILITIES[a.id]).map((c) => Object.assign({}, c)) : [];
  if (a.type === 'consume' && CONSUMABLES[a.id]) {
    return CONSUMABLES[a.id].kind === 'drink' ? [{ metric: 'self_mana_pct', op: 'lt', value: CONSUMABLE_RULES.drinkBelowPct }]
      : [{ metric: 'self_hp_pct', op: 'lt', value: CONSUMABLE_RULES.foodBelowPct }];
  }
  return [];
}

/**
 * Test a slot for hero `u` at instant `atMs` (the sub-step's: a Mark is read against it): its own conditions, joined (none = always). Answers
 * { pass, mask (bit i = condition i held), cx } — `cx.aim` / `cx.ally` are the
 * aim and the ally its conditions found, which the action then uses. Every
 * condition is evaluated (no short-circuit), so `mask` is the whole truth. A slot
 * that aims at monsters (aimsAtMonsters) and IGNORES the monster its hero is
 * fighting does not pass (its other targets are filtered where it aims:
 * abilities.js targetFor, bestAim). A food, drink, heal or shield slot is never
 * held back by its ignore list. `quick`: the walk's own question, whether it passes: a slot that needs every condition stops at the first
 * that fails, and its mask, which nobody reads on a slot that does not pass, holds only what was asked.
 */
export function testSlot(inst, u, h, slot, atMs, quick = false) {
  const cx = { inst, u, h, slot, aim: null, ally: null, atMs };
  if (Array.isArray(slot.ignore) && slot.ignore.length && Number.isInteger(u.target) && aimsAtMonsters(slot)) {
    const t = inst.world.units.find((x) => x.id === u.target);
    if (ignores(slot, t)) return { pass: false, mask: 0, cx };
  }
  const conds = slot.conditions;
  let mask = 0;
  const stops = quick && slot.join !== 'or';
  for (let i = 0; i < conds.length; i++) {
    if (conds[i] && holds(cx, conds[i])) mask |= (1 << i);
    else if (stops) return { pass: false, mask, cx };
  }
  const all = (1 << conds.length) - 1;
  const pass = !conds.length || (slot.join === 'or' ? mask !== 0 : mask === all);
  return { pass, mask, cx };
}

/**
 * THE ONE PICK: walk `rows` (slotsFor) in order; the first whose conditions pass
 * and for which `act(slot, cx, row)` answers a pick (non-null) wins; `atMs` is the instant its tests read (sc.atMs by default). Answers
 * { pick, rule, mask } or null. `act` says whether the action can happen now.
 */
export function pickSlot(inst, u, h, rows, act, sc, lane, atMs = sc ? sc.atMs : undefined) {
  let wait = null, passed = null;
  for (const row of rows) {
    const t = testSlot(inst, u, h, row.slot, atMs, true);
    if (!t.pass) continue;
    const pick = act(row.slot, t.cx, row);
    if (pick && !pick.why) {
      if (lane && u.ruleWait && u.ruleWait[lane]) { const w = Object.assign({}, u.ruleWait); delete w[lane]; u.ruleWait = Object.keys(w).length ? w : null; }
      /* every slot that waited ahead of the one that fired was passed over */
      if (wait && sc && lane) { notePassed(u, wait, sc); if (passed) for (const p of passed) notePassed(u, p, sc); }
      return { pick, rule: row.rule, mask: t.mask, label: row.slot.action.id };
    }
    if (pick && pick.why) {
      const w = { rule: row.rule, why: pick.why, t: pick.t, label: row.slot.action.id };
      if (!wait) wait = w; else if (sc && lane) (passed || (passed = [])).push(w);
    }
  }
  if (wait && sc && lane) noteWait(u, lane, wait, sc);
  if (passed) for (const p of passed) notePassed(u, p, sc);
  return null;
}

/* WHY A RULE WAITS (the death explanation reads it: "the heal rule was waiting for
   mana"). The highest-priority slot of a lane whose conditions passed but whose
   action could not happen is reported ONCE per (lane, rule, why): the unit keeps its
   last report per lane (`ruleWait`, persisted, so a settle cut never repeats one),
   and a lane that fires clears it. Bounded: one event per change, never per sub-step. */
function noteWait(u, lane, wait, sc) {
  const key = wait.rule + ':' + wait.why;
  const cur = u.ruleWait && typeof u.ruleWait === 'object' ? u.ruleWait : {};
  if (cur[lane] === key) return;
  u.ruleWait = Object.assign({}, cur, { [lane]: key });
  sc.emit(makeEvent('rule_wait', sc.atMs, { u: u.id, t: Number.isInteger(wait.t) ? wait.t : u.id, rule: wait.rule, rule_label: wait.label, why: wait.why }));
}

/* A PASSED-OVER RULE (QA pass 6): a slot that waited behind the lane's reported wait, or ahead of the slot that fired, says why as
   `rule_passed`, once per change of its own reason (kept under '#' + its rule id; a cast never resets it). The hunt report counts it. */
function notePassed(u, wait, sc) {
  const slot = '#' + wait.rule, key = wait.rule + ':' + wait.why;
  const cur = u.ruleWait && typeof u.ruleWait === 'object' ? u.ruleWait : {};
  if (cur[slot] === key) return;
  u.ruleWait = Object.assign({}, cur, { [slot]: key });
  sc.emit(makeEvent('rule_passed', sc.atMs, { u: u.id, rule: wait.rule, rule_label: wait.label, why: wait.why }));
}

/* THE BAR OR THE STOP RULES CHANGED MID-HUNT: the persisted state is keyed by stable
   rule id, so a rule that is still there keeps its hold and its wait (wherever it
   moved on the bar) and an id that is gone is dropped. */
const KEPT = new WeakMap();
function rekey(u, h) {
  /* (a wait object already read against this bar: both are replaced, never changed in place, so the answer stands) */
  if (u.ruleWait && typeof u.ruleWait === 'object' && !(h.slots && KEPT.get(u.ruleWait) === h.slots)) {
    const slots = Array.isArray(h.slots) ? h.slots : [];
    const kept = (key) => { const id = String(key).slice(0, String(key).lastIndexOf(':')); return slots.some((r) => (r && r.rule) === id); };
    const waits = Object.entries(u.ruleWait);
    /* Every wait still on the bar (nearly every sub-step of every hero): the copy below would equal the object key for key, in
       the same order, so it stands as it is (no reader keeps or changes it in place: noteWait and pickSlot replace it). */
    if (!waits.length || !waits.every(([, key]) => kept(key))) {
      const w = {};
      for (const [lane, key] of waits) if (kept(key)) w[lane] = key;
      u.ruleWait = Object.keys(w).length ? w : null;
    }
    if (u.ruleWait && h.slots) KEPT.set(u.ruleWait, h.slots);
  }
  if (u.ruleHold && typeof u.ruleHold === 'object') {
    const ids = new Set((Array.isArray(h.stopRules) ? h.stopRules : []).map((r) => r.id));
    const hold = {};
    for (const [id, ms] of Object.entries(u.ruleHold)) if (ids.has(id)) hold[id] = int(ms);
    u.ruleHold = Object.keys(hold).length ? hold : null;
  }
}

/* ── STOP RULES ───────────────────────────────────────────────────────── */

/**
 * Stop-rule hook, every sub-step: each living hero's stop rules are tested; a
 * rule that holds adds the sub-step to its hold, one that breaks resets it; a
 * hold that reaches forMs marks the session (`hs.ruleStop` = the rule's stable id)
 * and the span ends the hunt `rule` at the hero's next boundary. Holds are keyed
 * by rule id (`ruleHold` { id: ms }); first the state is re-keyed to the hero's
 * current bar and stop rules (rekey).
 */
export function checkStopRules(inst, sc) {
  const heroes = inst.heroes || null;
  if (!heroes) return;
  /* (the living heroes, unit-index.js, in list order; a stop rule kills nobody) */
  for (const u of livingHeroesOf(inst)) {
    if (!isHero(u) || !u.alive) continue;
    const h = heroes[u.id];
    if (!h) continue;
    rekey(u, h);
    const rules = Array.isArray(h.stopRules) ? h.stopRules : null;
    if (!rules || !rules.length || !h.hs || typeof h.hs.ruleStop === 'string') continue;
    const hold = Object.assign({}, u.ruleHold || {});
    for (const r of rules) {
      const t = testSlot(inst, u, h, { action: { type: 'stop', id: '' }, conditions: r.conditions, join: r.join === 'or' ? 'or' : 'and' }, sc.atMs);
      if (t.pass) hold[r.id] = int(hold[r.id]) + sc.dtMs; else delete hold[r.id];
      if (t.pass && hold[r.id] >= int(r.forMs)) {
        h.hs.ruleStop = r.id;
        sc.emit(makeEvent('rule_stop', sc.atMs, { u: u.id, rule: r.id, pass: t.mask }));
        break;
      }
    }
    u.ruleHold = Object.keys(hold).length ? hold : null;
  }
}
