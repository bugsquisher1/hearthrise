// ============================================================
// src/core/hunt/world-state.js — THE INSTANCE'S WORLD AT A SWING BOUNDARY
// (spec §1.1 engine contract #4)
//
// What `hunt_instances.world` holds between settles: every unit's tile and
// progress, HP, target, path; the trail; the packs. `encode` writes it as
// field-ordered arrays, `decode` reads it back, `validate` refuses a world
// that is malformed or over HUNT_TUNING.worldMaxBytes.
//
// THE FIELD LIST IS COMPOSED, never hand-kept: BASE below, then each core
// module's PERSISTED { unit, world, pack } in a fixed module order. A lane
// adds a persisted field in its own module; nothing here changes. The SHAPE
// fingerprint (a hash of the composed list) rides in every encoding, so a
// world written under another field list is never misread: `decode` refuses
// it, and a STORED one (`decodeStored`) restarts the instance's world (no
// migration: CLAUDE.md §1). A field missing from encode is a world that does
// not survive a settle cut — world-step#split-parity goes red.
//
// Kinds: int (safe integer), int? (or null), str, bool, tile ([x, y] or
// null), tiles ([[x, y], …]), json (null, integers, strings, booleans and
// arrays/objects of them — no floats).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { hashSeed } from '../rng.js';
import * as movement from './movement.js';
import * as targeting from './targeting.js';
import * as roles from './roles.js';
import * as bossPhases from './boss-phases.js';
import * as pullCycle from './pull-cycle.js';
import * as damage from './damage.js';
import * as monsterSpells from './monster-spells.js';
import * as abilities from './abilities.js';
import * as status from './status.js';
import * as consumables from './consumables.js';
import * as xpShare from './xp-share.js';
import * as conditions from './conditions.js';
import * as partySplit from '../party-split.js';
import * as danger from './danger.js';
import * as tookPart from './took-part.js';
import * as imbueLeech from './imbue-leech.js';
import { isHero, isMonster } from './sides.js';

export const WORLD_VERSION = 1;

const BASE = Object.freeze({
  unit: [['id', 'int'], ['side', 'str'], ['kind', 'str'], ['pocket', 'int?'], ['alive', 'bool'],
    ['hp', 'int'], ['maxHp', 'int'], ['target', 'int?'], ['home', 'tile'], ['x', 'int'], ['y', 'int']],
  world: [['ground', 'str'], ['swing', 'int'], ['leader', 'int?']],
  pack: [['aggro', 'bool'], ['holder', 'int?']],
});
const MODULES = [BASE, movement.PERSISTED, targeting.PERSISTED, roles.PERSISTED, pullCycle.PERSISTED,
  damage.PERSISTED, monsterSpells.PERSISTED, abilities.PERSISTED, status.PERSISTED, consumables.PERSISTED, xpShare.PERSISTED, conditions.PERSISTED,
  partySplit.PERSISTED, danger.PERSISTED, bossPhases.PERSISTED, tookPart.PERSISTED, imbueLeech.PERSISTED];

function compose(part) {
  const out = []; const seen = new Set();
  for (const m of MODULES) {
    for (const [name, kind] of m[part]) {
      if (seen.has(name)) throw new Error('world-state: ' + part + ' field ' + name + ' is persisted by two modules');
      if (!KINDS[kind]) throw new Error('world-state: ' + part + ' field ' + name + ' has unknown kind ' + kind);
      seen.add(name); out.push([name, kind]);
    }
  }
  return Object.freeze(out);
}

const isTile = (v) => Array.isArray(v) && v.length === 2 && Number.isSafeInteger(v[0]) && Number.isSafeInteger(v[1]);
const isJson = (v, depth) => depth < 8 && (v === null || typeof v === 'string' || typeof v === 'boolean' || Number.isSafeInteger(v)
  || (Array.isArray(v) && v.every((e) => isJson(e, depth + 1)))
  || (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && Object.values(v).every((e) => isJson(e, depth + 1))));
const KINDS = Object.freeze({
  int: { ok: Number.isSafeInteger, blank: () => 0 },
  'int?': { ok: (v) => v === null || Number.isSafeInteger(v), blank: () => null },
  str: { ok: (v) => typeof v === 'string' && v.length <= 64, blank: () => '' },
  bool: { ok: (v) => typeof v === 'boolean', blank: () => false },
  tile: { ok: (v) => v === null || isTile(v), blank: () => null },
  tiles: { ok: (v) => Array.isArray(v) && v.every(isTile), blank: () => [] },
  json: { ok: (v) => isJson(v, 0), blank: () => null },
});

