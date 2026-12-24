// ============================================================
// src/core/trait-roll.js — THE TRAIT ROLLER: WHICH HERO FINDS A RARE OR A VERY RARE, IN WHICH SLOT, WITH WHICH TRAITS AT WHICH RANK
// (systems, lane/drop-formula, 2026-11-22; 04-math-strategy.md section 10, 12-targets.md 3.3 and 8.1, 21-flame-temper-imbue-loot.md
// sections 1.2 D-4 and 4, 24-content-pipeline.md G8; the numbers are src/data/drop-hours.js and src/data/gear-steps.js).
//
// LIVE SINCE v0.3.0 (lane/traits-live; Very Rares with 12-targets 8.14): it runs only when its caller hands the engine a `traitDrops` (combat-sim.js
// simulateHuntInstance ctx.traitDrops), which the edge builds only from the server's read with its `trait_drops` switch on
// (hunt-settle.js traitDropsOf, tests/drop-formula.mjs DF-6). The Lab and the tests hand it one too. With none, nothing here is called
// and not one die is drawn.
//
// ONE KILL, ONE HERO (personal loot, 21 section 4): every hero at the kill (alive at it, the XP share's rule) rolls its own, on its OWN
// server-only stream (seed domain `t:<unit>`, one a swing), so a hero's finds never depend on who else stood there, and a window cut
// anywhere draws the same numbers. Rarest first, only the rarities DROP_HOURS.rolls lists (a rarity not listed draws
// no die and moves no pity; the Lab's what-if `drops.rolls` may list others, the server's never does, hunt-settle.js traitDropsOf):
//   p(rarity) = chanceOf(its hours, the ground's reference kills a head an hour) / heroes at the kill
//               x depthRarePm (x1 at depth 1 to x2 at depth 20)
//               x (1000 + luckPm) / 1000 (the hero's company flame, 21 section 1.2: after depth, before pity)
//               x a ground weekend's dial at the kill's own time (src/core/live-events.js findMultFor; 1 with none on)
//               x the small company's share of a whole monster (danger.js wholePullPay, S-125: 1 for a four)
//   then pity, one draw: a hit ends the kill's roll for that hero, a miss counts toward the next. THE ONE PITY (designer, lane/designer-pity,
//   2026-11-26; 12-targets 8.6) is personal loot's (src/core/personal-loot.js pityChance / pityAfter, PERSONAL_LOOT): it counts the FINDS
//   a hero was owed (the sum of each miss's chance), never the kills it missed, so a miss weighs what it was worth in a party of four, at
//   depth 1 or on a slow ground, and pity banked where a kill's chance is small cannot be spent where it is big
// A HIT (12-targets 8.1, GEAR_STEPS.traitRoll):
//   1. the SLOT, uniformly over the ground's rollable cells: a Trait slot the ground drops a piece of (drop-rate.js traitSlotsDropped,
//      slotFirst; a cape or jewelry slot always counts, a Trait being the one way it drops) that holds a Trait whose home is the ground; a
//      Very Rare only over cells with an allowed pair
//      A RARE'S CELL IS ONE THE ACCOUNT HAS NOT SEEN THERE LATELY (owner, 2026-12-24, 12 Rares of two items; unseenOf): the ground's other cells
//      come up before one comes again. The draw is even over what is left, so any one find is each cell as often as before: only the order moves
//   2. the first Trait, uniformly from that cell (at most GEAR_STEPS.traitRoll.cellMax a cell: content-coherence / gear-steps hold it)
//   3. a Very Rare's second: uniformly over the slot's allowed partners (veryRarePairs)
//   4. each Trait's rank: the top rank open at the depth (rankDepths, held to the ground's maxRank), landing at topRankPm x (1 + luck), at
//      most topRankMaxPm, else one under (21 D-4: depth sets the ceiling, luck how often it is reached)
//   5. the BASE (lane/t1-traits-drop; ruled by the designer, lane/designer-pity, 2026-11-26, 12-targets 8.6): one draw over the pieces the
//      ground drops in that slot at its base item Level (drop-rate.js traitBasesOf) that are the KIND the finder wears there (drop-rate.js
//      kindOf: armor class, weapon type, off-hand), or over every one of them when none is (nothing worn there, or the ground drops no
//      piece of that kind). GEAR_STEPS.traitRoll.baseFit 'seat' (lane loot-choices 2026-12-12): the kind of the hero at the kill who plays
//      the seat the Trait is sized for (fitWornFor), else the finder's; 'worn' always the finder's; 'uniform' draws over every one always.
//      A Very Rare is fitted to a seat that can use both its Traits (fitTraitOf): two spell Traits are a hood, never plate.
//      Drawn LAST so no draw above moves
// The piece: { key, unit, rarity, slot, base, traits: [{ id, rank }], ground, step, depth, iL, kill, atMs } (iL the ground's gearLevel: the
// ground fixes the base; step the swing's, the one the server derives the depth from; kill the monster's unit, so the kill that made it is
// named and the server lands it once).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { GEAR_STEPS, TRAITS } from '../data/gear-steps.js';
import { DANGER_GROUNDS } from '../data/danger.js';
import { OPEN_GROUNDS } from '../data/hunt-grounds.js';
import { DROP_HOURS, chanceOf } from '../data/drop-hours.js';
import { killsHeadHour, depthOf, depthRarePm, traitBasesOf, kindOf, rollableCells as cellsOf } from './drop-rate.js';
import { pityChance, pityLift, pityAfter } from './personal-loot.js';
import { ITEMS } from '../data/items.js';
import { WEAPON_ROLES, wornRoleKey } from '../data/hunt-roles.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** THE VERY RARE PAIR RULE (12-targets 8.1): the pairs a Very Rare of `slot` found on `source` may carry, [[a, b]] sorted. The first
    Trait from that ground's pool for the slot, the second any other of the slot from an open ground, never two of one key, never a banned
    pair. A closed ground's parts are not on the server, so its Trait could not be broken down or carried over (S-225 C-1). */
