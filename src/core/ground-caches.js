// ════════════════════════════════════════════════════════════════════════
// src/core/ground-caches.js — WHAT A GROUND'S CACHE CAN OFFER, AS ROWS (lane/hunt-drops-3, 2026-12-20; the numbers are
// src/data/ground-caches.js). tools/gen-ground-caches.mjs writes these rows into the server's catalogue and the server alone rolls on them;
// tests/ground-caches.mjs holds their worth. Nothing under src/core/hunt imports this file: the settle only drops the sealed cache.
//
//   cacheRowsOf(ground)   { hunt, item, step, fee, coin, rows: [{ kind, item, qty, keys }], traits: [{ trait, slot, base, seat }] }
//     gear    every Fine plain piece the ground drops at its base item Level; `keys` the role keys (ROLE_KEYS) whose heroes wear
//             it, what the server fits to the opener's worn set
//     parts   CACHE.parts of each of the ground's own parts
//     bench   benchOf: the Temper kit of the ground's tier (from Level 40, where Temper opens), the imbuements nearest its Level, the
//             best Remains its monsters drop whose bundle sells for less than the fee
//     traits  each Trait whose home is the ground on each base its SEAT wears there (hunt-roles.js), at the first depth's rank
//   planPick(plan, offers)   the index a loot plan takes: a Trait piece first, then CACHE_PLANS' order; null for no plan. The SQL's twin
//
// PURE ESM, dual-runtime. No clock, no randomness.
// ════════════════════════════════════════════════════════════════════════
import { CACHE, CACHE_PLANS, GROUND_CACHES, cacheItemOf, cacheStepOf } from '../data/ground-caches.js';
import { HUNT_GROUNDS } from '../data/hunt-grounds.js';
import { DANGER_GROUNDS } from '../data/danger.js';
import { GEAR_STEPS, TRAITS, tierLevel } from '../data/gear-steps.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { CUT_IDS } from '../data/gear-cuts.js';
import { TEMPER_KITS, TEMPER_STEPS } from '../data/temper.js';
import { FLAME_FUEL } from '../data/inner-flame.js';
import { IMBUE_RULES, imbueBandOf, imbueItemOf } from '../data/imbue-rules.js';
import { ROLE_KEYS, WEAPON_ROLES, WEIGHT_FOR_ROLE, SHIELD_ARM, roleWeaponOf } from '../data/hunt-roles.js';
import { isShield } from '../data/shields.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { carryPartsOfGround } from '../data/carry-parts.js';
import { wagePrice } from '../data/wage.js';
import { traitBasesOf } from './drop-rate.js';
import { rollableCells } from './trait-roll.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const weightOf = (it) => (it && it.armourClass ? ARMOUR_WEIGHT[it.armourClass] : null) || null;
const weaponOf = (it) => (it && it.type === 'weapon' ? roleWeaponOf(it) : null);

/* the monsters a ground stands up, each once */
const mobsOf = (g) => [...new Set(g.route.flatMap((p) => (g.pockets[p].pack || g.pockets[p].spawns).map((s) => s.monster)))];

/** The bench goods a ground's cache may offer, { item: qty }. `bidOf(id)`: what the shop pays for one. */
function benchOf(id, fee, bidOf) {
  const d = DANGER_GROUNDS[id], out = {};
  const kit = d.entryLevel >= TEMPER_STEPS.rankEvery ? TEMPER_KITS[Math.round(d.gearLevel / tierLevel(1))] : null;
  if (kit && own(ITEMS, kit)) out[kit] = CACHE.kits;
  const near = Object.keys(IMBUE_RULES).map((i) => ({ item: imbueItemOf(i), band: imbueBandOf(i) }))
    .filter((r) => r.band !== null && r.band <= d.refLevel + CACHE.imbueAhead && own(ITEMS, r.item)).sort((a, b) => b.band - a.band || (a.item < b.item ? -1 : 1));
  for (const r of near.slice(0, CACHE.imbues)) out[r.item] = 1;
  const drops = new Set(mobsOf(HUNT_GROUNDS[id]).flatMap((m) => (MONSTERS[m].drops || []).map((r) => r.id)));
  const fuel = FLAME_FUEL.filter((f) => drops.has(f.item) && CACHE.remains * bidOf(f.item) < fee).sort((a, b) => b.band - a.band || (a.item < b.item ? -1 : 1))[0];
  if (fuel) out[fuel.item] = CACHE.remains;
  return out;
}

