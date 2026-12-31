// ============================================================
// src/core/hunt/events.js — WHAT A SWING TELLS THE CLIENT (spec §1.1, §1.5)
//
// The one schema for the hunt's events and track. Every event is
// `{ type, atMs, ...fields }`: `atMs` an integer server instant, `type` a key
// of EVENT_TYPES, and every field that type REQUIRES present. A type may carry
// more fields (a primitive, or a plain object of primitives such as `xpLost`),
// never fewer. A track step is `{ u, x, y, atMs }`: unit `u` started its step
// onto tile (x, y) at `atMs`; the client rolls it there at the unit's speed
// and never invents a step (spec §1.4 playback).
//
// The list names every module's events up front so each core lane emits into
// a schema it does not have to edit (spec §1.6). A new type, or a changed
// required field, bumps EVENT_VERSION.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

export const EVENT_VERSION = 12;

/* type → its required fields. `u` acts, `t` is acted on (unit ids). */
export const EVENT_TYPES = Object.freeze({
  /* the span (combat-sim.js simulateHuntSpan) */
  ended: Object.freeze(['reason']),
  death: Object.freeze(['monster', 'xpLost']),
  rare_drop: Object.freeze(['item']),   // hunt-rewards.js: u the owner (server-only, SERVER_ONLY_EVENTS)
  /* party-split.js rareRoll via hunt-rewards.js: a rare unit's roll in a party (u the winner; rolls / reroll { unit: n }).
     SERVER-ONLY: it is drawn on the `r` stream the browser never holds (SERVER_ONLY_EVENTS). */
  rare_roll: Object.freeze(['u', 'item', 'rolls']),
  /* mold-roll.js via hunt-rewards.js: a Hearth Mold fell from monster t to hero u. SERVER-ONLY: it is drawn on a stream the browser never holds */
  mold_found: Object.freeze(['u', 't']),
  slot_dry: Object.freeze(['item']),
  /* leash.js / pull-cycle.js */
  pack_reset: Object.freeze(['pocket']),
  pull: Object.freeze(['pocket']),
  /* pull-cycle.js: pack `next` heard a long fight, and `n` of its monsters walk in on the one at `pocket` (ground-danger.js next_pack) */
  pack_joins: Object.freeze(['pocket', 'next', 'n']),
  respawn: Object.freeze(['pocket']),
  wipe: Object.freeze([]),
  /* danger.js: a pull on the Danger scale ended. step: the step it was made at; to: the step the next is made at; low: the lowest HP any
     hero reached in it, permille of its max (0: a hero died); why: climb | hold | fall | death. */
  danger: Object.freeze(['step', 'to', 'low', 'why']),
  /* tower.js: the Burning Tower's room cleared (floor: its number; by: { heroUnitId: true } for every hero standing in it, each
     clearing it). The stair opens; the next room stands TOWER_RULES.stairMs later. */
  floor: Object.freeze(['floor', 'by']),
  /* monster-spells.js: a monster's telegraphed area spell. `spell` STARTS its mark: the shape (shapes.js kind, origin x, y,
     aim offset dx, dy, r, len) and the windup `ms` it lands after (marks.js markTiles: the tiles to draw, the server's own). `firm`: a boss's cast no
     interrupt ends.
     `spell_end` CLOSES it: why 'landed' (hits: the heroes struck), 'killed' or 'reset' (the caster fell or left the fight), 'countered',
     'interrupted' (a hero's Stagger ended it) or 'parried' (it landed on a Parried caster: nothing, a `miss` with parried on each).
     A MEND (shape 'mend') names the packmate it lands on as `t`, at its tile, and marks nothing; its landing is a `heal` naming
     the `spell` (hits 0 or 1). */
  spell: Object.freeze(['u', 't', 'spell', 'shape', 'x', 'y', 'ms']),
  spell_end: Object.freeze(['u', 'spell', 'why']),
  /* foe-attacks.js: hero `u`'s `ability` met monster `t`'s attack `spell` (src/data/foe-attacks.js). ok true: it was the Counter, and the
     attack is stopped (a wind-up ended: its spell_end says why 'countered'; its status off; or its blow taken at the braced share).
     ok false: the wrong ability, No Effect */
  counter: Object.freeze(['u', 't', 'spell', 'ability', 'ok']),
  /* boss-phases.js: a called boss crossed a line (phase: adds | enrage) */
  boss_phase: Object.freeze(['u', 'phase']),
  /* targeting.js */
  target: Object.freeze(['u', 't']),
  challenge: Object.freeze(['u']),
  /* damage.js */
  dmg: Object.freeze(['u', 't', 'amount']),
  miss: Object.freeze(['u', 't']),
  kill: Object.freeze(['u', 't']),
  /* abilities.js */
  cast: Object.freeze(['u', 'ability']),
  heal: Object.freeze(['u', 't', 'amount']),
  shield: Object.freeze(['u', 't', 'amount']),
  /* damage.js landHit: a shield spent to nothing by a blow (t: its holder; u: the blow's dealer, null for a tick with none; by: the hero
     who cast the shield, null when unknown) */
  shield_break: Object.freeze(['t', 'by']),
  mark: Object.freeze(['u', 't']),
  /* status.js */
  status_on: Object.freeze(['t', 'status']),
  status_tick: Object.freeze(['t', 'status', 'amount']),
  status_off: Object.freeze(['t', 'status']),
  /* consumables.js */
  eat: Object.freeze(['u', 'item']),
  drink: Object.freeze(['u', 'item']),
  /* xp-share.js */
  xp: Object.freeze(['u', 'amount']),
  xp_group: Object.freeze(['amount']),
  level: Object.freeze(['u', 'skill', 'level']),
  /* conditions.js / damage.js: a stop rule met; an attack item's shot (the decision: its rule id and the conditions that passed) */
  rule_stop: Object.freeze(['u', 'rule']),
  shot: Object.freeze(['u', 't', 'item', 'rule']),
  /* a rule whose conditions held but whose action could not happen (why: mana, cooldown, no_stock, no_target,
     out_of_range, gold_short, or level: a carried rune casts a version the hero's skill has not unlocked yet) */
  rule_wait: Object.freeze(['u', 't', 'rule', 'why']),
  /* the same, for a rule passed over for another slot of its lane (conditions.js notePassed) */
  rule_passed: Object.freeze(['u', 'rule', 'why']),
});