export const FIELDS = Object.freeze({ unit: compose('unit'), world: compose('world'), pack: compose('pack') });
/* The fingerprint of the composed field list: an encoding under any other list is refused. */
export const SHAPE = hashSeed('world', WORLD_VERSION, JSON.stringify(FIELDS));

/* THE RECONCILE VIEW of a stored world text (hunt-track.js worldHash hashes it): every SERVER-ONLY world field
   (party-split.js SERVER_ONLY: the rare roll's rotation, drawn on the loot stream the browser runs on a constant)
   blanked, so the server's commit and the live view are compared on what the prediction can know. A world whose
   server-only fields are blank reads exactly as stored; any other text is returned as it is. */
const SERVER_ONLY_AT = FIELDS.world.map(([name, kind], i) => (partySplit.SERVER_ONLY.world.includes(name) ? [i, kind] : null)).filter(Boolean);
export function reconcileText(text) {
  let enc;
  try { enc = JSON.parse(text); } catch { return text; }
  if (!enc || !Array.isArray(enc.w) || enc.w.length !== FIELDS.world.length) return text;
  const w = enc.w.slice();
  for (const [i, kind] of SERVER_ONLY_AT) w[i] = KINDS[kind].blank();
  return JSON.stringify({ ...enc, w });
}

const copy = (v) => (v === null || typeof v !== 'object' ? v : JSON.parse(JSON.stringify(v)));
/* built whole, never field by field under a computed name, which makes a V8 dictionary of a unit (tests/hunt-core/fast-units.mjs) */
function blank(part, o) {
  return Object.fromEntries(FIELDS[part].map(([name, kind]) => [name, o && o[name] !== undefined ? copy(o[name]) : KINDS[kind].blank()]));
}
/* ONE SHAPE FOR EVERY UNIT. The fields a boundary writes on a hero (combat-sim.js syncUnit, trait-rules.js, signature-rules.js,
   road-rows.js: never persisted) stand on every unit from its birth, undefined until written and undefined again when taken off, never
   deleted. A hero that wears a cape and one that wears none, and a monster, are then one object shape to V8, so the readers of a unit
   stay on their fast path: 8% less processor time for a fresh worker's first save, 19% for a warm one. A new boundary field joins this
   list (tests/hunt-core/fast-units.mjs one-shape). */
function oneShape(u) {
  u.nearTank = undefined; u.heroLv = undefined; u.armour = undefined; u.gearPm = undefined; u.skillGapPm = undefined;
  u.skillOffPm = undefined; u.skillDefPm = undefined; u.armorGearPm = undefined; u.wardPm = undefined; u.blowBp = undefined;
  u.weaponType = undefined; u.critPm = undefined; u.buffDmgPm = undefined; u.ammoSt = undefined; u.temperPm = undefined;
  u.roundPm = undefined; u.armorPm = undefined; u.wornCutPm = undefined; u.followPm = undefined; u.surgePm = undefined;
  u.bane = undefined; u.focusPm = undefined; u.resistPm = undefined; u.selfHealPm = undefined; u.blades = undefined;
  u.mightPm = undefined; u.emptyBp = undefined; u.realArm = undefined; u.traitRules = undefined; u.imbues = undefined;
  u.signature = undefined; u.reacts = undefined; u.shieldWorn = undefined; u.tkind = undefined; u.row = undefined;
  u.seat = undefined; u.roads = undefined; u.moveMods = undefined;
  return u;
}
/** A unit / pack / world with every persisted field present (absent ones blank). */
export const makeUnit = (o) => oneShape(blank('unit', o));
export const makePack = (o) => blank('pack', o);
export function makeWorld(o) {
  const w = blank('world', o);
  w.units = ((o && o.units) || []).map(makeUnit);
  w.packs = ((o && o.packs) || []).map(makePack);
  return w;
}

const row = (part, obj) => FIELDS[part].map(([name]) => copy(obj[name]));
const unrow = (part, arr) => Object.fromEntries(FIELDS[part].map(([name], i) => [name, copy(arr[i])]));