export function veryRarePairs(traits, banned, source, slot, open = (id) => own(OPEN_GROUNDS, id)) {
  const ofSlot = Object.keys(traits).filter((id) => traits[id].slot === slot && (traits[id].source === source || open(traits[id].source)));
  const seen = new Set();
  for (const a of ofSlot.filter((id) => traits[id].source === source)) {
    for (const b of ofSlot) {
      const tag = [a, b].sort().join('+');
      if (a !== b && traits[a].key !== traits[b].key && !banned.includes(tag)) seen.add(tag);
    }
  }
  return [...seen].sort().map((tag) => tag.split('+'));
}

/** A ground's ROLLABLE CELLS, { slot: [Trait ids] } (drop-rate.js rollableCells, the read the cache catalogue shares without importing the
    roller, drop-formula DF-6), on the live Trait slots and Traits. */
export const rollableCells = (ground, traits = TRAITS) => cellsOf(ground, GEAR_STEPS.traitSlots, traits);

/* the armor Trait slots (GEAR_STEPS.traitSlots): a bare one reads the weight of the hero's other armor under baseFit 'seat' */
const ARMOR_TRAIT_SLOTS = Object.freeze(['helmet', 'body', 'pants', 'boots', 'gloves', 'belt']);

/** THE BASES A FINDER DRAWS FROM (the header's step 5): of `list` (the ground's bases in `slot`), the ones of the kind `worn` (the hero's
    equipment, { equip slot: item id }) holds in that Trait slot's equip slots, or the whole list when none is or `fit` is neither 'worn'
    nor 'seat'. Under 'seat' a bare armor slot reads the kind of the hero's other armor. */