/* THE SERVER-ONLY EVENTS: drawn on the loot stream (`r`) the browser's prediction runs on a
   constant, so the live view never shows its own copy (src/hunt-view/live-engine.js drops them)
   and takes the server's from each answer instead (src/session/character-session.js). */
export const SERVER_ONLY_EVENTS = Object.freeze(['rare_roll', 'rare_drop', 'mold_found']);

const isPrim = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
const isFieldValue = (v) => isPrim(v) || (v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isPrim));

/** Every problem with one event, as strings. Empty = valid. */
export function validateEvent(ev) {
  if (!ev || typeof ev !== 'object') return ['event is not an object'];
  const req = EVENT_TYPES[ev.type];
  if (!req) return ['unknown event type ' + String(ev.type)];
  const out = [];
  if (!Number.isInteger(ev.atMs)) out.push(ev.type + ': atMs must be an integer, got ' + ev.atMs);
  for (const k of req) if (ev[k] === undefined) out.push(ev.type + ': missing ' + k);
  for (const [k, v] of Object.entries(ev)) {
    if (k !== 'type' && k !== 'atMs' && !isFieldValue(v)) out.push(ev.type + ': field ' + k + ' is not a primitive or flat object');
  }
  return out;
}

/* Is `ev` a plain good event (validateEvent finds nothing), asked with nothing built? A false is not a refusal: validateEvent has the word. */
function sound(ev) {
  const req = EVENT_TYPES[ev.type];
  if (!req || !Number.isInteger(ev.atMs)) return false;
  for (const k of req) if (ev[k] === undefined) return false;
  for (const k in ev) {
    const v = ev[k], t = typeof v;
    if (t !== 'number' && t !== 'string' && t !== 'boolean' && v !== null && !isFieldValue(v)) return false;
  }
  return true;
}

/** Build an event; refuses (throws) one the schema does not admit. */
export function makeEvent(type, atMs, fields) {
  const ev = Object.assign({ type, atMs }, fields);
  if (sound(ev)) return ev;
  const bad = validateEvent(ev);
  if (bad.length) throw new Error('makeEvent: ' + bad.join('; '));
  return ev;
}

/** One track step: unit `u` starts its step onto (x, y) at `atMs`. */
export function trackStep(u, x, y, atMs) {
  if (![u, x, y, atMs].every(Number.isInteger)) throw new Error('trackStep: every field is an integer');
  return { u, x, y, atMs };
}
