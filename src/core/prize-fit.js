// ============================================================
// src/core/prize-fit.js — A HERO'S SURE PRIZE ROLL LANDS A PIECE ITS WAY WEARS (systems, lane/ff-round3, 2026-12-11; fast-forward
// playtest round 3, pass H, P1: Krell's first win gave the tank a crossbow, the ranger plate legs, the club a cloth hat and the Level 100
// healer the mage's Level 110 codex: every seat's guaranteed piece was one it could not use).
//
// A keyed hall's FIRST roll is a sure one (src/core/drops.js prizeSlices): the rows marked `first` share the roll's empty part, so a piece
// always lands. This says WHICH rows that roll may land for one hero, from the server's own read of it (the worn set and the Level XP the
// settle hands the engine, src/core/member.js), never a client value:
//   the way    the worn weapon's discipline (src/data/hunt-roles.js: sword, club, dual axe, ranged, restoration, destruction). A weapon
//              row fits on that discipline; an off-hand row on its own discipline (a codex is the mage's), a shield on a hero that wears
//              one; an armor row on the weight the hero wears most (helmet, body, legs and boots, the heavier on a tie; with none worn,
//              the weight its weapon's role wears, hunt-roles.js WEIGHT_FOR_ROLE); any other row (a cape, a ring) on everyone
//   the Level  a row the hero's Level wears now (LEVEL_REQ reqLv at or under it)
// THE ORDER (prizeFitOf): the rows that fit the way AND the Level when any `first` row does; else the rows that fit the way (a hall boss
// above his ground's top Level, as Krell at 110 over the Hold's 85 to 110, pays a piece the hero grows into, never nothing); else none is
// asked (every row, the plain sure roll). The hall's everyday roll is never filtered: a piece that is someone else's way is still a piece to
// trade (src/data/grounds/krells_hold/pack.js).
//
// EVERY KILL'S OWN DROPS FIT THE WAY TOO (lootFitOf; backend-architect with the designer's ruling, lane/loot-way, 2026-12-11; 12-targets
// section 33; the Early Access fit bar: a mage's first hour paid plate helms and leather boots, and nothing it could wear). Under personal
// loot (src/core/hunt-rewards.js payPersonal) each roller lands only the gear its own way wears, by the same way and the same fitsWay:
//   FILTERED, NEVER RE-WEIGHTED  a row of another way lands nothing for this hero. Its chance is never moved onto a row that fits (that
//              would pay a hero's own pieces as many times faster as there are ways, past the once-an-hour pace a piece is cut to), and
//              never handed to a party member it fits (a mixed four would pay its one plate wearer four times its pace alone). Each hero's
//              pace on every piece its way wears is exactly what it was
//   THE LEVEL  never filters an everyday row: every piece a ground drops is worn inside that ground's band (tests/hunt-core/drop-tables.mjs
//              loot-structure), so one above the hero's Level is the next piece it grows into there. The sure prize asks the Level because it
//              is one piece, once
//   ANOTHER WEIGHT'S PLAIN ARMOR  lands too, at OFF_WEIGHT_PM of its pace (src/data/loot-bands.js; lane/hunt-drops, 2026-12-20, the approved
//              drops redesign: a bag that holds only your own weight holds nothing for anyone else). lootShareOf answers it: the same one die
//              decides, the landing part of the chance cut to the share, so no draw is added and the own weight's pace never moves
//   ANOTHER KIND OF WEAPON  a plain ladder weapon, shield or spellbook the hero does not fight with lands at OFF_WEAPON_PM of its pace, by the
//              same one die (Tyler, 2026-12-24: every weapon is lootable, whoever hunts). A named piece still lands for its own way alone
//   NO WAY     (no weapon worn) narrows nothing, as the prize
//   NOT GEAR   a material, a cape, a ring, a row the catalogue does not hold: every hero's
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { ITEMS } from '../data/items.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { LEVEL_REQ } from '../data/gear-tiers.js';
import { isShield } from '../data/shields.js';
import { CUT_IDS, baseOfCut } from '../data/gear-cuts.js';
import { OFF_WEAPON_PM, OFF_WEIGHT_PM } from '../data/loot-bands.js';
import { PLAIN_PIECES } from '../data/base-drops.js';
import { roleKeyOf, disciplineOf, ROLE_KEYS, WEIGHT_FOR_ROLE } from '../data/hunt-roles.js';

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
/* the weight-bearing slots a hero's worn weight is read from (src/core/upgrade-pick.js wornWeightOf reads the same four) */
const WEIGHT_SLOTS = Object.freeze(['helmet', 'body', 'pants', 'boots']);
const WEIGHTS = Object.freeze(['heavy', 'medium', 'light']);

/* a weapon item's discipline alone (no shield arm): a sword is 'sword' in a tank's hand too. Bows and crossbows have their own abilities and
   one skill (Ranged), so they are one way here: a bow hero still finds crossbows, and may change over */
const RANGED_KIN = Object.freeze({ crossbow: 'ranged' });
const weaponDiscipline = (it) => { const d = it ? disciplineOf(roleKeyOf(it, null)) : null; return RANGED_KIN[d] || d; };

/**
 * THE HERO'S WAY from its worn set { equip slot: item id }: { discipline, shield, weight }, or null when no weapon is worn (nothing says
 * the way). Pure.
 */