export function basesFor(list, slot, worn, fit, items = ITEMS) {
  if ((fit !== 'worn' && fit !== 'seat') || !worn || typeof worn !== 'object') return list;
  const kindsIn = (slots) => new Set(slots.map((e) => (own(worn, e) ? worn[e] : null))
    .filter((id) => typeof id === 'string' && own(items, id)).map((id) => kindOf(items[id])).filter(Boolean));
  let kinds = kindsIn(GEAR_STEPS.traitSlots[slot] || []);
  /* (lane loot-choices, baseFit 'seat') an ARMOR slot the hero leaves bare reads the weight its other armor is (a ranger in hide with no
     gloves on finds hide gloves): its kit says what it wears. A bare weapon or off-hand slot still finds any of its bases */
  if (!kinds.size && fit === 'seat' && ARMOR_TRAIT_SLOTS.includes(slot)) kinds = kindsIn(ARMOR_TRAIT_SLOTS);
  const mine = kinds.size ? list.filter((id) => own(items, id) && kinds.has(kindOf(items[id]))) : [];
  return mine.length ? mine : list;
}

/** The seat a worn set plays (src/data/hunt-roles.js: its weapon and off-hand's role key, that key's first role), or null. */
export function seatOfWorn(worn, items = ITEMS) {
  if (!worn || typeof worn !== 'object') return null;
  const roles = WEAPON_ROLES[wornRoleKey(worn, items)];
  return Array.isArray(roles) && roles.length ? roles[0] : null;
}

/** THE WORN SET A BASE IS FITTED TO (lane loot-choices 2026-12-12; GEAR_STEPS.traitRoll.baseFit 'seat'): the finder's when it plays the seat
    the Trait is sized for (traits.js best.seat), else the first hero at the kill (`company`, in unit order) that plays it, else the
    finder's. A healer's Trait found by the tank lands as the healer's kind, so the four can wear what it finds. With nobody in that seat it
    goes to the first of them who can use every Trait on the piece (`ids`): a party with no mage finds spell Traits on the healer's hood,
    never on the tank's plate (played 2026-12-23). No die is drawn here. */
export function fitWornFor(traitId, worn, company, fit, ids = [traitId]) {
  if (fit !== 'seat') return worn;
  const t = own(TRAITS, traitId) ? TRAITS[traitId] : null;
  const want = t && t.best ? t.best.seat : null;
  if (!want || seatOfWorn(worn) === want) return worn;
  const four = Array.isArray(company) ? company : [];
  return four.find((w) => seatOfWorn(w) === want) || [worn, ...four].find((w) => usesAll(ids, seatOfWorn(w))) || worn;
}

/* the seats that can use a Trait at all (null: any). Healing is the healer's, a bow's Trait the ranger's, a spell's a caster's; only an
   element or a weapon type is resisted, and next to nothing resists a hammer or an axe; a Trait that waits for a Challenge is the tank's */
const usersOf = (t) => (t.users ? t.users : t.raises === 'heal' ? ['healer'] : t.move === 'ranged' ? ['ranger', 'skirmisher'] : t.move === 'spell' ? ['mage', 'healer']
  : t.when && t.when.metric === 'target_resists' ? ['mage', 'healer', 'ranger', 'skirmisher'] : t.when && t.when.metric === 'last_move' ? ['tank'] : null);
const usesAll = (ids, seat, traits = TRAITS) => ids.every((x) => { const by = usersOf(traits[x]); return !by || by.includes(seat); });

/** THE TRAIT A PIECE'S BASE IS FITTED TO (12-targets 8.14): the first of `ids` whose own seat (traits.js best.seat) can use every Trait on the
    piece, else the first (a Rare's one). No die is drawn here. */
export function fitTraitOf(ids, traits = TRAITS) {
  return ids.find((id) => usesAll(ids, traits[id].best.seat, traits)) || ids[0];
}

/** The rank one Trait rolls at `depth` on a ground whose top is `maxRank` (21 D-4): 0 when none is open. One draw only when two are. */
export function rankRoll(depth, maxRank, luckPm, rng) {
  let top = 0;
  GEAR_STEPS.rankDepths.forEach((d, i) => { if (depth >= d && i + 1 <= maxRank) top = i + 1; });
  if (top <= 1) return top;
  const pm = Math.min(DROP_HOURS.topRankMaxPm, (DROP_HOURS.topRankPm * (1000 + (luckPm || 0))) / 1000);
  return rng.next() < pm / 1000 ? top : top - 1;
}

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng.next() * list.length))];

/** The last Rares of a ground an account's memory names (hr_rare_seen keeps as many): more than any ground has cells. */
export const SEEN_KEPT = 12;

