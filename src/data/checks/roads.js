// src/data/checks/roads.js: the row checks of src/data/roads.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { ROAD_RULES, EFFECTS, TYPE_READS, ROADS, HEARTH, EXPERTISE, FAVORED, FIRST_ROAD } from '../roads.js';

const BY_ID = new Map(ROADS.map((r) => [r.id, r]));
/** Every problem with the rows (or `d`, tables of the same shape: a test plants a defective one), as strings. Empty = valid.
    `known` { weapons, roles } (ids, src/data/abilities.js and monster-roles.js) is handed in: this module imports nothing.
    @param {any} [d] @param {{ weapons?: string[], roles?: string[] }} [known] */
export function validate(d = {}, known = {}) {
  const roads = d.roads || ROADS, hearth = d.hearth || HEARTH, enemies = d.favored || FAVORED, experts = d.expertise || EXPERTISE;
  const out = [], ids = new Set(), perWeapon = new Map();
  const isId = (s) => typeof s === 'string' && /^[a-z][a-z_]{1,31}$/.test(s);
  const effects = (list, at) => {
    if (!Array.isArray(list) || !list.length) { out.push(at + 'names no effect'); return; }
    for (const e of list) {
      if (!Object.prototype.hasOwnProperty.call(EFFECTS, e.k)) { out.push(at + 'effect ' + e.k + ' is not one the engine reads'); continue; }
      if (!Number.isInteger(e.bp) || e.bp === 0 || Math.abs(e.bp) > 5000) out.push(at + e.k + ' is a whole number of hundredths of a percent, at most 50%');
      if ((e.k === 'type') !== (e.type !== undefined)) out.push(at + 'a type goes with the effect that reads it');
      if (e.type !== undefined && !Object.prototype.hasOwnProperty.call(TYPE_READS, e.type)) out.push(at + 'type ' + e.type + ' is not one an ability has');
    }
  };
  const helps = (e) => EFFECTS[e.k] && Math.sign(e.bp) === EFFECTS[e.k].good;
  for (const r of roads) {
    const at = 'road ' + (r && r.id) + ': ';
    if (!r || !isId(r.id)) { out.push(at + 'an id of [a-z_]'); continue; }
    if (ids.has(r.id)) out.push(at + 'listed twice');
    ids.add(r.id);
    if (known.weapons && !known.weapons.includes(r.weapon)) out.push(at + r.weapon + ' is not a weapon type');
    perWeapon.set(r.weapon, (perWeapon.get(r.weapon) || 0) + 1);
    effects(r.rank, at + 'its rank ');
    const picks = new Set();
    for (const c of ['c1', 'c2']) {
      if (!Array.isArray(r[c]) || r[c].length !== 2) { out.push(at + c + ' offers two Talents: an Ultimate is never one of them (roads.js ALWAYS_ON)'); continue; }
      for (const o of r[c]) {
        if (!isId(o.id) || picks.has(o.id)) out.push(at + 'Talent ' + o.id + ' needs an id of its own');
        picks.add(o.id);
        effects(o.fx, at + o.id + ' ');
        if (Array.isArray(o.fx) && !o.fx.every(helps)) out.push(at + o.id + ' only helps: a cost is a Vow\'s');
      }
    }
    if (!r.vow || !isId(r.vow.id)) { out.push(at + 'ends in a Vow'); continue; }
    effects(r.vow.fx, at + r.vow.id + ' ');
    effects(r.vow.cost, at + r.vow.id + ' cost ');
    if (Array.isArray(r.vow.fx) && !r.vow.fx.every(helps)) out.push(at + r.vow.id + ' gives what helps');
    if (!Array.isArray(r.picks) || r.picks.length !== 2 || r.picks.some((p) => p !== 0 && p !== 1)) out.push(at + 'auto-spend picks one of each pair');
    if (!Array.isArray(r.hearth) || new Set(r.hearth).size !== 3 || r.hearth.some((h) => !hearth.some((x) => x.id === h))) out.push(at + 'auto-spend fills three attributes');
    if (Array.isArray(r.vow.cost) && r.vow.cost.some(helps)) out.push(at + r.vow.id + ' has a cost that always bites');
  }
  for (const [w, n] of perWeapon) if (n !== 3) out.push('weapon type ' + w + ' has ' + n + ' Roads, not 3');
  if (known.weapons) for (const w of known.weapons) if (!perWeapon.has(w)) out.push('weapon type ' + w + ' has no Roads');
  if (!d.roads) for (const w of perWeapon.keys()) if (!BY_ID.has(FIRST_ROAD[w]) || BY_ID.get(FIRST_ROAD[w]).weapon !== w) out.push('weapon type ' + w + ' is offered one of its own Roads first');
  for (const h of hearth) { effects([h.fx], 'attribute ' + h.id + ': '); if (!helps(h.fx)) out.push('attribute ' + h.id + ' helps'); }
  if (hearth.length * ROAD_RULES.hearthMax !== 2 * ROAD_RULES.hearthPoints) out.push('the Hearth Points fill half the Hearth');
  for (const x of experts) { effects([x.fx], 'expertise ' + x.id + ': '); if (!isId(x.id) || !helps(x.fx)) out.push('expertise ' + x.id + ' helps'); }
  if (new Set(experts.map((x) => x.id)).size !== experts.length) out.push('an expertise is listed once');
  for (const w of experts.flatMap((x) => x.for)) if (known.weapons && !known.weapons.includes(w)) out.push('expertise: ' + w + ' is not a weapon type');
  const roles = enemies.flatMap((f) => f.roles);
  if (new Set(roles).size !== roles.length) out.push('a monster role is one Favored Enemy');
  if (known.roles) for (const r of roles) if (!known.roles.includes(r)) out.push('role ' + r + ' is not a monster role');
  return out;
}