export function wayOf(equipment, items = ITEMS) {
  const eq = equipment && typeof equipment === 'object' ? equipment : {};
  const weapon = own(eq, 'weapon') && own(items, eq.weapon) ? items[eq.weapon] : null;
  const discipline = weaponDiscipline(weapon);
  if (!weapon || !discipline) return null;
  const n = { heavy: 0, medium: 0, light: 0 };
  for (const s of WEIGHT_SLOTS) {
    const it = own(eq, s) && own(items, eq[s]) ? items[eq[s]] : null;
    const w = it && ARMOUR_WEIGHT[it.armourClass];
    if (w) n[w] += 1;
  }
  const most = WEIGHTS.reduce((a, w) => (n[w] > n[a] ? w : a), 'heavy');
  const key = roleKeyOf(weapon, null), role = ROLE_KEYS[key] ? ROLE_KEYS[key].roles[0] : null;
  const shield = own(eq, 'shield') && own(items, eq.shield) && isShield(items[eq.shield]);
  return { discipline, shield, weight: n[most] ? most : (WEIGHT_FOR_ROLE[role] || null) };
}

/** Does item `it` fit way `way` (wayOf)? A row the catalogue does not hold fits nobody. Pure. */
export function fitsWay(it, way) {
  if (!it || !way) return false;
  if (it.type === 'weapon' || it.slot === 'weapon') return weaponDiscipline(it) === way.discipline;
  if (it.slot === 'shield') return isShield(it) ? way.shield === true : !!it.discipline && it.discipline === way.discipline;
  const w = ARMOUR_WEIGHT[it.armourClass];
  return w ? w === way.weight : true;
}

/** Does a Level `level` hero wear item `it` now? (a Level requirement only; a skill's is the hero's own business). Pure. */
export const fitsLevel = (it, level) => !(it && it.reqSkill === LEVEL_REQ && Number(it.reqLv) > level);

/**
 * THE FIT OF ONE HERO'S SURE ROLL over prize rows `rows`: (row) => boolean, or null when nothing narrows it (no way known, or no `first`
 * row fits even the way: the plain sure roll). See the header for the order. `hero`: { equipment, level }. Pure.
 */
export function prizeFitOf(rows, hero, items = ITEMS) {
  const way = wayOf(hero && hero.equipment, items);
  if (!way || !Array.isArray(rows)) return null;
  const level = hero && Number.isInteger(hero.level) ? hero.level : null;
  const item = (d) => (d && own(items, d.id) ? items[d.id] : null);
  const byWay = (d) => fitsWay(item(d), way);
  const byBoth = (d) => byWay(d) && level !== null && fitsLevel(item(d), level);
  for (const fit of [byBoth, byWay]) if (rows.some((d) => d && d.first === true && fit(d))) return fit;
  return null;
}

/**
 * THE FIT OF ONE HERO'S EVERYDAY DROPS (see the header): (row) => boolean over a kill's drop rows, or null when the hero wears no weapon
 * (nothing narrows its roll). A row fits unless it is a piece the catalogue holds and the hero's way does not wear. `equipment` is the
 * server's worn set (the settle's own read), never a client value. Pure.
 */
export function lootFitOf(equipment, items = ITEMS) {
  const way = wayOf(equipment, items);
  if (!way) return null;
  return (d) => !(d && own(items, d.id)) || fitsWay(items[d.id], way);
}

const PLAIN = new Set(PLAIN_PIECES);
/** The permille of its pace a piece `way` does not wear still lands at: plain ladder armor of another weight (gear-cuts.js CUT_IDS), a plain
    ladder weapon or off-hand of another kind, else 0 (a named piece, and a piece the way wears, which lands whole). Pure. */
export function offSharePm(id, it, way) {
  if (!it || !way || fitsWay(it, way)) return 0;
  if (it.type === 'armor') return own(CUT_IDS, id) ? OFF_WEIGHT_PM : 0;
  return PLAIN.has(id) ? OFF_WEAPON_PM : 0;
}

/** Is the held piece `id` (a plain piece, or one of its cuts) one the hero wearing `equipment` finds for somebody else (offSharePm)? Pure. */
export const offWayFor = (equipment, id, items = ITEMS) => offSharePm(baseOfCut(id), own(items, id) ? items[id] : null, wayOf(equipment, items)) > 0;

/**
 * THE SHARE OF EACH ROW'S CHANCE ONE HERO LANDS (what hunt-rewards.js payPersonal hands the roller, drops.js rollDropTable `fits`): (row) => 1 for
 * a row its way wears (lootFitOf), offSharePm / 1000 for another weight's plain armor or another kind of plain weapon, 0 for a named piece of another way; null when the
 * hero wears no weapon (every row whole). `equipment` is the server's worn set. Pure.
 */
export function lootShareOf(equipment, items = ITEMS) {
  /* no weapon reads through lootFitOf alone (its null is the only 'every row whole'), so a lootFitOf that refused every row would show here */
  const fits = lootFitOf(equipment, items);
  if (!fits) return null;
  const way = wayOf(equipment, items);
  return (d) => (fits(d) ? 1 : offSharePm(d.id, items[d.id], way) / 1000);
}