/** WHAT IS LEFT OF A GROUND'S ROUND: `units` (its cells, or a one-cell ground's Traits) less the ones the account's last Rares there were.
    `seen` is { n: the Rares it has found there, last: their Trait ids, the oldest first }. A round is every unit once; the last find of one
    round opens the next, so no find is the one before it. The rule treats every unit alike, so each find is still each unit as often. */
export function unseenOf(units, seen, unitOf) {
  if (!seen || !(seen.n > 0) || units.length < 2) return units;
  const out = new Set(seen.last.slice(-(1 + ((seen.n - 1) % (units.length - 1)))).map(unitOf));
  const left = units.filter((u) => !out.has(u));
  return left.length ? left : units;
}

/* the piece a hit makes: slot, then Traits, then ranks, then the base (the header's steps 1 to 5) */
function makePiece(rarity, ground, step, depth, luckPm, rng, cells, slots, bases, worn, fit, company, seen = null) {
  const row = DANGER_GROUNDS[ground.id];
  const banned = GEAR_STEPS.veryRareBanned;
  const slot = pick(unseenOf(slots, seen, (id) => (own(TRAITS, id) ? TRAITS[id].slot : null)), rng);
  const first = pick(slots.length > 1 ? cells[slot] : unseenOf(cells[slot], seen, (id) => id), rng);
  const ids = [first];
  if (rarity === 'very_rare') {
    const partners = veryRarePairs(TRAITS, banned, ground.id, slot).filter((pr) => pr.includes(first)).map((pr) => (pr[0] === first ? pr[1] : pr[0]));
    if (!partners.length) return null;
    ids.push(pick(partners, rng));
  }
  const traits = ids.map((id) => ({ id, rank: rankRoll(depth, row.maxRank, luckPm, rng) }));
  if (traits.some((t) => t.rank < 1)) return null;
  const list = bases[slot] || [];
  if (!list.length) return null;
  return { rarity, slot, base: pick(basesFor(list, slot, fitWornFor(fitTraitOf(ids), worn, company, fit, ids), fit), rng), traits, ground: ground.id, step, depth, iL: row.gearLevel };
}

/* a ground's bases (traitBasesOf), read once a ground: its rows and its gearLevel never change inside a run */
const BASES = new WeakMap();
function basesOf(ground) {
  let b = BASES.get(ground);
  if (!b) { b = traitBasesOf(ground, GEAR_STEPS.traitSlots, DANGER_GROUNDS[ground.id].gearLevel); BASES.set(ground, b); }
  return b;
}

/**
 * ONE HERO'S ROLL ON ONE KILL. `tr` is the swing's roll (traitSwing): { ground, step, depth, rarePm, kills, hours?, luckPm, pity, found }.
 * `key` the hero's member key, `unit` its unit id, `n` the heroes at the kill, `rng` the hero's own stream, `atMs` the kill's instant and
 * `kill` the dead monster's unit id (the kill that made the piece), `worn` the hero's equipment (the base's kind, step 5), `whole` the share a
 * small company's whole monster pays (danger.js wholePullPay, S-125; 1 for a four), `event` a ground weekend's dial then (1 with none on). THE
 * EVENT NEVER ENTERS THE CARRY: a pitied roll is likelier by what makes finds come `event` times as often (personal-loot.js pityLift), one with
 * no pity by the dial itself, and a miss owes what it owes with no event, so pity stays
 * under the server's step a kill (hr_trait_pieces_land pity_over). Pushes a piece
 * onto tr.found and answers it, or null. Pity is held in tr.pity[key][rarity] (the server's carry, hero_pity: read in, written back after
 * the window; `seen` the same by account, unseenOf: the heroes of one account share one object), in PITY_UNIT parts of the finds owed (src/data/party.js).
 */