/** The persisted form of a world (what hunt_instances.world stores). */
export function encode(world) {
  return { v: WORLD_VERSION, s: SHAPE, w: row('world', world), u: world.units.map((u) => row('unit', u)), p: world.packs.map((p) => row('pack', p)) };
}

/* THE TEXT WITHOUT THE COPY: a row read for a string is never written to, so nothing in it is copied (encode's copies cost more than the
   string: 1.4 ms a swing of a deadly four, measured 2026-12-22). */
const seen = (part, obj) => FIELDS[part].map(([name]) => obj[name]);
const textOf = (world, w) => JSON.stringify({ v: WORLD_VERSION, s: SHAPE, w, u: world.units.map((u) => seen('unit', u)), p: world.packs.map((p) => seen('pack', p)) });
/** JSON.stringify(encode(world)), to the byte. */
export const encodeText = (world) => textOf(world, seen('world', world));
/** reconcileText(encodeText(world)), to the byte: what hunt-track.js worldKey hashes. */
export function reconcileTextOf(world) {
  const w = seen('world', world);
  for (const [i, kind] of SERVER_ONLY_AT) w[i] = KINDS[kind].blank();
  return textOf(world, w);
}

/** A world from its persisted form; throws on another version, shape or a short row. A status this build has no row for is left out. */
export function decode(enc) {
  if (!enc || enc.v !== WORLD_VERSION || enc.s !== SHAPE) throw new Error('world-state: not a v' + WORLD_VERSION + ' world of this shape');
  const fits = (part, arr) => Array.isArray(arr) && arr.length === FIELDS[part].length;
  if (!fits('world', enc.w) || !Array.isArray(enc.u) || !Array.isArray(enc.p)
    || !enc.u.every((r) => fits('unit', r)) || !enc.p.every((r) => fits('pack', r))) throw new Error('world-state: a row does not match the field list');
  const w = unrow('world', enc.w);
  w.units = enc.u.map((r) => oneShape(unrow('unit', r)));
  for (const u of w.units) u.statuses = status.knownStacks(u.statuses);
  w.packs = enc.p.map((r) => unrow('pack', r));
  return w;
}

/**
 * A STORED world (hunt_instances.world) for the engine: decoded when it is of this
 * version and shape; NULL when it is a well-formed encoding written under another
 * version or field list (a deploy that moved FIELDS). Null is a restarted instance,
 * exactly as a party change leaves one: a fresh world counting on from the
 * instance's stored world_swing (combat-sim.js), so the hunt keeps running instead
 * of every settle refusing it (no migration: CLAUDE.md §1). A malformed one still
 * throws. The edge settle and the browser's live engine both read through here.
 */
export function decodeStored(enc) {
  if (enc && typeof enc === 'object' && Number.isInteger(enc.v) && Number.isInteger(enc.s)
    && (enc.v !== WORLD_VERSION || enc.s !== SHAPE)) return null;
  return decode(enc);
}

/** UTF-8 bytes of the encoded world as JSON text. */
export function encodedBytes(world) {
  return new TextEncoder().encode(JSON.stringify(encode(world))).length;
}

/** Every problem with a world, as strings. Empty = valid. */
export function validate(world) {
  if (!world || typeof world !== 'object' || !Array.isArray(world.units) || !Array.isArray(world.packs)) return ['world is not a world'];
  const out = [];
  const check = (part, obj, label) => {
    for (const [name, kind] of FIELDS[part]) if (!KINDS[kind].ok(obj[name])) out.push(label + '.' + name + ' is not a valid ' + kind);
  };
  check('world', world, 'world');
  world.packs.forEach((p, i) => check('pack', p, 'pack ' + i));
  let prev = -Infinity;
  for (const u of world.units) {
    check('unit', u, 'unit ' + u.id);
    if (!(u.id > prev)) out.push('unit ids must be unique and ascending (' + u.id + ' after ' + prev + ')');
    prev = u.id;
    if (!isHero(u) && !isMonster(u)) out.push('unit ' + u.id + ' side must be hero or mon');
  }
  if (!out.length) {
    const bytes = encodedBytes(world);
    if (bytes > HUNT_TUNING.worldMaxBytes) out.push('world is ' + bytes + ' bytes, over the ' + HUNT_TUNING.worldMaxBytes + ' bound');
  }
  return out;
}