/* does a hero in `seat` wear base `it` in `slot`? */
function fitsSeat(it, slot, seat) {
  if (slot === 'weapon') { const k = weaponOf(it); return (WEAPON_ROLES[k] || []).includes(seat) || (WEAPON_ROLES[SHIELD_ARM[k]] || []).includes(seat); }
  if (slot === 'shield') return seat !== 'tank' || isShield(it);
  const w = weightOf(it);
  return w === null || w === WEIGHT_FOR_ROLE[seat];
}

/* the piece as worn in its own slot: weapon, off-hand or body */
const slotOf = (it) => (it.type === 'weapon' ? 'weapon' : it.type === 'offhand' || isShield(it) ? 'shield' : it.slot);
/** The role keys (hunt-roles.js ROLE_KEYS) whose heroes wear `it`: a weapon the keys of its own roles, the rest every key whose role it fits. */
export function gearKeysOf(it) {
  const slot = slotOf(it), k = weaponOf(it);
  if (slot === 'shield') return Object.keys(ROLE_KEYS).filter((key) => (isShield(it) ? key === 'shield' : key === roleWeaponOf({ type: 'weapon', weaponType: 'magic', discipline: it.discipline })));
  return Object.keys(ROLE_KEYS).filter((key) => (k !== null ? key === k || key === SHIELD_ARM[k] : fitsSeat(it, slot, ROLE_KEYS[key].roles[0])));
}

/** Everything ground `id`'s cache can offer (the header), or null for a ground with none. */
export function cacheRowsOf(id, bidOf) {
  if (!own(GROUND_CACHES, id)) return null;
  const ground = HUNT_GROUNDS[id], d = DANGER_GROUNDS[id], step = cacheStepOf(id);
  const bases = traitBasesOf(ground, GEAR_STEPS.traitSlots, d.gearLevel);
  const coin = wagePrice(CACHE.coinHoursPm, step), rows = [];
  for (const b of [...new Set(Object.values(bases).flat())].sort()) {
    const fine = own(CUT_IDS, b) ? CUT_IDS[b].fine : null, it = fine ? ITEMS[fine] : null;
    if (it) rows.push({ kind: 'gear', item: fine, qty: 1, keys: gearKeysOf(it) });
  }
  for (const p of carryPartsOfGround(id)) rows.push({ kind: 'parts', item: p, qty: CACHE.parts, keys: null });
  for (const [item, qty] of Object.entries(benchOf(id, wagePrice(CACHE.feeHoursPm, step), bidOf)).sort()) rows.push({ kind: 'bench', item, qty, keys: null });
  const traits = [];
  for (const [slot, ids] of Object.entries(d.maxRank >= 1 ? rollableCells(ground) : {})) for (const trait of ids) {
    const list = bases[slot] || [], seat = TRAITS[trait].best.seat, mine = list.filter((b) => fitsSeat(ITEMS[b], slot, seat));
    for (const base of mine.length ? mine : list) traits.push({ trait, slot, base, seat });
  }
  return { hunt: id, item: cacheItemOf(id), step, fee: wagePrice(CACHE.feeHoursPm, step), coin, rows, traits };
}

/** The offer a loot plan takes, as its index; null for a word that is no plan, or no offer. */
export function planPick(plan, offers) {
  if (!own(CACHE_PLANS, plan) || !Array.isArray(offers) || !offers.length) return null;
  for (const kind of ['trait', ...CACHE_PLANS[plan]]) { const i = offers.findIndex((o) => o.kind === kind); if (i >= 0) return i; }
  return null;
}