export function rollKillFor(tr, key, unit, n, rng, atMs, kill, worn, company, whole = 1, event = 1) {
  if (!tr || !(n >= 1)) return null;
  const luck = (tr.luckPm && Number.isFinite(tr.luckPm[key]) && tr.luckPm[key] > 0) ? tr.luckPm[key] : 0;
  const pity = tr.pity[key] || (tr.pity[key] = {});
  for (const rarity of tr.rolls) {
    /* a rarity with no slot to land in is never rolled: no draw, no pity (its hours cannot be met on this ground) */
    if (!(tr.slots[rarity] && tr.slots[rarity].length)) continue;
    const hours = tr.hours && tr.hours[rarity] > 0 ? tr.hours[rarity] : DROP_HOURS.rarity[rarity].everyHours;
    const p = ((chanceOf(hours, tr.kills) || 0) / n) * (tr.rarePm / 1000) * ((1000 + luck) / 1000) * whole;
    const owed = Number.isSafeInteger(pity[rarity]) && pity[rarity] > 0 ? pity[rarity] : 0;
    const on = tr.pityOn[rarity] === true;
    const hit = rng.next() < (on ? pityChance(p, owed) * pityLift(event) : Math.min(1, p) * event);
    pity[rarity] = on ? pityAfter(owed, p, hit) : 0;
    if (!hit) continue;
    /* a Rare's alone: a Very Rare is too scarce to repeat, and is no part of the round */
    const seen = rarity === 'rare' && tr.seen && own(tr.seen, key) ? tr.seen[key] : null;
    const piece = makePiece(rarity, tr.ground, tr.step, tr.depth, luck, rng, tr.cells, tr.slots[rarity], tr.bases, worn, tr.baseFit, company, seen);
    if (!piece) return null;
    if (seen) { seen.n += 1; seen.last = [...seen.last, piece.traits[0].id].slice(-SEEN_KEPT); }
    const out = { key, unit, ...piece, ...(Number.isInteger(kill) ? { kill } : {}), ...(Number.isFinite(atMs) ? { atMs } : {}) };
    tr.found.push(out);
    return out;
  }
  return null;
}

/* the swing's read-only tables on `ground` at `step` */
function swingTables(ground, step) {
  const cells = rollableCells(ground);
  const all = DANGER_GROUNDS[ground.id].maxRank >= 1 ? Object.keys(cells).sort() : [];
  const slots = { rare: all, very_rare: all.filter((s) => veryRarePairs(TRAITS, GEAR_STEPS.veryRareBanned, ground.id, s).length) };
  return { cells, slots, bases: basesOf(ground), depth: depthOf(ground.id, step), rarePm: depthRarePm(ground.id, step), kills: killsHeadHour(ground) };
}

/**
 * THE SWING'S ROLL (combat-sim.js, once a swing on the scale): the server's `traitDrops` ({ luckPm, pity, found }: the objects the caller
 * reads back; `hours`, `pityOn`, `baseFit` and `rolls` are the Lab's what-if dials, never the server's) with the swing's ground, step, depth and odds, and
 * `rngOf(unit)`: each hero's stream for the swing, made once and drawn on for every kill in it. Null off the scale (no reference kill
 * rate, no band, no pool).
 */
export function traitSwing(drops, ground, step, streamOf, tables) {
  if (!drops || !ground || !own(DANGER_GROUNDS, ground.id) || !Number.isInteger(step)) return null;
  const streams = new Map();
  /* `tables`: the caller's cache for ONE span, by step */
  let t = tables ? tables.get(step) : undefined;
  if (!t) { t = swingTables(ground, step); if (tables) tables.set(step, t); }
  return {
    cells: t.cells, slots: t.slots, bases: t.bases,
    ground, step, depth: t.depth, rarePm: t.rarePm, kills: t.kills,
    hours: drops.hours || null, rolls: Array.isArray(drops.rolls) ? drops.rolls : DROP_HOURS.rolls, pityOn: drops.pityOn || GEAR_STEPS.pity, baseFit: drops.baseFit || GEAR_STEPS.traitRoll.baseFit, luckPm: drops.luckPm || {}, seen: drops.seen || null, pity: drops.pity || (drops.pity = {}), found: drops.found || (drops.found = []),
    rngOf: (unit) => { if (!streams.has(unit)) streams.set(unit, streamOf(unit)); return streams.get(unit); },
  };
}
