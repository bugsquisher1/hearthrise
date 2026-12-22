// ============================================================
// src/core/signature-roll.js — THE SIGNATURE ROLL: WHICH HERO FINDS A NAMED PIECE, ON ITS HOME, ONE KILL AT A TIME
// (systems, lane/cloud-signatures-drop, 2026-12-05; 20-v030-the-roads.md 1.3 the 23, 21-flame-temper-imbue-loot.md D-5, 15 "one a hero";
// the rows are src/data/signatures.js SIGNATURE_DROPS, the hours src/data/drop-hours.js DROP_HOURS.rarity.signature).
//
// It runs only when its caller hands the engine a `signatureDrops` (combat-sim.js simulateHuntInstance ctx.signatureDrops), which the edge
// builds only from the server's read with its `signatures` switch on (hunt-settle.js signatureDropsOf). With none, nothing here is called
// and not one die is drawn. The server re-proves every piece it lands (1157-signature-drops.sql, its catalogue 1156).
//
// THE DESIGNER'S RULES (where it rolls, the rate, the stream, one piece a kill, no pity, duplicates, the piece) are
// docs/design/redesign/20-v030-the-roads.md 1.3a; tests/signature-drop.mjs holds them.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { SIGNATURES, SIGNATURE_DROPS } from '../data/signatures.js';
import { DROP_HOURS, chanceOf } from '../data/drop-hours.js';
import { DANGER_GROUNDS } from '../data/danger.js';
import { OPEN_GROUNDS, OPEN_HALL_GROUNDS, monstersOn } from '../data/hunt-grounds.js';
import { BOSS_HALLS, hallBossOf } from '../data/boss-halls.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { killsHeadHour, killShares, depthOf } from './drop-rate.js';
import { rollersOf } from './hunt/took-part.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** A ground's Signature HOMES, { monster: [{ id, slot, base, iL }] } sorted by id: the drop rows whose ground it is, on an open ground or
    an open hall, each homed on a monster (a chest's row rolls nowhere here). {} for any other ground. */
export function homesOn(groundId, drops = SIGNATURE_DROPS, sigs = SIGNATURES) {
  if (!own(OPEN_GROUNDS, groundId) && !own(OPEN_HALL_GROUNDS, groundId)) return {};
  const out = {};
  for (const id of Object.keys(drops).sort()) {
    const d = drops[id], s = sigs[id];
    if (!d || d.ground !== groundId || !s || !s.home || s.home.kind !== 'monster' || !own(ITEMS, d.base)) continue;
    (out[s.home.id] || (out[s.home.id] = [])).push(Object.freeze({ id, slot: s.slot, base: d.base, iL: ITEMS[d.base].iL }));
  }
  return out;
}

/** A KEYED HALL'S KEY HOURS: the hunted hours on the hall's own ground that one key costs a hero (the rows that drop its key there, summed
    as rates: 1 / sum(1 / everyHours)), or null with no such row. */
export function keyHoursOf(hallGroundId) {
  const hall = Object.values(BOSS_HALLS).find((h) => h.hunt === hallGroundId);
  const g = hall && OPEN_GROUNDS[hall.id];
  if (!g) return null;
  let rate = 0;
  for (const m of monstersOn(g)) for (const r of (MONSTERS[m] && MONSTERS[m].drops) || []) if (r.id === hall.key && Number(r.everyHours) > 0) rate += 1 / Number(r.everyHours);
  return rate > 0 ? 1 / rate : null;
}

/** A hall boss's Signature chance on his daily prize roll: the key's hours over the Signature's, never over 1. Null with no key hours. */
export function hallChance(hallGroundId, hours = DROP_HOURS.rarity.signature.everyHours) {
  const k = keyHoursOf(hallGroundId);
  return k && hours > 0 ? Math.min(1, k / hours) : null;
}

/** THE CHANCE A KILL OF `monster` ROLLS ONE GIVEN SIGNATURE on scale ground `ground`, for one hero alone (the caller divides by the heroes
    at the kill): chanceOf(hours, reference kills a head an hour x the monster's share). Null off the scale or with no share. */
export function killChance(ground, monster, hours = DROP_HOURS.rarity.signature.everyHours) {
  const k = killsHeadHour(ground), share = (killShares(ground) || {})[monster];
  return k > 0 && share > 0 ? chanceOf(hours, k * share) : null;
}

/* the swing's read-only tables, or null where nothing can roll: no home, a scale ground off the scale, a hall with no key */
function sigTables(ground, step, hours) {
  const homes = homesOn(ground.id);
  const monsters = Object.keys(homes);
  if (!monsters.length) return null;
  const hall = own(OPEN_HALL_GROUNDS, ground.id);
  const chance = {};
  if (hall) {
    const boss = hallBossOf(ground), p = hallChance(ground.id, hours);
    if (!p || !own(homes, boss)) return null;
    chance[boss] = p;
  } else {
    if (!Number.isInteger(step) || !own(DANGER_GROUNDS, ground.id)) return null;
    for (const m of monsters) { const p = killChance(ground, m, hours); if (p) chance[m] = p; }
  }
  return { hall, homes, chance, depth: hall ? 1 : depthOf(ground.id, step) };
}

/**
 * THE SWING'S ROLL (combat-sim.js, once a swing): the server's `signatureDrops` ({ found }: the list the caller reads back; `hours` the
 * Lab's and the tests' what-if dial, never the server's) with the swing's ground and step (null off the scale) and `streamOf(unit)`, each
 * hero's stream for the swing. Null where nothing can roll: no home on the ground, a scale ground played off the scale, a hall with no key.
 */
export function signatureSwing(drops, ground, step, streamOf, tables) {
  if (!drops || !ground || typeof ground.id !== 'string') return null;
  const hours = drops.hours > 0 ? drops.hours : DROP_HOURS.rarity.signature.everyHours;
  /* `tables`: the caller's cache for ONE span, by step */
  let t = tables ? tables.get(step) : undefined;
  if (t === undefined) { t = sigTables(ground, step, hours); if (tables) tables.set(step, t); }
  if (!t) return null;
  const streams = new Map();
  return {
    ground: ground.id, hall: t.hall, homes: t.homes, chance: t.chance, step: t.hall ? 0 : step, depth: t.depth,
    found: drops.found || (drops.found = []),
    rngOf: (unit) => { if (!streams.has(unit)) streams.set(unit, streamOf(unit)); return streams.get(unit); },
  };
}

/* a world's unit by id (hunt-rewards.js unitIn's twin) */
const unitIn = (world) => (id) => world.units.find((u) => u.id === id) || null;

/**
 * WHO ROLLS ON THIS KILL (hunt-rewards.js payKill, read BEFORE the kill pays: the prize clears the flag it reads), or null when the kill
 * rolls none. `sg` the swing's roll (signatureSwing), `ctx` the rewards' ctx (prize, personal, pay), `present` and `ids` the members at the
 * kill and their units, `kind` the dead monster, `trait` the swing's Trait roll or null (its finds so far are marked, so the kill's own are
 * known after it). A hall's boss: each hero whose daily prize this kill is (member.prizeLeft), alone. Anywhere else: the heroes at the kill
 * (with personal loot, those that took part: the drops' own rule), split over them.
 */
export function signatureSeats(sg, ctx, present, ids, kind, world, trait) {
  if (!sg || !own(sg.chance, kind) || (ctx.pay && !ctx.pay.drops)) return null;
  const finds = trait && Array.isArray(trait.found) ? trait.found : null;
  const mark = finds ? finds.length : 0;
  if (sg.hall) {
    /* (the hall's one home is its boss, whose kill is the room's prize: combat-sim.js hands ctx.prize from the room) */
    const by = ids.filter((id, i) => present[i].prizeLeft === true);
    return by.length ? { sg, kind, by, n: 1, present, ids, finds, mark } : null;
  }
  const by = ctx.personal ? rollersOf(ids, unitIn(world)) : ids;
  return { sg, kind, by, n: by.length, present, ids, finds, mark };
}

/**
 * THE KILL'S ROLL (hunt-rewards.js payKill, AFTER the kill paid and the Trait roll ran): each seat in unit-id order, on its own stream, one
 * draw a Signature homed on the seats' monster (sorted by id), the first hit ends that hero's roll; a hero whose Trait roll found a piece on
 * this kill (the Trait finds past the seats' mark) draws nothing. `kill` the monster's unit, `atMs` the instant, `whole` the share a
 * small company's whole monster pays (danger.js wholePullPay, S-125; a hall's daily roll reads none), `eventOf(unit)` a ground weekend's
 * dial for that hero then (src/core/live-events.js; absent, 1). Pushes each piece onto the
 * swing's `found` and answers them.
 */
export function rollSignatures(seats, kill, atMs, whole = 1, eventOf = null) {
  if (!seats) return [];
  const sg = seats.sg, kind = seats.kind;
  const traitKeys = new Set(seats.finds ? seats.finds.slice(seats.mark).map((f) => f.key) : []);
  const p = (sg.chance[kind] / seats.n) * (sg.hall ? 1 : whole);
  const out = [];
  for (const id of seats.by) {
    const m = seats.present[seats.ids.indexOf(id)];
    if (!m || traitKeys.has(m.key)) continue;
    const rng = sg.rngOf(id), chance = eventOf ? p * eventOf(id) : p;
    for (const h of sg.homes[kind]) {
      if (!(rng.next() < chance)) continue;
      const piece = { key: m.key, unit: id, rarity: 'signature', signature: h.id, slot: h.slot, base: h.base, ground: sg.ground, mon: kind,
        step: sg.step, depth: sg.depth, iL: h.iL, ...(Number.isInteger(kill) ? { kill } : {}), ...(Number.isFinite(atMs) ? { atMs } : {}) };
      sg.found.push(piece);
      out.push(piece);
      break;
    }
  }
  return out;
}
